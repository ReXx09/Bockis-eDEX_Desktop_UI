const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

function updateHandlers(fetchLatestRelease, readAuthenticodeFingerprint = async () => "A".repeat(64)) {
  const handlers = new Map();
  const events = [];
  const context = vm.createContext({
    APP_VERSION: "1.2.10.0",
    app: { isPackaged: true },
    appLog: { info() {}, error() {} },
    process: { platform: "win32", execPath: "C:\\BOCKIS\\Bockis-eDEX Desktop UI.exe" },
    broadcast: (channel, payload) => events.push({ channel, payload }),
    compareVersions: require("../lib/update-checker").compareVersions,
    fetchLatestRelease,
    readAuthenticodeFingerprint,
    updateCheckInFlight: null,
    updateInstallInFlight: null,
    startupUpdateRequested: false,
    lastUpdateResult: null,
    lastUpdatePublisher: "",
    pendingUpdateInstaller: null,
    quitting: false,
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    requireTrustedWindow() {}
  });
  vm.runInContext(main.slice(main.indexOf("async function checkForUpdates"), main.indexOf("async function launchPendingUpdateInstaller")), context);
  vm.runInContext(main.slice(main.indexOf('ipcMain.handle("check-for-updates"'), main.indexOf("// Desktop file decorations")), context);
  return { context, events, invoke: (channel) => handlers.get(channel)({}) };
}

test("an unsigned installed application offers the release as a manual update", async () => {
  const { invoke, context } = updateHandlers(async () => ({ version: "1.2.11.0", installer: {} }), async () => "");
  const result = await invoke("check-for-updates");
  assert.equal(result.ok, true);
  assert.equal(result.updateAvailable, true);
  assert.equal(result.installable, false);
  assert.equal(result.manualReason, "signature");
  assert.equal(context.lastUpdatePublisher, "");
  await assert.rejects(invoke("install-update"), /Kein installierbares Update/);
});

test("a downloaded installer must match the installed publisher before shutdown is scheduled", async () => {
  const { invoke, context, events } = updateHandlers(
    async () => ({ version: "1.2.11.0", installer: {} }),
    async file => file.endsWith("Setup.exe") ? "B".repeat(64) : "A".repeat(64)
  );
  const cleaned = [];
  context.app.getPath = () => "C:\\Profile";
  context.createUpdateDirectory = async () => "C:\\Profile\\update";
  context.downloadInstaller = async () => "C:\\Profile\\update\\Setup.exe";
  context.removeUpdateDirectory = async directory => cleaned.push(directory);
  assert.equal((await invoke("check-for-updates")).installable, true);
  await assert.rejects(invoke("install-update"), /Signatur des Installers/);
  assert.equal(context.pendingUpdateInstaller, null);
  assert.deepEqual(cleaned, ["C:\\Profile\\update"]);
  assert.equal(events.at(-1).payload.phase, "error");
  assert.equal(invoke("get-update-result").installable, false);
});

test("the boot screen and background timer share one startup check", async () => {
  let release;
  let requests = 0;
  const { context, events, invoke } = updateHandlers((_owner, _repo, _timeout, { onPhase }) => {
    requests++;
    return new Promise((resolve) => {
      release = (value) => {
        onPhase("connected");
        onPhase("connected");
        onPhase("verifying");
        resolve(value);
      };
    });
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
  assert.deepEqual(events.filter(({ channel }) => channel === "update-check-progress").map(({ payload }) => payload.phase),
    ["connecting", "connected", "verifying", "complete"]);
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
  assert.equal(failure.failedPhase, "connecting");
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
  assert.match(renderer, /boot-progress-track/);
  assert.match(renderer, /track\.setAttribute\("role", "progressbar"\)/);
  assert.match(renderer, /updateConnectionStep/);
  assert.match(renderer, /updateDownloadStep/);
  assert.match(renderer, /updateInstallStep/);
  assert.match(renderer, /<aside class="boot-brand-pane">\s*<img class="boot-logo"[^>]+>[\s\S]*?<div class="boot-update-buttons" data-boot-update-actions role="group" hidden><\/div>/);
  assert.doesNotMatch(renderer, /systemctl start bockis-edex/);
});

function bootElement(tagName) {
  return {
    tagName,
    children: [],
    attributes: {},
    dataset: {},
    classList: { add() {} },
    style: {
      setProperty(name, value) { this[name] = value; },
      getPropertyValue(name) { return this[name]; }
    },
    append(...children) { this.children.push(...children); },
    appendChild(child) { this.children.push(child); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
    getAttribute(name) { return this.attributes[name]; },
    getAnimations() { return []; },
    focus() { this.focused = true; }
  };
}

function bootProgress(row) {
  const [track, caption] = row.children[1].children;
  return {
    state: row.dataset.state,
    percent: track.getAttribute("aria-valuenow"),
    filled: track.style.getPropertyValue("--boot-filled-columns"),
    caption: caption.textContent,
    detail: row.children[2].textContent
  };
}

function bootUpdateRenderer({ primary, check, install = () => Promise.resolve(), onFill }) {
  const log = bootElement("log");
  const actions = bootElement("div");
  actions.hidden = true;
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
    document: { createElement(tag) {
      const element = bootElement(tag);
      if (!onFill) return element;
      let previousFill;
      element.getAnimations = () => {
        const fill = element.style.getPropertyValue("--boot-filled-columns");
        const started = fill === "20" && previousFill !== fill;
        previousFill = fill;
        return started ? [{
          transitionProperty: "--boot-filled-columns",
          finished: new Promise((resolve) => onFill(element.getAttribute("aria-label"), resolve))
        }] : [];
      };
      return element;
    } },
    updatePromptedVersions: new Set(),
    setTimeout, clearTimeout
  });
  vm.runInContext(renderer.slice(renderer.indexOf("function bootBytes("), renderer.indexOf("async function boot()")), context);
  const run = context.runBootUpdate(log, {
    actions,
    skipPromise: new Promise((resolve) => { skip = resolve; }),
    bootText: (_key, fallback, values = {}) => fallback.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match),
    setInstalling: (active) => { startingInstaller = active; }
  });
  return {
    run, log, actions, listeners, skip,
    requestCount: () => requests,
    isInstalling: () => startingInstaller
  };
}

