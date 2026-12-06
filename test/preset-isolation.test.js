'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const model = require('../src/renderer/preset-model');
const monitorLayout = require('../src/renderer/monitor-layout-settings');
const {loadSettings, saveSettings, backupPresetState} = require('../lib/settings-store');
const source = fs.readFileSync(path.join(__dirname,'../main.js'),'utf8');
const renderer = fs.readFileSync(path.join(__dirname,'../src/renderer.js'),'utf8');
const layout = x => ({layout:{clock:{x,zone:'workspace'}},uiScale:1});
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'bockis-preset-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  let handler; const broadcasts=[]; const writes=[];
  const settings = saveSettings(dir,{
    theme:'tron', startWithWindows:true,
    displayLayouts:{'1':layout(1),'2':layout(2),'3':layout(3)},
    displayLayoutSettings:{'1':{gridSize:32,layoutMode:'2k'},'2':{gridSize:64,layoutMode:'4k'}},
    connectionProfiles:[{name:'Private SSH',host:'example.test',user:'localuser',identityFile:'C:/private/key'}],
    hardwareDashboard:{sensorMappings:{'cpu.temperature':'manual-cpu'},overviewTemplate:'custom',customLayout:[{x:0,y:0,w:2,h:1,type:'bar',metric:'cpu.load'}]}
  });
  const context = {
    settings, monitorLayout, presetModel:model, backupPresetState, pendingWidgetTransfers:new Map(),
    requireTrustedWindow(){}, getSenderWindow:()=>({}),getWindowDisplayId:()=>2,
    screen:{getPrimaryDisplay:()=>({id:1})},ipcMain:{handle:(_,fn)=>handler=fn},
    app:{getPath:()=>dir},process:{platform:'linux'},resolveThemeName:n=>n||'tron',loadTheme:n=>({name:n}),listDisplays:()=>[{id:1},{id:2},{id:3}],
    saveSettings:(...args)=>{writes.push(args[1]);return saveSettings(...args);},loadSettings,themeStudioStore:null,
    broadcast:(name,payload)=>broadcasts.push({name,payload}),scheduleWallpaper(){},rezoomAllWindows(){},appLog:{info(){},error(){}}
  };
  const start=source.indexOf('ipcMain.handle("save-settings", (event, patch) => {');
  const end=source.indexOf('\nipcMain.handle("save-display-layout"',start);
  assert.ok(start>=0&&end>start); vm.runInNewContext(source.slice(start,end),context);
  return {dir,context,writes,broadcasts,call:patch=>handler({},patch),read:()=>loadSettings(dir)};
}
test('preset IPC captures independent monitor profiles and excludes global/private settings', t=>{
  const f=fixture(t); f.call({presetAction:{type:'create',name:'Original',layout:layout(22)}});
  const p=f.read().presets[0];
  assert.equal(p.layout.layout.clock.x,22);
  assert.equal(p.displayLayouts['1'].layout.clock.x,1);
  assert.equal(p.displayLayouts['2'].layout.clock.x,22);
  assert.equal(p.settings.displayLayoutSettings['1'].gridSize,32);
  assert.equal(p.settings.displayLayoutSettings['2'].gridSize,64);
  assert.equal(p.settings.displayLayoutSettings['3'].gridSize,32);
  assert.equal(p.settings.hardwareDashboard.overviewTemplate,'custom');
  for(const key of ['presets','connectionProfiles','startWithWindows','startupPreset','startupPresetMode']) assert.equal(Object.hasOwn(p.settings,key),false);
  assert.equal(Object.hasOwn(p.settings.hardwareDashboard,'sensorMappings'),false);
  assert.equal(f.writes.length,1);
  assert.throws(()=>f.call({presetAction:{type:'create',name:'Original',layout:layout(0)}}),/existiert bereits/);
});
test('normal settings and layout save cannot overwrite a preset, even through stale legacy IPC',t=>{
  const f=fixture(t); f.call({presetAction:{type:'create',name:'Original',layout:layout(22)}});
  const original=f.read().presets;
  f.call({theme:'blade',gridSize:48,startupPreset:'Original',startupPresetMode:'preset',refreshStartupPreset:'Original',presets:[],displayLayout:layout(999)});
  const now=f.read();assert.deepEqual(now.presets,original);assert.equal(now.theme,'blade');assert.equal(now.displayLayouts['2'].layout.clock.x,999);assert.equal(now.displayLayoutSettings['2'].gridSize,48);
});
test('loading a preset is one settings transaction, restores matching monitors and leaves unrelated global values alone',t=>{
  const f=fixture(t);f.call({presetAction:{type:'create',name:'Original',layout:layout(22)}});const original=f.read().presets;
  f.call({theme:'blade',gridSize:48,displayLayout:layout(999),connectionProfiles:[{name:'Other',host:'new.example',user:'changed'}]});
  f.call({hardwareDashboard:{sensorMappings:{'cpu.temperature':'new-sensor'}}});
  const before=f.read();const writes=f.writes.length;
  const result=f.call({presetAction:{type:'apply',name:'Original'}});const after=f.read();
  assert.equal(f.writes.length,writes+1);assert.equal(after.theme,'tron');assert.deepEqual(after.presets,original);
  assert.equal(after.displayLayouts['1'].layout.clock.x,1);assert.equal(after.displayLayouts['2'].layout.clock.x,22);assert.equal(after.displayLayouts['3'].layout.clock.x,3);
  assert.equal(after.displayLayoutSettings['2'].gridSize,64);assert.deepEqual(after.connectionProfiles,before.connectionProfiles);assert.deepEqual(after.hardwareDashboard.sensorMappings,before.hardwareDashboard.sensorMappings);assert.equal(after.hardwareDashboard.overviewTemplate,'custom');
  assert.equal(result.presetApplied,true);assert.equal(f.broadcasts.at(-1).payload.presetApplied,true);
  const backup=JSON.parse(fs.readFileSync(path.join(f.dir,'organizer-settings.before-preset-apply.json'),'utf8'));assert.equal(backup.theme,'blade');assert.equal(backup.displayLayouts['2'].layout.clock.x,999);
});
test('explicit update and delete back up the previous original; delete clears startup selection',t=>{
  const f=fixture(t);f.call({presetAction:{type:'create',name:'Original',layout:layout(22)}});f.call({theme:'blade',startupPreset:'Original',startupPresetMode:'preset'});
  f.call({presetAction:{type:'update',name:'Original',layout:layout(33)}});
  assert.equal(f.read().presets[0].settings.theme,'blade');assert.equal(f.read().presets[0].layout.layout.clock.x,33);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir,'organizer-settings.before-preset-update.json'),'utf8')).presets[0].settings.theme,'tron');
  f.call({presetAction:{type:'delete',name:'Original'}});const now=f.read();assert.equal(now.presets.length,0);assert.equal(now.startupPreset,'');assert.equal(now.startupPresetMode,'last');
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir,'organizer-settings.before-preset-delete.json'),'utf8')).presets[0].settings.theme,'blade');
});
test('legacy startup presets do not cause implicit resets after upgrade, and original data can be backed up',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-migrate-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'organizer-settings.json');const old={theme:'blade',startupPreset:'Old',presets:[{name:'Old',settings:{theme:'tron'},layout:layout(1)}]};fs.writeFileSync(file,JSON.stringify(old));
  assert.equal(loadSettings(dir).startupPresetMode,'last');backupPresetState(dir,'migration');saveSettings(dir,{theme:'blade'});backupPresetState(dir,'migration');assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'organizer-settings.before-preset-migration.json'),'utf8')),old);
  assert.match(source,/if \(settings\.startupPresetMode === "preset" && settings\.startupPreset\)/);assert.doesNotMatch(renderer,/\.refreshStartupPreset\s*=/);assert.doesNotMatch(renderer,/\.\.\.startupPreset\.settings/);
});
test('no silent 20-preset limit; malformed settings/layouts are not interpreted as valid presets',()=>{
  const list=Array.from({length:25},(_,i)=>({name:`P${i}`,settings:{},layout:layout(i)}));
  assert.deepEqual(model.normalize([...list,{name:'bad',settings:'bad',layout:[]},{name:'bad2',settings:{},layout:{layout:[]}}]).map(p=>p.name),list.map(p=>p.name));
  assert.throws(()=>model.capture({},'bad',1,{layout:[]}),/Ungültiges/);
});
test('legacy layout applies to primary only and unknown monitor profiles remain intact',()=>{
  const current={displayLayouts:{1:layout(1),2:layout(2)},displayLayoutSettings:{2:{gridSize:64},3:{gridSize:72}}};
  const patch=model.apply(current,{name:'legacy',settings:{gridSize:48},layout:layout(9)},1);
  assert.deepEqual(Object.keys(patch.displayLayouts),['1']);assert.equal(patch.displayLayoutSettings['1'].gridSize,48);assert.equal(patch.displayLayoutSettings['2'].gridSize,64);assert.equal(patch.displayLayoutSettings['3'].gridSize,72);
});
test('pending panel transfer blocks a preset apply without mutating state',t=>{
  const f=fixture(t);f.call({presetAction:{type:'create',name:'Original',layout:layout(22)}});f.context.pendingWidgetTransfers.set('transfer',{});const count=f.writes.length;assert.throws(()=>f.call({presetAction:{type:'apply',name:'Original'}}),/Panel-Übertragung/);assert.equal(f.writes.length,count);
});

