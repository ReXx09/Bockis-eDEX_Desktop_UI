'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {createRasterizer}=require('../lib/overview-export');
const {setTimeout:delay}=require('node:timers/promises');
const {saveSettings,loadSettings}=require('../lib/settings-store');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
test('Rasterizer reuses identical rendered PNG, releases idle window and recreates it for new content',async()=>{
 let created=0,painted=0,destroyed=0;
 class FakeWindow{constructor(){created++;this.dead=false;this.webContents={setWindowOpenHandler(){},on(){},async executeJavaScript(){painted++;return 'iVBORw0KGgoFAKE';}};}isDestroyed(){return this.dead;}destroy(){this.dead=true;destroyed++;}async loadFile(){}}
 const renderer=createRasterizer(FakeWindow,{idleMs:10});
 const image={svg:'<svg/>',width:200,height:200,background:'#000000'};
 try{assert.equal(await renderer.render(image),'iVBORw0KGgoFAKE');await renderer.render({...image});assert.equal(painted,1);await delay(40);assert.equal(destroyed,1);await renderer.render({...image,svg:'<svg><rect/></svg>'});assert.equal(created,2);assert.equal(painted,2);}finally{renderer.close();}
 await assert.rejects(renderer.render(image),/closed/);
});
test('Active preset is tracked independently of startup preset and clears on deletion',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-power-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const presets=['TEST','START'].map(name=>({name,settings:{},layout:{layout:{}}}));
 saveSettings(dir,{presets,activePresetName:'TEST',startupPreset:'START'});assert.equal(loadSettings(dir).activePresetName,'TEST');
 saveSettings(dir,{wallpaper:'grid'});assert.equal(loadSettings(dir).activePresetName,'TEST');assert.equal(loadSettings(dir).startupPreset,'START');
 saveSettings(dir,{presets:presets.slice(1)});assert.equal(loadSettings(dir).activePresetName,'');assert.equal(loadSettings(dir).startupPreset,'START');
});

test('native modal and nested confirmation suspend click-through until the last dialog closes',()=>{
 const vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../src/panels/panel-registry.js'),'utf8');
 const start=source.indexOf('const HUD_HIT_SEL');const end=source.indexOf('\nfunction fileDragBlocksHitPoll()',start);
 let open=0;const listeners={};const calls=[];
 const context={document:{body:{classList:{contains:()=>false}},visibilityState:'visible',querySelector:s=>s==='dialog[open]'&&open?{}:null,querySelectorAll:()=>[],elementsFromPoint:()=>[],addEventListener:(name,fn)=>{listeners[name]=fn;}},window:{edex:{setMouseIgnore:v=>calls.push(v),getCursorClientPoint:()=>({x:1,y:1})},addEventListener(){}},clearInterval(){},setInterval(){return 1;},fileDragBlocksHitPoll:()=>false};
 vm.runInNewContext(source.slice(start,end)+'\nsetupDesktopClickThrough("overlay");',context);
 assert.deepEqual(calls,[true]);open=1;listeners['edex:dialog-change']();assert.deepEqual(calls,[true,false]);
 open=2;listeners['edex:dialog-change']();open=1;listeners['edex:dialog-change']();assert.deepEqual(calls,[true,false]);
 open=0;listeners['edex:dialog-change']();assert.deepEqual(calls,[true,false,true]);
});

test('native embedded browser surfaces remain clickable when Electron DOM hit testing misses them',()=>{
 const vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../src/panels/panel-registry.js'),'utf8');
 const start=source.indexOf('const HUD_HIT_SEL');const end=source.indexOf('\nfunction deskIconAt(',start);
 const surface={hidden:false,getBoundingClientRect:()=>({left:20,right:220,top:30,bottom:130})};
 const document={body:{classList:{contains:()=>false}},querySelector:()=>null,querySelectorAll:selector=>selector.startsWith('[data-web-pane')?[surface]:[],elementsFromPoint:()=>[]};
 const context={document};
 vm.runInNewContext(source.slice(start,end),context);
 assert.equal(context.pointHitsHud(100,80),true);
 assert.equal(context.pointHitsHud(300,180),false);
 surface.hidden=true;
 assert.equal(context.pointHitsHud(100,80),false);
});

test('native browser surfaces hide whenever an application modal opens, even without geometric overlap',()=>{
 const vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../src/renderer/native-surfaces.js'),'utf8');
 const start=source.indexOf('  function measure(');const end=source.indexOf('\n  // A preview only exists',start);
 const modal={hidden:false,contains:()=>false,closest:()=>null};
 const surface={isConnected:true,matches:selector=>selector.includes('[data-brave-host]'),closest:()=>null,getBoundingClientRect:()=>({left:0,top:0,right:100,bottom:100,width:100,height:100})};
 const context={document:{querySelectorAll:()=>[modal]},getComputedStyle:()=>({display:'block',visibility:'visible',opacity:'1'})};
 vm.runInNewContext(source.slice(start,end)+'\nthis.measure=measure;',context);
 const info={};
 assert.equal(context.measure(surface,info),null);
 assert.equal(info.covered,true);
});
