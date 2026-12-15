"use strict";
// Run with Electron. No external pages or native browser processes are launched.
const {app, BrowserWindow} = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const dir = fs.mkdtempSync(path.join(app.getPath("temp"), "bockis-surfaces-"));
app.setPath("userData", dir);
app.whenReady().then(async () => {
  const win = new BrowserWindow({show:false,width:1050,height:800,webPreferences:{backgroundThrottling:false}});
  const file = path.join(dir, "host.html");
  fs.writeFileSync(file, '<style>.hud-card{display:inline-block;width:300px;vertical-align:top} [data-web-pane],.brave-host{height:105px;width:210px}</style>');
  await win.loadFile(file);
  const run = text => win.webContents.executeJavaScript(text);
  for (const script of ["renderer/native-surfaces","panels/brave-panel","panels/discord-panel","panels/navidrome","panels/media-panel"]) {
    await run(fs.readFileSync(path.join(__dirname,"../src",script+".js"),"utf8"));
  }
  const result = await run("(" + exercise.toString() + ")()");
  assert.deepEqual(result,{launched:1,released:1,disposed:2,restored:true,hidden:true,overlay:true,clipped:true});
  const handlers = {};
  const manager = require("../lib/web-pane-manager").register({
    ipcMain:{handle:(name,fn)=>handlers[name]=fn}, requireTrustedWindow:()=>win
  });
  // A hidden BrowserWindow has no compositor frame on Windows.
  win.setOpacity(0.01);
  win.setSkipTaskbar(true);
  win.showInactive();
  const bounds = {x:20,y:-30,width:400,height:250,clip:{x:20,y:0,width:400,height:220}};
  handlers["web-pane-sync"](null,{id:"discord",url:"about:blank",bounds,visible:true,instance:"1"});
  const container = win.contentView.children.at(-1);
  assert.equal(container.getBounds().height,220);
  assert.equal(container.children[0].getBounds().y,-30);
  const contents = container.children[0].webContents;
  await contents.executeJavaScript("document.body.style.background='red'");
  await new Promise(resolve=>setTimeout(resolve,200));
  const preview = await handlers["web-pane-sync"](null, {id:"discord",url:"about:blank",
    bounds:{...bounds,preview:true},visible:false,instance:"1"});
  assert.match(preview?.dataUrl || "", /^data:image\/jpeg;base64,/);
  const bytes = require("electron").nativeImage.createFromDataURL(preview.dataUrl).toBitmap();
  assert.ok(bytes[2] > 220 && bytes[0] < 30, "expected the red preview");
  const grant = handlers["discord-media-access"];
  const audio = {instance:"1",audio:true,video:false};
  assert.equal(grant(null,{...audio,instance:"retired"}),false);
  assert.equal(grant(null,audio),true);
  assert.equal(grant(null,{...audio,audio:false}),true);
  assert.notEqual(win.contentView.children.at(-1),container);
  manager.removeWindow(win);
  console.log("Surface lifecycle and Electron clipping passed", result);
  win.destroy();
  app.exit(0);
}).catch(error=>{console.error(error);app.exit(1);});

async function exercise() {
  const counters = {launched:0,released:0,disposed:0};
  const visible = {};
  window.edexI18n = {t:key=>key};
  window.edex = {
    navidrome:async()=>({ok:true}),
    braveLaunch:async()=>({ok:true,hwnd:String(++counters.launched)}),
    embedBounds:async()=>({ok:true}),
    embedSetVisible:async data=>{visible.brave=data.visible;return {ok:true};},
    embedRelease:async()=>{counters.released++;},
    webPaneSync:async (id,url,bounds,show)=>{visible[id]=show;},
    webPaneDispose:async()=>{counters.disposed++;}
  };
  const wait = () => new Promise(resolve=>setTimeout(resolve,150));
  const panels = {brave:bravePanel,discord:discordPanel,media:mediaPanel};
  async function rebuild(mode) {
    const cards = Object.entries(panels).map(([id,api])=>'<div class="hud-card" id="card_'+id+'">'+api.bodyHtml()+'</div>');
    edexSurfaces.replaceWorkspace('<div id="workspace">'+(mode==="open"?cards.join(""):"")+'</div>',()=>mode!=="remove");
    for (const [id,api] of Object.entries(panels)) api.bind(document.getElementById("card_"+id));
    await wait();
  }
  await rebuild("open");
  const original = document.querySelector(".brave-panel");
  await rebuild("open");
  await rebuild("minimize");
  counters.hidden = Object.keys(visible).length===3 && Object.values(visible).every(v=>!v);
  await rebuild("open");
  counters.restored = original===document.querySelector(".brave-panel") && Object.values(visible).every(Boolean);
  const pane = document.querySelector("[data-web-pane=discord]");
  const menu = document.createElement("div");
  menu.className="card-menu";
  const rect = pane.getBoundingClientRect();
  menu.style.cssText="position:fixed;width:40px;height:40px;left:"+rect.left+"px;top:"+rect.top+"px";
  document.body.append(menu);
  await wait();
  counters.overlay = !visible.discord && visible.youtube && visible.brave;
  if (!pane.querySelector(".native-surface-preview")) throw Error("missing placeholder");
  menu.className = "modal_popup settings-modal";
  menu.style.width = "100vw";
  menu.style.left = "0px";
  menu.style.top = "0px";
  menu.style.height = "100vh";
  await wait();
  if (Object.values(visible).some(Boolean)) throw Error("settings did not cover all three panels");
  menu.remove();
  await wait();
  if (document.querySelector(".native-surface-preview")) throw Error("stale preview");
  pane.parentElement.style.cssText="height:55px;overflow:auto";
  counters.clipped = edexSurfaces.measure(pane)?.height===55;
  await rebuild("remove");
  return counters;
}
