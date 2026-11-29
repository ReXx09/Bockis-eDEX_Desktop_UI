"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { isEdge, permitsSnap, focusBounds } = require("../src/renderer/edge-panel-focus");
const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root,p),"utf8");

test("Snap Grid is permitted only outside the edge zone", () => {
  const layout = { weather: { zone: "edge", gx: 1 }, cpu: { zone: "workspace" } };
  assert.equal(isEdge(layout, "weather"), true);
  assert.equal(permitsSnap(layout,"weather"), false);
  assert.equal(permitsSnap(layout,"cpu"), true);
  assert.equal(permitsSnap(layout,"missing"), true);
});

test("Focus geometry stays within the scaling zone on varied monitor sizes", () => {
  for (const zone of [
    {x:260,y:120,width:1100,height:760},
    {x:580,y:260,width:2100,height:1300},
    {x:90,y:45,width:450,height:300}
  ]) {
    const rect=focusBounds(zone,{width:320,height:440},32);
    assert.ok(rect);
    assert.ok(rect.x>=zone.x && rect.y>=zone.y);
    assert.ok(rect.x+rect.width<=zone.x+zone.width);
    assert.ok(rect.y+rect.height<=zone.y+zone.height);
    assert.ok(rect.width>0 && rect.height>0);
  }
  assert.equal(focusBounds({x:0,y:0,width:120,height:100},{width:200,height:200}),null);
});

test("Focus is presentation-only and does not change saved panel geometry", () => {
  const layout={weather:{zone:"edge",gx:4,gy:8,gw:10,gh:14}};
  const before=JSON.stringify(layout);
  focusBounds({x:320,y:120,width:780,height:600},{width:320,height:420},32);
  assert.equal(JSON.stringify(layout),before);
  const renderer=read("src/renderer.js");
  const enter=renderer.split("function enterEdgePanelFocus(id) {")[1].split("function vw(px)")[0];
  assert.doesNotMatch(enter,/applyBoxPx|persistLayout|saveDisplayLayout|state\.layout\[id\]\s*=/);
  assert.match(renderer,/function buildLayout\(\) \{\s*exitEdgePanelFocus\(\)/);
  assert.match(renderer,/if \(kind === "panel" && isEdgeZonePanel\(ctx.widgetId\)\)/);
});

test("Focus exit restores CSS position, aria and mouse access", () => {
  const renderer=read("src/renderer.js");
  assert.match(renderer,/session\.el\.style\.setProperty\(name, value\)/);
  assert.match(renderer,/session\.el\.style\.removeProperty\(name\)/);
  assert.match(renderer,/session\.shade\.remove\(\)/);
  assert.match(renderer,/session\.wasHeld/);
  assert.match(renderer,/event\.key !== "Escape"/);
  assert.match(renderer,/el\.classList\.contains\("edge-panel-focused"\)/);
  assert.match(read("src/renderer/edge-panel-focus.css"),/pointer|edge-panel-focused/);
});

test("All three locale files supply focus controls", () => {
  for (const lang of ["en","de","zh-Hant"]) {
    const dict=JSON.parse(read(`src/locales/${lang}.json`));
    for (const key of ["edgeFocus.enter","edgeFocus.exit","edgeFocus.noRoom","edgeFocus.snapDisabled"]) assert.ok(dict[key]);
  }
});

test("Opening and exiting real focus handlers changes only the DOM, not saved layout", () => {
  const vm = require("node:vm");
  const source = read("src/renderer.js");
  const focusSource = "const isEdgeZonePanel =" + source.split("const isEdgeZonePanel =")[1].split("function vw(px) {")[0];
  assert.ok(focusSource.includes("function enterEdgePanelFocus"));
  const makeClasses = () => {
    const items = new Set();
    return {
      add: (...keys) => keys.forEach(key => items.add(key)),
      remove: (...keys) => keys.forEach(key => items.delete(key)),
      contains: key => items.has(key)
    };
  };
  const stored = new Map([["left", "96px"], ["top", "124px"], ["width", "320px"], ["height", "190px"]]);
  const style = {
    getPropertyValue: name => stored.get(name) || "",
    setProperty: (name, value) => stored.set(name, value),
    removeProperty: name => stored.delete(name)
  };
  const snap = {
    attributes: {},
    removeAttribute(name) { delete this.attributes[name]; },
    setAttribute(name, value) { this.attributes[name] = value; },
    focus() { this.wasFocused = true; }
  };
  const card = {
    dataset: {panelId: "weather"}, offsetWidth: 320, offsetHeight: 190,
    isConnected: true, style, classList: makeClasses(),
    querySelector: () => snap
  };
  const workspace = { appendChild(node) { this.shade = node; } };
  const body = { classList: makeClasses() };
  const docListeners = new Map(), winListeners = new Map();
  const document = {
    body,
    getElementById(id) { return id === "card_weather" ? card : id === "workspace" ? workspace : null; },
    createElement() {
      return { id: "", listeners: {}, setAttribute() {}, addEventListener(type, fn) { this.listeners[type] = fn; }, remove() { this.removed = true; } };
    },
    addEventListener(type, fn) { docListeners.set(type, fn); },
    removeEventListener(type) { docListeners.delete(type); }
  };
  const state = { layout: {weather: {zone:"edge", gx: 3, gy: 4, gw: 10, gh: 6}}, settings: {windowZoneEnabled: true} };
  const original = JSON.stringify(state.layout);
  const ignored = [];
  const window = {
    edexEdgePanelFocus: require("../src/renderer/edge-panel-focus"),
    edexI18n: {t: k => k},
    edex: {setMouseIgnore: ignore => ignored.push(ignore)},
    addEventListener(type, fn) { winListeners.set(type, fn); },
    removeEventListener(type) { winListeners.delete(type); }
  };
  const ctx = {window, document, state, closeCardMenus: () => {}, toast: () => {},
    workspaceRect: () => ({x:0,y:0,width:1600,height:900}),
    centralZoneRect: () => ({x:300,y:120,width:920,height:660}),
    gridSize: () => 32};
  vm.createContext(ctx);
  vm.runInContext(focusSource + ";this.focus={enterEdgePanelFocus,exitEdgePanelFocus};",ctx);
  assert.equal(ctx.focus.enterEdgePanelFocus("weather"),true);
  assert.deepEqual(ignored,[false]);
  assert.equal(snap.attributes["aria-pressed"],"true");
  assert.ok(body.classList.contains("is-ui-hold"));
  assert.ok(card.classList.contains("edge-panel-focused"));
  assert.equal(stored.get("width"), "718px");
  assert.equal(JSON.stringify(state.layout),original);
  assert.ok(docListeners.has("keydown"));
  docListeners.get("keydown")({ key:"Escape", preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(workspace.shade.removed,true);
  assert.equal(stored.get("left"),"96px");
  assert.equal(stored.get("top"),"124px");
  assert.equal(stored.get("width"),"320px");
  assert.equal(stored.get("height"),"190px");
  assert.equal(snap.attributes["aria-pressed"],"false");
  assert.ok(!body.classList.contains("is-ui-hold"));
  assert.equal(JSON.stringify(state.layout),original);
  assert.equal(winListeners.size,0);
});
