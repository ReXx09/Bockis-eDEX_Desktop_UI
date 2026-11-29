const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const {
  PILOT_MODS,
  WINDHAWK_STABLE_VERSION,
  assessWindhawk,
  compareVersions,
  parseVersion,
  windhawkLink
} = require("../lib/windows-style-integration");
const {
  MODS,
  contrastRatio,
  createWindhawkBetaCli,
  createWindhawkColorSync,
  stylesForTheme
} = require("../lib/windhawk-color-sync");

test("Parses and compares supported Windhawk versions", () => {
  assert.deepEqual(parseVersion("v1.7.3"), [1, 7, 3]);
  assert.equal(compareVersions("1.8.0", WINDHAWK_STABLE_VERSION), 1);
  assert.equal(compareVersions("1.7.2", WINDHAWK_STABLE_VERSION), -1);
  assert.equal(compareVersions("2.0.0-alpha.8", WINDHAWK_STABLE_VERSION), 1);
  assert.equal(compareVersions("unknown", WINDHAWK_STABLE_VERSION), null);
});

test("Requires a stable Windhawk 1.x runtime and leaves pilot mods for manual management", () => {
  const missing = assessWindhawk("win32", null);
  assert.equal(missing.runtime, "missing");
  assert.ok(missing.mods.every((mod) => mod.status === "requires-windhawk"));

  const stable = assessWindhawk("win32", {
    version: "1.7.3",
    installLocation: "C:\\Windhawk",
    executableExists: true
  });
  assert.equal(stable.runtime, "compatible");
  assert.equal(stable.mods.length, 3);
  assert.ok(stable.mods.every((mod) => mod.status === "manual-verification-required"));

  const staleRegistryEntry = assessWindhawk("win32", { version: "1.7.3", executableExists: false });
  assert.equal(staleRegistryEntry.installed, false);
  assert.equal(staleRegistryEntry.runtime, "missing");

  const preview = assessWindhawk("win32", { version: "2.0.0-alpha.8", executableExists: true });
  assert.equal(preview.runtime, "incompatible");
  assert.ok(preview.mods.every((mod) => mod.status === "blocked-by-runtime"));

  assert.equal(assessWindhawk("linux", null).runtime, "unsupported-platform");
});

test("Only opens the known official Windhawk and pilot-mod pages", () => {
  assert.equal(windhawkLink("install"), "https://windhawk.net/");
  for (const mod of PILOT_MODS) assert.equal(windhawkLink(mod.id), mod.url);
  assert.throws(() => windhawkLink("https://example.invalid"), /Unbekannter Windhawk-Link/);
});

function temporaryDirectory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edex-windhawk-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function fakeWindhawk() {
  const mods = Object.fromEntries(Object.keys(MODS).map((id) => [id, {
    theme: "Custom",
    "controlStyles[0].target": "TextBlock#UserLabel",
    "controlStyles[0].styles[0]": "Foreground=Blue",
    "controlStyles[1].target": "",
    "controlStyles[1].styles[0]": "",
    "themeResourceVariables[0]": "UserColor=Blue"
  }]));
  const adapter = {
    identity: "test-installation",
    mods,
    writes: [],
    async show() {},
    async scope() { return "private-account"; },
    async read(id) { return { ...mods[id] }; },
    async set(id, values) {
      const changes = Object.entries(values).map(([key, value]) => ({
        key,
        previousValue: Object.hasOwn(mods[id], key) ? mods[id][key] : null,
        value
      }));
      Object.assign(mods[id], values);
      this.writes.push({ id, type: "set" });
      return changes;
    },
    async write(id, values, dryRun = false) {
      if (dryRun) return [];
      const keys = new Set([...Object.keys(mods[id]), ...Object.keys(values)]);
      const changes = [...keys].flatMap((key) => {
        const previousValue = Object.hasOwn(mods[id], key) ? mods[id][key] : null;
        const value = Object.hasOwn(values, key) ? values[key] : null;
        return previousValue === value ? [] : [{ key, previousValue, value }];
      });
      mods[id] = { ...values };
      this.writes.push({ id, type: "write" });
      return changes;
    }
  };
  return adapter;
}

