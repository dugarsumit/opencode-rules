import { BoundedSessionMap } from '../shared/bounded-session-map.js';
import { ruleKeyFor } from './rule-delivery-codec.js';
export function createDeliveryState() {
    return {
        ruleKeys: new Set(),
        hookKeys: new Set(),
        ledgerRevision: 0,
        seededFromHistory: false,
        needsRescan: false,
        pendingCompactionHeal: false,
        pendingHookQueue: [],
        pendingRuleQueue: [],
        durableHookQueue: [],
        transientHookQueue: [],
        transientTurn: undefined,
    };
}
export function deliveryKey(rule) {
    return ruleKeyFor(rule.identity ?? rule.relativePath);
}
export function hasDeliveryKey(keys, rule) {
    return (keys.has(deliveryKey(rule)) ||
        (rule.identity !== undefined && keys.has(ruleKeyFor(rule.relativePath))));
}
export class DeliveryStateStore {
    states;
    operationTails = new Map();
    constructor(maxSessions) {
        this.states = new BoundedSessionMap({
            minBound: 1,
            max: maxSessions ?? 100,
            isEvictable: sessionID => !this.operationTails.has(sessionID),
        });
    }
    getState(sessionID) {
        return this.states.ensure(sessionID, createDeliveryState);
    }
    async serialize(sessionID, operation) {
        const previous = this.operationTails.get(sessionID) ?? Promise.resolve();
        const result = previous.then(operation);
        const tail = result.then(() => undefined, () => undefined);
        this.operationTails.set(sessionID, tail);
        try {
            return await result;
        }
        finally {
            // Deleting the tail before evicting unprotects this session in the
            // same settle path.
            if (this.operationTails.get(sessionID) === tail) {
                this.operationTails.delete(sessionID);
            }
            this.states.evict();
        }
    }
}
//# sourceMappingURL=delivery-state.js.map