test('TEST -> B -> TEST replaces modern layout map; stale writes cannot change restored positions', t=>{
  const f=fixture(t);
  const a={layout:{clock:{gx:3,gy:4,gw:7,gh:5,zone:'edge',locked:true},hwinfo:{gx:22,gy:6,gw:18,gh:12,zone:'workspace'},ram:{gx:0,gy:0,gw:4,gh:8,minimized:true}},pathCards:[{id:'p',path:'C:/',gx:7,gy:9,gw:12,gh:10,tabs:[{id:'p:root',path:'C:/',iconView:'list'}]}],uiScale:0.9,dockEnabled:true};
  f.call({presetAction:{type:'create',name:'TEST',layout:a}});
  f.call({displayLayout:layout(99)});
  f.context.settings=saveSettings(f.dir,{displayLayouts:{'4':layout(44)}});
  f.call({presetAction:{type:'create',name:'B',layout:layout(99)}});
  const originals=f.read().presets;
  f.call({presetAction:{type:'apply',name:'B'}});
  f.call({presetAction:{type:'apply',name:'TEST'}});
  const restored=f.read();
  assert.deepEqual(restored.displayLayouts['2'].layout,a.layout);
  assert.deepEqual(restored.displayLayouts['2'].pathCards,a.pathCards);
  assert.equal(restored.displayLayouts['2'].uiScale,0.9);
  assert.equal(restored.displayLayouts['2'].preservePresetGeometry,true);
  assert.equal(restored.displayLayouts['2'].presetTaskDockFixed,true);
  assert.equal(restored.displayLayouts['4'],undefined);
  assert.deepEqual(restored.presets,originals);
  assert.equal(restored.presetLayoutRevision,2);
  assert.throws(()=>f.call({displayLayout:{...layout(77),layoutRevision:1}}),/älteren Preset/);
  assert.throws(()=>f.call({presetAction:{type:'update',name:'TEST',layout:{...layout(77),layoutRevision:1}}}),/älteren Preset/);
  assert.deepEqual(f.read(),restored);
  let saveLayout;
  f.context.ipcMain.handle=(_,fn)=>saveLayout=fn;
  const start=source.indexOf('ipcMain.handle("save-display-layout"');
  const end=source.indexOf('ipcMain.handle("raise-overlay"',start);
  vm.runInNewContext(source.slice(start,end),f.context);
  assert.throws(()=>saveLayout({},layout(77)),/älteren Preset/);
  saveLayout({}, {...restored.displayLayouts['2'],layoutRevision:2});
  assert.deepEqual(f.read().displayLayouts['2'].layout,a.layout);
  assert.deepEqual(f.read().presets,originals);
});

