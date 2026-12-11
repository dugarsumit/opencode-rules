import type { RuleSnapshot } from './rule-discovery.js';
import type { RuleMetadata } from './rule-metadata.js';
import type { FileObservation } from '../session/file-observation.js';
export type RuleLifetime = 'durable' | 'ephemeral';
export type RuleConditionKind = 'globs' | 'fileContains' | 'keywords' | 'tools' | 'model' | 'agent' | 'command' | 'project' | 'branch' | 'os' | 'ci';
export interface ConditionEvaluation {
    kind: RuleConditionKind;
    matched: boolean;
    lifetime: RuleLifetime;
}
export declare function classifyRuleLifetime(mode: 'any' | 'all', results: readonly ConditionEvaluation[]): RuleLifetime;
export declare function promptMatchesKeywords(prompt: string, keywords: string[]): boolean;
export declare function toolsMatchAvailable(availableToolIDs: string[], requiredTools: string[]): boolean;
export declare function hasFileObservationFamily(metadata: RuleMetadata | null | undefined): boolean;
export interface RuleMatchContext {
    fileObservations?: FileObservation[];
    userPrompt?: string;
    availableToolIDs?: string[];
    modelID?: string;
    agentType?: string;
    command?: string;
    projectTags?: string[];
    gitBranch?: string;
    os?: string;
    ci?: boolean;
}
export interface MatchedRuleEntry {
    filePath: string;
    relativePath: string;
    name: string;
    strippedContent: string;
    conditionResults: ConditionEvaluation[];
    lifetime: RuleLifetime;
}
export declare function matchRuleSnapshots(snapshots: readonly RuleSnapshot[], context?: RuleMatchContext): MatchedRuleEntry[];
//# sourceMappingURL=rule-filter.d.ts.map