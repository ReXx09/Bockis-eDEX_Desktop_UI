const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const {
  FEATURES,
  windowsThemeCapabilities,
  normalizeFeatures,
  normalizeWindowsOptions,
  windowsAccentDword,
  windowsColorizationDword,
  windowsAccentPalette
} = require("../lib/windows-theme-manager");
const { createWindowsThemeRegistryStore, entryId, normalizeBackup } = require("../lib/windows-theme-registry");

function makeRegistryStore(t, initial = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-windows-theme-test-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const backupFile = path.join(directory, "windows-theme-backup.json");
  const values = new Map(Object.entries(initial));
  const failures = new Map();
  const store = createWindowsThemeRegistryStore({
    read: async (key, name) => values.get(entryId(key, name)) || { exists: false },
    write: async (key, name, data) => {
      const id = entryId(key, name);
      if (failures.get(id)) {
        failures.delete(id);
        return false;
      }
      values.set(id, { exists: true, type: "REG_DWORD", data });
      return true;
    },
    remove: async (key, name) => {
      values.delete(entryId(key, name));
      return true;
    }
  });
  return { backupFile, failures, store, values };
}

test("Migrates the previous flat registry backup to versioned key/value entries", () => {
  const backup = normalizeBackup({
    AccentColor: 4278255615,
    ColorPrevalence: 1,
    AppsUseLightTheme: null
  });
  assert.equal(backup.version, 2);
  assert.equal(backup.entries[entryId("HKCU\\Software\\Microsoft\\Windows\\DWM", "AccentColor")].data, 4278255615);
  assert.equal(backup.entries[entryId("HKCU\\Software\\Microsoft\\Windows\\DWM", "ColorPrevalence")].data, 1);
  assert.equal(backup.entries[entryId("HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", "AppsUseLightTheme")].exists, false);
});

test("Applies multiple registry values with one original snapshot and restores them", async (t) => {
  const key = "HKCU\\Software\\BockisTest";
  const entries = [
    { key, name: "Existing", value: 1 },
    { key, name: "Missing", value: 2 }
  ];
  const { backupFile, store, values } = makeRegistryStore(t, {
    [entryId(key, "Existing")]: { exists: true, type: "REG_DWORD", data: 7 }
  });
  const targets = {
    [entryId(key, "Existing")]: { exists: true, type: "REG_DWORD", data: 1 },
    [entryId(key, "Missing")]: { exists: true, type: "REG_DWORD", data: 2 }
  };

  await store.apply(backupFile, entries, targets);
  await store.apply(backupFile, entries, targets);
  assert.equal(values.get(entryId(key, "Existing")).data, 1);
  assert.equal(JSON.parse(fs.readFileSync(backupFile, "utf8")).version, 2);

  assert.equal(await store.restore(backupFile, entries), true);
  assert.equal(values.get(entryId(key, "Existing")).data, 7);
  assert.equal(values.has(entryId(key, "Missing")), false);
  assert.equal(fs.existsSync(backupFile), false);
});

