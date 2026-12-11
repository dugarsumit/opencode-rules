import { hasFileObservationFamily, matchRuleSnapshots, } from '../rules/rule-filter.js';
import { loadRuleSnapshots, } from '../rules/rule-discovery.js';
import { fromContextMessages } from '../session/v2-messages.js';
import { createDebugLog, formatError } from '../shared/debug.js';
import { buildRuleMatchContext } from './match-context.js';
import { captureSessionContext, captureSessionPrompt } from './chat-capture.js';
import { createRuleDelivery, } from '../delivery/rule-delivery.js';
import { createSessionWorkingContext, } from '../session/session-working-context.js';
import { createFileObservationContext, } from '../session/file-observation-context.js';
import { OpenCodeClientAdapter, } from './client-adapter.js';
import { ToolHookFlow } from './tool-hook-flow.js';
export class OpenCodeRulesRuntime {
    directory;
    ruleFiles;
    sessionStore;
    matchedRulesStateStore;
    debugLog;
    clientAdapter;
    toolHookFlow;
    ruleDelivery;
    sessionWorkingContext;
    fileObservationContext;
    snapshotPromises = new Map();
    availableToolIDs = [];
    deliverySink = null;
    constructor(opts) {
        this.directory = opts.directory;
        this.ruleFiles = opts.ruleFiles;
        this.sessionStore = opts.sessionStore;
        this.matchedRulesStateStore = opts.matchedRulesStateStore;
        this.debugLog = opts.debugLog ?? createDebugLog();
        this.clientAdapter = new OpenCodeClientAdapter({
            client: opts.client,
            directory: opts.directory,
            debugLog: this.debugLog,
        });
        this.fileObservationContext = createFileObservationContext({
            projectDirectory: opts.projectDirectory,
        });
        this.sessionWorkingContext = createSessionWorkingContext({
            sessionStore: opts.sessionStore,
            projectDirectory: opts.projectDirectory,
            readHistory: sessionID => this.clientAdapter.readClientHistory(sessionID),
            debugLog: this.debugLog,
        });
        this.ruleDelivery = createRuleDelivery({
            rawHistory: this.sessionWorkingContext.rawHistory,
            debugLog: this.debugLog,
            persistAdmission: (sessionID, part) => this.clientAdapter.persistRuleAdmission(sessionID, part),
        });
        this.toolHookFlow = new ToolHookFlow({
            debugLog: this.debugLog,
            projectDirectory: opts.projectDirectory,
            ensureSessionRuleSnapshot: sessionID => this.ensureSessionRuleSnapshot(sessionID),
            buildMatchContext: sessionID => this.buildSessionRuleMatchContext(sessionID),
            queueMatchedHooks: input => this.ruleDelivery.queueMatchedHooks(input),
        });
    }
    /**
     * Registers the v2 hooks on a plugin context and starts the event loop.
     * Returns a cleanup function disposing registrations and stopping the
     * event loop. The registered callbacks stay reachable through the context
     * for tests, which pass a mock context and invoke handlers directly.
     */
    async wire(context) {
        // Keep the session domain so sink calls (synthetic) stay method-bound.
        this.deliverySink = context.session.synthetic
            ? {
                synthetic: (input, ...rest) => context.session.synthetic(input, ...rest),
            }
            : null;
        const registrations = [];
        registrations.push(await context.tool.hook('execute.before', input => this.onToolExecuteBefore(input)));
        registrations.push(await context.tool.hook('execute.after', input => this.onToolExecuteAfter(input)));
        registrations.push(await context.session.hook('context', input => this.onSessionContext(input)));
        registrations.push(await context.session.hook('prompt', input => this.onSessionPrompt(input)));
        const abortController = new AbortController();
        const eventLoop = this.runEventLoop(context.event, abortController.signal);
        return async () => {
            abortController.abort();
            await eventLoop.catch(() => undefined);
            for (const registration of registrations.reverse()) {
                await registration.dispose().catch(() => undefined);
            }
        };
    }
    async runEventLoop(eventDomain, signal) {
        let events;
        try {
            events = await eventDomainSubscribe(eventDomain, signal);
        }
        catch (error) {
            this.debugLog(`Event subscription failed: ${formatError(error)}`);
            return;
        }
        for await (const event of events) {
            if (signal.aborted)
                return;
            try {
                this.onEvent(event);
            }
            catch (error) {
                this.debugLog(`Event handler failed: ${formatError(error)}`);
            }
        }
    }
    /**
     * v2 event stream. The v1 `message.removed` event is gone; revert events
     * (staged/committed/cleared) are the message-removal mechanism that can
     * drop a durable delivery part from history.
     */
    onEvent(event) {
        const type = event?.type;
        const sessionID = event?.data?.sessionID;
        if (typeof sessionID !== 'string')
            return;
        if (type === 'session.revert.staged' ||
            type === 'session.revert.committed' ||
            type === 'session.revert.cleared') {
            this.ruleDelivery.markHistoryChanged(sessionID);
            this.sessionWorkingContext.workingContext.invalidateHistoryReads(sessionID);
            return;
        }
        // Compaction invalidation only; projection rides the next context
        // dispatch (map ticket #73).
        if (type === 'session.compaction.started' ||
            type === 'session.compaction.ended') {
            this.ruleDelivery.markCompacted(sessionID);
            this.sessionWorkingContext.workingContext.invalidateHistoryReads(sessionID);
            this.sessionStore.upsert(sessionID, state => {
                state.compacted = true;
                state.matchedStateTracking = false;
            });
        }
    }
    async onToolExecuteBefore(input) {
        const sessionID = input?.sessionID;
        const toolName = input?.tool;
        const args = input?.input;
        if (!sessionID || !toolName || !args) {
            return;
        }
        // A failed or blocked execution must never activate globs/fileContains
        // rules; only successful after-hook events feed the observation store.
        await this.evaluateAndQueueHooks('PreToolUse', sessionID, toolName, args);
    }
    async onToolExecuteAfter(input) {
        const sessionID = input?.sessionID;
        const toolName = input?.tool;
        const args = input?.input;
        if (!sessionID || !toolName || !args) {
            return;
        }
        // A failed execution never activates globs/fileContains rules.
        if (input?.status !== 'completed')
            return;
        // Output text supports fileContains matching; result.content is a
        // string or a Content[] array in v2.
        const output = extractToolResultText(input.result);
        const observations = this.fileObservationContext.recordToolEvent(sessionID, {
            tool: toolName,
            args: args,
            ...(output !== undefined && output.length > 0 ? { output } : {}),
        });
        this.sessionWorkingContext.workingContext.recordObservations(sessionID, observations);
        if (observations.length > 0) {
            await this.admitObservationMatches(sessionID);
        }
        await this.evaluateAndQueueHooks('PostToolUse', sessionID, toolName, args);
    }
    async admitObservationMatches(sessionID) {
        const state = this.sessionStore.get(sessionID);
        const matches = (await this.evaluateSessionRules({
            sessionID,
            userPrompt: state?.lastUserPrompt,
            modelID: state?.lastModelID,
            agentType: state?.lastAgentType,
            // Only file-observation-family rules can be triggered by a fresh
            // observation; other condition kinds are evaluated per dispatch.
            selectSnapshot: rule => hasFileObservationFamily(rule.metadata),
        })).filter(rule => rule.lifetime === 'durable');
        if (matches.length === 0)
            return;
        const result = await this.ruleDelivery.admitDurableMatches({
            sessionID,
            rules: this.toDeliveryRules(matches),
        });
        if (result === 'accepted') {
            // Union, never replace: an admission must not clobber sidebar state
            // written by durable turns.
            await this.matchedRulesStateStore.merge(sessionID, matches.map(rule => rule.filePath));
        }
    }
    /**
     * Session `context` hook: per-dispatch transient injection. Replaces v1's
     * experimental.chat.messages.transform; mutates input.messages in place.
     */
    async onSessionContext(input) {
        const sessionID = input?.sessionID;
        if (!sessionID || !Array.isArray(input?.messages)) {
            this.debugLog('No sessionID or messages in session context hook input');
            return;
        }
        // Available-tool tracking: the context hook's tool table replaces v1's
        // tool.ids RPC as the built-in tool source.
        const toolIDs = Object.keys(input.tools ?? {});
        if (toolIDs.length > 0) {
            this.availableToolIDs = toolIDs;
        }
        // Normalize AI Messages into the internal { info, parts } form; the
        // appended transient messages are converted back to v2 shape below.
        const messages = fromContextMessages(input.messages);
        const captured = captureSessionContext({
            sessionID,
            ...(input.agent !== undefined ? { agent: input.agent } : {}),
            ...(input.model !== undefined ? { model: input.model } : {}),
            messages,
        }, this.sessionStore, this.debugLog);
        const seededByContext = this.sessionWorkingContext.workingContext.seedFromSuppliedMessages(sessionID, messages);
        if (seededByContext && !captured?.userPrompt) {
            const userPrompt = latestUserPromptFromMessages(messages);
            if (userPrompt) {
                this.sessionStore.upsert(sessionID, state => {
                    if (!state.lastUserPrompt)
                        state.lastUserPrompt = userPrompt;
                });
                this.debugLog(`Seeded user prompt for session ${sessionID} (len=${userPrompt.length})`);
            }
        }
        let ephemeralRules = [];
        let matchedForState = [];
        let refreshMatchedState = false;
        try {
            const currentState = this.sessionStore.get(sessionID);
            if (currentState) {
                const prompt = captured?.userPrompt ?? latestUserPromptFromMessages(messages);
                const matches = await this.evaluateSessionRules({
                    sessionID,
                    userPrompt: prompt,
                    modelID: currentState.lastModelID,
                    agentType: currentState.lastAgentType,
                });
                refreshMatchedState = currentState.matchedStateTracking === true;
                matchedForState = matches;
                ephemeralRules = this.toDeliveryRules(matches.filter(rule => rule.lifetime === 'ephemeral'));
            }
        }
        catch (error) {
            this.debugLog(`Ephemeral rule evaluation failed for ${sessionID}: ${formatError(error)}`);
        }
        // Delivery runs even when evaluation failed: ledger seeding, queue
        // routing, and queued transient Hook content must not slip a dispatch.
        const messagesBefore = messages.length;
        this.ruleDelivery.deliverTransientDispatch({
            sessionID,
            matchedRules: ephemeralRules,
            messages: messages,
        });
        for (const appended of messages.slice(messagesBefore)) {
            input.messages.push(internalToV2Message(appended));
        }
        const retriedRules = await this.ruleDelivery.retryPendingAdmissions(sessionID);
        const retriedPaths = retriedRules.map(rule => rule.identity ?? rule.relativePath);
        if (refreshMatchedState) {
            const paths = new Set(matchedForState.map(rule => rule.filePath));
            for (const path of retriedPaths)
                paths.add(path);
            await this.matchedRulesStateStore.writeIfChanged(sessionID, [...paths]);
        }
        else if (retriedPaths.length > 0) {
            await this.matchedRulesStateStore.merge(sessionID, retriedPaths);
        }
        // Compacted-session projection: v1 used the compaction hook's
        // output.context channel; v2 has none, so the projection rides the
        // next context dispatch.
        this.deliverCompactionProjection(sessionID, input.messages);
    }
    deliverCompactionProjection(sessionID, messages) {
        let compacted = false;
        this.sessionStore.upsert(sessionID, state => {
            compacted = state.compacted === true;
            if (compacted)
                state.compacted = false;
        });
        if (!compacted)
            return;
        const projection = this.sessionWorkingContext.workingContext.prepareForCompaction(sessionID);
        if (!projection) {
            this.debugLog(`No context paths for session ${sessionID} during compaction`);
            return;
        }
        if (Array.isArray(messages)) {
            messages.push({
                id: 'msg_rules_compact_projection',
                role: 'user',
                content: [{ type: 'text', text: projection }],
            });
        }
        this.debugLog(`Added Working-context projection to dispatch for session ${sessionID}`);
    }
    async ensureSessionRuleSnapshot(sessionID) {
        const existing = this.sessionStore.get(sessionID)?.ruleSnapshots;
        if (existing)
            return existing;
        let pending = this.snapshotPromises.get(sessionID);
        if (!pending) {
            pending = loadRuleSnapshots(this.ruleFiles);
            this.snapshotPromises.set(sessionID, pending);
        }
        try {
            const loaded = await pending;
            this.sessionStore.upsert(sessionID, state => {
                if (!state.ruleSnapshots)
                    state.ruleSnapshots = loaded;
            });
            return this.sessionStore.get(sessionID)?.ruleSnapshots ?? loaded;
        }
        finally {
            if (this.snapshotPromises.get(sessionID) === pending) {
                this.snapshotPromises.delete(sessionID);
            }
        }
    }
    async buildSessionRuleMatchContext(sessionID, userPrompt, modelID, agentType) {
        const fileObservations = this.fileObservationContext.getForMatching(sessionID);
        const availableToolIDs = await this.clientAdapter.queryAvailableToolIDs(this.availableToolIDs);
        return buildRuleMatchContext({
            fileObservations,
            userPrompt,
            availableToolIDs,
            modelID,
            agentType,
            projectDirectory: this.directory,
            debugLog: this.debugLog,
        });
    }
    async evaluateSessionRules(input) {
        const snapshots = await this.ensureSessionRuleSnapshot(input.sessionID);
        const selected = input.selectSnapshot
            ? snapshots.filter(input.selectSnapshot)
            : snapshots;
        const context = await this.buildSessionRuleMatchContext(input.sessionID, input.userPrompt, input.modelID, input.agentType);
        return matchRuleSnapshots(selected, context);
    }
    toDeliveryRules(matches) {
        return matches.map(rule => ({
            identity: rule.filePath,
            relativePath: rule.relativePath,
            name: rule.name,
            content: rule.strippedContent,
        }));
    }
    /**
     * Session `prompt` hook: durable-rule delivery per admitted user prompt.
     * Replaces v1's chat.message handler. Delivery reuses the existing
     * RuleDelivery engine against a virtual output, then publishes each
     * appended durable part via ctx.session.synthetic: v2 hook handlers
     * cannot append parts to the user message, and synthetic messages persist
     * into history so the ledger keeps working.
     */
    async onSessionPrompt(input) {
        try {
            const sessionID = input?.sessionID;
            const promptText = input?.prompt?.text;
            if (!sessionID || !promptText)
                return;
            // Defensive: a legacy prompt-path admission in flight (or any other
            // replay of our own framing) must never be treated as a user turn.
            if (promptText.startsWith('<system-message>'))
                return;
            this.sessionStore.upsert(sessionID, state => {
                state.matchedStateTracking = false;
            });
            const captured = captureSessionPrompt(input, this.sessionStore, this.debugLog);
            // Accumulate paths from history before durable-turn preparation so
            // matching sees current and restored paths together.
            await this.sessionWorkingContext.workingContext.prepareDurableTurn(sessionID);
            let matched = [];
            if (captured?.userPrompt) {
                const state = this.sessionStore.get(sessionID);
                matched = await this.evaluateSessionRules({
                    sessionID,
                    userPrompt: captured.userPrompt,
                    modelID: state?.lastModelID,
                    agentType: state?.lastAgentType,
                });
            }
            const durableMatches = matched.filter(rule => rule.lifetime === 'durable');
            const messageID = input?.messageID;
            const output = {};
            const result = await this.ruleDelivery.deliverDurableTurn({
                sessionID,
                ...(messageID !== undefined ? { messageID } : {}),
                matchedRules: this.toDeliveryRules(durableMatches),
                output,
            });
            if (result !== 'accepted')
                return;
            const sink = this.deliverySink;
            if (!sink) {
                throw new Error('ctx.session.synthetic is unavailable');
            }
            for (const part of output.parts ?? []) {
                if (part.type !== 'text' || typeof part.id !== 'string')
                    continue;
                // v2 validates synthetic ids as Session.Message.ID ("msg_" prefix);
                // the codec's "prt_rules_" part id is an internal identity and must
                // be converted to idempotency-stable message form.
                // resume:false is required: the prompt hook runs before the user
                // message is dispatched, so a scheduled run would execute on a
                // context containing only the rule block.
                await sink.synthetic({
                    sessionID,
                    id: syntheticMessageId(part.id),
                    text: typeof part.text === 'string' ? part.text : '',
                    ...(part.metadata !== undefined ? { metadata: part.metadata } : {}),
                    resume: false,
                });
            }
            if (captured?.userPrompt) {
                await this.matchedRulesStateStore.write(sessionID, matched.map(r => r.filePath));
                this.sessionStore.upsert(sessionID, state => {
                    state.matchedStateTracking = true;
                });
            }
        }
        catch (error) {
            this.debugLog(`session.prompt handler failed: ${formatError(error)}`);
        }
    }
    /** @throws when a blocking PreToolUse hook matches. */
    async evaluateAndQueueHooks(hookType, sessionID, toolName, args) {
        await this.toolHookFlow.evaluateAndQueueHooks(hookType, sessionID, toolName, args);
    }
}
async function eventDomainSubscribe(eventDomain, signal) {
    return eventDomain.subscribe({ signal });
}
function extractToolResultText(result) {
    const content = result?.content;
    if (typeof content === 'string')
        return content;
    if (Array.isArray(content)) {
        const texts = [];
        for (const value of content) {
            if (value !== null &&
                typeof value === 'object' &&
                value.type === 'text' &&
                typeof value.text === 'string') {
                texts.push(value.text);
            }
        }
        if (texts.length > 0)
            return texts.join('\n');
    }
    const output = result?.output;
    if (typeof output === 'string')
        return output;
    return undefined;
}
// v2 synthetic admission validates ids as Session.Message.ID ("msg_"
// prefix) and rejects anything else. Derive a stable "msg_" id from the
// codec part id so retries with the same rules keep idempotency.
function syntheticMessageId(partId) {
    if (partId.startsWith('msg_'))
        return partId;
    return `msg_${partId}`;
}
function latestUserPromptFromMessages(messages) {
    for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        if (message?.info?.role !== 'user')
            continue;
        const parts = message.parts ?? [];
        for (const part of parts) {
            if (part.synthetic)
                continue;
            if (part.type === 'text' && part.text)
                return part.text;
        }
    }
    return undefined;
}
function internalToV2ContentPart(part) {
    return {
        type: 'text',
        text: part.text ?? '',
        ...(part.metadata !== undefined ? { metadata: part.metadata } : {}),
    };
}
function internalToV2Message(message) {
    return {
        ...(message.info?.id !== undefined ? { id: message.info.id } : {}),
        role: message.info?.role ?? 'user',
        content: (message.parts ?? []).map(internalToV2ContentPart),
    };
}
//# sourceMappingURL=orchestrator.js.map