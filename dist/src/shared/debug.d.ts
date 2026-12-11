export type DebugLog = (message: string) => void;
export declare function createDebugLog(prefix?: string): DebugLog;
export declare function formatError(error: unknown): string;
export declare function logWarning(context: string, error: unknown): void;
export declare function logError(context: string, error: unknown): void;
//# sourceMappingURL=debug.d.ts.map