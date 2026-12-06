'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const model=require('../src/panels/hardware-overview-model');
const plugin=require('../touch-portal/BOCKIS-eDEX-Connect/overview');
const view=require('../src/panels/hardware-overview-view');
const options=require('../src/panels/hardware-dashboard-options');
const {saveSettings,loadSettings}=require('../lib/settings-store');
test('overview preferences survive settings round trip and reject unknown slots and metrics',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-overview-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 saveSettings(dir,{hardwareDashboard:{view:'overview',overviewSlots:{Center:'gpu.load','Left Bar 2':'drive:E:',invalid:'cpu.load','Top Left':'<script>'},sensorMappings:{'cpu.temperature':'manual'}}});
 saveSettings(dir,{wallpaper:'grid'});const saved=loadSettings(dir).hardwareDashboard;
 assert.equal(saved.view,'overview');assert.deepEqual(saved.overviewSlots,{Center:'gpu.load','Left Bar 2':'drive:E:'});assert.equal(saved.sensorMappings['cpu.temperature'],'manual');assert.equal(options.normalize({view:'bad'}).view,'classic');
});
test('desktop and plugin use identical slot resolution including zero, missing and throughput',()=>{
 const values=model.fromModel({cpu:{load:0},ram:{used:4,total:16},drives:[{name:'E:\\',free:200,total:400}]},'ready',{download:1048576});
 const slots={Center:'cpu.load','Left Bar 1':'ram.free','Left Bar 2':'drive:E:','Right Bar 1':'network.download'};
 for(const key of Object.keys(model.defaults))assert.deepEqual(model.resolve(values,key,slots),plugin.resolve(values,key,slots));
 assert.equal(model.resolve(values,'Center',slots).text,'0 %');assert.equal(model.resolve(values,'Left Bar 1',slots).text,'12 GB');assert.equal(model.resolve(values,'Left Bar 2',slots).pct,50);assert.equal(model.resolve(values,'Right Bar 1',slots).text,'1 MIB/S');
 const svg=view.svg(values,slots);assert.match(svg,/0 %/);assert.match(svg,/12 GB/);assert.match(svg,/200 GB/);assert.match(svg,/N\/V/);assert.match(svg,/viewBox="0 0 800 450"/);assert.doesNotMatch(view.svg({...values,status:'offline'},slots),/200 GB/);
});
test('shared model sources are kept identical',()=>assert.equal(fs.readFileSync(path.join(__dirname,'../src/panels/hardware-overview-model.js'),'utf8'),fs.readFileSync(path.join(__dirname,'../touch-portal/BOCKIS-eDEX-Connect/overview.js'),'utf8')));
test('designer rejects collisions without mutating draft, supports resize and add',()=>{
 const layout=[{x:0,y:0,w:1,h:1,type:'dial',metric:'cpu.load'},{x:1,y:0,w:1,h:1,type:'number',metric:'gpu.load'}];
 assert.throws(()=>view.changeModule(layout,0,{w:2}));assert.equal(layout[0].w,1);
 assert.equal(view.changeModule(layout,0,{y:1,w:2})[0].w,2);
 assert.equal(view.addModule(layout)[2].x,2);assert.throws(()=>view.addModule(model.normalizeLayout()));
 assert.match(view.designerHtml(layout,0,[['cpu.load','CPU']]),/data-custom-grid/);
});

test('gauge metadata preserves legacy resolution and distinguishes free capacity from utilization',()=>{
 const values={status:'ready','cpu.temperature':86,'gpu.temperature':41,'cpu.load':95,'ram.used':2,'ram.total':32,'vram.used':2,'vram.total':24,drives:[{name:'C:',free:380,total:400}]};
 const slots={Center:'cpu.temperature','Bottom Right':'cpu.load','Left Bar 1':'ram.free','Left Bar 2':'drive:C:'};
 assert.deepEqual(model.resolve(values,'Center',slots),{label:'CPU TEMP',text:'86 C',pct:86/110*100});
 assert.equal(model.resolveReading(values,'Center',slots).value,86);
 const svg=view.svg(values,slots);
 assert.match(svg,/ov-fill tone-critical/);
 assert.match(svg,/ov-segment-on tone-low/);
 const freeOnly={...values,'cpu.temperature':null,'cpu.load':null,'gpu.temperature':null};
 assert.doesNotMatch(view.svg(freeOnly,slots),/ov-fill tone-critical|ov-segment-on tone-critical/);
 const exported=require('../lib/overview-export').makeExport({state:'ready',cpu:{temperature:86}}, {mode:'mirror'},{}).svg;
 assert.match(exported,/--ov-critical:#ff6262/);
 assert.match(exported,/ov-fill tone-critical/);
});
