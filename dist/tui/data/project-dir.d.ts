export interface ProjectDirData {
    session: {
        get(sessionID: string): {
            location?: {
                directory?: string;
            };
        } | undefined;
    };
    location: {
        default(): {
            directory?: string;
        };
    };
}
export declare function projectDirFor(data: ProjectDirData, sessionID: string): string | null;
//# sourceMappingURL=project-dir.d.ts.map