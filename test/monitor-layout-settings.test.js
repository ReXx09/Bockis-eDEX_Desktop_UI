const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const m=require('../src/renderer/monitor-layout-settings');const {loadSettings,saveSettings}=require('../lib/settings-store');
test('monitor layout changes only affect the selected monitor and persist across reloads',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-monitor-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 let settings=saveSettings(dir,{displayLayouts:{1:{layout:{clock:{zone:'edge',x:10,w:20}}},2:{layout:{clock:{zone:'edge',x:15,w:20}}}}});
 settings=saveSettings(dir,m.scopedPatch(settings,{windowZoneEnabled:false,edgeZoneEnabled:false,gridSize:48},[2]));
 settings=loadSettings(dir);assert.equal(m.effective(settings,1).windowZoneEnabled,true);assert.equal(m.effective(settings,2).windowZoneEnabled,false);assert.equal(m.effective(settings,2).gridSize,48);assert.equal(m.effective(settings,1).gridSize,32);
 assert.equal(settings.displayLayouts[1].layout.clock.zone,'edge');assert.deepEqual(settings.displayLayouts[2].layout.clock,{zone:'workspace',x:15,w:20,previousEdgePosition:{x:15,w:20}});
 settings=saveSettings(dir,{theme:'tron'});assert.equal(m.effective(settings,2).gridSize,48);
});
test('explicit multi-display application keeps disconnected profiles and validates edge availability',()=>{
 const settings={windowZoneEnabled:true,edgeZoneEnabled:true,gridSize:32,displayLayoutSettings:{3:{gridSize:72}}};const patch=m.scopedPatch(settings,{gridSize:40,windowZoneEnabled:false,edgeZoneEnabled:true},[1,2]);const next={...settings,...patch};assert.equal(m.effective(next,1).edgeZoneEnabled,false);assert.equal(m.effective(next,2).gridSize,40);assert.equal(m.effective(next,3).gridSize,72);assert.equal(m.effective(next,3).edgeZoneEnabled,true);
});
test('zone migration retains all panels, metadata, size, and original position',()=>{
 const layout={clock:{zone:'edge',gx:1,gy:3,gw:4,gh:5,title:'clock',locked:true},cpu:{zone:'workspace',gx:6}};const next=m.normalizeLayout(layout,{windowZoneEnabled:false});assert.deepEqual(next.clock,{...layout.clock,zone:'workspace',previousEdgePosition:{gx:1,gy:3,gw:4,gh:5}});assert.deepEqual(next.cpu,layout.cpu);assert.equal(layout.clock.zone,'edge');assert.deepEqual(m.normalizeLayout(next,{windowZoneEnabled:false}),next);
});
test('explicit restoration restores edge geometry without touching other panels or mutating input',()=>{
 const layout={clock:{zone:'workspace',gx:7,gy:8,gw:2,gh:2,previousEdgePosition:{gx:1,gy:2,gw:4,gh:5}},cpu:{zone:'workspace',gx:6}};
 const restored=m.restoreEdgePositions(layout,{windowZoneEnabled:true,edgeZoneEnabled:true});
 assert.deepEqual(restored.clock,{zone:'edge',gx:1,gy:2,gw:4,gh:5});assert.deepEqual(restored.cpu,layout.cpu);assert.equal(layout.clock.zone,'workspace');assert.equal(m.restoreEdgePositions(layout,{windowZoneEnabled:false}),layout);
});
