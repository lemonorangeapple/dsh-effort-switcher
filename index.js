window.__ModuleLoader__.load({
    id: "dsh-effort-switcher",
    factory: (require) => {
        const module = { exports: {} };
        const exports = module.exports;
        const react = require("react");

        const name = "effort-switcher";
        const inject = ["slots", "modelDirectories", "sessions"];
        const slotName = "conversation.input.model";

        const css = `
/* Panels are opaque. DSH 0.2 makes --dsw-specific-menu a translucent glass fill
   that the host paints over a blurred backdrop; here it would let the composer
   show through, so the host's fill is laid over the opaque page background. On
   hosts where the menu fill is already opaque (0.1.0) the base never shows. */
.dsh-es-root {
    --dsh-es-panel-bg: linear-gradient(var(--dsw-specific-menu), var(--dsw-specific-menu)), var(--dsw-alias-bg-base, #fff);
    min-width: 0;
}
.dsh-es-trigger {
    min-width: 0;
    max-width: 360px;
    height: 28px;
    color: var(--dsw-alias-label-secondary);
    cursor: pointer;
    background: 0 0;
    border: none;
    border-radius: var(--dsw-radius-sm, 24px);
    outline: none;
    align-items: center;
    gap: 4px;
    padding: 0 4px 0 8px;
    font-size: 13px;
    font-weight: 400;
    line-height: 20px;
    display: flex;
}
.dsh-es-trigger:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-es-trigger:focus-visible {
    box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-border-l3)));
}
.dsh-es-trigger:disabled {
    color: var(--dsw-alias-label-dimmed);
    cursor: default;
}
.dsh-es-triggerIcon {
    display: var(--dsh-composer-model-icon-display, none);
    flex: 0 0 auto;
}
.dsh-es-triggerLabel {
    display: var(--dsh-composer-model-text-display, block);
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    overflow: hidden;
}
.dsh-es-triggerEffort {
    display: var(--dsh-composer-model-text-display, block);
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    color: var(--dsw-alias-label-caption);
    flex-shrink: 1000;
    overflow: hidden;
}
.dsh-es-chevron {
    color: var(--dsw-alias-label-caption);
    flex: none;
    transition: transform .12s;
}
.dsh-es-chevronOpen {
    transform: rotate(180deg);
}
.dsh-es-menu {
    z-index: 9999;
    border: 1px solid var(--dsw-alias-border-inverted);
    background: var(--dsh-es-panel-bg);
    width: min(240px, calc(100vw - 32px));
    max-height: min(380px, calc(100vh - 96px));
    --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
    box-shadow: var(--dsw-elevation-prominent, var(--dsw-shadow-lv3));
    color: var(--dsw-alias-label-primary);
    border-radius: var(--dsw-radius-lg, 10px);
    flex-direction: column;
    padding: 3px;
    display: flex;
    overflow: hidden;
    animation: dsh-es-pop .12s ease-out;
}
.dsh-es-modelRow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    width: 100%;
    border: none;
    background: 0 0;
    color: inherit;
    font: inherit;
    text-align: left;
    border-radius: var(--dsw-radius-sm, 6px);
    padding: 4px 6px;
    cursor: pointer;
    font-size: 12px;
    line-height: 18px;
    color: var(--dsw-alias-label-secondary);
}
.dsh-es-modelRow:hover {
    background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-es-modelRowLabel {
    color: var(--dsw-alias-label-tertiary);
    flex: none;
    font-size: 11px;
}
.dsh-es-modelRowValue {
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    overflow: hidden;
    color: var(--dsw-alias-label-primary);
    font-weight: 500;
}
.dsh-es-modelList {
    overflow-y: auto;
    min-height: 0;
    flex: 1 1 auto;
    border-radius: var(--dsw-radius-sm, 6px);
    margin: 0 2px;
    scrollbar-width: none;
    -ms-overflow-style: none;
}
.dsh-es-modelList::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
}
.dsh-es-modelMenu {
    z-index: 10000;
    border: 1px solid var(--dsw-alias-border-inverted);
    background: var(--dsh-es-panel-bg);
    width: min(220px, calc(100vw - 32px));
    max-height: min(240px, calc(100vh - 96px));
    --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
    box-shadow: var(--dsw-elevation-prominent, var(--dsw-shadow-lv3));
    color: var(--dsw-alias-label-primary);
    border-radius: var(--dsw-radius-lg, 10px);
    flex-direction: column;
    padding: 3px;
    display: flex;
    overflow: hidden;
    animation: dsh-es-pop .12s ease-out;
}
.dsh-es-modelMenu .dsh-es-modelList {
    max-height: none;
    margin: 0;
}
.dsh-es-modelMenu .dsh-es-menuGroup:first-child {
    padding-top: 6px;
}
.dsh-es-menuGroup {
    color: var(--dsw-alias-label-tertiary);
    padding: 6px 8px 2px;
    font-size: 10px;
    line-height: 14px;
}
.dsh-es-menuItem {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    width: 100%;
    border: none;
    background: 0 0;
    color: inherit;
    font: inherit;
    text-align: left;
    border-radius: var(--dsw-radius-sm, 6px);
    padding: 4px 6px;
    cursor: pointer;
    font-size: 12px;
    line-height: 18px;
}
.dsh-es-menuItem:hover {
    background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-es-menuItemActive {
    color: var(--dsw-alias-state-info-primary);
}
.dsh-es-menuItemNotice {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 14px;
    color: var(--dsw-alias-label-tertiary);
}
.dsh-es-menuItemTip {
    z-index: 10001;
    position: fixed;
    width: max-content;
    max-width: 200px;
    padding: 5px 6px;
    border: 1px solid var(--dsw-alias-border-inverted);
    border-radius: var(--dsw-radius-sm, 6px);
    background: var(--dsh-es-panel-bg);
    --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
    box-shadow: var(--dsw-elevation-prominent, var(--dsw-shadow-lv3));
    color: var(--dsw-alias-label-primary);
    font-size: 11px;
    line-height: 15px;
    white-space: normal;
    pointer-events: none;
}
.dsh-es-menuItem:focus-visible, .dsh-es-modelRow:focus-visible {
    box-shadow: inset 0 0 0 2px var(--dsw-alias-border-l3);
    outline: none;
}
.dsh-es-srOnly {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    border: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
}
.dsh-es-menuItemDesc {
    color: var(--dsw-alias-label-caption);
    font-size: 11px;
    line-height: 15px;
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
}
.dsh-es-menuStatus, .dsh-es-menuEmpty {
    color: var(--dsw-alias-label-tertiary);
    padding: 8px;
    font-size: 12px;
    line-height: 18px;
}
.dsh-es-menuError {
    background: var(--dsw-alias-interactive-bg-hover-danger);
    color: var(--dsw-alias-state-error-primary);
    border-radius: var(--dsw-radius-sm, 6px);
    margin: 3px;
    padding: 5px 6px;
    font-size: 11px;
    line-height: 18px;
}
.dsh-es-menuWarning {
    background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-interactive-bg-hover));
    color: var(--dsw-alias-state-warn-label, var(--dsw-alias-label-secondary));
    border-radius: var(--dsw-radius-sm, 6px);
    margin: 3px;
    padding: 5px 6px;
    font-size: 11px;
    line-height: 16px;
}
.dsh-es-menuDivider {
    height: 1px;
    margin: 4px 0;
    background: var(--dsw-alias-border-l1);
    flex: none;
}
/* DSH 0.1.2+ applies corner-shape: superellipse(1.5) to every element, which
   turns border-radius circles into rounded squares. The slider's pill and
   round parts opt back out the same way the host's own circular controls do. */
.dsh-es-sliderWrap {
    padding: 3px 8px 5px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: none;
}
.dsh-es-sliderHead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 11px;
    line-height: 16px;
    color: var(--dsw-alias-label-secondary);
}
.dsh-es-sliderHead strong {
    color: var(--dsw-alias-label-primary);
    font-weight: 600;
}
.dsh-es-sliderRail {
    position: relative;
    height: 26px;
    margin: 8px 0 10px;
}
.dsh-es-sliderGroove {
    position: absolute;
    inset: 0;
    overflow: hidden;
    corner-shape: round;
    border-radius: 13px;
    pointer-events: none;
}
.dsh-es-sliderTrack, .dsh-es-sliderFill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    corner-shape: round;
    border-radius: 13px;
    pointer-events: none;
}
.dsh-es-sliderTrack {
    right: 0;
    background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-es-sliderFill {
    z-index: 1;
    overflow: hidden;
    background: #4c8dff;
    transition: width .315s ease;
}
.dsh-es-sliderBloom {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, #4c8dff 0%, #7b6cff 52%, #b56bff 100%);
    opacity: 0;
    transition: opacity .315s ease;
}
.dsh-es-sliderFillMax .dsh-es-sliderBloom {
    opacity: 1;
}
.dsh-es-sliderKnob {
    position: absolute;
    z-index: 4;
    top: 50%;
    width: 30px;
    height: 30px;
    margin-left: -15px;
    pointer-events: none;
    transform: translateY(-50%);
    transition: left .315s ease;
}
.dsh-es-sliderKnobFace {
    width: 100%;
    height: 100%;
    corner-shape: round;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: none;
}
.dsh-es-sliderTicks {
    position: absolute;
    z-index: 2;
    top: 0;
    right: 15px;
    bottom: 0;
    left: 15px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
}
.dsh-es-sliderTick {
    width: 4px;
    height: 4px;
    corner-shape: round;
    border-radius: 50%;
    background: rgb(255 255 255 / 38%);
}
.dsh-es-slider {
    -webkit-appearance: none;
    appearance: none;
    position: absolute;
    z-index: 3;
    top: 50%;
    right: 0;
    bottom: auto;
    left: 0;
    width: 100%;
    height: 38px;
    transform: translateY(-50%);
    margin: 0;
    background: transparent;
    cursor: pointer;
    outline: none;
    accent-color: transparent;
    color: transparent;
}
.dsh-es-slider:disabled {
    cursor: wait;
    opacity: .6;
}
.dsh-es-slider::-webkit-slider-runnable-track {
    height: 26px;
    border: none;
    border-radius: 13px;
    background: transparent;
}
.dsh-es-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    box-sizing: border-box;
    width: 30px;
    height: 30px;
    margin-top: -2px;
    border-radius: 50%;
    background: transparent;
    border: none;
    box-shadow: none;
    cursor: pointer;
}
.dsh-es-slider::-moz-range-track, .dsh-es-slider::-moz-range-progress {
    height: 26px;
    border: none;
    border-radius: 13px;
    background: transparent;
}
.dsh-es-slider::-moz-range-thumb {
    box-sizing: border-box;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: transparent;
    border: none;
    box-shadow: none;
    cursor: pointer;
}
.dsh-es-sliderDesc {
    margin: 2px 0 0;
    color: var(--dsw-alias-label-caption);
    font-size: 11px;
    line-height: 15px;
}
.dsh-es-sliderError {
    margin: 2px 0 0;
    padding: 4px 6px;
    border-radius: var(--dsw-radius-sm, 6px);
    background: var(--dsw-alias-interactive-bg-hover-danger);
    color: var(--dsw-alias-state-error-primary);
    font-size: 11px;
    line-height: 15px;
}
@keyframes dsh-es-pop {
    from {
        opacity: 0;
        transform: translateY(6px) scale(.98);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}
`;

        // Inject styles at module load, exactly like the original ModelSelect
        // bundle does — the client sandbox may not run effect callbacks.
        // A reloaded module (HMR) refreshes the existing tag instead of keeping stale CSS.
        const STYLE_TAG_ID = "dsh-effort-switcher/seat.css";
        function ensureStyles(doc) {
            if (!doc || typeof doc.querySelector !== "function" || !doc.head) return;
            const existing = doc.querySelector(`style[data-plugin-css=${JSON.stringify(STYLE_TAG_ID)}]`);
            if (existing === null) {
                const tag = doc.createElement("style");
                tag.dataset.plugin = "dsh-effort-switcher";
                tag.dataset.pluginCss = STYLE_TAG_ID;
                tag.textContent = css;
                doc.head.appendChild(tag);
            } else if (existing.textContent !== css) {
                existing.textContent = css;
            }
        }
        if (typeof document !== "undefined") ensureStyles(document);


        // The provider-default level carries no effort id: choosing it submits the
        // selection without reasoningEffort, as the host's own seat does.
        const DEFAULT_LEVEL_NAME = "默认";
        // DSH does not describe images for a text-only model: history images reach it
        // as an "[image omitted …]" line, and a prompt carrying images is refused.
        const TEXT_ONLY_DRAFT_REASON = "此模型不支持图片输入：草稿中的图片无法随消息发送，会话里已有的图片也不会传给它";
        const SESSION_IN_USE_REASON = "当前会话已被占用，可能是其他正在运行的 DSH 导致的（如其他 dsh web、桌面端），请退出其他正在运行的 DSH 后重试。";
        // A write the host accepted shows up once the session's projection frame
        // lands. If the effort never changes (the host kept or normalised it),
        // the pinned thumb lets go after this long.
        const SETTLE_TIMEOUT_MS = 4000;

        const OFF_HIDDEN_PROVIDERS = new Set(["deepseek-account", "deepseek-official"]);
        const DEEPSEEK_ACCOUNT_NAME = "DeepSeek 账号";

        function providerDisplayName(group) {
            return group.id === "deepseek-account" ? DEEPSEEK_ACCOUNT_NAME : group.name;
        }

        function orderModelProviders(groups) {
            const rank = (id) => id === "deepseek-account" ? 0 : id === "deepseek-official" ? 1 : 2;
            return [...groups].sort((left, right) => rank(left.id) - rank(right.id));
        }

        /**
         * Selectable levels of a model. A model without a default effort also
         * offers the provider default first, the way the host's seat lists it.
         * DeepSeek's own routes omit `off` unless it is the model's default.
         */
        function levelsOf(model, provider) {
            const reasoning = model?.reasoning;
            if (reasoning === undefined || reasoning === null) return [];
            const rawEfforts = reasoning.efforts ?? [];
            const efforts = OFF_HIDDEN_PROVIDERS.has(provider)
                ? rawEfforts.filter((effort) => effort.id !== "off" || effort.id === reasoning.defaultEffort)
                : rawEfforts;
            return reasoning.defaultEffort === undefined
                ? [{ id: undefined, name: DEFAULT_LEVEL_NAME }, ...efforts]
                : efforts;
        }

        /** Index of the current effort among the levels, or -1 when it is not one of them. */
        function effortIndex(levels, current) {
            return levels.findIndex((level) => level.id === current);
        }

        function modelKey(provider, model) {
            return `${provider}/${model}`;
        }

        // Every DSH from 0.1.0 to 0.2.3 lets a session switch to a text-only model
        // whatever its history holds, so no refusal is final: a refused model keeps
        // its notice and stays clickable for another try. The image wordings are
        // DSH's prompt refusal ("does not support image input") and older ones.
        function isImageRefusal(message) {
            return typeof message === "string"
                && (message.includes("does not support image input")
                    || message.includes("does not accept image input")
                    || message.includes("already contains images"));
        }

        function explainSelectionError(message) {
            if (typeof message !== "string" || message.length === 0) return "无法切换模型";
            if (message.includes("session/writer-held")) return SESSION_IN_USE_REASON;
            if (isImageRefusal(message)) return TEXT_ONLY_DRAFT_REASON;
            if (message.includes("does not support reasoning effort")) {
                return "此模型不支持当前推理强度";
            }
            return message;
        }

        function explainEffortError(message) {
            if (typeof message !== "string" || message.length === 0) return "推理强度切换失败";
            return explainSelectionError(message);
        }

        // Every key that moves a native range input; the new value is committed on keyup.
        const COMMIT_KEYS = new Set([
            "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
            "Home", "End", "PageUp", "PageDown"
        ]);

        // Same glyphs as DSH's IconChevronDownOutline14 / IconChevronRightOutline14.
        const ICON_CHEVRON_DOWN = "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z";
        const ICON_CHEVRON_RIGHT = "M5.5 2.15137L5.92383 2.57617L8.65137 5.30273C8.90706 5.55843 9.13382 5.78438 9.29785 5.98828C9.46883 6.20088 9.61756 6.44405 9.66602 6.75C9.69222 6.91565 9.69222 7.08435 9.66602 7.25C9.61756 7.55595 9.46883 7.79912 9.29785 8.01172C9.13382 8.21561 8.90706 8.44157 8.65137 8.69727L5.92383 11.4238L5.5 11.8486L4.65137 11L5.07617 10.5762L7.80273 7.84863C8.07732 7.57405 8.24849 7.40124 8.3623 7.25977C8.46904 7.12709 8.47813 7.07728 8.48047 7.0625C8.48703 7.02105 8.48703 6.97895 8.48047 6.9375C8.47813 6.92272 8.46904 6.87291 8.3623 6.74023C8.24848 6.59876 8.07732 6.42595 7.80273 6.15137L5.07617 3.42383L4.65137 3L5.5 2.15137Z";
        const ICON_WARNING_BAR = "M6.3002 3.32843L7.69986 3.32843L7.69986 7.79657H6.3002L6.3002 3.32843Z";
        const ICON_WARNING_DOT = "M6.3002 9.01935H7.69986V10.6711H6.3002V9.01935Z";
        const ICON_WARNING_RING = "M12.6328 6.99976C12.6328 3.88874 10.111 1.36694 7 1.36694C3.88899 1.36695 1.3672 3.88875 1.36719 6.99976C1.36719 10.1108 3.88899 12.6326 7 12.6326C10.111 12.6326 12.6328 10.1108 12.6328 6.99976ZM13.8582 6.99976C13.8582 10.7873 10.7876 13.8579 7 13.8579C3.21244 13.8579 0.141846 10.7873 0.141846 6.99976C0.141857 3.2122 3.21245 0.141612 7 0.141602C10.7876 0.141602 13.8581 3.21219 13.8582 6.99976Z";

        const chevronIcon = (path, className) => react.createElement(
            "svg",
            { className, width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": true },
            react.createElement("path", { d: path, fill: "currentColor" })
        );

        const warningIcon = (className) => react.createElement(
            "svg",
            { className, width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": true },
            react.createElement("path", { d: ICON_WARNING_BAR, fill: "currentColor" }),
            react.createElement("path", { d: ICON_WARNING_DOT, fill: "currentColor" }),
            react.createElement("path", { d: ICON_WARNING_RING, fill: "currentColor" })
        );

        // Same glyph as DSH's IconDataOutlineRegular ('data-outline'), shown when
        // the composer row collapses model text on narrow layouts.
        const ICON_MODELS_BASE = "M1.5 4V12C1.5 13.1 4 14 7 14H8.5M12.5 4V8M1.5 8C1.5 9.1 4 10 7 10H8.5";
        const ICON_MODELS_GEAR = "M12.8936 10.0361L13.2061 10.5566C13.2296 10.5959 13.2651 10.6562 13.3027 10.707C13.3469 10.7666 13.4148 10.8431 13.5195 10.9023C13.6244 10.9617 13.725 10.9801 13.7988 10.9873C13.8619 10.9934 13.9318 10.9932 13.9775 10.9932H14.6162L14.8896 11.4502L14.5947 11.9443C14.5698 11.9859 14.5312 12.0483 14.5029 12.1084C14.4781 12.1611 14.4514 12.2312 14.4395 12.3164L14.4326 12.4072L14.4395 12.4971C14.4514 12.5825 14.4781 12.6532 14.5029 12.7061C14.5312 12.7661 14.5689 12.8287 14.5938 12.8701L14.8896 13.3633L14.6162 13.8213H13.9775C13.9318 13.8213 13.8619 13.821 13.7988 13.8271C13.7433 13.8326 13.6728 13.8442 13.5967 13.875L13.5195 13.9121C13.4148 13.9714 13.3469 14.0478 13.3027 14.1074C13.265 14.1583 13.2296 14.2186 13.2061 14.2578L12.8936 14.7783H12.3115L11.999 14.2578C11.9755 14.2186 11.9401 14.1583 11.9023 14.1074C11.8693 14.0628 11.823 14.0083 11.7578 13.959L11.6855 13.9121L11.6074 13.875C11.5316 13.8445 11.4615 13.8325 11.4062 13.8271C11.3432 13.821 11.2733 13.8213 11.2275 13.8213H10.5889L10.3135 13.3633L10.6104 12.8701C10.6352 12.8287 10.6739 12.7661 10.7021 12.7061C10.7352 12.6357 10.7724 12.534 10.7725 12.4072C10.7724 12.2804 10.7352 12.1788 10.7021 12.1084C10.6739 12.0483 10.6353 11.9859 10.6104 11.9443L10.3135 11.4502L10.5889 10.9932H11.2275C11.2733 10.9932 11.3432 10.9934 11.4062 10.9873C11.4801 10.9801 11.5808 10.9616 11.6855 10.9023C11.7903 10.843 11.8582 10.7666 11.9023 10.707C11.94 10.6562 11.9755 10.5959 11.999 10.5566L12.3115 10.0361H12.8936Z";
        const modelsIcon = (className) => react.createElement(
            "svg",
            { className, width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", strokeWidth: 1, xmlns: "http://www.w3.org/2000/svg", "aria-hidden": true },
            react.createElement("ellipse", { cx: 7, cy: 4, rx: 5.5, ry: 2, stroke: "currentColor", vectorEffect: "non-scaling-stroke" }),
            react.createElement("path", { d: ICON_MODELS_BASE, stroke: "currentColor", vectorEffect: "non-scaling-stroke" }),
            react.createElement("path", { d: ICON_MODELS_GEAR, stroke: "currentColor", strokeMiterlimit: 10, vectorEffect: "non-scaling-stroke" })
        );

        // The seat's catalog carries no input modalities, so text-only models are
        // recognised from DSH's built-in official catalog and from what the host
        // has refused in this seat. Official models over the releases:
        //   0.1.0  deepseek-v4-flash, deepseek-v4-pro                      text only
        //   0.1.2  + deepseek-v4-flash-vision-exp                          text + image
        //   0.2.0+ deepseek-flash (V4.1-Flash) text + image; deepseek-v4-pro text only
        // An id outside this list is unknown and gets no warning.
        const OFFICIAL_TEXT_ONLY_MODELS = new Set(["deepseek-v4-flash", "deepseek-v4-pro"]);

        function knownTextOnlyModel(provider, model) {
            return (provider === "deepseek-official" || provider === "deepseek-account")
                && OFFICIAL_TEXT_ONLY_MODELS.has(String(model.id).toLowerCase());
        }

        function defaultUseInput(select) {
            return select({ draft: "", imageIds: [], attachmentIds: [], draftRev: 0, phase: "plain", occurrences: [], queue: [] });
        }

        function PassthroughPortal({ children }) {
            return children ?? null;
        }

        function defaultUseDocumentPortal() {
            return PassthroughPortal;
        }

        let seatSeq = 0;

        function EffortSliderSeat({ locked, available, directory, load, select, useInput, resolveDraftAttachments, useDocumentPortal }) {
            const subscribe = react.useCallback((listener) => directory.subscribe(listener), [directory]);
            const getSnapshot = react.useCallback(() => directory.getSnapshot(), [directory]);
            const state = react.useSyncExternalStore(subscribe, getSnapshot);
            const Portal = (useDocumentPortal ?? defaultUseDocumentPortal)();

            const [open, setOpen] = react.useState(false);
            const [modelsOpen, setModelsOpen] = react.useState(false);
            // modelKey -> reason the host gave when it refused that model.
            const [blockedModels, setBlockedModels] = react.useState({});
            // modelKey -> true for models the host refused because of images.
            const [textOnlyModels, setTextOnlyModels] = react.useState({});
            const [hoveredNotice, setHoveredNotice] = react.useState(null);
            const [initialLoading, setInitialLoading] = react.useState(true);
            const [draft, setDraft] = react.useState(-1);
            const [pendingIndex, setPendingIndex] = react.useState(-1);
            // A thumb release that arrived while the store was busy; sent once it settles.
            const [queued, setQueued] = react.useState(null);
            // An accepted write waiting for the store to reflect it: { index, from }.
            const [settled, setSettled] = react.useState(null);
            const [sliderError, setSliderError] = react.useState(null);
            const [panelHeight, setPanelHeight] = react.useState(0);
            const rootRef = react.useRef(null);
            const triggerRef = react.useRef(null);
            const panelRef = react.useRef(null);
            const modelRowRef = react.useRef(null);
            const modelMenuRef = react.useRef(null);
            const idRef = react.useRef(null);
            if (idRef.current === null) idRef.current = `dsh-es-${++seatSeq}`;
            const id = idRef.current;
            // Notch of the write in flight, so a duplicate release event (touchend
            // followed by the emulated mouseup) does not send it a second time.
            const inflightRef = react.useRef(-1);
            // Model the store currently reports, readable from async callbacks.
            const liveModelRef = react.useRef(null);
            // The host hands a fresh load() on every render; load once per directory.
            const loadRef = react.useRef(load);
            loadRef.current = load;
            // Select only the flag, so typing in the composer does not re-render the seat.
            const selectDraftHasImages = react.useCallback((input) => {
                if (Array.isArray(input?.imageIds)) return input.imageIds.length > 0;
                const ids = input?.attachmentIds;
                if (!Array.isArray(ids) || ids.length === 0) return false;
                if (typeof resolveDraftAttachments !== "function") return false;
                const resolved = resolveDraftAttachments(ids);
                return Array.isArray(resolved) && resolved.some((item) => item?.kind === "image");
            }, [resolveDraftAttachments]);
            const draftHasImages = (useInput ?? defaultUseInput)(selectDraftHasImages);

            react.useEffect(() => {
                ensureStyles(rootRef.current?.ownerDocument);
            }, []);

            react.useEffect(() => {
                if (!available) return;
                let live = true;
                const done = () => {
                    if (live) setInitialLoading(false);
                };
                Promise.resolve(loadRef.current()).then(done, done);
                return () => {
                    live = false;
                };
            }, [available, directory]);

            react.useEffect(() => {
                if (!open) {
                    setHoveredNotice(null);
                    setModelsOpen(false);
                }
            }, [open]);

            // Adding or removing draft images changes what the host accepts; drop
            // earlier refusals so their notices do not go stale.
            react.useEffect(() => {
                setBlockedModels((current) => Object.keys(current).length === 0 ? current : {});
            }, [draftHasImages]);

            react.useEffect(() => {
                if (!open) return;
                const doc = rootRef.current?.ownerDocument ?? (typeof document !== "undefined" ? document : null);
                if (!doc || typeof doc.addEventListener !== "function") return;
                const closeOutside = (event) => {
                    if (!rootRef.current?.contains(event.target)) setOpen(false);
                };
                // WebKit touch taps on non-clickable areas dispatch pointerdown without mousedown.
                doc.addEventListener("pointerdown", closeOutside);
                doc.addEventListener("mousedown", closeOutside);
                return () => {
                    doc.removeEventListener("pointerdown", closeOutside);
                    doc.removeEventListener("mousedown", closeOutside);
                };
            }, [open]);

            // The panel grows with the level description and the error notice, so
            // measure it after every render; an unchanged value does not re-render.
            react.useEffect(() => {
                if (open && panelRef.current) {
                    setPanelHeight(panelRef.current.offsetHeight || 0);
                }
            });

            // Opening the model list moves focus to the model in use, so the
            // arrow keys and Escape work from there.
            react.useEffect(() => {
                if (!modelsOpen) return;
                const menu = modelMenuRef.current;
                if (!menu || typeof menu.querySelector !== "function") return;
                const target = menu.querySelector('[role="menuitemradio"][aria-checked="true"]')
                    ?? menu.querySelector('[role="menuitemradio"]');
                target?.focus?.();
            }, [modelsOpen]);

            const orderedGroups = react.useMemo(() => orderModelProviders(state.groups), [state.groups]);

            const currentChoice = react.useMemo(() => {
                if (state.current === null) return undefined;
                for (const group of orderedGroups) {
                    const model = group.models.find((candidate) => candidate.id === state.current.model);
                    if (model !== undefined && group.id === state.current.provider) {
                        return { group, model };
                    }
                }
                return undefined;
            }, [state.current?.provider, state.current?.model, orderedGroups]);

            const busy = state.status === "selecting" || state.status === "loading" || (state.pending ?? null) !== null;
            const currentEffort = state.current?.reasoningEffort
                ?? currentChoice?.model.reasoning?.defaultEffort
                ?? undefined;
            const levels = currentChoice === undefined ? [] : levelsOf(currentChoice.model, currentChoice.group.id);
            const rawEfforts = currentChoice?.model.reasoning?.efforts ?? [];
            // -1 when the store reports an effort that is not one of the levels.
            const currentIndex = effortIndex(levels, currentEffort);
            const effortLabel = currentChoice === undefined
                ? undefined
                : currentChoice.model.reasoning === undefined || currentChoice.model.reasoning === null
                    ? state.retainedEffort
                    : levels.length === 0
                        ? undefined
                        : currentIndex >= 0
                            ? levels[currentIndex].name
                            : rawEfforts.find((level) => level.id === currentEffort)?.name ?? currentEffort;
            const modelLabel = currentChoice === undefined
                ? "选择模型"
                : currentChoice.model.name;
            const fullLabel = effortLabel === undefined ? modelLabel : `${modelLabel} · ${effortLabel}`;
            const currentModelKey = state.current === null ? null : modelKey(state.current.provider, state.current.model);
            liveModelRef.current = currentModelKey;

            // A committed model switch replaces the effort server-side; reset the
            // local draft so the thumb follows the real selection.
            react.useEffect(() => {
                inflightRef.current = -1;
                setDraft(-1);
                setPendingIndex(-1);
                setQueued(null);
                setSettled(null);
                setSliderError(null);
            }, [state.current?.provider, state.current?.model]);

            const unpin = (index) => {
                setDraft((value) => value === index ? -1 : value);
                setPendingIndex((value) => value === index ? -1 : value);
            };

            // Submit a slider position as the current model's reasoning effort.
            // A refused write unpins the thumb at once. An accepted one keeps the
            // pin until the store reports a new effort (see the settle effect), so
            // the knob does not snap back while the session's projection catches
            // up. A thumb the user has already moved elsewhere is left alone.
            const submitEffort = (nextIndex) => {
                if (inflightRef.current === nextIndex) return;
                const level = levels[nextIndex];
                if (level === undefined || state.current === null || level.id === currentEffort) {
                    setDraft(-1);
                    setPendingIndex(-1);
                    return;
                }
                const submittedKey = currentModelKey;
                const from = currentEffort;
                inflightRef.current = nextIndex;
                setSliderError(null);
                setDraft(nextIndex);
                setPendingIndex(nextIndex);
                select({
                    provider: state.current.provider,
                    model: state.current.model,
                    ...level.id === undefined ? {} : { reasoningEffort: level.id }
                }).then((accepted) => {
                    if (liveModelRef.current !== submittedKey) return;
                    if (inflightRef.current === nextIndex) inflightRef.current = -1;
                    if (accepted) {
                        setSettled({ index: nextIndex, from });
                        return;
                    }
                    unpin(nextIndex);
                    setSliderError(explainEffortError(directory.getSnapshot().error));
                });
            };

            react.useEffect(() => {
                if (pendingIndex < 0) return;
                if (currentIndex === pendingIndex) {
                    setDraft(-1);
                    setPendingIndex(-1);
                }
            }, [currentIndex, pendingIndex]);

            // After an accepted write: let go as soon as the store reports any new
            // effort (the requested one, or one the host normalised it to), or
            // after SETTLE_TIMEOUT_MS if it never changes.
            react.useEffect(() => {
                if (settled === null) return;
                const release = () => {
                    unpin(settled.index);
                    setSettled(null);
                };
                if (currentEffort !== settled.from) {
                    release();
                    return;
                }
                const timer = setTimeout(release, SETTLE_TIMEOUT_MS);
                return () => clearTimeout(timer);
            }, [settled, currentEffort]);

            // Send the release that was held back while the store was busy.
            react.useEffect(() => {
                if (busy || queued === null) return;
                setQueued(null);
                if (queued.key !== currentModelKey) return;
                submitEffort(queued.index);
            }, [busy, queued]);

            // Keep every hook above this line: bailing out earlier changes the hook
            // count between renders.
            if (!available) return null;

            const closePanel = (focusTrigger) => {
                setOpen(false);
                setModelsOpen(false);
                if (focusTrigger) triggerRef.current?.focus?.();
            };

            const chooseModel = (group, model) => {
                const key = modelKey(group.id, model.id);
                if (state.current?.provider === group.id && state.current.model === model.id) {
                    setModelsOpen(false);
                    modelRowRef.current?.focus?.();
                    return;
                }
                const selection = {
                    provider: group.id,
                    model: model.id,
                    ...model.reasoning?.defaultEffort === void 0 ? {} : { reasoningEffort: model.reasoning.defaultEffort }
                };
                select(selection).then((accepted) => {
                    if (!accepted) {
                        const error = directory.getSnapshot().error;
                        setBlockedModels((current) => ({
                            ...current,
                            [key]: explainSelectionError(error)
                        }));
                        if (isImageRefusal(error)) {
                            setTextOnlyModels((current) => current[key] ? current : { ...current, [key]: true });
                        }
                        return;
                    }
                    setBlockedModels((current) => {
                        if (current[key] === undefined) return current;
                        const { [key]: _cleared, ...rest } = current;
                        return rest;
                    });
                    setDraft(-1);
                    setPendingIndex(-1);
                    setModelsOpen(false);
                    modelRowRef.current?.focus?.();
                });
            };

            const updateDraft = (event) => {
                setDraft(Number(event.currentTarget.value));
            };

            // Commit the live thumb value on release. Keep the local pin until
            // the write settles so the knob does not snap back. A release that
            // lands while the store is busy is queued, not dropped.
            const commitEffort = (event) => {
                const nextIndex = Number(event?.currentTarget?.value ?? draft);
                if (!Number.isFinite(nextIndex) || nextIndex < 0) return;
                if (busy) {
                    setQueued({ index: nextIndex, key: currentModelKey });
                    return;
                }
                submitEffort(nextIndex);
            };

            const onSliderKeyUp = (event) => {
                if (COMMIT_KEYS.has(event.key)) commitEffort(event);
            };

            // Escape closes the model list first, then the panel, and hands focus
            // back to what opened it. Up/Down move between models in the list.
            const onRootKeyDown = (event) => {
                if (event.nativeEvent?.isComposing) return;
                if (event.key === "Escape" && open) {
                    event.preventDefault();
                    if (modelsOpen) {
                        setModelsOpen(false);
                        modelRowRef.current?.focus?.();
                    } else {
                        closePanel(true);
                    }
                    return;
                }
                if ((event.key === "ArrowDown" || event.key === "ArrowUp") && modelsOpen
                    && modelMenuRef.current?.contains?.(event.target)) {
                    event.preventDefault();
                    const items = Array.from(modelMenuRef.current.querySelectorAll('[role="menuitemradio"]'));
                    if (items.length === 0) return;
                    const at = items.indexOf(event.target);
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
                    items[next].focus();
                }
            };

            // Focus moving to another part of the page closes the panel; a click
            // on a non-focusable spot inside it (relatedTarget null) does not.
            const onRootBlur = (event) => {
                const next = event.relatedTarget;
                if (!open || next === null || next === undefined) return;
                if (rootRef.current?.contains?.(next)) return;
                closePanel(false);
            };

            const showNotice = (anchor, text) => {
                if (!anchor || typeof anchor.getBoundingClientRect !== "function") return;
                const box = anchor.getBoundingClientRect();
                setHoveredNotice({
                    text,
                    left: Math.round(box.right - 8),
                    top: Math.round(box.bottom + 6)
                });
            };

            // Secondary menu: model picker, shown when the model row is clicked.
            const failureWarnings = Array.isArray(state.failures) && state.failures.length > 0
                ? state.failures.map((failure) => react.createElement(
                    "div",
                    { key: `failure-${failure.id}`, className: "dsh-es-menuWarning", role: "status" },
                    `${providerDisplayName(failure)} 加载失败：${failure.message}`
                ))
                : null;
            const modelList = (state.status === "loading" || initialLoading) && orderedGroups.length === 0
                ? react.createElement("div", { className: "dsh-es-menuStatus", role: "status" }, "加载中…")
                : orderedGroups.length === 0
                    ? state.error
                        ? react.createElement("div", { className: "dsh-es-menuError", role: "alert" }, state.error)
                        : react.createElement("div", { className: "dsh-es-menuEmpty", role: "status" }, "没有可用的模型。")
                    : orderedGroups.map((group) => react.createElement(
                        "div",
                        { key: group.id, role: "group", "aria-label": providerDisplayName(group) },
                        react.createElement("div", { className: "dsh-es-menuGroup", "aria-hidden": true }, providerDisplayName(group)),
                        group.models.map((model) => {
                            const key = modelKey(group.id, model.id);
                            const active = state.current?.provider === group.id && state.current.model === model.id;
                            const failedReason = blockedModels[key];
                            const textOnlyWithDraftImages = draftHasImages
                                && (knownTextOnlyModel(group.id, model) || textOnlyModels[key] === true);
                            const noticeReason = failedReason ?? (textOnlyWithDraftImages ? TEXT_ONLY_DRAFT_REASON : undefined);
                            const warned = noticeReason !== undefined;
                            const reasonId = `${id}-reason-${key}`;
                            return react.createElement(
                                "button",
                                {
                                    key: model.id,
                                    type: "button",
                                    role: "menuitemradio",
                                    "aria-checked": active,
                                    className: active ? "dsh-es-menuItem dsh-es-menuItemActive" : "dsh-es-menuItem",
                                    "aria-describedby": warned ? reasonId : undefined,
                                    onClick: () => chooseModel(group, model),
                                    onFocus: warned
                                        ? (event) => showNotice(event.currentTarget.querySelector?.(".dsh-es-menuItemNotice"), noticeReason)
                                        : undefined,
                                    onBlur: warned ? () => setHoveredNotice(null) : undefined
                                },
                                react.createElement("span", { className: "dsh-es-triggerLabel" }, model.name),
                                warned
                                    ? react.createElement(
                                        "span",
                                        {
                                            className: "dsh-es-menuItemNotice",
                                            onMouseEnter: (event) => showNotice(event.currentTarget, noticeReason),
                                            onMouseLeave: () => setHoveredNotice(null)
                                        },
                                        warningIcon(),
                                        react.createElement("span", { id: reasonId, className: "dsh-es-srOnly" }, noticeReason)
                                    )
                                    : model.description !== void 0
                                        ? react.createElement("span", { className: "dsh-es-menuItemDesc" }, model.description)
                                        : null
                            );
                        })
                    ));

            // Always-visible slider block below the model row.
            // Dragging updates only the local draft (fluid); the selection is
            // committed on release / keyboard confirm. An effort the levels do not
            // list keeps its own name in the labels; the thumb then rests midway.
            const displayedIndex = draft >= 0
                ? draft
                : pendingIndex >= 0
                    ? pendingIndex
                    : currentIndex >= 0
                        ? currentIndex
                        : Math.floor((levels.length - 1) / 2);
            const displayedName = draft >= 0 || pendingIndex >= 0 || currentIndex >= 0
                ? levels[displayedIndex]?.name
                : effortLabel;
            const displayedLevel = levels[displayedIndex];
            const maxIndex = levels.length - 1;
            const fillPct = maxIndex <= 0 ? 100 : Number(((displayedIndex / maxIndex) * 100).toFixed(4));
            const atMax = displayedIndex >= maxIndex;
            const thumbRadius = 15;
            const travel = `calc(${fillPct}% + ${Number((thumbRadius - (thumbRadius * 2 * fillPct) / 100).toFixed(4))}px)`;
            const knobLeft = atMax
                ? `calc(100% - ${thumbRadius}px)`
                : fillPct <= 0
                    ? `${thumbRadius}px`
                    : travel;
            // Fill always ends at the knob center; at max that is
            // calc(100% - 15px), never 100%, so no color bleeds past the knob.
            const fillWidth = fillPct <= 0
                ? "0px"
                : travel;

            // A single level leaves nothing to choose, so the slider stays hidden.
            const slider = currentChoice !== undefined && levels.length > 1
                ? react.createElement(
                    "div",
                    { className: "dsh-es-sliderWrap" },
                    react.createElement(
                        "div",
                        { className: "dsh-es-sliderHead" },
                        react.createElement("span", { id: `${id}-slider-label` }, "推理强度"),
                        react.createElement("strong", null, displayedName)
                    ),
                    react.createElement(
                        "div",
                        { className: "dsh-es-sliderRail" },
                        react.createElement(
                            "div",
                            { className: "dsh-es-sliderGroove", "aria-hidden": true },
                            react.createElement("div", { className: "dsh-es-sliderTrack" }),
                            react.createElement("div", {
                                className: atMax ? "dsh-es-sliderFill dsh-es-sliderFillMax" : "dsh-es-sliderFill",
                                style: { width: fillWidth }
                            }, react.createElement("div", { className: "dsh-es-sliderBloom" }))
                        ),
                        react.createElement(
                            "div",
                            {
                                className: "dsh-es-sliderKnob",
                                "aria-hidden": true,
                                style: { left: knobLeft }
                            },
                            react.createElement("div", { className: "dsh-es-sliderKnobFace" })
                        ),
                        react.createElement(
                            "div",
                            { className: "dsh-es-sliderTicks", "aria-hidden": true },
                            levels.map((level, index) => react.createElement("span", {
                                key: level.id ?? `default-${index}`,
                                className: "dsh-es-sliderTick"
                            }))
                        ),
                        react.createElement("input", {
                            className: "dsh-es-slider",
                            type: "range",
                            min: 0,
                            max: Math.max(maxIndex, 0),
                            step: 1,
                            value: displayedIndex,
                            disabled: locked,
                            onInput: updateDraft,
                            onChange: updateDraft,
                            onMouseUp: commitEffort,
                            onTouchEnd: commitEffort,
                            onKeyUp: onSliderKeyUp,
                            "aria-labelledby": `${id}-slider-label`,
                            "aria-valuetext": displayedName
                        })
                    ),
                    displayedLevel?.description
                        ? react.createElement("p", { className: "dsh-es-sliderDesc" }, displayedLevel.description)
                        : null,
                    sliderError === null
                        ? null
                        : react.createElement("div", { className: "dsh-es-sliderError", role: "status" }, sliderError)
                )
                : null;

            // Secondary floating window: model picker, anchored above the main panel.
            const modelMenu = open && modelsOpen ? react.createElement(
                "div",
                {
                    ref: modelMenuRef,
                    id: `${id}-models`,
                    className: "dsh-es-modelMenu",
                    role: "menu",
                    "aria-label": "选择模型",
                    "aria-busy": busy,
                    style: {
                        position: "absolute",
                        right: "0",
                        bottom: `calc(100% + 8px + ${panelHeight}px)`,
                        zIndex: 10000
                    }
                },
                react.createElement("div", { className: "dsh-es-modelList" }, failureWarnings, modelList)
            ) : null;

            // Popover window floating above the trigger; never occupies the input layout.
            const menu = open ? react.createElement(
                "div",
                {
                    ref: panelRef,
                    id: `${id}-panel`,
                    className: "dsh-es-menu",
                    role: "dialog",
                    "aria-label": "模型与推理强度",
                    style: { position: "absolute", bottom: "calc(100% + 8px)", right: "0" }
                },
                react.createElement(
                    "button",
                    {
                        ref: modelRowRef,
                        type: "button",
                        className: "dsh-es-modelRow",
                        "aria-haspopup": "menu",
                        "aria-expanded": modelsOpen,
                        "aria-controls": modelsOpen ? `${id}-models` : undefined,
                        onClick: () => setModelsOpen((value) => !value)
                    },
                    react.createElement("span", { className: "dsh-es-modelRowLabel" }, "模型"),
                    react.createElement("span", { className: "dsh-es-modelRowValue" }, currentChoice?.model.name ?? "—"),
                    chevronIcon(ICON_CHEVRON_RIGHT, "dsh-es-chevron")
                ),
                slider === null
                    ? null
                    : react.createElement(
                        react.Fragment,
                        null,
                        react.createElement("div", { className: "dsh-es-menuDivider", role: "separator" }),
                        slider
                    )
            ) : null;

            return react.createElement(
                "div",
                {
                    className: "dsh-es-root",
                    "data-dsh-plugin": name,
                    ref: rootRef,
                    style: { position: "relative", display: "inline-flex" },
                    onKeyDown: onRootKeyDown,
                    onBlur: onRootBlur
                },
                react.createElement(
                    "button",
                    {
                        ref: triggerRef,
                        type: "button",
                        className: "dsh-es-trigger",
                        "aria-label": fullLabel,
                        "aria-haspopup": "dialog",
                        "aria-expanded": open,
                        "aria-controls": open ? `${id}-panel` : undefined,
                        "aria-busy": busy,
                        title: fullLabel,
                        disabled: locked,
                        onClick: () => {
                            setOpen((value) => !value);
                            setModelsOpen(false);
                        }
                    },
                    modelsIcon("dsh-es-triggerIcon"),
                    react.createElement("span", { className: "dsh-es-triggerLabel" }, modelLabel),
                    effortLabel !== undefined
                        ? react.createElement("span", { className: "dsh-es-triggerEffort" }, effortLabel)
                        : null,
                    chevronIcon(ICON_CHEVRON_DOWN, open ? "dsh-es-chevron dsh-es-chevronOpen" : "dsh-es-chevron")
                ),
                menu,
                modelMenu,
                hoveredNotice
                    ? react.createElement(
                        Portal,
                        null,
                        react.createElement(
                            "div",
                            {
                                className: "dsh-es-menuItemTip",
                                "aria-hidden": true,
                                style: {
                                    left: `${hoveredNotice.left}px`,
                                    top: `${hoveredNotice.top}px`,
                                    transform: "translateX(-100%)"
                                }
                            },
                            hoveredNotice.text
                        )
                    )
                    : null
            );
        }

        // `modelDirectories.directoryFor()` runs on the caller's context. From DSH
        // 0.1.2 it reads `ctx.remote.session`, and cordis refuses to read a service
        // the caller did not declare ("cannot get property ... without inject"),
        // which crashes the slot entry and hands the seat back to the host's own
        // selector. Older hosts (DSH 0.1.0's own model-selection plugin does not
        // declare `remote.session`) may not provide it, and cordis has no optional
        // dependencies, so a declared but missing service would park this plugin.
        // The check runs once the base services are up: a host whose model
        // directory needs `remote.session` has registered it by then, so a late
        // registration cannot slip past.
        const DIRECTORY_SERVICES = ["remote", "remote.session", "remote.models", "remote.subagents"];

        function directoryServices(ctx) {
            return typeof ctx.get === "function"
                ? DIRECTORY_SERVICES.filter((service) => ctx.get(service) !== void 0)
                : [];
        }

        function modelSelectable(address, supportsSubagentModel) {
            return address === void 0 || (address?.mode === "continuable" && supportsSubagentModel);
        }

        function mountSeat(scope) {
            const slots = scope.get("slots");
            const models = scope.get("modelDirectories");
            const sessions = scope.get("sessions");
            const supportsSubagentModel = typeof scope.get("remote.subagents")?.selectModelByUser === "function";

            return slots.inject(slotName, () => slots.register({
                name: slotName,
                priority: -100,
                inject: (sessionId) => {
                    const directory = models.directoryFor(sessionId);
                    const available = modelSelectable(sessions.subagentAddress(sessionId), supportsSubagentModel);
                    // A write counts as accepted unless it rejects, resolves false or resolves { ok: false }.
                    const accepted = (outcome) => outcome !== false
                        && !(outcome !== null && typeof outcome === "object" && outcome.ok === false);
                    return {
                        available,
                        directory: directory.store,
                        load: () => {
                            if (available) return directory.load().catch(() => {});
                            return Promise.resolve();
                        },
                        select: (selection) => available ? directory.select(selection).then(accepted, () => false) : Promise.resolve(false),
                        resolveDraftAttachments: (ids) => {
                            const conversation = scope.get("conversation");
                            return typeof conversation?.resolveDraftAttachments === "function"
                                ? conversation.resolveDraftAttachments(ids)
                                : null;
                        }
                    };
                }
            }, EffortSliderSeat));
        }

        const apply = (ctx) => {
            ctx.inject(inject, (scope) => {
                const extra = directoryServices(scope);
                if (extra.length === 0) return mountSeat(scope);
                scope.inject(extra, mountSeat);
            });
        };

        const Config = {
            "~standard": {
                version: 1,
                vendor: "dsh-effort-switcher",
                validate(config) {
                    if (config === undefined || config === null) return { value: {} };
                    if (typeof config !== "object" || Array.isArray(config)) {
                        return {
                            issues: [{
                                message: "plugin config must be an object"
                            }]
                        };
                    }
                    return { value: config };
                }
            }
        };

        exports.name = name;
        exports.inject = inject;
        exports.apply = apply;
        exports.Config = Config;
        return module.exports;
    }
});
