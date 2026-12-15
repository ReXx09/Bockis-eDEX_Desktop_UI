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

test("closing the panel during Brave startup releases the late window", async () => {
  let intersect, mutate, finish;
  const released = [];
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
      embedRelease:async ({hwnd})=>released.push(hwnd)}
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
  assert.deepEqual(released,["123"]);
});
