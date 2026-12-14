"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const root = path.join(__dirname,"..");
const renderer = fs.readFileSync(path.join(root,"src/renderer.js"),"utf8").replace(/\r\n/g, "\n");
const tour = fs.readFileSync(path.join(root,"src/panel-tour/panel-tour.js"),"utf8").replace(/\r\n/g, "\n");
const { saveSettings, loadSettings } = require("../lib/settings-store");
test("first successful add triggers optional tour only after saving and rendering", () => {
  assert.match(renderer,/await persistLayout\(\);[\s\S]*?rebuildWorkspace\(\);[\s\S]*?state\.settings\?\.panelTours/);
  assert.match(renderer,/!tours\.seen\?\.\[id\] && !tours\.disabled\?\.\[id\]/);
});

const panelEnabledSource = renderer.slice(
  renderer.indexOf("function panelEnabled("),
  renderer.indexOf("\nfunction createPanelTypeSettings(")
);

test("panel addition reports localized success and duplicate messages", async () => {
  const translations = require("../src/locales/en.json");
  const messages = [];
  const context = {
    PANEL_META: { clock: { title: "Clock", box: {} } },
    state: { layout: {}, settings: { firstRun: { completed: false } } },
    window: { edexMonitorLayout: require("../src/renderer/monitor-layout-settings"), edexI18n: {
      t: (key, values = {}) => translations[key].replace(/\{(\w+)\}/g, (_, name) => values[name]),
      translateDynamic: (value) => value
    } },
    closeAddPicker() {}, choosePanelPlacement: async (id, box) => box,
    findEmptyBox: (box) => box,
    persistLayout: async () => {}, rebuildWorkspace() {},
    toast: (message) => messages.push(message)
  };
  const start = renderer.indexOf("async function addPanel(id) {");
  const end = renderer.indexOf("\nfunction createNavigationAccordion(", start);
  vm.runInNewContext(`${panelEnabledSource}\n${renderer.slice(start, end)}`, context);
  await context.addPanel("clock");
  await context.addPanel("clock");
  assert.deepEqual(messages, ["Panel “Clock” added.", "This panel is already on this display."]);
});

test("panel addition stores the Live Grid placement and saves nothing when cancelled", async () => {
  const translations = require("../src/locales/en.json");
  const messages = [];
  let saves = 0;
  let choice = null;
  const context = {
    PANEL_META: { clock: { title: "Clock", box: { x: 0, y: 0, w: 20, h: 20 } } },
    state: { layout: {}, settings: { firstRun: { completed: false } } },
    window: { edexMonitorLayout: require("../src/renderer/monitor-layout-settings"), edexI18n: {
      t: (key, values = {}) => translations[key].replace(/\{(\w+)\}/g, (_, name) => values[name]),
      translateDynamic: (value) => value
    } },
    closeAddPicker() {}, choosePanelPlacement: async () => choice,
    findEmptyBox: (box) => box === choice ? choice : null,
    persistLayout: async () => { saves += 1; return true; }, rebuildWorkspace() {},
    toast: (message) => messages.push(message)
  };
  const start = renderer.indexOf("async function addPanel(id) {");
  const end = renderer.indexOf("\nfunction createNavigationAccordion(", start);
  vm.runInNewContext(`${panelEnabledSource}\n${renderer.slice(start, end)}`, context);
  await context.addPanel("clock");
  assert.equal(context.state.layout.clock, undefined);
  assert.equal(saves, 0);
  choice = { x: 40, y: 30, w: 20, h: 20, zone: "workspace", liveGridSide: "workspace" };
  await context.addPanel("clock");
  assert.equal(context.state.layout.clock, choice);
  assert.equal(saves, 1);
  assert.deepEqual(messages, ["Panel was not added.", "Panel “Clock” added."]);
});

