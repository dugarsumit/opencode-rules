import { type FileObservation } from './file-observation.js';
import { type MessageWithInfo } from './message-extraction.js';
import type { RawHistoryResult } from '../delivery/rule-delivery-history.js';
import type { SessionStore } from './session-store.js';
import type { DebugLog } from '../shared/debug.js';
export interface WorkingContext {
    seedFromSuppliedMessages(sessionID: string, messages: readonly MessageWithInfo[]): boolean;
    prepareDurableTurn(sessionID: string): Promise<void>;
    recordMessageParts(sessionID: string, parts: readonly unknown[]): void;
    recordObservations(sessionID: string, observations: readonly FileObservation[]): void;
    invalidateHistoryReads(sessionID: string): void;
    prepareForCompaction(sessionID: string): string | undefined;
}
export interface SessionWorkingContext {
    workingContext: WorkingContext;
    rawHistory: {
        readHistory(sessionID: string): Promise<RawHistoryResult>;
    };
}
export interface SessionWorkingContextOptions {
    sessionStore: SessionStore;
    projectDirectory: string;
    readHistory: (sessionID: string) => Promise<RawHistoryResult>;
    debugLog: DebugLog;
}
export declare function createSessionWorkingContext(opts: SessionWorkingContextOptions): SessionWorkingContext;
//# sourceMappingURL=session-working-context.d.ts.map