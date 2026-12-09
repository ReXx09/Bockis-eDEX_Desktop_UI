const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("Uses the full viewport before the workspace is mounted", () => {
  const context = {
    document: { getElementById: () => null },
    window: { innerWidth: 1530, innerHeight: 860 }
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "desktop-layout.js"), "utf8");
  vm.runInNewContext(source, context);

  const workspace = context.window.edexDesktopLayout.workspaceRect();
  assert.equal(workspace.width, 1530);
  assert.equal(workspace.height, 860);
});

test("Preserves a saved bottom task position through startup normalization and mounting", () => {
  let mounted = false;
  const savedBox = { gx: 40, gy: 80, gw: 70, gh: 5, zone: "edge" };
  const state = {
    layout: { taskdock: { ...savedBox } },
    desktopEnabled: false,
    pathCards: [],
    settings: { windowZoneMargins: { left: 18, top: 5, right: 17, bottom: 6 } }
  };
  const context = {
    state,
    document: {
      getElementById: () => mounted ? { clientWidth: 1530, clientHeight: 860 } : null
    },
    window: { innerWidth: 1530, innerHeight: 860, edexRendererState: state },
    gridSize: () => 10,
    vw: (px) => px / 1530 * 100,
    vh: (px) => px / 860 * 100,
    occupiedLayoutRects: () => []
  };
  const layoutSource = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "desktop-layout.js"), "utf8");
  vm.runInNewContext(layoutSource, context);
  Object.assign(context, context.window.edexDesktopLayout);
  const rendererSource = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
  const normalizationSource = rendererSource.slice(
    rendererSource.indexOf("function findEmptyBox("),
    rendererSource.indexOf("const workspaceRect =")
  );
  vm.runInNewContext(normalizationSource, context);

  assert.equal(context.normalizeSavedLayout(), false);
  mounted = true;
  const panel = { dataset: { panelId: "taskdock" }, style: {} };
  assert.equal(context.window.edexDesktopLayout.clampPanelToZone(panel), false);
  for (const field of ["gx", "gy", "gw", "gh"]) {
    assert.equal(state.layout.taskdock[field], savedBox[field]);
  }
  assert.equal(panel.style.top, "800px");
});

test("Keep a bottom-edge panel sized to its bottom region", () => {
  const context = {
    document: {
      getElementById: () => ({ clientWidth: 1000, clientHeight: 1000 })
    },
    window: {
      edexRendererState: {
        layout: {
          taskdock: { gx: 25, gy: 86, gw: 50, gh: 7, zone: "edge" }
        },
        settings: {
          windowZoneMargins: { left: 20, top: 20, right: 20, bottom: 20 }
        }
      }
    },
    gridSize: () => 10,
    workspaceRect: () => ({ width: 1000, height: 1000 }),
    occupiedLayoutRects: () => []
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "desktop-layout.js"), "utf8");
  vm.runInNewContext(source, context);

  const panel = { dataset: { panelId: "taskdock" } };
  const result = context.window.edexDesktopLayout.findPanelZonePosition(panel);

  assert.equal(result.w, 500);
  assert.equal(result.h, 70);
});

test("Do not shrink the task panel when no edge zone fits its saved size", () => {
  const context = {
    document: {
      getElementById: () => ({ clientWidth: 1000, clientHeight: 1000 })
    },
    window: {
      edexRendererState: {
        layout: {
          taskdock: { gx: 25, gy: 86, gw: 50, gh: 7, zone: "edge" }
        },
        settings: {
          windowZoneMargins: { left: 30, top: 5, right: 30, bottom: 5 }
        }
      }
    },
    gridSize: () => 10,
    workspaceRect: () => ({ width: 1000, height: 1000 }),
    occupiedLayoutRects: () => []
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "desktop-layout.js"), "utf8");
  vm.runInNewContext(source, context);

  const panel = { dataset: { panelId: "taskdock" } };
  const result = context.window.edexDesktopLayout.findPanelZonePosition(panel);

  assert.equal(result, null);
});

