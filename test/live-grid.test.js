const test=require('node:test');const assert=require('node:assert/strict');
const {plan,regions,targetAt,intersects}=require('../src/renderer/live-grid');
const base={ws:{width:1000,height:800},central:{x:200,y:100,width:600,height:600},g:20,edge:true,size:{w:120,h:80}};
test('all five zones contain complete, aligned rectangles and no collisions',()=>{
 const occupied=[{x:200,y:100,w:160,h:200},{x:0,y:0,w:100,h:80}];const r=regions(base.ws,base.central,base.g,true);const p=plan({...base,occupied});
 assert.equal(new Set(p.map(x=>x.side)).size,5);
 for(const a of p){const b=r.find(b=>b.side===a.side);assert.ok(a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h);assert.ok(!occupied.some(b=>intersects(a,b)));assert.equal(a.x%20,0);assert.equal(a.y%20,0);}
});
test('protected and full grid modes do not allow edge placement',()=>{
 assert.ok(plan({...base,edge:false}).every(a=>a.zone==='workspace'&&a.x>=200));
 const full=plan({...base,protectedZone:false});assert.ok(full.every(a=>a.zone==='workspace'));assert.ok(full.some(a=>a.x===0&&a.y===0));
});
test('fit is opt-in and respects minimum size and protected area',()=>{
 const size={w:400,h:300};assert.ok(plan({...base,size}).every(a=>a.zone==='workspace'));
 const p=plan({...base,size,fit:true,min:{w:100,h:100}});assert.ok(p.some(a=>a.side==='left'&&a.w===200));assert.ok(p.every(a=>a.w>=100&&a.h>=100));
 assert.ok(plan({...base,size,fit:true,min:{w:220,h:120}}).every(a=>a.zone==='workspace'));
});
test('full occupancy prevents selection; adjacent boundaries do not collide',()=>{
 assert.equal(plan({...base,occupied:[{x:0,y:0,w:1000,h:800}]}).length,0);
 const p=plan({...base,occupied:[{x:200,y:100,w:120,h:80}]});assert.equal(targetAt(p,201,101,20,'workspace'),null);assert.ok(targetAt(p,321,101,20,'workspace'));
});
test('non-grid-aligned viewport edges and excessively large margins remain bounded',()=>{
 const p=plan({...base,ws:{width:437,height:319},central:{x:150,y:50,width:800,height:900}});assert.ok(p.every(a=>a.x+a.w<=437&&a.y+a.h<=319));
});
test('planning and preview do not mutate saved geometry',()=>{
 const original=JSON.stringify(base);const p=plan(base);targetAt(p,201,101,20);assert.equal(JSON.stringify(base),original);
});

test('remembers independent zone sizes in grid cells and restores at new grid scale',()=>{
 const {rememberSizes,zoneSizes,sideOf}=require('../src/renderer/live-grid');
 const areas=regions(base.ws,base.central,base.g,true);
 const original={x:200,y:120,w:400,h:300};
 const target={x:0,y:120,w:200,h:300,zone:'edge',side:'left'};
 const memory=rememberSizes({},20,sideOf(original,'workspace',areas),original,target);
 assert.deepEqual(memory,{workspace:{w:20,h:15},left:{w:10,h:15}});
 assert.deepEqual(zoneSizes(memory,32),{workspace:{w:640,h:480},left:{w:320,h:480}});
 const restored=plan({...base,size:target,sizes:zoneSizes(memory,20)});
 assert.ok(restored.some(a=>a.side==='workspace'&&a.w===400&&a.h===300));
 assert.ok(restored.some(a=>a.side==='left'&&a.w===200&&a.h===300));
 assert.deepEqual(zoneSizes({left:{w:-3,h:8},top:{w:2,h:1},bottom:{w:NaN,h:9}},20),{});
});
test('direct drag preserves grab offset, respects zones and never skips to a remote free cell',()=>{
 const {dragTargetAt}=require('../src/renderer/live-grid');
 const areas=regions(base.ws,base.central,20,true),grip={x:.25,y:.25};
 const p=plan({...base,size:{w:400,h:300},fit:true});
 const target=dragTargetAt(p,areas,50,300,20,grip);
 assert.equal(target.side,'left');assert.equal(target.x,0);assert.equal(target.w,200);
 const blocked=plan({...base,size:{w:400,h:300},fit:true,occupied:[{x:0,y:220,w:200,h:300}]});
 assert.equal(dragTargetAt(blocked,areas,50,300,20,grip),null);
 assert.equal(dragTargetAt(p,areas,-5,300,20,grip),null);
 assert.equal(dragTargetAt(p,areas,1000,300,20,grip),null);
});
test('undo validates original area and current occupancy, including disabled edge zone',()=>{
 const {canPlace,sideOf}=require('../src/renderer/live-grid');
 const areas=regions(base.ws,base.central,20,true),rect={x:0,y:0,w:100,h:100};
 assert.equal(sideOf(rect,'edge',areas,'top'),'top');
 assert.ok(canPlace(rect,'edge',areas,[]));
 assert.ok(!canPlace(rect,'edge',areas,[{x:80,y:80,w:100,h:100}]));
 assert.ok(!canPlace(rect,'edge',regions(base.ws,base.central,20,false),[]));
 assert.ok(!canPlace(rect,'edge',areas,[],{w:120,h:80}));
});

