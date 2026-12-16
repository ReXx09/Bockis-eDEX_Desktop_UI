const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { RECOVERY_ARGUMENT, createDesktopRecovery } = require("../lib/desktop-recovery");
const { resolveDisplayedThemeName } = require("../lib/themes");

function directory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-recovery-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function memoryApp() {
  const entries = new Map();
  return {
    isPackaged: true,
    entries,
    ignoreWrites: false,
    getLoginItemSettings({ path: executable }) {
      const lookup = executable.startsWith('"')
        ? executable.slice(1, -1)
        : executable.split(/\s/)[0];
      const launchItems = [...entries.values()].filter((item) => item.path === lookup);
      return {
        openAtLogin: false,
        launchItems
      };
    },
    setLoginItemSettings(options) {
      if (this.ignoreWrites) return;
      if (options.openAtLogin) {
        let positional = false;
        const args = options.args.filter((arg) => {
          if (arg === "--") { positional = true; return false; }
          return positional || !arg.startsWith("-");
        });
        entries.set(options.name, { ...options, args, scope: "user", enabled: true });
      } else {
        entries.delete(options.name);
      }
    }
  };
}

function recovery(dir, app, overrides = {}) {
  return createDesktopRecovery({
    app,
    userData: dir,
    platform: "win32",
    restoreIcons: async () => {},
    restoreWallpaper: async () => {},
    logger: { error() {} },
    lockWaitMs: 2000,
    ...overrides
  });
}

function missingWallpaperBackupError() {
  const error = new Error("Für den aktiven eDEX-Hintergrund ist keine Windows-Hintergrundsicherung vorhanden.");
  error.code = "MISSING_WALLPAPER_BACKUP";
  return error;
}

function diskApp(file) {
  const read = () => JSON.parse(fs.readFileSync(file, "utf8"));
  const write = (value) => fs.writeFileSync(file, JSON.stringify(value));
  return {
    isPackaged: true,
    getLoginItemSettings({ path: executable }) {
      const lookup = executable.startsWith('"')
        ? executable.slice(1, -1)
        : executable.split(/\s/)[0];
      const launchItems = read().entries.filter((item) => item.path === lookup);
      return {
        openAtLogin: false,
        launchItems
      };
    },
    setLoginItemSettings(options) {
      const state = read();
      state.entries = state.entries.filter((item) => item.name !== options.name);
      if (options.openAtLogin) {
        let positional = false;
        const args = options.args.filter((arg) => {
          if (arg === "--") { positional = true; return false; }
          return positional || !arg.startsWith("-");
        });
        state.entries.push({ ...options, args, scope: "user", enabled: true });
      }
      write(state);
    }
  };
}

function diskDesktop(file) {
  const read = () => JSON.parse(fs.readFileSync(file, "utf8"));
  const write = (value) => fs.writeFileSync(file, JSON.stringify(value));
  return {
    restoreIcons: async () => {
      const state = read();
      if (state.iconBackup !== null) {
        state.icons = state.iconBackup;
        state.iconBackup = null;
        write(state);
      }
    },
    restoreWallpaper: async () => {
      const state = read();
      if (state.wallpaperBackup !== null) {
        state.wallpaper = state.wallpaperBackup;
        state.wallpaperBackup = null;
        write(state);
      }
    },
    change: async () => {
      const state = read();
      state.iconBackup = state.icons;
      state.wallpaperBackup = state.wallpaper;
      state.icons = 1;
      state.wallpaper = "edex-grid";
      write(state);
    }
  };
}

function mainDesktopFixture(dir, coordinator, app, events, options = {}) {
  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf("let quitting = false;");
  const end = source.indexOf("let tray = null;", start);
  const wallpaperStart = source.indexOf("function scheduleWallpaper()");
  const wallpaperEnd = source.indexOf("\nfunction windowsAccentHex()", wallpaperStart);
  assert.ok(start >= 0 && end > start && wallpaperStart >= 0 && wallpaperEnd > wallpaperStart);
  let timer = null;
  app.getPath = () => dir;
  const context = {
    app,
    appLog: { error: (_event, message) => events.push(message) },
    dialog: { showErrorBox: (_title, message) => events.push(message) },
    console: { error() {} },
    path,
    process: { platform: "win32" },
    settings: options.settings || { theme: "tron", wallpaper: "grid" },
    fs: { existsSync: () => false },
    setTimeout: (callback) => { timer = callback; return 1; },
    clearTimeout: () => { timer = null; },
    hideDesktopIcons: async () => { events.push("icons hidden"); },
    createWindhawkColorSync: () => ({
      sync: async () => { events.push("styles synchronized"); return { enabled: false }; }
    }),
    resolveThemeName: (name) => name,
    // The main process imports this helper at module scope. The VM fixture must
    // expose it too, otherwise a test-only ReferenceError breaks recovery.
    resolveDisplayedThemeName,
    applyAppWallpaper: async () => { events.push("wallpaper applied"); },
    loadTheme: (name) => { options.onLoadTheme?.(name); return { colors: {} }; }
  };
  vm.runInNewContext(`${source.slice(start, end)}\n${source.slice(wallpaperStart, wallpaperEnd)}
    this.actions = {
      setRecovery(value) { desktopRecovery = value; },
      activateDesktopOverlay, restoreDesktopStateOnExit, scheduleWallpaper
    };`, context);
  context.actions.setRecovery(coordinator);
  return {
    ...context.actions,
    runTimer() { const callback = timer; timer = null; callback?.(); },
    hasTimer() { return timer !== null; }
  };
}

