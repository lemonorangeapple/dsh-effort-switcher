const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "index.js"), "utf8");
let captured = null;

// --- Minimal React shim sufficient to render EffortSliderSeat ---
const stateValues = new Map();
const refValues = new Map();
const effectSlots = new Map();
let renderSeq = 0;
let refSeq = 0;
let effectSeq = 0;
let hookCount = 0;
let renderedEffects = [];
function beginRender() {
    renderSeq = 0;
    refSeq = 0;
    effectSeq = 0;
    hookCount = 0;
    renderedEffects = [];
}
function makeState(initial) {
    const key = renderSeq++;
    if (!stateValues.has(key)) stateValues.set(key, initial);
    return [stateValues.get(key), (updater) => {
        const next = typeof updater === "function" ? updater(stateValues.get(key)) : updater;
        stateValues.set(key, next);
    }];
}
// Effects do not run on their own (the sync checks below drive state by hand).
// flushEffects() runs the effects of the last render the way React's commit
// phase would: only those whose dependencies changed, cleaning up first.
function flushEffects() {
    for (const { key, fn, deps } of renderedEffects) {
        const slot = effectSlots.get(key);
        const changed = slot === undefined
            || deps === undefined
            || slot.deps === undefined
            || deps.length !== slot.deps.length
            || deps.some((dep, index) => !Object.is(dep, slot.deps[index]));
        if (!changed) continue;
        if (slot !== undefined && typeof slot.cleanup === "function") slot.cleanup();
        const cleanup = fn();
        effectSlots.set(key, { deps, cleanup });
    }
}
function resetComponentState() {
    stateValues.clear();
    refValues.clear();
    effectSlots.clear();
}

const react = {
    createElement(type, props, ...children) {
        return { type, props: props || {}, children };
    },
    Fragment: Symbol("Fragment"),
    useEffect(fn, deps) {
        hookCount++;
        renderedEffects.push({ key: effectSeq++, fn, deps });
    },
    useRef(initial) {
        hookCount++;
        const key = refSeq++;
        if (!refValues.has(key)) refValues.set(key, { current: initial });
        return refValues.get(key);
    },
    useMemo(fn) {
        hookCount++;
        return fn();
    },
    useCallback(fn) {
        hookCount++;
        return fn;
    },
    useState(initial) {
        hookCount++;
        return makeState(initial);
    },
    useSyncExternalStore(_subscribe, getSnapshot) {
        hookCount++;
        return getSnapshot();
    }
};

let registered = null;
const directoryCalls = { load: 0, select: [] };
const listeners = new Set();
const snapshot = {
    status: "ready",
    error: null,
    current: { provider: "demo", model: "reasoning-model", reasoningEffort: "low" },
    groups: [{
        id: "demo",
        name: "Demo",
        models: [{
            id: "reasoning-model",
            name: "Reasoning Model",
            description: "demo",
            reasoning: {
                defaultEffort: "medium",
                efforts: [
                    { id: "low", name: "低" },
                    { id: "medium", name: "中" },
                    { id: "high", name: "高" }
                ]
            }
        }, {
            id: "other-model",
            name: "Other Model",
            description: "other",
            reasoning: {
                defaultEffort: "low",
                efforts: [
                    { id: "low", name: "低" },
                    { id: "medium", name: "中" }
                ]
            }
        }]
    }, {
        id: "deepseek-official",
        name: "DeepSeek",
        // Official ids over the releases: 0.1.x text-only v4-flash and v4-pro,
        // 0.1.2's vision-exp, and 0.2.x's image-capable deepseek-flash.
        models: [{
            id: "deepseek-v4-flash",
            name: "DeepSeek-V4-Flash",
            description: "官方 DeepSeek 路由"
        }, {
            id: "deepseek-v4-pro",
            name: "DeepSeek-V4-Pro",
            description: "官方 DeepSeek 路由"
        }, {
            id: "deepseek-v4-flash-vision-exp",
            name: "DeepSeek-V4-Flash-Vision-Exp",
            description: "官方 DeepSeek 视觉路由"
        }, {
            id: "deepseek-flash",
            name: "DeepSeek-V4.1-Flash",
            description: "官方 DeepSeek 路由"
        }]
    }, {
        id: "xiaomi",
        name: "Xiaomi",
        models: [{
            id: "mimo-v2.5",
            name: "MiMo-V2.5",
            description: "Xiaomi 自建路由"
        }, {
            id: "mimo-v2.5-pro",
            name: "MiMo-V2.5-Pro",
            description: "Xiaomi 自建路由"
        }]
    }]
};

const store = {
    subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    getSnapshot() {
        return snapshot;
    }
};

const directory = {
    store,
    load() {
        directoryCalls.load++;
        return Promise.resolve();
    },
    select(selection) {
        directoryCalls.select.push(selection);
        // The host replaces the whole selection: an omitted effort means the default.
        snapshot.current = { ...selection };
        return {
            then(resolve) {
                resolve(true);
                return this;
            }
        };
    }
};

const slots = {
    inject(_name, factory) {
        const dispose = factory();
        return dispose;
    },
    register(options, component) {
        registered = { options, component };
        return () => undefined;
    }
};

// Like cordis, get() reads any service without an inject check and yields
// undefined for one the host does not provide. `provided` lists the optional
// directory services this fake host has.
function makeScope(provided = []) {
    const scope = {
        get(service) {
            if (service === "slots") return slots;
            if (service === "modelDirectories") return { directoryFor: () => directory };
            if (service === "sessions") return { subagentAddress: () => undefined };
            if (provided.includes(service)) return {};
            return undefined;
        },
        inject(_services, callback) {
            return callback(scope);
        },
        effect(fn) {
            return fn();
        }
    };
    return scope;
}
const ctx = {
    inject(_services, callback) {
        return callback(makeScope());
    }
};

// The plugin must not write to the console during normal operation.
const consoleCalls = [];
const consoleSpy = {
    log: (...args) => consoleCalls.push(["log", ...args]),
    info: (...args) => consoleCalls.push(["info", ...args]),
    warn: (...args) => consoleCalls.push(["warn", ...args]),
    error: (...args) => consoleCalls.push(["error", ...args])
};

const styleTags = [];
// Fake timers: the plugin's settle timeout fires only when a check runs them.
const timers = new Map();
let timerSeq = 0;
function runTimers() {
    const due = [...timers.values()];
    timers.clear();
    for (const fn of due) fn();
}
const context = vm.createContext({
    setTimeout: (fn) => {
        const handle = ++timerSeq;
        timers.set(handle, fn);
        return handle;
    },
    clearTimeout: (handle) => {
        timers.delete(handle);
    },
    window: {
        __ModuleLoader__: {
            load({ id, factory }) {
                captured = factory((specifier) => {
                    if (specifier === "react") return react;
                    throw new Error(`unknown module ${specifier}`);
                });
            }
        }
    },
    document: {
        querySelector: () => null,
        createElement: () => ({ dataset: {}, textContent: "" }),
        head: { appendChild(node) { styleTags.push(node); } },
        addEventListener() {},
        removeEventListener() {}
    },
    console: consoleSpy
});

vm.runInContext(source, context, { filename: "index.js" });
if (!captured) throw new Error("client module did not register");