const blade = { colors: { r: 204, g: 94, b: 55, black: "#000000", light_black: "#090b0a" } };
const blue = { colors: { r: 20, g: 119, b: 205, black: "#282a36", light_black: "#222430" } };

test("Optional color sync preserves unrelated user settings, updates the active theme, and restores owned styles", async (t) => {
  const stateFile = path.join(temporaryDirectory(t), "state.json");
  const adapter = fakeWindhawk();
  const originals = structuredClone(adapter.mods);
  let connections = 0;
  const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => { connections += 1; return adapter; } });

  assert.deepEqual(await sync.sync(blade), { enabled: false, contrastFallback: false });
  assert.equal(connections, 0);
  assert.deepEqual(await sync.enable(blade), { enabled: true, contrastFallback: false });
  assert.equal(sync.status().enabled, true);
  for (const id of Object.keys(MODS)) {
    assert.equal(adapter.mods[id].theme, "Custom");
    assert.equal(adapter.mods[id]["controlStyles[0].target"], "TextBlock#UserLabel");
    assert.equal(adapter.mods[id]["controlStyles[0].styles[0]"], "Foreground=Blue");
  }

  const taskbar = "windows-11-taskbar-styler";
  adapter.mods[taskbar].theme = "Changed by user";
  adapter.mods[taskbar]["controlStyles[0].styles[0]"] = "Foreground=Green";
  const changed = await sync.sync(blue);
  assert.equal(changed.contrastFallback, true);
  assert.equal(adapter.mods[taskbar]["controlStyles[1].styles[0]"], "Fill=#ffffff");
  await sync.restore(true);
  originals[taskbar].theme = "Changed by user";
  originals[taskbar]["controlStyles[0].styles[0]"] = "Foreground=Green";
  assert.deepEqual(adapter.mods, originals);
  assert.equal(fs.existsSync(stateFile), false);
});

test("User edits to managed or subsequently appended styles stop synchronization and are never restored over", async (t) => {
  for (const edit of [
    (settings) => { settings["controlStyles[1].styles[0]"] = "Fill=Purple"; },
    (settings) => { settings["controlStyles[9].target"] = "UserAdded"; }
  ]) {
    const stateFile = path.join(temporaryDirectory(t), "state.json");
    const adapter = fakeWindhawk();
    const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
    await sync.enable(blade);
    const taskbar = adapter.mods["windows-11-taskbar-styler"];
    const expected = { ...taskbar };
    edit(taskbar);
    const userEdited = { ...taskbar };
    await assert.rejects(sync.sync(blue), /außerhalb von eDEX geändert/);
    assert.deepEqual(taskbar, userEdited);
    assert.equal(sync.status().enabled, false);
    assert.deepEqual(sync.status().pendingMods, ["windows-11-taskbar-styler"]);

    adapter.mods["windows-11-taskbar-styler"] = expected;
    await sync.restore(true);
    assert.equal(fs.existsSync(stateFile), false);
  }
});

test("An interrupted write is journaled and can be restored after the CLI becomes available", async (t) => {
  const stateFile = path.join(temporaryDirectory(t), "state.json");
  const adapter = fakeWindhawk();
  const originals = structuredClone(adapter.mods);
  const set = adapter.set;
  const write = adapter.write;
  let failSet = true;
  let failRestore = true;
  adapter.set = async function (id, values) {
    const result = await set.call(this, id, values);
    if (failSet) { failSet = false; throw new Error("CLI interrupted"); }
    return result;
  };
  adapter.write = async function (id, values, dryRun) {
    if (!dryRun && failRestore) { failRestore = false; throw new Error("CLI unavailable"); }
    return write.call(this, id, values, dryRun);
  };
  const create = () => createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
  await assert.rejects(create().enable(blade), /CLI interrupted.*CLI unavailable/);
  assert.ok(fs.existsSync(stateFile));
  await create().restore(true);
  assert.deepEqual(adapter.mods, originals);
  assert.equal(fs.existsSync(stateFile), false);
});

