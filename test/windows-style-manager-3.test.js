"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { Readable } = require("node:stream");
const flow = require("../src/windows-style-flow");
const { RUNTIME, safeUrl, prepareVerifiedRuntime, verified } = require("../lib/windhawk-runtime-on-demand");
const { createWindhawkColorSync, MODS } = require("../lib/windhawk-color-sync");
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

test("single-element configure owns only the explicitly chosen Styler, and restores it", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-style3-mod-"));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const file = path.join(dir,"state.json");
  let maps = Object.fromEntries(Object.keys(MODS).map((id)=>[id,{
    "controlStyles[0].target": "user-custom-target", "controlStyles[0].styles[0]": "Fill=#ff0000"
  }]));
  const before = JSON.parse(JSON.stringify(maps));
  const touched = [];
  const adapter = {
    identity:"test-cli", scope:async()=>"sid-1", show:async(id)=>{touched.push(id);},
    read:async(id)=>({...maps[id]}),
    set:async(id,values)=>{
      const changed = Object.entries(values).map(([key,value])=>({key,previousValue:Object.hasOwn(maps[id],key)?maps[id][key]:null,value}));
      Object.assign(maps[id],values);return changed;
    },
    write:async(id,next,dryRun)=>{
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
  await sync.configureSelected({[start]:{mode:"custom",accent:"#123456",background:"#121212",text:"#eeeeee"}},theme,[start]);
  assert.deepEqual(sync.status().pendingMods,[taskbar,start]);
  assert.deepEqual(maps[explorer],before[explorer]);
  await sync.restore(true);
  assert.deepEqual(maps,before);
});

test("guided UI keeps an editable draft and uses consented targeted IPC only on apply", () => {
  const ui=fs.readFileSync(path.join(root,"src/theme-studio.js"),"utf8");
  const css=fs.readFileSync(path.join(root,"src/theme-studio.css"),"utf8");
  const main=fs.readFileSync(path.join(root,"main.js"),"utf8");
  const preload=fs.readFileSync(path.join(root,"preload.js"),"utf8");
  for (const token of ["style3-main","style3-gate","style3-tabs","persistedStyleDraft","openStyleGate","style3-gate-cancel"]) assert.ok(ui.includes(token));
  assert.match(ui,/themeStudioWindhawkProvision\(\[modId\], true\)/);
  assert.match(ui,/themeStudioWindhawkRuntimeInstall\(true, allowUpgrade\)/);
  assert.match(ui,/themeStudioWindhawkApplySelected\(modId, windhawkDraft, true\)/);
  assert.match(main,/theme-studio-windhawk-runtime-install/);
  assert.match(main,/theme-studio-windhawk-apply-selected/);
  assert.match(preload,/themeStudioWindhawkApplySelected/);
  assert.match(css,/studio-style3-gate\[hidden\]/);
});