test("A crash leaves a login recovery that restores the desktop without starting the UI", {
  skip: process.platform !== "win32"
}, async (t) => {
  const dir = directory(t);
  const file = path.join(dir, "simulated-windows.json");
  fs.writeFileSync(file, JSON.stringify({
    icons: 0,
    wallpaper: "original",
    iconBackup: null,
    wallpaperBackup: null,
    entries: [{ name: "Other startup", path: "other.exe", args: [], scope: "user", enabled: true }]
  }));
  const script = `
    const fs = require("node:fs");
    const { createDesktopRecovery } = require(${JSON.stringify(path.join(__dirname, "..", "lib", "desktop-recovery.js"))});
    const diskApp = ${diskApp.toString()};
    const diskDesktop = ${diskDesktop.toString()};
    const file = ${JSON.stringify(file)};
    const desktop = diskDesktop(file);
    const coordinator = createDesktopRecovery({
      app: diskApp(file), userData: ${JSON.stringify(dir)}, platform: "win32",
      restoreIcons: desktop.restoreIcons, restoreWallpaper: desktop.restoreWallpaper
    });
    (async () => {
      await coordinator.start();
      coordinator.activate();
      await coordinator.update("simulated desktop", desktop.change);
      process.exit(0);
    })().catch((error) => { console.error(error); process.exit(1); });
  `;
  const child = childProcess.spawn(process.execPath, ["-e", script], { windowsHide: true });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(stderr || `child exited ${code}`)));
  });

  const crashed = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(crashed.wallpaper, "edex-grid");
  assert.equal(crashed.icons, 1);
  assert.equal(crashed.entries.some((item) => item.args.includes(RECOVERY_ARGUMENT)), true);

  const desktop = diskDesktop(file);
  const helper = recovery(dir, diskApp(file), {
    restoreIcons: desktop.restoreIcons,
    restoreWallpaper: desktop.restoreWallpaper
  });
  assert.equal(await helper.start({ recoveryOnly: true }), true);
  const restored = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(restored.wallpaper, "original");
  assert.equal(restored.icons, 0);
  assert.equal(restored.wallpaperBackup, null);
  assert.equal(restored.iconBackup, null);
  assert.deepEqual(restored.entries.map((item) => item.name), ["Other startup"]);
});

test("A recovery login does not alter the desktop while the normal app owns it", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const normal = recovery(dir, app);
  await normal.start();
  normal.activate();
  let restored = false;
  const helper = recovery(dir, app, { restoreIcons: async () => { restored = true; } });

  assert.equal(await helper.start({ recoveryOnly: true }), false);
  assert.equal(restored, false);
  assert.equal([...app.entries.values()].some((item) => item.args.includes(RECOVERY_ARGUMENT)), true);
  await normal.finish();
  assert.equal(app.entries.size, 0);
});

test("A missing wallpaper backup is tolerated during startup and reported on exit", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const normal = recovery(dir, app, {
    allowMissingWallpaperBackup: true,
    restoreWallpaper: async () => { throw missingWallpaperBackupError(); }
  });

  assert.equal(await normal.start(), true);
  await normal.activate();
  await assert.rejects(normal.finish(), /Hintergrundsicherung/);
});

test("A recovery-only start still reports a missing wallpaper backup", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const recoveryOnly = recovery(dir, app, {
    allowMissingWallpaperBackup: true,
    restoreWallpaper: async () => { throw missingWallpaperBackupError(); }
  });

  await assert.rejects(
    recoveryOnly.start({ recoveryOnly: true }),
    (error) => error.message.includes("keine Windows-Hintergrundsicherung")
  );
});