// 0. Styles must be injected at module load (original bundles do this at top level)
const styleTag = styleTags.find((tag) => tag.dataset.pluginCss === "dsh-effort-switcher/seat.css");
if (!styleTag) throw new Error("style tag not injected at module load");
if (!styleTag.textContent.includes("border-radius: var(--dsw-radius-sm, 24px)")) throw new Error("trigger must follow the host radius token, falling back to 24px (the 0.1.0 seat)");
if (!styleTag.textContent.includes("--dsw-alias-label-secondary")) throw new Error("dsh tokens missing from injected css");
if (!styleTag.textContent.includes("scrollbar-width: none")) throw new Error("scrollbar must be hidden");
if (!styleTag.textContent.includes("::-webkit-scrollbar")) throw new Error("webkit scrollbar hide rule missing");
if (!styleTag.textContent.includes("-webkit-slider-thumb")) throw new Error("slider thumb style missing");
if (!styleTag.textContent.includes("::-moz-range-progress")) throw new Error("firefox slider progress style missing");
if (!styleTag.textContent.includes("dsh-es-pop")) throw new Error("pop animation missing from css");
if (!styleTag.textContent.includes("height: 26px")) throw new Error("slider track must be 26px tall");
if (!styleTag.textContent.includes("width: 30px")) throw new Error("slider thumb must be 30px wide");
if (!styleTag.textContent.includes(".dsh-es-sliderKnob")) throw new Error("custom thumb knob missing");
if (!styleTag.textContent.includes("transition: left .315s ease")) throw new Error("thumb must ease between notches at the last-notch pace");
if (!styleTag.textContent.includes("transition: width .315s ease")) {
    throw new Error("fill must ease with the thumb at the last-notch pace");
}
if (!styleTag.textContent.includes(".dsh-es-sliderBloom")) {
    throw new Error("terminal color must fade on a dedicated bloom layer");
}
if (!styleTag.textContent.includes("transition: opacity .315s ease")) {
    throw new Error("bloom color fade must be slower than the thumb travel");
}
// Every notch dot shares one subdued style; there is no separate "active" look.
if (!/\.dsh-es-sliderTick\s*\{[^}]*background: rgb\(255 255 255 \/ 38%\)/.test(styleTag.textContent)) {
    throw new Error("slider dots must use the subdued style");
}
if (styleTag.textContent.includes("sliderTickActive")) throw new Error("dots must not carry a separate active style");
if (!styleTag.textContent.includes("background: #4c8dff")) throw new Error("fill must use the reference blue");
if (!styleTag.textContent.includes("linear-gradient(90deg, #4c8dff 0%, #7b6cff 52%, #b56bff 100%)")) {
    throw new Error("last notch must use the blue-to-purple reference gradient");
}
// DSH 0.1.2+ sets corner-shape: superellipse(1.5) on every element, which turns
// border-radius circles into rounded squares. Every round part of the slider must
// opt back out with corner-shape: round (pseudo-element thumbs are transparent).
const cssRules = [...styleTag.textContent.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
const sliderRoundRules = cssRules.filter((rule) => /\.dsh-es-slider(Groove|Track|Fill|KnobFace|Tick)\b/.test(rule.selector) && !rule.selector.includes("::"));
if (sliderRoundRules.length < 4) throw new Error(`expected rules for groove/track/fill/knob/tick, found ${sliderRoundRules.length}`);
for (const rule of sliderRoundRules) {
    if (!/border-radius:\s*(13px|50%)/.test(rule.body)) continue;
    if (!/corner-shape:\s*round\s*;/.test(rule.body)) {
        throw new Error(`${rule.selector} is round but does not opt out of the host's corner-shape`);
    }
}
for (const part of ["sliderGroove", "sliderTrack", "sliderFill", "sliderKnobFace", "sliderTick"]) {
    const covered = sliderRoundRules.some((rule) => rule.selector.includes(`.dsh-es-${part}`) && /corner-shape:\s*round/.test(rule.body));
    if (!covered) throw new Error(`.dsh-es-${part} must set corner-shape: round`);
}
// The seat matches the host's own model seat (DSH 0.2: 28px tall, 13px / 400) and every
// radius follows the host's tokens, falling back to the earlier fixed values.
const triggerRule = cssRules.find((rule) => rule.selector === ".dsh-es-trigger");
if (!triggerRule) throw new Error("trigger rule missing");
for (const expected of [/height:\s*28px/, /font-size:\s*13px/, /font-weight:\s*400/, /line-height:\s*20px/, /max-width:\s*360px/]) {
    if (!expected.test(triggerRule.body)) throw new Error(`trigger must match the host seat: ${expected}`);
}
if (!styleTag.textContent.includes(".dsh-es-triggerIcon")) throw new Error("compact mode trigger icon rule missing");
for (const token of ["--dsh-composer-model-icon-display", "--dsh-composer-model-text-display", "--dsw-elevation-prominent"]) {
    if (!styleTag.textContent.includes(token)) throw new Error(`stylesheet must reference ${token}`);
}
for (const rule of cssRules) {
    const radius = rule.body.match(/border-radius:\s*([^;]+);/)?.[1];
    if (radius === undefined || /^(50%|13px|0)/.test(radius) || radius.startsWith("var(--dsw-radius-")) continue;
    if (rule.selector.startsWith("@") || !/^\.dsh-es-/.test(rule.selector)) continue;
    throw new Error(`${rule.selector} uses a fixed border-radius (${radius}); use a --dsw-radius-* token with a fallback`);
}
// Panels are opaque. DSH 0.2's --dsw-specific-menu is a translucent glass fill, so every
// panel paints it over the opaque page background instead of using it on its own.
const panelRoot = cssRules.find((rule) => rule.selector.endsWith(".dsh-es-root"));
if (!panelRoot || !/--dsh-es-panel-bg:[^;]*var\(--dsw-specific-menu\)[^;]*var\(--dsw-alias-bg-base/.test(panelRoot.body)) {
    throw new Error("the panel background must lay --dsw-specific-menu over --dsw-alias-bg-base");
}
for (const selector of [".dsh-es-menu", ".dsh-es-modelMenu", ".dsh-es-menuItemTip"]) {
    const rule = cssRules.find((candidate) => candidate.selector.endsWith(selector));
    if (!rule || !/background:\s*var\(--dsh-es-panel-bg\);/.test(rule.body)) throw new Error(`${selector} must use the opaque panel background`);
}
for (const rule of cssRules) {
    if (/(^|;)\s*background:\s*var\(--dsw-specific-menu\)/.test(rule.body)) {
        throw new Error(`${rule.selector.split("\n").pop()} uses the translucent menu fill directly`);
    }
}
// The trigger and menu keep following the host's corner style.
for (const rule of cssRules) {
    if (/\.dsh-es-(trigger|menu|modelMenu)\s*$/.test(rule.selector) && /corner-shape/.test(rule.body)) {
        throw new Error(`${rule.selector} must follow the host's corner-shape`);
    }
}
const thumbBlock = styleTag.textContent.match(/\.dsh-es-slider::-webkit-slider-thumb\s*\{[^}]*\}/)?.[0] ?? "";
if (thumbBlock.includes("border: 1px solid")) throw new Error("thumb must not have a colored ring");
if (!styleTag.textContent.includes(".dsh-es-sliderRail")) throw new Error("slider must render a dedicated rail layer");
if (!styleTag.textContent.includes(".dsh-es-sliderGroove")) throw new Error("fill must be clipped by a rounded groove");
if (!styleTag.textContent.includes(".dsh-es-sliderFill")) throw new Error("slider must render a dedicated fill layer");
if (!styleTag.textContent.includes(".dsh-es-sliderTicks")) throw new Error("slider must render embedded notch markers");
if (!styleTag.textContent.includes("z-index: 3")) throw new Error("native input must sit above the visual rail");
if (!styleTag.textContent.includes("accent-color: transparent")) throw new Error("native slider accent must not paint leftover fill");

function find(node, predicate) {
    if (node === null || node === undefined) return undefined;
    if (Array.isArray(node)) {
        for (const child of node) {
            const found = find(child, predicate);
            if (found) return found;
        }
        return undefined;
    }
    if (typeof node !== "object") return undefined;
    if (predicate(node)) return node;
    for (const child of node.children ?? []) {
        const found = find(child, predicate);
        if (found) return found;
    }
    return undefined;
}
function findRange(node) {
    return find(node, (n) => n.props?.type === "range");
}
function findSliderFill(node) {
    return find(node, (n) => String(n.props?.className ?? "").split(/\s+/).includes("dsh-es-sliderFill"));
}
function text(node) {
    if (node === null || node === undefined) return "";
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(text).join("");
    if (typeof node !== "object") return "";
    return (node.children ?? []).map(text).join("");
}

// 1. Config must validate (client runner check)
const cfg = captured.Config["~standard"].validate(undefined);
if (cfg.issues || JSON.stringify(cfg.value) !== "{}") throw new Error("Config validation failed");

// 2. Apply registers the slot seat with shadow priority
captured.apply(ctx);
if (!registered) throw new Error("slot not registered");
if (registered.options.name !== "conversation.input.model") throw new Error("wrong slot name");
if (registered.options.priority >= 0) throw new Error(`priority ${registered.options.priority} must be negative to shadow the original (priority 0)`);

// 3. Injected face must expose the store (subscribe/getSnapshot) like the original
const face = registered.options.inject("session-1");
if (typeof face.directory.subscribe !== "function" || typeof face.directory.getSnapshot !== "function") {
    throw new Error("injected directory must be directory.store");
}
if (face.available !== true) throw new Error("available must be true for top-level sessions");

// 4. Closed seat: trigger only, no menu/slider yet
beginRender();
let tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
if (!tree || tree.props["data-dsh-plugin"] !== "effort-switcher") throw new Error("root element missing");
if (findRange(tree)) throw new Error("slider must not render while menu is closed");
const trigger = tree.children[0];
const triggerLabel = text(trigger);
if (!triggerLabel.includes("Reasoning Model") || !triggerLabel.includes("低")) {
    throw new Error(`trigger should show model + effort, got: ${triggerLabel}`);
}
// Model name and effort must be separate spans (effort uses the caption tone)
const labelSpan = trigger.children.find((c) => c?.props?.className === "dsh-es-triggerLabel");
const effortSpan = trigger.children.find((c) => c?.props?.className === "dsh-es-triggerEffort");
if (!labelSpan) throw new Error("trigger label span missing");
if (text(labelSpan).trim() !== "Reasoning Model") throw new Error(`label span must hold only the model name, got ${JSON.stringify(text(labelSpan))}`);
if (!effortSpan) throw new Error("trigger effort span missing");
if (text(effortSpan).trim() !== "低") throw new Error(`effort span must hold the effort, got ${JSON.stringify(text(effortSpan))}`);
// Chevron must be the DSH svg icon (separate from the compact models icon svg)
const compactIcon = trigger.children.find((c) => c?.type === "svg" && c?.props?.className === "dsh-es-triggerIcon");
if (!compactIcon) throw new Error("trigger compact models icon svg missing");
const chevron = trigger.children.find((c) => c?.type === "svg" && String(c?.props?.className || "").includes("dsh-es-chevron"));
if (!chevron) throw new Error("trigger chevron svg missing");

// 5. Open the menu (click the trigger) and re-render
tree.children[0].props.onClick();
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});

