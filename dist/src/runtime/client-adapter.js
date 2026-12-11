import { extractConnectedMcpCapabilityIDs } from '../detection/mcp-tools.js';
import { logWarning } from '../shared/debug.js';
import { fromSessionMessages } from '../session/v2-messages.js';
export class OpenCodeClientAdapter {
    client;
    directory;
    debugLog;
    constructor(options) {
        this.client = options.client;
        this.directory = options.directory;
        this.debugLog = options.debugLog;
    }
    // Awaited no-reply admission: v2 session.synthetic with resume:false
    // never generates an assistant reply or wakes an idle session, and
    // without a description the admitted message stays hidden from the UI
    // (session.prompt always admits a visible `user` message). Invoked as a
    // method so prototype-style SDK methods keep their `this` receiver.
    async persistRuleAdmission(sessionID, part) {
        const session = this.client.session;
        if (!session?.synthetic ||
            part.type !== 'text' ||
            typeof part.text !== 'string') {
            throw new Error('OpenCode session.synthetic is unavailable');
        }
        await session.synthetic({
            ...(typeof part.messageID === 'string' ? { id: part.messageID } : {}),
            sessionID,
            text: part.text,
            ...(part.metadata ? { metadata: part.metadata } : {}),
            resume: false,
        });
    }
    async readClientHistory(sessionID) {
        const session = this.client.session;
        if (!session?.context)
            return { ok: true, messages: [] };
        try {
            const result = await session.context({ sessionID });
            const data = result?.data;
            if (!Array.isArray(data))
                return { ok: true, messages: [] };
            return { ok: true, messages: fromSessionMessages(data) };
        }
        catch (error) {
            logWarning('Failed to fetch session history', error);
            return { ok: false };
        }
    }
    async queryAvailableToolIDs(contextToolIDs) {
        const ids = new Set();
        // v2 removed the tool.ids RPC; the session context hook's tool table is
        // the source of truth for available built-in tools.
        if (contextToolIDs) {
            for (const id of contextToolIDs) {
                ids.add(id);
            }
            if (contextToolIDs.length > 0) {
                this.debugLog(`Available tools from session context: ${contextToolIDs
                    .slice(0, 10)
                    .join(', ')}${contextToolIDs.length > 10 ? '...' : ''} (${contextToolIDs.length} total)`);
            }
        }
        const mcpPromise = this.client.mcp?.list?.({
            location: { directory: this.directory },
        });
        const [mcpResult] = await Promise.allSettled([mcpPromise]);
        const logSettledError = (label, result) => {
            const message = result.reason instanceof Error
                ? result.reason.message
                : String(result.reason);
            logWarning(`Failed to query ${label}`, message);
        };
        if (mcpResult.status === 'fulfilled' && mcpResult.value) {
            const mcpIds = extractConnectedMcpCapabilityIDs(mcpResult.value.data);
            for (const id of mcpIds) {
                ids.add(id);
            }
            if (mcpIds.length > 0) {
                this.debugLog(`MCP capability IDs: ${mcpIds.join(', ')}`);
            }
        }
        else if (mcpResult.status === 'rejected') {
            logSettledError('MCP status', mcpResult);
        }
        return Array.from(ids);
    }
}
//# sourceMappingURL=client-adapter.js.map