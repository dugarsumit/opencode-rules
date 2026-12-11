// @bun
// tui/index.tsx
import { createComponent as _$createComponent2 } from "@opentui/solid";

// tui/slots/sidebar-content.tsx
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { spread as _$spread } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createSignal, createEffect, createMemo, onCleanup, For } from "solid-js";

// src/rules/rule-discovery.ts
import { stat, readFile, readdir } from "fs/promises";
import path from "path";
import os from "os";

// src/shared/debug.ts
var DEBUG_ENABLED = Boolean(process.env.OPENCODE_RULES_DEBUG);
function createDebugLog(prefix = "[opencode-rules]") {
  return (message) => {
    if (DEBUG_ENABLED) {
      console.debug(`${prefix} ${message}`);
    }
  };
}
function formatError(error) {
  return formatNested(error, 0);
}
function formatNested(error, depth) {
  if (!(error instanceof Error))
    return stringifyUnknown(error);
  const message = error.message.trim();
  const named = error.name && error.name !== "Error" ? error.name : "";
  const base = message ? named ? `${named}: ${message}` : message : `${named || "Error"} with no message`;
  if (depth < 4 && error.cause !== undefined && error.cause !== null) {
    return `${base} (caused by ${formatNested(error.cause, depth + 1)})`;
  }
  return base;
}
function stringifyUnknown(value) {
  if (typeof value === "string")
    return value === "" ? '""' : value;
  if (typeof value !== "object" || value === null)
    return String(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch (caught) {
    return `unserializable object (${formatNested(caught, 0)})`;
  }
}
function logWarning(context, error) {
  if (!DEBUG_ENABLED)
    return;
  console.warn(`[opencode-rules] Warning: ${context}: ${formatError(error)}`);
}
function logError(context, error) {
  if (!DEBUG_ENABLED)
    return;
  console.error(`[opencode-rules] ${context}:`, error);
}

// src/rules/rule-metadata.ts
var { parse: parseYaml } = await import("yaml");
function extractFileContains(value) {
  const entries = typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  const result = [];
  for (const entry of entries) {
    if (typeof entry !== "string")
      continue;
    const literal = entry.trim();
    if (literal.length === 0 || result.includes(literal))
      continue;
    result.push(literal);
  }
  return result;
}
function extractStringArray(value) {
  if (!Array.isArray(value)) {
    return;
  }
  const result = value.filter((v) => typeof v === "string").map((v) => v.trim()).filter((v) => v.length > 0);
  return result.length > 0 ? result : undefined;
}
function splitGlobList(value) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const ch of value) {
    if (ch === "{")
      depth++;
    else if (ch === "}" && depth > 0)
      depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}
