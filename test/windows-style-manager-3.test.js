"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { Readable } = require("node:stream");
const vm = require("node:vm");
const flow = require("../src/windows-style-flow");
const { RUNTIME, safeUrl, prepareVerifiedRuntime, verified } = require("../lib/windhawk-runtime-on-demand");
const { createWindhawkColorSync, MODS } = require("../lib/windhawk-color-sync");
const { assessWindhawk } = require("../lib/windows-style-integration");
const root = path.join(__dirname, "..");
const taskbar = "windows-11-taskbar-styler", start = "windows-11-start-menu-styler", explorer = "windows-11-file-explorer-styler";

function setupInfo({ version = "2.0.0-beta.1", readyIds = [], enabled = false, pending = [] } = {}) {
  return { supportedPlatform: true, version, beta: { available: version === "2.0.0-beta.1", enabled,
    pendingMods: pending, modChecks: [taskbar, start, explorer].map((id) => ({ id,
      installed: readyIds.includes(id), ready: readyIds.includes(id), compatible: true })) } };
}

test("gating asks only for the chosen element and never mutates while checking", () => {
  assert.deepEqual(flow.ids, [taskbar, start, explorer]);
  assert.equal(flow.plan({ supportedPlatform: false }, taskbar).stage, "unsupported");
  assert.equal(flow.plan(setupInfo({version:"1.7.3"}), taskbar).stage, "runtime");
  assert.equal(flow.plan(setupInfo(), taskbar).stage, "mod");
  assert.equal(flow.plan(setupInfo({readyIds:[taskbar]}), taskbar).stage, "apply");
  assert.equal(flow.plan(setupInfo({readyIds:[taskbar]}), explorer).stage, "mod");
  assert.equal(flow.plan(setupInfo({readyIds:[taskbar],enabled:true,pending:[taskbar]}), start).stage, "mod");
  assert.equal(flow.plan(setupInfo({readyIds:[taskbar],enabled:false,pending:[taskbar]}), start).stage, "recovery");
  const incompatible = setupInfo(); incompatible.beta.modChecks[0] = {id:taskbar,installed:true,compatible:false,ready:false};
  assert.equal(flow.plan(incompatible,taskbar).stage,"incompatible");
  assert.throws(() => flow.plan(incompatible,"untrusted-mod"),/Unbekanntes/);
  const unavailable = setupInfo();
  Object.assign(unavailable.beta, { available: false, cliState: "cli-unavailable", requiredVersion: RUNTIME.version });
  assert.equal(flow.plan(unavailable, start).stage, "diagnostic");
  unavailable.beta.pendingMods = [taskbar];
  assert.equal(flow.plan(unavailable, start).stage, "recovery");
  unavailable.beta.pendingMods = [];
  unavailable.beta.cliState = "cli-missing";
  assert.equal(flow.plan(unavailable, start).stage, "diagnostic");
  unavailable.version = "1.7.3";
  unavailable.beta.available = false;
  unavailable.beta.version = "";
  assert.equal(flow.plan(unavailable, start).stage, "runtime");
});

test("pinned installer refuses unapproved download, unapproved upgrade and untrusted redirects", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-on-demand-"));
  t.after(() => fs.rmSync(dir, { recursive:true, force:true }));
  let requests = 0;
  const fetchStream = async () => { requests += 1; return Readable.from([Buffer.from("TEST-MOCK")]); };
  const sample = Buffer.from("TEST-MOCK");
  const info = {...RUNTIME, size:sample.length, maxBytes:1024, sha256:crypto.createHash("sha256").update(sample).digest("hex")};
  await assert.rejects(prepareVerifiedRuntime({directory:dir,confirmed:false,info,fetchStream}),/Zustimmung/);
  await assert.rejects(prepareVerifiedRuntime({directory:dir,confirmed:true,existingVersion:"1.7.3",info,fetchStream}),/Upgrade-Bestätigung/);
  assert.equal(requests,0);
  assert.throws(()=>safeUrl("https://evil.example/installer.exe"),/blockiert/);
  assert.throws(()=>safeUrl("http://github.com/anything"),/blockiert/);
  const file = await prepareVerifiedRuntime({directory:dir,confirmed:true,allowUpgrade:true,existingVersion:"1.7.3",info,fetchStream});
  assert.equal(requests,1); assert.equal(verified(file,info),true);
  await prepareVerifiedRuntime({directory:dir,confirmed:true,info,fetchStream});
  assert.equal(requests,1); // verified installer reused without contacting network
  fs.appendFileSync(file,"altered");
  const fake = {...info,sha256:"0".repeat(64)};
  await assert.rejects(prepareVerifiedRuntime({directory:dir,confirmed:true,info:fake,fetchStream}),/SHA-256/);
  assert.equal(fs.existsSync(`${file}.download`),false);
});

