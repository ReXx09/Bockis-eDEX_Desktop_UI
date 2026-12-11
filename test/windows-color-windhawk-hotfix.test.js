"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { FEATURES, windowsAccentPalette, windowsAccentDword } = require("../lib/windows-theme-manager");
const { createWindowsThemeRegistryStore, entryId } = require("../lib/windows-theme-registry");
const { MODS, normalizeSimplePreferences, stylesForTheme, createWindhawkColorSync } = require("../lib/windhawk-color-sync");
const project = path.join(__dirname, "..");
function tmp(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-hotfix-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}
function fakeRegistry() {
  const map = new Map();
  return {
    map,
    adapter: {
      async read(key, name) { return map.get(entryId(key, name)) || { exists: false }; },
      async write(key, name, data, type = "REG_DWORD") {
        map.set(entryId(key, name), { exists: true, type, data: Array.isArray(data) ? [...data] : data });
        return true;
      },
      async remove(key, name) { map.delete(entryId(key, name)); return true; }
    }
  };
}

test("AccentPalette stores RGB rather than swapped BGRA and avoids Windows-managed ColorizationColor", () => {
  const rgb = { r: 0x41, g: 0xd9, b: 0xff };
  assert.deepEqual(windowsAccentPalette(rgb).slice(12, 16), [0x41, 0xd9, 0xff, 0]);
  assert.equal(windowsAccentDword(rgb), 0xffffd941);
  assert.equal(FEATURES.accentColor.values.some((entry) => entry.name === "ColorizationColor"), false);
  assert.equal(windowsAccentPalette(rgb).length, 32);
});

test("AccentPalette orders light shades before and dark shades after the Windows accent slot", () => {
  const palette = windowsAccentPalette({ r: 56, g: 101, b: 204 });
  const brightness = [0, 1, 2, 3, 4, 5, 6].map((slot) => palette.slice(slot * 4, slot * 4 + 3).reduce((sum, value) => sum + value, 0));
  assert.deepEqual(palette.slice(12, 16), [56, 101, 204, 0]);
  for (let slot = 1; slot < brightness.length; slot += 1) assert.ok(brightness[slot] < brightness[slot - 1], `slot ${slot} must be darker`);
  assert.deepEqual(windowsAccentPalette({ r: 255, g: 0, b: 0 }).slice(8, 12), [255, 51, 51, 0], "light shades of saturated colors stay lighter");
});