test("Restores values from a legacy partial backup without touching newer values", async (t) => {
  const key = "HKCU\\Software\\Microsoft\\Windows\\DWM";
  const legacyEntry = { key, name: "ColorPrevalence", value: 1 };
  const newEntry = { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", name: "ColorPrevalence", value: 1 };
  const { backupFile, store, values } = makeRegistryStore(t, {
    [entryId(key, "ColorPrevalence")]: { exists: true, type: "REG_DWORD", data: 1 },
    [entryId(newEntry.key, newEntry.name)]: { exists: true, type: "REG_DWORD", data: 0 }
  });
  fs.writeFileSync(backupFile, JSON.stringify({ ColorPrevalence: 0 }));

  assert.equal(await store.restore(backupFile, [legacyEntry, newEntry]), true);
  assert.equal(values.get(entryId(key, "ColorPrevalence")).data, 0);
  assert.equal(values.get(entryId(newEntry.key, newEntry.name)).data, 0);
});

test("Rolls back every value and removes a newly-created backup when applying a later value fails", async (t) => {
  const key = "HKCU\\Software\\BockisRollbackTest";
  const entries = [
    { key, name: "First", value: 1 },
    { key, name: "Second", value: 2 }
  ];
  const { backupFile, failures, store, values } = makeRegistryStore(t, {
    [entryId(key, "First")]: { exists: true, type: "REG_DWORD", data: 9 }
  });
  failures.set(entryId(key, "Second"), true);
  const targets = {
    [entryId(key, "First")]: { exists: true, type: "REG_DWORD", data: 1 },
    [entryId(key, "Second")]: { exists: true, type: "REG_DWORD", data: 2 }
  };

  await assert.rejects(store.apply(backupFile, entries, targets), /Registry-Wert konnte nicht geschrieben werden/);
  assert.equal(values.get(entryId(key, "First")).data, 9);
  assert.equal(values.has(entryId(key, "Second")), false);
  assert.equal(fs.existsSync(backupFile), false);
});

test("Rejects an unverified registry write and rolls back before committing", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-registry-readback-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const backupFile = path.join(directory, "backup.json");
  const entry = FEATURES.windowTitleAccent.values[0];
  const id = entryId(entry.key, entry.name);
  let value = { exists: true, type: "REG_DWORD", data: 0 };
  let ignoreNextWrite = true;
  let committed = false;
  const store = createWindowsThemeRegistryStore({
    read: async () => ({ ...value }),
    write: async (_key, _name, data) => {
      if (ignoreNextWrite) ignoreNextWrite = false;
      else value = { exists: true, type: "REG_DWORD", data };
      return true;
    },
    remove: async () => { value = { exists: false }; return true; }
  });

  await assert.rejects(store.apply(backupFile, [entry], {
    [id]: { exists: true, type: "REG_DWORD", data: 1 }
  }, () => { committed = true; }), /stimmt nach dem Schreiben nicht überein/);
  assert.equal(value.data, 0);
  assert.equal(committed, false);
  assert.equal(fs.existsSync(backupFile), false);
  assert.equal(fs.existsSync(`${backupFile}.transaction.json`), false);
});

test("A malformed read-back cannot confirm a removed registry value", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-registry-invalid-readback-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const backupFile = path.join(directory, "backup.json");
  const entry = FEATURES.windowTitleAccent.values[0];
  const id = entryId(entry.key, entry.name);
  let value = { exists: true, type: "REG_DWORD", data: 7 };
  let reads = 0;
  const store = createWindowsThemeRegistryStore({
    read: async () => ++reads === 2 ? undefined : { ...value },
    write: async (_key, _name, data) => { value = { exists: true, type: "REG_DWORD", data }; return true; },
    remove: async () => { value = { exists: false }; return true; }
  });

  await assert.rejects(store.apply(backupFile, [entry], { [id]: { exists: false } }), /Ungültige Registry-Leseantwort/);
  assert.equal(value.data, 7);
  assert.equal(fs.existsSync(backupFile), false);
  assert.equal(fs.existsSync(`${backupFile}.transaction.json`), false);
});

test("Keeps recovery information when rollback cannot be verified", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-registry-rollback-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const backupFile = path.join(directory, "backup.json");
  const entry = FEATURES.windowTitleAccent.values[0];
  const id = entryId(entry.key, entry.name);
  let value = 0;
  let writes = 0;
  const store = createWindowsThemeRegistryStore({
    read: async () => ({ exists: true, type: "REG_DWORD", data: value }),
    write: async (_key, _name, data) => {
      writes++;
      if (writes === 1) value = data;
      return true;
    },
    remove: async () => true
  });

  await assert.rejects(store.apply(backupFile, [entry], {
    [id]: { exists: true, type: "REG_DWORD", data: 1 }
  }, () => { throw new Error("commit failed"); }), /Rollback unvollständig/);
  assert.equal(value, 1);
  assert.equal(fs.existsSync(`${backupFile}.transaction.json`), true);
});

