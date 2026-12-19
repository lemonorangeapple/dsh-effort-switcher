// Smoke test with real React 19 and jsdom. verify-client.cjs drives the seat
// through a small React stand-in; this file checks what only real React shows:
// effect dependencies, event bubbling, focus, portals, and how often the seat renders.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { pretendToBeVisual: true });
for (const key of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "Node", "Event", "KeyboardEvent", "MouseEvent", "FocusEvent"]) {
    Object.defineProperty(globalThis, key, { value: key === "window" ? dom.window : dom.window[key], configurable: true, writable: true });
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = require("react");
const { createPortal } = require("react-dom");
const { createRoot } = require("react-dom/client");
const act = React.act ?? require("react-dom/test-utils").act;

let plugin = null;
window.__ModuleLoader__ = {
    load({ factory }) {
        plugin = factory((specifier) => {
            if (specifier === "react") return React;
            throw new Error(`unknown module ${specifier}`);
        });
    }
};
vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8"), { filename: "index.js" });
if (!plugin) throw new Error("client module did not register");

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

// --- A host directory that behaves like DSH's ModelDirectory: select() resolves
// a RemoteResult, and `current` moves only when the session projection lands.
function createHost() {
    let state = {
        status: "ready",
        error: null,
        pending: null,
        current: { provider: "demo", model: "reasoning-model", reasoningEffort: "low" },
        groups: [{
            id: "demo",
            name: "Demo",
            models: [{
                id: "reasoning-model",
                name: "Reasoning Model",
                reasoning: {
                    defaultEffort: "medium",
                    efforts: [{ id: "low", name: "低" }, { id: "medium", name: "中" }, { id: "high", name: "高" }]
                }
            }]
        }, {
            id: "deepseek-account",
            name: "Account",
            models: [{
                id: "deepseek-v4-pro",
                name: "DeepSeek-V4-Pro"
            }, {
                id: "deepseek-flash",
                name: "DeepSeek-V4.1-Flash"
            }]
        }]
    };
    const listeners = new Set();
    const store = {
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        getSnapshot: () => state
    };
    const set = (patch) => {
        state = { ...state, ...patch };
        for (const listener of listeners) listener();
    };
    const host = {
        store,
        set,
        loads: 0,
        selects: [],
        projection: null,
        load() {
            host.loads++;
            return Promise.resolve(state);
        },
        // Resolves ok at once; the projection frame is delivered by land().
        select(selection) {
            host.selects.push(selection);
            set({ status: "selecting", pending: selection });
            host.projection = selection;
            return Promise.resolve().then(() => {
                set({ status: "ready", pending: null });
                return { ok: true, value: undefined };
            });
        },
        land() {
            if (host.projection === null) return;
            set({ current: host.projection });
            host.projection = null;
        }
    };
    return host;
}

// An input store the seat reads through the host's useInput(selector) hook.
function createInput() {
    let snapshot = { draft: "", attachmentIds: [], draftRev: 0, phase: "plain", occurrences: [], queue: [] };
    const attachments = new Map();
    const listeners = new Set();
    const emit = () => {
        for (const listener of listeners) listener();
    };
    return {
        type(text) {
            snapshot = { ...snapshot, draft: text, draftRev: snapshot.draftRev + 1 };
            emit();
        },
        setAttachments(items) {
            attachments.clear();
            const ids = [];
            for (const item of items) {
                attachments.set(item.id, item);
                ids.push(item.id);
            }
            snapshot = { ...snapshot, attachmentIds: ids, draftRev: snapshot.draftRev + 1 };
            emit();
        },
        resolveDraftAttachments(ids) {
            return ids.map((id) => attachments.get(id)).filter(Boolean);
        },
        useInput(selector) {
            return React.useSyncExternalStore(
                (listener) => {
                    listeners.add(listener);
                    return () => listeners.delete(listener);
                },
                () => selector(snapshot)
            );
        }
    };
}

function mountPlugin(host) {
    let registered = null;
    const scope = {
        get(service) {
            if (service === "slots") {
                return {
                    inject: (_name, factory) => factory(),
                    register: (options, component) => {
                        registered = { options, component };
                        return () => {};
                    }
                };
            }
            if (service === "modelDirectories") return { directoryFor: () => host };
            if (service === "sessions") return { subagentAddress: () => undefined };
            return undefined;
        },
        inject: (_services, callback) => callback(scope)
    };
    plugin.apply({ inject: (_services, callback) => callback(scope) });
    return registered;
}

const setRange = (input, value) => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, String(value));
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
};

async function flush() {
    await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
    });
}

