import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "@opentui/solid/jsx-runtime";
/** @jsxImportSource @opentui/solid */
import { createSignal, createEffect, createMemo, onCleanup, For, } from 'solid-js';
import { formatRuleDetail, loadSidebarRules, } from '../data/rules.js';
import { createRulesLoadCoordinator } from '../data/rules-load-coordinator.js';
import { logError } from '../../src/shared/debug.js';
import { fgProps, resolveSidebarColors, } from './theme-colors.js';
function RuleSection(props) {
    const activeCount = createMemo(() => props.rules.filter(r => r.isActive === true).length);
    const headerCount = createMemo(() => {
        if (props.hasEvaluationState) {
            return `(${activeCount()}/${props.rules.length})`;
        }
        return `(${props.rules.length})`;
    });
    const bulletColor = (rule) => {
        return rule.isActive === true ? props.colors.success : props.colors.subdued;
    };
    return (_jsx("box", { children: props.rules.length > 0 && (_jsxs(_Fragment, { children: [_jsxs("box", { flexDirection: "row", gap: 1, onMouseDown: () => props.onToggle(), children: [_jsx("text", { ...fgProps(props.colors.text), children: props.open ? '▼' : '▶' }), _jsxs("text", { ...fgProps(props.colors.text), children: [props.title, !props.open && (_jsxs("span", { style: fgProps(props.colors.subdued), children: [' ', headerCount()] }))] })] }), props.open && (_jsx(For, { each: props.rules, children: (rule, localIndex) => {
                        const globalIndex = () => props.globalOffset + localIndex();
                        return (_jsxs("box", { flexDirection: "column", onMouseDown: () => props.onExpandToggle(globalIndex()), children: [_jsxs("box", { flexDirection: "row", gap: 1, children: [_jsx("text", { ...fgProps(bulletColor(rule)), children: "\u2022" }), _jsx("text", { ...fgProps(props.colors.text), children: rule.name })] }), props.expandedIndex === globalIndex() && (_jsx("box", { flexDirection: "column", paddingLeft: 4, children: _jsx("text", { ...fgProps(props.colors.subdued), children: _jsx("i", { children: formatRuleDetail(rule) }) }) }))] }));
                    } }))] })) }));
}
export function SidebarContent(props) {
    const [rules, setRules] = createSignal([]);
    const [status, setStatus] = createSignal('loading');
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
        load: target => loadSidebarRules(target.projectDir, target.sessionId, {
            additionalRuleDirectories: props.additionalRuleDirectories,
        }),
        onReset: target => {
            setLastDir(target.projectDir);
            setLastSessionId(target.sessionId);
            setStatus('loading');
        },
        onResult: result => {
            setRules(result.rules);
            setSkippedCount(result.skippedCount);
            setHasEvaluationState(result.hasEvaluationState);
            setStatus('loaded');
        },
        onError: (error, _target, reset) => {
            logError('Failed to load rules', error);
            if (reset) {
                setStatus('error');
            }
        },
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
                sessionId: currentSessionId,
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
        if (typeof eventSessionID === 'string' &&
            eventSessionID !== props.sessionId) {
            return;
        }
        if (debounceTimer !== null) {
            clearTimeout(debounceTimer);
        }
        debounceTimer = setTimeout(() => {
            debounceTimer = null;
            setRefreshCounter(c => c + 1);
        }, 150);
    };
    const unsubMessageUpdated = props.data.on('session.message.content.updated', triggerRefresh);
    const unsubSessionStatus = props.data.on('session.status', triggerRefresh);
    onCleanup(() => {
        if (debounceTimer !== null) {
            clearTimeout(debounceTimer);
        }
        rulesLoadCoordinator.dispose();
        unsubMessageUpdated();
        unsubSessionStatus();
    });
    const toggleExpand = (index) => {
        setExpandedIndex(prev => (prev === index ? null : index));
    };
    const projectRules = createMemo(() => rules().filter(r => r.source === 'project'));
    const globalRules = createMemo(() => rules().filter(r => r.source === 'global'));
    return (_jsxs("box", { children: [_jsx("text", { ...fgProps(colors().text), children: _jsx("b", { children: "Rules" }) }), status() === 'loading' && (_jsx("text", { ...fgProps(colors().subdued), children: "Loading..." })), status() === 'error' && (_jsx("text", { ...fgProps(colors().subdued), children: "Failed to load rules" })), status() === 'loaded' && (_jsxs(_Fragment, { children: [rules().length > 0 ? (_jsxs(_Fragment, { children: [_jsx(RuleSection, { title: "Project", rules: projectRules(), colors: colors(), open: projectOpen(), onToggle: () => setProjectOpen(x => !x), expandedIndex: expandedIndex(), globalOffset: 0, onExpandToggle: toggleExpand, hasEvaluationState: hasEvaluationState() }), _jsx(RuleSection, { title: "Global", rules: globalRules(), colors: colors(), open: globalOpen(), onToggle: () => setGlobalOpen(x => !x), expandedIndex: expandedIndex(), globalOffset: projectRules().length, onExpandToggle: toggleExpand, hasEvaluationState: hasEvaluationState() })] })) : (_jsx("text", { ...fgProps(colors().subdued), children: "No rules found" })), skippedCount() > 0 && (_jsxs("text", { ...fgProps(colors().subdued), children: [skippedCount(), " rules skipped (unreadable)"] }))] }))] }));
}
//# sourceMappingURL=sidebar-content.js.map