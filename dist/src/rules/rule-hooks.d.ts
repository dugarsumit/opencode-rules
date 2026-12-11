import type { RuleHook } from './rule-metadata.js';
export interface HookEvaluationContext {
    toolName: string;
    serializedArgs: string;
    hookType: 'PreToolUse' | 'PostToolUse';
}
export declare function serializeToolArgs(args: Record<string, unknown>): string;
export declare function evaluateHooks(hooks: RuleHook[], context: HookEvaluationContext): RuleHook[];
//# sourceMappingURL=rule-hooks.d.ts.map