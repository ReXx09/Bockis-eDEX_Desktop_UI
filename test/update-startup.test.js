const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

function updateHandlers(fetchLatestRelease) {
  const handlers = new Map();
  const events = [];
  const context = vm.createContext({
    APP_VERSION: "1.2.10.0",
    app: { isPackaged: true },
    appLog: { info() {}, error() {} },
    process: { platform: "win32" },
    broadcast: (channel, payload) => events.push({ channel, payload }),
    compareVersions: require("../lib/update-checker").compareVersions,
    fetchLatestRelease,
    updateCheckInFlight: null,
    updateInstallInFlight: null,
    startupUpdateRequested: false,
    lastUpdateResult: null,
    quitting: false,
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    requireTrustedWindow() {}
  });
  vm.runInContext(main.slice(main.indexOf("async function checkForUpdates"), main.indexOf("async function launchPendingUpdateInstaller")), context);
  vm.runInContext(main.slice(main.indexOf('ipcMain.handle("check-for-updates"'), main.indexOf("// Desktop file decorations")), context);
  return { context, events, invoke: (channel) => handlers.get(channel)({}) };
}

test("the boot screen and background timer share one startup check", async () => {
  let release;
  let requests = 0;
  const { context, events, invoke } = updateHandlers(() => {
    requests++;
    return new Promise((resolve) => { release = resolve; });
  });
  const boot = invoke("check-for-startup-updates");
  const timer = context.checkForStartupUpdates();
  release({ version: "1.2.11.0", installer: {} });

  const result = await boot;
  assert.equal(result.source, "startup");
  assert.equal(result.installable, true);
  assert.equal(await timer, result);
  assert.equal(await context.checkForStartupUpdates(), result);
  assert.equal(requests, 1);
  assert.deepEqual(events.filter(({ channel }) => channel === "update-available").map(({ payload }) => payload), [result]);
});

test("an automatic check joining an in-flight manual request still offers the update", async () => {
  let release;
  const { events, invoke } = updateHandlers(() => new Promise((resolve) => { release = resolve; }));
  const manual = invoke("check-for-updates");
  const startup = invoke("check-for-startup-updates");
  release({ version: "1.2.11.0", installer: {} });
  assert.equal(await manual, await startup);
  assert.equal(events.find(({ channel }) => channel === "update-available").payload.source, "startup");
});

test("a failed refresh replaces the previously installable update result", async () => {
  let offline = false;
  const { events, invoke } = updateHandlers(async () => {
    if (offline) throw new Error("offline");
    return { version: "1.2.11.0", installer: {} };
  });
  assert.equal((await invoke("check-for-startup-updates")).installable, true);
  offline = true;
  const failure = await invoke("check-for-updates");
  assert.equal(failure.ok, false);
  assert.equal(failure.error, "offline");
  assert.equal(invoke("get-update-result"), failure);
  assert.equal(await invoke("check-for-startup-updates"), failure);
  assert.equal(events.filter(({ channel }) => channel === "update-check-result").at(-1).payload, failure);
  await assert.rejects(invoke("install-update"), /Kein installierbares Update/);
});

