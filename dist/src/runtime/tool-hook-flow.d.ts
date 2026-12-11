import { type RuleMatchContext } from '../rules/rule-filter.js';
import type { RuleSnapshot } from '../rules/rule-discovery.js';
import { type DebugLog } from '../shared/debug.js';
import type { MatchedHooksInput } from '../delivery/rule-delivery.js';
export declare class ToolHookFlow {
    private readonly debugLog;
    private readonly projectDirectory;
    private readonly ensureSessionRuleSnapshot;
    private readonly buildMatchContext;
    private readonly queueMatchedHooks;
    constructor(options: {
        debugLog: DebugLog;
        projectDirectory: string;
        ensureSessionRuleSnapshot: (sessionID: string) => Promise<RuleSnapshot[]>;
        buildMatchContext: (sessionID: string) => Promise<RuleMatchContext>;
        queueMatchedHooks: (input: MatchedHooksInput) => void;
    });
    private executeHookSideEffect;
    /** @throws when a blocking PreToolUse hook matches. */
    evaluateAndQueueHooks(hookType: 'PreToolUse' | 'PostToolUse', sessionID: string, toolName: string, args: Record<string, unknown>): Promise<void>;
}
//# sourceMappingURL=tool-hook-flow.d.ts.map