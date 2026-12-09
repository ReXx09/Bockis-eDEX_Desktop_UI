"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { plan } = require("../src/windows-style-flow");
const { provisionSelected } = require("../lib/windhawk-mod-manager");
const { createWindhawkBetaCli } = require("../lib/windhawk-color-sync");
const id = "windows-11-start-menu-styler";
const integration = (check) => ({ supportedPlatform: true, beta: { available: true, modChecks: [check] } });

test("wizard names the real cause: missing, disabled, per-user inactive, or incompatible", () => {
  assert.equal(plan(integration({id,installed:false,ready:false}), id).cause, "missing");
  assert.equal(plan(integration({id,installed:true,compatible:true,scopeActive:true,enabled:false,ready:false}), id).cause, "disabled");
  assert.equal(plan(integration({id,installed:true,compatible:true,scopeActive:false,enabled:true,ready:false}), id).cause, "userScope");
  assert.equal(plan(integration({id,installed:true,compatible:false,ready:false}), id).stage, "incompatible");
  assert.equal(plan(integration({id,reason:"Windhawk CLI failed",ready:false}), id).reason, "Windhawk CLI failed");
  assert.equal(plan(integration({id,installed:true,compatible:true,scopeActive:null,reason:"Windhawk CLI failed",ready:false}), id).stage, "diagnostic");
  assert.equal(plan(integration({id,installed:true,compatible:true,scopeActive:true,enabled:true,ready:true}), id).stage,"apply");
});

test("real beta CLI adapter can provision the missing Start menu Styler, disabled first", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-windhawk-setup-") );
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,"windhawk-cli.exe"), "mock");
  fs.writeFileSync(path.join(dir,"windhawk.ini"), "[Windhawk]");
  const commands = [];
  const state={installed:false,disabled:true,scope:"none"};
  const run=async (_exe,args)=>{
    if(args.includes("--version")) return "windhawk-cli 2.0.0-beta.1";
    const command=args.slice(3); commands.push(command);
    if(command[0]==="mod" && command[1]==="show") {
      if(!state.installed) {const err = new Error("not installed");err.exitCode=4;throw err;}
      return JSON.stringify({schemaVersion:1,success:true,data:{id,config:{disabled:state.disabled,nuked:""},metadata:{version:"1.8"}}});
    }
    if(command[0]==="mod" && command[1]==="user-config" && command[2]==="status")
      return JSON.stringify({schemaVersion:1,success:true,data:{id,userScope:state.scope,account:{sid:"S-1-test"}}});
    if(command[0]==="mod" && command[1]==="install") {
      assert.deepEqual(command,["mod","install",id,"--disabled"]);state.installed=true;
    } else if(command.includes("user-config") && command.includes("enable")) {
      assert.equal(command[0],"--yes");state.scope="active";
    } else if(command[0]==="mod" && command[1]==="enable") state.disabled=false;
    else throw new Error(`Unexpected Windhawk command ${command.join(" ")}`);
    return JSON.stringify({schemaVersion:1,success:true,data:{id}});
  };
  const adapter=await createWindhawkBetaCli({executableExists:true,installLocation:dir},{run});
  const result=await provisionSelected({ids:[id],confirmed:true,adapter});
  assert.equal(result.ok,true,JSON.stringify(result));
  assert.equal((await adapter.inspect(id)).ready,true);
  assert.deepEqual(result.actions.map(x=>x.action),["installed","per-user-enabled","enabled","ready"]);
  assert.equal(commands.filter(x=>x[1]==="install").length,1);
});

test("failed Windhawk CLI operations are returned without claiming the module was installed", async () => {
  const actions=[];
  const adapter={inspect:async()=>({id,installed:false}),install:async()=>{actions.push("install");throw new Error("Network unavailable")}};
  const result=await provisionSelected({ids:[id],confirmed:true,adapter});
  assert.equal(result.ok,false);
  assert.deepEqual(actions,["install"]);
  assert.match(result.failures[0].error,/Network unavailable/);
});

test("setup controls keep consent and errors in the visible modal and prevent concurrent operations", () => {
  const src=fs.readFileSync(path.join(__dirname,"../src/theme-studio.js"),"utf8");
  for(const name of ["consent", "upgrade", "feedback"]) assert.match(src,new RegExp(`data-id="style3-gate-${name}"`));
  assert.match(src,/setGateFeedback\(`\$\{styleFallback\("actionFailed"/);
  assert.match(src,/if \(windhawkGateBusy\) return;/);
  assert.match(src,/if \(actionName === "style3-gate-cancel"\) return closeStyleGate\(\)/);
  assert.match(src,/themeStudioWindhawkProvision\(\[modId\], true\)/);
  assert.doesNotMatch(src.slice(src.indexOf("async function advanceStyleGate()"),src.indexOf("async function refreshWindowsStyleStatus()")), /window\.confirm\(/);
});

test("Windhawk style apply uses visible startup preset rather than a stale global theme", () => {
  const src=fs.readFileSync(path.join(__dirname,"../main.js"),"utf8");
  const start=src.indexOf('ipcMain.handle("theme-studio-windhawk-apply-selected"');
  const end=src.indexOf('ipcMain.handle("theme-studio-windhawk-open-mod"',start);
  assert.match(src.slice(start,end),/loadTheme\(resolveDisplayedThemeName\(settings\)\)/);
});