function extractGlobs(value) {
  if (typeof value === "string") {
    return extractStringArray(splitGlobList(value));
  }
  if (Array.isArray(value)) {
    return extractStringArray(value.flatMap((v) => typeof v === "string" ? splitGlobList(v) : []));
  }
  return;
}
function parseRuleMetadata(content) {
  if (!content.startsWith("---")) {
    return null;
  }
  const endIndex = content.indexOf("---", 3);
  if (endIndex === -1) {
    return null;
  }
  const frontmatter = content.substring(3, endIndex).trim();
  if (!frontmatter) {
    return null;
  }
  try {
    const parsed = parseYaml(frontmatter);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const metadata = {};
    if (typeof parsed.name === "string" && parsed.name.trim().length > 0) {
      metadata.name = parsed.name.trim();
    }
    const globs = extractGlobs(parsed.globs) ?? extractGlobs(parsed.paths);
    if (globs) {
      metadata.globs = globs;
    }
    const arrayFields = [
      "keywords",
      "tools",
      "model",
      "agent",
      "command",
      "project",
      "branch",
      "os"
    ];
    for (const field of arrayFields) {
      const extracted = extractStringArray(parsed[field]);
      if (extracted) {
        metadata[field] = extracted;
      }
    }
    if (parsed.fileContains !== undefined) {
      const literals = extractFileContains(parsed.fileContains);
      if (literals.length === 0) {
        logWarning("fileContains declared with no valid literal; rule never matches", new Error("empty fileContains frontmatter"));
      }
      metadata.fileContains = literals;
    }
    if (typeof parsed.ci === "boolean") {
      metadata.ci = parsed.ci;
    }
    if (parsed.match === "any" || parsed.match === "all") {
      metadata.match = parsed.match;
    }
    if (Array.isArray(parsed.hooks)) {
      const hooks = [];
      for (const h of parsed.hooks) {
        if (typeof h !== "object" || h === null)
          continue;
        const hook = h;
        if ((hook.type === "PreToolUse" || hook.type === "PostToolUse") && typeof hook.tool === "string" && hook.tool.length > 0 && typeof hook.match === "string" && hook.match.length > 0) {
          hooks.push({
            type: hook.type,
            tool: hook.tool,
            match: hook.match,
            ...typeof hook.block === "boolean" && { block: hook.block },
            ...typeof hook.run === "string" && hook.run.length > 0 && { run: hook.run }
          });
        }
      }
      if (hooks.length > 0) {
        metadata.hooks = hooks;
      }
    }
    return Object.keys(metadata).length > 0 ? metadata : null;
  } catch (error) {
    logWarning("Failed to parse YAML frontmatter", error);
    return null;
  }
}
function stripFrontmatter(content) {
  if (!content.startsWith("---")) {
    return content;
  }
  const endIndex = content.indexOf("---", 3);
  if (endIndex === -1) {
    return content;
  }
  return content.substring(endIndex + 3).trimStart();
}
function hasConditions(meta) {
  if (!meta)
    return false;
  return !!(meta.globs || meta.fileContains !== undefined || meta.keywords || meta.tools || meta.model || meta.agent || meta.command || meta.project || meta.branch || meta.os || meta.ci !== undefined);
}

// src/rules/rule-discovery.ts
var debugLog = createDebugLog();
var ruleCache = new Map;
async function getCachedRule(filePath) {
  try {
    const stats = await stat(filePath);
    const mtime = stats.mtimeMs;
    const cached = ruleCache.get(filePath);
    if (cached && cached.mtime === mtime) {
      debugLog(`Cache hit: ${filePath}`);
      return cached;
    }
    debugLog(`Cache miss: ${filePath}`);
    const content = await readFile(filePath, "utf-8");
    const metadata = parseRuleMetadata(content);
    const strippedContent = stripFrontmatter(content);
    const entry = {
      content,
      metadata,
      strippedContent,
      mtime
    };
    ruleCache.set(filePath, entry);
    return entry;
  } catch (error) {
    ruleCache.delete(filePath);
    logWarning(`Failed to read rule file ${filePath}`, error);
    return null;
  }
}
function getGlobalRulesDir() {
  const opencodeConfigDir = process.env.OPENCODE_CONFIG_DIR;
  if (opencodeConfigDir) {
    return path.join(opencodeConfigDir, "rules");
  }
  const xdgConfigHome = process.env.XDG_CONFIG_HOME;
  if (xdgConfigHome) {
    return path.join(xdgConfigHome, "opencode", "rules");
  }
  const homeDir = process.env.HOME || os.homedir();
  return path.join(homeDir, ".config", "opencode", "rules");
}
async function scanDirectoryRecursively(dir, baseDir) {
  const results = [];
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith(".")) {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...await scanDirectoryRecursively(fullPath, baseDir));
      } else if (entry.name.endsWith(".md") || entry.name.endsWith(".mdc")) {
        const relativePath = path.relative(baseDir, fullPath);
        results.push({ filePath: fullPath, relativePath });
      }
    }
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return results;
    }
    logWarning(`Failed to read directory ${dir}`, error);
  }
  return results;
}
async function discoverRuleFiles(projectDir, additionalRuleDirectories = []) {
  const files = [];
  const seen = new Set;
  const addFrom = async (dir, label) => {
    if (!dir)
      return;
    for (const { filePath, relativePath } of await scanDirectoryRecursively(dir, dir)) {
      if (seen.has(filePath)) {
        debugLog(`Skipping already discovered rule: ${filePath}`);
        continue;
      }
      seen.add(filePath);
      debugLog(`Discovered ${label} rule: ${relativePath} (${filePath})`);
      files.push({ filePath, relativePath });
    }
  };
  await addFrom(getGlobalRulesDir(), "global");
  if (projectDir) {
    await addFrom(path.join(projectDir, ".opencode", "rules"), "project");
  }
  for (const dir of additionalRuleDirectories) {
    await addFrom(dir, "additional");
  }
  return files;
}