test("Ignore desktop icon activation for clicks on modal and form controls", () => {
  const context = {
    document: {
      getElementById: () => ({ clientWidth: 1000, clientHeight: 1000 })
    },
    window: {
      edexRendererState: {
        layout: {},
        settings: {}
      }
    },
    gridSize: () => 10,
    workspaceRect: () => ({ width: 1000, height: 1000 }),
    occupiedLayoutRects: () => []
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "desktop-layout.js"), "utf8");
  vm.runInNewContext(source, context);

  const interactiveTarget = {
    closest: (selector) => selector.includes(".modal_popup") ? {} : null
  };
  const desktopTarget = { closest: () => null };

  assert.equal(context.window.edexDesktopLayout.isInteractiveClickTarget(interactiveTarget), true);
  assert.equal(context.window.edexDesktopLayout.isInteractiveClickTarget(desktopTarget), false);
});

test("Preserve active interaction locks while applying a theme", () => {
  const classes = new Set(["is-ui-hold", "is-file-dragging"]);
  const body = {};
  const documentBody = {classList:classes};
  Object.defineProperty(documentBody, "className", {
    set(value) {
      classes.clear();
      for (const name of value.split(/\s+/).filter(Boolean)) classes.add(name);
    }
  });
  const context = {
    state: () => ({settings:{panelOpacity:100}}),
    document: {
      body: documentBody,
      documentElement: {style:{setProperty(){}}}
    },
    window: {innerWidth:1000, innerHeight:800, edexRendererState:{settings:{panelOpacity:100}},
      edex: { applyWindowsTheme: () => { throw new Error("Preview must not change Windows"); } }},
    gridSize: () => 32,
    snapGap: () => 32,
    applyUiMetrics() {}
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "renderer", "desktop-layout.js"), "utf8");
  const start = source.indexOf("function applyTheme(");
  const end = source.indexOf("\n  window.edexDesktopLayout =", start);
  assert.ok(start !== -1 && end > start);
  vm.runInNewContext(source.slice(start, end), context);

  context.applyTheme({colors:{r:1,g:2,b:3}}, "grid", {preview:true});

  assert.equal(classes.has("is-ui-hold"), true);
  assert.equal(classes.has("is-file-dragging"), true);
  assert.equal(classes.has("desktop-shell"), true);
});

function openAddPickerFixture({
  layout = {}, cards = [], primary = true, focusPage, disabledPanels = [], addPathCard = async () => {}
} = {}) {
  const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
  const { PANEL_META } = require("../src/renderer/panel-catalog");
  const { PANEL_ICON_IDS } = require("../src/renderer/panel-catalog");
  const pickerStart = renderer.indexOf("function openAddPicker(");
  const pickerEnd = renderer.indexOf("\nfunction stopPluginRuntimes()", pickerStart);
  const dockStart = renderer.indexOf("function dockIcon(");
  const dockEnd = renderer.indexOf("\nfunction renderDockItems", dockStart);
  assert.ok(pickerStart !== -1 && pickerEnd > pickerStart);
  assert.ok(dockStart !== -1 && dockEnd > dockStart);

  const added = [];
  const openedPages = [];
  const messages = [];
  const saved = [];
  let rebuilds = 0;
  const button = () => ({
    addEventListener(type, handler) { this[type] = handler; }
  });
  const controls = new Map([
    ["#add-cancel", {}], ["#add-path", {}], ["[data-add-preview]", {}],
    ["#dock-frame-style", button()], ["#add-save", button()]
  ]);
  const modalStyle = {
    setProperty(name, value) { this[name] = value; }
  };
  const modal = {
    style: modalStyle,
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    querySelector: (selector) => controls.get(selector) || null,
    querySelectorAll: (selector) => selector === "[data-add-panel]" ? modal.panelButtons : []
  };
  Object.defineProperty(modal, "innerHTML", {
    get() { return this.html; },
    set(html) {
      this.html = html;
      this.panelButtons = [...html.matchAll(/<button\b[^>]*data-add-panel="([^"]+)"/g)]
        .map((match) => ({ dataset: { addPanel: match[1] }, disabled: false }));
    }
  });
  const context = {
    PANEL_META,
    PANEL_ICON_IDS,
    state: { layout, primary, desktopEnabled: false, settings: { disabledPanels } },
    window: { innerWidth: 1400, edex: { saveSettings: async patch => { saved.push(patch); } } },
    document: {
      getElementById: (id) => cards.includes(id) ? {} : null,
      createElement: () => modal,
      body: { appendChild() {} }
    },
    dockEnabled: () => true,
    escapeHtml: (value) => String(value),
    placeCentered() {},
    addPanel: async (id) => { added.push(id); },
    addPathCard,
    toast: (message) => { messages.push(message); },
    closeAddPicker() {},
    persistLayout: async () => {},
    rebuildWorkspace: () => { rebuilds++; },
    setupAddPickerNavigation: (_modal, page, showPage) => {
      openedPages.push(page);
      if (page === "dock") showPage({ dataset: { pickerPage: page }, querySelector: () => null });
    },
    keepAddPicker: false
  };
  const helperStart = renderer.indexOf("function panelDisplayTitle(");
  const helperEnd = renderer.indexOf("\nfunction createPanelTypeSettings()", helperStart);
  vm.runInNewContext(`${renderer.slice(helperStart, helperEnd)}\n${renderer.slice(dockStart, dockEnd)}\n${renderer.slice(pickerStart, pickerEnd)}\nthis.panelMeta = PANEL_META;`, context);
  context.openAddPicker(focusPage);
  return { modal, added, controls, openedPages, messages, context, saved, get rebuilds() { return rebuilds; }, panelMeta: context.panelMeta };
}

