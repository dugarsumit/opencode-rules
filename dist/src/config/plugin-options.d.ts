export interface PluginOptions {
    readonly additionalRuleDirectories: string[];
}
export declare function parsePluginOptions(raw: Readonly<Record<string, unknown>> | undefined): PluginOptions;
export declare function resolveAdditionalRuleDirectories(entries: readonly string[], projectDir: string | null): string[];
//# sourceMappingURL=plugin-options.d.ts.map