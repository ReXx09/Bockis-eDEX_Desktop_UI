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

function mediaTabs() {
  const calls = [], pending = [];
  const modes = ["youtube", "browser", "link", "navidrome"].map(mediaMode => ({
    dataset: { mediaMode }, setAttribute() {}
  }));
  const nodes = new Map();
  const host = {
    dataset: {}, closest: () => null,
    querySelectorAll: selector => selector === "[data-media-mode]" ? modes : [],
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, { isConnected: true, classList: { add() {}, remove() {} },
        getBoundingClientRect: () => ({ left: 40, top: 100, width: 800, height: 480 }) });
      return nodes.get(selector);
    }
  };
  const closed = [], focused = [];
  let launch, disposeWeb, disposeBrowser;
  const context = {
    document: { querySelector: () => null }, ResizeObserver: class { observe() {} disconnect() {} },
    edexI18n: { t: key => key },
    edexSurfaces: { bindWeb(...args) { disposeWeb = args.at(-1); return () => {}; },
      watch(node, sync, dispose) { disposeBrowser = dispose; }, measure: node => !node.hidden },
    edexNavidrome: { bind: () => ({ show() {}, dispose() {} }) },
    edex: {
      embedClose: async ({hwnd}) => { closed.push(hwnd); return {ok:true}; },
      embedFocus: async ({hwnd}) => { focused.push(hwnd); return {ok:true}; },
      browserLaunch: () => new Promise(resolve => { launch = () => resolve({ ok: true, hwnd: "42" }); }),
      embedBounds: payload => new Promise(resolve => {
        calls.push(payload);
        pending.push(() => resolve({ ok: true }));
      })
    }
  };
  require("node:vm").runInNewContext(require("node:fs").readFileSync(require.resolve("../src/panels/media-panel"), "utf8"), context);
  context.mediaPanel.bind({ querySelector: () => host });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  return { calls, closed, focused, focus: nodes.get("[data-media-focus]"),
    close() {
      for (const node of nodes.values()) node.isConnected = false;
      disposeWeb();
      disposeBrowser();
    },
    select: name => modes.find(m => m.dataset.mediaMode === name).onclick(),
    async finishLaunch() { launch(); await flush(); },
    async finishMove() { pending.shift()(); await flush(); } };
}

test("late media browser launch parks the child when YouTube is already selected", async () => {
  const tabs = mediaTabs();
  tabs.select("browser");
  tabs.select("youtube");
  await tabs.finishLaunch();
  assert.equal(tabs.calls.length, 1);
  assert.equal(tabs.calls[0].visible, false);
  assert.equal(tabs.calls[0].bounds, null);
  await tabs.finishMove();
  tabs.select("browser");
  assert.equal(tabs.calls[1].hwnd, "42");
  assert.equal(tabs.calls[1].scope, "media");
  assert.equal(tabs.calls[1].bounds.x, 40);
  await tabs.finishMove();
});

test("in-flight browser movements follow the last selected media tab", async () => {
  const tabs = mediaTabs();
  tabs.select("browser");
  await tabs.finishLaunch();
  tabs.select("link");
  tabs.select("browser");
  tabs.select("youtube");
  assert.equal(tabs.calls.length, 1);
  await tabs.finishMove();
  assert.deepEqual(tabs.calls.map(call => call.visible), [true, false]);
  tabs.select("browser");
  await tabs.finishMove();
  await tabs.finishMove();
  tabs.select("navidrome");
  await tabs.finishMove();
  assert.deepEqual(tabs.calls.map(call => call.visible), [true, false, true, false]);
});

test("closing the panel during resize closes the media browser exactly once", async () => {
  const tabs = mediaTabs();
  tabs.select("browser");
  await tabs.finishLaunch();
  tabs.close();
  await tabs.finishMove();
  assert.deepEqual(tabs.closed, ["42"]);
});

test("closing a panel before browser launch returns closes its late window", async () => {
  const tabs = mediaTabs();
  tabs.select("browser");
  tabs.close();
  await tabs.finishLaunch();
  assert.deepEqual(tabs.closed, ["42"]);
  assert.deepEqual(tabs.calls, []);
});

test("only an explicit focus click targets the visible media browser", async () => {
  const tabs = mediaTabs();
  tabs.select("browser");
  await tabs.finishLaunch();
  await tabs.finishMove();
  assert.equal(tabs.focus.disabled, false);
  assert.deepEqual(tabs.focused, []);
  await tabs.focus.onclick();
  tabs.select("youtube");
  assert.equal(tabs.focus.hidden, true);
  await tabs.focus.onclick();
  await tabs.finishMove();
  assert.deepEqual(tabs.focused, ["42"]);
});
