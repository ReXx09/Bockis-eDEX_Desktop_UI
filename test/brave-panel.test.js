const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("Brave panel sends native docking bounds using w and h", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../src/panels/brave-panel.js"),
    "utf8"
  );
  assert.match(source, /return \{ x: rect\.left, y: rect\.top, w: rect\.width, h: rect\.height \};/);
});

test("Brave panel automatically launches after the host is measurable", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../src/panels/brave-panel.js"),
    "utf8"
  );
  assert.doesNotMatch(source, /data-brave-start/);
  assert.match(source, /new IntersectionObserver/);
  assert.match(source, /visibilityObserver\.observe\(host\)/);
  assert.match(source, /root\.edex\.braveLaunch\(\{ bounds: bounds\(\) \}\)/);
});

test("native Brave launch selection prefers the largest matching window", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../lib/win32-embed.js"),
    "utf8"
  );
  assert.match(source, /largestWindow\(/);
});

test("native Brave docking verifies the final Windows parent", () => {
  const source = require("node:fs").readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(source, /'parent'/);
  assert.match(source, /actualParent !== String\(hostHwnd\)/);
  assert.match(source, /b\.w.*b\.h/);
});

test("closing the panel during Brave startup closes the late window", async () => {
  let intersect, mutate, finish;
  const closed = [];
  const surface = {isConnected:true, getBoundingClientRect:()=>({left:0,top:0,right:400,bottom:300,width:400,height:300})};
  const host = {dataset:{},closest:()=>null,querySelector:key=>key==="[data-brave-host]" ? surface : {}};
  const events = {addEventListener(){},removeEventListener(){}};
  class Observer { observe(){} disconnect(){} }
  const context = {
    window:events,document:{...events,querySelectorAll:()=>[]},
    ResizeObserver:Observer,
    IntersectionObserver:class extends Observer { constructor(fn){super();intersect=fn;} },
    MutationObserver:class extends Observer { constructor(fn){super();mutate=fn;} },
    edexI18n:{t:key=>key},
    edex:{braveLaunch:()=>new Promise(resolve=>{finish=resolve;}),
      embedClose:async ({hwnd})=>{closed.push(hwnd);return {ok:true};}}
  };
  Object.assign(context,{setTimeout,clearTimeout,innerWidth:1000,innerHeight:800,requestAnimationFrame:fn=>{fn();}});
  require("node:vm").runInNewContext(require("node:fs").readFileSync(require.resolve("../src/renderer/native-surfaces"),"utf8"),context);
  require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname,"../src/panels/brave-panel.js"),"utf8"),context);
  context.bravePanel.bind({querySelector:()=>host});
  intersect([{isIntersecting:true}]);
  surface.isConnected=false;
  mutate();
  finish({ok:true,hwnd:"123"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(closed,["123"]);
});

test("removing the Brave panel closes its embedded window while the release button unparents it", () => {
  const source = fs.readFileSync(require.resolve("../src/panels/brave-panel"), "utf8");
  assert.match(source, /void detach\(true\)\.catch/);
  assert.match(source, /close\s*\?\s*await root\.edex\.embedClose/);
  assert.match(source, /:\s*await root\.edex\.embedRelease/);
  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  assert.match(main, /win32Embed\.closeAllEmbeds\(\)/);
  assert.match(main, /ipcMain\.handle\("embed-close"/);
  assert.match(main, /closeOnQuit:\s*true/);
  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /if \(options\.closeOnQuit\) appOwnedWindows\.set/);
  assert.match(embed, /async function closeAllEmbeds\(\)[\s\S]*?closeEmbed\(hwnd\)/);
  assert.match(embed, /new Set\(\[\.\.\.embedded\.keys\(\), \.\.\.appOwnedWindows\.keys\(\)\]\)/);
  const releaseStart = embed.indexOf("async function releaseEmbed");
  const closeStart = embed.indexOf("async function closeEmbed", releaseStart);
  assert.doesNotMatch(embed.slice(releaseStart, closeStart), /appOwnedWindows\.delete/);
  assert.match(embed, /DateTime\.UtcNow\.AddSeconds\(2\)/);
  const previewStart = embed.indexOf("async function hideEmbedWithPreview");
  const captureStart = embed.indexOf('execFile("powershell.exe"', previewStart);
  assert.ok(captureStart < embed.indexOf("await setWindowVisible(hwnd, false)", captureStart));
  const printStart = embed.indexOf("const printChildScript");
  assert.ok(embed.indexOf("[PanelImage]::PrintWindow", printStart)
    < embed.indexOf("[void][PanelImage]::ShowWindow($child, 0)", printStart));
  assert.doesNotMatch(embed.slice(previewStart, embed.indexOf("\nfunction stopEmbedDaemon", previewStart)), /state\.brave/);
});
