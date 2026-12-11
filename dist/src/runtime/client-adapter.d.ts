import type { DebugLog } from '../shared/debug.js';
import type { RawHistoryResult } from '../delivery/rule-delivery-history.js';
import type { DeliveryPart } from '../delivery/rule-delivery-codec.js';
/**
 * Structural view of the opencode v2 client surface this plugin consumes.
 * The v2 plugin context IS the client (v1's `pluginInput.client` is gone),
 * so adapters receive the context object itself. Session history in v2 is
 * `session.context({ sessionID })` -> SessionMessageInfo[]; the v1
 * `session.messages` and `tool.ids` RPCs are gone.
 */
export interface OpenCodeClient {
    session?: {
        synthetic?: (input: {
            sessionID: string;
            id?: string;
            text: string;
            description?: string;
            metadata?: Record<string, unknown>;
            resume?: boolean;
        }) => Promise<unknown>;
        context?: (input: {
            sessionID: string;
        }) => Promise<{
            data?: unknown;
        }>;
    };
    mcp?: {
        list?: (input?: {
            location?: {
                directory?: string;
                workspace?: string;
            };
        }) => Promise<{
            data?: unknown;
        }>;
    };
}
export declare class OpenCodeClientAdapter {
    private readonly client;
    private readonly directory;
    private readonly debugLog;
    constructor(options: {
        client: OpenCodeClient;
        directory: string;
        debugLog: DebugLog;
    });
    persistRuleAdmission(sessionID: string, part: DeliveryPart): Promise<void>;
    readClientHistory(sessionID: string): Promise<RawHistoryResult>;
    queryAvailableToolIDs(contextToolIDs?: readonly string[]): Promise<string[]>;
}
//# sourceMappingURL=client-adapter.d.ts.map