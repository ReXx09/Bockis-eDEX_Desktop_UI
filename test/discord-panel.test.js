const test = require("node:test");
const assert = require("node:assert/strict");
const panel = require("../src/panels/discord-panel");

test("Discord panel only accepts HTTPS Discord origins", () => {
  assert.equal(panel.isAllowedUrl("https://discord.com/app"), true);
  assert.equal(panel.isAllowedUrl("https://cdn.discordapp.com/assets/app.js"), true);
  assert.equal(panel.isAllowedUrl("https://discord.com.evil.example/app"), false);
  assert.equal(panel.isAllowedUrl("http://discord.com/app"), false);
  assert.equal(panel.isAllowedUrl("file:///C:/Windows/system32"), false);
});

test("Discord panel uses a native isolated web pane", () => {
  const previous = global.edexI18n;
  global.edexI18n = { t: key => key };
  try {
    const html = panel.bodyHtml();
    assert.match(html, /data-web-pane="discord"/);
    assert.doesNotMatch(html, /<webview/i);
    assert.match(html, /data-discord-reload/);
    assert.doesNotMatch(html, /data-discord-login/);
  } finally {
    global.edexI18n = previous;
  }
});

test("a settings window only hides Discord when it overlaps the web view", () => {
  let mutate;
  const visibility = [];
  const controls = {};
  const pane = {append(){},isConnected:true, getBoundingClientRect:()=>({left:10,top:10,right:210,bottom:160,width:200,height:150})};
  const host = {dataset:{},closest:()=>null,querySelector:key=>key.includes("web-pane") ? pane : controls};
  let left = 300;
  const modal = {getBoundingClientRect:()=>({left,right:left+250,top:20,bottom:210})};
  const events = {addEventListener(){},removeEventListener(){}};
  class Observer { observe(){} disconnect(){} }
  const context = {
    window:events,document:{...events,createElement:()=>({append(){},remove(){}}),querySelectorAll:()=>[modal]},getComputedStyle:()=>({}),
    ResizeObserver:Observer,
    MutationObserver:class extends Observer { constructor(fn){super();mutate=fn;} },
    edexI18n:{t:key=>key},
    edex:{webPaneSync:async (id,url,bounds,visible)=>visibility.push(visible)}
  };
  Object.assign(context,{setTimeout,clearTimeout,innerWidth:1000,innerHeight:800,requestAnimationFrame:fn=>{fn();}});
  require("node:vm").runInNewContext(require("node:fs").readFileSync(require.resolve("../src/renderer/native-surfaces"),"utf8"),context);
  require("node:vm").runInNewContext(require("node:fs").readFileSync(require.resolve("../src/panels/discord-panel"),"utf8"),context);
  context.discordPanel.bind({querySelector:()=>host});
  left=190;
  mutate();
  mutate();
  left=210;
  mutate();
  assert.deepEqual(visibility,[true,false,true]);
});