test("A detected concurrent CLI write is recorded and prevents automatic overwrite on recovery", async (t) => {
  const stateFile = path.join(temporaryDirectory(t), "state.json");
  const adapter = fakeWindhawk();
  const original = { ...adapter.mods["windows-11-taskbar-styler"] };
  const set = adapter.set;
  adapter.set = async function (id, values) {
    const first = Object.keys(values)[0];
    this.mods[id][first] = "User change during CLI write";
    return set.call(this, id, values);
  };
  const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
  await assert.rejects(sync.enable(blade), /gleichzeitig geändert/);
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  const record = state.mods["windows-11-taskbar-styler"];
  assert.equal(record.conflict, true);
  assert.ok(record.observedChanges.some((item) => item.previousValue === "User change during CLI write"));
  const writes = adapter.writes.length;
  await assert.rejects(sync.restore(true), /manuell geprüft/);
  assert.equal(adapter.writes.length, writes);
  adapter.mods["windows-11-taskbar-styler"] = original;
  await sync.restore(true);
  assert.equal(adapter.writes.length, writes);
  assert.equal(fs.existsSync(stateFile), false);
});

test("A missing mod or a rejected restoration dry run cannot partially modify the other mods", async (t) => {
  for (const fail of ["show", "dry-run"]) {
    const stateFile = path.join(temporaryDirectory(t), "state.json");
    const adapter = fakeWindhawk();
    const show = adapter.show;
    const write = adapter.write;
    adapter.show = async function (id) {
      if (fail === "show" && id === "windows-11-start-menu-styler") throw new Error("Missing mod");
      return show.call(this, id);
    };
    adapter.write = async function (id, values, dryRun) {
      if (fail === "dry-run" && dryRun && id === "windows-11-start-menu-styler") throw new Error("Dry run rejected");
      return write.call(this, id, values, dryRun);
    };
    const original = structuredClone(adapter.mods);
    const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
    await assert.rejects(sync.enable(blade), /Missing mod|Dry run rejected/);
    assert.deepEqual(adapter.writes, []);
    assert.deepEqual(adapter.mods, original);
    assert.equal(fs.existsSync(stateFile), false);
  }
});

test("Recovery uses the recorded owned keys even when a later version changes the style layout", async (t) => {
  const stateFile = path.join(temporaryDirectory(t), "state.json");
  const adapter = fakeWindhawk();
  const original = structuredClone(adapter.mods);
  const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
  await sync.enable(blade);
  const id = "windows-11-taskbar-styler";
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  const key = "controlStyles[5].target";
  state.mods[id].owned.push(key);
  state.mods[id].applied[key] = "OldEDexStyle";
  adapter.mods[id][key] = "OldEDexStyle";
  fs.writeFileSync(stateFile, JSON.stringify(state));

  await sync.restore(true);
  assert.deepEqual(adapter.mods, original);
});

test("Recovery restores legacy journals created before owned keys were recorded", async (t) => {
  const stateFile = path.join(temporaryDirectory(t), "state.json");
  const adapter = fakeWindhawk();
  const original = structuredClone(adapter.mods);
  const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
  await sync.enable(blade);
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  for (const record of Object.values(state.mods)) delete record.owned;
  const interrupted = state.mods["windows-11-taskbar-styler"];
  interrupted.pending = interrupted.applied;
  interrupted.applied = { ...interrupted.original };
  fs.writeFileSync(stateFile, JSON.stringify(state));

  await sync.restore();
  assert.deepEqual(adapter.mods, original);
  assert.equal(sync.status().enabled, true);
  assert.deepEqual(sync.status().pendingMods, []);
});