function animatedPanelMarkup(html) {
  const match = html.match(/<section\b[^>]*data-picker-page="animated"[^>]*>[\s\S]*?<\/section>/);
  assert.ok(match, "the animated panel page should be present");
  return match[0];
}

function panelIds(html) {
  return [...html.matchAll(/data-add-panel="([^"]+)"/g)].map((match) => match[1]);
}

test("Disabled panel types are omitted even if absent from the current display", () => {
  const { modal, openedPages } = openAddPickerFixture({
    primary: false, disabledPanels: ["clock", "coderain", "dock"], focusPage: "dock"
  });

  assert.ok(panelIds(modal.innerHTML).includes("quicklaunch"));
  assert.ok(!panelIds(modal.innerHTML).includes("clock"));
  assert.ok(!panelIds(animatedPanelMarkup(modal.innerHTML)).includes("coderain"));
  assert.doesNotMatch(modal.innerHTML, /data-picker-nav="dock"/);
  assert.deepEqual(openedPages, ["regular"]);
});

test("Panels cannot be minimized into a disabled dock", () => {
  const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
  const start = renderer.indexOf("function minimizeContainer(");
  const end = renderer.indexOf("\nfunction closeDesktopCard(", start);
  assert.ok(start >= 0 && end > start);
  const source = renderer.slice(start, end);
  let persisted = false;
  const messages = [];
  const context = {
    state: { layout: { cpu: { minimized: false } }, settings: { dockEnabled: false }, primary: true },
    dockEnabled: () => false,
    toast: (message) => messages.push(message),
    persistLayout: () => { persisted = true; },
    rebuildWorkspace: () => { throw new Error("workspace must not rebuild"); },
    PANEL_META: { cpu: { title: "Prozessor" } },
    pathTitle: () => "",
    window: {}
  };
  vm.runInNewContext(`${source}\nthis.run = minimizeContainer;`, context);
  context.run("panel", "cpu");
  assert.equal(context.state.layout.cpu.minimized, false);
  assert.equal(persisted, false);
  assert.deepEqual(messages, ["Das Panel-Dock ist deaktiviert."]);
});

test("Disabling the dock restores items that were minimized into it", () => {
  const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
  const start = renderer.indexOf("function syncDockLayout(");
  const end = renderer.indexOf("\nasync function setDockEnabled(", start);
  assert.ok(start >= 0 && end > start);
  const state = {
    layout: {
      dock: { minimized: false },
      taskdock: { minimized: false },
      cpu: { minimized: true },
      ram: { minimized: true }
    },
    desktopStage: { minimized: true },
    pathCards: [{ id: "p1", minimized: true }]
  };
  const context = {
    state,
    PANEL_META: { dock: { box: {} }, taskdock: { box: {} } },
    window: { dockPanel: { unbind() {} } }
  };
  vm.runInNewContext(`${renderer.slice(start, end)}\nthis.run = syncDockLayout;`, context);
  context.run(false, true, true);
  assert.equal(state.layout.dock, undefined);
  assert.equal(state.layout.taskdock, undefined);
  assert.equal(state.layout.cpu.minimized, false);
  assert.equal(state.layout.ram.minimized, false);
  assert.equal(state.desktopStage.minimized, false);
  assert.equal(state.pathCards[0].minimized, false);
});