test("Preserves a preexisting Windows backup when an additional apply fails", async (t) => {
  const key = "HKCU\\Software\\BockisExistingBackupTest";
  const entries = [
    { key, name: "First", value: 1 },
    { key, name: "Second", value: 2 }
  ];
  const { backupFile, failures, store, values } = makeRegistryStore(t, {
    [entryId(key, "First")]: { exists: true, type: "REG_DWORD", data: 9 }
  });
  const originalBackup = {
    version: 2,
    entries: {
      [entryId(key, "First")]: {key,name:"First",exists:true,type:"REG_DWORD",data:4}
    }
  };
  fs.writeFileSync(backupFile, JSON.stringify(originalBackup));
  failures.set(entryId(key, "Second"), true);
  const targets = {
    [entryId(key, "First")]: { exists: true, type: "REG_DWORD", data: 1 },
    [entryId(key, "Second")]: { exists: true, type: "REG_DWORD", data: 2 }
  };

  await assert.rejects(store.apply(backupFile, entries, targets), /Registry-Wert konnte nicht geschrieben werden/);

  assert.equal(values.get(entryId(key, "First")).data, 9);
  assert.deepEqual(JSON.parse(fs.readFileSync(backupFile, "utf8")), originalBackup);
});

test("Rolls back a partial restore and preserves its backup when a restore write fails", async (t) => {
  const key = "HKCU\\Software\\BockisRestoreRollbackTest";
  const entries = [
    { key, name: "First", value: 1 },
    { key, name: "Second", value: 2 }
  ];
  const { backupFile, failures, store, values } = makeRegistryStore(t, {
    [entryId(key, "First")]: { exists: true, type: "REG_DWORD", data: 9 },
    [entryId(key, "Second")]: { exists: true, type: "REG_DWORD", data: 8 }
  });
  const targets = {
    [entryId(key, "First")]: { exists: true, type: "REG_DWORD", data: 1 },
    [entryId(key, "Second")]: { exists: true, type: "REG_DWORD", data: 2 }
  };
  await store.apply(backupFile, entries, targets);
  failures.set(entryId(key, "Second"), true);

  await assert.rejects(store.restore(backupFile, entries), /Registry-Wert konnte nicht geschrieben werden/);
  assert.equal(values.get(entryId(key, "First")).data, 1);
  assert.equal(values.get(entryId(key, "Second")).data, 2);
  assert.equal(fs.existsSync(backupFile), true);
});

test("Reconciles profile restores and applies as one rollback-safe registry transaction", async (t) => {
  const restoreEntry = FEATURES.accentColor.values[0];
  const applyEntry = FEATURES.transparencyEffects.values[0];
  const restoreId = entryId(restoreEntry.key, restoreEntry.name);
  const applyId = entryId(applyEntry.key, applyEntry.name);
  const { backupFile, failures, store, values } = makeRegistryStore(t, {
    [restoreId]: { exists: true, type: "REG_DWORD", data: 90 },
    [applyId]: { exists: true, type: "REG_DWORD", data: 20 }
  });
  const originalBackup = {
    version: 2,
    entries: {
      [restoreId]: { key: restoreEntry.key, name: restoreEntry.name, exists: true, type: "REG_DWORD", data: 10 }
    }
  };
  fs.writeFileSync(backupFile, JSON.stringify(originalBackup));
  const targets = {
    [applyId]: { exists: true, type: "REG_DWORD", data: 1 }
  };
  failures.set(applyId, true);

  await assert.rejects(store.reconcile(backupFile, [restoreEntry], [applyEntry], targets), /Registry-Wert konnte nicht geschrieben werden/);
  assert.equal(values.get(restoreId).data, 90);
  assert.equal(values.get(applyId).data, 20);
  assert.deepEqual(JSON.parse(fs.readFileSync(backupFile, "utf8")), originalBackup);

  assert.equal(await store.reconcile(backupFile, [restoreEntry], [applyEntry], targets), true);
  assert.equal(values.get(restoreId).data, 10);
  assert.equal(values.get(applyId).data, 1);
  const backupAfterSync = JSON.parse(fs.readFileSync(backupFile, "utf8"));
  assert.deepEqual(Object.keys(backupAfterSync.entries), [applyId]);
  assert.equal(backupAfterSync.entries[applyId].data, 20);
});

