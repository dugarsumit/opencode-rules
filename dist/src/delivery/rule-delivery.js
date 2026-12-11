import { buildDurableDeliveryPart, decodeRawHistory, } from './rule-delivery-codec.js';
import {} from './rule-delivery-history.js';
import { createDebugLog, formatError } from '../shared/debug.js';
import { deliveryKey, hasDeliveryKey, DeliveryStateStore, } from './delivery-state.js';
import { DeliveryLedger } from './delivery-ledger.js';
import { TransientDispatcher } from './delivery-transient.js';
class DefaultRuleDelivery {
    debugLog;
    states;
    ledger;
    transientDispatcher;
    constructor(options) {
        this.debugLog = options.debugLog ?? createDebugLog();
        this.states = new DeliveryStateStore(options.maxSessions);
        this.ledger = new DeliveryLedger({
            rawHistory: options.rawHistory,
            persistAdmission: options.persistAdmission,
            debugLog: this.debugLog,
        });
        this.transientDispatcher = new TransientDispatcher();
    }
    async admitDurableMatches(input) {
        return this.states.serialize(input.sessionID, async () => {
            const state = this.states.getState(input.sessionID);
            if (state.needsRescan ||
                !(await this.seedFromHistory(input.sessionID, state))) {
                this.ledger.queuePendingRules(state, input.rules);
                return 'pending';
            }
            const added = this.ledger.queuePendingRules(state, input.rules);
            if (!added && state.pendingRuleQueue.length === 0)
                return 'duplicate';
            const persisted = await this.ledger.persistPendingRules(input.sessionID, state);
            return persisted === undefined ? 'pending' : 'accepted';
        });
    }
    /**
     * Seeds the ledger from live history when stale. Returns false when
     * history is unreadable, which callers treat as "still pending".
     * A pending compaction heal never re-seeds here: the dispatch-supplied
     * decode must not clobber the heal's own guarded re-read, which
     * deliverDurableTurn runs via pendingCompactionHeal.
     */
    async seedFromHistory(sessionID, state, source) {
        if (state.seededFromHistory && !state.needsRescan)
            return true;
        if (state.needsRescan && (!source || state.pendingCompactionHeal)) {
            return false;
        }
        const facts = source
            ? decodeRawHistory(source)
            : await this.ledger.decodeHistory(sessionID);
        if (!facts) {
            state.needsRescan = true;
            return false;
        }
        this.ledger.replaceLedger(state, facts);
        state.seededFromHistory = true;
        state.needsRescan = false;
        return true;
    }
    async deliverDurableTurn(input) {
        return this.states.serialize(input.sessionID, async () => {
            try {
                return await this.deliverDurable(input);
            }
            catch (error) {
                this.debugLog(`Durable delivery failed for ${input.sessionID}: ${formatError(error)}`);
                return 'deferred';
            }
        });
    }
    async deliverDurable(input) {
        const state = this.states.getState(input.sessionID);
        // Unavailable history stays deferred until a dispatch supplies
        // messages; compaction heals here instead.
        if (state.needsRescan && !state.pendingCompactionHeal)
            return 'deferred';
        if (state.pendingCompactionHeal || !state.seededFromHistory) {
            // First contact seeds the ledger; after compaction the same guarded
            // re-decode heals it. The revision guard discards a decode whose
            // read was invalidated mid-read, leaving the heal pending for the
            // next turn.
            const revision = state.ledgerRevision;
            const facts = await this.ledger.decodeHistory(input.sessionID);
            if (!facts) {
                state.needsRescan = true;
                state.pendingCompactionHeal = false;
                return 'deferred';
            }
            if (state.ledgerRevision !== revision)
                return 'deferred';
            this.ledger.replaceLedger(state, facts);
            state.seededFromHistory = true;
            state.needsRescan = false;
            state.pendingCompactionHeal = false;
        }
        this.routePendingHooks(state);
        if (!input.messageID)
            return 'deferred';
        const newRuleKeys = new Set();
        const newHookKeys = new Set();
        const newRules = [];
        const newHooks = [];
        for (const rule of input.matchedRules) {
            const key = deliveryKey(rule);
            if (hasDeliveryKey(state.ruleKeys, rule) || newRuleKeys.has(key))
                continue;
            newRuleKeys.add(key);
            newRules.push(rule);
        }
        for (const hook of state.durableHookQueue) {
            const key = deliveryKey(hook);
            if (hasDeliveryKey(state.hookKeys, hook) || newHookKeys.has(key))
                continue;
            newHookKeys.add(key);
            newHooks.push(hook);
        }
        if (newRules.length > 0 || newHooks.length > 0) {
            input.output.parts ??= [];
            input.output.parts.push(buildDurableDeliveryPart(newRules, newHooks, {
                sessionID: input.sessionID,
                messageID: input.messageID,
            }));
        }
        for (const key of newRuleKeys)
            state.ruleKeys.add(key);
        for (const key of newHookKeys)
            state.hookKeys.add(key);
        state.durableHookQueue = [];
        return 'accepted';
    }
    queueMatchedHooks(input) {
        const state = this.states.getState(input.sessionID);
        const queueIdentity = (hook) => hook.identity ?? hook.relativePath;
        for (const hook of input.hooks) {
            const identity = queueIdentity(hook);
            if ([
                ...state.pendingHookQueue,
                ...state.durableHookQueue,
                ...state.transientHookQueue,
            ].some(pending => queueIdentity(pending) === identity)) {
                continue;
            }
            state.pendingHookQueue.push(hook);
        }
        if (state.seededFromHistory && !state.needsRescan) {
            this.routePendingHooks(state);
        }
    }
    deliverTransientDispatch(input) {
        try {
            const state = this.states.getState(input.sessionID);
            this.seedFromHistory(input.sessionID, state, input.messages);
            this.routePendingHooks(state);
            const target = input.messages[input.messages.length - 1];
            if (!target || !Array.isArray(target.parts))
                return;
            this.transientDispatcher.append(input, state);
        }
        catch (error) {
            this.debugLog(`Transient delivery failed for ${input.sessionID}: ${formatError(error)}`);
        }
    }
    async retryPendingAdmissions(sessionID) {
        return this.states.serialize(sessionID, async () => {
            const state = this.states.getState(sessionID);
            return (await this.ledger.persistPendingRules(sessionID, state)) ?? [];
        });
    }
    markCompacted(sessionID) {
        const state = this.states.getState(sessionID);
        state.ledgerRevision++;
        state.needsRescan = true;
        state.pendingCompactionHeal = true;
        state.transientTurn = undefined;
    }
    markHistoryChanged(sessionID) {
        const state = this.states.getState(sessionID);
        state.ledgerRevision++;
        state.seededFromHistory = false;
        state.needsRescan = false;
        state.transientTurn = undefined;
    }
    routePendingHooks(state) {
        for (const hook of state.pendingHookQueue) {
            const ownerIsDurable = hasDeliveryKey(state.ruleKeys, hook);
            const queue = ownerIsDurable || hook.lifetime === 'durable'
                ? state.durableHookQueue
                : state.transientHookQueue;
            queue.push(hook);
        }
        state.pendingHookQueue = [];
    }
}
export function createRuleDelivery(options) {
    return new DefaultRuleDelivery(options);
}
//# sourceMappingURL=rule-delivery.js.map