test("New panel placement rejects an occupied preferred box and tries a smaller free box", () => {
  const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
  const start = renderer.indexOf("async function addPanel(");
  const end = renderer.indexOf("\nfunction createNavigationAccordion(", start);
  assert.ok(start >= 0 && end > start);
  const source = renderer.slice(start, end);
  const saved = [];
  const context = {
    state: { layout: {}, settings: {}, primary: true },
    PANEL_META: { cpu: { title: "Prozessor", box: { x: 0, y: 0, w: 20, h: 20 } } },
    panelEnabled: () => true,
    closeAddPicker() {},
    choosePanelPlacement: async () => ({ gx: 8, gy: 8, gw: 20, gh: 20 }),
    findEmptyBox: (box, _exclude, options) => options.strict && box.gw === 2 && box.gh === 2
      ? { ...box, gx: 0, gy: 0, gw: 2, gh: 2 }
      : null,
    window: {
      edexMonitorLayout: { normalizeBox: (box) => box },
      edex: { saveSettings: async () => ({}) }
    },
    persistLayout: async () => { saved.push(true); },
    rebuildWorkspace() {},
    toast() {},
    escapeHtml: (value) => String(value),
    panelDisplayTitle: () => "Prozessor",
    startPanelTour: () => false
  };
  vm.runInNewContext(`${source}\nthis.run = addPanel;`, context);
  return context.run("cpu").then(() => {
    assert.deepEqual(context.state.layout.cpu, { gx: 0, gy: 0, gw: 2, gh: 2 });
    assert.equal(saved.length, 1);
  });
});

test("The add picker groups animated panels without duplicating or changing panel actions", async () => {
  const { modal, added, panelMeta } = openAddPickerFixture();
  const animated = animatedPanelMarkup(modal.innerHTML);
  assert.match(modal.innerHTML, /class="settings-sidebar"/);
  assert.match(modal.innerHTML, /class="settings-navigation"/);
  assert.equal(modal.attributes.role, "dialog");
  assert.equal(modal.attributes["aria-labelledby"], "add-picker-dialog-title");
  assert.match(modal.innerHTML, /id="add-picker-dialog-title"/);
  assert.match(modal.innerHTML, /class="settings-search-feedback" role="status"/);
  assert.match(modal.innerHTML, /data-picker-nav="animated"/);
  assert.deepEqual(panelIds(animated), ["coderain", "ddj", "cockpit", "cpuRail", "cassette"]);
  const regular = panelIds(modal.innerHTML.replace(animated, ""));
  assert.ok(!regular.includes("coderain"));
  assert.ok(regular.includes("weather"));
  assert.ok(regular.includes("calculator"));
  assert.deepEqual([...regular, ...panelIds(animated)].sort(),
    Object.keys(panelMeta).filter((id) => id !== "dock" && id !== "status").sort());

  for (const id of ["coderain", "ddj", "weather"]) {
    const button = modal.panelButtons.find((entry) => entry.dataset.addPanel === id);
    await button.onclick();
    assert.equal(button.disabled, true);
  }
  assert.deepEqual(added, ["coderain", "ddj", "weather"]);
});

test("The add picker filters existing panels on secondary monitors", () => {
  const { modal } = openAddPickerFixture({
    layout: { ddj: {}, weather: {} },
    cards: ["card_cockpit"],
    primary: false
  });
  const animated = animatedPanelMarkup(modal.innerHTML);
  assert.deepEqual(panelIds(animated), ["coderain", "cpuRail", "cassette"]);
  assert.ok(!panelIds(modal.innerHTML).includes("weather"));
  assert.match(modal.innerHTML, /id="add-path"/);
  assert.doesNotMatch(modal.innerHTML, /id="add-desktop"/);
});

