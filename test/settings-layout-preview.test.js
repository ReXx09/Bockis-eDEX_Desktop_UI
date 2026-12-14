'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const { model, responsiveRule } = require('../src/renderer/settings-layout-preview');
const source=fs.readFileSync(require.resolve('../src/renderer/desktop-layout.js'),'utf8');
function fixture(width,height,fit=1,overrides={}) {
  const state={settings:{windowZoneEnabled:true,windowZoneMargins:{left:4,right:4,top:2,bottom:2}}};
  const context={window:{edexRendererState:state,innerWidth:width,innerHeight:height},document:{getElementById:()=>null},gridSize:()=>Math.round(32*fit)};
  vm.runInNewContext(source,context);
  return {workspace:{width,height},baseGrid:32,fit,currentGrid:Math.round(32*fit),margins:state.settings.windowZoneMargins,enabled:true,edgeEnabled:true,layout:{},boxRect:b=>b,zoneRect:context.window.edexDesktopLayout.centralZoneRect,dock:'top',uiScale:1,...overrides};
}
test('settings draft and live zone use identical effective raster across monitor sizes',()=>{
  for(const [w,h,fit] of [[1920,1080,1],[1920,1080,.75],[1280,720,.5],[1080,1920,.75],[3440,1440,1]]){
    const f=fixture(w,h,fit);const preview=model(f);
    assert.equal(preview.grid,Math.round(32*fit));
    assert.deepEqual({...preview.zone},{...f.zoneRect(f.margins)});
  }
});
test('draft grid, dock, zone and UI size can change without altering source layout',()=>{
  const f=fixture(1920,1080,1,{baseGrid:24,layout:{clock:{x:0,y:0,w:96,h:64,zone:'edge'},ram:{x:160,y:96,w:320,h:256},old:{minimized:true},dock:{}}});
  const original=JSON.stringify(f.layout),p=model(f);
  assert.equal(p.grid,24);assert.equal(p.panels.length,2);assert.equal(p.panels[0].w,72);assert.equal(p.panels[0].valid,true);assert.equal(p.dock,'top');assert.equal(JSON.stringify(f.layout),original);
  assert.equal(model({...f,enabled:false}).zone.width,1920);
  assert.equal(model({...f,margins:{left:45,right:45,top:45,bottom:45}}).invalidZone,true);
});
test('native desktop grid uses local CSS metric and preserves legacy overlay mode',()=>{
  const css=fs.readFileSync(require.resolve('../src/organizer.css'),'utf8');
  assert.match(css,/body\.desktop-shell\.native-grid-background\.wp-grid\s*\{[^}]*background-size:\s*var\(--grid-size\) var\(--grid-size\)/);
  assert.match(source,/desktopMouseMode !== "overlay" && wp === "grid"/);
});
test('collision report is symmetric and excludes minimized panels, dock and touching edges',()=>{
  const layout={a:{x:200,y:100,w:100,h:100},b:{x:250,y:150,w:100,h:100},c:{x:350,y:150,w:100,h:100},min:{x:200,y:100,w:100,h:100,minimized:true},dock:{x:200,y:100,w:100,h:100}};
  const before=JSON.stringify(layout),p=model(fixture(1920,1080,1,{layout}));
  assert.deepEqual(p.collisions,[['a','b']]);
  assert.deepEqual(p.panels.map(x=>[x.id,x.valid,x.collidesWith]),[['a',false,['b']],['b',false,['a']],['c',true,[]]]);
  assert.equal(JSON.stringify(layout),before);
});
test('opposing margins cannot silently consume minimum two grid cells',()=>{
  assert.equal(model(fixture(320,320,1,{margins:{left:4,right:6,top:0,bottom:0}})).invalidZone,true);
  assert.equal(model(fixture(320,320,1,{margins:{left:4,right:4,top:0,bottom:0}})).invalidZone,false);
});
test('overview reports local monitor status and does not confuse startup and active preset',()=>{
  const {overviewData}=require('../src/renderer/settings-layout-preview');
  const state={displayIndex:1,displays:[{},{}],themeName:'custom',displayDockEnabled:true,displayDockSettings:{position:'top'},settings:{startupPreset:'start',activePresetName:'current',dockPosition:'bottom',windowZoneEnabled:true,edgeZoneEnabled:false}};
  const before=JSON.stringify(state),d=overviewData({state,workspace:{width:1920,height:1080},grid:24,visibleCount:4});
  assert.equal(d.monitor,2);assert.equal(d.displays,2);assert.equal(d.preset,'current');assert.equal(d.dock,'top');assert.equal(d.edge,false);assert.equal(d.grid,24);assert.equal(d.visibleCount,4);assert.equal(JSON.stringify(state),before);
  assert.equal(overviewData({state:{...state,displayDockEnabled:false},workspace:{width:1,height:1},grid:32,visibleCount:0}).dock,null);
});
test('scaled adjoining grid rectangles do not create floating-point phantom overlaps',()=>{
  const layout={a:{x:27*7,y:0,w:27*3,h:27},b:{x:27*10,y:0,w:27*4,h:27}};
  const p=model(fixture(1920,1080,1,{baseGrid:23,currentGrid:27,layout,enabled:false}));
  assert.deepEqual(p.collisions,[]);assert.ok(p.panels.every(x=>x.valid));
});

