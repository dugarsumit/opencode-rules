import * as fs from 'node:fs/promises';
import * as path from 'node:path';
const SIMPLE_MARKERS = [
    ['package.json', 'node'],
    ['pyproject.toml', 'python'],
    ['go.mod', 'go'],
    ['Cargo.toml', 'rust'],
    ['pnpm-workspace.yaml', 'monorepo'],
    ['turbo.json', 'monorepo'],
];
const BROWSER_EXTENSION_SIGNAL_KEYS = [
    'background',
    'content_scripts',
    'browser_action',
    'page_action',
    'action',
    'permissions',
];
const nodeFs = {
    access: path => fs.access(path),
    readFile: (path, encoding) => fs.readFile(path, encoding),
};
async function fileExists(filePath, fs) {
    try {
        await fs.access(filePath);
        return true;
    }
    catch {
        return false;
    }
}
async function isBrowserExtensionManifest(manifestPath, fs) {
    try {
        const content = await fs.readFile(manifestPath, 'utf-8');
        const parsed = JSON.parse(content);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
            return false;
        const version = parsed.manifest_version;
        if (version !== 2 && version !== 3)
            return false;
        return BROWSER_EXTENSION_SIGNAL_KEYS.some(key => key in parsed);
    }
    catch {
        return false;
    }
}
export async function detectProjectTags(projectDir, fs = nodeFs) {
    const tags = new Set();
    const checks = SIMPLE_MARKERS.map(async ([marker, tag]) => {
        const markerPath = path.join(projectDir, marker);
        if (await fileExists(markerPath, fs)) {
            tags.add(tag);
        }
    });
    const manifestPath = path.join(projectDir, 'manifest.json');
    checks.push((async () => {
        if ((await fileExists(manifestPath, fs)) &&
            (await isBrowserExtensionManifest(manifestPath, fs))) {
            tags.add('browser-extension');
        }
    })());
    await Promise.all(checks);
    return [...tags].sort((a, b) => a.localeCompare(b));
}
//# sourceMappingURL=project-fingerprint.js.map