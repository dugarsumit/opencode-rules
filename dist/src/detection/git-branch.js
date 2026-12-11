import { execFile } from 'node:child_process';
import { createDebugLog } from '../shared/debug.js';
const debugLog = createDebugLog();
const GIT_TIMEOUT_MS = 5000;
export async function getGitBranch(projectDir, execFn = execFile) {
    try {
        const branch = await new Promise(resolve => {
            const opts = {
                cwd: projectDir,
                timeout: GIT_TIMEOUT_MS,
                killSignal: 'SIGTERM',
            };
            execFn('git', ['rev-parse', '--abbrev-ref', 'HEAD'], opts, (error, stdout) => {
                if (error) {
                    resolve(null);
                    return;
                }
                const trimmed = String(stdout).trim();
                if (!trimmed || trimmed === 'HEAD') {
                    resolve(null);
                    return;
                }
                resolve(trimmed);
            });
        });
        return branch;
    }
    catch (err) {
        debugLog(`Failed to get git branch: ${err}`);
        return null;
    }
}
//# sourceMappingURL=git-branch.js.map