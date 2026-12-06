"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const registrySource = fs.readFileSync(require.resolve("../src/panels/panel-registry.js"), "utf8");
const rendererSource = fs.readFileSync(require.resolve("../src/renderer.js"), "utf8");

test("card menus collapse grouped actions and reposition after a group opens", () => {
  let menuHeight = 100;
  let toggleGroup;
  const menu = {
    className: "",
    style: {},
    offsetWidth: 180,
    get offsetHeight() { return menuHeight; },
    querySelectorAll(selector) {
      if (selector === ".card-menu-group") {
        return [{ addEventListener(name, callback) { if (name === "toggle") toggleGroup = callback; } }];
      }
      return [];
    }
  };
  const context = {
    document: {
      querySelectorAll: () => [],
      createElement: () => menu,
      body: { appendChild() {} }
    },
    window: { innerWidth: 800, innerHeight: 600, edexI18n: { translatePage() {} } },
    MACOS_TAGS: [{ id: "blue", label: "Blue", color: "#00f" }],
    escapeHtml: (value) => String(value),
    setTimeout() {}
  };
  const start = registrySource.indexOf("function closeCardMenus()");
  const end = registrySource.indexOf("\nfunction escapeHtml", start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(registrySource.slice(start, end), context);

  const anchor = { getBoundingClientRect: () => ({ right: 780, bottom: 520 }) };
  context.openCardMenu(anchor, [
    { label: "Sperren", action() {} },
    { sep: true },
    { group: "Fenster anordnen", label: "1/2 links", action() {} },
    { group: "Fenster anordnen", label: "1/2 rechts", action() {} },
    { sep: true, kind: "tags", tags: ["blue"] }
  ]);

  assert.match(menu.innerHTML, /<details class="card-menu-group"><summary>Fenster anordnen<\/summary>/);
  assert.match(menu.innerHTML, /data-menu-idx="2">1\/2 links/);
  assert.match(menu.innerHTML, /data-menu-idx="3">1\/2 rechts/);
  assert.match(menu.innerHTML, /class="macos-tags"/);
  assert.equal(menu.style.top, "420px");

  menuHeight = 400;
  toggleGroup();
  assert.equal(menu.style.top, "120px");
});

test("panel and desktop actions are categorized without removing snap-layout choices", () => {
  const start = rendererSource.indexOf("function menuItemsForCard(kind, ctx) {");
  const end = rendererSource.indexOf("\nfunction panelSetupId", start);
  assert.ok(start >= 0 && end > start);
  const context = {
    state: {
      settings: {},
      layout: {},
      displays: [{ id: 1, label: "Main" }, { id: 2, label: "Second" }],
      displayId: 1,
      iconView: "grid"
    },
    liveGridText: (_key, fallback) => fallback,
    liveGridUndoKey: () => "panel",
    liveGridUndo: { has: () => false },
    isEdgeZonePanel: () => false,
    loadTaskbarDockItems() {}
  };
  vm.runInNewContext(rendererSource.slice(start, end), context);

  const panel = context.menuItemsForCard("panel", { widgetId: "sample", widgetType: "panel", el: {} });
  assert.equal(panel.filter((item) => item.group === "Fenster anordnen").length, 6);
  assert.equal(panel.filter((item) => item.group === "Größe ändern").length, 3);
  assert.equal(panel.filter((item) => item.group === "Monitor wechseln").length, 1);
  assert.ok(panel.some((item) => item.layout === "quarter-tl"));

  const desktop = context.menuItemsForCard("desktop", { widgetId: "desktop", widgetType: "desktop" });
  assert.ok(desktop.some((item) => item.group === "Desktop"));
  assert.ok(desktop.some((item) => item.label === "Container schließen"));
});
