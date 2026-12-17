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
  assert.match(source, /embedBounds\(\{ hwnd, bounds: rect, zone: "panel", visible: true \}\)/);
  assert.match(source, /const visibility = !show && toggle && root\.edex\.embedSetVisible/);
  assert.doesNotMatch(source, /if \(show\) tasks\.push\(root\.edex\.embedBounds[\s\S]*?const visibility = toggle && root\.edex\.embedSetVisible/);

  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  const handlerStart = main.indexOf('ipcMain.handle("embed-bounds"');
  const handlerEnd = main.indexOf('\nipcMain.handle("embed-release"', handlerStart);
  const handler = main.slice(handlerStart, handlerEnd);
  assert.match(handler, /payload\.visible === true \? 1 : 0/);
  assert.match(handler, /if \(ok && payload\.visible === true\) await softPinWindow\(getSenderWindow\(event\)\)/);
  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /async function setDockBounds\(hwnd, hostHwnd, x, y, w, h, mode = 0\)/);
  assert.match(embed, /hwnd, host: hostHwnd, pid: state\.windowPid, x, y, w, h, mode/);
});

test("Brave panel shows its browser with one bounds operation", async () => {
  let intersect;
  const nativeCalls = [];
  const surface = {
    isConnected: true,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 })
  };
  const status = { textContent: "", title: "" };
  const focus = { disabled: true, textContent: "" };
  const release = { disabled: true };
  const placeholder = { remove() {} };
  const host = {
    dataset: {},
    querySelector(selector) {
      return ({
        "[data-brave-host]": surface,
        "[data-brave-status]": status,
        "[data-brave-focus]": focus,
        "[data-brave-release]": release,
        "[data-brave-placeholder]": placeholder
      })[selector] || null;
    }
  };
  const context = {
    edexI18n: { t: key => key },
    edexSurfaces: {
      createPreview: () => ({ clear() {}, show() {} }),
      measure: () => ({ width: 400, height: 300 }),
      watch() {}
    },
    edex: {
      braveLaunch: async () => ({ ok: true, hwnd: "123", windowPid: 44 }),
      embedBounds: async payload => { nativeCalls.push(["bounds", payload]); return { ok: true }; },
      embedSetVisible: async payload => { nativeCalls.push(["visible", payload]); return { ok: true }; }
    },
    IntersectionObserver: class {
      constructor(callback) { intersect = callback; }
      observe() { intersect([{ isIntersecting: true }]); }
      disconnect() {}
    }
  };
  require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname, "../src/panels/brave-panel.js"), "utf8"), context);
  context.bravePanel.bind({ querySelector: () => host });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(nativeCalls.length, 1);
  assert.equal(nativeCalls[0][0], "bounds");
  assert.equal(nativeCalls[0][1].visible, true);
  assert.equal(status.textContent, "brave.ready");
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