test("the check shows three real phases, followed by download and installation for an available update", async () => {
  let checked;
  let finishDownload;
  const boot = bootUpdateRenderer({
    primary: true,
    check: () => new Promise((resolve) => { checked = resolve; }),
    install: () => new Promise((resolve) => { finishDownload = resolve; })
  });
  const section = boot.log.children.at(-1);
  const [heading, connectionStep, verificationStep, resultStep] = section.children;
  const progressTrack = connectionStep.children[1].children[0];
  assert.equal(boot.log.children[0].textContent, "Component files read");
  assert.equal(heading.textContent, ":: Updatecheck");
  assert.equal(progressTrack.getAttribute("role"), "progressbar");
  assert.equal(bootProgress(connectionStep).caption, "Wartet");
  assert.equal(section.children.length, 4);
  boot.listeners.check({ phase: "connecting" });
  await new Promise(setImmediate);
  assert.match(bootProgress(connectionStep).detail, /GitHub/);
  assert.equal(bootProgress(connectionStep).state, "running");
  assert.equal(bootProgress(connectionStep).percent, undefined);
  boot.listeners.check({ phase: "connected" });
  await new Promise(setImmediate);
  assert.equal(bootProgress(connectionStep).percent, "100");
  assert.equal(bootProgress(verificationStep).state, "pending");
  boot.listeners.check({ phase: "verifying" });
  await new Promise(setImmediate);
  assert.match(bootProgress(verificationStep).detail, /Installer-Daten/);
  assert.equal(bootProgress(verificationStep).state, "running");
  assert.equal(bootProgress(verificationStep).percent, undefined);
  assert.equal(bootProgress(resultStep).state, "pending");
  assert.equal(boot.log.children.length, 2);
  assert.equal(boot.actions.hidden, true);

  checked({ ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" });
  await new Promise(setImmediate);
  assert.equal(bootProgress(verificationStep).percent, "100");
  assert.equal(bootProgress(resultStep).percent, "100");
  assert.equal(bootProgress(resultStep).caption, "Update verfügbar");
  assert.equal(bootProgress(resultStep).detail, "v1.2.11.0");
  const [updateHeading, downloadStep, installStep, status] = boot.log.children.at(-1).children;
  const controls = boot.actions;
  assert.equal(updateHeading.textContent, ":: Update verfügbar");
  assert.equal(boot.log.children.at(-1).children.length, 4);
  assert.equal(controls.hidden, false);
  assert.deepEqual(controls.children.map((button) => button.textContent), ["Installieren", "Überspringen"]);
  assert.equal(bootProgress(downloadStep).caption, "Wartet");
  assert.equal(controls.children[0].focused, true);
  assert.equal(boot.isInstalling(), false);
  controls.children[0].onclick();
  await new Promise(setImmediate);
  assert.equal(boot.isInstalling(), true);
  assert.equal(controls.hidden, true);
  assert.equal(bootProgress(installStep).caption, "Wartet");
  boot.listeners.install({ phase: "download", version: "1.2.11.0", percent: 25, received: 1024, total: 4096 });
  assert.deepEqual(bootProgress(downloadStep), {
    state: "active", percent: "25", filled: "5", caption: "25%", detail: "1.0 KiB / 4.0 KiB"
  });
  boot.listeners.install({ phase: "installing", version: "1.2.11.0" });
  finishDownload();
  assert.equal(await boot.run, true);
  assert.equal(bootProgress(downloadStep).state, "done");
  assert.equal(bootProgress(installStep).state, "handoff");
  assert.equal(bootProgress(installStep).caption, "Installer-Übergabe");
  assert.match(status.textContent, /Installer wird gestartet/);
  assert.deepEqual(Object.keys(boot.listeners), []);
});

test("fast update events wait for each visible fill before starting the next phase", async () => {
  let checked;
  const transitions = [];
  const boot = bootUpdateRenderer({
    primary: true,
    check: () => new Promise((resolve) => { checked = resolve; }),
    onFill: (label, finish) => transitions.push({ label, finish })
  });
  const [, connectionStep, verificationStep, resultStep] = boot.log.children.at(-1).children;
  boot.listeners.check({ phase: "connecting" });
  boot.listeners.check({ phase: "connected" });
  boot.listeners.check({ phase: "verifying" });
  checked({ ok: true, updateAvailable: false, currentVersion: "1.2.10.0" });

  await new Promise(setImmediate);
  assert.equal(bootProgress(connectionStep).caption, "Verbunden");
  assert.equal(bootProgress(verificationStep).state, "pending");
  assert.equal(bootProgress(resultStep).state, "pending");
  assert.deepEqual(transitions.map(({ label }) => label), ["GitHub-Verbindung"]);

  transitions[0].finish();
  await new Promise(setImmediate);
  assert.equal(bootProgress(verificationStep).caption, "Geprüft");
  assert.equal(bootProgress(resultStep).state, "pending");
  assert.deepEqual(transitions.map(({ label }) => label), ["GitHub-Verbindung", "Release & Installer"]);

  transitions[1].finish();
  await new Promise(setImmediate);
  assert.equal(bootProgress(resultStep).caption, "Aktuell");
  assert.equal(transitions[2].label, "Ergebnis");
  transitions[2].finish();
  assert.equal(await boot.run, false);
});

test("skipping a cached check during its first fill leaves no later animation running", async () => {
  const transitions = [];
  const boot = bootUpdateRenderer({
    primary: true,
    check: async () => ({ ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" }),
    onFill: (label, finish) => transitions.push({ label, finish })
  });
  await new Promise(setImmediate);
  assert.deepEqual(transitions.map(({ label }) => label), ["GitHub-Verbindung"]);
  boot.skip();
  assert.equal(await boot.run, false);
  transitions[0].finish();
  await new Promise(setImmediate);
  assert.equal(transitions.length, 1);
  assert.equal(boot.actions.hidden, true);
});

test("a failed download keeps its last reported progress", async () => {
  let failDownload;
  const boot = bootUpdateRenderer({
    primary: true,
    check: async () => ({ ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" }),
    install: () => new Promise((_resolve, reject) => { failDownload = reject; })
  });
  await new Promise(setImmediate);
  const section = boot.log.children.at(-1);
  const [, downloadStep, installStep] = section.children;
  const controls = boot.actions;
  controls.children[0].onclick();
  await new Promise(setImmediate);
  boot.listeners.install({ phase: "download", version: "1.2.11.0", percent: 42 });
  failDownload(new Error("offline"));
  await new Promise(setImmediate);
  assert.equal(bootProgress(downloadStep).state, "error");
  assert.equal(bootProgress(downloadStep).percent, "42");
  assert.equal(bootProgress(installStep).state, "idle");
  assert.equal(bootProgress(installStep).caption, "Nicht gestartet");
  assert.equal(controls.hidden, false);
  controls.children[1].onclick();
  assert.equal(await boot.run, false);
  assert.deepEqual(Object.keys(boot.listeners), []);
});

test("an up-to-date cached result completes the three bars without an installation section", async () => {
  const boot = bootUpdateRenderer({
    primary: true,
    check: async () => ({ ok: true, updateAvailable: false, currentVersion: "1.2.10.0" })
  });
  assert.equal(await boot.run, false);
  assert.equal(boot.log.children.length, 2);
  assert.equal(boot.actions.hidden, true);
  const [, connectionStep, verificationStep, resultStep] = boot.log.children.at(-1).children;
  assert.deepEqual([connectionStep, verificationStep, resultStep].map((step) => bootProgress(step).filled), ["20", "20", "20"]);
  assert.equal(bootProgress(resultStep).caption, "Aktuell");
  assert.equal(bootProgress(resultStep).detail, "v1.2.10.0");
});

for (const [phase, connection, verification] of [
  ["connecting", "error", "idle"],
  ["connected", "done", "idle"],
  ["verifying", "done", "error"]
]) {
  test(`a check failure during ${phase} keeps the corresponding phase outcome`, async () => {
    const boot = bootUpdateRenderer({
      primary: true, check: async () => ({ ok: false, failedPhase: phase, error: "GitHub error" })
    });
    assert.equal(await boot.run, false);
    assert.equal(boot.log.children.length, 2);
    const [, connectionStep, verificationStep, resultStep] = boot.log.children.at(-1).children;
    assert.equal(bootProgress(connectionStep).state, connection);
    assert.equal(bootProgress(verificationStep).state, verification);
    assert.equal(bootProgress(resultStep).state, "error");
    assert.equal(bootProgress(resultStep).caption, "Fehlgeschlagen");
    assert.equal(bootProgress(resultStep).detail, "GitHub error");
  });
}

test("a confirmed release without a valid automatic installer shows the manual option", async () => {
  const boot = bootUpdateRenderer({
    primary: true, check: async () => ({ ok: true, updateAvailable: true, installable: false, latestVersion: "1.2.11.0" })
  });
  assert.equal(await boot.run, false);
  const [heading, downloadStep, installStep, status] = boot.log.children.at(-1).children;
  assert.equal(heading.textContent, ":: Update verfügbar");
  assert.equal(bootProgress(downloadStep).caption, "Nur manuell");
  assert.equal(bootProgress(installStep).caption, "Nur manuell");
  assert.equal(boot.actions.hidden, true);
  assert.match(status.textContent, /GitHub Releases/);
});

test("postponing an available update labels download and handoff as deferred", async () => {
  const boot = bootUpdateRenderer({
    primary: true,
    check: async () => ({ ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" })
  });
  await new Promise(setImmediate);
  const [, downloadStep, installStep] = boot.log.children.at(-1).children;
  boot.actions.children[1].onclick();
  assert.equal(await boot.run, false);
  assert.equal(boot.actions.hidden, true);
  assert.equal(bootProgress(downloadStep).caption, "Zurückgestellt");
  assert.equal(bootProgress(installStep).caption, "Zurückgestellt");
});

test("component rows fill in steps and mark unreadable files without completing them", async () => {
  const helper = renderer.slice(renderer.indexOf("function createBootProgressRow"), renderer.indexOf("async function runBootUpdate"));
  const loop = renderer.slice(renderer.indexOf("  const animateComponents ="), renderer.indexOf("  const readable = packages.filter"));
  const progress = [];
  const document = { createElement(tag) {
    const element = bootElement(tag);
    const setAttribute = element.setAttribute.bind(element);
    element.setAttribute = (name, value) => {
      setAttribute(name, value);
      if (name === "aria-valuenow") progress.push(Number(value));
    };
    return element;
  } };
  const log = bootElement("log");
  const context = vm.createContext({
    document, log, window: {}, fast: false,
    packages: [{ name: "test-core", ok: true, size: 1024, sha: "abc01234" }, { name: "unreadable", ok: false }],
    bootText: (_key, fallback) => fallback,
    bootBytes: () => "1.0 KiB",
    bootSound() {}, tick() {}, wait: async () => {}
  });
  await vm.runInContext(`${helper}\n(async () => { ${loop} })()`, context);
  assert.deepEqual(progress, [...Array.from({ length: 21 }, (_, index) => index * 5), 0, 0]);
  assert.deepEqual(bootProgress(log.children[0]), {
    state: "done", percent: "100", filled: "20", caption: "gelesen", detail: "1.0 KiB · SHA-256 abc01234…"
  });
  assert.equal(bootProgress(log.children[1]).state, "error");
  assert.equal(bootProgress(log.children[1]).percent, "0");
});

test("a secondary display mirrors the primary result without starting another check", async () => {
  const boot = bootUpdateRenderer({ primary: false });
  const section = boot.log.children.at(-1);
  boot.listeners.check({ phase: "verifying" });
  await new Promise(setImmediate);
  assert.match(bootProgress(section.children[2]).detail, /Installer-Daten/);
  boot.listeners.check({
    phase: "complete", result: { ok: true, updateAvailable: true, installable: true, latestVersion: "1.2.11.0" }
  });
  assert.equal(await boot.run, false);
  assert.equal(boot.requestCount(), 0);
  assert.equal(bootProgress(section.children[3]).detail, "v1.2.11.0");
  const [, downloadStep, installStep] = boot.log.children.at(-1).children;
  assert.equal(bootProgress(downloadStep).caption, "Am Hauptmonitor");
  assert.equal(bootProgress(installStep).caption, "Am Hauptmonitor");
  assert.equal(boot.actions.hidden, true);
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