test("Rolls registry values and backup state back when restore commit fails", async (t) => {
  const key = "HKCU\\Software\\BockisRestoreCommitTest";
  const entry = { key, name: "Color", value: 1 };
  const id = entryId(key, "Color");
  const { backupFile, store, values } = makeRegistryStore(t, {
    [id]: { exists: true, type: "REG_DWORD", data: 4 }
  });
  await store.apply(backupFile, [entry], {
    [id]: { exists: true, type: "REG_DWORD", data: 9 }
  });

  await assert.rejects(
    store.restore(backupFile, [entry], () => { throw new Error("settings commit failed"); }),
    /settings commit failed/
  );
  assert.equal(values.get(id).data, 9);
  assert.equal(JSON.parse(fs.readFileSync(backupFile, "utf8")).entries[id].data, 4);
});

test("Recovers a registry transaction left behind by a process exit", async (t) => {
  const key = "HKCU\\Software\\Microsoft\\Windows\\DWM";
  const entry = { key, name: "AccentColor", value: 1 };
  const id = entryId(key, "AccentColor");
  const { backupFile, store, values } = makeRegistryStore(t, {
    [id]: { exists: true, type: "REG_DWORD", data: 4 }
  });
  await store.apply(backupFile, [entry], {
    [id]: { exists: true, type: "REG_DWORD", data: 9 }
  });
  const backupBefore = JSON.parse(fs.readFileSync(backupFile, "utf8"));
  const transactionFile = `${backupFile}.transaction.json`;
  fs.writeFileSync(transactionFile, JSON.stringify({
    version: 1,
    backupExisted: true,
    backupBefore,
    previous: { [id]: { key, name: "AccentColor", exists: true, type: "REG_DWORD", data: 9 } }
  }));
  values.set(id, { exists: true, type: "REG_DWORD", data: 12 });

  assert.equal(store.inspect(backupFile).pendingRecovery, true);
  assert.equal(await store.recover(backupFile), true);
  assert.equal(values.get(id).data, 9);
  assert.deepEqual(JSON.parse(fs.readFileSync(backupFile, "utf8")), backupBefore);
  assert.equal(store.inspect(backupFile).pendingRecovery, false);
});

test("Does not roll back a committed theme restore when journal cleanup fails", async (t) => {
  const key = "HKCU\\Software\\Microsoft\\Windows\\DWM";
  const entry = { key, name: "AccentColor", value: 1 };
  const id = entryId(key, "AccentColor");
  const { backupFile, store, values } = makeRegistryStore(t, {
    [id]: { exists: true, type: "REG_DWORD", data: 4 }
  });
  await store.apply(backupFile, [entry], {
    [id]: { exists: true, type: "REG_DWORD", data: 9 }
  });
  const transactionFile = `${backupFile}.transaction.json`;
  const originalUnlink = fs.unlinkSync;
  fs.unlinkSync = function (file) {
    if (file === transactionFile) throw new Error("simulated journal cleanup failure");
    return originalUnlink.call(fs, file);
  };
  try {
    await assert.rejects(store.restore(backupFile, [entry]), /simulated journal cleanup failure/);
  } finally {
    fs.unlinkSync = originalUnlink;
  }

  assert.equal(values.get(id).data, 4);
  assert.equal(fs.existsSync(backupFile), false);
  assert.equal(JSON.parse(fs.readFileSync(transactionFile, "utf8")).committed, true);
  assert.equal(await store.recover(backupFile), true);
  assert.equal(values.get(id).data, 4);
  assert.equal(fs.existsSync(transactionFile), false);
});

