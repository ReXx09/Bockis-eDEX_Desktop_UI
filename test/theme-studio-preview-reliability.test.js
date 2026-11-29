"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createThemePreviewQueue } = require("../src/theme-preview-queue");
const { createStore } = require("../lib/theme-studio-store");
const { configureThemeStore, resolveDisplayedThemeName } = require("../lib/themes");

const sources = path.join(__dirname, "..");

test("Studio selects the actual startup-preset theme instead of stale base settings", () => {
  const userDir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "bockis-preview-"));
  const store = createStore(userDir, path.join(sources, "assets/themes"));
  try {
    store.save("blade-rexx", { colors: { r: 15, g: 20, b: 25 } });
    configureThemeStore(store);
    const settings = { theme: "blade", startupPreset: "Gaming", presets: [
      { name: "Gaming", settings: { theme: "blade-rexx" } },
      { name: "Other", settings: { theme: "tron" } }
    ] };
    assert.equal(resolveDisplayedThemeName(settings), "blade-rexx");
    assert.equal(resolveDisplayedThemeName({ ...settings, startupPreset: "Other" }), "tron");
    assert.equal(resolveDisplayedThemeName({ ...settings, startupPreset: "nonexistent" }), "blade");
    assert.equal(resolveDisplayedThemeName({ ...settings, presets: [{ name: "Gaming", settings: { theme: "deleted" } }] }), "tron");
    assert.equal(resolveDisplayedThemeName({ theme: "blade" }), "blade");
  } finally {
    configureThemeStore(null);
    fs.rmSync(userDir, { recursive: true, force: true });
  }
});

test("Rapid preview then reset serializes operations and restores the desktop last", async () => {
  const log = [];
  let release;
  const first = new Promise((resolve) => { release = resolve; });
  const queue = createThemePreviewQueue(async (draft) => {
    log.push(`preview:${draft.value}`);
    if (draft.value === "red") await first;
  }, async () => { log.push("reset"); });
  const red = queue.preview({ value: "red" });
  await Promise.resolve();
  const reset = queue.reset();
  const stale = queue.preview({ value: "cyan" });
  release();
  await Promise.all([red, reset, stale]);
  assert.deepEqual(log, ["preview:red", "reset", "preview:cyan"]);
  await queue.reset();
  assert.equal(log.at(-1), "reset");
});

test("Queued stale previews are skipped and inputs are snapshotted at enqueue time", async () => {
  const log = [];
  let release;
  const blocker = new Promise((resolve) => { release = resolve; });
  const queue = createThemePreviewQueue(async (draft) => {
    log.push(draft.value);
    if (draft.value === "first") await blocker;
  }, async () => { log.push("reset"); });
  const one = queue.preview({ value: "first" });
  await Promise.resolve();
  const mutable = { value: "stale" };
  const two = queue.preview(mutable);
  mutable.value = "mutated";
  const reset = queue.reset();
  release();
  await Promise.all([one, two, reset]);
  assert.deepEqual(log, ["first", "reset"]);
});

test("Closing a Studio invalidates pending previews, resets, and rejects future updates", async () => {
  const log = [];
  const queue = createThemePreviewQueue(async (theme) => { log.push(theme.id); }, async () => { log.push("reset"); });
  const pending = queue.preview({ id: "stale" });
  const closing = queue.dispose();
  await Promise.all([pending, closing]);
  assert.deepEqual(log, ["reset"]);
  assert.equal(await queue.preview({ id: "later" }), false);
  await queue.reset();
  assert.deepEqual(log, ["reset", "reset"]);
});

test("An IPC failure does not permanently block a later reset", async () => {
  const calls = [];
  const queue = createThemePreviewQueue(async () => { throw new Error("IPC unavailable"); }, async () => { calls.push("reset"); });
  await assert.rejects(() => queue.preview({}), /IPC unavailable/);
  await queue.reset();
  assert.deepEqual(calls, ["reset"]);
});

test("Preview ownership prevents another Studio from resetting the active preview", () => {
  const main = fs.readFileSync(path.join(sources, "main.js"), "utf8");
  const start = main.indexOf('ipcMain.handle("theme-studio-preview",');
  const end = main.indexOf('ipcMain.handle("theme-studio-activate",', start);
  assert.ok(start > 0 && end > start);
  const handlers = new Map();
  const events = [];
  const ctx = {
    activeThemePreviewOwnerId: null,
    ipcMain: { handle(name, fn) { handlers.set(name, fn); } },
    requireTrustedWindow: () => ({}),
    themeStudioStore: { normalizeTheme: (theme) => theme },
    broadcast: (channel, payload) => events.push([channel, payload])
  };
  vm.runInNewContext(main.slice(start, end), ctx);
  assert.equal(handlers.get("theme-studio-preview")({ sender: { id: 1 } }, { colors: { r: 255 } }), true);
  assert.equal(handlers.get("theme-studio-preview")({ sender: { id: 2 } }, { colors: { r: 0 } }), true);
  assert.equal(handlers.get("theme-studio-preview-reset")({ sender: { id: 1 } }), false);
  assert.equal(events.length, 2);
  assert.equal(handlers.get("theme-studio-preview-reset")({ sender: { id: 2 } }), true);
  assert.equal(events.at(-1)[0], "theme-preview-reset");
});