test("The animated page handles empty groups and the all-added state", () => {
  const animatedIds = ["coderain", "ddj", "cockpit", "cpuRail", "cassette"];
  const layout = Object.fromEntries(animatedIds.map((id) => [id, {}]));
  const { modal, panelMeta } = openAddPickerFixture({ layout });
  const animated = animatedPanelMarkup(modal.innerHTML);
  assert.deepEqual(panelIds(animated), []);
  assert.match(animated, /data-i18n="addPicker\.animatedEmpty"/);
  assert.ok(panelIds(modal.innerHTML).includes("weather"));

  const regularPanels = Object.fromEntries(Object.keys(panelMeta)
    .filter((id) => !animatedIds.includes(id)).map((id) => [id, {}]));
  const animatedOnly = openAddPickerFixture({ layout: regularPanels }).modal.innerHTML;
  assert.deepEqual(panelIds(animatedOnly), animatedIds);
  assert.doesNotMatch(animatedOnly, /Alle Plugin-Panels wurden bereits hinzugefügt/);
  assert.match(animatedOnly, /data-i18n="addPicker\.standardEmpty"/);

  const allPanels = Object.fromEntries(Object.keys(panelMeta).map((id) => [id, {}]));
  const full = openAddPickerFixture({ layout: allPanels }).modal.innerHTML;
  assert.deepEqual(panelIds(full), []);
  assert.match(full, /Alle Plugin-Panels wurden bereits hinzugefügt/);
  assert.match(animatedPanelMarkup(full), /data-i18n="addPicker\.animatedEmpty"/);
});

function addPickerNavigationFixture(initialPage = "regular") {
  const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
  const start = renderer.indexOf("function createNavigationAccordion(");
  const end = renderer.indexOf("\nfunction openAddPicker(", start);
  assert.ok(start !== -1 && end > start);
  function node(text = "", dataset = {}) {
    const listeners = {};
    const attributes = {};
    const classes = new Set();
    return {
      textContent: text, dataset, hidden: false,
      classList: { toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name) },
      setAttribute: (name, value) => { attributes[name] = String(value); },
      getAttribute: (name) => attributes[name] ?? null,
      addEventListener: (type, handler) => { listeners[type] = handler; },
      dispatch: (type, event) => listeners[type]?.(event),
      focus() { this.focused = true; }
    };
  }
  const pages = [
    node("Code-Regen Wetter Rechner", { pickerPage: "regular" }),
    node("DDJ-1000 Cockpit CPU-Versorgung Musikkassette", { pickerPage: "animated" }),
    node("Dock Position Rahmen", { pickerPage: "dock" }),
    node("Fenster laden Andocken Freigeben", { pickerPage: "embed" }),
    node("Desktop Ordner", { pickerPage: "containers" })
  ];
  const definitions = [
    ["panels", "Plugin-Panels", ["regular", "animated"]],
    ["dock", "Dock & Fenster", ["dock", "embed"]],
    ["other", "Sonstige", ["containers"]]
  ];
  const buttons = [];
  const groups = definitions.map(([id, label, pageIds]) => {
    const group = node("", { pickerGroup: id });
    const category = node(label);
    const categoryLabel = node(label, { i18n: `addPicker.category.${id}` });
    const children = node();
    group.querySelector = (selector) => ({
      ".settings-category": category,
      ".settings-category-label": categoryLabel,
      ".settings-navigation-children": children
    })[selector] || null;
    for (const pageId of pageIds) {
      const button = node(pageId, { pickerNav: pageId, i18n: `addPicker.nav.${pageId}` });
      button.closest = () => group;
      buttons.push(button);
    }
    return group;
  });
  const navigation = {
    querySelectorAll: (selector) => selector === ".settings-navigation-group" ? groups : buttons
  };
  const search = node();
  search.value = "";
  const feedback = node();
  feedback.hidden = true;
  const breadcrumb = node();
  const title = node();
  const viewBody = node();
  const modal = {
    querySelector: (selector) => ({
      "[data-picker-navigation]": navigation,
      "#add-picker-search": search,
      ".settings-search-feedback": feedback,
      "[data-picker-breadcrumb]": breadcrumb,
      "[data-picker-title]": title,
      ".settings-view-body": viewBody
    })[selector] || null,
    querySelectorAll: () => pages
  };
  const context = { window: {} };
  vm.runInNewContext(renderer.slice(start, end), context);
  context.setupAddPickerNavigation(modal, initialPage);
  const button = (id) => buttons.find((entry) => entry.dataset.pickerNav === id);
  const group = (id) => groups.find((entry) => entry.dataset.pickerGroup === id);
  const assertExpanded = (expected) => {
    assert.deepEqual(groups.filter((entry) =>
      entry.querySelector(".settings-category").getAttribute("aria-expanded") === "true"
    ).map((entry) => entry.dataset.pickerGroup), expected);
    groups.forEach((entry) => {
      assert.equal(entry.querySelector(".settings-navigation-children").hidden,
        entry.querySelector(".settings-category").getAttribute("aria-expanded") !== "true");
    });
  };
  return { pages, buttons, search, feedback, title, button, group, assertExpanded };
}