test("startup update results remain available after the renderer boot sequence", () => {
  const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");

  assert.match(main, /ipcMain\.handle\("get-update-result",/);
  assert.match(main, /return lastUpdateResult;/);
  assert.match(preload, /getUpdateResult: \(\) => ipcRenderer\.invoke\("get-update-result"\)/);
  assert.match(renderer, /window\.edex\.getUpdateResult\?\.\(\)/);
  assert.match(renderer, /if \(result\.updateAvailable\) handleUpdateAvailable\(result\)/);
  assert.match(renderer, /window\.edex\?\.checkForStartupUpdates\?\.\(\)/);
  assert.match(preload, /checkForStartupUpdates: \(\) => ipcRenderer\.invoke\("check-for-startup-updates"\)/);
  assert.match(main, /scheduleStartupJob\(checkForStartupUpdates, 45000\)/);
  assert.match(preload, /ipcRenderer\.removeListener\("update-check-progress", listener\)/);
  assert.match(renderer, /bootText\("componentsRead",[^\n]*\)[\s\S]*await runBootUpdate\(log,/);
  assert.match(renderer, /boot-update-progress-track/);
  assert.match(renderer, /track\.setAttribute\("role", "progressbar"\)/);
  assert.match(renderer, /setStep\(checkStep, 75/);
  assert.match(renderer, /updateCheckStep/);
  assert.match(renderer, /updateDownloadStep/);
  assert.match(renderer, /updateInstallStep/);
  assert.match(renderer, /data-boot-phase-timeline/);
  assert.match(renderer, /setBootPhase\("components"\)/);
  assert.match(renderer, /setBootPhase\("online"\)/);
  assert.doesNotMatch(renderer, /systemctl start bockis-edex/);
});

function bootUpdateRenderer({ primary, check, install = () => Promise.resolve() }) {
  const createElement = (tagName) => ({
    tagName,
    children: [],
    attributes: {},
    append(...children) { this.children.push(...children); },
    appendChild(child) { this.children.push(child); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name]; },
    focus() { this.focused = true; }
  });
  const log = createElement("log");
  log.scrollHeight = 1200;
  log.appendChild({ textContent: "Component files read" });
  const listeners = {};
  const listen = (name, callback) => {
    listeners[name] = callback;
    return () => { delete listeners[name]; };
  };
  let skip;
  let startingInstaller = false;
  let requests = 0;
  const context = vm.createContext({
    window: { edex: {
      checkForStartupUpdates: () => { requests++; return check(); },
      getUpdateResult: async () => null,
      installUpdate: install,
      onUpdateCheckProgress: (callback) => listen("check", callback),
      onUpdateInstallProgress: (callback) => listen("install", callback)
    } },
    state: { primary },
    document: { createElement },
    updatePromptedVersions: new Set(),
    setTimeout, clearTimeout
  });
  vm.runInContext(renderer.slice(renderer.indexOf("function bootBytes("), renderer.indexOf("async function boot()")), context);
  const run = context.runBootUpdate(log, {
    skipPromise: new Promise((resolve) => { skip = resolve; }),
    bootText: (_key, fallback, values = {}) => fallback.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match),
    setInstalling: (active) => { startingInstaller = active; }
  });
  return {
    run, log, listeners, skip,
    requestCount: () => requests,
    isInstalling: () => startingInstaller
  };
}

test("the last log section shows the real check phases and download bytes", async () => {
  let checked;
  let finishDownload;
  const boot = bootUpdateRenderer({
    primary: true,
    check: () => new Promise((resolve) => { checked = resolve; }),
    install: () => new Promise((resolve) => { finishDownload = resolve; })
  });
  const section = boot.log.children.at(-1);
  const [heading, checkStep, downloadStep, installStep, status] = section.children;
  const progressTrack = checkStep.children[1];
  assert.equal(boot.log.children[0].textContent, "Component files read");
  assert.equal(heading.textContent, ":: Updatecheck");
  assert.equal(progressTrack.getAttribute("role"), "progressbar");
  boot.listeners.check({ phase: "connecting" });
  assert.match(status.textContent, /GitHub/);
  boot.listeners.check({ phase: "verifying" });
  assert.match(status.textContent, /Release-Daten/);

  checked({ ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" });
  await new Promise(setImmediate);
  const controls = section.children.at(-1);
  assert.equal(controls.children[0].focused, true);
  assert.equal(boot.isInstalling(), false);
  controls.children[0].onclick();
  await new Promise(setImmediate);
  assert.equal(boot.isInstalling(), true);
  assert.equal(controls.hidden, true);
  boot.listeners.install({ phase: "download", version: "1.2.11.0", percent: 25, received: 1024, total: 4096 });
  assert.match(status.textContent, /25 % · 1\.0 KiB \/ 4\.0 KiB/);
  boot.listeners.install({ phase: "installing", version: "1.2.11.0" });
  finishDownload();
  assert.equal(await boot.run, true);
  assert.deepEqual(Object.keys(boot.listeners), []);
});

test("a secondary display mirrors the primary result without starting another check", async () => {
  const boot = bootUpdateRenderer({ primary: false });
  const section = boot.log.children.at(-1);
  boot.listeners.check({ phase: "verifying" });
  assert.match(section.children[4].textContent, /Release-Daten/);
  boot.listeners.check({
    phase: "complete", result: { ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" }
  });
  assert.equal(await boot.run, false);
  assert.equal(boot.requestCount(), 0);
  assert.match(section.children[4].textContent, /1\.2\.11\.0/);
  assert.equal(section.children.length, 5);
  assert.deepEqual(Object.keys(boot.listeners), []);
});

test("skipping boot releases the log even while the update check is pending", async () => {
  const boot = bootUpdateRenderer({ primary: true, check: () => new Promise(() => {}) });
  boot.skip();
  assert.equal(await boot.run, false);
  assert.equal(boot.requestCount(), 1);
  assert.deepEqual(Object.keys(boot.listeners), []);
});

test("a slow boot data source does not discard the metrics that already arrived", async () => {
  let deadline;
  const context = vm.createContext({
    window: { edex: {
      getCpuMetrics: () => ({ cores: 8 }),
      getMemMetrics: async () => ({ total: 1024, used: 0 }),
      getTopProcesses: () => new Promise(() => {}),
      getNetStatus: async () => { throw new Error("offline"); }
    } },
    setTimeout: (callback) => { deadline = callback; },
    clearTimeout() {}
  });
  vm.runInContext(renderer.slice(renderer.indexOf("async function loadBootSnapshot"), renderer.indexOf("async function runBootUpdate")), context);
  const snapshot = context.loadBootSnapshot();
  await new Promise(setImmediate);
  deadline();
  const data = await snapshot;
  assert.equal(data.cpu.cores, 8);
  assert.equal(data.mem.used, 0);
  assert.equal(data.processes, undefined);
  assert.equal(data.network, undefined);
});
