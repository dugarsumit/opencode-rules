import { BoundedSessionMap } from '../shared/bounded-session-map.js';
export class SessionStore {
    states;
    constructor(opts = {}) {
        this.states = new BoundedSessionMap({
            max: opts.max ?? 100,
        });
    }
    setMax(limit) {
        this.states.setMax(limit);
    }
    ids() {
        return this.states.ids();
    }
    get(sessionID) {
        return this.states.get(sessionID);
    }
    snapshot(sessionID) {
        const s = this.states.get(sessionID);
        if (!s)
            return undefined;
        const snapshot = {
            ...s,
            workingContextPaths: new Set(s.workingContextPaths),
        };
        if (s.ruleSnapshots) {
            snapshot.ruleSnapshots = s.ruleSnapshots.map(rule => ({ ...rule }));
        }
        return snapshot;
    }
    reset() {
        this.states.reset();
    }
    upsert(sessionID, mutator) {
        const state = this.states.ensure(sessionID, () => this.createDefaultState());
        mutator(state);
    }
    createDefaultState() {
        return {
            workingContextPaths: new Set(),
            workingContextSeeded: false,
        };
    }
}
//# sourceMappingURL=session-store.js.map