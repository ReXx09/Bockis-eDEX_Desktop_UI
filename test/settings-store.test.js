const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadSettings, saveSettings } = require("../lib/settings-store");
const { applyAction } = require("../lib/quick-launch");

test("Panel switches preserve saved monitor layouts and normalize retired or invalid IDs", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-panel-types-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(loadSettings(dir).disabledPanels, []);
  const displayLayouts = { "12": { layout: { terminal: { x: 14, y: 22, w: 30, h: 33, minimized: true } } } };
  saveSettings(dir, { displayLayouts, disabledPanels: ["terminal", "terminal", "sysinfo", "invalid!"] });
  assert.deepEqual(loadSettings(dir).disabledPanels, ["terminal"]);
  saveSettings(dir, { disabledPanels: [] });
  assert.deepEqual(loadSettings(dir).disabledPanels, []);
  assert.deepEqual(loadSettings(dir).displayLayouts["12"].layout.terminal, displayLayouts["12"].layout.terminal);
});

test("Quick Launch stores local paths and HTTP links and reorders entries within their group", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-quick-launch-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let entries = applyAction([], { type: "add", target: "C:\\Games\\Steam.lnk", group: "Games" });
  entries = applyAction(entries, { type: "add", target: "https://example.com/", group: "Web" });
  entries = applyAction(entries, { type: "add", target: "\\\\NAS\\Share\\Games", group: "Games" });
  entries = applyAction(entries, { type: "move", id: entries[2].id, direction: -1 });
  saveSettings(dir, { quickLaunchEntries: entries });
  assert.deepEqual(loadSettings(dir).quickLaunchEntries.map(entry => entry.name), ["Games", "example.com", "Steam"]);
  assert.equal(applyAction(entries, { type: "remove", id: entries[0].id }).length, 2);
  const edited = applyAction(entries, { type: "edit", id: entries[0].id, name: "Library", group: "Files" });
  assert.equal(edited[0].name, "Library");
  assert.equal(edited[0].group, "Files");
  assert.equal(edited[0].target, entries[0].target);
  for (const target of ["javascript:alert(1)", "shell:AppsFolder", "C:relative.exe", "https://user:pass@example.com/"]) {
    assert.throws(() => applyAction(entries, { type: "add", target }), /Schnellstartziel/);
  }
});

test("Preserves analog clock mode when saving unrelated settings", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  saveSettings(dir, { clockDisplayMode: "analog" });
  saveSettings(dir, { wallpaper: "grid" });

  assert.equal(loadSettings(dir).clockDisplayMode, "analog");
});

test("Persists supported digital clock views and normalizes unknown values", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-clock-view-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  saveSettings(dir, { clockDigitalView: "segment" });
  assert.equal(loadSettings(dir).clockDigitalView, "segment");
  saveSettings(dir, { clockDigitalView: "unknown" });
  assert.equal(loadSettings(dir).clockDigitalView, "segment");
});

test("Persists and clamps panel menu dimensions", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-panel-menu-size-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  saveSettings(dir, { panelMenuWidth: 900, panelMenuHeight: 100 });
  assert.equal(loadSettings(dir).panelMenuWidth, 640);
  assert.equal(loadSettings(dir).panelMenuHeight, 240);
});

test("Persists and clamps the external preview dimensions", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-preview-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  saveSettings(dir, { previewModalWidth: 1200, previewModalHeight: 200 });
  const settings = loadSettings(dir);
  assert.equal(settings.previewModalWidth, 900);
  assert.equal(settings.previewModalHeight, 360);
});

test("Persists unique theme favorites", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-theme-favorites-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  saveSettings(dir, { favoriteThemes: [" tron ", "apollo", "tron", ""] });
  assert.deepEqual(loadSettings(dir).favoriteThemes, ["tron", "apollo"]);
});

test("Migrates legacy Windows color modes to independent features", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "organizer-settings.json");

  fs.writeFileSync(file, JSON.stringify({ windowsColorMode: "strong" }));
  assert.deepEqual(loadSettings(dir).windowsThemeFeatures, {
    accentColor: true,
    appsDarkMode: true,
    systemDarkMode: true,
    startTaskbarAccent: true,
    windowTitleAccent: true,
    transparencyEffects: false,
    taskbarAlignment: false,
    taskbarSize: false
  });
  saveSettings(dir, { windowsThemeFeatures: { accentColor: false, appsDarkMode: true } });
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(saved.windowsThemeFeatures, {
    accentColor: false,
    appsDarkMode: true,
    systemDarkMode: false,
    startTaskbarAccent: false,
    windowTitleAccent: false,
    transparencyEffects: false,
    taskbarAlignment: false,
    taskbarSize: false
  });
  assert.equal("windowsColorMode" in saved, false);
});

