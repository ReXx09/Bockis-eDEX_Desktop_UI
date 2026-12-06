const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {plan,clockCell}=require('../src/renderer/adaptive-start-layout');
const src=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const overlap=(a,b)=>a.gx<b.gx+b.gw&&b.gx<a.gx+a.gw&&a.gy<b.gy+b.gh&&b.gy<a.gy+a.gh;
const cases=[[1366,768],[1920,1080],[2560,1440],[3840,2160],[3440,1440],[1080,1920]];
test('adaptive first layout is collision-free at six resolutions, four DPI levels and four grids',()=>{
 let count=0;
 for(const [pw,ph] of cases) for(const dpi of [1,1.25,1.5,2]) for(const grid of [16,24,32,40]) for(const dockPosition of ['top','bottom']) {
  const width=Math.floor(pw/dpi),height=Math.floor(ph/dpi),cols=Math.floor(width/grid),rows=Math.floor(height/grid);
  const l=Math.round(width*.18/grid),t=Math.round(height*.08/grid);
  const central={x:l*grid,y:t*grid,width:(cols-2*l)*grid,height:(rows-2*t)*grid};
  const result=plan({width,height,grid,central,dockPosition});
  const boxes=[...Object.values(result.layout),...(result.desktopStage?[result.desktopStage]:[])];
  const reserve=Math.ceil(72/grid);
  for(const [i,b] of boxes.entries()) {
   assert.ok(b.gx>=0&&b.gy>=0&&b.gw>=2&&b.gh>=2);
   assert.ok(b.gx+b.gw<=cols&&b.gy+b.gh<=rows);
   assert.ok(dockPosition==='top'?b.gy>=reserve:b.gy+b.gh<=rows-reserve);
   const within=b.gx>=l&&b.gy>=t&&b.gx+b.gw<=cols-l&&b.gy+b.gh<=rows-t;
   if(b.zone==='workspace') assert.ok(within);else assert.ok(!overlap(b,{gx:l,gy:t,gw:cols-2*l,gh:rows-2*t}));
   for(const other of boxes.slice(i+1)) assert.ok(!overlap(b,other),JSON.stringify({width,height,grid,dockPosition,b,other}));
  }
  if(result.desktopStage) {assert.ok(result.desktopStage.gw*grid>=280);assert.ok(result.desktopStage.gh*grid>=200);}
  assert.ok(!result.layout.globe&&!result.layout.calendar&&!result.layout.toplist);
  count++;
 }
 assert.equal(count,192);
});
test('secondary first layout empty, small screens omit optional modules, normal screens have desktop',()=>{
 const small={width:900,height:500,grid:32,central:{x:160,y:32,width:576,height:416}};
 const empty=plan({...small,primary:false});assert.deepEqual(empty,{layout:{},desktopStage:null});
 const compact=plan(small);assert.ok(compact.desktopStage);assert.ok(!compact.layout.cpu);
 const large=plan({width:1920,height:1080,grid:32,central:{x:352,y:96,width:1216,height:896}});
 assert.ok(large.layout.clock&&large.layout.cpu&&large.layout.ram&&large.desktopStage);
 const full=plan({...small,edgeEnabled:false,central:{x:0,y:0,width:900,height:500}});
 assert.ok(Object.values(full.layout).every(b=>b.zone==='workspace'));
});
test('LED pixel size fits actual panel width and height, never increases configured scale',()=>{
 assert.equal(clockCell(32,47,15,250,96),5);
 assert.equal(clockCell(3,47,15,250,96),3);
 assert.equal(clockCell(32,47,15,800,48),3);
});
test('dock moves to top on a secondary without mutating global position, and serialized layout retains it',()=>{
 const card={style:{}};const state={primary:false,displayDockEnabled:true,displayDockSettings:{position:'bottom',width:600,height:72},settings:{dockPosition:'bottom'},layout:{dock:{gx:12,gy:20,gw:8,gh:2,locked:true}},pathCards:[],bootstrap:{settings:{}},desktopEnabled:false};
 const window={innerWidth:1280,innerHeight:720,edexRendererState:state,edex:{saveSettings(){throw Error('global settings write')}}};
 const ctx={window,document:{getElementById:id=>id==='card_dock'?card:null,querySelector:()=>null},performance:{now:()=>0},gridSize:()=>32,dockEnabled:()=>true};
 vm.runInNewContext(src('renderer/dock.js'),ctx);vm.runInNewContext(src('renderer/desktop-layout.js'),ctx);
 window.dockPanel.setPosition(state,'top');assert.equal(card.style.top,'0');assert.equal(card.style.bottom,'auto');assert.equal(state.settings.dockPosition,'bottom');assert.equal(state.layout.dock.gy,undefined);
 const saved=window.edexDesktopLayout.currentDisplayLayout();assert.equal(saved.dockPosition,'top');assert.equal(saved.layout.dock.y,0);
 const restarted={...state,displayDockSettings:{position:saved.dockPosition,width:saved.dockWidth,height:saved.dockHeight}};
 window.dockPanel.setPosition(restarted,'bottom');assert.equal(card.style.bottom,'0');assert.equal(card.style.top,'auto');
});
test('startup only plans when there is no saved entry and reset reuses the planner',()=>{
 const renderer=src('renderer.js');assert.match(renderer,/const adaptive = !saved \? planAdaptiveStart\(\) : null/);assert.match(renderer,/async function resetDesktopLayout\(\) \{\s*const adaptive = planAdaptiveStart\(\)/);assert.doesNotMatch(renderer,/DEFAULT_WIDGETS_PRIMARY/);
});
