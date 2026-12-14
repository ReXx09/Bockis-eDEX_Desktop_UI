'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const vm=require('node:vm');
const policy=require('../src/renderer/performance-profile');
const {snapshot}=require('../lib/resource-status');
const store=require('../lib/settings-store');
const preset=require('../src/renderer/preset-model');
const root=path.resolve(__dirname,'..');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
test('Performance defaults preserve the previous telemetry and effects rates; invalid values are rejected to defaults',()=>{
 assert.deepEqual(policy.intervals(),{net:12000,traffic:6000,cpu:5000,mem:5000,sys:12000,hw:30000,top:15000,sensor:2000,globe:200,rain:140});
 assert.deepEqual(policy.normalize({sensorMs:0,telemetryFactor:'2',globeFps:1000,rainFps:Infinity,layout:{}}),policy.defaults);
 assert.deepEqual(policy.intervals(policy.modes.eco),{net:36000,traffic:18000,cpu:15000,mem:15000,sys:36000,hw:90000,top:45000,sensor:6000,globe:500,rain:1000/3});
 assert.deepEqual(policy.profiles({'__proto__':{},'constructor':{},'3':[], '-1':{sensorMs:4000}}),{'-1':{...policy.defaults,sensorMs:4000}});
});
test('Monitor performance profiles persist independently; layouts and preset snapshots are unaffected',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-perf-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const layouts={'1':{layout:{clock:{gx:3,gy:4,gw:4,gh:5}}},'2':{layout:{ram:{gx:1,gy:2,gw:6,gh:7}}}};
 const presets=[{name:'Saved',settings:{theme:'tron'},layout:layouts['1'],displayLayouts:layouts}];
 let saved=store.saveSettings(dir,{displayLayouts:layouts,presets,activePresetName:'Saved'});
 const layoutBefore=JSON.stringify(saved.displayLayouts),presetBefore=JSON.stringify(saved.presets);
 saved=store.saveSettings(dir,{displayPerformanceProfiles:policy.update(saved,1,policy.modes.eco)});
 saved=store.saveSettings(dir,{displayPerformanceProfiles:policy.update(saved,2,policy.modes.balanced)});
 saved=store.loadSettings(dir);
 assert.deepEqual(policy.effective(saved,1),policy.modes.eco);assert.deepEqual(policy.effective(saved,2),policy.modes.balanced);assert.deepEqual(policy.effective(saved,3),policy.defaults);
 assert.equal(JSON.stringify(saved.displayLayouts),layoutBefore);assert.equal(JSON.stringify(saved.presets),presetBefore);assert.equal(saved.activePresetName,'Saved');
 assert.equal(Object.hasOwn(preset.snapshot(saved),'displayPerformanceProfiles'),false);
 assert.equal(Object.hasOwn(preset.apply(saved,saved.presets[0],1),'displayPerformanceProfiles'),false);
 assert.deepEqual(store.saveSettings(dir,{rainSpeed:2}).displayPerformanceProfiles,saved.displayPerformanceProfiles);
});
test('Resource diagnostics report only measured Electron processes and selected helper status, not credentials or invented data',()=>{
 const data=snapshot([{type:'Browser',pid:42,cpu:{percentCPUUsage:2.5},memory:{workingSetSize:10240}},{type:'GPU',pid:43,cpu:{percentCPUUsage:0},memory:{workingSetSize:20480}}],{pid:99,requests:12,cacheHits:3,coalesced:4,helperPath:'C:/private',lastSample:{elevated:false,pawnIoService:'running',sensors:[1]}},{successes:5,failures:1,token:'secret'},123);
 assert.equal(data.cpuTotal,2.5);assert.equal(data.ramTotalMiB,30);assert.equal(data.sampleAt,123);assert.equal(data.hardware.elevated,false);assert.equal(data.connect.enabled,true);assert.equal(data.hardware.coalesced,4);assert.doesNotMatch(JSON.stringify(data),/secret|private|sensors/);
 const missing=snapshot([{pid:42,type:'Tab',cpu:{percentCPUUsage:NaN}}],{},null,0);assert.equal(missing.cpuTotal,null);assert.equal(missing.ramTotalMiB,null);assert.equal(missing.connect.enabled,false);assert.equal(missing.hardware.pid,null);
});
test('Changing a running effects profile re-arms existing polling timers only and stops cleanly',()=>{
 let next=1;const timers=new Map();const ids=new Set(['mod_cpuinfo','mod_ramwatcher','mod_netstat','mod_conninfo','sys_uptime','mod_toplist_table','mod_hardwareInspector']);
 const document={getElementById:id=>ids.has(id)?{isConnected:false}:null,querySelector:s=>s.includes('data-hardware-status') || s==="#mod_hardwareInspector" ? {} : null,querySelectorAll:()=>[],visibilityState:'visible'};
 const window={edexPerformanceProfile:policy};const sandbox={window,document,setInterval:(fn,ms)=>{const id=next++;timers.set(id,ms);return id;},clearInterval:id=>timers.delete(id)};
 vm.runInNewContext(source('src/edex-effects.js'),sandbox);
 const effects=window.edexEffects;effects.start();assert.equal(timers.size,8);assert.deepEqual([...timers.values()].sort((a,b)=>a-b),[2000,5000,5000,6000,12000,12000,15000,30000]);
 effects.setPerformanceProfile(policy.modes.eco);assert.equal(timers.size,8);assert.deepEqual([...timers.values()].sort((a,b)=>a-b),[6000,15000,15000,18000,36000,36000,45000,90000]);
 const old=[...timers.keys()];effects.setPerformanceProfile(policy.modes.eco);assert.deepEqual([...timers.keys()],old);
 assert.equal(effects.performanceStatus().intervals.globe,500);assert.equal(effects.performanceStatus().active.sensor,true);effects.stop();assert.equal(timers.size,0);
 effects.setPerformanceProfile(policy.modes.standard);assert.equal(timers.size,0);assert.equal(effects.performanceStatus().active.sensor,false);
});
test('Hardware polling ignores setup-only markers outside the active workspace',()=>{
 let next=1;const timers=new Map();
 const workspace={querySelector:()=>null};
 const document={
  getElementById:id=>id==='workspace'?workspace:null,
  querySelector:s=>s.includes('data-hardware-status')?{}:null,
  querySelectorAll:()=>[],
  visibilityState:'visible'
 };
 const window={edexPerformanceProfile:policy};
 const sandbox={window,document,setInterval:(fn,ms)=>{const id=next++;timers.set(id,ms);return id;},clearInterval:id=>timers.delete(id)};
 vm.runInNewContext(source('src/edex-effects.js'),sandbox);
 const effects=window.edexEffects;effects.start();
 assert.equal(effects.performanceStatus().active.sensor,false);
 assert.equal([...timers.values()].includes(policy.defaults.sensorMs),false);
 effects.stop();
});
test('Performance IPC only permits trusted monitor windows and does not invoke layout rebuild or global settings broadcast',()=>{
 const main=source('main.js'),preload=source('preload.js'),renderer=source('src/renderer.js'),html=source('src/index.html');
 const handlers=main.slice(main.indexOf('ipcMain.handle("get-resource-status"'),main.indexOf('ipcMain.handle("get-net-status"'));
 assert.match(handlers,/requireTrustedWindow\(event\)/);assert.match(handlers,/getWindowDisplayId\(win\)/);assert.match(handlers,/windows.values\(\)/);assert.match(handlers,/performanceCommit: \{ draft: profile, expected \}/);assert.doesNotMatch(handlers,/getSnapshot\(|broadcast\(|displayLayoutPatch|rezoomAllWindows/);
 assert.match(main,/delete globalPatch.displayPerformanceProfiles/);assert.match(preload,/ipcRenderer.invoke\("save-performance-profile", profile, expected\)/);
 assert.match(renderer,/performanceManager\?\.show\(entry.panel === "performance"\)/);assert.match(renderer,/__performanceManager\?\.dispose\(\)/);
 assert.ok(html.indexOf('renderer/performance-profile.js')<html.indexOf('edex-effects.js'));
});

test('Sensor polling skips hidden dashboards and ignores duplicate ticks during a read', async () => {
 const timers = new Map();
 let hidden = true;
 let requests = 0;
 let release;
 const reading = new Promise(resolve => { release = resolve; });
 const panel = { isConnected: true, closest: () => hidden ? panel : null, getClientRects: () => [{}] };
 const status = { dataset: {}, closest: () => panel };
 const document = {
  visibilityState: 'visible',
  getElementById: id => id === 'workspace' ? { querySelector: () => panel } : null,
  querySelectorAll: selector => selector === '[data-hardware-status]' ? [status] : []
 };
 const window = {
  edexPerformanceProfile: policy,
  edex: { getHardwareSensorData: () => { requests++; return reading; } }
 };
 vm.runInNewContext(source('src/edex-effects.js'), {
  window, document, getComputedStyle: () => ({ visibility: 'visible' }),
  setInterval: (fn, ms) => { timers.set(ms, fn); return ms; },
  clearInterval: id => timers.delete(id)
 });
 window.edexEffects.start();
 assert.equal(requests, 0);
 hidden = false;
 const tick = timers.get(policy.defaults.sensorMs);
 tick();
 tick();
 assert.equal(requests, 1);
 release({ state: 'ready', sensors: [] });
 await reading;
 await Promise.resolve();
 document.visibilityState = 'hidden';
 tick();
 assert.equal(requests, 1);
 window.edexEffects.stop();
});
