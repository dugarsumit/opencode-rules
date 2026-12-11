import type { MessageWithInfo } from '../session/message-extraction.js';
import type { SessionStore } from '../session/session-store.js';
import type { DebugLog } from '../shared/debug.js';
export interface CapturedTurnContext {
    modelID?: string;
    agentType?: string;
    userPrompt?: string;
}
/** Session prompt hook: capture the admitted user prompt text. */
export declare function captureSessionPrompt(input: {
    sessionID?: string;
    prompt?: {
        text?: string;
    };
}, sessionStore: SessionStore, debugLog: DebugLog): CapturedTurnContext | undefined;
/** Session context hook: capture model, agent, and any latest user prompt. */
export declare function captureSessionContext(input: {
    sessionID?: string;
    agent?: string;
    /** v2 hook shape: Model.Ref ({ providerID, id, variant? }); id is the model ID. */
    model?: {
        id?: string;
        providerID?: string;
        variant?: string;
    };
    messages?: readonly MessageWithInfo[];
}, sessionStore: SessionStore, debugLog: DebugLog): CapturedTurnContext | undefined;
//# sourceMappingURL=chat-capture.d.ts.map