test('temporary projection expires by elapsed time, not number of timer ticks',()=>{
  const {timedSession}=require('../src/renderer/settings-layout-preview');
  let now=1000,tick,clears=0;const seconds=[],reasons=[];
  const session=timedSession({now:()=>now,schedule:fn=>{tick=fn;return 5;},unschedule:id=>{assert.equal(id,5);clears++;},onTick:n=>seconds.push(n),onFinish:r=>reasons.push(r)});
  assert.deepEqual(seconds,[15]);assert.equal(session.active,true);
  now+=1200;tick();tick();assert.deepEqual(seconds,[15,14]);
  now+=13800;tick();assert.deepEqual(reasons,['timeout']);assert.equal(clears,1);assert.equal(session.active,false);
  tick();assert.equal(session.finish('keep'),false);assert.equal(clears,1);
});
test('confirm, cancel and lifecycle stop cancel the timer once, even if a stale callback runs',()=>{
  const {timedSession}=require('../src/renderer/settings-layout-preview');
  for(const reason of ['keep','cancel','changed','closed','pagehide']){
    let tick,clears=0,now=0;const reasons=[];
    const session=timedSession({now:()=>now,schedule:fn=>{tick=fn;return 0;},unschedule:()=>clears++,onTick:()=>{},onFinish:r=>reasons.push(r)});
    assert.equal(session.finish(reason),true);now=20000;tick();assert.equal(session.finish('timeout'),false);assert.deepEqual(reasons,[reason]);assert.equal(clears,1);
  }
});
test('desktop projection is visual-only and settings close disposes the session',()=>{
  const preview=fs.readFileSync(require.resolve('../src/renderer/settings-layout-preview'),'utf8');
  const renderer=fs.readFileSync(require.resolve('../src/renderer.js'),'utf8');
  const body=preview.slice(preview.indexOf('function projectDesktop('),preview.indexOf('function attach('));
  assert.doesNotMatch(body,/saveSettings|persistLayout|setMouseIgnore|state\.settings/);
  assert.match(body,/dialog\.showModal\(\)/);assert.match(body,/settings-desktop-projection-grid/);
  assert.match(renderer,/modal\?\.__layoutPreview\?\.dispose\(\)/);
});

