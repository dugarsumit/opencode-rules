export interface MatchedRulesState {
    sessionID: string;
    matchedRulePaths: string[];
    evaluatedAt: number;
}
interface MatchedRulesStateStoreOptions {
    stateDir?: string;
}
export declare class MatchedRulesStateStore {
    private readonly stateDir;
    private readonly writeQueues;
    private readonly lastWrittenPaths;
    constructor(opts?: MatchedRulesStateStoreOptions);
    write(sessionID: string, matchedPaths: readonly string[]): Promise<void>;
    writeIfChanged(sessionID: string, matchedPaths: readonly string[]): Promise<void>;
    merge(sessionID: string, matchedPaths: readonly string[]): Promise<void>;
    private assertValidSessionID;
    private enqueue;
    private doAtomicWrite;
}
export declare function readMatchedRulesState(sessionID: string, options?: {
    stateDir?: string;
}): Promise<MatchedRulesState | null>;
export {};
//# sourceMappingURL=matched-rules-state.d.ts.map