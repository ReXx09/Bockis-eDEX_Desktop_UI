"use strict";
// Electron smoke test. Default uses synthetic frames. --live measures the render output only.
const {app, BrowserWindow,ipcMain} = require("electron");
const path=require("node:path");
const fs=require("node:fs");
const assert=require("node:assert/strict");
const media=require("../lib/media-panel");
const root=path.join(__dirname,"..");
const temporary=fs.mkdtempSync(path.join(app.getPath("temp"),"bockis-meter-test-"));
app.setPath("userData",temporary);
const live=process.argv.includes("--live");
const worker=require("../lib/audio-worker").createAudioWorker(()=>path.join(root,"build","hardware-monitor","BockisHardwareMonitor.exe"));
let count=0, captures=0, releases=0;
const standard="A".repeat(64), music="B".repeat(64), input="C".repeat(64), channel="D".repeat(64);
async function readAudio(args) {
  const [action,owner,device,source]=args;
  if (action==="--levels") {
    count++;
    if (source) captures++;
    if (live && source) throw Error("No capture device allowed in live test");
  }
  if (action==="--release-levels") releases++;
  if (live) return worker.request(args);
  if (action==="--outputs") return [{id:standard,name:"System (Elgato Virtual Audio)",isDefault:true,peak:0},
    {id:music,name:"Music (Elgato Virtual Audio)",peak:0.25}];
  if (action==="--inputs") return [{id:input,name:"Stream Mix (Elgato Virtual Audio)"}];
  if (action==="--levels") {
    const hasSignal = source===input || device===music;
    return [{bands:Array.from({length:24},(_,i)=>hasSignal ? .25+Math.abs(Math.sin(i+count/4))*.65 : 0),peaks:{[channel]:device===music ? .6:0}}];
  }
  if (action==="--mixer-at") return [{id:channel,name:"Music",volume:85,peak:0,mute:false}];
  return [];
}
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1290,height:550,webPreferences:{
    backgroundThrottling:false,preload:path.join(root,"preload.js")
  }});
  const html=path.join(temporary,"mixer.html");
  fs.writeFileSync(html,'<meta charset="utf-8"><style>body{background:#0b141a;color:#bee;--color_r:130;--color_g:216;--color_b:230;}#card_mediaMixer{height:450px}'+
    fs.readFileSync(path.join(root,"assets/css/mod_media_mixer.css"),"utf8")+'</style><section class="hud-card" id="card_mediaMixer"></section>');
  media.registerMedia({ipcMain,requireTrustedWindow:event=>{assert.equal(event.sender,win.webContents);return win;},readAudio});
  ipcMain.handle("media-now-playing",()=>({session:null}));
  win.webContents.on("console-message",event=>{if(event.level==="error")console.error(event.message);});
  await win.loadFile(html);
  const run=script=>win.webContents.executeJavaScript(script);
  const locale=JSON.parse(fs.readFileSync(path.join(root,"src/locales/de.json"),"utf8"));
  await run("window.edexI18n={t:key=>("+JSON.stringify(locale)+")[key]};void 0");
  for (const script of ["renderer/native-surfaces","panels/media-mixer-panel"])
    await run(fs.readFileSync(path.join(root,"src",script+".js"),"utf8"));
  const result=await run("("+exercise.toString()+")("+live+")");
  console.log({live,...result,frames:count,inputFrames:captures,releases});
  assert.ok(count>=8);
  assert.ok(result.inputs>=1 && result.outputs>=1);
  if (!live) {
    assert.ok(result.bars && result.noSignal && result.inputBars && result.music && result.meters);
    assert.ok(captures>0);
  } else assert.equal(captures,0);
  assert.ok(releases>0);
  const stopped=count;
  await new Promise(resolve=>setTimeout(resolve,200));
  assert.equal(count,stopped);
  worker.stop();
  win.close(); app.quit();
}).catch(error=>{worker.stop(); console.error(error);app.exit(1);});

async function exercise(live) {
  const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const card = document.querySelector(".hud-card");
  card.innerHTML=mediaMixerPanel.bodyHtml();
  mediaMixerPanel.bind(card);
  const input=card.querySelector("[data-mixer-input]");
  const output=card.querySelector("[data-mixer-output]");
  const canvas=card.querySelector("canvas");
  const lit = () => {
    const pixels=canvas.getContext("2d").getImageData(0,Math.floor(canvas.height*.85),canvas.width,1).data;
    return pixels.some((channel,i)=>i%4===3 && channel>100);
  };
  await wait(live?2500:600);
  const result={inputs:input.options.length-1,outputs:output.options.length-1,bars:lit(),
    music:output.title.startsWith("Music"), meters:[...card.querySelectorAll(".media-mixer-meter i")].some(el=>parseFloat(el.style.height)>0)};
  if (!live) {
    output.selectedIndex=1;output.onchange();
    await wait(300);
    result.noSignal=!lit();
    input.selectedIndex=1;input.onchange();
    await wait(300);
    result.inputBars=lit();
  }
  card.remove();
  await wait(180);
  return result;
}
