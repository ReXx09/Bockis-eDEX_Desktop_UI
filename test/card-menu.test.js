"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { getEventListeners } = require("node:events");

const registrySource = fs.readFileSync(require.resolve("../src/panels/panel-registry.js"), "utf8");
const rendererSource = fs.readFileSync(require.resolve("../src/renderer.js"), "utf8");

function menuFixture() {
  const document = Object.assign(new EventTarget(), {
    body: { appendChild(element) { element.isConnected = true; } }
  });
  const window = Object.assign(new EventTarget(), {
    innerWidth: 800, innerHeight: 600, edexI18n: { translatePage() {} }
  });
  class Element extends EventTarget {
    attributes = new Map();
    style = {};
    children = [];
    offsetWidth = 180;
    offsetHeight = 100;
    isConnected = true;
    setAttribute(name, value) { this.attributes.set(name, value); }
    contains(target) { return target === this || this.children.includes(target); }
    getBoundingClientRect() { return { right: 780, top: 500, bottom: 520 }; }
    getClientRects() { return [{}]; }
    focus() { document.activeElement = this; }
    remove() { this.isConnected = false; }
    closest() { return null; }
    querySelector() { return null; }
    querySelectorAll(selector) { return selector.startsWith("[role=") ? this.children : []; }
  }
  document.createElement = () => new Element();
  const context = {
    document, window, AbortController,
    MACOS_TAGS: [{ id: "blue", label: "Blue", color: "#00f" }],
    escapeHtml: (value) => String(value)
  };
  const start = registrySource.indexOf("let activeCardMenu = null;");
  const end = registrySource.indexOf("\nfunction escapeHtml", start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(registrySource.slice(start, end), context);
  return { context, document, window, Element };
}

test("card menus collapse grouped actions and reposition after a group opens", () => {
  const { context, document, Element } = menuFixture();
  const menu = new Element();
  document.createElement = () => menu;
  const anchor = new Element();
  context.openCardMenu(anchor, [
    { label: "Sperren", action() {} },
    { sep: true },
    { group: "Fenster anordnen", label: "1/2 links", action() {} },
    { group: "Fenster anordnen", label: "1/2 rechts", action() {} },
    { sep: true, kind: "tags", tags: ["blue"] }
  ]);

  assert.match(menu.innerHTML, /<details class="card-menu-group"><summary[^>]*>Fenster anordnen<\/summary>/);
  assert.match(menu.innerHTML, /data-menu-idx="2" role="menuitem" tabindex="-1">1\/2 links/);
  assert.match(menu.innerHTML, /data-menu-idx="3" role="menuitem" tabindex="-1">1\/2 rechts/);
  assert.match(menu.innerHTML, /class="macos-tags"/);
  assert.equal(menu.style.top, "396px");

  menu.offsetHeight = 400;
  menu.dispatchEvent(new Event("toggle"));
  assert.equal(menu.style.top, "96px");
});

test("reopening a menu releases its listeners and Escape restores focus", () => {
  const { context, document, window, Element } = menuFixture();
  const anchor = new Element();
  for (let index = 0; index < 100; index += 1) {
    const menu = new Element();
    const action = new Element();
    menu.children.push(action);
    const close = context.openMenuPopup(menu, anchor);
    assert.equal(document.activeElement, action);
    assert.equal(getEventListeners(document, "pointerdown").length, 1);
    assert.equal(getEventListeners(document, "keydown").length, 1);
    close();
    assert.equal(getEventListeners(document, "pointerdown").length, 0);
    assert.equal(getEventListeners(document, "keydown").length, 0);
    assert.equal(getEventListeners(window, "resize").length, 0);
  }

  const menu = new Element();
  const first = new Element();
  const second = new Element();
  menu.children.push(first, second);
  const before = new Element();
  context.openMenuPopup(before, new Element());
  context.openMenuPopup(menu, anchor);
  assert.equal(before.isConnected, false);
  const dispatch = (type, target, key) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperties(event, { target: { value: target }, key: { value: key } });
    document.dispatchEvent(event);
    return event;
  };
  dispatch("pointerdown", first);
  assert.equal(menu.isConnected, true);
  assert.equal(dispatch("keydown", first, "ArrowDown").defaultPrevented, true);
  assert.equal(document.activeElement, second);
  assert.equal(dispatch("keydown", second, "Escape").defaultPrevented, true);
  assert.equal(document.activeElement, anchor);
  assert.equal(anchor.attributes.get("aria-expanded"), "false");
  assert.equal(menu.isConnected, false);
});

test("menu size translations label the inputs without replacing them", () => {
  assert.match(rendererSource, /<label><span data-i18n="settings\.panelMenuWidth">[^<]*<\/span>\s*<input id="set-panel-menu-width"/);
  assert.match(rendererSource, /<label><span data-i18n="settings\.panelMenuHeight">[^<]*<\/span>\s*<input id="set-panel-menu-height"/);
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
    liveGridMonitorUndo: new Map(),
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
