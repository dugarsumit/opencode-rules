import type { LoadSidebarRulesResult } from './rules.js';
export interface RulesLoadTarget {
    projectDir: string | null;
    sessionId?: string;
}
export type RulesRetryScheduler = (callback: () => void, delayMs: number) => () => void;
interface RulesLoadCoordinatorOptions {
    load: (target: RulesLoadTarget) => Promise<LoadSidebarRulesResult>;
    onReset: (target: RulesLoadTarget) => void;
    onResult: (result: LoadSidebarRulesResult, target: RulesLoadTarget) => void;
    onError: (error: unknown, target: RulesLoadTarget, reset: boolean) => void;
    schedule?: RulesRetryScheduler;
}
export interface RulesLoadCoordinator {
    reset(target: RulesLoadTarget): void;
    refresh(): void;
    dispose(): void;
}
export declare function createRulesLoadCoordinator(options: RulesLoadCoordinatorOptions): RulesLoadCoordinator;
export {};
//# sourceMappingURL=rules-load-coordinator.d.ts.map