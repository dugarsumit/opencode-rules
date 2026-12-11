export interface RuleMetadata {
    name?: string;
    globs?: string[];
    /** Case-sensitive literal substrings; empty array means declared but invalid (fail-closed). */
    fileContains?: string[];
    keywords?: string[];
    tools?: string[];
    model?: string[];
    agent?: string[];
    command?: string[];
    project?: string[];
    branch?: string[];
    os?: string[];
    ci?: boolean;
    match?: 'any' | 'all';
    hooks?: RuleHook[];
}
export interface RuleHook {
    type: 'PreToolUse' | 'PostToolUse';
    tool: string;
    match: string;
    block?: boolean;
    run?: string;
}
export declare function parseRuleMetadata(content: string): RuleMetadata | null;
export declare function stripFrontmatter(content: string): string;
export declare function hasConditions(meta: RuleMetadata | null | undefined): boolean;
//# sourceMappingURL=rule-metadata.d.ts.map