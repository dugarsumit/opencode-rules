import { extractObservationsFromMessageParts, } from './file-observation.js';
import { normalizeContextPath, sanitizePathForContext, filterValidMessages, } from './message-extraction.js';
// A transform-first seed can leave prefetched histories unconsumed; this
// bound keeps the worst case (a full history per session) negligible.
const MAX_PENDING_HISTORY_PREFETCH = 8;
const COMPACT_PROJECTION_MAX_PATHS = 20;
const pathComparator = (a, b) => a.localeCompare(b);
export function createSessionWorkingContext(opts) {
    const { sessionStore, projectDirectory, readHistory, debugLog } = opts;
    // Completed, unconsumed history reads retained once for RuleDelivery.
    const pendingHistoryPrefetch = new Map();
    // Bumped on message removal and compaction so settled reads from before
    // the invalidation can no longer apply.
    const historyRevisions = new Map();
    const inFlightReads = new Map();
    const addObservations = (sessionID, observations, markSeeded = false) => {
        if (observations.length === 0 && !markSeeded)
            return;
        sessionStore.upsert(sessionID, state => {
            for (const observation of observations) {
                state.workingContextPaths.add(normalizeContextPath(observation.path, projectDirectory));
            }
            if (markSeeded)
                state.workingContextSeeded = true;
        });
    };
    const markHistoryRevision = (sessionID) => {
        const next = (historyRevisions.get(sessionID) ?? 0) + 1;
        historyRevisions.set(sessionID, next);
        return next;
    };
    const readClientHistory = async (sessionID) => {
        const revision = historyRevisions.get(sessionID) ?? 0;
        const read = readHistory(sessionID).then(result => ({ revision, result }), error => {
            debugLog(`Failed to fetch session history for ${sessionID}: ${error}`);
            return { revision, result: { ok: false } };
        });
        inFlightReads.set(sessionID, read);
        void read.finally(() => {
            if (inFlightReads.get(sessionID) === read) {
                inFlightReads.delete(sessionID);
            }
        });
        return read;
    };
    const seeded = (sessionID) => sessionStore.get(sessionID)?.workingContextSeeded === true;
    const seedFromSuppliedMessages = (sessionID, messages) => {
        if (seeded(sessionID))
            return false;
        const observations = extractObservationsFromSuppliedMessages(messages);
        addObservations(sessionID, observations, true);
        if (observations.length > 0) {
            debugLog(`Seeded ${observations.length} Working-context observation(s) for session ${sessionID}: ${observations
                .slice(0, 5)
                .map(o => o.path)
                .join(', ')}${observations.length > 5 ? '...' : ''}`);
        }
        return true;
    };
    const recordMessageParts = (sessionID, parts) => {
        if (!Array.isArray(parts) || parts.length === 0)
            return;
        addObservations(sessionID, extractObservationsFromMessageParts(parts.filter(part => typeof part === 'object' &&
            part !== null &&
            !(part.synthetic === true))));
    };
    const invalidateHistoryReads = (sessionID) => {
        markHistoryRevision(sessionID);
        pendingHistoryPrefetch.delete(sessionID);
        inFlightReads.delete(sessionID);
    };
    const compactionProjection = (sessionID) => {
        const paths = Array.from(sessionStore.get(sessionID)?.workingContextPaths ?? []);
        if (paths.length === 0)
            return undefined;
        const sortedPaths = [...paths].sort(pathComparator);
        const pathsToInclude = sortedPaths.slice(0, COMPACT_PROJECTION_MAX_PATHS);
        return [
            'OpenCode Rules: Working context',
            'Current file paths in context:',
            ...pathsToInclude.map(p => `  - ${sanitizePathForContext(p)}`),
            ...(sortedPaths.length > COMPACT_PROJECTION_MAX_PATHS
                ? [
                    `  ... and ${sortedPaths.length - COMPACT_PROJECTION_MAX_PATHS} more paths`,
                ]
                : []),
        ].join('\n');
    };
    const storePrefetch = (sessionID, result) => {
        pendingHistoryPrefetch.delete(sessionID);
        pendingHistoryPrefetch.set(sessionID, result);
        while (pendingHistoryPrefetch.size > MAX_PENDING_HISTORY_PREFETCH) {
            const oldest = pendingHistoryPrefetch.keys().next().value;
            if (oldest === undefined)
                break;
            pendingHistoryPrefetch.delete(oldest);
        }
    };
    async function prepareDurableTurn(sessionID) {
        if (seeded(sessionID))
            return;
        const existing = inFlightReads.get(sessionID);
        const settled = existing
            ? await existing
            : await readClientHistory(sessionID);
        const currentRevision = historyRevisions.get(sessionID) ?? 0;
        if (currentRevision !== settled.revision) {
            // Invalidated mid-read (message removal or compaction): seeding from
            // or refilling the prefetch would resurrect stale state.
            return;
        }
        if (seeded(sessionID)) {
            return;
        }
        storePrefetch(sessionID, settled.result);
        if (settled.result.ok) {
            addObservations(sessionID, extractObservationsFromSuppliedMessages(settled.result.messages), true);
        }
    }
    const rawHistory = {
        readHistory: async (sessionID) => {
            const cached = pendingHistoryPrefetch.get(sessionID);
            if (cached) {
                pendingHistoryPrefetch.delete(sessionID);
                return cached;
            }
            return readHistory(sessionID);
        },
    };
    return {
        workingContext: {
            seedFromSuppliedMessages,
            prepareDurableTurn,
            recordMessageParts,
            recordObservations: (sessionID, observations) => addObservations(sessionID, observations),
            invalidateHistoryReads,
            prepareForCompaction: (sessionID) => {
                invalidateHistoryReads(sessionID);
                return compactionProjection(sessionID);
            },
        },
        rawHistory,
    };
}
function extractObservationsFromSuppliedMessages(messages) {
    const result = [];
    for (const message of filterValidMessages(messages.filter((message) => typeof message === 'object' && message !== null))) {
        result.push(...extractObservationsFromMessageParts(message.parts));
    }
    return result;
}
//# sourceMappingURL=session-working-context.js.map