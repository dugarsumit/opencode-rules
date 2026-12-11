import type { RuleMatchContext } from '../rules/rule-filter.js';
import type { FileObservation } from '../session/file-observation.js';
import type { DebugLog } from '../shared/debug.js';
export interface BuildRuleMatchContextOptions {
    fileObservations: FileObservation[];
    userPrompt: string | undefined;
    availableToolIDs: string[];
    modelID: string | undefined;
    agentType: string | undefined;
    projectDirectory: string;
    debugLog: DebugLog;
}
export declare function detectCiEnvironment(): boolean;
export declare function buildRuleMatchContext(opts: BuildRuleMatchContextOptions): Promise<RuleMatchContext>;
//# sourceMappingURL=match-context.d.ts.map