test("Windows theme changes broadcast ImmersiveColorSet once per burst", () => {
  const { BROADCAST_SCRIPT, createWindowsThemeNotifier, encodedBroadcastScript } = require("../lib/windows-theme-notify");
  const spawned = [];
  let scheduled = null;
  const notify = createWindowsThemeNotifier({
    platform: "win32",
    spawnProcess: (file, args) => { spawned.push({ file, args }); return { on() {} }; },
    schedule: (callback) => { scheduled = callback; return 1; },
    cancel: () => { scheduled = null; }
  });
  assert.equal(notify(), true);
  assert.equal(notify(), true);
  assert.equal(spawned.length, 0);
  scheduled();
  assert.deepEqual(spawned.map((entry) => entry.file), ["rundll32.exe", "powershell.exe"]);
  assert.equal(spawned[1].args.at(-1), encodedBroadcastScript());
  assert.match(BROADCAST_SCRIPT, /'ImmersiveColorSet'/);
  assert.match(BROADCAST_SCRIPT, /SendMessageTimeout\(\[IntPtr\]0xffff, 0x1A/);
  assert.equal(createWindowsThemeNotifier({ platform: "linux", spawnProcess: () => assert.fail("no spawn") })(), false);
  const main = fs.readFileSync(path.join(project, "main.js"), "utf8");
  assert.doesNotMatch(main, /UpdatePerUserSystemParameters/, "all Windows theme writes use the shared notifier");
});

test("15s preview restores the immediately previous active theme, not the original saved Windows baseline", async (t) => {
  const { adapter, map } = fakeRegistry();
  const file = path.join(tmp(t), "windows-theme-backup.json");
  const entry = FEATURES.windowTitleAccent.values[0];
  const id = entryId(entry.key, entry.name);
  const value = (data) => ({ exists: true, type: "REG_DWORD", data });
  const store = createWindowsThemeRegistryStore(adapter);
  map.set(id, value(0)); // pre-BOCKIS original
  await store.apply(file, [entry], { [id]: value(100) }); // active BOCKIS state
  assert.equal(map.get(id).data, 100);
  await store.preview(file, [entry], { [id]: value(200) }); // transient color
  assert.equal(map.get(id).data, 200);
  assert.ok(fs.existsSync(file + ".preview.json"));
  // Simulate app crash and restart with a new instance sharing its registry and disk.
  const restarted = createWindowsThemeRegistryStore(adapter);
  assert.equal(await restarted.recoverPreview(file), true);
  assert.equal(map.get(id).data, 100, "the active color must return, not the historical baseline");
  assert.equal(fs.existsSync(file + ".preview.json"), false);
  assert.equal(JSON.parse(fs.readFileSync(file)).entries[id].data, 0, "long-lived backup remains unchanged");
  assert.equal(await restarted.restore(file, [entry]), true);
  assert.equal(map.get(id).data, 0, "explicit baseline restore still works");
});

test("Preview automatically reverts before another regular operation and never mutates baseline backup", async (t) => {
  const { adapter, map } = fakeRegistry();
  const file = path.join(tmp(t), "backup.json");
  const entry = FEATURES.windowTitleAccent.values[0];
  const id = entryId(entry.key, entry.name);
  const value = (data) => ({ exists: true, type: "REG_DWORD", data });
  const store = createWindowsThemeRegistryStore(adapter);
  map.set(id, value(3));
  await store.preview(file, [entry], { [id]: value(5) });
  assert.equal(fs.existsSync(file), false);
  await store.apply(file, [entry], { [id]: value(7) });
  assert.equal(map.get(id).data, 7);
  assert.equal(fs.existsSync(file + ".preview.json"), false);
  assert.equal(JSON.parse(fs.readFileSync(file)).entries[id].data, 3);
});

test("Malformed preview journal stays present and prevents unsafe writes", async (t) => {
  const { adapter, map } = fakeRegistry();
  const file = path.join(tmp(t), "backup.json");
  const entry = FEATURES.windowTitleAccent.values[0];
  const id = entryId(entry.key, entry.name);
  map.set(id, { exists: true, type: "REG_DWORD", data: 17 });
  fs.writeFileSync(file + ".preview.json", '{"version":1,"previous":{"unknown": {"key":"HKCU\\\\NotAllowed", "name":"X"}}}');
  const store = createWindowsThemeRegistryStore(adapter);
  await assert.rejects(store.apply(file, [entry], { [id]: { exists: true, type: "REG_DWORD", data: 44 } }), /nicht erlaubten Registry-Wert/);
  assert.equal(map.get(id).data, 17);
  assert.ok(fs.existsSync(file + ".preview.json"));
});

test("Windhawk simple editor accepts only three known mods and hex colors", () => {
  const ids = Object.keys(MODS);
  assert.equal(ids.length, 3);
  const prefs = normalizeSimplePreferences({ [ids[0]]: { mode: "custom", accent: "#ff00aa", background: "#101010", text: "#eeeeee" }, "untrusted-mod": { mode: "custom" } });
  assert.deepEqual(Object.keys(prefs), ids);
  assert.equal(prefs[ids[0]].accent, "#ff00aa");
  assert.throws(() => normalizeSimplePreferences({ [ids[0]]: { mode: "custom", accent: "blue" } }), /HEX/);
  assert.throws(() => normalizeSimplePreferences({ [ids[0]]: { mode: "exec" } }), /Farbmodus/);
  const palette = stylesForTheme({ colors: { r: 100, g: 120, b: 140, black: "#000000", light_black: "#101010", text: "#eeeeee" } }, prefs);
  assert.ok(palette.styles[ids[0]].some((row) => row.styles.some((style) => style === "Fill=#ff00aa")));
  assert.ok(palette.styles[ids[1]].some((row) => row.styles.some((style) => style === "BorderBrush=#64788c")), "other mods follow original eDEX theme");
});

test("Windhawk editor changes only owned appended color rules and restores user rules on disable", async (t) => {
  const file = path.join(tmp(t), "windhawk-state.json");
  const mods = Object.fromEntries(Object.keys(MODS).map((id) => [id, {
    theme: "Personal preset",
    "controlStyles[0].target": "TextBlock#MyOwnRule",
    "controlStyles[0].styles[0]": "Foreground=Orange"
  }]));
  const copy = JSON.parse(JSON.stringify(mods));
  const adapter = {
    identity: "example-cli", scope: async () => "user-scope", show: async () => {},
    read: async (id) => ({ ...mods[id] }),
    set: async (id, values) => {
      const changes = Object.entries(values).map(([key, value]) => ({ key, previousValue: Object.hasOwn(mods[id], key) ? mods[id][key] : null, value }));
      Object.assign(mods[id], values); return changes;
    },
    write: async (id, next, dryRun) => {
      if (dryRun) return [];
      const changes = [...new Set([...Object.keys(mods[id]), ...Object.keys(next)])].flatMap((key) => {
        const previousValue = Object.hasOwn(mods[id], key) ? mods[id][key] : null;
        const value = Object.hasOwn(next, key) ? next[key] : null;
        return previousValue === value ? [] : [{ key, previousValue, value }];
      });
      mods[id] = { ...next };
      return changes;
    }
  };
  const sync = createWindhawkColorSync({ stateFile: file, getAdapter: async () => adapter });
  const theme = { colors: { r: 65, g: 217, b: 255, black: "#000000", light_black: "#05080d", text: "#ffffff" } };
  const prefs = { "windows-11-taskbar-styler": { mode: "custom", accent: "#cc4499", background: "#111111", text: "#eeeeee" } };
  await assert.rejects(sync.configure(prefs, theme), /Aktiviere zuerst/);
  await sync.enable(theme);
  await sync.configure(prefs, theme);
  assert.equal(sync.status().preferences["windows-11-taskbar-styler"].accent, "#cc4499");
  assert.equal(mods["windows-11-taskbar-styler"]["controlStyles[2].styles[0]"], "Fill=#cc4499");
  for (const id of Object.keys(MODS)) {
    assert.equal(mods[id]["controlStyles[0].target"], copy[id]["controlStyles[0].target"]);
    assert.equal(mods[id]["controlStyles[0].styles[0]"], copy[id]["controlStyles[0].styles[0]"]);
  }
  await sync.restore(true);
  for (const id of Object.keys(MODS)) assert.deepEqual(mods[id], copy[id]);
});

test("Native mod launch and simple settings IPC are fixed allowlists and require consent", () => {
  const main = fs.readFileSync(path.join(project, "main.js"), "utf8");
  const preload = fs.readFileSync(path.join(project, "preload.js"), "utf8");
  const ui = fs.readFileSync(path.join(project, "src/windows-style-workspace.js"), "utf8");
  assert.match(main, /theme-studio-windhawk-simple-colors/);
  assert.match(main, /payload\?\.confirmed !== true/);
  assert.match(main, /!allowed\.includes\(modId\)/);
  assert.match(preload, /themeStudioWindhawkSimpleColors/);
  assert.match(ui, /data-id="windhawk-simple-editor"/);
  assert.match(ui, /data-act="windhawk-simple-save"/);
});
