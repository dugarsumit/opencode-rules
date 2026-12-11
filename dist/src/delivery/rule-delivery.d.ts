import { type DeliveryPart } from './rule-delivery-codec.js';
import { type RawHistoryAdapter } from './rule-delivery-history.js';
import { type DebugLog } from '../shared/debug.js';
import type { RuleLifetime } from '../rules/rule-filter.js';
export interface RuleDelivery {
    deliverDurableTurn(input: DurableTurnInput): Promise<DurableTurnResult>;
    deliverTransientDispatch(input: TransientDispatchInput): void;
    retryPendingAdmissions(sessionID: string): Promise<MatchedRuleContent[]>;
    admitDurableMatches(input: DurableAdmissionInput): Promise<DurableAdmissionResult>;
    markCompacted(sessionID: string): void;
    markHistoryChanged(sessionID: string): void;
    queueMatchedHooks(input: MatchedHooksInput): void;
}
export type DurableTurnResult = 'accepted' | 'deferred';
export type DurableAdmissionResult = 'accepted' | 'pending' | 'duplicate';
export interface MatchedRuleContent {
    identity?: string;
    relativePath: string;
    name?: string;
    content: string;
}
export interface DurableTurnOutput {
    parts?: DeliveryPart[];
}
export interface DurableTurnInput {
    sessionID: string;
    messageID?: string;
    matchedRules: readonly MatchedRuleContent[];
    output: DurableTurnOutput;
}
export interface DurableAdmissionInput {
    sessionID: string;
    rules: readonly MatchedRuleContent[];
}
export interface MatchedHookContent extends MatchedRuleContent {
    lifetime: RuleLifetime;
}
export interface MatchedHooksInput {
    sessionID: string;
    hooks: readonly MatchedHookContent[];
}
export interface TransientDispatchMessage {
    info?: Record<string, unknown>;
    parts?: unknown[];
}
export interface TransientDispatchInput {
    sessionID: string;
    matchedRules: readonly MatchedRuleContent[];
    messages: TransientDispatchMessage[];
}
type RuleDeliveryOptions = {
    rawHistory: RawHistoryAdapter;
    persistAdmission?: (sessionID: string, part: DeliveryPart) => Promise<void>;
    debugLog?: DebugLog;
    maxSessions?: number;
};
export declare function createRuleDelivery(options: RuleDeliveryOptions): RuleDelivery;
export {};
//# sourceMappingURL=rule-delivery.d.ts.map