test('zone memory survives settings reload without changing the saved preset or other monitor',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const {saveSettings,loadSettings}=require('../lib/settings-store');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-grid-memory-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const original={layout:{globe:{zone:'workspace',gx:10,gy:5,gw:12,gh:8}}};
 const preset={name:'Grid original',settings:{theme:'tron'},layout:original,displayLayouts:{'1':original}};
 const start=saveSettings(dir,{presets:[preset],displayLayouts:{'1':original,'2':original}});
 const moved={layout:{globe:{...original.layout.globe,zone:'edge',gx:0,gw:8,liveGridSide:'left',liveGridSizes:{workspace:{w:12,h:8},left:{w:8,h:8}}}}};
 saveSettings(dir,{displayLayoutPatch:{displayId:1,layout:moved}});
 const after=loadSettings(dir);
 assert.deepEqual(after.displayLayouts['1'].layout.globe.liveGridSizes,moved.layout.globe.liveGridSizes);
 assert.deepEqual(after.displayLayouts['2'],start.displayLayouts['2']);
 assert.deepEqual(after.presets,start.presets);
});

test('free area shading is independent of valid anchors and excludes occupied cells',()=>{
 const {freeCells}=require('../src/renderer/live-grid');
 const areas=regions(base.ws,base.central,20,true), occupied=[{x:0,y:0,w:40,h:40}];
 const free=freeCells(areas,occupied,20), anchors=plan({...base,occupied,size:{w:400,h:300}});
 assert.ok(free.some(c=>c.x===780&&c.y===680&&c.zone==='workspace'));
 assert.ok(!anchors.some(c=>c.x===780&&c.y===680));
 assert.ok(!free.some(c=>occupied.some(o=>intersects(c,o))));
 assert.equal(new Set(free.map(c=>`${c.x},${c.y}`)).size,free.length);
 assert.ok(freeCells(areas,occupied,20,'right').every(c=>c.x>=800));
});
test('compact fit finds smaller collision-free rectangles without changing ordinary fit',()=>{
 const occupied=[{x:0,y:180,w:200,h:620},{x:120,y:0,w:80,h:180}];
 const opts={...base,size:{w:400,h:300},fit:true,occupied,min:{w:80,h:80}};
 assert.ok(!plan(opts).some(c=>c.side==='left'));
 const targets=plan({...opts,compact:true});
 const target=targets.find(c=>c.side==='left'&&c.x===0&&c.y===0);
 assert.deepEqual(target,{x:0,y:0,w:120,h:180,zone:'edge',side:'left'});
 assert.ok(targets.every(c=>c.w>=80&&c.h>=80&&!occupied.some(o=>intersects(c,o))));
 assert.deepEqual(plan({...opts,fit:false,compact:true}),plan({...opts,fit:false}));
});