test("The existing application autostart is unchanged by the recovery entry", async (t) => {
  const app = memoryApp();
  const defaultEntry = {
    name: "Existing application autostart", path: process.execPath, args: [], scope: "user", enabled: true
  };
  app.entries.set(defaultEntry.name, defaultEntry);
  const normal = recovery(directory(t), app);
  await normal.start();
  normal.activate();
  assert.equal(app.entries.size, 2);

  await normal.finish();

  assert.deepEqual([...app.entries.values()], [defaultEntry]);
});

test("The main process arms recovery before changing the desktop and restores it on exit", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const events = [];
  const normal = recovery(dir, app, {
    restoreIcons: async () => { events.push("icons restored"); },
    restoreWallpaper: async () => { events.push("wallpaper restored"); }
  });
  await normal.start();
  // Never leak the recovery lock when an assertion fails: an open recovery
  // server can otherwise make the test runner appear to hang indefinitely.
  t.after(async () => { await normal.finish(); });
  events.length = 0;
  const main = mainDesktopFixture(dir, normal, app, events);
  main.scheduleWallpaper();
  assert.equal(main.hasTimer(), false);

  main.activateDesktopOverlay();
  assert.equal(app.entries.size, 1);
  main.runTimer();
  await new Promise(setImmediate);
  assert.deepEqual(events, ["icons hidden", "styles synchronized", "wallpaper applied"]);
  await main.restoreDesktopStateOnExit();
  assert.deepEqual(events, ["icons hidden", "styles synchronized", "wallpaper applied", "icons restored", "wallpaper restored"]);
  assert.equal(app.entries.size, 0);
});

test("The quit sequence restores the Windows desktop before native embed cleanup", () => {
  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  const start = main.indexOf("const shutdownGate = createShutdownGate(async () => {");
  const end = main.indexOf('app.on("before-quit", event => {', start);
  assert.ok(start >= 0 && end > start);
  const shutdown = main.slice(start, end);
  assert.ok(shutdown.indexOf("await restoreDesktopStateOnExit()")
    < shutdown.indexOf("win32Embed.closeAllEmbeds()"));
  assert.match(shutdown, /desktop\.recovery.*gestartet/);
});

test("Desktop wallpaper and Windhawk styling follow the committed theme, not a stored preset", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const events = [];
  const loadedThemes = [];
  const normal = recovery(dir, app);
  await normal.start();
  t.after(async () => { await normal.finish(); });
  const main = mainDesktopFixture(dir, normal, app, events, {
    settings: {
      theme: "tron",
      startupPreset: "Gaming",
      presets: [{ name: "Gaming", settings: { theme: "blade" } }],
      wallpaper: "grid"
    },
    onLoadTheme: (name) => loadedThemes.push(name)
  });

  main.activateDesktopOverlay();
  assert.equal(main.hasTimer(), true);
  main.runTimer();
  // Allow queued desktop updates to enter the running state before shutdown.
  await new Promise(setImmediate);
  assert.deepEqual(loadedThemes, ["tron", "tron"]);
  await main.restoreDesktopStateOnExit();
  assert.equal(app.entries.size, 0);
});

test("The main process does not change Windows if recovery cannot be armed", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const events = [];
  const normal = recovery(dir, app);
  await normal.start();
  app.ignoreWrites = true;
  const main = mainDesktopFixture(dir, normal, app, events);

  main.activateDesktopOverlay();
  await new Promise(setImmediate);

  assert.equal(main.hasTimer(), false);
  assert.equal(events.includes("icons hidden"), false);
  assert.equal(events.includes("wallpaper applied"), false);
  assert.equal(events.some((event) => event.includes("nicht verändert")), true);
  await main.restoreDesktopStateOnExit();
});

test("A normal start waits until a simultaneous login recovery finishes", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  let enter;
  let release;
  const entered = new Promise((resolve) => { enter = resolve; });
  const blocked = new Promise((resolve) => { release = resolve; });
  const helper = recovery(dir, app, {
    restoreIcons: async () => { enter(); await blocked; }
  });
  const helperStart = helper.start({ recoveryOnly: true });
  await entered;
  let normalStarted = false;
  const normal = recovery(dir, app);
  const normalStart = normal.start().then(() => { normalStarted = true; });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(normalStarted, false);

  release();
  await helperStart;
  await normalStart;
  assert.equal(normalStarted, true);
  await normal.finish();
});

