const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter, getEventListeners } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const main = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
const renderer = fs.readFileSync(path.join(__dirname, "..", "src", "renderer.js"), "utf8");
const registry = fs.readFileSync(path.join(__dirname, "..", "src", "panels", "panel-registry.js"), "utf8");

function section(source, first, next) {
  const start = source.indexOf(first);
  const end = source.indexOf(next, start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}

test("Program tiles send the original Windows link to open-path", async () => {
  const opened = [];
  const noop = () => {};
  const context = {
    document: { body: { classList: { remove: noop } } },
    hideFileDragGhost: noop, holdOverlayHits: noop, resolveFolderForTab: () => null,
    itemLabel: (item) => item.path, toast: assert.fail,
    window: { edex: { openPath: async (target) => { opened.push(target); return { ok: true }; } } }
  };
  vm.runInNewContext(section(renderer, "function activateDesktopItem(", "async function openInVsCode("), context);
  context.activateDesktopItem({ path: "C:\\Links\\Discord.lnk", targetPath: "C:\\Discord\\Update.exe" });
  context.activateDesktopItem({ path: "C:\\Links\\Game.url", targetPath: "steam://rungameid/123" });
  assert.deepEqual(opened, ["C:\\Links\\Discord.lnk", "C:\\Links\\Game.url"]);
});

test("Windows opens a shortcut itself and Explorer can still raise a linked folder", async () => {
  const link = "C:\\Links\\Folder.lnk";
  const folder = "C:\\Documents";
  const opened = [];
  const raised = [];
  let handler;
  const noop = () => {};
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow: noop, getSenderWindow: noop, allowForeground: noop, pinAllOverlaysBottom: noop,
    BrowserWindow: { getAllWindows: () => [] },
    console: { log: noop, error: noop }, setTimeout: noop,
    path: path.win32,
    fs: { existsSync: (file) => file === link, statSync: (file) => ({ isDirectory: () => file === folder }) },
    clipboardFiles: { resolveShortcutTarget: () => folder },
    shell: { openPath: async (file) => { opened.push(file); return ""; } },
    invokeItem: async (file) => { opened.push(file); return { ok: true }; },
    raiseExplorerPath: async (file) => { raised.push(file); }
  };
  vm.runInNewContext(section(main, 'ipcMain.handle("open-path"', "\n});") + "\n});", context);
  const result = await handler({}, link);
  assert.equal(result.isDirectory, true);
  assert.deepEqual(opened, [link]);
  assert.deepEqual(raised, [folder]);

  context.shell.openPath = async () => "test fallback";
  await handler({}, link);
  assert.deepEqual(opened, [link, link]);
});

test("A renderer gets two retries and repeated failures take the normal quit path", async () => {
  const timers = new Map();
  const webContents = new EventEmitter();
  const cleanedHosts = [];
  let loads = 0;
  let quits = 0;
  let now = 0;
  webContents.reload = () => { loads += 1; };
  const context = {
    win: { id: 1, webContents, isDestroyed: () => false, getNativeWindowHandle: () => Buffer.from([1]) }, display: { id: 2 }, quitting: false,
    performance: { now: () => now }, appLog: { error() {} },
    getSampledCpuLoad: () => 38, safeGpuMode: true,
    win32Embed: {
      hwndFromBuffer: () => "host-1",
      releaseEmbedsForHost: async host => { cleanedHosts.push(host); }
    },
    stopWindowTerminalSessions() {},
    app: { quit() { quits += 1; context.quitting = true; } },
    setTimeout(callback, delay) {
      assert.equal(delay, 750);
      timers.set(Symbol(), callback);
      return [...timers.keys()].at(-1);
    },
    clearTimeout: (handle) => timers.delete(handle)
  };
  vm.runInNewContext(section(main, "  const rendererFailures = [];", '  win.once("ready-to-show"'), context);
  const crash = () => webContents.emit("render-process-gone", {}, { reason: "crashed", exitCode: 1 });
  const fireRetry = async () => {
    assert.equal(timers.size, 1);
    const [handle, callback] = timers.entries().next().value;
    timers.delete(handle);
    callback();
    await new Promise(setImmediate);
  };
  crash(); await fireRetry();
  now += 60_001;
  crash(); await fireRetry();
  crash(); await fireRetry();
  assert.equal(loads, 3);
  assert.deepEqual(cleanedHosts, ["host-1", "host-1", "host-1"]);
  assert.equal(quits, 0);
  crash(); crash();
  assert.equal(timers.size, 0);
  assert.equal(quits, 1);
});

