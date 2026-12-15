"use strict";
// Electron smoke test. Uses synthetic credentials and a local, silent WAV fixture.
const {app,protocol,BrowserWindow,ipcMain} = require("electron");
const nav = require("../lib/navidrome");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const tmp = fs.mkdtempSync(path.join(app.getPath("temp"),"bockis-nav-test-"));
app.setPath("userData",tmp);
app.commandLine.appendSwitch("autoplay-policy","no-user-gesture-required");
protocol.registerSchemesAsPrivileged([{scheme:nav.SCHEME,privileges:{standard:true,secure:true,stream:true}}]);
const audio = Buffer.alloc(16044);
audio.write("RIFF");
audio.writeUInt32LE(audio.length-8,4);
audio.write("WAVEfmt ",8);
audio.writeUInt32LE(16,16);
audio.writeUInt16LE(1,20);
audio.writeUInt16LE(1,22);
audio.writeUInt32LE(8000,24);
audio.writeUInt32LE(16000,28);
audio.writeUInt16LE(2,32);
audio.writeUInt16LE(16,34);
audio.write("data",36);
audio.writeUInt32LE(audio.length-44,40);
const calls = [];
const server = http.createServer(async(req,res)=>{
  let data="";
  for await (const chunk of req) data+=chunk;
  const form = new URLSearchParams(data);
  const hash = crypto.createHash("md5").update("fake-secret"+form.get("s")).digest("hex");
  if (req.method!=="POST" || form.get("u")!=="demo" || form.get("t")!==hash) {
    res.writeHead(401).end();return;
  }
  calls.push(req.url);
  const dataOut = {status:"ok"};
  if (req.url==="/music/rest/search3.view") {
    dataOut.searchResult3 = {song:[{id:"track1",artist:"Artist",title:"Local test",duration:1}]};
  } else if (req.url==="/music/rest/stream.view") {
    const start = Number(req.headers.range?.match(/^bytes=(\d+)-/)?.[1]||0);
    if (form.get("id")!=="track1") {res.writeHead(404).end();return;}
    res.setHeader("Content-Type","audio/wav");
    res.setHeader("Content-Length",audio.length-start);
    res.setHeader("Accept-Ranges","bytes");
    if (req.headers.range) {
      res.statusCode=206;
      res.setHeader("Content-Range", "bytes "+start+"-"+(audio.length-1)+"/"+audio.length);
    }
    res.end(audio.subarray(start));return;
  } else if (req.url!=="/music/rest/ping.view") {
    res.writeHead(404).end();return;
  }
  res.setHeader("Content-Type","application/json");
  res.end(JSON.stringify({"subsonic-response":dataOut}));
});

app.whenReady().then(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const address = "http://127.0.0.1:"+server.address().port+"/music";
  const file=path.join(tmp,"media.html");
  const csp=fs.readFileSync(path.resolve(__dirname,"../src/index.html"),"utf8").match(/<meta http-equiv="Content-Security-Policy"[^>]+>/)[0];
  const css = fs.readFileSync(path.resolve(__dirname,"../assets/css/mod_media.css"),"utf8");
  fs.writeFileSync(file, csp+'<style>'+css+'</style><body></body>');
  const win = new BrowserWindow({show:false,webPreferences:{
    backgroundThrottling:false,preload:path.resolve(__dirname,"../preload.js")
  }});
  nav.register({protocol,ipcMain,requireTrustedWindow:event=>{
    assert.equal(event.sender,win.webContents);
    return win;
  }});
  win.webContents.on("console-message",e=>{ if(e.level==="error") console.error(e.message); });
  for (const channel of ["web-pane-sync","web-pane-dispose","media-blocklist-status","web-pane-command"]) {
    ipcMain.handle(channel,()=>true);
  }
  await win.loadFile(file);
  const run = script=>win.webContents.executeJavaScript(script,true);
  for (const script of ["renderer/native-surfaces","panels/navidrome","panels/media-panel"]) {
    await run(fs.readFileSync(path.join(__dirname,"../src",script+".js"),"utf8"));
  }
  const result = await run("("+exercise.toString()+")("+JSON.stringify(address)+")");
  assert.ok(calls.includes("/music/rest/stream.view"));
  assert.equal(result.duration,1);
  assert.equal(result.stored,address);
  assert.equal(result.cleared,true);
  assert.equal(result.disconnected,true);
  assert.equal(result.paused,true);
  console.log("Navidrome login, catalog, range stream, audio decoding and disconnect passed");
  server.close();
  server.closeAllConnections();
  win.close();
  app.quit();
}).catch(error=>{console.error(error);server.close();app.exit(1);});

async function exercise(address) {
  window.edexI18n={t:key=>key};
  document.body.innerHTML=mediaPanel.bodyHtml();
  mediaPanel.bind(document.body);
  const get=selector=>document.querySelector(selector);
  get('[data-media-mode="navidrome"]').click();
  if (get(".navidrome").hidden || !get(".media-web-pane").hidden || get(".media-tools").offsetWidth) throw Error("mode");
  get("[data-nav-address]").value=address;
  get("[data-nav-address]").oninput();
  get("[data-nav-http] input").checked=true;
  get("[data-nav-user]").value="demo";
  get("[data-nav-secret]").value="fake-secret";
  await get("[data-nav-login]").onsubmit({preventDefault(){}});
  if (!get(".navidrome-list button")) throw Error(get("[data-nav-status]").textContent);
  const audio=get("audio");
  await Promise.race([
    get(".navidrome-list button").onclick(),
    new Promise((_,reject)=>setTimeout(()=>reject(Error("audio timeout")),5000))
  ]);
  if (audio.error) throw Error(audio.error.message);
  const result={duration:audio.duration,stored:localStorage.getItem("bockis.mediaServer.url"),
    cleared:get("[data-nav-secret]").value==="" && !JSON.stringify(localStorage).includes("fake-secret")};
  get('[data-media-mode="youtube"]').click();
  result.paused = audio.paused && get(".navidrome").hidden;
  get('[data-media-mode="navidrome"]').click();
  await get("[data-nav-exit]").onclick();
  result.disconnected=get("[data-nav-library]").hidden && !audio.hasAttribute("src");
  return result;
}
