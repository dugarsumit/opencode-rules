import type { MessageWithInfo } from './message-extraction.js';
export interface V2ContentPart {
    type?: unknown;
    text?: unknown;
    name?: unknown;
    input?: unknown;
    result?: unknown;
}
/** AI SDK Message (session context hook): { id?, role, content: ContentPart[] }. */
export declare function fromContextMessages(messages: readonly unknown[]): MessageWithInfo[];
export interface V2SessionMessage {
    id?: unknown;
    type?: unknown;
    text?: unknown;
    metadata?: unknown;
    content?: unknown;
    state?: unknown;
}
/** Session message list (client history): SessionMessageInfo union. */
export declare function fromSessionMessages(messages: readonly unknown[]): MessageWithInfo[];
//# sourceMappingURL=v2-messages.d.ts.map