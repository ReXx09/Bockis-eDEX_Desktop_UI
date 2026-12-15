const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { PANEL_META, REMOVED_PANELS } = require("../src/renderer/panel-catalog");
const { WALLPAPERS } = require("../lib/themes");
const de = require("../src/locales/de.json");
const source = fs.readFileSync(require.resolve("../src/renderer.js"), "utf8");

function fixture() {
  const calls = [], nodes = {};
  const item = { id: "pack_jet-duo_polar", label: "Polarflug", pack: true };
  const state = { layout: {}, settings: { disabledPanels: ["ddj"] }, zTop: 1,
    themes: ["tron"], wallpapers: [...WALLPAPERS, item] };
  const context = {
    state, PANEL_META, REMOVED_PANELS, panelLayoutTemplates: {},
    document: { getElementById: id => nodes[id] },
    window: {
      edexI18n: { t: key => de[key] },
      edexPacks: { data: { installed: [{id:"jet-duo",name:"Glut und Eis",items:[item]}] }, label: id => id },
      edex: {
        themeStudioActivate: id => calls.push(id),
        saveSettings: patch => calls.push(patch.selectWallpaper)
      }
    },
    toast: msg => calls.push(msg),
    openSettings: id => calls.push(id),
    addPanel: id => calls.push(id),
    persistLayout: async () => true,
    rebuildWorkspace: () => calls.push("rebuild")
  };
  for (const [start,end] of [
    ["function panelDisplayTitle(", "function createPanelTypeSettings("],
    ["function settingsNavigationTree(", "function rebuildWorkspace("],
    ["async function revealActionPanel(", "function openActionPalette("]
  ]) vm.runInNewContext(source.slice(source.indexOf(start), source.indexOf(end)),context);
  const entries = context.paletteActions(key => de["actionPalette."+key]);
  return {context,calls,nodes,state,entries,find:q=>context.actionPaletteRank(entries,q)[0]};
}

test("palette exposes settings destinations, themes and installed content", async () => {
  const {entries,find,calls,nodes} = fixture();
  assert.ok(entries.every(e=>e.title && e.detail));
  assert.equal(entries.filter(e=>e.detail==="Einstellungen").length,27);
  assert.ok(entries.some(e=>e.actionId==="settings:shortcuts"));
  find("startmenu").run();
  find("skalierung").run();
  await find("theme tron").run();
  await find("glut polarflug").run();
  nodes.settingsEditor = {closest:()=>({__packManager:{selectInstalled:id=>calls.push(id)}})};
  find("Glut und Eis").run();
  await find("theme tron").run();
  assert.deepEqual(calls,["windows-style","display-info","tron","pack_jet-duo_polar","packs","jet-duo",de["actionPalette.closeSettings"]]);
});

test("palette skips disabled panels, adds absent ones and restores existing cards once", async () => {
  const {calls,find,nodes,state,context} = fixture();
  assert.equal(find("ddj"),undefined);
  const clock = find("panel uhr");
  await clock.run();
  state.layout.clock = {minimized:true};
  nodes.card_clock = {style:{},hasAttribute:()=>false,focus:()=>calls.push("focus")};
  await clock.run();
  await clock.run();
  assert.deepEqual(calls,["clock","rebuild","focus","focus"]);
  assert.equal(state.layout.clock.minimized,false);
  state.layout.clock.minimized = true;
  context.persistLayout = async () => { throw Error("failed"); };
  await assert.rejects(clock.run(),/failed/);
  assert.equal(state.layout.clock.minimized,true);
});

test("wallpaper action respects monitor scope and rejects stale package ids", () => {
  const main = fs.readFileSync(require.resolve("../main.js"),"utf8");
  const code = main.slice(main.indexOf('if (Object.hasOwn(globalPatch, "selectWallpaper"))'),main.indexOf("delete globalPatch.applyLayoutToAllDisplays;"));
  function patch(id,sync) {
    const globalPatch={selectWallpaper:id};
    vm.runInNewContext(code,{globalPatch,patch:{...globalPatch},WALLPAPERS,packRegistry:{scene:k=>k==="polar"},
      settings:{desktopSyncAcrossDisplays:sync,displayWallpapers:{1:"grid"}},displayId:2});
    return JSON.parse(JSON.stringify(globalPatch));
  }
  assert.deepEqual(patch("grid",true),{wallpaper:"grid"});
  assert.deepEqual(patch("polar",false),{displayWallpapers:{1:"grid",2:"polar"}});
  assert.throws(()=>patch("removed",true),/Hintergrund/);
});