async function main() {
    const host = createHost();
    const input = createInput();
    const registered = mountPlugin(host);
    const face = registered.options.inject("session-1");
    const Seat = registered.component;

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    let seatRenders = 0;
    const onRender = (id) => {
        if (id === "seat") seatRenders++;
    };
    // The host passes a fresh load() each render; the seat must still load once.
    const BodyPortal = ({ children }) => createPortal(children, document.body);
    const useDocumentPortal = () => BodyPortal;
    const resolveDraftAttachments = (ids) => input.resolveDraftAttachments(ids);
    const render = () => React.createElement(
        React.Profiler,
        { id: "seat", onRender },
        React.createElement(Seat, {
            locked: false,
            available: face.available,
            directory: face.directory,
            load: () => face.load(),
            select: face.select,
            useInput: input.useInput,
            resolveDraftAttachments,
            useDocumentPortal
        })
    );
    await act(async () => root.render(render()));
    for (let pass = 0; pass < 3; pass++) await act(async () => root.render(render()));
    await flush();
    assert(host.loads === 1, `load must run once per directory under real React, ran ${host.loads}`);

    // Typing in the composer must not re-render the seat, even with a file attachment.
    await act(async () => input.setAttachments([{ id: "file-1", kind: "file" }]));
    const before = seatRenders;
    await act(async () => {
        for (const text of ["h", "he", "hel", "hell", "hello"]) input.type(text);
    });
    assert(seatRenders === before, `typing re-rendered the seat ${seatRenders - before} times`);

    // Open the panel; it is a labelled dialog the trigger controls.
    const trigger = container.querySelector(".dsh-es-trigger");
    await act(async () => trigger.click());
    const panel = container.querySelector(".dsh-es-menu");
    assert(panel && panel.getAttribute("role") === "dialog", "panel must open as a dialog");
    assert(trigger.getAttribute("aria-controls") === panel.id, "trigger must control the panel");

    // Drag to the last notch and release: one write, and the thumb holds while
    // the projection is still on its way (no snap back to the old effort).
    let range = container.querySelector(".dsh-es-slider");
    assert(range.value === "0", `slider must start at low, got ${range.value}`);
    await act(async () => setRange(range, 2));
    const seen = [];
    await act(async () => {
        range.dispatchEvent(new window.TouchEvent("touchend", { bubbles: true }));
        range.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
    });
    await flush();
    seen.push(container.querySelector(".dsh-es-slider").value);
    assert(host.selects.length === 1 && host.selects[0].reasoningEffort === "high",
        `a tap must write high once, got ${JSON.stringify(host.selects)}`);
    await act(async () => host.land());
    seen.push(container.querySelector(".dsh-es-slider").value);
    assert(seen.every((value) => value === "2"), `thumb must hold on high until and after the projection lands, saw ${seen}`);
    assert(trigger.textContent.includes("高"), "trigger must show the new effort");

    // Escape from the slider closes the panel and returns focus to the trigger.
    range = container.querySelector(".dsh-es-slider");
    range.focus();
    await act(async () => {
        range.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    assert(container.querySelector(".dsh-es-menu") === null, "Escape must close the panel");
    assert(document.activeElement === trigger, "Escape must hand focus back to the trigger");

    // The model list takes focus on the model in use; Escape closes only the list.
    await act(async () => trigger.click());
    await act(async () => container.querySelector(".dsh-es-modelRow").click());
    const checked = container.querySelector('[role="menuitemradio"][aria-checked="true"]');
    assert(checked && document.activeElement === checked, "opening the model list must focus the current model");

    // File-only attachment does not warn; adding an image flags deepseek-v4-pro
    // and focusing it portals the tooltip to document.body outside the seat container.
    assert(container.querySelector(".dsh-es-menuItemNotice") === null, "file-only attachment must not show an image warning");
    await act(async () => input.setAttachments([{ id: "file-1", kind: "file" }, { id: "img-1", kind: "image" }]));
    const items = Array.from(container.querySelectorAll('[role="menuitemradio"]'));
    const proItem = items.find((item) => item.textContent.includes("DeepSeek-V4-Pro"));
    const flashItem = items.find((item) => item.textContent.includes("DeepSeek-V4.1-Flash"));
    assert(proItem && proItem.querySelector(".dsh-es-menuItemNotice"), "image attachment must flag deepseek-v4-pro");
    assert(flashItem && !flashItem.querySelector(".dsh-es-menuItemNotice"), "image attachment must not flag deepseek-flash");
    await act(async () => proItem.focus());
    const portaledTip = document.body.querySelector(".dsh-es-menuItemTip");
    assert(portaledTip && !container.contains(portaledTip), "hover/focus notice tooltip must portal to document.body outside the seat");
    await act(async () => input.setAttachments([]));
    assert(container.querySelector(".dsh-es-menuItemNotice") === null, "removing image attachment must clear warnings");
    await act(async () => checked.focus());

    await act(async () => {
        checked.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    assert(container.querySelector(".dsh-es-modelMenu") === null, "Escape must close the model list first");
    assert(container.querySelector(".dsh-es-menu") !== null, "the panel must stay open after the first Escape");
    assert(document.activeElement === container.querySelector(".dsh-es-modelRow"), "focus must return to the model row");

    // pointerdown outside closes the panel (WebKit touch taps dispatch pointerdown without mousedown).
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    const PointerEvt = window.PointerEvent ?? window.Event;
    await act(async () => outside.dispatchEvent(new PointerEvt("pointerdown", { bubbles: true })));
    assert(container.querySelector(".dsh-es-menu") === null, "pointerdown outside must close the panel");

    // Focus moving elsewhere on the page also closes the panel.
    await act(async () => trigger.click());
    trigger.focus();
    assert(container.querySelector(".dsh-es-menu") !== null, "panel must reopen before blur test");
    await act(async () => outside.focus());
    assert(container.querySelector(".dsh-es-menu") === null, "focus leaving the seat must close the panel");

    await act(async () => root.unmount());
    console.log("react smoke: all checks passed (React", React.version + ")");
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