test('live grid preferences are validated and scoped to the chosen display',()=>{
 const monitor=require('../src/renderer/monitor-layout-settings');
 const settings={liveGridOnDrag:false,liveGridOpacity:35,liveGridCompact:false,displayLayoutSettings:{'2':{liveGridOpacity:45}}};
 const patch=monitor.scopedPatch(settings,{liveGridOnDrag:true,liveGridOpacity:99,liveGridCompact:true},[1]);
 assert.equal(patch.liveGridOnDrag,undefined);
 const next={...settings,...patch};
 assert.equal(monitor.effective(next,1).liveGridOnDrag,true);
 assert.equal(monitor.effective(next,1).liveGridOpacity,80);
 assert.equal(monitor.effective(next,1).liveGridCompact,true);
 assert.equal(monitor.effective(next,2).liveGridOnDrag,false);
 assert.equal(monitor.effective(next,2).liveGridOpacity,45);
 assert.deepEqual(monitor.pick({liveGridOnDrag:'true',liveGridOpacity:NaN,liveGridCompact:1}),{});
});

test('compact fit maximizes area at each start, including partially aligned obstacles',()=>{
 const opts={ws:{width:160,height:140},central:{x:0,y:0,width:160,height:140},g:20,edge:false,size:{w:100,h:100},fit:true,compact:true,min:{w:40,h:40}};
 const occupied=[{x:65,y:47,w:31,h:20},{x:0,y:89,w:35,h:51},{x:124,y:13,w:11,h:50}];
 const targets=plan({...opts,occupied});
 for(let y=0;y<140;y+=20)for(let x=0;x<160;x+=20){
  let max=0;
  for(let w=40;w<=100&&x+w<=160;w+=20)for(let h=40;h<=100&&y+h<=140;h+=20){
   if(!occupied.some(o=>intersects(o,{x,y,w,h})))max=Math.max(max,w*h);
  }
  const actual=targets.find(c=>c.x===x&&c.y===y);
  assert.equal(actual?actual.w*actual.h:0,max,`anchor ${x},${y}`);
 }
});

test('invalid target preview is a complete rectangle and zone fit clamps near edges',()=>{
 const {previewAt,dragTargetAt}=require('../src/renderer/live-grid');
 const areas=regions(base.ws,base.central,20,true),size={w:400,h:300},min={w:40,h:40};
 const invalid=previewAt(areas,980,340,20,size,min,false);
 assert.equal(invalid.side,'right');assert.equal(invalid.w,400);assert.equal(invalid.h,300);
 const candidates=plan({...base,size,fit:true,min});
 const target=dragTargetAt(candidates,areas,980,340,20);
 assert.equal(target.side,'right');assert.equal(target.x,800);assert.equal(target.w,200);
});
test('live grid occupancy uses actual visible cards and excludes selected and phantom layout entries',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const src=fs.readFileSync(require.resolve('../src/renderer.js'),'utf8').replace(/\r\n/g,'\n');
 const code=src.slice(src.indexOf('function liveGridOccupied('),src.indexOf('function liveGridMin('));
 const node=(id,visible=true,rect={left:20,top:40,width:100,height:50})=>({dataset:{panelId:id},classList:{contains:()=>false},hidden:false,getBoundingClientRect:()=>rect,getClientRects:()=>visible?[rect]:[],checkVisibility:()=>visible,querySelector:()=>null});
 const cards=[node('selected'),node('invisible',false),node('actual')];
 const workspace={getBoundingClientRect:()=>({left:10,top:20,width:500,height:400}),querySelectorAll:()=>cards};
 const f=vm.runInNewContext(code+';liveGridOccupied',{workspaceRect:()=>({width:1000,height:800}),getComputedStyle:()=>({visibility:'visible',display:'block',opacity:'1'}),panelDisplayTitle:id=>id});
 assert.deepEqual(JSON.parse(JSON.stringify(f('selected',workspace))),[{x:20,y:40,w:200,h:100,label:'actual'}]);
});

test('manual panel size is bounded by the grid and minimum size, with a safe empty fallback',()=>{
 const {inputSpan}=require('../src/renderer/live-grid');
 assert.equal(inputSpan('7',400,20,40,1000),140);
 assert.equal(inputSpan('0',400,20,40,1000),40);
 assert.equal(inputSpan('999',400,20,40,1000),1000);
 assert.equal(inputSpan('',400,20,40,1000),400);
 assert.equal(inputSpan('abc',400,20,40,1000),400);
});