test('visual transform maps real panel to draft without changing its layout dimensions',()=>{
  const {visualTransform}=require('../src/renderer/settings-layout-preview');
  const a={x:24,y:48,w:240,h:120},b={x:32,y:64,w:320,h:160};
  const before=JSON.stringify(a);
  assert.deepEqual(visualTransform(b,a),{dx:8,dy:16,sx:4/3,sy:4/3});
  assert.equal(visualTransform(b,{...a,w:0}),null);assert.equal(JSON.stringify(a),before);
});
test('preset thumbnail uses saved monitor viewport and excludes minimized and retired panels',()=>{
  const {presetThumbnail}=require('../src/renderer/settings-layout-preview');
  const box={gx:2,gy:3,gw:4,gh:5};
  const preset={settings:{gridSize:32,dockEnabled:true},layout:{layout:{clock:box}},displayLayouts:{'2':{presetViewport:{width:1920,height:1080,grid:24},layout:{clock:box,retired:box,old:{...box,minimized:true}},pathCards:[{...box,id:'one',name:'Files'}],desktopStage:box,dockEnabled:true,dockPosition:'top'}}};
  const before=JSON.stringify(preset);const args={preset,displayId:2,primary:false,workspace:{width:1280,height:720},currentGrid:32,isPanelKnown:id=>id==='clock'};
  const m=presetThumbnail(args);assert.equal(m.exact,true);assert.equal(m.width,1920);assert.equal(m.grid,24);assert.equal(m.dock,'top');assert.deepEqual(m.panels.map(p=>[p.id,p.x,p.y,p.w,p.h]),[['clock',48,72,96,120],['path-preview:one',48,72,96,120]]);assert.equal(presetThumbnail({...args,displayId:1,primary:true}),null);assert.equal(JSON.stringify(preset),before);
});
test('legacy preset only previews on primary and is explicitly approximate without viewport',()=>{
  const {presetThumbnail}=require('../src/renderer/settings-layout-preview');
  const preset={settings:{gridSize:32},layout:{layout:{clock:{x:10,y:10,w:20,h:20}}}};
  const args={preset,displayId:7,workspace:{width:1920,height:1080},currentGrid:24};
  assert.equal(presetThumbnail({...args,primary:false}),null);
  const m=presetThumbnail({...args,primary:true});assert.equal(m.exact,false);assert.equal(m.panels[0].x,256);assert.equal(m.panels[0].w,512);
});
test('task panel sizing ignores temporary visual measurements and preset thumbnail is read-only',()=>{
  const renderer=fs.readFileSync(require.resolve('../src/renderer.js'),'utf8');
  const preview=fs.readFileSync(require.resolve('../src/renderer/settings-layout-preview'),'utf8');
  assert.match(renderer,/card\.hasAttribute\("data-settings-live-panel"\)/);
  const body=preview.slice(preview.indexOf('function presetThumbnail('),preview.indexOf('  return {model,attach'));
  assert.doesNotMatch(body,/saveSettings|persistLayout|presetAction/);
});

