const DEFAULT_MAX = 100;
function clampBound(minBound, limit) {
    return Math.max(minBound, limit);
}
export class BoundedSessionMap {
    entries = new Map();
    isEvictable;
    minBound;
    max;
    tick = 0;
    constructor(options = {}) {
        this.minBound = Math.max(0, options.minBound ?? 0);
        this.max = clampBound(this.minBound, options.max ?? DEFAULT_MAX);
        this.isEvictable = options.isEvictable ?? (() => true);
    }
    ensure(sessionID, create) {
        let entry = this.entries.get(sessionID);
        if (!entry) {
            entry = { tick: 0, value: create() };
            this.entries.set(sessionID, entry);
        }
        entry.tick = ++this.tick;
        this.evict();
        return entry.value;
    }
    get(sessionID) {
        return this.entries.get(sessionID)?.value;
    }
    touch(sessionID) {
        const entry = this.entries.get(sessionID);
        if (!entry)
            return undefined;
        entry.tick = ++this.tick;
        this.evict();
        return entry.value;
    }
    evict() {
        while (this.entries.size > this.max) {
            let evictableID;
            let oldestTick = Infinity;
            for (const [sessionID, entry] of this.entries) {
                if (!this.isEvictable(sessionID))
                    continue;
                // Strict < keeps the first-seen entry on tick ties.
                if (entry.tick < oldestTick) {
                    oldestTick = entry.tick;
                    evictableID = sessionID;
                }
            }
            if (!evictableID)
                return;
            this.entries.delete(evictableID);
        }
    }
    setMax(limit) {
        this.max = clampBound(this.minBound, limit);
    }
    ids() {
        return Array.from(this.entries.keys());
    }
    reset() {
        this.entries.clear();
        this.max = clampBound(this.minBound, DEFAULT_MAX);
        this.tick = 0;
    }
}
//# sourceMappingURL=bounded-session-map.js.map