const test = require("node:test");
const assert = require("node:assert/strict");
const { videoId } = require("../src/panels/media-panel");
const { mixerArgs, configureMediaSession, registerMedia } = require("../lib/media-panel");

test("media accepts video links but never arbitrary frame destinations", () => {
  const id = "Ab_-CD12345";
  for (const link of [id,"https://youtu.be/"+id+"?t=2","https://www.youtube.com/watch?v="+id,
    "https://youtube.com/shorts/"+id, "https://m.youtube.com/live/"+id]) assert.equal(videoId(link),id);
  for (const link of ["https://youtube.com.other/watch?v="+id,"file:///video","http://youtu.be/"+id,
    "https://user@youtu.be/"+id, "https://youtu.be/"+id+"/watch","javascript:alert(1)","bad"]) assert.equal(videoId(link),null);
});

test("link player explicitly permits media autoplay", () => {
  const source = require("node:fs").readFileSync(require.resolve("../src/panels/media-panel"), "utf8");
  assert.match(source, /frame\.allow\s*=\s*"autoplay;/);
});

test("invalid video input keeps the current media view", () => {
  const source = require("node:fs").readFileSync(require.resolve("../src/panels/media-panel"),"utf8");
  assert.ok(source.indexOf('if (!id)') < source.indexOf('setMode("link")'));
});

test("media center offers a browser mode backed by the registered browser launcher", () => {
  const source = require("node:fs").readFileSync(require.resolve("../src/panels/media-panel"), "utf8");
  assert.match(source, /data-media-mode="browser"/);
  assert.match(source, /root\.edex\?\.browserLaunch/);
  assert.match(source, /scope: "media"/);
  assert.match(source, /browser-media-profile|scope: "media"/);
});

test("Media Center closes its browser on disposal, sync failure, and late launch completion", () => {
  const source = require("node:fs").readFileSync(require.resolve("../src/panels/media-panel"), "utf8");
  assert.match(source, /const closeEmbeddedBrowser = async hwnd =>[\s\S]*?embedClose/);
  assert.match(source, /if \(failedHwnd\) void closeEmbeddedBrowser\(failedHwnd\)/);
  assert.match(source, /if \(!browserPane\.isConnected\) \{\s*await closeEmbeddedBrowser\(String\(result\.hwnd\)\)/);
  assert.doesNotMatch(source, /embedRelease/);
});

test("media panel setup offers persistent YouTube account connection", () => {
  const source = require("node:fs").readFileSync(require.resolve("../src/renderer.js"), "utf8");
  assert.match(source, /id === "media" \|\| id === "discord"[\s\S]{0,500}panel-\$\{id\}-account-connect/);
  assert.match(source, /accounts\.google\.com\/ServiceLogin\?service=youtube/);
});

test("mixer polling prevents overlapping loads and does not flicker the status", () => {
  const source = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../src/panels/media-mixer-panel.js"),
    "utf8"
  );
  assert.match(source, /let loading = false/);
  assert.match(source, /if \(paused\(\) \|\| loading\) return/);
  assert.match(source, /setInterval\(\(\) => load\(\{ silent: true \}\), 1500\)/);
});

test("mixer uses a segmented channel layout, canvas spectrum and stateful transport", () => {
  const source = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../src/panels/media-mixer-panel.js"),
    "utf8"
  );
  const css = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../assets/css/mod_media_mixer.css"),
    "utf8"
  );
  assert.match(source, /<canvas class="media-mixer-spectrum"/);
  assert.match(source, /data-mixer-toggle/);
  assert.match(source, /nowPlayingControls\.toggle\.textContent = playing \? "❚❚" : "▶"/);
  assert.match(source, /data-mixer-position/);
  assert.match(css, /mask-image:repeating-linear-gradient/);
  assert.match(css, /writing-mode:vertical-lr/);
});

test("mixer sends only a session hash and typed bounded commands to the helper", () => {
  const id = "B".repeat(64);
  assert.deepEqual(mixerArgs(),["--mixer"]);
  assert.deepEqual(mixerArgs({id,action:"mute",value:false}),["--mixer",id,"mute","0"]);
  assert.deepEqual(mixerArgs({id,action:"volume",value:100}),["--mixer",id,"volume","100"]);
  for (const value of [-1,101,0.2,"5",null,NaN]) assert.throws(()=>mixerArgs({id,action:"volume",value}));
  assert.throws(()=>mixerArgs({id:"abc",action:"mute",value:true}));
  assert.throws(()=>mixerArgs({id,action:"mute",value:1}));
});

test("media identity is scoped to the embed and registered once per session", () => {
  let calls = 0, hook;
  const session = {webRequest:{onBeforeSendHeaders(filter,listener){
    assert.deepEqual(filter.urls,["https://www.youtube-nocookie.com/embed/*"]);
    calls++; hook = listener;
  }}};
  configureMediaSession(session);
  configureMediaSession(session);
  assert.equal(calls,1);
  const read = (resourceType,requestHeaders) => hook({resourceType,requestHeaders},res=>res.requestHeaders);
  const headers = {};
  read("subFrame",headers);
  assert.equal(headers.Referer,"https://"+require("../package.json").build.appId+"/");
  const existing = {referer:"original"};
  read("subFrame",existing);
  assert.deepEqual(existing,{referer:"original"});
});

test("media IPC requires a trusted desktop and encodes searches as a single parameter",async()=>{
  const handlers = {};
  registerMedia({ipcMain:{handle:(k,v)=>handlers[k]=v},requireTrustedWindow:event=>{
    if(!event) throw Error("untrusted");
  },shell:{openExternal:url=>url}});
  assert.throws(()=>handlers["media-search"](null,"a"),/untrusted/);
  await assert.rejects(handlers["media-mixer"](null),/untrusted/);
  const query = "https://example.com/&v=abc";
  const url = new URL(handlers["media-search"]({},query));
  assert.equal(url.origin,"https://www.youtube.com");
  assert.deepEqual([...url.searchParams],[["search_query",query]]);
});

test("overlapping mixer reads share work while writes execute in order after failures", async () => {
  const handlers = {}, calls = [], win = {};
  let finish;
  registerMedia({ipcMain:{handle:(id,fn)=>handlers[id]=fn}, requireTrustedWindow:()=>win,
    helperPath:()=>"mock", executeMixer:async (_, command) => {
      calls.push(command?.action || "read");
      if (!command) return new Promise(resolve=>{finish=resolve;});
      if (command.action === "mute") throw Error("offline");
      return [command.value];
    }});
  const send = command => handlers["media-mixer"]({}, command);
  const a = send(), b = send(), id = "A".repeat(64);
  const muted = assert.rejects(send({id,action:"mute",value:true}), /offline/);
  const volume = send({id,action:"volume",value:52});
  assert.deepEqual(calls,["read"]);
  finish([1]);
  assert.deepEqual(await Promise.all([a,b]),[[1],[1]]);
  await muted;
  assert.deepEqual(await volume,[52]);
  assert.deepEqual(calls,["read","mute","volume"]);
});