test('preset overview matches exact monitor IDs and includes offline and missing layouts without mutation',()=>{
  const {presetOverview}=require('../src/renderer/settings-layout-preview');
  const box={gx:2,gy:3,gw:4,gh:5},viewport={width:1920,height:1080,grid:24};
  const entry={presetViewport:viewport,layout:{clock:box},dockEnabled:false};
  const preset={settings:{},displayLayouts:{'2':entry,'9':entry,'10':{layout:{clock:box}}}};
  const state={displayId:2,primary:false,displayIndex:1,displays:[{id:1,index:0,primary:true,bounds:{width:1920,height:1080}},{id:2,index:1,bounds:{width:1920,height:1080}},{id:3,index:2,bounds:{width:1280,height:720}}],settings:{displayLayouts:{'1':entry,'8':entry}},layout:{clock:{...box,gx:3}},desktopEnabled:false,displayDockEnabled:false};
  const before=JSON.stringify({preset,state});
  const rows=presetOverview({preset,state,workspace:{width:1920,height:1080},currentGrid:24});
  assert.deepEqual(rows.map(r=>r.id),['1','2','3','9','10','8']);
  const by=Object.fromEntries(rows.map(r=>[r.id,r]));
  assert.equal(by['1'].saved,null);assert.equal(by['1'].working.panels[0].id,'clock');
  assert.equal(by['2'].comparison.changed[0].id,'clock');assert.equal(by['2'].local,true);
  assert.equal(by['3'].working,null);assert.equal(by['9'].connected,false);assert.equal(by['9'].saved.width,1920);
  assert.equal(by['10'].hasSaved,true);assert.equal(by['10'].saved,null);assert.equal(by['8'].hasWorking,true);
  assert.equal(JSON.stringify({preset,state}),before);
});
test('legacy preset stays on primary, while monitor resolution warning uses renderer physical pixels',()=>{
  const {presetOverview}=require('../src/renderer/settings-layout-preview');
  const entry={layout:{},presetViewport:{width:1920,height:1080,grid:32}};
  const state={displayId:2,primary:false,displays:[{id:1,primary:true,bounds:{width:1920,height:1080},physicalSize:{width:3840,height:2160}},{id:2,bounds:{width:1600,height:900}}],settings:{}};
  let rows=presetOverview({preset:{layout:entry,settings:{}},state,workspace:{width:1600,height:900},currentGrid:24});
  assert.ok(rows[0].saved);assert.equal(rows[0].sizeChanged,true);assert.equal(rows[1].saved,null);
  rows=presetOverview({preset:{layout:{...entry,presetViewport:{width:3840,height:2160,grid:32}},settings:{}},state,workspace:{width:1600,height:900},currentGrid:24});
  assert.equal(rows[0].sizeChanged,false);
  rows=presetOverview({preset:{displayLayouts:{'2':entry},settings:{}},state,workspace:{width:1600,height:900},currentGrid:24});
  assert.equal(rows[1].sizeChanged,true);assert.equal(rows[1].comparison.comparable,false);
});
test('comparison distinguishes identity, position and dock without implying geometry on approximate viewports',()=>{
  const {comparePresetPanels}=require('../src/renderer/settings-layout-preview');
  const p=id=>({id,x:0,y:0,w:96,h:96}),saved={width:1920,height:1080,exact:true,panels:[p('clock'),p('ram'),p('path-preview:one')],dock:'top'};
  const working={...saved,panels:[{...p('clock'),x:24},p('ram'),p('path-preview:two')],dock:'bottom'};
  const c=comparePresetPanels(saved,working);assert.deepEqual(c.missing.map(p=>p.id),['path-preview:one']);assert.deepEqual(c.additional.map(p=>p.id),['path-preview:two']);assert.deepEqual(c.changed.map(p=>p.id),['clock']);assert.equal(c.dockChanged,true);
  assert.deepEqual(comparePresetPanels(saved,{...working,exact:false}).changed,[]);assert.equal(comparePresetPanels(saved,{...working,width:1280}).comparable,false);assert.equal(comparePresetPanels(saved,null),null);
});
test('saved zones use monitor profile, legacy percent conversion, and do not infer remote settings from local overrides',()=>{
  const {presetZones}=require('../src/renderer/settings-layout-preview');
  const g={width:1920,height:1080,grid:24,exact:true};const settings={windowZoneEnabled:true,edgeZoneEnabled:true,windowZoneUnit:'raster',windowZoneMargins:{left:4,top:2,right:3,bottom:1},displayLayoutSettings:{'2':{windowZoneEnabled:false}}};
  assert.deepEqual(presetZones(settings,1,g).rect,{x:96,y:48,width:1752,height:1008});
  assert.equal(presetZones(settings,2,g).enabled,false);assert.equal(presetZones(settings,3,g,true),null);
  const legacy=presetZones({...settings,windowZoneUnit:'percent',windowZoneMargins:{left:10,top:10,right:10,bottom:10}},1,g);assert.equal(legacy.rect.x,192);assert.equal(legacy.approximate,true);
  assert.equal(presetZones({...settings,windowZoneMargins:{left:45,top:45,right:45,bottom:45}},1,g).invalid,true);
});

