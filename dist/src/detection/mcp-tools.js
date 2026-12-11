function sanitizeMcpClientName(name) {
    return name.replace(/[^a-zA-Z0-9_-]/g, '_');
}
function serverStatusTag(server) {
    if (server === null || typeof server !== 'object')
        return undefined;
    return server.status;
}
function fromStatusList(servers) {
    const capabilityIDs = [];
    for (const server of servers) {
        const status = serverStatusTag(server);
        // v2 tags McpServer.status as an object ({ status: 'connected' }); the
        // plain-string form is accepted defensively.
        const statusValue = status !== null && typeof status === 'object'
            ? status.status
            : status;
        if (statusValue !== 'connected')
            continue;
        const name = server.name;
        if (typeof name !== 'string' || name.length === 0)
            continue;
        const sanitized = sanitizeMcpClientName(name);
        if (sanitized) {
            capabilityIDs.push(`mcp_${sanitized}`);
        }
    }
    return capabilityIDs;
}
// Accepts both the v1 map form and the v2 McpServer[] form so the legacy
// map path keeps working where it is still supplied.
export function extractConnectedMcpCapabilityIDs(status) {
    if (!status || typeof status !== 'object')
        return [];
    if (Array.isArray(status))
        return fromStatusList(status);
    if (Array.isArray(status.data)) {
        return fromStatusList(status.data);
    }
    const statusMap = status;
    const capabilityIDs = [];
    for (const [clientName, clientStatus] of Object.entries(statusMap)) {
        if (clientStatus?.status === 'connected') {
            const sanitized = sanitizeMcpClientName(clientName);
            if (sanitized) {
                capabilityIDs.push(`mcp_${sanitized}`);
            }
        }
    }
    return capabilityIDs;
}
//# sourceMappingURL=mcp-tools.js.map