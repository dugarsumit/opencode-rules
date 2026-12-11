import type { MatchedHookContent, MatchedRuleContent } from './rule-delivery.js';
export interface DeliveryState {
    ruleKeys: Set<string>;
    hookKeys: Set<string>;
    ledgerRevision: number;
    seededFromHistory: boolean;
    needsRescan: boolean;
    /** Set by markCompacted; the next durable turn re-decodes history. */
    pendingCompactionHeal: boolean;
    pendingHookQueue: MatchedHookContent[];
    pendingRuleQueue: MatchedRuleContent[];
    durableHookQueue: MatchedHookContent[];
    transientHookQueue: MatchedHookContent[];
    transientTurn: {
        id: string;
        ruleKeys: Set<string>;
        hookKeys: Set<string>;
    } | undefined;
}
export declare function createDeliveryState(): DeliveryState;
export declare function deliveryKey(rule: MatchedRuleContent): string;
export declare function hasDeliveryKey(keys: ReadonlySet<string>, rule: MatchedRuleContent): boolean;
export declare class DeliveryStateStore {
    private readonly states;
    private readonly operationTails;
    constructor(maxSessions: number | undefined);
    getState(sessionID: string): DeliveryState;
    serialize<T>(sessionID: string, operation: () => Promise<T>): Promise<T>;
}
//# sourceMappingURL=delivery-state.d.ts.map