// src/session/matched-rules-state.ts
import * as fs from "fs/promises";
import * as os2 from "os";
import * as path2 from "path";
var debugLog2 = createDebugLog();
var SAFE_SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
function isValidSessionID(sessionID) {
  return SAFE_SESSION_ID_PATTERN.test(sessionID);
}
function resolveStateDir() {
  return path2.join(os2.homedir(), ".opencode", "state", "opencode-rules");
}
function buildStateFilePath(sessionID, stateDir) {
  if (!isValidSessionID(sessionID)) {
    throw new Error(`Invalid sessionID: ${sessionID}`);
  }
  return path2.join(stateDir, `${sessionID}.json`);
}
async function readMatchedRulesState(sessionID, options = {}) {
  const filePath = buildStateFilePath(sessionID, options.stateDir ?? resolveStateDir());
  try {
    const content = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(content);
    if (!isValidMatchedRulesState(parsed)) {
      debugLog2(`Invalid matched rules state format for session ${sessionID}`);
      return null;
    }
    return parsed;
  } catch (error) {
    debugLog2(`Failed to read matched rules state for session ${sessionID}: ${error}`);
    return null;
  }
}
function isValidMatchedRulesState(value) {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value;
  if (typeof obj["sessionID"] !== "string") {
    return false;
  }
  if (typeof obj["evaluatedAt"] !== "number") {
    return false;
  }
  if (!Array.isArray(obj["matchedRulePaths"])) {
    return false;
  }
  for (const item of obj["matchedRulePaths"]) {
    if (typeof item !== "string") {
      return false;
    }
  }
  return true;
}

// src/config/plugin-options.ts
import path3 from "path";
import os3 from "os";
var debugLog3 = createDebugLog();
function parsePluginOptions(raw) {
  try {
    return {
      additionalRuleDirectories: parseDirectoryEntries(readAdditionalRuleDirectories(raw))
    };
  } catch (error) {
    logWarning("Failed to parse plugin options", error);
    return { additionalRuleDirectories: [] };
  }
}
function resolveAdditionalRuleDirectories(entries, projectDir) {
  const resolved = [];
  const seen = new Set;
  for (const entry of entries) {
    const expanded = expandHome(entry);
    if (!path3.isAbsolute(expanded) && !projectDir) {
      debugLog3(`Skipping relative additional rule directory "${entry}" (no project directory)`);
      continue;
    }
    const absolute = path3.resolve(projectDir ?? "", expanded);
    if (seen.has(absolute)) {
      debugLog3(`Duplicate additional rule directory: ${absolute}`);
      continue;
    }
    seen.add(absolute);
    resolved.push(absolute);
  }
  return resolved;
}
function readAdditionalRuleDirectories(raw) {
  if (raw === null || typeof raw !== "object")
    return;
  return raw.additionalRuleDirectories;
}
function parseDirectoryEntries(value) {
  if (typeof value !== "string" && !Array.isArray(value)) {
    if (value !== undefined) {
      debugLog3(`Ignoring additionalRuleDirectories of unsupported type: ${formatError(value)}`);
    }
    return [];
  }
  const candidates = typeof value === "string" ? [value] : value;
  return candidates.flatMap((entry) => {
    if (typeof entry !== "string") {
      debugLog3(`Ignoring non-string additionalRuleDirectories entry: ${formatError(entry)}`);
      return [];
    }
    const trimmed = entry.trim();
    if (trimmed === "") {
      debugLog3("Ignoring empty additionalRuleDirectories entry");
      return [];
    }
    return [trimmed];
  });
}
function expandHome(entry) {
  if (!entry.startsWith("~"))
    return entry;
  if (entry !== "~" && !entry.startsWith("~/") && !entry.startsWith("~\\")) {
    debugLog3(`Not expanding "${entry}": only "~/" and "~" refer to the home directory`);
    return entry;
  }
  return path3.join(process.env.HOME || os3.homedir(), entry.slice(1));
}