test("Single-element apply ignores other Stylers and rolls back only the selected changes", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-style3-mod-"));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const file = path.join(dir,"state.json");
  let maps = Object.fromEntries(Object.keys(MODS).map((id)=>[id,{
    "controlStyles[0].target": "user-custom-target", "controlStyles[0].styles[0]": "Fill=#ff0000"
  }]));
  const before = JSON.parse(JSON.stringify(maps));
  const touched = [];
  const unavailable = new Set();
  let failAfterWrite;
  function check(id) {
    touched.push(id);
    if (unavailable.has(id)) throw new Error(`${id} is unavailable`);
  }
  const adapter = {
    identity:"test-cli", scope:async(id)=>{check(id);return "sid-1";}, show:async(id)=>{check(id);},
    read:async(id)=>{check(id);return {...maps[id]};},
    set:async(id,values)=>{
      check(id);
      const changed = Object.entries(values).map(([key,value])=>({key,previousValue:Object.hasOwn(maps[id],key)?maps[id][key]:null,value}));
      Object.assign(maps[id],values);
      if (id === failAfterWrite) throw new Error("CLI failed after writing");
      return changed;
    },
    write:async(id,next,dryRun)=>{
      check(id);
      if(dryRun) return [];
      const changes = [...new Set([...Object.keys(maps[id]),...Object.keys(next)])].flatMap(key=>{
        const previousValue = Object.hasOwn(maps[id],key)?maps[id][key]:null;
        const value = Object.hasOwn(next,key)?next[key]:null;
        return previousValue===value?[]:[{key,previousValue,value}];
      });
      maps[id]={...next};return changes;
    }
  };
  const sync=createWindhawkColorSync({stateFile:file,getAdapter:async()=>adapter});
  const theme={colors:{r:65,g:217,b:255,black:"#050505",light_black:"#111111",text:"#ffffff"}};
  const pref={ [taskbar]:{mode:"custom",accent:"#41d9ff",background:"#131313",text:"#eeeeee"}};
  await assert.rejects(sync.configureSelected(pref,theme,["unknown"]),/unterstütztes/);
  await sync.configureSelected(pref,theme,[taskbar]);
  assert.deepEqual(sync.status().pendingMods,[taskbar]);
  assert.deepEqual(maps[start],before[start]);
  assert.deepEqual(maps[explorer],before[explorer]);
  assert.equal(maps[taskbar]["controlStyles[0].styles[0]"],"Fill=#ff0000");
  assert.match(maps[taskbar]["controlStyles[1].styles[0]"],/Fill=#131313/);
  const startPrefs = { mode:"custom",accent:"#123456",background:"#121212",text:"#eeeeee" };
  const otherDraft = { ...startPrefs, background: "#151515" };
  const savedTaskbar = { ...maps[taskbar] };
  unavailable.add(taskbar);
  touched.length = 0;
  await sync.configureSelected({ [start]: startPrefs, [taskbar]: { mode: "invalid draft" } }, theme, [start]);
  assert.deepEqual(sync.status().pendingMods,[taskbar,start]);
  assert.ok(touched.length && touched.every(id => id === start));
  assert.deepEqual(maps[taskbar], savedTaskbar);
  assert.deepEqual(sync.status().preferences[taskbar], pref[taskbar]);
  assert.deepEqual(maps[explorer],before[explorer]);

  const saved = sync.status();
  const savedStart = { ...maps[start] };
  for (const id of [start, explorer]) {
    touched.length = 0;
    failAfterWrite = id;
    await assert.rejects(sync.configureSelected({ [id]: otherDraft },theme,[id]), /CLI failed after writing/);
    assert.ok(touched.length && touched.every(item => item === id));
    assert.deepEqual(sync.status(), saved);
    assert.deepEqual(maps[taskbar], savedTaskbar);
    assert.deepEqual(maps[start], savedStart);
    assert.deepEqual(maps[explorer], before[explorer]);
  }
  unavailable.clear();
  await sync.restore(true);
  assert.deepEqual(maps,before);
});