test("browser spawn failures are caught and launch stages are logged", () => {
  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /function waitForChildSpawn\(child\)/);
  assert.match(embed, /child\.once\("error", onError\)/);
  assert.match(embed, /stage: "spawn", spawnCode/);
  assert.match(embed, /stage: "window-not-found"/);
  assert.match(embed, /stage: "dock"/);

  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  assert.match(main, /appLog\.info\("browser\.launch",/);
  assert.match(main, /appLog\.error\("browser\.launch\.failed",/);
  assert.match(main, /stage: "executable-not-found"/);
  assert.match(main, /windowPid: result\?\.windowPid \|\| 0, message: result\?\.message \|\| ""/);
  assert.match(main, /event\.sender\.send\("browser-window-closed"/);

  const media = fs.readFileSync(path.join(__dirname, "../src/panels/media-panel.js"), "utf8");
  assert.match(media, /new Error\(result\?\.message \|\| "Browser konnte nicht im Media Center gestartet werden\."\)/);
});

test("Windows native window scripts stay out of the oversized command line", () => {
  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /ensureGeneratedScript\("edex-win32-embed\.ps1"/);
  assert.match(embed, /ensureGeneratedScript\("edex-taskbar-window-sampler\.ps1"/);
  assert.match(embed, /"-File", scriptPath, payload/);
  assert.match(embed, /"-File", scriptPath\]/);
  const samplerStart = embed.indexOf("const taskbarSampler =");
  const runnerStart = embed.indexOf("function runNative(command)", samplerStart);
  const runnerEnd = embed.indexOf("function parseWindowsArgs", runnerStart);
  assert.ok(samplerStart >= 0 && runnerStart > samplerStart && runnerEnd > runnerStart);
  assert.doesNotMatch(embed.slice(samplerStart, runnerEnd), /-EncodedCommand/);
});

test("native Brave docking verifies its owner window", () => {
  const source = require("node:fs").readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(source, /'parent'/);
  assert.match(source, /'owner'/);
  assert.match(source, /actualParent !== String\(hostHwnd\)/);
  assert.match(source, /command: ownedTopLevel \? "dock-owned" : "dock"/);
  assert.match(source, /require\("\.\/window-list-parser"\)/);
});

test("Brave uses an owned top-level window and restores its previous geometry on release", () => {
  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  const launch = main.slice(main.indexOf("async function launchRegisteredBrowser"), main.indexOf('ipcMain.handle("browser-launch"'));
  assert.match(launch, /ownedTopLevel:\s*true/);
  assert.match(launch, /onWindowClosed:\s*\(\{ hwnd, pid \}\) =>[\s\S]*?browser-window-closed/);

  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /'dock-owned' \{ \[EdexEmbed\]::DockOwned/);
  assert.match(embed, /'owned-bounds' \{ \[EdexEmbed\]::OwnedBounds/);
  assert.match(embed, /SetWindowLongPtr\(child, GWLP_HWNDPARENT, originalOwner\)/);
  assert.match(embed, /bool positioned = SetWindowPos\(child, IntPtr\.Zero, x, y, w, h/);
  assert.match(embed, /appOwnedWindows\.delete\(key\)/);
  assert.match(embed, /if \(GetParent\(child\) == host\)/);
  assert.match(embed, /restored\.Left == x && restored\.Top == y/);
  assert.match(embed, /IsWindowVisible\(child\) == wasVisible && IsIconic\(child\) == wasMinimized/);
});

test("native docking and close actions verify the selected window PID", () => {
  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /Dock\(IntPtr child, IntPtr host, uint expectedPid/);
  assert.match(embed, /DockOwned\(IntPtr child, IntPtr owner, uint expectedPid/);
  assert.match(embed, /windowPid != expectedPid/);
  assert.match(embed, /Release\(IntPtr child, IntPtr host, IntPtr originalOwner, uint expectedPid/);
  assert.match(embed, /Bounds\(IntPtr child, IntPtr host, uint expectedPid/);
  assert.match(embed, /FocusOwned\(IntPtr child, IntPtr owner, uint expectedPid/);
  assert.match(embed, /Close\(IntPtr hwnd, uint expectedPid\)[\s\S]*?actualPid != expectedPid\) return false;[\s\S]*?PostMessage/);

  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  assert.match(main, /expectedPid: childPid/);
  assert.match(main, /win32Embed\.closeWindow\(hwnd, pid\)/);
  assert.match(main, /win32Embed\.setWindowVisible\(hwnd, payload\.visible !== false, pid\)/);

  const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer.js"), "utf8");
  assert.match(renderer, /embedAttach\(\{[\s\S]*?pid: Number\(option\.dataset\.pid\)/);
  assert.match(renderer, /closeTaskbarWindow\?\.\(hwnd, state\.dockEmbed\?\.pid\)/);
});

test("explicit embedded focus activates the host before focusing the browser child", () => {
  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  const start = main.indexOf('ipcMain.handle("embed-focus"');
  const end = main.indexOf("\nipcMain.handle(", start + 1);
  const handler = main.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(handler.indexOf("win.focus()") < handler.indexOf("raiseOverlayWindow(win)"));
  assert.ok(handler.indexOf("allowForeground()") < handler.indexOf("raiseOverlayWindow(win)"));
  assert.ok(handler.indexOf("raiseOverlayWindow(win)") < handler.indexOf("win32Embed.focusDock"));

  const embed = fs.readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(embed, /GetWindowThreadProcessId\(host, out hostPid\)/);
  assert.match(embed, /AttachThreadInput\(current, thread, true\)/);
  assert.match(embed, /AllowSetForegroundWindow\(-1\)/);
  assert.match(embed, /SetFocus\(child\)/);
});

test("a failed Brave focus attempt restores and retries within the same click", () => {
  const source = fs.readFileSync(require.resolve("../src/panels/brave-panel"), "utf8");
  const start = source.indexOf("focus.onclick = async () => {");
  const end = source.indexOf("release.onclick = async () => {", start);
  const handler = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /let result = await root\.edex\.embedFocus\(\{ hwnd \}\)/);
  assert.match(handler, /root\.edex\.embedBounds\(\{ hwnd, bounds: bounds\(\), zone: "panel", visible: true \}\)/);
  assert.match(handler, /if \(restored\?\.ok\) result = await root\.edex\.embedFocus\(\{ hwnd \}\)/);
  assert.match(handler, /if \(result\?\.closed\)[\s\S]*?launchWhenMeasured\(\)/);
  assert.match(handler, /setStatus\(result\?\.ok \? "ready" : "focusFailed"\)/);
});

test("closing the external Brave window resets the button and the next click starts it", async () => {
  let intersect;
  let onClosed;
  let launchCount = 0;
  let focusAttempts = 0;
  let boundsRestores = 0;
  const surface = {
    isConnected: true,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 })
  };
  const status = { textContent: "", title: "" };
  const focus = { disabled: true, textContent: "" };
  const release = { disabled: true };
  const host = {
    dataset: {},
    querySelector(selector) {
      return ({
        "[data-brave-host]": surface,
        "[data-brave-status]": status,
        "[data-brave-focus]": focus,
        "[data-brave-release]": release,
        "[data-brave-placeholder]": { remove() {} }
      })[selector] || null;
    }
  };
  const context = {
    edexI18n: { t: key => key },
    edexSurfaces: {
      createPreview: () => ({ clear() {}, show() {} }),
      measure: () => ({ width: 400, height: 300 }),
      watch() {}
    },
    edex: {
      braveLaunch: async () => ({ ok: true, hwnd: String(100 + ++launchCount), windowPid: 44 + launchCount }),
      onBrowserWindowClosed: listener => { onClosed = listener; return () => { onClosed = null; }; },
      embedBounds: async () => { boundsRestores++; return { ok: true }; },
      embedSetVisible: async () => ({ ok: true }),
      embedFocus: async () => ({ ok: ++focusAttempts > 1 })
    },
    IntersectionObserver: class {
      constructor(callback) { intersect = callback; }
      observe() { intersect([{ isIntersecting: true }]); }
      disconnect() {}
    }
  };
  require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname, "../src/panels/brave-panel.js"), "utf8"), context);
  context.bravePanel.bind({ querySelector: () => host });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(launchCount, 1);
  assert.equal(focus.textContent, "brave.focus");

  await focus.onclick();
  assert.equal(focusAttempts, 2);
  assert.equal(boundsRestores, 2); // Initial dock plus one focus recovery.
  assert.equal(status.textContent, "brave.ready");

  onClosed({ scope: "panel", hwnd: "101" });
  assert.equal(focus.textContent, "brave.start");
  assert.equal(focus.disabled, false);
  assert.equal(release.disabled, true);
  assert.equal(status.textContent, "brave.notRunning");

  await focus.onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(launchCount, 2);
  assert.equal(focus.textContent, "brave.focus");
  assert.equal(status.textContent, "brave.ready");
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

test("removing the Brave panel closes its owned window while release restores it", () => {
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
  assert.match(embed, /child\.once\("close", notifyClosed\)/);
  assert.match(embed, /Number\(state\?\.windowPid \|\| targetWindow\.pid\) === Number\(child\.pid\)/);
  assert.match(embed, /function ownedWindowAlive\(hwnd, host\)/);
  assert.match(embed, /async function closeAllEmbeds\(\)[\s\S]*?if \(appOwnedWindows\.has\(hwnd\)\) return closeEmbed\(hwnd\)/);
  assert.match(embed, /const released = await releaseEmbed\(hwnd\)/);
  assert.match(embed, /async function releaseEmbedsForHost\(host\)/);
  const releaseStart = embed.indexOf("async function releaseEmbed");
  const closeStart = embed.indexOf("async function closeEmbed", releaseStart);
  assert.match(embed.slice(releaseStart, closeStart), /appOwnedWindows\.delete/);
  assert.match(embed, /Close\(IntPtr hwnd, uint expectedPid\)[\s\S]*?actualPid != expectedPid\) return false;[\s\S]*?PostMessage/);
  assert.match(embed, /DateTime\.UtcNow\.AddSeconds\(2\)/);
  assert.match(main, /win\.on\("close", event => \{[\s\S]*?releaseEmbedsForHost\(hostHwnd\)/);
  assert.match(main, /allowEmbedCleanupClose = false/);
  assert.match(main, /release embeds before renderer reload/);
  assert.match(embed, /mapConcurrent\(\[\.\.\.embedded\.keys\(\)\], 4/);
  const previewStart = embed.indexOf("async function hideEmbedWithPreview");
  const captureStart = embed.indexOf('execFile("powershell.exe"', previewStart);
  assert.ok(captureStart < embed.indexOf("await setWindowVisible(hwnd, false, state.windowPid)", captureStart));
  const printStart = embed.indexOf("const printChildScript");
  assert.ok(embed.indexOf("[PanelImage]::PrintWindow", printStart)
    < embed.indexOf("[void][PanelImage]::ShowWindow($child, 0)", printStart));
  assert.doesNotMatch(embed.slice(previewStart, embed.indexOf("\nfunction stopEmbedDaemon", previewStart)), /state\.brave/);
});