// tui/data/rules.ts
import path4 from "path";
async function loadSidebarRules(projectDir, sessionId, options = {}) {
  const discovered = await discoverRuleFiles(projectDir ?? undefined, resolveAdditionalRuleDirectories(options.additionalRuleDirectories ?? [], projectDir));
  const matchedState = sessionId ? await readMatchedRulesState(sessionId, options) : null;
  const hasEvaluationState = matchedState !== null;
  const matchedPathsSet = hasEvaluationState ? new Set(matchedState.matchedRulePaths) : null;
  const entries = [];
  let skippedCount = 0;
  for (const rule of discovered) {
    const cached = await getCachedRule(rule.filePath);
    if (!cached) {
      skippedCount++;
      continue;
    }
    const meta = cached.metadata;
    const source = classifyRuleScope(rule.filePath, projectDir);
    const isConditional = hasConditions(meta);
    const conditionSummary = isConditional ? formatConditionSummary(meta) : "always active";
    let isActive;
    if (matchedPathsSet !== null) {
      isActive = matchedPathsSet.has(rule.filePath);
    } else {
      isActive = isConditional ? null : true;
    }
    entries.push({
      name: "",
      path: rule.relativePath,
      source,
      isConditional,
      conditionSummary,
      metadata: meta ?? {},
      isActive
    });
  }
  disambiguateNames(entries);
  const sortPriority = (v) => v === true ? 0 : v === null ? 1 : 2;
  entries.sort((a, b) => {
    if (a.source !== b.source)
      return a.source === "project" ? -1 : 1;
    const activeCmp = sortPriority(a.isActive) - sortPriority(b.isActive);
    if (activeCmp !== 0)
      return activeCmp;
    const nameCompare = a.name.localeCompare(b.name);
    if (nameCompare !== 0)
      return nameCompare;
    return a.path.localeCompare(b.path);
  });
  return { rules: entries, skippedCount, hasEvaluationState };
}
function classifyRuleScope(filePath, projectDir) {
  if (!projectDir)
    return "global";
  const relative = path4.relative(projectDir, filePath);
  if (relative === "" || path4.isAbsolute(relative))
    return "global";
  return relative === ".." || relative.startsWith(`..${path4.sep}`) ? "global" : "project";
}
function formatConditionSummary(meta) {
  const parts = [];
  const arrayFields = [
    ["globs", "globs"],
    ["fileContains", "fileContains"],
    ["keywords", "keywords"],
    ["tools", "tools"],
    ["model", "model"],
    ["agent", "agent"],
    ["command", "command"],
    ["project", "project"],
    ["branch", "branch"],
    ["os", "os"]
  ];
  for (const [field, label] of arrayFields) {
    const value = meta[field];
    if (Array.isArray(value) && value.length > 0) {
      parts.push(`${label}: ${value.join(", ")}`);
    }
  }
  if (meta.ci !== undefined) {
    parts.push(`ci: ${String(meta.ci)}`);
  }
  if (meta.match) {
    parts.push(`match: ${meta.match}`);
  }
  return parts.join(", ");
}
function formatRuleDetail(entry) {
  const matcher = entry.conditionSummary || "always active";
  return `${matcher} \xB7 ${entry.path}`;
}
function disambiguateNames(entries) {
  for (const entry of entries) {
    const basename = path4.basename(entry.path);
    const dotIndex = basename.lastIndexOf(".");
    entry.name = dotIndex > 0 ? basename.substring(0, dotIndex) : basename;
  }
  const stemCounts = new Map;
  for (const entry of entries) {
    stemCounts.set(entry.name, (stemCounts.get(entry.name) ?? 0) + 1);
  }
  for (const entry of entries) {
    if ((stemCounts.get(entry.name) ?? 0) <= 1)
      continue;
    const dir = path4.dirname(entry.path);
    if (dir && dir !== ".") {
      const parent = path4.basename(dir);
      entry.name = `${parent}/${entry.name}`;
    }
  }
  const nameCounts = new Map;
  for (const entry of entries) {
    nameCounts.set(entry.name, (nameCounts.get(entry.name) ?? 0) + 1);
  }
  for (const entry of entries) {
    if ((nameCounts.get(entry.name) ?? 0) > 1) {
      entry.name = entry.path;
    }
  }
}

