export interface ProjectTagFs {
    access(filePath: string): Promise<void>;
    readFile(filePath: string, encoding: string): Promise<string>;
}
export interface ProjectTagFs {
    access(filePath: string): Promise<void>;
    readFile(filePath: string, encoding: string): Promise<string>;
}
export declare function detectProjectTags(projectDir: string, fs?: ProjectTagFs): Promise<string[]>;
//# sourceMappingURL=project-fingerprint.d.ts.map