export interface FileObservation {
    path: string;
    tool: string;
    content: string;
}
export interface RawToolEvent {
    tool: string;
    args: unknown;
    output?: string;
}
export interface HistoryToolPart {
    type?: unknown;
    tool?: unknown;
    state?: {
        status?: unknown;
        input?: unknown;
        output?: unknown;
    };
    /** Legacy AI SDK invocation shape. */
    toolInvocation?: {
        toolName?: unknown;
        args?: unknown;
    };
}
export declare function normalizeObservations(event: RawToolEvent): FileObservation[];
export declare function extractObservationsFromMessageParts(parts: readonly unknown[]): FileObservation[];
//# sourceMappingURL=file-observation.d.ts.map