// tui/data/rules-load-coordinator.ts
var RETRY_DELAYS_MS = [100, 250, 500, 1000, 2000, 4000];
var scheduleTimeout = (callback, delayMs) => {
  const timer = setTimeout(callback, delayMs);
  return () => clearTimeout(timer);
};
function createRulesLoadCoordinator(options) {
  const schedule = options.schedule ?? scheduleTimeout;
  let currentTarget;
  let targetGeneration = 0;
  let nextRequestId = 0;
  let activeRequest;
  let pendingRefresh = false;
  let retryIndex = 0;
  let cancelRetry;
  let disposed = false;
  function cancelScheduledRetry() {
    cancelRetry?.();
    cancelRetry = undefined;
  }
  function isCurrent(request, target) {
    return !disposed && activeRequest?.id === request.id && request.generation === targetGeneration && target === currentTarget;
  }
  function scheduleRetry(target, generation) {
    const delayMs = RETRY_DELAYS_MS[retryIndex];
    if (delayMs === undefined)
      return;
    retryIndex++;
    let cancelThisRetry = () => {};
    const cancelTimer = schedule(() => {
      if (disposed || cancelRetry !== cancelThisRetry || generation !== targetGeneration || target !== currentTarget) {
        return;
      }
      cancelRetry = undefined;
      startLoad(target, generation, false);
    }, delayMs);
    cancelThisRetry = () => cancelTimer();
    cancelRetry = cancelThisRetry;
  }
  function settlePendingRefresh(target, generation) {
    if (!pendingRefresh)
      return false;
    pendingRefresh = false;
    cancelScheduledRetry();
    retryIndex = 0;
    startLoad(target, generation, false);
    return true;
  }
  function startLoad(target, generation, reset) {
    if (disposed)
      return;
    const request = {
      id: ++nextRequestId,
      generation,
      reset
    };
    activeRequest = request;
    options.load(target).then((result) => {
      if (!isCurrent(request, target))
        return;
      activeRequest = undefined;
      options.onResult(result, target);
      if (settlePendingRefresh(target, generation))
        return;
      if (result.hasEvaluationState) {
        cancelScheduledRetry();
        retryIndex = 0;
        return;
      }
      scheduleRetry(target, generation);
    }, (error) => {
      if (!isCurrent(request, target))
        return;
      activeRequest = undefined;
      options.onError(error, target, reset);
      settlePendingRefresh(target, generation);
    });
  }
  return {
    reset(target) {
      if (disposed)
        return;
      cancelScheduledRetry();
      pendingRefresh = false;
      retryIndex = 0;
      currentTarget = target;
      targetGeneration++;
      options.onReset(target);
      startLoad(target, targetGeneration, true);
    },
    refresh() {
      if (disposed || !currentTarget)
        return;
      cancelScheduledRetry();
      retryIndex = 0;
      if (activeRequest) {
        pendingRefresh = true;
        return;
      }
      startLoad(currentTarget, targetGeneration, false);
    },
    dispose() {
      if (disposed)
        return;
      disposed = true;
      targetGeneration++;
      activeRequest = undefined;
      pendingRefresh = false;
      cancelScheduledRetry();
      currentTarget = undefined;
    }
  };
}

