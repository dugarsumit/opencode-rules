interface ToolInvocationPart {
    type: 'tool-invocation';
    toolInvocation: {
        toolName: string;
        args: Record<string, unknown>;
    };
}
interface OpenCodeToolPart {
    type: 'tool';
    tool: string;
    state?: {
        input?: unknown;
    };
}
interface TextPart {
    type: 'text';
    text: string;
    synthetic?: boolean;
}
export type MessagePart = ToolInvocationPart | OpenCodeToolPart | TextPart | {
    type: string;
};
export interface Message {
    role: string;
    parts: MessagePart[];
}
export declare function extractFilePathsFromMessages(messages: Message[]): string[];
export declare function extractToolCallPaths(toolName: string, args: unknown): string[];
export interface MessagePartWithSession {
    type?: string;
    text?: string;
    sessionID?: string;
    synthetic?: boolean;
    id?: string;
    callID?: string;
    tool?: string;
    state?: {
        status?: unknown;
        input?: unknown;
    };
    /** v2 history adapter: tool result text on a tool part. */
    output?: string;
    metadata?: unknown;
}
export interface MessageWithInfo {
    info?: {
        id?: string;
        role?: string;
        sessionID?: string;
    };
    parts?: MessagePartWithSession[];
}
export declare function extractTextFromParts(parts: Array<{
    type?: string;
    text?: string;
    synthetic?: boolean;
}>): string;
export declare function normalizeContextPath(filePath: string, baseDir: string): string;
export declare function sanitizePathForContext(filePath: string): string;
export declare function extractSessionID(messages: MessageWithInfo[]): string | undefined;
export declare function extractLatestUserPrompt(messages: MessageWithInfo[]): string | undefined;
export declare function filterValidMessages(messages: MessageWithInfo[]): Message[];
export declare function extractSlashCommand(prompt?: string): string | undefined;
export {};
//# sourceMappingURL=message-extraction.d.ts.map