import { type DeliveryLedgerFacts, type DeliveryPart } from './rule-delivery-codec.js';
import { type RawHistoryAdapter } from './rule-delivery-history.js';
import { type DebugLog } from '../shared/debug.js';
import type { MatchedRuleContent } from './rule-delivery.js';
import { type DeliveryState } from './delivery-state.js';
type PersistAdmission = (sessionID: string, part: DeliveryPart) => Promise<void>;
export declare class DeliveryLedger {
    private readonly rawHistory;
    private readonly debugLog;
    private readonly persistAdmission;
    constructor(options: {
        rawHistory: RawHistoryAdapter;
        persistAdmission?: PersistAdmission | undefined;
        debugLog?: DebugLog | undefined;
    });
    decodeHistory(sessionID: string): Promise<DeliveryLedgerFacts | undefined>;
    replaceLedger(state: DeliveryState, facts: DeliveryLedgerFacts): void;
    queuePendingRules(state: DeliveryState, rules: readonly MatchedRuleContent[]): boolean;
    persistPendingRules(sessionID: string, state: DeliveryState): Promise<MatchedRuleContent[] | undefined>;
}
export {};
//# sourceMappingURL=delivery-ledger.d.ts.map