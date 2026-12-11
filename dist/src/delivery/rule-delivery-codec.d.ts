export interface DeliveryPart {
    id?: string;
    type?: string;
    text?: string;
    synthetic?: boolean;
    sessionID?: string;
    messageID?: string;
    metadata?: {
        ruleKeys?: string[];
        hookKeys?: string[];
        [key: string]: unknown;
    };
    [key: string]: unknown;
}
export interface SyntheticPart extends DeliveryPart {
    id: string;
    type: 'text';
    text: string;
    synthetic: true;
}
export interface DurablePartOwner {
    sessionID: string;
    messageID: string;
}
export interface DeliveryRule {
    identity?: string;
    relativePath: string;
    name?: string;
    content: string;
}
export interface TransientMessage {
    info: {
        id: string;
        role: 'user';
    } & Record<string, unknown>;
    parts: SyntheticPart[];
}
export interface DeliveryLedgerFacts {
    ruleKeys: Set<string>;
    hookKeys: Set<string>;
}
export interface TransientPresenceFacts {
    /** Every message and part identifier in the dispatch, not delivery IDs only. */
    ids: Set<string>;
    ruleKeys: Set<string>;
    hookKeys: Set<string>;
}
export interface TransientPresenceMessage {
    info?: Record<string, unknown>;
    parts?: readonly unknown[];
}
export declare function ruleKeyFor(relativePath: string): string;
export declare function buildDurableDeliveryPart(rules: readonly DeliveryRule[], hooks: readonly DeliveryRule[], owner: DurablePartOwner): SyntheticPart;
export declare function buildRuleAdmissionPart(rules: readonly DeliveryRule[], sessionID: string): SyntheticPart;
export declare function isRuleAdmissionPart(value: unknown): boolean;
export declare function buildTransientDeliveryMessage(rules: readonly DeliveryRule[], hooks: readonly DeliveryRule[], baseInfo: Record<string, unknown>): TransientMessage;
export declare function isTransientMessageId(id: unknown): boolean;
export declare function decodeRawHistory(messages: readonly unknown[]): DeliveryLedgerFacts;
export declare function decodeTransientPresence(messages: readonly TransientPresenceMessage[]): TransientPresenceFacts;
//# sourceMappingURL=rule-delivery-codec.d.ts.map