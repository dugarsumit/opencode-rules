import { normalizeObservations, } from './file-observation.js';
import { normalizeContextPath } from './message-extraction.js';
import { BoundedSessionMap } from '../shared/bounded-session-map.js';
const pathComparator = (a, b) => a.path.localeCompare(b.path);
export function createFileObservationContext(options) {
    const sessions = new BoundedSessionMap({
        minBound: 1,
        max: options.maxSessions ?? 100,
    });
    const getSession = (sessionID) => {
        return sessions.ensure(sessionID, () => ({ observations: [] }));
    };
    const normalizeForContext = (observation) => ({
        ...observation,
        path: normalizeContextPath(observation.path, options.projectDirectory),
    });
    const recordNormalized = (sessionID, observations) => {
        if (observations.length === 0)
            return;
        const session = getSession(sessionID);
        session.observations.push(...observations);
    };
    return {
        recordToolEvent: (sessionID, event) => {
            const observations = normalizeObservations(event).map(normalizeForContext);
            recordNormalized(sessionID, observations);
            return observations;
        },
        recordObservations: (sessionID, observations) => {
            recordNormalized(sessionID, observations.map(normalizeForContext));
        },
        getForMatching: sessionID => {
            const session = sessions.touch(sessionID);
            if (!session)
                return [];
            return session.observations
                .map(observation => ({ ...observation }))
                .sort(pathComparator);
        },
    };
}
//# sourceMappingURL=file-observation-context.js.map