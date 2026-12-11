import { type DiscoveredRule } from '../rules/rule-discovery.js';
import { type DebugLog } from '../shared/debug.js';
import type { SessionStore } from '../session/session-store.js';
import type { MatchedRulesStateStore } from '../session/matched-rules-state.js';
export interface V2ToolExecuteBeforeInput {
    tool?: string;
    sessionID?: string;
    agent?: string;
    messageID?: string;
    id?: string;
    input?: unknown;
}
export interface V2ToolExecuteAfterInput {
    tool?: string;
    sessionID?: string;
    agent?: string;
    messageID?: string;
    id?: string;
    input?: unknown;
    status?: string;
    result?: {
        output?: unknown;
        content?: unknown;
        metadata?: unknown;
    };
    error?: unknown;
}
export interface V2SessionContextInput {
    sessionID?: string;
    agent?: string;
    /** v2 hook shape: Model.Ref ({ providerID, id, variant? }); id is the model ID. */
    model?: {
        id?: string;
        providerID?: string;
        variant?: string;
    };
    messages?: unknown;
    tools?: Record<string, unknown>;
}
export interface V2SessionPromptInput {
    sessionID?: string;
    messageID?: string;
    prompt?: {
        text?: string;
    };
}
export interface V2EventInput {
    type?: string;
    data?: {
        sessionID?: unknown;
    };
}
export interface V2DeliverySink {
    /** Durable injection: ctx.session.synthetic. */
    synthetic(input: {
        sessionID: string;
        id: string;
        text: string;
        metadata?: Record<string, unknown>;
        resume?: boolean;
    }): Promise<unknown>;
}
interface HookRegistration {
    dispose(): Promise<void>;
}
interface OpenCodeRulesRuntimeOptions {
    client: unknown;
    directory: string;
    projectDirectory: string;
    ruleFiles: DiscoveredRule[];
    sessionStore: SessionStore;
    matchedRulesStateStore: MatchedRulesStateStore;
    debugLog?: DebugLog;
}
export declare class OpenCodeRulesRuntime {
    private directory;
    private ruleFiles;
    private sessionStore;
    private matchedRulesStateStore;
    private debugLog;
    private clientAdapter;
    private toolHookFlow;
    private ruleDelivery;
    private sessionWorkingContext;
    private fileObservationContext;
    private snapshotPromises;
    private availableToolIDs;
    private deliverySink;
    constructor(opts: OpenCodeRulesRuntimeOptions);
    /**
     * Registers the v2 hooks on a plugin context and starts the event loop.
     * Returns a cleanup function disposing registrations and stopping the
     * event loop. The registered callbacks stay reachable through the context
     * for tests, which pass a mock context and invoke handlers directly.
     */
    wire(context: {
        tool: {
            hook(name: 'execute.before', handler: (input: V2ToolExecuteBeforeInput) => Promise<void> | void): Promise<HookRegistration>;
            hook(name: 'execute.after', handler: (input: V2ToolExecuteAfterInput) => Promise<void> | void): Promise<HookRegistration>;
        };
        session: {
            hook(name: 'context', handler: (input: V2SessionContextInput) => Promise<void> | void): Promise<HookRegistration>;
            hook(name: 'prompt', handler: (input: V2SessionPromptInput) => Promise<void> | void): Promise<HookRegistration>;
            synthetic?: V2DeliverySink['synthetic'];
        };
        event: {
            subscribe(options?: {
                signal?: AbortSignal;
            }): AsyncIterable<V2EventInput>;
        };
    }): Promise<() => Promise<void>>;
    private runEventLoop;
    /**
     * v2 event stream. The v1 `message.removed` event is gone; revert events
     * (staged/committed/cleared) are the message-removal mechanism that can
     * drop a durable delivery part from history.
     */
    private onEvent;
    private onToolExecuteBefore;
    private onToolExecuteAfter;
    private admitObservationMatches;
    /**
     * Session `context` hook: per-dispatch transient injection. Replaces v1's
     * experimental.chat.messages.transform; mutates input.messages in place.
     */
    private onSessionContext;
    private deliverCompactionProjection;
    private ensureSessionRuleSnapshot;
    private buildSessionRuleMatchContext;
    private evaluateSessionRules;
    private toDeliveryRules;
    /**
     * Session `prompt` hook: durable-rule delivery per admitted user prompt.
     * Replaces v1's chat.message handler. Delivery reuses the existing
     * RuleDelivery engine against a virtual output, then publishes each
     * appended durable part via ctx.session.synthetic: v2 hook handlers
     * cannot append parts to the user message, and synthetic messages persist
     * into history so the ledger keeps working.
     */
    private onSessionPrompt;
    /** @throws when a blocking PreToolUse hook matches. */
    private evaluateAndQueueHooks;
}
export {};
//# sourceMappingURL=orchestrator.d.ts.map