test("renderer crashes relaunch once with the safe GPU fallback when supported", () => {
  const webContents = new EventEmitter();
  let relaunched = null;
  let quits = 0;
  const errors = [];
  const context = {
    win: { id: 1, webContents, isDestroyed: () => false }, display: { id: 2 }, quitting: false,
    performance: { now: () => 0 }, appLog: { error: (...args) => errors.push(args), warn() {} },
    getSampledCpuLoad: () => 96, safeGpuMode: false,
    SAFE_GPU_ARGUMENT: "--bockis-safe-gpu",
    stopWindowTerminalSessions() {},
    app: {
      relaunch(options) { relaunched = options; },
      quit() { quits += 1; }
    },
    process: { argv: ["app.exe"] },
    setTimeout() { throw new Error("retry should not be scheduled"); },
    clearTimeout() {}
  };
  vm.runInNewContext(section(main, "  const rendererFailures = [];", '  win.once("ready-to-show"'), context);
  webContents.emit("render-process-gone", {}, { reason: "crashed", exitCode: -1 });
  assert.equal(relaunched.args.length, 1);
  assert.equal(relaunched.args[0], "--bockis-safe-gpu");
  assert.equal(quits, 1);
  assert.equal(errors[0][0], "desktop.renderer-gone");
  assert.equal(errors[0][2].reason, "crashed");
  assert.equal(errors[0][2].exitCode, -1);
  assert.equal(errors[0][2].systemCpu, 96);
});

test("startup CPU reporting uses existing samples, rate limits high load and stops after 90 seconds", () => {
  let now = 0;
  let cpu = 99;
  let collectionCount = 0;
  const scheduled = [];
  const logs = [];
  const context = {
    performance: { now: () => now },
    app: { getAppMetrics() {
      collectionCount++;
      return [{ pid: 12, type: "GPU", cpu: { percentCPUUsage: 66 } }];
    } },
    resourceSnapshot: require("../lib/resource-status").snapshot,
    getSampledCpuLoad: () => cpu,
    scheduleStartupJob: (sample, delay) => scheduled.push({ sample, delay }),
    appLog: { warn: (...args) => logs.push(args) },
    safeGpuMode: true
  };
  vm.runInNewContext(section(main, "function startStartupCpuDiagnostics", "function logGpuProcessExit"), context);
  context.startStartupCpuDiagnostics();
  const sampleAt = (time) => {
    now = time;
    const { sample, delay } = scheduled.shift();
    assert.equal(delay, 2000);
    sample();
  };
  sampleAt(2000);
  sampleAt(4000);
  cpu = 24;
  sampleAt(12_000);
  cpu = 95;
  sampleAt(14_000);
  sampleAt(91_000);
  assert.equal(scheduled.length, 0);
  assert.equal(collectionCount, 5);
  assert.deepEqual(logs.map(([event, , details]) => [event, details.systemCpu, details.cpuTotal, details.safeGpuMode]), [
    ["desktop.startup-cpu", 99, 66, true],
    ["desktop.startup-cpu", 95, 66, true]
  ]);
});

test("an unexpected Electron GPU exit is logged separately from window renderers", () => {
  const logs = [];
  const context = {
    quitting: false,
    getSampledCpuLoad: () => 88,
    appLog: { error: (...args) => logs.push(args) },
    safeGpuMode: true
  };
  vm.runInNewContext(section(main, "function logGpuProcessExit", "let exitDesktopRestore"), context);
  context.logGpuProcessExit({}, { type: "Utility", reason: "crashed", exitCode: 23 });
  context.logGpuProcessExit({}, { type: "GPU", reason: "clean-exit", exitCode: 0 });
  context.logGpuProcessExit({}, { type: "GPU", reason: "crashed", exitCode: -1 });
  assert.equal(logs.length, 1);
  assert.equal(logs[0][0], "desktop.gpu-process-gone");
  assert.equal(logs[0][2].reason, "crashed");
  assert.equal(logs[0][2].exitCode, -1);
  assert.equal(logs[0][2].systemCpu, 88);
});

test("Closing the task menu releases its document listeners", () => {
  class Element extends EventTarget {
    children = [];
    dataset = {};
    style = {};
    setAttribute() {}
    remove() {}
    focus() {}
    appendChild(child) { this.children.push(child); }
    offsetWidth = 100;
    offsetHeight = 100;
    getClientRects() { return [{}]; }
    querySelectorAll() { return this.children.filter((child) => child.dataset.action); }
    contains(target) { return this.children.includes(target); }
  }
  const document = new EventTarget();
  document.createElement = () => new Element();
  document.body = new Element();
  const context = { document, AbortController, window: Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 }) };
  vm.runInNewContext(section(registry, "let activeCardMenu = null;", "function openCardMenu("), context);
  vm.runInNewContext(section(renderer, "function showTaskDockContextMenu(", "function taskEmbedNativeBounds("), context);
  const open = () => context.showTaskDockContextMenu({ clientX: 0, clientY: 0 }, {
    pinned: true, item: { name: "Discord", path: "Discord.lnk" }
  });
  for (let index = 0; index < 20; index += 1) {
    open();
    open();
    assert.equal(getEventListeners(document, "keydown").length, 1);
    document.dispatchEvent(new Event("pointerdown"));
    assert.equal(getEventListeners(document, "keydown").length, 0);
    assert.equal(getEventListeners(document, "pointerdown").length, 0);
  }
});