test("Emergency restore can recover managed values when the transaction journal is damaged", async (t) => {
  const key = "HKCU\\Software\\Microsoft\\Windows\\DWM";
  const entry = { key, name: "AccentColor", value: 1 };
  const id = entryId(key, "AccentColor");
  const { backupFile, store, values } = makeRegistryStore(t, {
    [id]: { exists: true, type: "REG_DWORD", data: 4 }
  });
  await store.apply(backupFile, [entry], {
    [id]: { exists: true, type: "REG_DWORD", data: 9 }
  });
  values.set(id, { exists: true, type: "REG_DWORD", data: 12 });
  fs.writeFileSync(`${backupFile}.transaction.json`, "damaged");

  assert.equal(store.inspect(backupFile).transactionValid, false);
  assert.equal(await store.emergencyRestore(backupFile, [entry]), true);
  assert.equal(values.get(id).data, 4);
  assert.equal(fs.existsSync(`${backupFile}.transaction.json`), false);
});

test("Covers distinct Windows switches and migrates the former combined toggle", () => {
  assert.deepEqual(normalizeFeatures({ taskbarWindowAccent: true }).startTaskbarAccent, true);
  assert.deepEqual(normalizeFeatures({ taskbarWindowAccent: true }).windowTitleAccent, true);
  assert.ok(FEATURES.accentColor.values.some((entry) => entry.name === "AccentColorMenu"));
  assert.ok(FEATURES.accentColor.values.some((entry) => entry.name === "StartColorMenu"));
  assert.ok(FEATURES.startTaskbarAccent.values.some((entry) => entry.name === "ColorPrevalence"
    && entry.key.endsWith("\\Themes\\Personalize")));
  assert.ok(FEATURES.windowTitleAccent.values.some((entry) => entry.name === "ColorPrevalence"
    && entry.key.endsWith("\\Windows\\DWM")));
  assert.equal(FEATURES.taskbarSize.experimental, true);
});

test("Reports Windows build limits without treating experimental taskbar size as verified", () => {
  const windows10 = windowsThemeCapabilities("win32", "10.0.19045");
  assert.equal(windows10.features.taskbarAlignment.status, "requires-windows-11");
  assert.equal(windows10.features.taskbarSize.status, "requires-windows-11");
  const windows11 = windowsThemeCapabilities("win32", "10.0.26100");
  assert.equal(windows11.features.taskbarAlignment.status, "available");
  assert.equal(windows11.features.taskbarSize.status, "experimental");
  assert.equal(windows11.features.accentColor.verification, "registry-readback-only");
  assert.equal(windowsThemeCapabilities("win32", "unknown").features.taskbarSize.status, "unknown-build");
  assert.equal(windowsThemeCapabilities("linux", "6.8").features.accentColor.status, "unsupported-platform");
});

test("Windows theme IPC reports verified registry writes without claiming a visual result", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf('ipcMain.handle("apply-windows-theme",');
  const end = source.indexOf("\nfunction loginItemOptions(", start);
  let handler;
  let release = "10.0.26100";
  let writes = 0;
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, FEATURES, windowsThemeCapabilities, normalizeFeatures,
    process: { platform: "win32" }, os: { release: () => release },
    app: { getPath: () => "unused" }, path,
    fs: { existsSync: () => false },
    loadSettings: () => ({ windowsThemeFeatures: {} }),
    windowsThemeRegistryStore: { preview: async () => { writes++; return true; } },
    windowsThemeEntries: (ids) => ids.flatMap((id) => FEATURES[id].values),
    windowsThemeTargets: () => ({}),
    spawn: () => ({}),
    notifyWindowsThemeChange() {},
    cancelWindowsThemeTest() {},
    windowsThemeTestTimers: new Map(),
    setTimeout: () => ({unref() {}}),
    themeStudioStore: null
  };
  vm.runInNewContext(source.slice(start, end), context);
  const result = await handler({}, { action: "test", feature: "taskbarSize" });
  assert.equal(result.applied, true);
  assert.equal(result.registryWritten, true);
  assert.equal(result.registryVerified, true);
  assert.equal(result.visibleEffect, "unverified");
  release = "10.0.19045";
  const unsupported = await handler({}, { action: "test", feature: "taskbarSize" });
  assert.equal(unsupported.applied, false);
  assert.match(unsupported.error, /Windows 11/);
  assert.equal(writes, 1);
});

