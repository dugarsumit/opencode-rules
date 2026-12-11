interface BoundedSessionMapOptions {
    /** Maximum retained sessions. Defaults to 100; clamps to at least minBound. */
    max?: number;
    /** Lower clamp for the bound. Defaults to 0; 1 means the map never drains to empty. */
    minBound?: number;
    isEvictable?: (sessionID: string) => boolean;
}
export declare class BoundedSessionMap<T> {
    private readonly entries;
    private readonly isEvictable;
    private readonly minBound;
    private max;
    private tick;
    constructor(options?: BoundedSessionMapOptions);
    ensure(sessionID: string, create: () => T): T;
    get(sessionID: string): T | undefined;
    touch(sessionID: string): T | undefined;
    evict(): void;
    setMax(limit: number): void;
    ids(): string[];
    reset(): void;
}
export {};
//# sourceMappingURL=bounded-session-map.d.ts.map