test("Exit waits for an in-flight desktop update before restoring and unregistering", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const events = [];
  const normal = recovery(dir, app, {
    restoreIcons: async () => { events.push("icons restored"); },
    restoreWallpaper: async () => { events.push("wallpaper restored"); }
  });
  await normal.start();
  events.length = 0;
  normal.activate();
  let enter;
  let release;
  const entered = new Promise((resolve) => { enter = resolve; });
  const blocked = new Promise((resolve) => { release = resolve; });
  const update = normal.update("wallpaper", async () => {
    events.push("update started");
    enter();
    await blocked;
    events.push("update finished");
  });
  await entered;
  const queued = normal.update("late update", async () => { events.push("late update"); });
  const finish = normal.finish();
  await new Promise(setImmediate);
  assert.deepEqual(events, ["update started"]);
  assert.equal(app.entries.size, 1);

  release();
  await Promise.all([update, queued, finish]);
  assert.deepEqual(events, ["update started", "update finished", "icons restored", "wallpaper restored"]);
  assert.equal(app.entries.size, 0);
});

test("A failed restore keeps the recovery entry and still attempts the other backup", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  let fail = false;
  let wallpapers = 0;
  const normal = recovery(dir, app, {
    restoreIcons: async () => { if (fail) throw new Error("icons unavailable"); },
    restoreWallpaper: async () => { wallpapers += 1; }
  });
  await normal.start();
  normal.activate();
  fail = true;

  await assert.rejects(normal.finish(), /icons unavailable/);
  assert.equal(wallpapers, 2);
  assert.equal(app.entries.size, 1);
  const helper = recovery(dir, app);
  assert.equal(await helper.start({ recoveryOnly: true }), true);
  assert.equal(app.entries.size, 0);
});

test("A Windhawk restore failure still restores the desktop and keeps the login recovery", async (t) => {
  const dir = directory(t);
  const app = memoryApp();
  const events = [];
  let failStyles = false;
  const normal = recovery(dir, app, {
    restoreIcons: async () => { events.push("icons"); },
    restoreWallpaper: async () => { events.push("wallpaper"); },
    restoreStyles: async () => {
      events.push("styles");
      if (failStyles) throw new Error("styles changed externally");
    }
  });
  await normal.start();
  normal.activate();
  events.length = 0;
  failStyles = true;

  await assert.rejects(normal.finish(), /Windhawk-Farben: styles changed externally/);
  assert.deepEqual(events.sort(), ["icons", "styles", "wallpaper"]);
  assert.equal(app.entries.size, 1);
  failStyles = false;
  const helper = recovery(dir, app, { restoreStyles: async () => { events.push("styles retry"); } });
  await helper.start({ recoveryOnly: true });
  assert.ok(events.includes("styles retry"));
  assert.equal(app.entries.size, 0);
});

test("Desktop changes are refused when the recovery login cannot be registered", async (t) => {
  const app = memoryApp();
  const normal = recovery(directory(t), app);
  await normal.start();
  app.ignoreWrites = true;

  assert.throws(() => normal.activate(), /Anmeldeeintrag.*nicht aktiviert/);
  assert.throws(() => normal.update("desktop", () => {}), /nicht für Änderungen freigegeben/);
  await normal.finish();
});

test("A development startup entry preserves paths with spaces and the recovery argument", async (t) => {
  const app = memoryApp();
  app.isPackaged = false;
  app.getAppPath = () => "C:\\Development Folder\\eDEX";
  const normal = recovery(directory(t), app, { executable: "C:\\Program Files\\Electron\\electron.exe" });
  await normal.start();

  normal.activate();

  const [entry] = app.entries.values();
  assert.deepEqual(entry.args, [app.getAppPath(), RECOVERY_ARGUMENT]);
  await normal.finish();
  assert.equal(app.entries.size, 0);
});

test("The recovery argument takes the headless startup path and reports failures", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  const start = source.indexOf("const desktopRecoveryOnly = ");
  const end = source.indexOf('\nipcMain.handle("get-bootstrap",', start);
  assert.ok(start >= 0 && end > start);
  for (const fail of [false, true]) {
    let exit;
    const exited = new Promise((resolve) => { exit = resolve; });
    const events = [];
    const context = {
      RECOVERY_ARGUMENT,
      process: { argv: ["electron", RECOVERY_ARGUMENT] },
      app: {
        requestSingleInstanceLock: () => { throw new Error("recovery must not claim the UI lock"); },
        whenReady: () => Promise.resolve(),
        getPath: () => "simulated",
        exit
      },
      appLog: { init() {}, close() {} },
      makeDesktopRecovery: () => ({
        async start(options) {
          events.push(options.recoveryOnly);
          if (fail) throw new Error("simulated failure");
        }
      }),
      reportDesktopRecoveryError: (_message, error) => events.push(error.message)
    };
    vm.runInNewContext(source.slice(start, end), context);
    assert.equal(await exited, fail ? 1 : 0);
    assert.deepEqual(events, fail ? [true, "simulated failure"] : [true]);
  }
});