test("The add picker uses a single-open navigation without changing the selected page on category clicks", () => {
  const { pages, title, button, group, assertExpanded } = addPickerNavigationFixture();
  const category = (id) => group(id).querySelector(".settings-category");
  assertExpanded(["panels"]);
  assert.equal(title.textContent, "regular");
  category("dock").dispatch("click");
  assertExpanded(["dock"]);
  assert.equal(title.textContent, "regular");
  assert.equal(pages.find((page) => page.dataset.pickerPage === "regular").hidden, false);
  button("dock").dispatch("click");
  assert.equal(title.textContent, "dock");
  assert.equal(button("dock").getAttribute("aria-current"), "true");
  assert.equal(pages.find((page) => page.dataset.pickerPage === "regular").hidden, true);
  category("dock").dispatch("click");
  assertExpanded([]);
});

test("The add picker search finds panel content and restores the selected category", () => {
  const { search, feedback, title, group, assertExpanded } = addPickerNavigationFixture();
  const input = (value) => { search.value = value; search.dispatch("input"); };
  input("Musikkassette");
  assertExpanded(["panels"]);
  assert.equal(title.textContent, "animated");
  assert.equal(feedback.hidden, false);
  assert.equal(feedback.textContent, "Treffer: 1");
  assert.equal(group("dock").hidden, true);
  input("no matching item");
  assertExpanded([]);
  assert.equal(feedback.textContent, "Keine passenden Bereiche gefunden.");
  input("");
  assertExpanded(["panels"]);
  assert.equal(feedback.hidden, true);
  assert.equal(title.textContent, "animated");
  input("Fenster laden");
  assertExpanded(["dock"]);
  assert.equal(title.textContent, "embed");
});

test("Enter focuses the matching add picker submenu and Escape clears the search", () => {
  const { search, feedback, button } = addPickerNavigationFixture();
  search.value = "Musikkassette";
  search.dispatch("input");
  const press = (key) => {
    let prevented = false;
    search.dispatch("keydown", {
      key, preventDefault: () => { prevented = true; }, stopPropagation: () => {}
    });
    return prevented;
  };
  assert.equal(press("Enter"), true);
  assert.equal(button("animated").focused, true);
  assert.equal(press("Escape"), true);
  assert.equal(search.value, "");
  assert.equal(feedback.hidden, true);
  assert.equal(button("animated").getAttribute("aria-current"), "true");
});

test("The add picker can reopen directly on the container page", () => {
  const { title, assertExpanded } = addPickerNavigationFixture("containers");
  assertExpanded(["other"]);
  assert.equal(title.textContent, "containers");
  assert.deepEqual(openAddPickerFixture({ focusPage: "containers" }).openedPages, ["containers"]);
});

test("The add picker shows the Dock draft and applies its appearance once on save", async () => {
  const picker = openAddPickerFixture({ focusPage: "dock" });
  const stage = picker.controls.get("[data-add-preview]");
  assert.match(stage.innerHTML, /add-picker-preview-dock-surface rounded bottom/);
  picker.controls.get("#dock-frame-style").change({ target: { value: "rect" } });
  assert.match(stage.innerHTML, /add-picker-preview-dock-surface rect bottom/);
  assert.equal(picker.saved.length, 0);
  assert.equal(picker.rebuilds, 0);
  await picker.controls.get("#add-save").click();
  assert.equal(picker.saved.length, 1);
  assert.equal(picker.saved[0].dockFrameStyle, "rect");
  assert.equal(picker.rebuilds, 1);
});

test("The folder chooser reopens the container page and reports failures", async () => {
  const success = openAddPickerFixture();
  await success.controls.get("#add-path").onclick();
  assert.deepEqual(success.openedPages, ["regular", "containers"]);

  const failure = openAddPickerFixture({ addPathCard: async () => { throw new Error("Folder unavailable"); } });
  await failure.controls.get("#add-path").onclick();
  assert.deepEqual(failure.messages, ["Folder unavailable"]);
  assert.deepEqual(failure.openedPages, ["regular", "containers"]);
});

