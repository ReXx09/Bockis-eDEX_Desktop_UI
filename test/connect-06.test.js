'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const model=require('../src/panels/hardware-overview-model');
const {normalize}=require('../src/panels/hardware-dashboard-options');
const {svg}=require('../src/panels/hardware-overview-view');
const {drawOverview}=require('../touch-portal/BOCKIS-eDEX-Connect/visuals');
const {createConnect}=require('../lib/touch-portal-connect');
const {fetchHardware}=require('../touch-portal/BOCKIS-eDEX-Connect/plugin');
test('template validation and theme accent overrides',()=>{
 assert.equal(normalize({overviewTemplate:'grid'}).overviewTemplate,'grid');
 assert.equal(normalize({overviewTemplate:'unknown'}).overviewTemplate,'hud');
 assert.equal(model.themeAccent({colors:{r:12,g:34,b:56}}),'#0c2238');
 assert.equal(model.themeAccent({colors:{r:256,g:34,b:56}}),null);
 assert.equal(model.selectAccent('auto','#0c2238'),'#0c2238');
 assert.equal(model.selectAccent('amber','#0c2238'),'amber');
 assert.equal(model.selectAccent('auto','invalid'),'cyan');
});
test('both renderers support grid, preserve slots and respond to accent',()=>{
 const v={status:'ready','cpu.load':0};const slots={Center:'cpu.load'};
 assert.match(svg(v,slots,'grid'),/GRID/);assert.match(svg(v,slots,'grid'),/0 %/);
 assert.notEqual(svg(v,slots,'grid'),svg(v,slots,'hud'));
 const a=drawOverview(v,'#ffbb33',slots,'grid');
 assert.notEqual(a,drawOverview(v,'#22ddff',slots,'grid'));
 assert.notEqual(a,drawOverview(v,'#ffbb33',slots,'hud'));
 const b=Buffer.from(a,'base64');assert.equal(b.readUInt32BE(16),800);assert.equal(b.readUInt32BE(20),450);
});
test('authenticated bridge transmits template and saved theme accent',async()=>{
 const bridge=createConnect({port:0,getSnapshot:()=>({state:'ready',sensors:[]}),getSettings:()=>({hardwareDashboard:{overviewTemplate:'grid'}}),getTheme:()=>({colors:{r:12,g:34,b:56}})});
 const port=await bridge.start();try{const data=await fetchHardware(bridge.token,port);assert.equal(data.overviewTemplate,'grid');assert.equal(data.themeAccent,'#0c2238');}finally{await bridge.stop();}
});