test("Requires a private Windhawk configuration and refuses to restore into another account", async (t) => {
  const stateFile = path.join(temporaryDirectory(t), "state.json");
  const adapter = fakeWindhawk();
  let privateScope = false;
  adapter.scope = async () => {
    if (!privateScope) throw new Error("Eigene Benutzerkonfiguration erforderlich");
    return privateScope;
  };
  const sync = createWindhawkColorSync({ stateFile, getAdapter: async () => adapter });
  await assert.rejects(sync.enable(blade), /Benutzerkonfiguration/);
  assert.deepEqual(adapter.writes, []);
  privateScope = "account-one";
  await sync.enable(blade);
  const writes = adapter.writes.length;
  privateScope = "account-two";
  await assert.rejects(sync.restore(true), /Benutzerkonfiguration wurde geändert/);
  assert.equal(adapter.writes.length, writes);
  privateScope = "account-one";
  await sync.restore(true);
});

test("Theme-derived text and directly managed backgrounds meet the 4.5:1 contrast threshold", () => {
  for (const theme of [blade, blue, { colors: { r: 119, g: 119, b: 119, black: "#777777", light_black: "#777777" } }]) {
    const result = stylesForTheme(theme);
    const text = `#${[theme.colors.r, theme.colors.g, theme.colors.b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
    const taskbarBackground = result.styles["windows-11-taskbar-styler"][0].styles[0].slice(5);
    const startBackground = result.styles["windows-11-start-menu-styler"][0].styles[0].slice(11);
    assert.ok(contrastRatio(text, taskbarBackground) >= 4.5);
    assert.ok(contrastRatio(text, startBackground) >= 4.5);
  }
});

test("Accent and explicitly configured main text colors remain independent across all three mods", () => {
  const theme = {
    colors: { r: 204, g: 94, b: 55, text: "#ebedee", black: "#000000", light_black: "#090b0a" }
  };
  const result = stylesForTheme(theme);
  for (const rows of Object.values(result.styles)) {
    assert.ok(rows.some((row) => row.styles.includes("Foreground=#ebedee")));
  }
  assert.ok(result.styles["windows-11-taskbar-styler"].some((row) => row.styles.includes("Fill=#cc5e37")));
  assert.ok(result.styles["windows-11-start-menu-styler"].some((row) => row.styles.includes("BorderBrush=#cc5e37")));
  assert.ok(result.styles["windows-11-file-explorer-styler"].some((row) => row.styles.includes("BorderBrush=#cc5e37")));
  assert.ok(result.styles["windows-11-file-explorer-styler"].some((row) =>
    row.target === "ContentPresenter > StackPanel > TextBlock" && row.styles.includes("Foreground=#ebedee")
  ));
});

test("Beta CLI uses the published JSON protocol and only accepts active per-user configurations", async (t) => {
  const dir = temporaryDirectory(t);
  fs.writeFileSync(path.join(dir, "windhawk-cli.exe"), "");
  fs.writeFileSync(path.join(dir, "windhawk.ini"), "");
  const calls = [];
  let userScope = "active";
  const run = async (_executable, args, input) => {
    calls.push({ args, input });
    if (args[0] === "--version") return "windhawk-cli 2.0.0-beta.1";
    const command = args.slice(3);
    const id = "windows-11-taskbar-styler";
    let data;
    if (command[1] === "show") data = { id, config: { disabled: false, nuked: "" }, metadata: { version: "1.11.2" } };
    else if (command[1] === "user-config") data = { id, userScope, account: { sid: "S-1-test" } };
    else if (command[2] === "get") data = { id, settings: { theme: "" } };
    else if (command[2] === "set") data = { id, changes: [{ key: "controlStyles[0].target", value: "TextBlock", previousValue: null }] };
    else data = { id, changes: [], written: false };
    return JSON.stringify({ schemaVersion: 1, success: true, data });
  };
  const cli = await createWindhawkBetaCli({ executableExists: true, installLocation: dir }, { run });
  const id = "windows-11-taskbar-styler";
  await cli.show(id);
  assert.match(await cli.scope(id), /^[0-9a-f]{64}$/);
  assert.deepEqual(await cli.read(id), { theme: "" });
  await cli.set(id, { "controlStyles[0].target": "TextBlock" });
  await cli.write(id, { theme: "" }, true);
  assert.ok(calls.some(({ args }) => args.includes("controlStyles[0].target=TextBlock")));
  assert.ok(calls.some(({ args, input }) => args.includes("--dry-run") && input.theme === ""));
  userScope = "none";
  await assert.rejects(cli.scope(id), /globale Einstellungen bleiben unangetastet/);
  await assert.rejects(
    createWindhawkBetaCli({ executableExists: true, installLocation: dir }, { run: async () => "windhawk-cli 1.7.3" }),
    /2\.0\.0-beta\.1/
  );
});

test("The IPC requires explicit consent and uses the visible preset theme", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf('ipcMain.handle("theme-studio-windows-style-set",');
  const end = source.indexOf("\nipcMain.handle(", start + 1);
  assert.ok(start >= 0 && end > start);
  let handler;
  const calls = [];
  const sync = {
    enable: async (theme) => { calls.push(["enable", theme]); return { contrastFallback: false }; },
    restore: async (disable) => { calls.push(["restore", disable]); },
    status: () => ({ enabled: true, pendingMods: [] })
  };
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow: () => {},
    process: { platform: "win32" },
    desktopOverlayReady: false,
    desktopRestoring: false,
    quitting: false,
    settings: { theme: "active-saved-theme", startupPreset: "Gaming", presets: [{ name: "Gaming", settings: { theme: "preset-visible-theme" } }] },
    getWindhawkStyleSync: () => sync,
    resolveDisplayedThemeName: (settings) => settings.presets?.find(p => p.name === settings.startupPreset)?.settings?.theme || settings.theme,
    resolveThemeName: (name) => name,
    loadTheme: (name) => ({ name })
  };
  vm.runInNewContext(source.slice(start, end), context);
  await assert.rejects(handler({}, { enabled: true }), /ausdrückliche Bestätigung/);
  await assert.rejects(handler({}, { enabled: true, confirmed: true }), /nicht.*bereit/);
  assert.deepEqual(calls, []);
  context.desktopOverlayReady = true;
  await handler({}, { enabled: true, confirmed: true });
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [["enable", { name: "preset-visible-theme" }]]);
  await handler({}, { enabled: false });
  assert.deepEqual(calls.at(-1), ["restore", true]);
});

test("Background color sync is skipped outside the desktop and reads the visible theme", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf("async function syncWindhawkStyle(");
  const end = source.indexOf("\nfunction reportWindhawkSyncError(", start);
  assert.ok(start >= 0 && end > start);
  const calls = [];
  const context = {
    process: { platform: "win32" },
    desktopOverlayReady: false,
    quitting: false,
    desktopRestoring: false,
    lastWindhawkSyncError: "",
    settings: { theme: "saved" },
    resolveDisplayedThemeName: (settings) => settings.presets?.find(p => p.name === settings.startupPreset)?.settings?.theme || settings.theme,
    resolveThemeName: (name) => name,
    loadTheme: (name) => ({ name }),
    getWindhawkStyleSync: () => ({
      sync: async (theme) => { calls.push(theme.name); return { enabled: true }; }
    })
  };
  vm.runInNewContext(source.slice(start, end), context);
  await context.syncWindhawkStyle();
  assert.deepEqual(calls, []);
  context.desktopOverlayReady = true;
  await context.syncWindhawkStyle();
  assert.deepEqual(calls, ["saved"]);
  context.quitting = true;
  await context.syncWindhawkStyle();
  assert.deepEqual(calls, ["saved"]);
});