test('navigation focus selects only the corresponding geometry and resets on overview',()=>{
  const {focusKind,focusPlan}=require('../src/renderer/settings-layout-preview');
  const m={enabled:true,edgeEnabled:true,dock:'top'};
  const active=(page,options)=>Object.entries(focusPlan(focusKind(page),m,options)).filter(([,v])=>v).map(([k])=>k);
  assert.deepEqual(active('scale-zone'),['scale']);
  assert.deepEqual(active('edge-zone'),['edge']);
  assert.deepEqual(active('grid'),['screen','grid']);
  assert.deepEqual(active('live-grid'),['grid','panels']);
  assert.deepEqual(active('dock'),['dock']);
  assert.deepEqual(active('panels'),['panels']);
  assert.deepEqual(active('layout'),['screen']);
  assert.deepEqual(active('display-info'),['screen']);
  for(const page of ['overview','studio','__proto__','constructor'])assert.deepEqual(active(page),[]);
  assert.deepEqual(active('scale-zone',{showZones:false}),[]);
  assert.deepEqual(active('grid',{showGrid:false}),[]);
  assert.deepEqual(active('live-grid',{showGrid:false}),['panels']);
  assert.equal(focusPlan('edge',{...m,edgeEnabled:false}).edge,false);
  assert.equal(focusPlan('scale',{...m,enabled:false}).scale,false);
  assert.equal(focusPlan('dock',{...m,dock:null}).dock,false);
});
test('focus outlines do not mutate geometry, intercept pointers or replace invalid panel warnings',()=>{
  const {drawFocus,focusPlan}=require('../src/renderer/settings-layout-preview');
  const node=(tag,attrs)=>({tag,attrs,children:[],append(...children){this.children.push(...children);},get childElementCount(){return this.children.length;}});
  const svg=node('svg',{}),m={width:1920,height:1080,grid:32,enabled:true,edgeEnabled:true,zone:{x:320,y:160,width:1280,height:760},dock:'bottom',panels:[{x:10,y:20,w:80,h:60,valid:true},{x:120,y:20,w:80,h:60,valid:false}]};
  const before=JSON.stringify(m);
  drawFocus(svg,node,m,focusPlan('panels',m));
  assert.equal(svg.children[0].attrs['pointer-events'],'none');
  assert.equal(svg.children[0].children.length,1);
  assert.equal(svg.children[0].children[0].attrs.x,10);
  assert.equal(svg.children[0].children[0].attrs['vector-effect'],'non-scaling-stroke');
  assert.equal(svg.children[0].children[0].attrs['stroke-dasharray'],'7 4');
  svg.children=[];drawFocus(svg,node,m,focusPlan('edge',m));assert.equal(svg.children[0].children.length,2);
  svg.children=[];drawFocus(svg,node,m,focusPlan(null,m));assert.equal(svg.children.length,0);
  assert.equal(JSON.stringify(m),before);
});

test('zone D-pad expands or shrinks exactly one selected edge, respecting effective raster',()=>{
  const {zoneStep}=require('../src/renderer/settings-layout-preview');
  for(const [w,h,fit] of [[1920,1080,1],[1280,720,.75],[1080,1920,.5]]){
    const f=fixture(w,h,fit),m=model(f),before=JSON.stringify(m);
    for(const side of ['left','right','top','bottom']){
      const next=zoneStep(m,side,'grow',1),p=model({...f,margins:{...m.margins,[side]:next}});
      assert.equal(next,m.margins[side]-1);
      assert.equal(side==='left'||side==='right'?p.zone.width-m.zone.width:p.zone.height-m.zone.height,m.grid);
      assert.equal(zoneStep(m,side,'shrink',2),m.margins[side]+2);
    }
    assert.equal(JSON.stringify(m),before);
  }
});
test('zone D-pad clamps to two remaining cells, supports recovery and rejects disabled/unknown actions',()=>{
  const {zoneStep}=require('../src/renderer/settings-layout-preview');
  const m=model(fixture(320,320,1,{margins:{left:4,right:3,top:0,bottom:0}}));
  assert.equal(zoneStep(m,'left','shrink',5),5);
  assert.equal(zoneStep(m,'left','grow',5),0);
  assert.equal(zoneStep(m,'top','grow',1),0);
  assert.equal(zoneStep(m,'top','shrink',999),1);
  const invalid=model(fixture(320,320,1,{margins:{left:8,right:8,top:0,bottom:0}}));
  assert.equal(zoneStep(invalid,'left','grow',1),7);
  assert.equal(zoneStep(invalid,'left','shrink',5),8);
  assert.equal(zoneStep({...m,enabled:false},'left','grow',1),null);
  assert.equal(zoneStep(m,'other','grow',1),null);
  assert.equal(zoneStep(m,'left','other',1),null);
  const wide=model(fixture(3840,2160,1,{margins:{left:44,right:0,top:0,bottom:0}}));
  assert.equal(zoneStep(wide,'left','shrink',5),45);
});

