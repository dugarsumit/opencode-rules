import type { RuleSnapshot } from '../rules/rule-discovery.js';
export interface SessionState {
    /** Only SessionWorkingContext production code reads or mutates these. */
    workingContextPaths: Set<string>;
    lastUserPrompt?: string;
    workingContextSeeded: boolean;
    /** Set when a compaction event was observed; drives the projection. */
    compacted?: boolean;
    lastModelID?: string;
    lastAgentType?: string;
    /** An accepted prompt turn arms Matched-rule state refresh for later context dispatches. */
    matchedStateTracking?: boolean;
    ruleSnapshots?: RuleSnapshot[];
}
interface SessionStoreOptions {
    max?: number;
}
export declare class SessionStore {
    private readonly states;
    constructor(opts?: SessionStoreOptions);
    setMax(limit: number): void;
    ids(): string[];
    get(sessionID: string): SessionState | undefined;
    snapshot(sessionID: string): SessionState | undefined;
    reset(): void;
    upsert(sessionID: string, mutator: (state: SessionState) => void): void;
    private createDefaultState;
}
export {};
//# sourceMappingURL=session-store.d.ts.map