const menu = find(tree, (n) => n.props?.className === "dsh-es-menu");
if (!menu) throw new Error("menu not rendered after trigger click");

// 6. The popover must float above the trigger (absolute, above), not occupy the input layout
const rootStyle = tree.props.style || {};
if (rootStyle.position !== "relative") throw new Error(`root must be position:relative, got ${JSON.stringify(rootStyle)}`);
const menuStyle = menu.props.style || {};
if (menuStyle.position !== "absolute") throw new Error("menu must be position:absolute");
if (typeof menuStyle.bottom !== "string" || !menuStyle.bottom.includes("100%")) {
    throw new Error(`menu must float above trigger (bottom: calc(100% + 8px)), got ${JSON.stringify(menuStyle)}`);
}

// 7. Model picker is a secondary floating window: closed by default, slider always visible
const modelRow = find(menu, (n) => n.props?.className === "dsh-es-modelRow");
const divider = find(menu, (n) => n.props?.className === "dsh-es-menuDivider");
const sliderWrap = find(menu, (n) => n.props?.className === "dsh-es-sliderWrap");
if (!modelRow) throw new Error("model row (secondary menu trigger) missing");
if (!divider || !sliderWrap) throw new Error("divider and slider wrap must be in menu");
const modelList = find(menu, (n) => n.props?.className === "dsh-es-modelList");
if (modelList) throw new Error("model list must not be inline in the main panel");

const menuText = text(menu);
if (!menuText.includes("模型")) throw new Error("model row label missing");
// The model row's trailing glyph must be the DSH chevron-right SVG, not text.
const modelRowChevron = find(modelRow, (n) => n.props?.className === "dsh-es-chevron");
if (!modelRowChevron || modelRowChevron.type !== "svg") {
    throw new Error("model row must use the DSH svg chevron, not a text glyph");
}
if (menuText.includes("▾") || menuText.includes("▴")) throw new Error("text chevron glyphs must not be rendered");

// 8. Open the secondary menu (click the model row) and re-render
modelRow.props.onClick();
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const menu2 = find(tree, (n) => n.props?.className === "dsh-es-menu");
const sliderWrap2 = find(menu2, (n) => n.props?.className === "dsh-es-sliderWrap");
const divider2 = find(menu2, (n) => n.props?.className === "dsh-es-menuDivider");
if (!sliderWrap2 || !divider2) throw new Error("slider must stay visible while the model list is open");

// The secondary window is a separate floating popover above the main panel.
const modelMenu = find(tree, (n) => n.props?.className === "dsh-es-modelMenu");
if (!modelMenu) throw new Error("secondary model window not rendered");
const modelMenuStyle = modelMenu.props.style || {};
if (modelMenuStyle.position !== "absolute") throw new Error("secondary window must be position:absolute");
if (typeof modelMenuStyle.bottom !== "string" || !modelMenuStyle.bottom.includes("100%")) {
    throw new Error(`secondary window must float above the panel, got ${JSON.stringify(modelMenuStyle)}`);
}
const listText = text(modelMenu);
if (!listText.includes("MiMo")) throw new Error("model list must contain the Xiaomi model group");
const deepseekItem = find(modelMenu, (n) => n.props?.type === "button" && text(n).includes("DeepSeek-V4-Flash"));
if (!deepseekItem) throw new Error("DeepSeek official model missing from list");
if (deepseekItem.props.disabled === true || deepseekItem.props["aria-disabled"] === true) {
    throw new Error("text-only models must stay clickable until the host rejects them");
}
if (find(deepseekItem, (n) => n.props?.className === "dsh-es-menuItemNotice")) {
    throw new Error("image notice must stay hidden until the current session has images");
}

function renderWithDraftImages() {
    beginRender();
    return registered.component({
        locked: false,
        available: face.available,
        directory: face.directory,
        load: face.load,
        select: face.select,
        useInput: (select) => select({
            draft: "",
            imageIds: ["draft-img-1"],
            draftRev: 0,
            phase: "plain",
            occurrences: [],
            queue: []
        })
    });
}

// Ensure menu is open for image test: render, check, open if needed
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
let menuForImageTest = find(tree, (n) => n.props?.className === "dsh-es-menu");
if (!menuForImageTest) {
    // Menu is closed, open it via trigger
    tree.children[0].props.onClick();
    beginRender();
    tree = registered.component({
        locked: false,
        available: face.available,
        directory: face.directory,
        load: face.load,
        select: face.select
    });
    menuForImageTest = find(tree, (n) => n.props?.className === "dsh-es-menu");
    if (!menuForImageTest) throw new Error("menu must open for image test");
}
// Ensure secondary model menu is open
let modelMenuForImageTest = find(tree, (n) => n.props?.className === "dsh-es-modelMenu");
if (!modelMenuForImageTest) {
    const modelRowForImageTest = find(menuForImageTest, (n) => n.props?.className === "dsh-es-modelRow");
    if (!modelRowForImageTest) throw new Error("model row must be present for image test");
    modelRowForImageTest.props.onClick();
}
// Now render with draft images (menus stay open via mock state)
tree = renderWithDraftImages();
const imagedMenu = find(tree, (n) => n.props?.className === "dsh-es-modelMenu");
const imagedVision = find(imagedMenu, (n) => n.props?.type === "button" && text(n).includes("DeepSeek-V4-Flash-Vision-Exp"));
if (!imagedVision) throw new Error("DeepSeek Flash Vision Exp model missing after draft image render");
if (find(imagedVision, (n) => n.props?.className === "dsh-es-menuItemNotice")) {
    throw new Error("DeepSeek Flash Vision Exp must not show an image incompatibility notice");
}
// DSH 0.2's V4.1-Flash takes images; flagging it would be wrong.
const imagedFlash41 = find(imagedMenu, (n) => n.props?.type === "button" && text(n).includes("DeepSeek-V4.1-Flash"));
if (!imagedFlash41) throw new Error("DeepSeek-V4.1-Flash missing after draft image render");
if (find(imagedFlash41, (n) => n.props?.className === "dsh-es-menuItemNotice")) {
    throw new Error("DeepSeek-V4.1-Flash (deepseek-flash) accepts images and must not be flagged");
}
const imagedPro = find(imagedMenu, (n) => n.props?.type === "button" && text(n).includes("DeepSeek-V4-Pro"));
if (!imagedPro || !find(imagedPro, (n) => n.props?.className === "dsh-es-menuItemNotice")) {
    throw new Error("DeepSeek-V4-Pro is text only and must be flagged when the draft has images");
}
const imagedDeepseek = find(imagedMenu, (n) => n.props?.type === "button" && text(n).includes("DeepSeek-V4-Flash"));
if (!imagedDeepseek) throw new Error("DeepSeek official model missing after draft image render");
const deepseekNotice = find(imagedDeepseek, (n) => n.props?.className === "dsh-es-menuItemNotice");
if (!deepseekNotice || typeof deepseekNotice.props.onMouseEnter !== "function") {
    throw new Error("text-only model must show a hoverable notice icon once draft has images");
}
deepseekNotice.props.onMouseEnter({
    currentTarget: { getBoundingClientRect: () => ({ right: 120, bottom: 80 }) }
});
tree = renderWithDraftImages();
const hoverTip = find(tree, (n) => n.props?.className === "dsh-es-menuItemTip");
if (!hoverTip || !text(hoverTip).startsWith("此模型不支持图片输入") || !text(hoverTip).includes("会话里已有的图片也不会传给它")) {
    throw new Error(`hover tip must explain what a text-only model does with images, got ${hoverTip && text(hoverTip)}`);
}