test('all 24 unified settings submenus select exactly one central preview mode',()=>{
  const {previewMode}=require('../src/renderer/settings-layout-preview');
  const modes={geometry:['overview','layout','scale-zone','edge-zone','grid','live-grid','display-info','dock','panels','background'],theme:['theme-library','studio-colors','studio-panels'],windows:['windows-style'],presets:['presets'],connect:['connect'],performance:['performance'],status:['language','interface','startup','extensions','windows-sync','profiles','tours']};
  assert.equal(Object.values(modes).flat().length,24);
  for(const [mode,pages] of Object.entries(modes))for(const page of pages)assert.equal(previewMode(page),mode,page);
  assert.equal(previewMode('future-menu'),'status');
});
test('settings attach the central preview without exposing a native preview window',()=>{
  const path=require('node:path');
  const index = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  const renderer = fs.readFileSync(path.join(__dirname, '../src/renderer.js'), 'utf8');
  assert.match(index, /src="renderer\/settings-layout-preview\.js"/);
  assert.match(renderer, /window\.edexSettingsPreview\?\.attach\?\.\(/);
  for(const file of ['main.js','preload.js','src/index.html','src/renderer.js','src/renderer/settings-layout-preview.js']){
    const code=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
    assert.doesNotMatch(code,/settings-preview-(?:open|update|close|window|preload)|createPreviewWindows|openSettingsPreview|updateSettingsPreview|closeSettingsPreview/,file);
  }
});

test('responsive preview uses actual CSS dimensions for supported panels', () => {
  const rule = responsiveRule({ x: 10, y: 20, w: 240, h: 180 }, '0');
  assert.match(rule, /width:240px!important/);
  assert.match(rule, /height:180px!important/);
  assert.doesNotMatch(rule, /scale:/);
  assert.equal(responsiveRule({ x: 0, y: 0, w: 0, h: 1 }, '0'), null);
  const code = fs.readFileSync(require.resolve('../src/renderer/settings-layout-preview'), 'utf8');
  assert.match(code, /RESPONSIVE_PANELS=new Set\(\['clock','cpu','gpu','ram','hwinfo'\]\)/);
  assert.match(code, /if\(responsive&&!RESPONSIVE_PANELS.has\(rect.id\)\)continue/);
});


test('background draft respects display override, saved compare, decimal speed and bounds',()=>{
 const {backgroundModel}=require('../src/renderer/settings-layout-preview');
 const saved={wallpaper:'grid',rainFontSize:14,rainSpeed:1,windowsWallpaper:'old.png'};
 const draft={wallpaper:'gradient',rainFont:25,rainSpeed:'2,5',windowsPath:'new.png'};
 assert.deepEqual(backgroundModel(saved,draft,1),{wallpaper:'gradient',override:false,font:25,speed:2.5,windowsPath:'new.png'});
 assert.deepEqual(backgroundModel(saved,draft,1,true),{wallpaper:'grid',override:false,font:14,speed:1,windowsPath:'old.png'});
 assert.equal(backgroundModel({...saved,desktopSyncAcrossDisplays:false,displayWallpapers:{1:'hex'}},draft,1).wallpaper,'hex');
 assert.equal(backgroundModel(saved,{rainFont:999,rainSpeed:'99',wallpaper:'bad'},1).font,72);
 assert.equal(backgroundModel(saved,{rainSpeed:'bad'},1).speed,1);
});

test('direct pixel margin rounds to grid, clamps to available cells, permits repairing invalid zone',()=>{
 const {zonePixels}=require('../src/renderer/settings-layout-preview');
 const m={width:1920,height:1080,grid:32,margins:{left:4,right:4,top:2,bottom:2},enabled:true};
 assert.equal(zonePixels(m,'left',145),5);assert.equal(zonePixels(m,'left',99999),45);assert.equal(zonePixels(m,'bottom',99999),29);
 assert.equal(zonePixels(m,'top',-1),0);assert.equal(zonePixels(m,'top',''),null);assert.equal(zonePixels(m,'top','abc'),null);assert.equal(zonePixels({...m,enabled:false},'left',100),null);
});

test('embedded Windows styling uses the shared preview slot', () => {
  const shell = fs.readFileSync(require.resolve('../src/renderer/settings-layout-preview'), 'utf8');
  const studio = fs.readFileSync(require.resolve('../src/theme-studio'), 'utf8');
  const workspace = fs.readFileSync(require.resolve('../src/windows-style-workspace'), 'utf8');
  assert.match(shell, /if\(page==='windows-style'\)return 'windows'/);
  assert.match(shell, /function updateMode\(\)\s*\{\s*host.hidden = false/);
  assert.match(studio, /previewHost: centralWindows/);
  assert.match(workspace, /if \(previewHost\) \{[\s\S]*?previewHost.append\(visual, catalogPanel\)/);
  assert.match(workspace, /visual.hidden = catalog;\s*catalogPanel.hidden = !catalog/);
});

test('all four resize corners preserve the opposite anchor on the grid', () => {
  const panel = { dataset: { panelId: 'clock' }, offsetLeft: 128, offsetTop: 128, offsetWidth: 128, offsetHeight: 128 };
  const nodes = [panel];
  const state = { settings: { windowZoneEnabled: false }, layout: { clock: {} } };
  const context = {
    window: { edexRendererState: state, innerWidth: 640, innerHeight: 640 },
    document: { getElementById: () => null, querySelectorAll: () => nodes },
    gridSize: () => 32, snapGap: () => 32
  };
  vm.runInNewContext(source, context);
  const layout = context.window.edexDesktopLayout;
  const original = { x: 128, y: 128, w: 128, h: 128 };
  const rect = ({ x, y, w, h }) => [x,y,w,h];
  assert.deepEqual(rect(layout.magneticResize(panel, original, { x: -64, y: -64 }, 'nw', 64, 64)), [64,64,192,192]);
  assert.deepEqual(rect(layout.magneticResize(panel, original, { x: 64, y: -64 }, 'ne', 64, 64)), [128,64,192,192]);
  assert.deepEqual(rect(layout.magneticResize(panel, original, { x: -64, y: 64 }, 'sw', 64, 64)), [64,128,192,192]);
  assert.deepEqual(rect(layout.magneticResize(panel, original, { x: 64, y: 64 }, 'se', 64, 64)), [128,128,192,192]);
  assert.deepEqual(rect(layout.magneticResize(panel, original, { x: -300, y: -300 }, 'nw', 64, 64)), [0,0,256,256]);
  nodes.push({ offsetLeft: 32, offsetTop: 128, offsetWidth: 64, offsetHeight: 128 });
  const result = layout.magneticResize(panel, original, { x: -96, y: 0 }, 'sw', 64, 64);
  assert.ok(result.x >= 96);
  assert.equal(result.x + result.w, 256);
});