test('panel drag hint uses a readable custom tooltip clamped to the viewport',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const src=fs.readFileSync(require.resolve('../src/renderer.js'),'utf8').replace(/\r\n/g,'\n');
 const start=src.indexOf('let panelDragHintTimer = 0;'),end=src.indexOf('\nfunction makeInteractive',start);
 assert.ok(start>=0&&end>start);
 let queued,removed=false,created;
 const tooltip={style:{},attrs:{},textContent:'',setAttribute(k,v){this.attrs[k]=v;},getBoundingClientRect:()=>({width:260,height:58}),remove(){removed=true;}};
 const context={document:{createElement:()=>{created=tooltip;return tooltip;},body:{appendChild(){}},documentElement:{clientWidth:800,clientHeight:500}},window:{innerWidth:800,innerHeight:500,setTimeout(fn){queued=fn;return 1;},clearTimeout(){}}};
 vm.runInNewContext(src.slice(start,end),context);
 const handle={dataset:{dragHint:'Umschalt + Ziehen: Live Grid über alle Zonen'},isConnected:true,getBoundingClientRect:()=>({left:750,top:460,right:790,bottom:490})};
 context.showPanelDragHint(handle);queued();
 assert.equal(created.className,'panel-drag-tooltip');
 assert.equal(created.attrs.role,'tooltip');
 assert.equal(created.textContent,handle.dataset.dragHint);
 assert.equal(created.style.left,'532px');
 assert.equal(created.style.top,'394px');
 context.hidePanelDragHint();assert.equal(removed,true);
});

test('panel drag guidance is attached without restoring the native title tooltip',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const src=fs.readFileSync(require.resolve('../src/renderer.js'),'utf8').replace(/\r\n/g,'\n');
 const start=src.indexOf('  if (opts.widgetType === "panel" && !handle.title) {');
 const end=src.indexOf('\n\n  handle.addEventListener("pointerdown"',start);
 assert.ok(start>=0&&end>start);
 const events={},attributes={},shown=[],hidden=[];
 const handle={title:'',dataset:{},addEventListener:(name,fn)=>events[name]=fn,setAttribute:(name,value)=>attributes[name]=value,contains:()=>false};
 const context={opts:{widgetType:'panel'},handle,state:{settings:{liveGridOnDrag:false}},liveGridText:(key,fallback)=>fallback,showPanelDragHint:target=>shown.push(target),hidePanelDragHint:()=>hidden.push(true)};
 vm.runInNewContext(src.slice(start,end),context);
 assert.equal(handle.title,'');
 assert.equal(handle.dataset.dragHint,'Umschalt + Ziehen: Live Grid über alle Zonen');
 assert.equal(attributes['aria-description'],handle.dataset.dragHint);
 events.pointerenter();assert.equal(shown[0],handle);
 events.focusin();events.pointerleave();assert.equal(hidden.length,0);
 events.focusout({relatedTarget:null});assert.equal(hidden.length,1);
 events.pointerdown();assert.equal(hidden.length,2);
});

test('monitor drop chooses the nearest legal anchor in the destination grid', () => {
 const { nearestMonitorTarget } = require('../src/renderer/live-grid');
 const destination = { ...base, g: 25, ws: { width: 750, height: 1000 }, protectedZone: false };
 const occupied = [{ x: 350, y: 450, w: 200, h: 200 }];
 const candidates = plan({ ...destination, occupied });
 const point = { x: .5, y: .5 };
 const selected = nearestMonitorTarget(candidates, destination.ws, point);
 assert.ok(selected);
 assert.equal(selected.x % 25, 0);
 assert.equal(selected.y % 25, 0);
 assert.ok(!intersects(selected, occupied[0]));
 const distance = item => Math.hypot(item.x - 375, item.y - 500);
 assert.ok(candidates.every(item => distance(item) >= distance(selected)));
 assert.equal(nearestMonitorTarget([], destination.ws, point), null);
 assert.equal(nearestMonitorTarget(candidates, destination.ws, { x: NaN, y: .5 }), null);
});

