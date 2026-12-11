/** @jsxImportSource @opentui/solid */
import { type JSX } from 'solid-js';
import type { Plugin as TuiPluginNamespace } from '@opencode-ai/plugin/tui';
interface SidebarContentProps {
    sessionId: string;
    projectDir: string | null;
    additionalRuleDirectories: readonly string[];
    data: TuiPluginNamespace.Context['data'];
    theme: TuiPluginNamespace.Context['theme'];
}
export declare function SidebarContent(props: SidebarContentProps): JSX.Element;
export {};
//# sourceMappingURL=sidebar-content.d.ts.map