// 10. Slider: the native input sits above the reference-style rail, fill,
// and embedded tick markers. Dragging updates the draft locally.
const sliderRail = find(sliderWrap2, (n) => n.props?.className === "dsh-es-sliderRail");
const sliderTicks = find(sliderWrap2, (n) => n.props?.className === "dsh-es-sliderTicks");
const slider = findRange(sliderWrap2);
const sliderFill = findSliderFill(sliderWrap2);
if (!sliderRail || !sliderTicks || !slider || !sliderFill) throw new Error("reference-style slider layers missing");
if (Number(slider.props.value) !== 0) throw new Error("slider value should map low -> index 0");
if (sliderFill.props.style.width !== "0px") throw new Error("first notch fill must sit fully under the thumb");
const sliderKnob = find(sliderWrap2, (n) => n.props?.className === "dsh-es-sliderKnob");
if (!sliderKnob) throw new Error("custom slider knob missing");
if (sliderKnob.props.style.left !== "15px") throw new Error("first notch knob must stay inside the rail");
// Drag to the penultimate notch: it must remain fully blue, with no purple.
slider.props.onInput({ currentTarget: { value: "1" } });
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const slider2 = findRange(tree);
const fill2 = findSliderFill(tree);
if (Number(slider2.props.value) !== 1) throw new Error("draft must move the thumb to the penultimate notch");
if (fill2.props.style.width !== "calc(50% + 0px)") throw new Error("mid fill must end at the thumb center");
const knob2 = find(tree, (n) => n.props?.className === "dsh-es-sliderKnob");
if (!knob2 || knob2.props.style.left !== fill2.props.style.width) {
    throw new Error("mid fill must stay glued to the knob");
}
slider2.props.onInput({ currentTarget: { value: "2" } });
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const slider3 = findRange(tree);
const fill3 = findSliderFill(tree);
if (Number(slider3.props.value) !== 2) throw new Error("draft must move the thumb without committing");
if (fill3.props.style.width !== "calc(100% + -15px)") throw new Error("terminal fill must span the full rail");
const knob3 = find(tree, (n) => n.props?.className === "dsh-es-sliderKnob");
if (!knob3 || knob3.props.style.left !== "calc(100% - 15px)") {
    throw new Error("last notch knob must stay inside the rail");
}
if (!String(fill3.props.className).includes("dsh-es-sliderFillMax")) {
    throw new Error("last notch must reveal the bloom layer");
}
if (String(fill2.props.className).includes("dsh-es-sliderFillMax")) {
    throw new Error("penultimate notch must keep the bloom hidden");
}
if (!find(fill3, (n) => n.props?.className === "dsh-es-sliderBloom")) {
    throw new Error("bloom layer must stay mounted so color can fade");
}
if (directoryCalls.select.length !== 0) throw new Error("drag must not commit before release");
// Release commits
slider3.props.onMouseUp({ currentTarget: { value: "2" } });
const selected = directoryCalls.select[0];
if (!selected || selected.reasoningEffort !== "high") {
    throw new Error(`expected high, got ${JSON.stringify(selected)}`);
}

// 11. Model list must be scrollable (flex child with overflow-y:auto)
const modelMenu2 = find(tree, (n) => n.props?.className === "dsh-es-modelMenu");
const scrollList = find(modelMenu2, (n) => n.props?.className === "dsh-es-modelList");
if (!scrollList) throw new Error("model list node missing in secondary window");

// 12. Switching models must reset the local draft so the thumb follows the
//     real server-side effort (new model's default), not the stale drag.
slider3.props.onInput({ currentTarget: { value: "2" } });
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const draftSlider = findRange(tree);
if (Number(draftSlider.props.value) !== 2) throw new Error("draft should be at high before switching");
const modelMenu3 = find(tree, (n) => n.props?.className === "dsh-es-modelMenu");
const otherItem = find(modelMenu3, (n) => n.props?.type === "button" && text(n).includes("Other Model"));
if (!otherItem) throw new Error("second model item missing from list");
const selectBefore = directoryCalls.select.length;
otherItem.props.onClick();
if (directoryCalls.select.length !== selectBefore + 1) throw new Error("model switch must call select");
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const afterSwitch = findRange(tree);
const switchSelection = directoryCalls.select[directoryCalls.select.length - 1];
if (switchSelection.model !== "other-model" || switchSelection.reasoningEffort !== "low") {
    throw new Error(`switch must select other-model with its default low, got ${JSON.stringify(switchSelection)}`);
}
if (Number(afterSwitch.props.value) !== 0) {
    throw new Error(`after switching, thumb must show the new default (index 0), got ${afterSwitch.props.value}`);
}

// 13. When the host rejects a model switch, the secondary picker must stay
//     open and surface the returned error instead of silently closing.
const failingSelection = { provider: "xiaomi", model: "mimo-v2.5-pro" };
const modelRowForFail = find(tree, (n) => n.props?.className === "dsh-es-modelRow");
if (!modelRowForFail) throw new Error("model row missing before failed-switch test");
modelRowForFail.props.onClick();
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const originalSelect = face.select;
face.select = (selection) => {
    directoryCalls.select.push(selection);
    snapshot.error = `session.selectModel failed: model-unavailable: Model "${selection.model}" does not accept image input, but this session already contains images; select an image-capable model.`;
    return {
        then(resolve) {
            resolve(false);
            return this;
        }
    };
};
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const mimoItem = find(tree, (n) => n.props?.type === "button" && text(n).includes("MiMo-V2.5-Pro"));
if (!mimoItem) throw new Error("MiMo-V2.5-Pro item must be present in the model list");
mimoItem.props.onClick();
beginRender();
tree = registered.component({
    locked: false,
    available: face.available,
    directory: face.directory,
    load: face.load,
    select: face.select
});
const menuStillOpen = find(tree, (n) => n.props?.className === "dsh-es-menu");
const secondaryStillOpen = find(tree, (n) => n.props?.className === "dsh-es-modelMenu");
if (!menuStillOpen || !secondaryStillOpen) {
    throw new Error("failed model switch must keep the picker menus open");
}
// No refusal is final: DSH lets a session switch to a text-only model whatever
// its history holds, so the refused model keeps a notice but stays clickable.
const blockedItem = find(secondaryStillOpen, (n) => n.props?.type === "button" && text(n).includes("MiMo-V2.5-Pro"));
if (!blockedItem || blockedItem.props["aria-disabled"] !== undefined) {
    throw new Error("a refused model must stay clickable");
}
const blockedNotice = find(blockedItem, (n) => n.props?.className === "dsh-es-menuItemNotice");
if (!blockedNotice) throw new Error("refused model must keep the notice icon");
if (!text(blockedItem).includes("此模型不支持图片输入")) throw new Error("an image refusal must be explained as a text-only model");
const mimoSelection = directoryCalls.select[directoryCalls.select.length - 1];
if (mimoSelection.provider !== failingSelection.provider || mimoSelection.model !== failingSelection.model || mimoSelection.reasoningEffort !== void 0) {
    throw new Error(`MiMo selection must omit reasoningEffort, got ${JSON.stringify(mimoSelection)}`);
}
face.select = originalSelect;
snapshot.error = null;

// 7. Load must be delegated when available
face.load();
if (directoryCalls.load !== 1) throw new Error("load not delegated");