test("Both embedded and standalone Studio include the preview queue script", () => {
  for (const entry of ["src/index.html", "src/theme-studio.html"]) {
    const source = fs.readFileSync(path.join(sources, entry), "utf8");
    assert.match(source, /<script src="theme-preview-queue\.js"><\/script>[\s\S]*<script src="theme-studio\.js"><\/script>/);
  }
  const studio = fs.readFileSync(path.join(sources, "src/theme-studio.js"), "utf8");
  assert.match(studio, /activeDesktopThemeName = \(embedded && runtimeThemeName/);
  assert.match(studio, /await resetDesktopPreview\(\);\s*theme = await api\(\)\.themeStudioLoad\(name\)/);
});

test("Activating a theme updates a conflicting startup preset so the theme survives restart", () => {
  const main = fs.readFileSync(path.join(sources, "main.js"), "utf8");
  const start = main.indexOf('ipcMain.handle("theme-studio-activate",');
  const end = main.indexOf('ipcMain.handle("get-theme",', start);
  assert.ok(start > 0 && end > start);
  const handlers = new Map();
  const events = [];
  const context = {
    activeThemePreviewOwnerId: 2,
    ipcMain: { handle(name, fn) { handlers.set(name, fn); } },
    requireTrustedWindow: () => ({}),
    resolveThemeName: (name) => name,
    themeStudioStore: { recordActivityWarning: () => "" },
    settings: { theme: "blade", startupPreset: "Work", presets: [
      { name: "Work", settings: { theme: "blade", gridSize: 40 }, layout: { widgets: [] } },
      { name: "Other", settings: { theme: "tron" } }
    ] },
    app: { getPath: () => "/unused" },
    saveSettings: (_path, patch) => ({ ...context.settings, ...patch }),
    loadTheme: (name) => ({ name }),
    listDisplays: () => [],
    broadcast: (...args) => events.push(args),
    scheduleWallpaper: () => {}
  };
  vm.runInNewContext(main.slice(start, end), context);
  const result = handlers.get("theme-studio-activate")({}, "blade-rexx");
  assert.equal(result.settings.theme, "blade-rexx");
  assert.equal(result.settings.presets[0].settings.theme, "blade-rexx");
  assert.equal(result.settings.presets[0].settings.gridSize, 40);
  assert.equal(result.settings.presets[1].settings.theme, "tron");
  assert.equal(result.settings.presets[0].layout.widgets.length, 0);
  assert.equal(context.activeThemePreviewOwnerId, null);
  assert.equal(events.at(-1)[0], "settings-updated");
});

test("User can load the actual visible desktop palette without silently saving it", async () => {
  const studio = fs.readFileSync(path.join(sources, "src/theme-studio.js"), "utf8");
  const start = studio.indexOf('      if (action === "use-desktop-theme") {');
  const end = studio.indexOf('      if (action === "preview") {', start);
  assert.ok(start > 0 && end > start);
  let resets = 0;
  let refreshes = 0;
  let saved = false;
  const context = {
    currentRuntimeTheme: { colors: { r: 200, g: 40, b: 80 }, cssvars: { font_main: "Rajdhani" } },
    activeDesktopThemeName: "blade-rexx",
    selected: "blade-rexx",
    theme: { colors: { r: 0, g: 234, b: 255 } },
    themeDropdown: { value: "blade-rexx" },
    importedDesktop: null,
    confirmDiscardDraft: () => true,
    resetDesktopPreview: async () => { resets++; },
    get: () => ({ value: "" }),
    refreshInputs: () => { refreshes++; },
    previewText: (key) => key,
    status: () => {},
    api: () => ({ themeStudioSave: () => { saved = true; } })
  };
  vm.runInNewContext(`async function selectDesktop() { const action = "use-desktop-theme"; ${studio.slice(start, end)} }`, context);
  await context.selectDesktop();
  assert.equal(resets, 1);
  assert.equal(refreshes, 1);
  assert.equal(context.theme.colors.r, 200);
  assert.equal(context.theme.cssvars.font_main, "Rajdhani");
  assert.equal(context.selected, "blade-rexx");
  assert.equal(saved, false);
});