// tui/slots/theme-colors.ts
function isColorValue(value) {
  if (typeof value === "string")
    return value.length > 0;
  return typeof value === "object" && value !== null && typeof value.r === "number" && typeof value.equals === "function";
}
function pickColor(root, paths) {
  for (const keys of paths) {
    let cursor = root;
    for (const key of keys) {
      if (typeof cursor !== "object" || cursor === null) {
        cursor = undefined;
        break;
      }
      cursor = cursor[key];
    }
    if (isColorValue(cursor))
      return cursor;
  }
  return;
}
var TEXT_PATHS = [
  ["text"],
  ["current", "text"],
  ["text", "base"],
  ["text", "default"]
];
var SUBDUED_PATHS = [
  ["muted"],
  ["textMuted"],
  ["current", "muted"],
  ["current", "textMuted"],
  ["text", "muted"],
  ["text", "subdued"]
];
var SUCCESS_PATHS = [
  ["success"],
  ["current", "success"],
  ["text", "feedback", "success", "base"],
  ["text", "feedback", "success", "default"]
];
function resolveSidebarColors(theme) {
  const root = theme ?? {};
  const colors = {
    text: pickColor(root, TEXT_PATHS),
    subdued: pickColor(root, SUBDUED_PATHS),
    success: pickColor(root, SUCCESS_PATHS)
  };
  const missing = Object.keys(colors).filter((key) => colors[key] === undefined);
  if (missing.length > 0) {
    logWarning("sidebar theme colors unresolved", {
      missing,
      themeKeys: Object.keys(root)
    });
  }
  return colors;
}
function fgProps(color) {
  return color === undefined ? {} : { fg: color };
}

