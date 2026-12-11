const RETRY_DELAYS_MS = [100, 250, 500, 1000, 2000, 4000];
const scheduleTimeout = (callback, delayMs) => {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
};
export function createRulesLoadCoordinator(options) {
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
        return (!disposed &&
            activeRequest?.id === request.id &&
            request.generation === targetGeneration &&
            target === currentTarget);
    }
    function scheduleRetry(target, generation) {
        const delayMs = RETRY_DELAYS_MS[retryIndex];
        if (delayMs === undefined)
            return;
        retryIndex++;
        let cancelThisRetry = () => { };
        const cancelTimer = schedule(() => {
            if (disposed ||
                cancelRetry !== cancelThisRetry ||
                generation !== targetGeneration ||
                target !== currentTarget) {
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
            reset,
        };
        activeRequest = request;
        void options.load(target).then(result => {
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
        }, error => {
            if (!isCurrent(request, target))
                return;
            activeRequest = undefined;
            options.onError(error, target, reset);
            void settlePendingRefresh(target, generation);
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
        },
    };
}
//# sourceMappingURL=rules-load-coordinator.js.map