test("panel setup has a toggle and explicit replay action", () => {
  assert.match(renderer,/id="panel-tour-auto"/);
  assert.match(renderer,/id="panel-tour-replay"/);
  assert.match(renderer,/patch\.panelTours =/);
});
test("panel tour offers individual steps and optional four common steps", () => {
  assert.match(tour,/"panel", "scale", "edge", "menu"/);
  assert.match(tour,/event\.key === "Escape"/);
  assert.match(tour,/data-skip/);
});
test("panel tour flags survive settings saves and ignore malformed values", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"edex-tour-"));
  try {
    saveSettings(dir,{panelTours:{seen:{clock:true,"invalid!":true},disabled:{clock:true,ram:false}}});
    const settings = loadSettings(dir);
    assert.deepEqual(settings.panelTours,{seen:{clock:true},disabled:{clock:true},commonSeen:false,desktopSeen:false});
    saveSettings(dir,{theme:"matrix"});
    assert.deepEqual(loadSettings(dir).panelTours,{seen:{clock:true},disabled:{clock:true},commonSeen:false,desktopSeen:false});
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test("all supported locales contain all tour labels", () => {
  const en = JSON.parse(fs.readFileSync(path.join(root,"src/locales/en.json"),"utf8"));
  for (const lang of ["de","zh-Hant"]) {
    const values=JSON.parse(fs.readFileSync(path.join(root,`src/locales/${lang}.json`),"utf8"));
    for(const key of Object.keys(en).filter(x=>x.startsWith("panelTour."))) assert.ok(values[key],`${lang} missing ${key}`);
  }
});

test("all placeable panels have unique localized guide steps", () => {
  const data = JSON.parse(fs.readFileSync(path.join(root,"src/panel-tour/tours/profiles.json"),"utf8"));
  const expected = Object.keys(require(path.join(root, "src", "renderer", "panel-catalog.js")).PANEL_META)
    .filter(id=>id!=="dock").sort();
  assert.deepEqual(Object.keys(data.profiles).sort(),expected);
  for (const [id,profile] of Object.entries(data.profiles)) {
    assert.ok(profile.version>=1);
    assert.ok(profile.steps.length>=2,`${id} needs a distinct introduction`);
    for (const lang of ["en","de","zh-Hant"]) {
      const messages=JSON.parse(fs.readFileSync(path.join(root,`src/locales/${lang}.json`),"utf8"));
      for (const step of profile.steps) {
        assert.ok(messages[step.titleKey],`${lang}/${id} title missing`);
        assert.ok(messages[step.descriptionKey],`${lang}/${id} text missing`);
      }
    }
  }
});
test("common basics are saved once and manual replay stays available", () => {
  assert.match(renderer,/includeCommon = tours.commonSeen !== true/);
  assert.match(renderer,/commonSeen: true/);
  assert.match(renderer,/id="panel-tour-replay-all"/);
  assert.match(renderer,/includeCommon: false/);
  assert.match(renderer,/includeCommon: true/);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"edex-common-tour-"));
  try {
    saveSettings(dir,{panelTours:{seen:{weather:true},disabled:{ram:true},commonSeen:true}});
    assert.equal(loadSettings(dir).panelTours.commonSeen,true);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test("panel guide adds a safe move exercise and a reversible panel-font practice step", () => {
  assert.match(tour,/interaction: "move-panel"/);
  assert.match(tour,/id: "common-font"/);
  assert.match(tour,/target: "setup:#panel-font-scale"/);
  assert.match(tour,/PRACTICE\[target\] === "checkbox"/);
  assert.match(renderer,/setup:#panel-taskdock-show-labels/);
  assert.match(renderer,/setup:#panel-clock-date/);
});

test("settings tour manager can launch and reset the supported guides", () => {
  assert.match(renderer,/data-tour-reset/);
  assert.match(renderer,/commonSeen: false, desktopSeen: false/);
  assert.match(renderer,/startPanelTour\(id, \{includeCommon: true\}\)/);
  assert.match(renderer,/BockisThemeStudio\?\.startTour/);
  assert.match(renderer,/openSettings\(destination\)/);
});

function panelSetupFixture(id, saveSettings, options = {}) {
  const controls = new Map();
  const control = (selector, properties = {}) => {
    const listeners = {};
    const element = {
      value: "", checked: false, disabled: false,
      addEventListener: (type, callback) => { listeners[type] = callback; },
      click: () => listeners.click?.(),
      emit: (type) => listeners[type]?.(),
      ...properties
    };
    controls.set(selector, element);
    return element;
  };
  const save = control("#panel-setup-save");
  const close = control("#panel-setup-close");
  control("#panel-font-scale");
  if (id === "clock") {
    control("#panel-name");
    control("#panel-zone", { value: "workspace" });
    control("#panel-icon-select", { value: "clock" });
    control("#panel-bg-select", { value: "__default__" });
    control("#panel-clock-mode");
    control("#panel-clock-date");
    control("#panel-clock-scale");
    control("#panel-clock-time-format");
    control("#panel-clock-date-format");
    control("#panel-clock-led");
    control("#panel-clock-led-hex");
    control("#panel-clock-panel");
  } else {
    control("#panel-path-icon-scale");
    control("#panel-path-font-scale");
  }
  const events = [];
  const modal = {
    dataset: {}, isConnected: false,
    querySelector: (selector) => controls.get(selector) || null,
    dispatchEvent: (event) => events.push(event.type),
    remove() { this.isConnected = false; }
  };
  const card = { id: "p1", fileIconScale: 1, fileFontScale: 1 };
  const state = {
    layout: id === "clock" ? { clock: { x: 1, y: 2, w: 100, h: 100, fontScale: 1 } } : {},
    pathCards: id === "path" ? [card] : [],
    settings: { clockDisplayMode: "digital", clockShowDate: true, panelTours: { seen: {}, disabled: {} } },
    displays: options.displays || [], displayId: 1, iconView: "grid"
  };
  const element = {
    id: id === "path" ? "path_p1" : "card_clock",
    dataset: id === "clock" ? { panelId: id } : {},
    isConnected: true,
    offsetLeft: 1, offsetTop: 2, offsetWidth: 100, offsetHeight: 100,
    style: { left: "1px", top: "2px", width: "100px", height: "100px" }
  };
  const messages = [];
  let rebuilds = 0;
  const iconChoices = [{ id: "clock", label: "Clock" }, { id: "calendar", label: "Calendar" }];
  const context = {
    state, PANEL_META: { clock: { title: "Clock", icon: "clock" } },
    WEATHER_LOCATION_PRESETS: ["Berlin"],
    PANEL_ICON_CHOICES: iconChoices,
    PANEL_ICON_IDS: new Set(iconChoices.map(({ id }) => id)),
    document: {
      createElement: () => modal,
      body: { appendChild: (node) => { node.isConnected = true; } }
    },
    window: { edexMonitorLayout: require("../src/renderer/monitor-layout-settings"), edex: { saveSettings, transferWidget: options.transferWidget }, confirm: () => true },
    showThemedConfirmDialog: async () => options.confirmTransfer !== false,
    Event: class { constructor(type) { this.type = type; } },
    panelSetupId: () => id,
    closeCardMenus() {}, colorToFill: (value) => value || "",
    themeColorSwatches: () => [], escapeHtml: String,
    panelDisplayTitle: (panelId) => state.layout[panelId]?.title || "Clock",
    dockIcon: () => state.layout.clock?.icon || "clock",
    placeCentered() {}, toHex6: (value) => value || "#00ffff",
    clockTimeFormat: () => "24h-seconds", clockDateFormat: () => "yy/m/d",
    clockLedColor: () => "#00ffff",
    currentDisplayLayout: () => JSON.parse(JSON.stringify({ layout: state.layout, pathCards: state.pathCards })),
    pxFromBox: (box) => box,
    pxToGridFields: (x, y, w, h) => ({ x, y, w, h }),
    applyBoxPx: (box, x, y, w, h) => Object.assign(box, { x, y, w, h }),
    analogClockMinimum: () => ({ px: 150, cells: 5 }), gridSize: () => 32,
    findPanelZonePosition: () => options.noZoneSpace ? null : ({ x: 1, y: 2 }), repositionPanelInZone() {},
    toast: (message) => messages.push(message),
    rebuildWorkspace: () => {
      rebuilds++;
      if (options.rebuildError) throw options.rebuildError;
    }
  };
  const start = renderer.indexOf("function openPanelSetup(el) {");
  const end = renderer.indexOf("\nfunction bindCardTools(", start);
  vm.runInNewContext(renderer.slice(start, end), context);
  context.openPanelSetup(element);
  return { state, card, modal, element, controls, save, close, events, messages, get rebuilds() { return rebuilds; } };
}

test("panel setup waits for one combined save, rolls back failures, and can retry", async () => {
  let resolveSave;
  let rejectSave;
  const patches = [];
  const fixture = panelSetupFixture("clock", (patch) => {
    patches.push(JSON.parse(JSON.stringify(patch)));
    return new Promise((resolve, reject) => { resolveSave = resolve; rejectSave = reject; });
  });
  fixture.controls.get("#panel-name").value = "New clock";
  fixture.controls.get("#panel-font-scale").value = "1.5";
  fixture.controls.get("#panel-clock-mode").value = "analog";
  fixture.controls.get("#panel-icon-select").value = "calendar";
  const first = fixture.save.click();
  assert.equal(fixture.save.disabled, true);
  assert.equal(fixture.close.disabled, true);
  fixture.close.click();
  fixture.save.click();
  assert.equal(patches.length, 1);
  assert.equal(fixture.modal.isConnected, true);
  assert.deepEqual(fixture.events, []);
  assert.equal(patches[0].clockDisplayMode, "analog");
  assert.equal(patches[0].displayLayout.layout.clock.fontScale, 1.5);
  assert.equal(patches[0].displayLayout.layout.clock.icon, "calendar");
  assert.equal(patches[0].displayLayout.layout.clock.w, 150);
  rejectSave(new Error("disk full"));
  await first;
  assert.equal(fixture.modal.isConnected, true);
  assert.deepEqual(fixture.events, ["edex:panel-setup-error"]);
  assert.deepEqual({ ...fixture.state.layout.clock }, { x: 1, y: 2, w: 100, h: 100, fontScale: 1 });
  assert.equal(fixture.state.settings.clockDisplayMode, "digital");
  assert.match(fixture.messages.at(-1), /disk full/);
  assert.equal(fixture.rebuilds, 0);

  const second = fixture.save.click();
  assert.equal(fixture.modal.isConnected, true);
  resolveSave({ settings: { clockDisplayMode: "analog" } });
  await second;
  assert.equal(patches.length, 2);
  assert.deepEqual(fixture.events, ["edex:panel-setup-error", "edex:panel-setup-saved"]);
  assert.equal(fixture.modal.isConnected, false);
  assert.equal(fixture.rebuilds, 1);
});

test("clock panel setup saves the show-as-panel frame option", async () => {
  let saved;
  const fixture = panelSetupFixture("clock", async (patch) => {
    saved = JSON.parse(JSON.stringify(patch));
    return { settings: { clockPanelFrame: patch.clockPanelFrame } };
  });
  fixture.controls.get("#panel-clock-panel").checked = true;
  await fixture.save.click();
  assert.equal(saved.clockPanelFrame, true);
  assert.equal(fixture.state.settings.clockPanelFrame, true);
  assert.deepEqual(fixture.events, ["edex:panel-setup-saved"]);
});

test("panel setup reports a refresh error without undoing a successful save", async () => {
  const fixture = panelSetupFixture("clock", async () => ({ settings: { clockDisplayMode: "analog" } }), {
    rebuildError: new Error("refresh failed")
  });
  fixture.controls.get("#panel-font-scale").value = "1.5";
  await fixture.save.click();
  assert.equal(fixture.state.layout.clock.fontScale, 1.5);
  assert.equal(fixture.state.settings.clockDisplayMode, "analog");
  assert.deepEqual(fixture.events, ["edex:panel-setup-saved"]);
  assert.equal(fixture.modal.isConnected, false);
  assert.match(fixture.messages.at(-1), /gespeichert.*Anzeige/);
});

test("panel setup includes all edited settings and appearance when moving to another display", async () => {
  let sent;
  let saved;
  const fixture = panelSetupFixture("clock", async (patch) => {
    saved = JSON.parse(JSON.stringify(patch));
    return { settings: { clockDisplayMode: patch.clockDisplayMode } };
  }, {
    displays: [{ id: 2, label: "Monitor 2" }],
    noZoneSpace: true,
    transferWidget: async (target, widget, options) => {
      sent = { target, widget: JSON.parse(JSON.stringify(widget)), confirmed: options.confirmReceipt };
      return { ok: true };
    }
  });
  fixture.controls.get("#panel-zone").value = "edge";
  fixture.controls.get("#panel-name").value = "New clock";
  fixture.controls.get("#panel-font-scale").value = "1.5";
  fixture.controls.get("#panel-clock-mode").value = "analog";
  fixture.controls.get("#panel-icon-select").value = "calendar";
  await fixture.save.click();
  assert.equal(sent.target, 2);
  assert.equal(sent.confirmed, true);
  assert.equal(sent.widget.data.box.title, "New clock");
  assert.equal(sent.widget.data.box.fontScale, 1.5);
  assert.equal(sent.widget.data.box.icon, "calendar");
  assert.equal(sent.widget.data.box.zone, "edge");
  assert.equal(sent.widget.w, 150);
  assert.equal(saved.clockDisplayMode, "analog");
  assert.equal(saved.displayLayout.layout.clock, undefined);
  assert.deepEqual(fixture.events, ["edex:panel-setup-saved"]);
});

test("panel setup keeps the source when the target rejects or cannot confirm a transfer", async () => {
  for (const response of [
    { ok: false, message: "Panel already exists" },
    { ok: false, uncertain: true, message: "Timed out" }
  ]) {
    let saves = 0;
    const fixture = panelSetupFixture("clock", async () => { saves++; }, {
      displays: [{ id: 2, label: "Monitor 2" }],
      noZoneSpace: true,
      transferWidget: async () => response
    });
    fixture.controls.get("#panel-zone").value = "edge";
    await fixture.save.click();
    assert.equal(saves, 0);
    assert.equal(fixture.state.layout.clock.x, 1);
    assert.equal(fixture.modal.isConnected, true);
    assert.deepEqual(fixture.events, ["edex:panel-setup-error"]);
    assert.match(fixture.messages.at(-1), new RegExp(response.message));
    if (response.uncertain) assert.match(fixture.messages.at(-1), /beiden Bildschirmen/);
  }
});

test("a failed source save after a panel transfer restores the source and warns about both displays", async () => {
  const fixture = panelSetupFixture("clock", async () => { throw new Error("disk full"); }, {
    displays: [{ id: 2, label: "Monitor 2" }],
    noZoneSpace: true,
    transferWidget: async () => ({ ok: true })
  });
  fixture.controls.get("#panel-zone").value = "edge";
  await fixture.save.click();
  assert.equal(fixture.state.layout.clock.x, 1);
  assert.equal(fixture.modal.isConnected, true);
  assert.deepEqual(fixture.events, ["edex:panel-setup-error"]);
  assert.match(fixture.messages.at(-1), /disk full.*beiden Bildschirmen/);
});

test("a rejected transfer request warns that the destination may have received the panel", async () => {
  let saves = 0;
  const fixture = panelSetupFixture("clock", async () => { saves++; }, {
    displays: [{ id: 2, label: "Monitor 2" }],
    noZoneSpace: true,
    transferWidget: async () => { throw new Error("connection lost"); }
  });
  fixture.controls.get("#panel-zone").value = "edge";
  await fixture.save.click();
  assert.equal(saves, 0);
  assert.equal(fixture.state.layout.clock.x, 1);
  assert.equal(fixture.modal.isConnected, true);
  assert.deepEqual(fixture.events, ["edex:panel-setup-error"]);
  assert.match(fixture.messages.at(-1), /connection lost.*beiden Bildschirmen/);
});

function targetPanelFixture(persistLayout, position = { x: 2, y: 3, w: 80, h: 90 }) {
  const state = { layout: {} };
  const messages = [];
  const context = {
    state, PANEL_META: { clock: { title: "Clock", box: {} } },
    window: { edexMonitorLayout: require("../src/renderer/monitor-layout-settings") }, findEmptyBox: (box) => box,
    findPanelZonePosition: () => position,
    applyBoxPx: (box, x, y, w, h) => Object.assign(box, { x, y, w, h }),
    persistLayout, rebuildWorkspace() {}, toast: (message) => messages.push(message)
  };
  const start = renderer.indexOf("function receivedPanelBox(");
  const end = renderer.indexOf("\nfunction receiveWidget(", start);
  vm.runInNewContext(`${panelEnabledSource}\n${renderer.slice(start, end)}`, context);
  const widget = { type: "panel", id: "clock", data: { box: { title: "New clock", zone: "edge", fontScale: 1.5 } }, x: 1, y: 2, w: 100, h: 100 };
  return { context, state, messages, widget };
}

test("a target confirms panel transfer only after persisting its appearance and position", async () => {
  let resolveSave;
  const fixture = targetPanelFixture(() => new Promise((resolve) => { resolveSave = resolve; }));
  let finished = false;
  const result = fixture.context.receivePanelSetupTransfer(fixture.widget).then((value) => { finished = true; return value; });
  await Promise.resolve();
  assert.equal(finished, false);
  assert.equal(fixture.state.layout.clock.title, "New clock");
  assert.equal(fixture.state.layout.clock.fontScale, 1.5);
  assert.equal(fixture.state.layout.clock.x, 2);
  resolveSave(true);
  assert.equal((await result).ok, true);
  assert.match(fixture.messages[0], /übernommen/);
});

test("a target rejects overlapping panel transfers until the first save completes", async () => {
  let resolveSave;
  const saved = new Promise((resolve) => { resolveSave = resolve; });
  const fixture = targetPanelFixture(() => saved);
  fixture.context.PANEL_META.ram = { title: "RAM", box: {} };
  const first = fixture.context.receivePanelSetupTransfer(fixture.widget);
  const secondWidget = { ...fixture.widget, id: "ram" };
  const busy = await fixture.context.receivePanelSetupTransfer(secondWidget);
  assert.equal(busy.ok, false);
  assert.match(busy.message, /bereits eine Panel-Übertragung/);
  assert.equal(fixture.state.layout.ram, undefined);
  resolveSave(true);
  assert.equal((await first).ok, true);
  assert.equal((await fixture.context.receivePanelSetupTransfer(secondWidget)).ok, true);
});

test("a target refuses duplicate panels, insufficient space, and failed saves", async () => {
  let writes = 0;
  const duplicate = targetPanelFixture(async () => { writes++; });
  duplicate.state.layout.clock = { title: "Existing clock" };
  assert.equal((await duplicate.context.receivePanelSetupTransfer(duplicate.widget)).ok, false);
  assert.equal(duplicate.state.layout.clock.title, "Existing clock");
  assert.equal(writes, 0);

  const full = targetPanelFixture(async () => { writes++; }, null);
  assert.equal((await full.context.receivePanelSetupTransfer(full.widget)).ok, false);
  assert.equal(full.state.layout.clock, undefined);
  assert.equal(writes, 0);

  const failed = targetPanelFixture(async () => { throw new Error("target disk full"); });
  const result = await failed.context.receivePanelSetupTransfer(failed.widget);
  assert.equal(result.ok, false);
  assert.equal(result.uncertain, true);
  assert.match(result.message, /target disk full/);
  assert.equal(failed.state.layout.clock, undefined);
});

test("the main process accepts transfer receipts only from the destination and times out safely", async () => {
  const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
  const start = main.indexOf('ipcMain.handle("transfer-widget",');
  const end = main.indexOf("\nfunction showThemeStudio(", start);
  const ipcMain = new EventEmitter();
  let handler;
  ipcMain.handle = (_name, callback) => { handler = callback; };
  const target = new EventEmitter();
  let receiptId;
  target.isDestroyed = () => false;
  target.focus = () => {};
  target.webContents = { send: (_channel, _widget, id) => { receiptId = id; } };
  let expire;
  const context = {
    ipcMain, requireTrustedWindow() {}, windows: new Map([[2, target]]),
    crypto: { randomUUID: () => "receipt-1" },
    setTimeout: (callback) => { expire = callback; return 1; }, clearTimeout() {}
  };
  vm.runInNewContext(main.slice(start, end), context);
  let finished = false;
  const request = handler({}, { targetDisplayId: 2, widget: { type: "panel" }, confirmReceipt: true })
    .then((result) => { finished = true; return result; });
  ipcMain.emit("widget-transfer-receipt", { sender: {} }, { transferId: receiptId, ok: true });
  await Promise.resolve();
  assert.equal(finished, false);
  ipcMain.emit("widget-transfer-receipt", { sender: target.webContents }, { transferId: receiptId, ok: true });
  assert.equal((await request).ok, true);
  assert.equal(ipcMain.listenerCount("widget-transfer-receipt"), 0);

  const timedOut = handler({}, { targetDisplayId: 2, widget: { type: "panel" }, confirmReceipt: true });
  expire();
  const result = await timedOut;
  assert.equal(result.ok, false);
  assert.equal(result.uncertain, true);
  assert.equal(result.reason, "timeout");
  assert.equal(ipcMain.listenerCount("widget-transfer-receipt"), 0);
});

test("confirmed panel moves wait for the destination through the preload and main-process bridge", async () => {
  const ipcMain = new EventEmitter();
  let handler;
  ipcMain.handle = (_name, callback) => { handler = callback; };
  const target = new EventEmitter();
  target.isDestroyed = () => false;
  target.focus = () => {};
  const targetIpc = new EventEmitter();
  target.webContents = {
    send: (channel, ...args) => targetIpc.emit(channel, {}, ...args)
  };
  targetIpc.send = (channel, payload) => ipcMain.emit(channel, { sender: target.webContents }, payload);
  const sourceIpc = new EventEmitter();
  sourceIpc.invoke = (_channel, payload) => handler({}, payload);
  const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
  function bridge(ipcRenderer) {
    let api;
    vm.runInNewContext(preload, {
      require: () => ({ contextBridge: { exposeInMainWorld: (_name, value) => { api = value; } }, ipcRenderer, webUtils: {} }),
      process: { argv: [] }
    });
    return api;
  }
  const sourceApi = bridge(sourceIpc);
  const targetApi = bridge(targetIpc);
  const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
  const mainStart = main.indexOf('ipcMain.handle("transfer-widget",');
  const mainEnd = main.indexOf("\nfunction showThemeStudio(", mainStart);
  vm.runInNewContext(main.slice(mainStart, mainEnd), {
    ipcMain, requireTrustedWindow() {}, windows: new Map([[2, target]]),
    crypto: { randomUUID: () => "receipt-1" }, setTimeout, clearTimeout
  });
  let resolveTarget;
  const destination = targetPanelFixture(() => new Promise((resolve) => { resolveTarget = resolve; }));
  destination.context.window.edex = targetApi;
  const listenerStart = renderer.indexOf("  window.edex.onReceiveWidget((widget, transferId) => {");
  const listenerEnd = renderer.indexOf("\n  setupDesktopClickThrough(state.settings.desktopMouseMode);", listenerStart);
  vm.runInNewContext(renderer.slice(listenerStart, listenerEnd), destination.context);
  let sourceWrites = 0;
  const source = panelSetupFixture("clock", async (patch) => {
    sourceWrites++;
    return { settings: { clockDisplayMode: patch.clockDisplayMode } };
  }, {
    displays: [{ id: 2, label: "Monitor 2" }], noZoneSpace: true,
    transferWidget: sourceApi.transferWidget
  });
  source.controls.get("#panel-zone").value = "edge";
  source.controls.get("#panel-name").value = "New clock";
  const moved = source.save.click();
  // The themed confirmation is asynchronous. Let the accepted transfer reach the target.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(source.state.layout.clock.title, "New clock");
  assert.equal(destination.state.layout.clock.title, "New clock");
  assert.equal(sourceWrites, 0);
  resolveTarget(true);
  await moved;
  assert.equal(source.state.layout.clock, undefined);
  assert.equal(sourceWrites, 1);
  assert.equal(destination.state.layout.clock.title, "New clock");
  assert.deepEqual(source.events, ["edex:panel-setup-saved"]);
});

test("saved panel settings refresh other displays without overwriting an unfinished weather edit", () => {
  let onSettingsUpdated;
  let ramRefreshes = 0;
  let dockRefreshes = 0;
  let weatherRefreshes = 0;
  const buttons = ["used", "cached"].map((mode) => ({
    dataset: { ramGauge: mode },
    classList: { toggle: (_name, active) => { buttons.find((button) => button.dataset.ramGauge === mode).active = active; } }
  }));
  const input = { value: "Berlin" };
  const weather = {
    querySelector: (selector) => selector === "[data-weather-location]"
      ? input : { click: () => { weatherRefreshes++; } }
  };
  const host = {};
  const state = {
    settings: { locale: "de", ramGaugeMode: "used", taskDockTileSize: "standard", weatherLocation: "Berlin" },
    themeName: "tron", themes: ["tron"]
  };
  const noop = () => {};
  const context = {
    state,
    document: {
      documentElement: { dataset: {} },
      querySelector: (selector) => selector === ".weather-root" ? weather : selector === "[data-task-dock-items]" ? host : null,
      querySelectorAll: () => buttons
    },
    window: {
      edex: { onSettingsUpdated: (handler) => { onSettingsUpdated = handler; } },
      edexMonitorLayout: require("../src/renderer/monitor-layout-settings"),
      edexI18n: { setLocale: noop },
      edexEffects: { refreshMem: async () => { ramRefreshes++; } }
    },
    gridSize: () => 32, settingsGridSize: () => 32, clockScale: () => 1,
    layoutMode: () => "2k", displayUiScale: () => 1,
    ramGaugeMode: () => state.settings.ramGaugeMode,
    applyTaskDockSizing: (value) => { assert.equal(value, host); dockRefreshes++; },
    applyTheme: noop, applyTerminalTheme: noop, applyUiMetrics: noop, applyClockMetrics: noop,
    applyRainMetrics: noop, updateDisplayChip: noop, renderClock: noop,
    snapAllLayoutToGrid: noop, rebuildWorkspace: noop, console
  };
  const start = renderer.indexOf("  window.edex.onSettingsUpdated((payload) => {");
  const end = renderer.indexOf("\n\n  window.edex.onReceiveWidget", start);
  vm.runInNewContext(renderer.slice(start, end), context);
  onSettingsUpdated({
    settings: { ...state.settings, ramGaugeMode: "cached", taskDockTileSize: "large", weatherLocation: "Hamburg" }
  });
  assert.equal(context.document.documentElement.dataset.ramGaugeMode, "cached");
  assert.deepEqual(buttons.map((button) => button.active), [false, true]);
  assert.equal(ramRefreshes, 1);
  assert.equal(dockRefreshes, 1);
  assert.equal(input.value, "Hamburg");
  assert.equal(weatherRefreshes, 1);

  input.value = "Leipzig";
  onSettingsUpdated({ settings: { ...state.settings, weatherLocation: "Cologne" } });
  assert.equal(input.value, "Leipzig");
  assert.equal(weatherRefreshes, 1);
  assert.equal(ramRefreshes, 1);
  assert.equal(dockRefreshes, 1);
});

test("folder panel font scale belongs to the folder card, not a phantom layout panel", async () => {
  let saved;
  const fixture = panelSetupFixture("path", async (patch) => {
    saved = JSON.parse(JSON.stringify(patch));
    return { settings: {} };
  });
  fixture.controls.get("#panel-font-scale").value = "1.4";
  await fixture.save.click();
  assert.equal(saved.displayLayout.pathCards[0].fontScale, 1.4);
  assert.equal(saved.displayLayout.layout.path, undefined);
  assert.equal(fixture.card.fontScale, 1.4);
});

 test("clock picker and HEX field synchronize and save the selected color", async () => {
  const patches = [];
  const fixture = panelSetupFixture("clock", async patch => { patches.push(patch); return {settings: patch}; });
  const picker = fixture.controls.get("#panel-clock-led"), hex = fixture.controls.get("#panel-clock-led-hex");
  picker.value = "#ff4242"; picker.emit("input");
  assert.equal(hex.value, "#ff4242");
  hex.value = "#ABCD12"; hex.emit("input");
  assert.equal(picker.value, "#ABCD12");
  picker.value = "#13aa22"; picker.emit("change");
  await fixture.save.click();
  assert.equal(patches[0].clockLedColor, "#13aa22");
});

test("panel setup navigation displays one section and reveals hidden tour controls without losing drafts", () => {
  const begin = renderer.indexOf("function attachPanelSetupNavigation(");
  const end = renderer.indexOf("\nfunction attachPanelSetupWorkspace(", begin);
  const sandbox = {};
  require("node:vm").runInNewContext(renderer.slice(begin, end), sandbox);
  const keys = ["general", "appearance", "options", "help"];
  const viewBody = { scrollTop: 0 };
  const sections = keys.map(key => ({ dataset: { panelSetupSection: key }, hidden: false }));
  const buttons = keys.map(key => {
    const attrs = new Map(), handlers = new Map();
    return {
      dataset: { panelSetupNav: key }, classList: { toggle() {} }, attrs, handlers,
      setAttribute: (name, value) => attrs.set(name, value),
      removeAttribute: name => attrs.delete(name),
      addEventListener: (name, fn) => handlers.set(name, fn),
      click: () => handlers.get("click")(),
      focus() {}
    };
  });
  const modal = {
    querySelector: () => viewBody,
    querySelectorAll: selector => selector === "[data-panel-setup-nav]" ? buttons : sections
  };
  sandbox.attachPanelSetupNavigation(modal);
  assert.deepEqual(sections.map(section => section.hidden), [false, true, true, true]);
  viewBody.scrollTop = 90;
  buttons[1].click();
  assert.equal(viewBody.scrollTop, 0);
  assert.equal(buttons[1].attrs.get("aria-current"), "page");
  const input = { value: "draft", closest: () => sections[2] };
  modal.__revealPanelSetupControl(input);
  assert.deepEqual(sections.map(section => section.hidden), [true, true, false, true]);
  assert.equal(input.value, "draft");
  buttons[2].handlers.get("keydown")({ key: "Home", preventDefault() {} });
  assert.equal(sections[0].hidden, false);
});
