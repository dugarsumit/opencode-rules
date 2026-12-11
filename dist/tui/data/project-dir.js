import path from 'node:path';
function pickProjectDir(...candidates) {
    for (const candidate of candidates) {
        if (typeof candidate === 'string' &&
            candidate.length > 0 &&
            path.isAbsolute(candidate)) {
            return candidate;
        }
    }
    return null;
}
// ctx.data.session.root() returns the family-root session ID, not a
// directory; the session's location directory is the project root.
export function projectDirFor(data, sessionID) {
    return pickProjectDir(data.session.get(sessionID)?.location?.directory, data.location.default().directory);
}
//# sourceMappingURL=project-dir.js.map