test("The runtime installer holds its IPC lock through detection and opening setup", async () => {
  const source = fs.readFileSync(path.join(root, "main.js"), "utf8");
  const startIndex = source.indexOf('ipcMain.handle("theme-studio-windhawk-runtime-install"');
  const endIndex = source.indexOf('// Apply one chosen Windows element', startIndex);
  const events = [];
  let finishDetection;
  let finishOpening;
  let notifyOpening;
  let handle;
  const opening = new Promise(resolve => { notifyOpening = resolve; });
  const context = {
    ipcMain: { handle: (_channel, callback) => { handle = callback; } },
    requireTrustedWindow() {},
    process: { platform: "win32" },
    desktopOverlayReady: true, quitting: false, desktopRestoring: false, windhawkRuntimeBusy: false,
    findWindhawkInstallation() {
      events.push("detect");
      return new Promise(resolve => { finishDetection = resolve; });
    },
    inspectWindhawkCli: async () => ({ state: "not-installed" }),
    prepareVerifiedRuntime: async () => { events.push("prepare"); return "verified.exe"; },
    shell: { openPath: () => { events.push("open"); notifyOpening(); return new Promise(resolve => { finishOpening = resolve; }); } },
    app: { getPath: () => "userData" }, appLog: { info() {} }, path, RUNTIME
  };
  vm.runInNewContext(source.slice(startIndex, endIndex), context);
  const request = () => handle({}, { confirmed: true });
  const first = request();
  await assert.rejects(request(), /läuft bereits/);
  assert.deepEqual(events, ["detect"]);
  finishDetection(null);
  await opening;
  await assert.rejects(request(), /läuft bereits/);
  assert.deepEqual(events, ["detect", "prepare", "open"]);
  finishOpening("Simulierter Startfehler");
  await assert.rejects(first, /Simulierter Startfehler/);
  assert.equal(context.windhawkRuntimeBusy, false);
});

test("A broken Windhawk CLI status still reports the backup and offers recovery", async () => {
  const source = fs.readFileSync(path.join(root, "main.js"), "utf8");
  const startIndex = source.indexOf('ipcMain.handle("theme-studio-windows-style-status"');
  const endIndex = source.indexOf('ipcMain.handle("theme-studio-windows-style-set"', startIndex);
  const state = { enabled: false, pendingMods: [taskbar], backupFile: "test-backup.json", preferences: {} };
  let handler;
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {},
    process: { platform: "win32" },
    WINDHAWK_BETA_VERSION: RUNTIME.version, assessWindhawk,
    findWindhawkInstallation: async () => ({ executableExists: true, version: RUNTIME.version }),
    createWindhawkBetaCli: async () => {
      const error = new Error("Windhawk CLI timed out");
      error.windhawkStatus = { state: "cli-unavailable", version: "", detail: error.message };
      throw error;
    },
    getWindhawkStyleSync: () => ({ status: () => state })
  };
  vm.runInNewContext(source.slice(startIndex, endIndex), context);
  const result = await handler({});
  assert.equal(result.installed, true);
  assert.equal(result.beta.available, false);
  assert.equal(result.beta.cliState, "cli-unavailable");
  assert.equal(result.beta.cliDetail, "Windhawk CLI timed out");
  assert.equal(result.beta.backupFile, state.backupFile);
  assert.deepEqual(result.beta.pendingMods, state.pendingMods);
  assert.equal(flow.plan(result, start).stage, "recovery");

  context.findWindhawkInstallation = async () => { throw new Error("Installation detection timed out"); };
  const failedDiscovery = await handler({});
  assert.equal(failedDiscovery.beta.cliState, "discovery-failed");
  assert.deepEqual(failedDiscovery.beta.pendingMods, state.pendingMods);
});

test("guided UI keeps an editable draft and uses consented targeted IPC only on apply", () => {
  const ui=fs.readFileSync(path.join(root,"src/theme-studio.js"),"utf8");
  const workspace=fs.readFileSync(path.join(root,"src/windows-style-workspace.js"),"utf8");
  const css=fs.readFileSync(path.join(root,"src/theme-studio.css"),"utf8");
  const main=fs.readFileSync(path.join(root,"main.js"),"utf8");
  const preload=fs.readFileSync(path.join(root,"preload.js"),"utf8");
  for (const token of ["style3-main","style3-gate","persistedStyleDraft","openStyleGate","style3-gate-cancel"]) assert.ok(ui.includes(token));
  assert.match(workspace, /data-id="style3-tabs"/);
  assert.match(workspace, /data-style3-view="saved"[\s\S]*?data-style3-view="draft"/);
  assert.match(ui,/themeStudioWindhawkProvision\(\[modId\], true\)/);
  assert.match(ui,/themeStudioWindhawkRuntimeInstall\(true, allowUpgrade\)/);
  assert.match(ui,/const preferences = \{ \[modId\]: windhawkDraft\[modId\] \|\| windhawkSaved\[modId\] \};\s*const result = await api\(\).themeStudioWindhawkApplySelected\(modId, preferences, true\)/);
  assert.match(main,/theme-studio-windhawk-runtime-install/);
  assert.match(main,/theme-studio-windhawk-apply-selected/);
  assert.match(preload,/themeStudioWindhawkApplySelected/);
  assert.match(css,/studio-style3-gate\[hidden\]/);
});