test("Closing the picker while the folder chooser is open prevents reopening", async () => {
  let resolveChooser;
  const chooser = new Promise((resolve) => { resolveChooser = resolve; });
  const fixture = openAddPickerFixture({ addPathCard: () => chooser });
  const pending = fixture.controls.get("#add-path").onclick();
  fixture.context.keepAddPicker = false;
  resolveChooser();
  await pending;
  assert.deepEqual(fixture.openedPages, ["regular"]);
});

test("Full-grid mode uses the entire workspace even with stored scaling margins", () => {
  const state = { layout:{clock:{gx:3,gy:3,gw:4,gh:4,zone:"edge"}}, settings:{windowZoneEnabled:false,edgeZoneEnabled:false,windowZoneMargins:{left:18,right:18,top:8,bottom:8}} };
  const context = {window:{edexRendererState:state,innerWidth:1000,innerHeight:800},document:{getElementById:()=>null},gridSize:()=>10,occupiedLayoutRects:()=>[]};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","src","renderer","desktop-layout.js"),"utf8"),context);
  const api=context.window.edexDesktopLayout;
  const el={dataset:{panelId:"clock"}};
  assert.equal(api.panelZoneMode(el),"workspace");
  assert.equal(api.centralZoneRect().width,1000);
  assert.equal(api.centralZoneRect().height,800);
  assert.equal(api.findPanelZonePosition(el).x,30);
  assert.equal(api.findPanelZonePosition(el).w,40);
});

test('restored preset skips startup collision repacking and serializes geometry across restart',()=>{
  const renderer=fs.readFileSync(path.join(__dirname,'../src/renderer.js'),'utf8');
  const state={preservePresetGeometry:true,presetTaskDockFixed:true,displayUiScale:0.85,bootstrap:{settings:{presetLayoutRevision:3}},layout:{clock:{gx:1,gy:2,gw:4,gh:5,zone:'edge'},hwinfo:{gx:7,gy:3,gw:12,gh:8}},desktopEnabled:false,pathCards:[],settings:{}};
  const original=JSON.stringify(state.layout);let builds=0;
  const context={state,window:{edexRendererState:state,innerWidth:1000,innerHeight:800},document:{getElementById:()=>null},gridSize:()=>20,dockEnabled:()=>true,snapAllLayoutToGrid:()=>{throw Error('unexpected snap')},normalizeSavedLayout:()=>{throw Error('unexpected repack')},persistLayout:()=>{throw Error('unexpected save')},buildLayout:()=>builds++,queueMicrotask:()=>{throw Error('unexpected queued save')}};
  const start=renderer.indexOf('  if (!state.preservePresetGeometry) snapAllLayoutToGrid();');
  const end=renderer.indexOf('  bindTerminal();',start);
  assert.ok(start>=0&&end>start);vm.runInNewContext(renderer.slice(start,end),context);
  assert.equal(builds,1);assert.equal(JSON.stringify(state.layout),original);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/renderer/desktop-layout.js'),'utf8'),context);
  const saved=context.window.edexDesktopLayout.currentDisplayLayout();
  assert.equal(saved.uiScale,0.85);assert.equal(saved.layoutRevision,3);assert.equal(saved.preservePresetGeometry,true);assert.equal(saved.presetTaskDockFixed,true);assert.equal(JSON.stringify(saved.layout),original);
  assert.equal(saved.presetViewport.grid,20);
});

test('stale preset-session layout save reloads the window once instead of rejecting repeatedly',async()=>{
  let reloads=0,logs=0,mode='stale';
  const state={displayUiScale:1,bootstrap:{settings:{presetLayoutRevision:1}},layout:{},pathCards:[],settings:{}};
  const window={edexRendererState:state,innerWidth:1000,innerHeight:800,location:{reload:()=>reloads++},edex:{logAction:()=>logs++,saveDisplayLayout:async()=>{if(mode==='stale')throw new Error('Layout geh\u00f6rt zu einer \u00e4lteren Preset-Sitzung');throw new Error('disk full')}}};
  const context={state,window,document:{getElementById:()=>null},gridSize:()=>20,dockEnabled:()=>true};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/renderer/desktop-layout.js'),'utf8'),context);
  const api=window.edexDesktopLayout;
  assert.equal(await api.persistLayout(),false);assert.equal(await api.persistLayout(),false);
  assert.equal(reloads,1);assert.equal(logs,1);
  mode='other';await assert.rejects(api.persistLayout(),/disk full/);
});
