import type { Plugin as TuiPluginNamespace } from '@opencode-ai/plugin/tui';
import type { RGBA } from '@opentui/core';
export type SidebarColor = RGBA | string | undefined;
export interface SidebarColors {
    text: SidebarColor;
    subdued: SidebarColor;
    success: SidebarColor;
}
export declare function resolveSidebarColors(theme: TuiPluginNamespace.Context['theme']): SidebarColors;
export declare function fgProps(color: SidebarColor): {
    fg?: string | RGBA;
};
//# sourceMappingURL=theme-colors.d.ts.map