// ---------------------------------------------------------------------------
// Slider commit behaviour. These checks drive the component through
// flushEffects(), so effect-based logic (draft reset, queued release) is
// exercised too. Every scenario starts from a freshly mounted, open menu.
// ---------------------------------------------------------------------------
const realSelect = directory.select;
const tick = () => new Promise((resolve) => setImmediate(resolve));
function assert(condition, message) {
    if (!condition) throw new Error(message);
}
function renderSeat(props = {}) {
    beginRender();
    return registered.component({
        locked: false,
        available: face.available,
        directory: face.directory,
        load: face.load,
        select: face.select,
        ...props
    });
}
// Render and commit a few times so state set by effects shows up in the tree.
function settle() {
    for (let pass = 0; pass < 3; pass++) {
        renderSeat();
        flushEffects();
    }
    return renderSeat();
}
function mountOpenSeat() {
    resetComponentState();
    snapshot.current = { provider: "demo", model: "reasoning-model", reasoningEffort: "low" };
    snapshot.status = "ready";
    snapshot.error = null;
    directory.select = realSelect;
    directoryCalls.select.length = 0;
    const closed = renderSeat();
    flushEffects();
    closed.children[0].props.onClick();
    return settle();
}
function sliderValue(tree) {
    return Number(findRange(tree).props.value);
}
function sliderError(tree) {
    const node = find(tree, (n) => n.props?.className === "dsh-es-sliderError");
    return node === undefined ? null : text(node);
}
function drag(tree, value) {
    findRange(tree).props.onInput({ currentTarget: { value: String(value) } });
    return settle();
}
function release(tree, value) {
    findRange(tree).props.onMouseUp({ currentTarget: { value: String(value) } });
    return settle();
}

