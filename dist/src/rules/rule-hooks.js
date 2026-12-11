export function serializeToolArgs(args) {
    return JSON.stringify(args);
}
export function evaluateHooks(hooks, context) {
    return hooks.filter(h => {
        if (h.type !== context.hookType)
            return false;
        if (h.tool !== '*' && h.tool !== context.toolName)
            return false;
        try {
            const regex = new RegExp(h.match);
            return regex.test(context.serializedArgs);
        }
        catch {
            return false;
        }
    });
}
//# sourceMappingURL=rule-hooks.js.map