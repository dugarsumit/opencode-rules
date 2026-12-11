import { hasConditions, type RuleMetadata } from '../../src/rules/rule-metadata.js';
export { hasConditions };
export interface SidebarRuleEntry {
    name: string;
    path: string;
    source: 'global' | 'project';
    isConditional: boolean;
    conditionSummary: string;
    metadata: RuleMetadata;
    isActive: boolean | null;
}
export interface LoadSidebarRulesResult {
    rules: SidebarRuleEntry[];
    skippedCount: number;
    hasEvaluationState: boolean;
}
export interface LoadSidebarRulesOptions {
    readonly stateDir?: string;
    readonly additionalRuleDirectories?: readonly string[];
}
export declare function loadSidebarRules(projectDir: string | null, sessionId?: string, options?: LoadSidebarRulesOptions): Promise<LoadSidebarRulesResult>;
export declare function classifyRuleScope(filePath: string, projectDir: string | null): 'global' | 'project';
export declare function formatConditionSummary(meta: RuleMetadata): string;
export declare function formatRuleDetail(entry: Pick<SidebarRuleEntry, 'conditionSummary' | 'path'>): string;
export declare function disambiguateNames(entries: SidebarRuleEntry[]): void;
//# sourceMappingURL=rules.d.ts.map