test('monitor transfer saves the destination before removing the source and rolls back a failed source save', async () => {
 const fs = require('node:fs');
 const vm = require('node:vm');
 const js = fs.readFileSync(require.resolve('../src/renderer.js'), 'utf8');
 const start = js.indexOf('async function moveLiveGridPanel(');
 const end = js.indexOf('\nfunction openLiveGridMonitors(', start);
 for (const saveSucceeds of [true, false]) {
   const original = {};
   const state = { displayId: 1, displays: [{ id: 2 }], layout: { clock: original } };
   const calls = [];
   const sandbox = {
     state, liveGridSaving: false, liveGridMonitorUndo: new Map(),
     canMoveLiveGridPanel: () => true,
     workspaceRect: () => ({ width: 100, height: 100 }),
     pxFromBox: () => ({ x: 10, y: 20, w: 30, h: 40 }),
     liveGridText: (_, fallback) => fallback,
     persistLayout: async () => { calls.push('saveSource'); assert.equal(state.layout.clock, undefined); return saveSucceeds; },
     toast: () => {}, closeLiveGrid: () => {}, rebuildWorkspace: () => {},
     window: { edex: {
       transferWidget: async (_, widget, options) => {
         calls.push('saveTarget');
         assert.equal(state.layout.clock, original);
         assert.equal(options.confirmReceipt, true);
         assert.equal(widget.data.liveGridUndo.displayId, 1);
         return { ok: true, transferId: 'transfer' };
       },
       markWidgetTransferSourceCommitted: async () => calls.push('commit'),
       completeWidgetTransfer: async () => calls.push('complete'),
       cancelWidgetTransfer: async () => calls.push('cancelTarget')
     } }
   };
   vm.runInNewContext(js.slice(start, end), sandbox);
   assert.equal(await sandbox.moveLiveGridPanel('clock', 2, { x: .5, y: .5 }), saveSucceeds);
   assert.deepEqual(calls, saveSucceeds
     ? ['saveTarget', 'saveSource', 'commit', 'complete']
     : ['saveTarget', 'saveSource', 'cancelTarget']);
   assert.equal(state.layout.clock, saveSucceeds ? undefined : original);
 }
});

test('native window placement checks the live identity and avoids occupied windows', async () => {
 const fs = require('node:fs');
 const vm = require('node:vm');
 const js = fs.readFileSync(require.resolve('../src/renderer.js'), 'utf8');
 const start = js.indexOf('async function receiveNativeGridWindow(');
 const end = js.indexOf('\nfunction openLiveGrid(', start);
 const physical = { x: -300, y: 0, w: 160, h: 120 };
 const current = { hwnd: '123', pid: 44, normal: true, x: -300, y: 0, w: 160, h: 120, physical };
 const occupied = { hwnd: '456', pid: 55, x: 300, y: 300, w: 250, h: 250 };
 let actual;
 const sandbox = {
   document: { getElementById: () => ({}) }, state: { settings: {} },
   workspaceRect: () => ({ width: 800, height: 800 }),
   gridSize: () => 25, centralZoneRect: () => ({ x: 25, y: 25, width: 750, height: 750 }),
   liveGridOccupied: () => [], liveGridText: (_, fallback) => fallback,
   window: {
     edexLiveGrid: require('../src/renderer/live-grid'), edexMonitorLayout: { edgeAvailable: () => false },
     edex: {
       nativeGridWindows: async () => [current, occupied],
       nativeGridMove: async item => { actual = item; return { ok: true }; }
     }
   }
 };
 vm.runInNewContext(js.slice(start, end), sandbox);
 const widget = { data: { hwnd: '123', pid: 44, point: { x: .5, y: .5 } } };
 assert.equal((await sandbox.receiveNativeGridWindow(widget)).ok, true);
 assert.equal(actual.expected, physical);
 assert.equal(actual.bounds.x % 25, 0);
 assert.ok(!intersects(actual.bounds, occupied));
 current.normal = false;
 actual = null;
 assert.equal((await sandbox.receiveNativeGridWindow(widget)).ok, false);
 assert.equal(actual, null);
});
