import { logWarning } from '../../src/shared/debug.js';
// Color values are hex strings or RGBA-shaped objects. Duck-typing instead of
// instanceof: host theme values may come from a different @opentui/core copy.
function isColorValue(value) {
    if (typeof value === 'string')
        return value.length > 0;
    return (typeof value === 'object' &&
        value !== null &&
        typeof value.r === 'number' &&
        typeof value.equals === 'function');
}
function pickColor(root, paths) {
    for (const keys of paths) {
        let cursor = root;
        for (const key of keys) {
            if (typeof cursor !== 'object' || cursor === null) {
                cursor = undefined;
                break;
            }
            cursor = cursor[key];
        }
        if (isColorValue(cursor))
            return cursor;
    }
    return undefined;
}
// Flat runtime shape first (the running host uses theme.text/muted/success),
// then legacy wrapper and nested shapes.
const TEXT_PATHS = [
    ['text'],
    ['current', 'text'],
    ['text', 'base'],
    ['text', 'default'],
];
const SUBDUED_PATHS = [
    ['muted'],
    ['textMuted'],
    ['current', 'muted'],
    ['current', 'textMuted'],
    ['text', 'muted'],
    ['text', 'subdued'],
];
const SUCCESS_PATHS = [
    ['success'],
    ['current', 'success'],
    ['text', 'feedback', 'success', 'base'],
    ['text', 'feedback', 'success', 'default'],
];
export function resolveSidebarColors(theme) {
    const root = (theme ?? {});
    const colors = {
        text: pickColor(root, TEXT_PATHS),
        subdued: pickColor(root, SUBDUED_PATHS),
        success: pickColor(root, SUCCESS_PATHS),
    };
    const missing = Object.keys(colors).filter(key => colors[key] === undefined);
    if (missing.length > 0) {
        logWarning('sidebar theme colors unresolved', {
            missing,
            themeKeys: Object.keys(root),
        });
    }
    return colors;
}
export function fgProps(color) {
    return color === undefined ? {} : { fg: color };
}
//# sourceMappingURL=theme-colors.js.map