async function main() {
    // A. A refused write must roll the thumb back and say why.
    const failures = [
        {
            label: "resolves { ok: false }",
            hostError: `session.selectModel failed: Model "x" does not support reasoning effort "high".`,
            fail: () => Promise.resolve({ ok: false, error: { message: "refused" } }),
            message: "此模型不支持当前推理强度"
        },
        {
            label: "rejects",
            hostError: null,
            fail: () => Promise.reject(new Error("boom")),
            message: "推理强度切换失败"
        },
        {
            label: "reports a plain host error",
            hostError: "session is held by another writer",
            fail: () => Promise.resolve({ ok: false }),
            message: "session is held by another writer"
        }
    ];
    for (const failure of failures) {
        let tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return failure.fail();
        };
        snapshot.error = failure.hostError;
        tree = drag(tree, 2);
        tree = release(tree, 2);
        assert(directoryCalls.select.length === 1 && directoryCalls.select[0].reasoningEffort === "high",
            `[${failure.label}] release must submit high once`);
        assert(sliderValue(tree) === 2, `[${failure.label}] thumb stays pinned while the write is in flight`);
        await tick();
        tree = settle();
        assert(sliderValue(tree) === 0, `[${failure.label}] refused write must roll the thumb back to the real effort`);
        assert(sliderError(tree) === failure.message,
            `[${failure.label}] expected error ${JSON.stringify(failure.message)}, got ${JSON.stringify(sliderError(tree))}`);
        // The next successful write clears the notice.
        directory.select = realSelect;
        snapshot.error = null;
        tree = drag(tree, 1);
        tree = release(tree, 1);
        assert(sliderError(tree) === null, `[${failure.label}] a new attempt must clear the error`);
        assert(sliderValue(tree) === 1, `[${failure.label}] successful write must land on the new notch`);
    }

    // B. Every key that moves a native range input must commit on keyup.
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]) {
        const tree = mountOpenSeat();
        findRange(tree).props.onKeyUp({ key, currentTarget: { value: "2" } });
        assert(directoryCalls.select.length === 1 && directoryCalls.select[0].reasoningEffort === "high",
            `${key} must commit the slider value on keyup`);
    }
    for (const key of ["Tab", "Escape", "Enter", "Shift", "a"]) {
        const tree = mountOpenSeat();
        findRange(tree).props.onKeyUp({ key, currentTarget: { value: "2" } });
        assert(directoryCalls.select.length === 0, `${key} must not commit`);
    }

    // C. A release while the store is busy is held back, then sent when it settles.
    {
        let tree = mountOpenSeat();
        snapshot.status = "selecting";
        tree = settle();
        tree = drag(tree, 2);
        tree = release(tree, 2);
        assert(directoryCalls.select.length === 0, "release while busy must not write yet");
        assert(sliderValue(tree) === 2, "thumb must stay where it was released while the write waits");
        snapshot.status = "ready";
        tree = settle();
        assert(directoryCalls.select.length === 1 && directoryCalls.select[0].reasoningEffort === "high",
            `queued release must be sent once the store is idle, got ${JSON.stringify(directoryCalls.select)}`);
        assert(sliderValue(tree) === 2, "thumb must end on the released notch");
    }
    {
        // A queued release belongs to the model it was made on. Notch 1 exists on
        // both models, so only the model check (not an out-of-range index) can stop it.
        let tree = mountOpenSeat();
        snapshot.status = "selecting";
        tree = settle();
        tree = drag(tree, 1);
        tree = release(tree, 1);
        assert(directoryCalls.select.length === 0, "release while busy must not write yet");
        snapshot.current = { provider: "demo", model: "other-model", reasoningEffort: "low" };
        snapshot.status = "ready";
        tree = settle();
        assert(directoryCalls.select.length === 0, "queued release must be dropped when the model changed");
        assert(sliderValue(tree) === 0, "thumb must follow the new model after the queued release is dropped");
    }

    // D. The hook count must not depend on `available` (no hooks after an early return).
    {
        resetComponentState();
        renderSeat({ available: true });
        const hooksWhenAvailable = hookCount;
        resetComponentState();
        const hidden = renderSeat({ available: false });
        assert(hidden === null, "unavailable seat must render nothing");
        assert(hookCount === hooksWhenAvailable,
            `hook count changed with availability: ${hooksWhenAvailable} vs ${hookCount}`);
    }

    // E. No console output, including the "no available models" state.
    {
        const savedGroups = snapshot.groups;
        resetComponentState();
        snapshot.groups = [];
        snapshot.current = null;
        snapshot.status = "ready";
        renderSeat();
        flushEffects();
        await tick();
        settle();
        snapshot.groups = savedGroups;
        assert(consoleCalls.length === 0, `plugin must not log: ${JSON.stringify(consoleCalls)}`);
    }

    // F. Declared services: DSH 0.1.2's directoryFor() reads ctx.remote.session on the
    //    caller's context, so the plugin must declare what the host provides. A declared
    //    service the host lacks (DSH 0.1.0 has no remote.session) would park the plugin,
    //    and cordis has no optional dependencies. The base services are declared first;
    //    the directory services are checked once those are up and declared in a nested
    //    scope, so one registered after the plugin loaded is not missed.
    {
        const base = ["slots", "modelDirectories", "sessions"];
        const declared = (provided) => {
            const seen = [];
            const saved = registered;
            registered = null;
            captured.apply({
                inject(services, callback) {
                    seen.push([...services]);
                    return callback({
                        ...makeScope(provided),
                        inject(innerServices, innerCallback) {
                            seen.push([...innerServices]);
                            return innerCallback(makeScope(provided));
                        }
                    });
                }
            });
            const mounted = registered !== null;
            registered = saved;
            return { seen, mounted };
        };
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        assert(same(captured.inject, base), `module-level inject must stay the base list, got ${JSON.stringify(captured.inject)}`);
        let result = declared(["remote", "remote.session", "remote.models", "remote.subagents"]);
        assert(same(result.seen, [base, ["remote", "remote.session", "remote.models", "remote.subagents"]]) && result.mounted,
            `must declare all available directory services including remote.models/remote.subagents, got ${JSON.stringify(result.seen)}`);
        result = declared(["remote", "remote.session"]);
        assert(same(result.seen, [base, ["remote", "remote.session"]]) && result.mounted,
            `must declare remote and remote.session in a nested scope when the host provides them, got ${JSON.stringify(result.seen)}`);
        result = declared(["remote"]);
        assert(same(result.seen, [base, ["remote"]]) && result.mounted, "must declare only the services the host provides");
        result = declared([]);
        assert(same(result.seen, [base]) && result.mounted, "must not declare services the host lacks");
        // The probe runs on the scope handed over once the base services are ready,
        // not on the root context at plugin load.
        let probedAtLoad = false;
        const saved = registered;
        captured.apply({
            get: () => {
                probedAtLoad = true;
                return undefined;
            },
            inject(_services, callback) {
                return callback(makeScope(["remote", "remote.session"]));
            }
        });
        registered = saved;
        assert(!probedAtLoad, "directory services must be probed after the base services are up, not at load");
    }

    // G. An accepted write keeps the thumb pinned until the store reports a new
    //    effort: DSH updates `current` from the session projection, which can land
    //    after select() resolves. If the effort never changes, the pin lets go
    //    after a timeout; if the host normalises it, the thumb follows at once.
    {
        let tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve(true);
        };
        tree = drag(tree, 2);
        tree = release(tree, 2);
        await tick();
        tree = settle();
        assert(sliderValue(tree) === 2, "an accepted write must keep the thumb pinned until the projection lands");
        snapshot.current = { ...snapshot.current, reasoningEffort: "high" };
        tree = settle();
        assert(sliderValue(tree) === 2 && sliderError(tree) === null, "thumb must rest on the notch the projection confirms");
    }
    {
        let tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve(true);
        };
        tree = drag(tree, 2);
        tree = release(tree, 2);
        await tick();
        tree = settle();
        assert(sliderValue(tree) === 2, "pin holds while the store has not changed");
        runTimers();
        tree = settle();
        assert(sliderValue(tree) === 0, `accepted but unapplied write must fall back to the real effort, got ${sliderValue(tree)}`);
        assert(sliderError(tree) === null, "an accepted write must not show an error");
    }
    {
        let tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve(true);
        };
        tree = drag(tree, 2);
        tree = release(tree, 2);
        await tick();
        tree = settle();
        snapshot.current = { ...snapshot.current, reasoningEffort: "medium" };
        tree = settle();
        assert(sliderValue(tree) === 1, `a normalised effort must move the thumb at once, got ${sliderValue(tree)}`);
        timers.clear();
    }
    {
        // A thumb moved again while the first write was in flight keeps its new spot.
        let tree = mountOpenSeat();
        let resolveFirst;
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return new Promise((resolve) => { resolveFirst = resolve; });
        };
        tree = drag(tree, 2);
        tree = release(tree, 2);
        tree = drag(tree, 1);
        resolveFirst(false);
        await tick();
        tree = settle();
        assert(sliderValue(tree) === 1, `a settling write must not yank a thumb the user moved, got ${sliderValue(tree)}`);
    }

    // H. A tap fires touchend and then the emulated mouseup on the same render;
    //    the notch must be written once.
    {
        const tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return new Promise(() => {});
        };
        const range = findRange(tree);
        range.props.onTouchEnd({ currentTarget: { value: "2" } });
        range.props.onMouseUp({ currentTarget: { value: "2" } });
        assert(directoryCalls.select.length === 1, `duplicate release events must write once, got ${directoryCalls.select.length}`);
    }

    // I. A model with a single effort level has nothing to choose: no slider.
    {
        const savedGroups = snapshot.groups;
        snapshot.groups = [{
            id: "demo",
            name: "Demo",
            models: [{ id: "reasoning-model", name: "Single", reasoning: { defaultEffort: "high", efforts: [{ id: "high", name: "高" }] } }]
        }];
        const tree = mountOpenSeat();
        assert(find(tree, (n) => n.props?.className === "dsh-es-menu"), "menu must open for the single-level model");
        assert(findRange(tree) === undefined, "single-level model must not render a slider");
        snapshot.groups = savedGroups;
    }

    // J. A refusal that may pass later keeps the notice but lets the user retry;
    //    a successful retry clears it. A session that already holds images is final.
    {
        let tree = mountOpenSeat();
        const openModels = (t) => {
            find(t, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
            return settle();
        };
        const otherItem = (t) => find(t, (n) => n.props?.type === "button" && text(n).startsWith("Other Model"));
        tree = openModels(tree);
        snapshot.error = "session is held by another writer";
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve({ ok: false });
        };
        otherItem(tree).props.onClick();
        await tick();
        tree = settle();
        let item = otherItem(tree);
        assert(item, "other model must stay listed after a refusal");
        assert(item.props["aria-disabled"] === undefined, "a transient refusal must not disable the model");
        assert(find(item, (n) => n.props?.className === "dsh-es-menuItemNotice"), "a transient refusal must show the notice");
        directory.select = realSelect;
        snapshot.error = null;
        item.props.onClick();
        assert(directoryCalls.select.length === 2, "clicking a transiently refused model must retry");
        await tick();
        tree = settle();
        snapshot.current = { provider: "demo", model: "reasoning-model", reasoningEffort: "low" };
        tree = settle();
        if (!find(tree, (n) => n.props?.className === "dsh-es-modelMenu")) tree = openModels(tree);
        item = otherItem(tree);
        assert(item && !find(item, (n) => n.props?.className === "dsh-es-menuItemNotice"),
            "a successful retry must clear the notice");

        // An image refusal is not final either: the model stays clickable.
        snapshot.error = `Model "other-model" does not accept image input, but this session already contains images; select an image-capable model.`;
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve(false);
        };
        item.props.onClick();
        await tick();
        tree = settle();
        item = otherItem(tree);
        assert(item.props["aria-disabled"] === undefined, "an image refusal must not disable the model");
        assert(find(item, (n) => n.props?.className === "dsh-es-menuItemNotice"), "an image refusal must show the notice");
        const calls = directoryCalls.select.length;
        item.props.onClick();
        assert(directoryCalls.select.length === calls + 1, "an image-refused model must accept another attempt");
        await tick();
        directory.select = realSelect;
        snapshot.error = null;
    }

    // K. The seat subscribes to the draft image flag only, not the whole input
    //    snapshot, so typing does not re-render it.
    {
        resetComponentState();
        const selected = [];
        renderSeat({
            useInput: (selector) => {
                const value = selector({ draft: "typing…", imageIds: [], draftRev: 7, phase: "plain", occurrences: [], queue: [] });
                selected.push(value);
                return value;
            }
        });
        assert(selected.length === 1 && selected[0] === false,
            `useInput selector must yield a boolean image flag, got ${JSON.stringify(selected)}`);
    }

    // K2. A host write that resolves plain false is a refusal, not a success.
    {
        let tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve(false);
        };
        snapshot.error = "session is held by another writer";
        tree = drag(tree, 2);
        tree = release(tree, 2);
        await tick();
        tree = settle();
        assert(sliderError(tree) === "session is held by another writer", "a write resolving false must surface the refusal");
        directory.select = realSelect;
        snapshot.error = null;
    }

    // L. Reloading the module (HMR) refreshes an existing, stale style tag.
    {
        const stale = { dataset: { plugin: "dsh-effort-switcher", pluginCss: "dsh-effort-switcher/seat.css" }, textContent: ".old{}" };
        let appended = 0;
        vm.runInContext(source, vm.createContext({
            window: { __ModuleLoader__: { load({ factory }) { factory(() => react); } } },
            document: {
                querySelector: () => stale,
                createElement: () => ({ dataset: {}, textContent: "" }),
                head: { appendChild() { appended++; } }
            },
            console: consoleSpy
        }));
        assert(appended === 0, "an existing style tag must not be duplicated");
        assert(stale.textContent === styleTag.textContent, "an existing style tag must receive the current CSS");
    }

    // M. A model without a default effort offers the provider default first, like
    //    the host's seat; choosing it submits no reasoningEffort. An effort the
    //    levels do not list is shown by its own id, not as a guessed level.
    {
        const savedGroups = snapshot.groups;
        snapshot.groups = [{
            id: "demo",
            name: "Demo",
            models: [{
                id: "reasoning-model",
                name: "No Default",
                reasoning: { efforts: [{ id: "low", name: "低" }, { id: "high", name: "高" }] }
            }]
        }];
        let tree = mountOpenSeat();
        assert(sliderValue(tree) === 1, `current low must sit on notch 1 after the default notch, got ${sliderValue(tree)}`);
        assert(findRange(tree).props.max === 2, "default + two efforts must give three notches");
        tree = drag(tree, 0);
        tree = release(tree, 0);
        const sent = directoryCalls.select[directoryCalls.select.length - 1];
        assert(sent && !("reasoningEffort" in sent) && sent.model === "reasoning-model",
            `the default notch must submit without reasoningEffort, got ${JSON.stringify(sent)}`);
        assert(text(tree.children[0]).includes("默认"), "trigger must name the provider default");

        snapshot.current = { provider: "demo", model: "reasoning-model", reasoningEffort: "turbo" };
        tree = settle();
        assert(text(tree.children[0]).includes("turbo"), "an unlisted effort must be shown by its id");
        const head = find(tree, (n) => n.props?.className === "dsh-es-sliderHead");
        assert(text(head).includes("turbo"), "the slider head must name the unlisted effort, not a guessed level");
        snapshot.groups = savedGroups;
    }

    // N. The host's "session in use" refusal gets the host's own explanation.
    {
        let tree = mountOpenSeat();
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve({ ok: false });
        };
        snapshot.error = "session/writer-held: session is held by another writer";
        tree = drag(tree, 2);
        tree = release(tree, 2);
        await tick();
        tree = settle();
        assert(String(sliderError(tree)).startsWith("当前会话已被占用"), `writer-held must be explained, got ${sliderError(tree)}`);
        directory.select = realSelect;
        snapshot.error = null;
    }

    // O. Keyboard and focus: Escape closes the model list, then the panel; focus
    //    leaving for another part of the page closes the panel, a click on a
    //    non-focusable spot inside it does not.
    {
        let tree = mountOpenSeat();
        find(tree, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
        tree = settle();
        const escape = () => {
            let prevented = false;
            tree.props.onKeyDown({ key: "Escape", nativeEvent: {}, preventDefault() { prevented = true; } });
            tree = settle();
            return prevented;
        };
        assert(escape(), "Escape must be consumed while the panel is open");
        assert(!find(tree, (n) => n.props?.className === "dsh-es-modelMenu"), "first Escape must close the model list");
        assert(find(tree, (n) => n.props?.className === "dsh-es-menu"), "first Escape must keep the panel open");
        escape();
        assert(!find(tree, (n) => n.props?.className === "dsh-es-menu"), "second Escape must close the panel");

        tree = mountOpenSeat();
        tree.props.onBlur({ relatedTarget: null });
        tree = settle();
        assert(find(tree, (n) => n.props?.className === "dsh-es-menu"), "blur to nowhere must keep the panel open");
        tree.props.onBlur({ relatedTarget: { outside: true } });
        tree = settle();
        assert(!find(tree, (n) => n.props?.className === "dsh-es-menu"), "focus leaving the seat must close the panel");
    }

    // P. Accessibility: the model list is a menu of radio items, the panel is a
    //    labelled dialog, and a model's notice is described rather than being a
    //    focus stop nested inside the button.
    {
        let tree = mountOpenSeat();
        const trigger = tree.children[0];
        assert(trigger.props["aria-haspopup"] === "dialog" && trigger.props["aria-controls"], "trigger must point at its dialog");
        const panel = find(tree, (n) => n.props?.className === "dsh-es-menu");
        assert(panel.props.role === "dialog" && panel.props["aria-label"], "panel must be a labelled dialog");
        assert(findRange(tree).props["aria-valuetext"] === "低", "slider must announce the level name");
        find(tree, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
        tree = settle();
        const items = [];
        (function walk(node) {
            if (!node || typeof node !== "object") return;
            if (Array.isArray(node)) return node.forEach(walk);
            if (node.props?.role === "menuitemradio") items.push(node);
            (node.children || []).forEach(walk);
        })(tree);
        assert(items.length >= 3, "model rows must be menuitemradio");
        assert(items.filter((item) => item.props["aria-checked"] === true).length === 1, "exactly the current model must be checked");

        tree = renderSeat({ useInput: (selector) => selector({ imageIds: ["img"] }) });
        const flash = find(tree, (n) => n.props?.role === "menuitemradio" && text(n).startsWith("DeepSeek-V4-Flash") && !text(n).includes("Vision"));
        const notice = find(flash, (n) => n.props?.className === "dsh-es-menuItemNotice");
        assert(notice && notice.props.tabIndex === undefined, "the notice must not be a focus stop inside the button");
        const reason = find(flash, (n) => n.props?.id === flash.props["aria-describedby"]);
        assert(reason && text(reason).startsWith("此模型不支持图片输入"), "the button must be described by the notice text");
        assert(typeof flash.props.onFocus === "function", "keyboard focus must be able to show the notice");
    }

    // Q. The host hands a fresh load() on every render; the catalog is loaded
    //    once per directory, not once per render.
    {
        resetComponentState();
        let loads = 0;
        const freshLoad = () => {
            loads++;
            return Promise.resolve();
        };
        for (let pass = 0; pass < 4; pass++) {
            renderSeat({ load: () => freshLoad() });
            flushEffects();
        }
        assert(loads === 1, `load must run once per directory, ran ${loads} times`);
    }

    // R. A model the host refused for image input is remembered as text-only, so
    //    later draft images flag it before another attempt.
    {
        let tree = mountOpenSeat();
        find(tree, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
        tree = settle();
        // DSH 0.2's prompt-refusal wording.
        snapshot.error = `session/attachment-invalid: Model "other-model" does not support image input.`;
        directory.select = (selection) => {
            directoryCalls.select.push(selection);
            return Promise.resolve({ ok: false });
        };
        find(tree, (n) => n.props?.role === "menuitemradio" && text(n).startsWith("Other Model")).props.onClick();
        await tick();
        directory.select = realSelect;
        snapshot.error = null;
        const withImages = { useInput: (selector) => selector({ imageIds: ["img"] }) };
        renderSeat(withImages);
        flushEffects();
        renderSeat(withImages);
        flushEffects();
        tree = renderSeat(withImages);
        const other = find(tree, (n) => n.props?.role === "menuitemradio" && text(n).startsWith("Other Model"));
        assert(find(other, (n) => n.props?.className === "dsh-es-menuItemNotice"), "a learned text-only model must be flagged when the draft has images");
        assert(other.props["aria-disabled"] === undefined, "a learned text-only model stays clickable");
    }

    // S. host.js and the client keep one config contract.
    {
        const host = await import(require("node:url").pathToFileURL(path.join(__dirname, "host.js")).href);
        assert(host.name === captured.name, "host and client must share the plugin name");
        for (const input of [undefined, null, {}, { a: 1 }, [], "x", 3]) {
            const a = JSON.stringify(host.Config["~standard"].validate(input));
            const b = JSON.stringify(captured.Config["~standard"].validate(input));
            assert(a === b, `host and client Config disagree on ${JSON.stringify(input)}: ${a} vs ${b}`);
        }
    }

    // T. Continuable subagents are selectable when remote.subagents.selectModelByUser
    //    exists; one-shot subagents and older hosts stay unavailable.
    {
        const injectFor = (address, hasSubagentRemote) => {
            let localReg = null;
            const localSlots = {
                inject: (_name, factory) => factory(),
                register: (options, component) => {
                    localReg = { options, component };
                    return () => undefined;
                }
            };
            const scope = {
                get(service) {
                    if (service === "slots") return localSlots;
                    if (service === "modelDirectories") return { directoryFor: () => directory };
                    if (service === "sessions") return { subagentAddress: () => address };
                    if (service === "remote.subagents" && hasSubagentRemote) return { selectModelByUser: () => Promise.resolve({ ok: true }) };
                    if (service === "conversation") return { resolveDraftAttachments: (ids) => ids.map((id) => ({ id, kind: "image" })) };
                    return undefined;
                },
                inject(_services, callback) {
                    return callback(scope);
                }
            };
            captured.apply({ inject: (_services, callback) => callback(scope) });
            return localReg.options.inject("sub-1");
        };
        assert(injectFor({ mode: "continuable" }, true).available === true, "continuable subagent must be selectable when remote.subagents exists");
        assert(injectFor({ mode: "continuable" }, false).available === false, "continuable subagent must stay unavailable on older hosts without remote.subagents");
        assert(injectFor({ mode: "one-shot" }, true).available === false, "one-shot subagent must never be selectable");
        const convFace = injectFor(undefined, true);
        assert(Array.isArray(convFace.resolveDraftAttachments(["a1"])) && convFace.resolveDraftAttachments(["a1"])[0].kind === "image",
            "mountSeat must expose conversation.resolveDraftAttachments");
    }

    // U. DSH 0.3.0 draft attachmentIds replace imageIds: images flag text-only
    //    official and account models (never deepseek-flash); plain files do not.
    {
        const savedGroups = snapshot.groups;
        snapshot.groups = [
            ...savedGroups,
            {
                id: "deepseek-account",
                name: "Account",
                models: [
                    { id: "deepseek-flash", name: "DeepSeek-V4.1-Flash" },
                    { id: "deepseek-v4-pro", name: "DeepSeek-V4-Pro" }
                ]
            }
        ];
        let tree = mountOpenSeat();
        find(tree, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
        tree = settle();

        const selectedFlags = [];
        const resolve = (ids) => ids.map((id) => ({ id, kind: id.startsWith("img") ? "image" : "file" }));
        const renderWithAttachments = (attachmentIds) => {
            renderSeat({
                resolveDraftAttachments: resolve,
                useInput: (selector) => {
                    const value = selector({ draft: "hello", attachmentIds, draftRev: 1, phase: "plain", occurrences: [], queue: [] });
                    selectedFlags.push(value);
                    return value;
                }
            });
            flushEffects();
            return renderSeat({
                resolveDraftAttachments: resolve,
                useInput: (selector) => selector({ draft: "hello", attachmentIds, draftRev: 1, phase: "plain", occurrences: [], queue: [] })
            });
        };

        // File-only attachment must not warn.
        tree = renderWithAttachments(["file-1"]);
        assert(selectedFlags.every((flag) => flag === false), "useInput selector must return false for file-only attachments");
        const accountGroupFile = find(tree, (n) => n.props?.role === "group" && n.props?.["aria-label"] === "DeepSeek 账号");
        assert(accountGroupFile && !find(accountGroupFile, (n) => n.props?.className === "dsh-es-menuItemNotice"),
            "file-only attachment must not flag text-only account models");

        // Image attachment flags deepseek-account v4-pro, leaves deepseek-flash unflagged.
        tree = renderWithAttachments(["file-1", "img-1"]);
        assert(selectedFlags[selectedFlags.length - 1] === true, "useInput selector must return true when an image attachment is present");
        const accountGroupImg = find(tree, (n) => n.props?.role === "group" && n.props?.["aria-label"] === "DeepSeek 账号");
        const acctPro = find(accountGroupImg, (n) => n.props?.role === "menuitemradio" && text(n).includes("DeepSeek-V4-Pro"));
        const acctFlash = find(accountGroupImg, (n) => n.props?.role === "menuitemradio" && text(n).includes("DeepSeek-V4.1-Flash"));
        assert(find(acctPro, (n) => n.props?.className === "dsh-es-menuItemNotice"), "image attachment must flag deepseek-account deepseek-v4-pro");
        assert(!find(acctFlash, (n) => n.props?.className === "dsh-es-menuItemNotice"), "image attachment must not flag deepseek-account deepseek-flash");
        snapshot.groups = savedGroups;
    }

    // V. Provider ordering, DeepSeek account display name, off-effort hiding,
    //    retainedEffort fallback, and provider-local failure warnings.
    {
        const savedGroups = snapshot.groups;
        const savedCurrent = snapshot.current;
        const savedRetained = snapshot.retainedEffort;
        const savedFailures = snapshot.failures;
        snapshot.groups = [
            {
                id: "xiaomi",
                name: "Xiaomi",
                models: [{
                    id: "mimo-x",
                    name: "MiMo-X",
                    reasoning: { defaultEffort: "medium", efforts: [{ id: "off", name: "关闭" }, { id: "medium", name: "中" }, { id: "high", name: "高" }] }
                }]
            },
            {
                id: "deepseek-official",
                name: "DeepSeek",
                models: [{
                    id: "deepseek-flash",
                    name: "DeepSeek-V4.1-Flash",
                    reasoning: { defaultEffort: "high", efforts: [{ id: "off", name: "关闭" }, { id: "low", name: "低" }, { id: "high", name: "高" }] }
                }]
            },
            {
                id: "deepseek-account",
                name: "Raw Account Name",
                models: [{
                    id: "deepseek-flash",
                    name: "DeepSeek-V4.1-Flash",
                    reasoning: { defaultEffort: "off", efforts: [{ id: "off", name: "关闭" }, { id: "high", name: "高" }] }
                }, {
                    id: "no-reasoning",
                    name: "No Reasoning"
                }]
            }
        ];
        snapshot.failures = [{ id: "openai", name: "OpenAI", message: "timeout" }];
        // 1. Saved `off` on deepseek-official stays visible on trigger, but omitted from slider.
        let tree = mountOpenSeat();
        snapshot.current = { provider: "deepseek-official", model: "deepseek-flash", reasoningEffort: "off" };
        tree = settle();
        assert(text(tree.children[0]).includes("关闭"), "saved off effort must keep its localized name on the trigger");
        assert(findRange(tree).props.max === 1, `deepseek-official must hide non-default off leaving 2 levels (max 1), got ${findRange(tree).props.max}`);
        find(tree, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
        tree = settle();
        const modelList = find(tree, (n) => n.props?.className === "dsh-es-modelList");
        const warning = find(modelList, (n) => n.props?.className === "dsh-es-menuWarning");
        assert(warning && text(warning).includes("OpenAI") && text(warning).includes("timeout"),
            "provider-local failure warning must render in the model picker");
        const groupNodes = modelList.children.flat().filter((n) => n && n.props?.role === "group");
        assert(groupNodes.map((g) => g.props["aria-label"]).join(",") === "DeepSeek 账号,DeepSeek,Xiaomi",
            `unexpected provider order/labels: ${groupNodes.map((g) => g.props["aria-label"]).join(",")}`);

        // 2. When `off` IS the model's default on deepseek-account, it stays selectable.
        tree = mountOpenSeat();
        snapshot.current = { provider: "deepseek-account", model: "deepseek-flash", reasoningEffort: "off" };
        tree = settle();
        assert(findRange(tree).props.max === 1, "default off must stay selectable on deepseek-account");
        assert(sliderValue(tree) === 0, "default off must sit at notch 0");

        // 3. Third-party provider keeps `off` selectable.
        tree = mountOpenSeat();
        snapshot.current = { provider: "xiaomi", model: "mimo-x", reasoningEffort: "medium" };
        tree = settle();
        assert(findRange(tree).props.max === 2, "third-party provider must keep off selectable");

        // 4. retainedEffort is displayed when reasoning metadata is absent.
        tree = mountOpenSeat();
        snapshot.current = { provider: "deepseek-account", model: "no-reasoning" };
        snapshot.retainedEffort = "高";
        tree = settle();
        assert(text(tree.children[0]).includes("高"), "retainedEffort must display on trigger when reasoning metadata is absent");

        snapshot.groups = savedGroups;
        snapshot.current = savedCurrent;
        snapshot.retainedEffort = savedRetained;
        snapshot.failures = savedFailures;
    }

    // W. Tooltip renders inside the Portal returned by useDocumentPortal.
    {
        const PortalMarker = function PortalMarker({ children }) {
            return react.createElement("div", { className: "fake-portal" }, children);
        };
        const useDocumentPortal = () => PortalMarker;
        resetComponentState();
        let tree = renderSeat({ useDocumentPortal });
        tree.children[0].props.onClick();
        tree = settle();
        tree = renderSeat({ useDocumentPortal });
        find(tree, (n) => n.props?.className === "dsh-es-modelRow").props.onClick();
        tree = renderSeat({ useDocumentPortal });
        const withImages = { useDocumentPortal, useInput: (selector) => selector({ imageIds: ["img"] }) };
        tree = renderSeat(withImages);
        const flash = find(tree, (n) => n.props?.role === "menuitemradio" && text(n).startsWith("DeepSeek-V4-Flash") && !text(n).includes("Vision"));
        const notice = find(flash, (n) => n.props?.className === "dsh-es-menuItemNotice");
        notice.props.onMouseEnter({ currentTarget: { getBoundingClientRect: () => ({ right: 120, bottom: 200 }) } });
        tree = renderSeat(withImages);
        const portal = find(tree, (n) => n.type === PortalMarker);
        const tip = find(portal, (n) => n.props?.className === "dsh-es-menuItemTip");
        assert(portal && tip, "hover notice tooltip must render inside useDocumentPortal's Portal");
    }

    console.log("all checks passed");
    console.log("- config validation ok, priority =", registered.options.priority);
    console.log("- trigger label:", triggerLabel);
    console.log("- popover floats above trigger (absolute, bottom: calc(100% + 8px))");
    console.log("- secondary model window floats above the panel; slider submits:", JSON.stringify(selected));
    console.log("- refused writes roll back, all range keys commit, busy releases are queued");
    console.log("- hook count is stable across availability; no console output");
    console.log("- accepted writes unpin, duplicate releases write once, single-level models hide the slider");
    console.log("- transient model refusals can be retried; typing does not re-render the seat; CSS refreshes on reload");
    console.log("- provider default notch, unlisted efforts, keyboard/ARIA, single load, learned text-only models, shared config");
    console.log("- DSH 0.3.0: continuable subagents, attachmentIds, provider ordering, off hiding, retainedEffort, failures, tooltip portal");
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