test('legacy single-monitor preset retains other monitor layout entries',t=>{
  const f=fixture(t);
  f.context.settings=saveSettings(f.dir,{presets:[{name:'legacy',settings:{},layout:layout(7)}]});
  f.call({presetAction:{type:'apply',name:'legacy'}});
  assert.equal(f.read().displayLayouts['1'].layout.clock.x,7);
  assert.equal(f.read().displayLayouts['2'].layout.clock.x,2);
});

test('settings broadcast keeps the receiving monitor profile rather than adopting the global grid',()=>{
  const state={displayId:2,settings:{gridSize:32}};
  const payload={settings:{gridSize:32,displayLayoutSettings:{'2':{gridSize:64,layoutMode:'4k'}}}};
  const line=renderer.split('\n').find(line=>line.includes('state.settings = window.edexMonitorLayout.effective(payload.settings'));
  assert.ok(line);vm.runInNewContext(line,{state,payload,window:{edexMonitorLayout:monitorLayout}});
  assert.equal(state.settings.gridSize,64);assert.equal(state.settings.layoutMode,'4k');
});
test('ordinary settings IPC cannot inject a map of other monitor layouts',t=>{
  const f=fixture(t);const original=f.read().displayLayouts;
  f.call({displayLayouts:{'1':layout(999)},theme:'blade'});
  assert.deepEqual(f.read().displayLayouts,original);
});

test('retired-panel cleanup uses the current layout map and preserves other active panels and originals',t=>{
  const f=fixture(t);
  f.context.settings=saveSettings(f.dir,{displayLayouts:{'1':{layout:{clock:{x:1},hw:{x:9}}},'2':{layout:{clock:{x:2},hw:{x:8}}}}});
  f.call({presetAction:{type:'create',name:'TEST',layout:{layout:{clock:{x:2},hw:{x:8}}}}});
  f.call({presetAction:{type:'apply',name:'TEST'}});
  const originals=f.read().presets;
  assert.throws(()=>f.call({retiredPanelCleanup:{ids:['hw'],layoutRevision:0}}),/älteren Preset/);
  f.call({retiredPanelCleanup:{ids:['hw','clock'],layoutRevision:1}});
  const now=f.read();assert.equal(now.displayLayouts['1'].layout.hw,undefined);assert.equal(now.displayLayouts['2'].layout.hw,undefined);
  assert.equal(now.displayLayouts['1'].layout.clock.x,1);assert.equal(now.displayLayouts['2'].layout.clock.x,2);assert.deepEqual(now.presets,originals);
});
