import { discoverRuleFiles } from '../rules/rule-discovery.js';
import { OpenCodeRulesRuntime } from './orchestrator.js';
import { SessionStore } from '../session/session-store.js';
import { MatchedRulesStateStore } from '../session/matched-rules-state.js';
import { type DebugLog } from '../shared/debug.js';
export interface CreateRuntimeOptions {
    client: unknown;
    directory: string;
    projectDirectory: string;
    /** Already resolved to absolute paths; ignored when ruleFiles is supplied. */
    additionalRuleDirectories?: readonly string[];
    ruleFiles?: DiscoveredRuleInput[];
    sessionStore?: SessionStore;
    matchedRulesStateStore?: MatchedRulesStateStore;
    debugLog?: DebugLog;
}
type DiscoveredRuleInput = Awaited<ReturnType<typeof discoverRuleFiles>>[number];
/**
 * Builds the runtime with its own per-plugin stores by default. Tests may
 * inject a SessionStore (state inspection) or a MatchedRulesStateStore
 * pointed at a temp stateDir (sidebar state port).
 */
export declare function createRuntime(opts: CreateRuntimeOptions): Promise<OpenCodeRulesRuntime>;
export {};
//# sourceMappingURL=create-runtime.d.ts.map