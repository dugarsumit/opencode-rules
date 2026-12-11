import { buildRuleAdmissionPart, decodeRawHistory, } from './rule-delivery-codec.js';
import {} from './rule-delivery-history.js';
import { createDebugLog, formatError } from '../shared/debug.js';
import { deliveryKey, hasDeliveryKey, } from './delivery-state.js';
export class DeliveryLedger {
    rawHistory;
    debugLog;
    persistAdmission;
    constructor(options) {
        this.rawHistory = options.rawHistory;
        this.debugLog = options.debugLog ?? createDebugLog();
        this.persistAdmission = options.persistAdmission;
    }
    async decodeHistory(sessionID) {
        let result;
        try {
            result = await this.rawHistory.readHistory(sessionID);
        }
        catch (error) {
            this.debugLog(`History read failed for ${sessionID}: ${formatError(error)}`);
            return undefined;
        }
        if (!result.ok)
            return undefined;
        return decodeRawHistory(result.messages);
    }
    replaceLedger(state, facts) {
        state.ruleKeys = new Set(facts.ruleKeys);
        state.hookKeys = new Set(facts.hookKeys);
        state.ledgerRevision++;
    }
    queuePendingRules(state, rules) {
        let added = false;
        for (const rule of rules) {
            if (hasDeliveryKey(state.ruleKeys, rule) ||
                state.pendingRuleQueue.some(pending => deliveryKey(pending) === deliveryKey(rule))) {
                continue;
            }
            state.pendingRuleQueue.push(rule);
            added = true;
        }
        return added;
    }
    async persistPendingRules(sessionID, state) {
        if (!this.persistAdmission) {
            return undefined;
        }
        if (state.pendingRuleQueue.length === 0) {
            return [];
        }
        const pending = state.pendingRuleQueue.filter(rule => !hasDeliveryKey(state.ruleKeys, rule));
        if (pending.length === 0) {
            state.pendingRuleQueue = [];
            return [];
        }
        try {
            await this.persistAdmission(sessionID, buildRuleAdmissionPart(pending, sessionID));
        }
        catch (error) {
            this.debugLog(`Rule admission persistence failed for ${sessionID}: ${formatError(error)}`);
            return undefined;
        }
        for (const rule of pending)
            state.ruleKeys.add(deliveryKey(rule));
        const accepted = new Set(pending.map(deliveryKey));
        state.pendingRuleQueue = state.pendingRuleQueue.filter(rule => !accepted.has(deliveryKey(rule)));
        return pending;
    }
}
//# sourceMappingURL=delivery-ledger.js.map