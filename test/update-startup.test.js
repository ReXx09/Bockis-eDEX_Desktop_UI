const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");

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
  const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

  assert.match(main, /ipcMain\.handle\("get-update-result",/);
  assert.match(main, /return lastUpdateResult;/);
  assert.match(preload, /getUpdateResult: \(\) => ipcRenderer\.invoke\("get-update-result"\)/);
  assert.match(renderer, /window\.edex\.getUpdateResult\?\.\(\)/);
  assert.match(renderer, /if \(result\.updateAvailable\) handleUpdateAvailable\(result\)/);
  assert.match(renderer, /data-boot-update/);
  assert.match(renderer, /window\.edex\?\.checkForStartupUpdates\?\.\(\)/);
  assert.match(preload, /checkForStartupUpdates: \(\) => ipcRenderer\.invoke\("check-for-startup-updates"\)/);
  assert.match(main, /scheduleStartupJob\(checkForStartupUpdates, 5000\)/);
  assert.match(main, /broadcast\("update-check-progress", \{ phase: "connecting", percent: 10/);
  assert.match(main, /phase: "verifying", percent: 75/);
  assert.match(preload, /onUpdateCheckProgress: \(fn\) =>/);
  assert.match(renderer, /data-boot-update-fill/);
  assert.match(renderer, /setUpdateProgress/);
  assert.match(renderer, /data-boot-update-install/);
  assert.match(renderer, /data-boot-update-later/);
  assert.match(renderer, /UPDATE DOWNLOAD/);
  assert.match(renderer, /INSTALLER STARTING \/\/ BOCKIS WILL RESTART/);
  assert.match(renderer, /Keep the live update controls above the final screen/);
  assert.match(renderer, /30 \* 1000/);
  assert.match(renderer, /event\.key !== "Escape"/);
  assert.match(renderer, /if \(fast\) \{\s*bootScreen\.remove\(\);\s*return;/);
  assert.match(renderer, /bootText\("install",/);
});