test("Quarantines corrupt settings and leaves Windows theme changes disabled by default", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-settings-corrupt-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "organizer-settings.json");
  fs.writeFileSync(file, "{invalid json");

  const originalError = console.error;
  console.error = () => {};
  let settings;
  try {
    settings = loadSettings(dir);
  } finally {
    console.error = originalError;
  }

  assert.equal(fs.existsSync(file), false);
  const quarantine = fs.readdirSync(dir).find((name) => name.startsWith("organizer-settings.json.corrupt-"));
  assert.ok(quarantine);
  assert.equal(fs.readFileSync(path.join(dir, quarantine), "utf8"), "{invalid json");
  assert.deepEqual(settings.windowsThemeFeatures, {
    accentColor: false,
    appsDarkMode: false,
    systemDarkMode: false,
    startTaskbarAccent: false,
    windowTitleAccent: false,
    transparencyEffects: false,
    taskbarAlignment: false,
    taskbarSize: false
  });
});

test("Persists normalized per-display desktop and Windows options", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-desktop-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  saveSettings(dir, {
    displayWallpapers: { "1234": "gradient", "bad/id": "grid", "7": "../invalid" },
    desktopSyncAcrossDisplays: false,
    desktopIconPack: "mono",
    desktopCursorPack: "precision",
    panelOpacity: 20,
    contrastMode: "high",
    windowsTaskbarAlignment: "left",
    windowsTaskbarSize: "large"
  });
  const settings = loadSettings(dir);
  assert.deepEqual(settings.displayWallpapers, { "1234": "gradient" });
  assert.equal(settings.desktopSyncAcrossDisplays, false);
  assert.equal(settings.desktopIconPack, "mono");
  assert.equal(settings.desktopCursorPack, "precision");
  assert.equal(settings.panelOpacity, 50);
  assert.equal(settings.contrastMode, "high");
  assert.equal(settings.windowsTaskbarAlignment, "left");
  assert.equal(settings.windowsTaskbarSize, "large");
});

test("Persists and validates task-panel sizing options", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-taskdock-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  assert.equal(loadSettings(dir).taskDockAutoGrow, true);
  saveSettings(dir, {
    taskDockAutoGrow: false,
    taskDockMaxWidth: 120,
    taskDockTileSize: "large",
    taskDockShowLabels: false
  });

  const settings = loadSettings(dir);
  assert.equal(settings.taskDockAutoGrow, false);
  assert.equal(settings.taskDockMaxWidth, 100);
  assert.equal(settings.taskDockTileSize, "large");
  assert.equal(settings.taskDockShowLabels, false);
});

test("Ignores the legacy HWiNFO CSV setting", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-hwinfo-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const selectedLog = path.join(dir, "hwinfo-sensors.csv");
  saveSettings(dir, { hwinfoLogPath: selectedLog });

  assert.equal("hwinfoLogPath" in loadSettings(dir), false);
});

test("Persists and normalizes the weather location", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-weather-settings-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  assert.equal(loadSettings(dir).weatherLocation, "Berlin");
  saveSettings(dir, { weatherLocation: "  Traunreut  " });
  assert.equal(loadSettings(dir).weatherLocation, "Traunreut");

  saveSettings(dir, { weatherLocation: " " });
  assert.equal(loadSettings(dir).weatherLocation, "Traunreut");
});

test("Normal saves never refresh an original preset, even with a legacy refresh flag", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-preset-test-"));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const preset = { name:"Desktop", createdAt:"old", settings:{theme:"tron",gridSize:32}, layout:{layout:{}}, displayLayouts:{"1":{layout:{}}} };
  saveSettings(dir,{presets:[preset],startupPreset:"Desktop",startupPresetMode:"preset"});
  const saved = saveSettings(dir,{theme:"blade",gridSize:64,refreshStartupPreset:"Desktop",displayLayoutPatch:{displayId:1,layout:{layout:{clock:{x:10}}}}});
  assert.deepEqual(saved.presets,[preset]);
  assert.equal(saved.theme,"blade");
  assert.equal(saved.gridSize,64);
  assert.equal(Object.hasOwn(saved,"refreshStartupPreset"),false);
  assert.deepEqual(loadSettings(dir).presets,[preset]);
});
