const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync(require.resolve("../src/renderer.js"), "utf8");
const code = source.slice(source.indexOf("const panelLayoutTemplates ="), source.indexOf("function panelTemplateCards()"));

test("templates reserve dock and desktop space while respecting pinned panels", () => {
  const state = {primary:true, desktopEnabled:true};
  let width, height, position;
  const context = {
    state, currentDisplayLayout:()=>({layout:{}, desktopEnabled:true}),
    gridSize:()=>32, panelEnabled:()=>true, dockEnabled:()=>!!position,
    window:{dockPanel:{dockHeight:()=>72,dockPosition:()=>position}},
    workspaceRect:()=>({width,height}), centralZoneRect:()=>({x:0,y:0,width,height}),
    vw:x=>100*x/width, vh:y=>100*y/height
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../src/renderer/desktop-layout.js"),"utf8"),context);
  const {applyBoxPx,pxFromBox} = context.window.edexDesktopLayout;
  context.applyBoxPx = applyBoxPx;
  vm.runInNewContext(code+";this.templates = panelLayoutTemplates",context);
  assert.equal(context.templateHasPinnedPanels({dock:{locked:true}}),false);
  assert.equal(context.templateHasPinnedPanels({clock:{locked:true}}),true);
  assert.equal(context.templateHasPinnedPanels({clock:{fixedDisplayId:0}}),true);
  context.templates.atlas = {globe:[0,0,.6,.75],filesearch:[0,.75,.6,1],clock:[.6,0,1,.21],conninfo:[.6,.21,1,.63],drives:[.6,.63,1,1]};
  context.templates.monitor = {cpu:[0,0,.32,.5],gpu:[0,.5,.32,1],desktop:[.32,0,.72,.72],ram:[.32,.72,.72,1],clock:[.72,0,1,.22],toplist:[.72,.22,1,1]};
  context.templates.focus = {desktop:[0,0,.68,.78],filesearch:[0,.78,.68,1],clock:[.68,0,1,.22],calendar:[.68,.22,1,1]};
  for ([width,height] of [[1366,768],[1920,1080],[3440,1440]]) {
    for (position of [null,"top","bottom"]) {
      for (const id of Object.keys(context.templates)) {
        const result = JSON.parse(JSON.stringify(context.buildPanelLayoutTemplate(id)));
        const boxes = [result.desktopStage,...Object.values(result.layout)].map(pxFromBox);
        boxes.forEach((a,i)=>{
          assert.ok(a.y >= (position==="top"?72:0) && a.y+a.h <= height-(position==="bottom"?72:0));
          assert.ok(a.x >= 0 && a.x+a.w <= width);
          for (const b of boxes.slice(0,i)) {
            assert.ok(a.x+a.w<=b.x || b.x+b.w<=a.x || a.y+a.h<=b.y || b.y+b.h<=a.y,id);
          }
        });
      }
    }
  }
});