// tui/slots/sidebar-content.tsx
function RuleSection(props) {
  const activeCount = createMemo(() => props.rules.filter((r) => r.isActive === true).length);
  const headerCount = createMemo(() => {
    if (props.hasEvaluationState) {
      return `(${activeCount()}/${props.rules.length})`;
    }
    return `(${props.rules.length})`;
  });
  const bulletColor = (rule) => {
    return rule.isActive === true ? props.colors.success : props.colors.subdued;
  };
  return (() => {
    var _el$ = _$createElement("box");
    _$insert(_el$, (() => {
      var _c$ = _$memo(() => props.rules.length > 0);
      return () => _c$() && [(() => {
        var _el$2 = _$createElement("box"), _el$3 = _$createElement("text"), _el$4 = _$createElement("text");
        _$insertNode(_el$2, _el$3);
        _$insertNode(_el$2, _el$4);
        _$setProp(_el$2, "flexDirection", "row");
        _$setProp(_el$2, "gap", 1);
        _$setProp(_el$2, "onMouseDown", () => props.onToggle());
        _$spread(_el$3, _$mergeProps(() => fgProps(props.colors.text)), true);
        _$insert(_el$3, () => props.open ? "\u25BC" : "\u25B6");
        _$spread(_el$4, _$mergeProps(() => fgProps(props.colors.text)), true);
        _$insert(_el$4, () => props.title, null);
        _$insert(_el$4, (() => {
          var _c$2 = _$memo(() => !!!props.open);
          return () => _c$2() && (() => {
            var _el$5 = _$createElement("span"), _el$6 = _$createTextNode(` `);
            _$insertNode(_el$5, _el$6);
            _$insert(_el$5, headerCount, null);
            _$effect((_$p) => _$setProp(_el$5, "style", fgProps(props.colors.subdued), _$p));
            return _el$5;
          })();
        })(), null);
        return _el$2;
      })(), _$memo(() => _$memo(() => !!props.open)() && _$createComponent(For, {
        get each() {
          return props.rules;
        },
        children: (rule, localIndex) => {
          const globalIndex = () => props.globalOffset + localIndex();
          return (() => {
            var _el$7 = _$createElement("box"), _el$8 = _$createElement("box"), _el$9 = _$createElement("text"), _el$1 = _$createElement("text");
            _$insertNode(_el$7, _el$8);
            _$setProp(_el$7, "flexDirection", "column");
            _$setProp(_el$7, "onMouseDown", () => props.onExpandToggle(globalIndex()));
            _$insertNode(_el$8, _el$9);
            _$insertNode(_el$8, _el$1);
            _$setProp(_el$8, "flexDirection", "row");
            _$setProp(_el$8, "gap", 1);
            _$insertNode(_el$9, _$createTextNode(`\u2022`));
            _$spread(_el$9, _$mergeProps(() => fgProps(bulletColor(rule))), true);
            _$spread(_el$1, _$mergeProps(() => fgProps(props.colors.text)), true);
            _$insert(_el$1, () => rule.name);
            _$insert(_el$7, (() => {
              var _c$3 = _$memo(() => props.expandedIndex === globalIndex());
              return () => _c$3() && (() => {
                var _el$10 = _$createElement("box"), _el$11 = _$createElement("text"), _el$12 = _$createElement("i");
                _$insertNode(_el$10, _el$11);
                _$setProp(_el$10, "flexDirection", "column");
                _$setProp(_el$10, "paddingLeft", 4);
                _$insertNode(_el$11, _el$12);
                _$spread(_el$11, _$mergeProps(() => fgProps(props.colors.subdued)), true);
                _$insert(_el$12, () => formatRuleDetail(rule));
                return _el$10;
              })();
            })(), null);
            return _el$7;
          })();
        }
      }))];
    })());
    return _el$;
  })();
}
function SidebarContent(props) {
  const [rules, setRules] = createSignal([]);
  const [status, setStatus] = createSignal("loading");
  const [skippedCount, setSkippedCount] = createSignal(0);
  const [hasEvaluationState, setHasEvaluationState] = createSignal(false);
  const [expandedIndex, setExpandedIndex] = createSignal(null);
  const [lastDir, setLastDir] = createSignal(undefined);
  const [lastSessionId, setLastSessionId] = createSignal(undefined);
  const [projectOpen, setProjectOpen] = createSignal(false);
  const [globalOpen, setGlobalOpen] = createSignal(false);
  const [refreshCounter, setRefreshCounter] = createSignal(0);
  const colors = () => resolveSidebarColors(props.theme);
  const resolveProjectDir = () => props.projectDir;
  let debounceTimer = null;
  const rulesLoadCoordinator = createRulesLoadCoordinator({
    load: (target) => loadSidebarRules(target.projectDir, target.sessionId, {
      additionalRuleDirectories: props.additionalRuleDirectories
    }),
    onReset: (target) => {
      setLastDir(target.projectDir);
      setLastSessionId(target.sessionId);
      setStatus("loading");
    },
    onResult: (result) => {
      setRules(result.rules);
      setSkippedCount(result.skippedCount);
      setHasEvaluationState(result.hasEvaluationState);
      setStatus("loaded");
    },
    onError: (error, _target, reset) => {
      logError("Failed to load rules", error);
      if (reset) {
        setStatus("error");
      }
    }
  });
  createEffect(() => {
    const currentSessionId = props.sessionId;
    const currentDir = resolveProjectDir();
    if (currentSessionId !== lastSessionId() || currentDir !== lastDir()) {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      setExpandedIndex(null);
      setProjectOpen(false);
      setGlobalOpen(false);
      rulesLoadCoordinator.reset({
        projectDir: currentDir,
        sessionId: currentSessionId
      });
    }
  });
  createEffect(() => {
    const counter = refreshCounter();
    if (counter > 0) {
      rulesLoadCoordinator.refresh();
    }
  });
  const triggerRefresh = (event) => {
    const eventSessionID = event.data?.sessionID;
    if (typeof eventSessionID === "string" && eventSessionID !== props.sessionId) {
      return;
    }
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      setRefreshCounter((c) => c + 1);
    }, 150);
  };
  const unsubMessageUpdated = props.data.on("session.message.content.updated", triggerRefresh);
  const unsubSessionStatus = props.data.on("session.status", triggerRefresh);
  onCleanup(() => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }
    rulesLoadCoordinator.dispose();
    unsubMessageUpdated();
    unsubSessionStatus();
  });
  const toggleExpand = (index) => {
    setExpandedIndex((prev) => prev === index ? null : index);
  };
  const projectRules = createMemo(() => rules().filter((r) => r.source === "project"));
  const globalRules = createMemo(() => rules().filter((r) => r.source === "global"));
  return (() => {
    var _el$13 = _$createElement("box"), _el$14 = _$createElement("text"), _el$15 = _$createElement("b");
    _$insertNode(_el$13, _el$14);
    _$insertNode(_el$14, _el$15);
    _$spread(_el$14, _$mergeProps(() => fgProps(colors().text)), true);
    _$insertNode(_el$15, _$createTextNode(`Rules`));
    _$insert(_el$13, (() => {
      var _c$4 = _$memo(() => status() === "loading");
      return () => _c$4() && (() => {
        var _el$17 = _$createElement("text");
        _$insertNode(_el$17, _$createTextNode(`Loading...`));
        _$spread(_el$17, _$mergeProps(() => fgProps(colors().subdued)), true);
        return _el$17;
      })();
    })(), null);
    _$insert(_el$13, (() => {
      var _c$5 = _$memo(() => status() === "error");
      return () => _c$5() && (() => {
        var _el$19 = _$createElement("text");
        _$insertNode(_el$19, _$createTextNode(`Failed to load rules`));
        _$spread(_el$19, _$mergeProps(() => fgProps(colors().subdued)), true);
        return _el$19;
      })();
    })(), null);
    _$insert(_el$13, (() => {
      var _c$6 = _$memo(() => status() === "loaded");
      return () => _c$6() && [_$memo(() => _$memo(() => rules().length > 0)() ? [_$createComponent(RuleSection, {
        title: "Project",
        get rules() {
          return projectRules();
        },
        get colors() {
          return colors();
        },
        get open() {
          return projectOpen();
        },
        onToggle: () => setProjectOpen((x) => !x),
        get expandedIndex() {
          return expandedIndex();
        },
        globalOffset: 0,
        onExpandToggle: toggleExpand,
        get hasEvaluationState() {
          return hasEvaluationState();
        }
      }), _$createComponent(RuleSection, {
        title: "Global",
        get rules() {
          return globalRules();
        },
        get colors() {
          return colors();
        },
        get open() {
          return globalOpen();
        },
        onToggle: () => setGlobalOpen((x) => !x),
        get expandedIndex() {
          return expandedIndex();
        },
        get globalOffset() {
          return projectRules().length;
        },
        onExpandToggle: toggleExpand,
        get hasEvaluationState() {
          return hasEvaluationState();
        }
      })] : (() => {
        var _el$21 = _$createElement("text");
        _$insertNode(_el$21, _$createTextNode(`No rules found`));
        _$spread(_el$21, _$mergeProps(() => fgProps(colors().subdued)), true);
        return _el$21;
      })()), _$memo(() => _$memo(() => skippedCount() > 0)() && (() => {
        var _el$23 = _$createElement("text"), _el$24 = _$createTextNode(` rules skipped (unreadable)`);
        _$insertNode(_el$23, _el$24);
        _$spread(_el$23, _$mergeProps(() => fgProps(colors().subdued)), true);
        _$insert(_el$23, skippedCount, _el$24);
        return _el$23;
      })())];
    })(), null);
    return _el$13;
  })();
}

// tui/data/project-dir.ts
import path5 from "path";
function pickProjectDir(...candidates) {
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0 && path5.isAbsolute(candidate)) {
      return candidate;
    }
  }
  return null;
}
function projectDirFor(data, sessionID) {
  return pickProjectDir(data.session.get(sessionID)?.location?.directory, data.location.default().directory);
}

// tui/index.tsx
var tui = {
  id: "opencode-rules",
  async setup(ctx) {
    const {
      additionalRuleDirectories
    } = parsePluginOptions(ctx.options);
    ctx.ui.slot({
      append: "sidebar.content",
      render: (input) => _$createComponent2(SidebarContent, {
        get sessionId() {
          return input.sessionID;
        },
        get projectDir() {
          return projectDirFor(ctx.data, input.sessionID);
        },
        additionalRuleDirectories,
        get data() {
          return ctx.data;
        },
        get theme() {
          return ctx.theme;
        }
      })
    });
  }
};
var tui_default = tui;
export {
  tui_default as default
};

//# debugId=BA8CEDC8BEAFDD3564756E2164756E21
