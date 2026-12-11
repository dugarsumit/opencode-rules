import { buildTransientDeliveryMessage, decodeTransientPresence, isTransientMessageId, } from './rule-delivery-codec.js';
import { deliveryKey, hasDeliveryKey, } from './delivery-state.js';
export class TransientDispatcher {
    append(input, state) {
        const { ids: presentIDs, ruleKeys: presentRuleKeys, hookKeys: presentHookKeys, } = decodeTransientPresence(input.messages);
        const realUserInfo = latestRealUserInfo(input.messages);
        const turnID = typeof realUserInfo?.id === 'string' ? realUserInfo.id : undefined;
        if (turnID && state.transientTurn?.id !== turnID) {
            state.transientTurn = {
                id: turnID,
                ruleKeys: new Set(),
                hookKeys: new Set(),
            };
        }
        const transientTurn = turnID ? state.transientTurn : undefined;
        if (transientTurn) {
            for (const key of presentRuleKeys)
                transientTurn.ruleKeys.add(key);
            for (const key of presentHookKeys)
                transientTurn.hookKeys.add(key);
        }
        const baseInfo = realUserInfo ?? input.messages[input.messages.length - 1]?.info ?? {};
        const transientRules = [];
        for (const rule of [...input.matchedRules, ...state.pendingRuleQueue]) {
            const key = deliveryKey(rule);
            if (hasDeliveryKey(state.ruleKeys, rule) ||
                hasDeliveryKey(presentRuleKeys, rule) ||
                (transientTurn !== undefined &&
                    hasDeliveryKey(transientTurn.ruleKeys, rule))) {
                continue;
            }
            presentRuleKeys.add(key);
            transientRules.push(rule);
        }
        const transientHooks = [];
        for (const hook of [
            ...state.durableHookQueue,
            ...state.transientHookQueue,
        ]) {
            const key = deliveryKey(hook);
            if (hasDeliveryKey(presentHookKeys, hook) ||
                (transientTurn !== undefined &&
                    hasDeliveryKey(transientTurn.hookKeys, hook))) {
                continue;
            }
            presentHookKeys.add(key);
            transientHooks.push(hook);
        }
        if (transientRules.length > 0 || transientHooks.length > 0) {
            const transientMessage = buildTransientDeliveryMessage(transientRules, transientHooks, baseInfo);
            const part = transientMessage.parts[0];
            if (part &&
                !presentIDs.has(transientMessage.info.id) &&
                !presentIDs.has(part.id)) {
                input.messages.push({
                    info: transientMessage.info,
                    parts: [
                        {
                            ...part,
                            sessionID: input.sessionID,
                            messageID: transientMessage.info.id,
                        },
                    ],
                });
                if (transientTurn) {
                    for (const rule of transientRules) {
                        transientTurn.ruleKeys.add(deliveryKey(rule));
                    }
                    for (const hook of transientHooks) {
                        transientTurn.hookKeys.add(deliveryKey(hook));
                    }
                }
            }
        }
        state.transientHookQueue = [];
    }
}
function latestRealUserInfo(messages) {
    for (let index = messages.length - 1; index >= 0; index--) {
        const info = messages[index]?.info;
        if (!info ||
            info.role !== 'user' ||
            isTransientMessageId(info.id)) {
            continue;
        }
        return info;
    }
    return undefined;
}
//# sourceMappingURL=delivery-transient.js.map