import { type RuleMetadata } from './rule-metadata.js';
interface CachedRule {
    content: string;
    metadata: RuleMetadata | null;
    strippedContent: string;
    mtime: number;
}
export declare function clearRuleCache(): void;
export declare function getCachedRule(filePath: string): Promise<CachedRule | null>;
export interface DiscoveredRule {
    filePath: string;
    relativePath: string;
}
export interface RuleSnapshot extends DiscoveredRule {
    name: string;
    metadata: RuleMetadata | null;
    strippedContent: string;
}
export declare function loadRuleSnapshots(files: readonly DiscoveredRule[]): Promise<RuleSnapshot[]>;
export declare function discoverRuleFiles(projectDir?: string, additionalRuleDirectories?: readonly string[]): Promise<DiscoveredRule[]>;
export {};
//# sourceMappingURL=rule-discovery.d.ts.map