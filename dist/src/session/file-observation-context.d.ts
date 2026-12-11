import { type FileObservation } from './file-observation.js';
import type { RawToolEvent } from './file-observation.js';
interface FileObservationContextOptions {
    projectDirectory: string;
    maxSessions?: number;
}
export interface FileObservationContext {
    recordToolEvent(sessionID: string, event: RawToolEvent): FileObservation[];
    recordObservations(sessionID: string, observations: readonly FileObservation[]): void;
    getForMatching(sessionID: string): FileObservation[];
}
export declare function createFileObservationContext(options: FileObservationContextOptions): FileObservationContext;
export {};
//# sourceMappingURL=file-observation-context.d.ts.map