test("Encodes DWM DWORD separately from the RGBA Windows AccentPalette", () => {
  assert.equal(windowsAccentDword({r:1,g:2,b:3}), 0xff030201);
  assert.equal(windowsColorizationDword({r:1,g:2,b:3}), 0xff010203);
  assert.equal(FEATURES.accentColor.values.some((entry) => entry.name === "ColorizationColor"), false,
    "Do not overwrite the DWM ColorizationColor that Windows may manage itself");
  const rgba = windowsAccentPalette({r: 0x41,g: 0xd9,b: 0xff});
  assert.deepEqual(rgba.slice(12,16), [0x41,0xd9,0xff,0], "Windows reads the accent from palette slot 3 as RGBA");

  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf("function windowsThemeTargets(");
  const end = source.indexOf("\nasync function applyWindowsThemeFeature(", start);
  assert.ok(start !== -1 && end > start);
  const context = {entryId,normalizeWindowsOptions,windowsAccentDword,windowsColorizationDword,windowsAccentPalette};
  vm.runInNewContext(source.slice(start,end),context);
  const targets = context.windowsThemeTargets(FEATURES.accentColor.values,{r:1,g:2,b:3});
  assert.equal(targets[entryId("HKCU\\Software\\Microsoft\\Windows\\DWM","AccentColor")].data,0xff030201);
  assert.equal(targets[entryId("HKCU\\Software\\Microsoft\\Windows\\DWM","ColorizationColor")],undefined);
  assert.equal(targets[entryId("HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent","AccentPalette")].type, "REG_BINARY");
  assert.equal(targets[entryId("HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent","AccentPalette")].data.length, 32);
});

test("Theme profile synchronization restores features removed from the active profile", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf("async function syncWindowsThemeSettings(");
  const end = source.indexOf("\nipcMain.handle(", start);
  assert.ok(start !== -1 && end > start);
  const restored = [];
  const applied = [];
  let stateWrite;
  const context = {
    FEATURES,
    windowsThemeCapabilities,
    process: { platform: "win32" },
    os: { release: () => "10.0.26100" },
    normalizeFeatures,
    path,
    spawn:()=>{},
    notifyWindowsThemeChange:()=>{},
    readWindowsThemeState:()=>({features:{accentColor:true}}),
    windowsThemeEntries:(ids)=>ids.flatMap((id)=>FEATURES[id].values),
    windowsThemeTargets:()=>({}),
    windowsThemeRegistryStore:{
      reconcile:async(_file,restoreEntries,applyEntries,_targets,commit)=>{
        restored.push(...restoreEntries);
        applied.push(...applyEntries);
        await commit();
        return restored.length > 0;
      }
    },
    writeWindowsThemeState:(_file,features)=>{stateWrite=features}
  };
  vm.runInNewContext(source.slice(start,end),context);

  await context.syncWindowsThemeSettings("C:\\audit",{windowsThemeFeatures:{}},{r:1,g:2,b:3});

  assert.ok(restored.some((entry)=>entry.name==="AccentColor"));
  assert.equal(applied.length,0);
  assert.equal(stateWrite.accentColor,false);
  assert.equal(stateWrite.taskbarSize,false);
});
