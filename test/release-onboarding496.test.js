'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {loadSettings,saveSettings,backupPresetState,DEFAULTS} = require('../lib/settings-store');
const release = require('../lib/release-onboarding');
const monitorLayout = require('../src/renderer/monitor-layout-settings');
const model = require('../src/renderer/preset-model');
const version = require('../package.json').displayVersion;
const main = fs.readFileSync(path.join(__dirname,'../main.js'),'utf8');
const renderer = fs.readFileSync(path.join(__dirname,'../src/renderer.js'),'utf8');
const tour = fs.readFileSync(path.join(__dirname,'../src/first-run/first-run.js'),'utf8');
const layout = x => ({layout:{clock:{x,zone:'workspace'}},uiScale:1});
const fixture = t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-release496-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  saveSettings(dir,{firstRun:{completed:true,showTips:false},locale:'en',theme:'blade',gridSize:64,windowZoneUnit:'raster',startWithWindows:true,taskbarIntegrationEnabled:true,displayLayouts:{1:layout(55),2:layout(77)},displayLayoutSettings:{1:{gridSize:64},2:{gridSize:96}},presets:[{name:'My preset',settings:{theme:'tron',gridSize:48},layout:layout(100)}],startupPreset:'My preset',startupPresetMode:'preset',hardwareDashboard:{sensorMappings:{'cpu.temperature':'manual-cpu'}},panelTours:{seen:{clock:true},disabled:{cpu:true}},connectionProfiles:[{name:'private',host:'example.test',user:'user'}]});
  return dir;
};
test('new installation uses first setup, old completed profiles receive one update choice',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-release-new-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  assert.equal(release.releaseMode(loadSettings(dir),version),'first');
  saveSettings(dir,{releaseOnboarding:{version,tourPending:false}});
  assert.equal(loadSettings(dir).firstRun.completed,false);
  assert.equal(release.releaseMode(loadSettings(dir),version),'none');
  fs.writeFileSync(path.join(dir,'organizer-settings.json'),JSON.stringify({theme:'tron'}));
  assert.equal(release.releaseMode(loadSettings(dir),version),'update');
});
test('version comparison does not rerun on normal starts, equivalent versions, or downgrades',()=>{
  const s={firstRun:{completed:true},releaseOnboarding:{version:'1.2.15.0',tourPending:true}};
  assert.equal(release.releaseMode(s,'1.2.15'),'none');
  assert.equal(release.releaseMode(s,'1.2.14.0'),'none');
  assert.equal(release.releaseMode(s,'1.2.16.0'),'update');
});
test('keeping the current desktop does not replace layouts, tours, or saved presets',t=>{
  const dir=fixture(t), before=loadSettings(dir);
  const patch=release.releasePatch(before,version,{kind:'keep'},1);
  assert.deepEqual(Object.keys(patch).sort(),['releaseOnboarding','startupPreset','startupPresetMode']);
  const after=saveSettings(dir,patch);
  assert.deepEqual(after.displayLayouts,before.displayLayouts);assert.deepEqual(after.presets,before.presets);assert.deepEqual(after.panelTours,before.panelTours);assert.deepEqual(after.firstRun,before.firstRun);assert.equal(after.theme,before.theme);assert.equal(after.startupPresetMode,'last');assert.equal(after.releaseOnboarding.tourPending,true);assert.equal(release.releaseMode(after,version),'none');
});
test('standard preset is immutable, independent of modified working layouts and user presets',t=>{
  const dir=fixture(t),before=loadSettings(dir);
  const first=release.standardPatch(before);first.windowZoneMargins.left=999;first.hardwareDashboard.overviewSlots=[];
  const patch=release.releasePatch(before,version,{kind:'standard'},1);
  assert.deepEqual(patch.windowZoneMargins,DEFAULTS.windowZoneMargins);
  backupPresetState(dir,`release-${version}`);
  const after=saveSettings(dir,patch,{replaceDisplayLayouts:true});
  assert.equal(after.theme,'tron');assert.equal(after.gridSize,32);assert.equal(after.windowZoneUnit,'percent');assert.deepEqual(after.displayLayouts,{});assert.deepEqual(after.displayLayoutSettings,{});assert.deepEqual(after.presets,before.presets);assert.equal(after.startWithWindows,true);assert.equal(after.taskbarIntegrationEnabled,true);assert.deepEqual(after.hardwareDashboard.sensorMappings,before.hardwareDashboard.sensorMappings);assert.deepEqual(after.connectionProfiles,before.connectionProfiles);assert.deepEqual(after.firstRun,before.firstRun);assert.equal(after.locale,'en');assert.equal(after.presetLayoutRevision,1);assert.equal(after.releaseOnboarding.tourPending,true);
  const file=path.join(dir,`organizer-settings.before-preset-release-${version}.json`);const raw=fs.readFileSync(file,'utf8');backupPresetState(dir,`release-${version}`);assert.equal(fs.readFileSync(file,'utf8'),raw);assert.equal(JSON.parse(raw).theme,'blade');
});
test('user preset applies the original snapshot without modifying it or marking incomplete choices',t=>{
  const dir=fixture(t),before=loadSettings(dir);
  assert.throws(()=>release.releasePatch(before,version,{kind:'user',name:'missing'},1),/nicht gefunden/);
  assert.throws(()=>release.releasePatch(before,version,null,1),/Invalid release selection/);
  const after=saveSettings(dir,release.releasePatch(before,version,{kind:'user',name:'My preset'},1));
  assert.equal(after.displayLayouts[1].layout.clock.x,100);assert.equal(after.displayLayouts[2].layout.clock.x,77);assert.deepEqual(after.presets,before.presets);assert.equal(after.activePresetName,'My preset');assert.equal(after.releaseOnboarding.version,version);
  assert.throws(()=>release.releasePatch(after,version,{kind:'standard'},1),/No pending/);
});
const releaseIpc=(t,dir,{displayId=1,pending=true}={})=>{
  const handlers={},broadcasts=[];
  const ctx={APP_VERSION:version,releaseOnboarding:release,settings:loadSettings(dir),releaseChoicePending:pending,quitting:false,monitorLayout,backupPresetState,pendingWidgetTransfers:new Map(),requireTrustedWindow(){},getSenderWindow:()=>({}),getWindowDisplayId:()=>displayId,screen:{getPrimaryDisplay:()=>({id:1})},ipcMain:{handle:(name,fn)=>handlers[name]=fn},app:{getPath:()=>dir},resolveThemeName:n=>n,loadTheme:()=>({}),listDisplays:()=>[{id:1},{id:2}],saveSettings,broadcast:(channel,payload)=>broadcasts.push([channel,payload]),scheduleWallpaper(){},rezoomAllWindows(){},appLog:{info(){},error(){}}};
  vm.runInNewContext(main.slice(main.indexOf('ipcMain.handle("get-release-choice"'),main.indexOf('ipcMain.handle("save-settings", (event, patch) => {')),ctx);
  return {ctx,broadcasts,get:()=>handlers['get-release-choice']({}),apply:c=>handlers['apply-release-choice']({},c)};
};
test('release choice is offered in the primary renderer and applied once by the main process',t=>{
  const dir=fixture(t);
  const secondary=releaseIpc(t,dir,{displayId:2});
  assert.equal(secondary.get().pending,false);assert.throws(()=>secondary.apply({kind:'keep'}),/Hauptmonitor/);
  const ipc=releaseIpc(t,dir);
  assert.deepEqual(JSON.parse(JSON.stringify(ipc.get())),{pending:true,version,presets:['My preset']});
  assert.throws(()=>ipc.apply({kind:'reset-everything'}),/Invalid release selection/);assert.equal(ipc.ctx.releaseChoicePending,true);
  const before=loadSettings(dir),result=ipc.apply({kind:'keep'});
  assert.equal(result.applied,true);assert.equal(result.presetApplied,false);assert.equal(ipc.broadcasts.length,0);
  const after=loadSettings(dir);assert.deepEqual(after.displayLayouts,before.displayLayouts);assert.equal(after.releaseOnboarding.tourPending,true);assert.equal(release.releaseMode(after,version),'none');
  assert.throws(()=>ipc.apply({kind:'keep'}),/Keine Update-Auswahl/);assert.equal(ipc.get().pending,false);
});
test('later postpones the release choice; standard and user presets reload every monitor',t=>{
  const later=fixture(t),ipcLater=releaseIpc(t,later);
  assert.equal(ipcLater.apply({kind:'later'}).applied,false);assert.equal(release.releaseMode(loadSettings(later),version),'update');assert.equal(ipcLater.get().pending,false);
  const standard=fixture(t),ipcStandard=releaseIpc(t,standard);
  assert.equal(ipcStandard.apply({kind:'standard'}).presetApplied,true);assert.equal(ipcStandard.broadcasts[0][1].presetApplied,true);assert.equal(loadSettings(standard).theme,'tron');
  const user=fixture(t),ipcUser=releaseIpc(t,user);
  assert.throws(()=>ipcUser.apply({kind:'user',name:'missing'}),/nicht gefunden/);assert.equal(ipcUser.ctx.releaseChoicePending,true);
  assert.equal(ipcUser.apply({kind:'user',name:'My preset'}).presetApplied,true);assert.equal(loadSettings(user).activePresetName,'My preset');
});
test('failed settings replacement cannot consume the release selection or overwrite existing data',t=>{
  const dir=fixture(t),file=path.join(dir,'organizer-settings.json'),before=fs.readFileSync(file,'utf8'),s=loadSettings(dir);const original=fs.renameSync;
  t.mock.method(fs,'renameSync',(...args)=>{if(args[1]===file)throw Error('disk failed');return original(...args);});
  assert.throws(()=>saveSettings(dir,release.releasePatch(s,version,{kind:'standard'},1),{replaceDisplayLayouts:true}),/disk failed/);
  assert.equal(fs.readFileSync(file,'utf8'),before);assert.equal(release.releaseMode(loadSettings(dir),version),'update');
});
test('main IPC only acknowledges current primary-monitor update tour; ordinary settings cannot forge version marker',t=>{
  const dir=fixture(t);let handler,displayId=1;
  const s=saveSettings(dir,release.releasePatch(loadSettings(dir),version,{kind:'keep'},1));
  const ctx={APP_VERSION:version,releaseOnboarding:release,settings:s,monitorLayout,presetModel:model,backupPresetState,pendingWidgetTransfers:new Map(),requireTrustedWindow(){},getSenderWindow:()=>({}),getWindowDisplayId:()=>displayId,screen:{getPrimaryDisplay:()=>({id:1})},ipcMain:{handle:(_,fn)=>handler=fn},app:{getPath:()=>dir},process:{platform:'linux'},resolveThemeName:n=>n,loadTheme:()=>({}),listDisplays:()=>[{id:1},{id:2}],saveSettings,loadSettings,themeStudioStore:null,broadcast(){},scheduleWallpaper(){},rezoomAllWindows(){},appLog:{info(){},error(){}}};
  vm.runInNewContext(main.slice(main.indexOf('ipcMain.handle("save-settings", (event, patch) => {'),main.indexOf('\nipcMain.handle("save-display-layout"')),ctx);
  handler({},{releaseOnboarding:{version:'999.0.0',tourPending:false},snapGap:15});assert.deepEqual(loadSettings(dir).releaseOnboarding,s.releaseOnboarding);
  assert.throws(()=>handler({},{updateTourCompleted:'1.2.14.0'}),/Ungültiger/);
  displayId=2;assert.throws(()=>handler({},{updateTourCompleted:version}),/Ungültiger/);
  displayId=1;handler({},{updateTourCompleted:version});assert.equal(loadSettings(dir).releaseOnboarding.tourPending,false);
  assert.throws(()=>handler({},{presetAction:{type:'apply-standard',settings:{theme:'blade'}}}),/Ungültiger/);
  const result=handler({},{presetAction:{type:'apply-standard'}});assert.equal(result.presetApplied,true);assert.equal(loadSettings(dir).theme,'tron');assert.deepEqual(loadSettings(dir).presets,s.presets);
  assert.throws(()=>handler({},{presetAction:{type:'delete',name:'BOCKIS Standard'}}),/nicht gefunden/);
});
test('update startup defers the choice to the renderer and the update tour uses the existing tourguide only on the primary',()=>{
  assert.ok(main.indexOf('releaseChoicePending = true;') < main.indexOf('if (settings.startupPresetMode === "preset"'));
  assert.doesNotMatch(main,/showMessageBox\([^)]*updateTitle/);
  assert.ok(renderer.indexOf('await doScan();') < renderer.indexOf('window.edex.getReleaseChoice'));
  assert.ok(renderer.indexOf('window.edex.getReleaseChoice') < renderer.indexOf('state.primary && state.settings.releaseOnboarding?.tourPending'));
  assert.match(main,/if \(!releaseSelectionPending\)/);
  assert.match(renderer,/state.primary && state.settings.releaseOnboarding\?\.tourPending/);
  assert.match(renderer,/updateTourCompleted:state.appVersion/);
  assert.match(renderer,/presetAction:\{type:"apply-standard"\}/);
  assert.match(tour,/updateVersion \? \[/);
  assert.match(tour,/updateTourText2/);
});
