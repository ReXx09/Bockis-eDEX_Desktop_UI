const { app, BrowserWindow, protocol, ipcMain, dialog, shell, screen, Tray, Menu, nativeImage, clipboard, systemPreferences, nativeTheme, powerMonitor, powerSaveBlocker } = require("electron");
const navidrome = require("./lib/navidrome");
protocol.registerSchemesAsPrivileged([{
  scheme:navidrome.SCHEME, privileges:{standard:true, secure:true, stream:true}
}]);
const SAFE_GPU_ARGUMENT = "--bockis-safe-gpu";
const safeGpuMode = process.argv.includes(SAFE_GPU_ARGUMENT);
if (safeGpuMode) app.disableHardwareAcceleration();
const APP_VERSION = String(require("./package.json").displayVersion || app.getVersion());
const LATEST_RELEASE_URL = "https://github.com/ReXx09/Bockis-eDEX_Desktop_UI/releases/latest";
const { execFile, spawn } = require("child_process");
const path = require("path");
const os = require("os");
const fs = require("fs");
const mediaBlocklist = require("./lib/media-blocklist").create({ userDataPath: app.getPath("userData") });
const crypto = require("crypto");
const { escapePsLiteral } = require("./lib/powershell-literal");
let nodePty = null;
try {
  nodePty = require("node-pty");
} catch (error) {
  console.warn("node-pty konnte nicht geladen werden:", error.message);
}

// A packaged GUI app can outlive the console that launched it.
for (const stream of [process.stdout, process.stderr]) {
  stream?.on("error", () => {});
}

const { scanRoot, listFolder, importFiles, buildPlan, executePlan, undoLast, pendingRecovery } = require("./lib/organizer");
const { dirIcon } = require("./lib/icons");
const monitorLayout = require("./src/renderer/monitor-layout-settings");
const { loadSettings, saveSettings, backupPresetState, panelTypeExists } = require("./lib/settings-store");
const browserRegistry = require("./lib/browser-registry");
const displayMapping = require("./lib/display-mapping");
const presetModel = require("./src/renderer/preset-model");
const releaseOnboarding = require("./lib/release-onboarding");
const desktopCustomStore = require("./lib/desktop-customization-store");
const {
  FEATURES,
  windowsThemeCapabilities,
  normalizeFeatures,
  normalizeWindowsOptions,
  windowsAccentDword,
  windowsAccentPalette
} = require("./lib/windows-theme-manager");
const { createWindowsThemeRegistryStore, entryId, writeJsonAtomically } = require("./lib/windows-theme-registry");
const { parseWindowsThemeFile } = require("./lib/windows-theme-importer");
const { createWindowsThemeNotifier } = require("./lib/windows-theme-notify");
const notifyWindowsThemeChange = createWindowsThemeNotifier();
const { WINDHAWK_BETA_VERSION, assessWindhawk, windhawkLink } = require("./lib/windows-style-integration");
const { betaVersion, inspectWindhawkCli, createWindhawkBetaCli, createWindhawkColorSync } = require("./lib/windhawk-color-sync");
const { provisionSelected } = require("./lib/windhawk-mod-manager");
const { RUNTIME, prepareVerifiedRuntime } = require("./lib/windhawk-runtime-on-demand");
const { WALLPAPERS, listThemes, loadTheme, resolveThemeName, resolveDisplayedThemeName, themesDir, configureThemeStore } = require("./lib/themes");
const { createStore: createThemeStudioStore } = require("./lib/theme-studio-store");
const { createPanelTransferJournal, recoveryDecision } = require("./lib/panel-transfer-journal");
const {
  applyAppWallpaper,
  restoreWallpaper,
  hideDesktopIcons,
  restoreDesktopIcons
} = require("./lib/system-desktop");
const { RECOVERY_ARGUMENT, createDesktopRecovery } = require("./lib/desktop-recovery");
const appLog = require("./lib/app-log");
const {
  pinWindowBottom: pinOverlay,
  stopZOrderDaemon,
  ensureDaemon,
  prepareWindowForFileDrag,
  prepareWindowForFileDragSync,
  restoreWindowAfterFileDrag,
  cancelPreparedFileDrag,
  isFileDragActive,
  allowForeground,
  raiseOverlayWindow,
  raiseExplorerPath
} = require("./lib/win32-zorder");
const { listDesktopShortcuts } = require("./lib/desktop-shortcuts");
const { listDrives } = require("./lib/drives");
const fileSearch = require("./lib/file-search");
const quickLaunch = require("./lib/quick-launch");
const { commitLoginSettings } = require("./lib/login-settings-transaction");
const { loadNotes, addNote, updateNote, removeNote } = require("./lib/calendar-store");
const { useWindowsPerformance, getNetStatus, getLiveConnections, getTrafficSample, getCpuMetrics, getSampledCpuLoad, getMemMetrics, getSysMetrics, loadGlobeGrid, getHardwareInfo, getTopProcesses, getWeather } = require("./lib/net-info");
const { snapshot: resourceSnapshot } = require("./lib/resource-status");
const { createHardwareMonitor } = require("./lib/hardware-monitor");
const hardwareMonitor = createHardwareMonitor({
  platform: process.platform,
  isPackaged: app.isPackaged,
  appPath: app.getAppPath(),
  resourcesPath: process.resourcesPath
});
useWindowsPerformance(hardwareMonitor.getPerformance);
const media = require("./lib/media-panel");
const audioHelperPath = () => hardwareMonitor.status().helperPath;
const createAudioWorker = require("./lib/audio-worker").createAudioWorker;
const audioWorker = createAudioWorker(audioHelperPath);
const mixerWorker = createAudioWorker(audioHelperPath);
const mixerCommand = command => mixerWorker.request(media.mixerArgs(command));
const readAudio = args => (args?.[0] === "--levels" || args?.[0] === "--release-levels"
  ? audioWorker : mixerWorker).request(args);
media.registerMedia({ ipcMain, requireTrustedWindow, shell, helperPath:audioHelperPath,
  executeMixer:(_file, command) => mixerCommand(command), readSpectrum:audioWorker.spectrum, readAudio });
const nowPlaying = require("./lib/now-playing").registerNowPlaying({ ipcMain, requireTrustedWindow });
const awake = require("./lib/awake-manager").registerAwake({ ipcMain, requireTrustedWindow, powerSaveBlocker });
const webPaneManager = require("./lib/web-pane-manager").register({ ipcMain, requireTrustedWindow, shell, mediaBlocklist });
const { createConnect } = require("./lib/touch-portal-connect");
const { loadConnectPreferences, saveConnectPreferences } = require("./lib/connect-preferences");
let connectPrefs = null;
let connectTrayItem = null;
function getConnectPrefs() {
  return connectPrefs || (connectPrefs = loadConnectPreferences(app.getPath("userData")));
}
let pluginAccess;
function getPluginAccess() {
  return pluginAccess ||= require("./lib/plugin-api").createPluginApi({
    directory: app.getPath("userData"),
    version: APP_VERSION,
    panels: () => require("./lib/touch-portal-connect").activePanelsForSettings(settings),
    themes: () => ({ active: resolveDisplayedThemeName(settings), available: listThemes() }),
    activate: name => activateDesktopTheme(name),
    audio: mixerCommand
  });
}
const connectManager = require("./lib/connect-manager").createManager({
  load: getConnectPrefs,
  save: prefs => { saveConnectPreferences(app.getPath("userData"), prefs); connectPrefs = prefs; },
  create: token => createConnect({ plugins: getPluginAccess, rasterizer: require("./lib/overview-export").createRasterizer(BrowserWindow), token, getSnapshot: () => hardwareMonitor.getSnapshot(), getSettings: () => settings, getTheme: () => loadTheme(resolveDisplayedThemeName(settings)) }),
  onChange: running => { if (connectTrayItem) connectTrayItem.checked = running; }
});
async function toggleTouchPortal(item) {
  if (quitting) return;
  const result = await connectManager.setEnabled(!connectManager.running);
  item.checked = result.running;
  if (result.error) dialog.showErrorBox("BOCKIS eDEX Connect", result.error);
}
function showConnectSettings() {
  const primary = windows.get(screen.getPrimaryDisplay().id);
  const target = primary && !primary.isDestroyed() ? primary : [...windows.values()].find(win => !win.isDestroyed());
  if (!target || target.isDestroyed()) { dialog.showErrorBox("BOCKIS Connect", "Monitorfenster nicht verfügbar"); return; }
  target.show();
  target.webContents.send("open-monitor-settings", "connect");
  target.focus();
}
function showConnectStatus() {
  const status = connectManager.status().stats;
  const detail = status ? `API: 127.0.0.1:8765\n${systemText("Erfolgreiche Hardwareabfragen", "Successful hardware requests", "成功的硬體請求")}: ${status.successes}\n${systemText("Letzte erfolgreiche Abfrage", "Last successful request", "最後成功請求")}: ${status.lastSuccess || "–"}\nHTTP 401: ${status.unauthorized}\nHTTP 503: ${status.failures}\n${systemText("Sensorstatus", "Sensor status", "感測器狀態")}: ${status.sensorState || "–"}` : systemText("Connect ist deaktiviert.", "Connect is disabled.", "Connect 已停用。");
  dialog.showMessageBox({ type: "info", message: "BOCKIS Connect Manager", detail }).catch(() => {});
}
// On-demand only: no extra background timer for the resource diagnostic.
function showResourceStatus() {
  const rows = app.getAppMetrics();
  const fmt = value => Number.isFinite(value) ? value.toFixed(1) : "–";
  const detail = rows.map(row => `${row.type} · PID ${row.pid}: CPU ${fmt(row.cpu?.percentCPUUsage)} % · RAM ${fmt(Number.isFinite(row.memory?.workingSetSize) ? row.memory.workingSetSize / 1024 : NaN)} MiB`).join("\n");
  const hw = hardwareMonitor.status();
  const extra = systemText("Nur Electron-Prozesse; native Hilfsprozesse und Touch Portal sind nicht in dieser RAM-/CPU-Liste enthalten. Momentaufnahme.", "Electron processes only; native helpers and Touch Portal are not included in this RAM/CPU list. Point-in-time sample.", "僅包含 Electron 處理程序；原生輔助程式及 Touch Portal 不包含在此 CPU/RAM 清單。即時快照。 ");
  dialog.showMessageBox({type:"info",message:"BOCKIS Resource Diagnostics",detail:`${extra}\n\n${detail}\n\nHardware helper PID: ${hw.pid || "–"}\n${hw.helperPath}\nSensor requests: ${hw.requests} · Cache hits: ${hw.cacheHits} · Coalesced: ${hw.coalesced}\nElevated: ${hw.lastSample?.elevated === true ? "yes" : hw.lastSample?.elevated === false ? "no" : "–"} · PawnIO: ${hw.lastSample?.pawnIoService || "–"}`}).catch(()=>{});
}
const fileOps = require("./lib/file-ops");
const { PathPolicy } = require("./lib/path-policy");
const { compareVersions, fetchLatestRelease } = require("./lib/update-checker");
const { downloadInstaller, createUpdateDirectory, removeUpdateDirectory } = require("./lib/update-installer");
const { launchElevatedUpdateInstaller } = require("./lib/update-installer-launcher");
const { readAuthenticodeFingerprint } = require("./lib/windows-authenticode");
const { findVsCodeExecutable } = require("./lib/vscode-launcher");
const { remotePathExpression } = require("./lib/ssh-path");
const clipboardFiles = require("./lib/clipboard-files");
const win32Embed = require("./lib/win32-embed");
const taskbarDock = require("./lib/taskbar-dock");
const { listAutostartItems } = require("./lib/autostart");
const {
  startOleFileDrag,
  warmOleDragDaemon,
  stopOleDragDaemon
} = require("./lib/win32-file-drag");

function journalPath() {
  return path.join(app.getPath("userData"), "organizer-journal.json");
}

function makeDragIcon() {
  // Opaque RGBA bitmap — reliable for Electron startDrag on Windows.
  const size = 32;
  const buf = Buffer.alloc(size * size * 4, 0);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const edge = x <= 1 || y <= 1 || x >= size - 2 || y >= size - 2;
      const body = x >= 7 && x <= 24 && y >= 5 && y <= 26;
      if (!edge && !body) continue;
      buf[i] = 170;
      buf[i + 1] = 210;
      buf[i + 2] = 230;
      buf[i + 3] = 255;
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

const dragIcon = makeDragIcon();
let dragIconPath = "";
/** Pointer-down arming: capture hits so Chromium can fire dragstart. */
let fileDragArmed = false;
/** Inside startDrag/OLE: click-through so Explorer/WeChat under cursor get DragEnter. */
let fileDragInFlight = false;

function applyFileDragMouseMode(win) {
  if (!win || win.isDestroyed()) return;
  if (fileDragInFlight || isFileDragActive()) {
    // Fullscreen overlay must not steal OLE hit-tests from Explorer.
    win.setIgnoreMouseEvents(true, { forward: true });
    return;
  }
  if (fileDragArmed) {
    win.setIgnoreMouseEvents(false);
    return;
  }
  win.setIgnoreMouseEvents(settings?.desktopMouseMode === "overlay", { forward: true });
}

function ensureDragIconPath() {
  if (dragIconPath && fs.existsSync(dragIconPath)) return dragIconPath;
  try {
    dragIconPath = path.join(os.tmpdir(), "edex-file-drag-icon.png");
    fs.writeFileSync(dragIconPath, dragIcon.toPNG());
  } catch {
    dragIconPath = "";
  }
  return dragIconPath;
}

app.commandLine.appendSwitch("enable-transparent-visuals");

/** @type {Map<number, BrowserWindow>} */
const windows = new Map();
let activeThemePreviewOwnerId = null;
let themeStudioStore = null;
const packRegistry = require("./src/renderer/pack-registry");
let packStore = null;
let featureBundleStore = null;
let currentRoot;
let settings;
let syncing = false;
let syncSettleTimer = null;
let fullDisplaySyncPending = false;
let syncTimer = null;
let updateTimer = null;
let updateCheckInFlight = null;
let startupUpdateRequested = false;
let lastUpdateResult = null;
let lastUpdatePublisher = "";
let updateInstallInFlight = null;
let pendingUpdateInstaller = null;
const { createShutdownGate } = require("./lib/shutdown-gate");
let quitting = false;
// Set at startup when a version change still needs the user's configuration choice.
let releaseChoicePending = false;
let startupTask = Promise.resolve();
const startupTimers = new Set();
function scheduleStartupJob(fn, delay) {
  const timer = setTimeout(() => { startupTimers.delete(timer); if (!quitting) fn(); }, delay);
  startupTimers.add(timer);
}
function startStartupCpuDiagnostics() {
  const started = performance.now();
  let lastHighLoad = -Infinity;
  app.getAppMetrics();
  const sample = () => {
    const now = performance.now();
    const elapsedMs = Math.round(now - started);
    if (elapsedMs >= 90_000) return;
    const metrics = app.getAppMetrics();
    const systemCpu = getSampledCpuLoad();
    if (systemCpu >= 85 && now - lastHighLoad >= 10_000) {
      lastHighLoad = now;
      const { processes, cpuTotal } = resourceSnapshot(metrics);
      appLog.warn("desktop.startup-cpu", "Hohe CPU-Auslastung während des Starts", {
        systemCpu, cpuTotal, processes, elapsedMs, safeGpuMode
      });
    }
    scheduleStartupJob(sample, 2000);
  };
  scheduleStartupJob(sample, 2000);
}

function logGpuProcessExit(_event, details) {
  if (quitting || details.type !== "GPU" || details.reason === "clean-exit") return;
  appLog.error("desktop.gpu-process-gone", "Electron-GPU-Prozess ausgefallen", {
    reason: details.reason,
    exitCode: details.exitCode,
    systemErrorCode: details.systemErrorCode,
    systemCpu: getSampledCpuLoad(),
    safeGpuMode
  });
}
let exitDesktopRestore = null;
let desktopOverlayReady = false;
let desktopActivationAttempted = false;
let desktopRestoring = false;
let desktopRecovery = null;
let windhawkStyleSync = null;
let lastWindhawkSyncError = "";
let windhawkProvisionBusy = false;
let windhawkRuntimeBusy = false;
let windhawkApplyBusy = false;

function getWindhawkStyleSync() {
  if (!windhawkStyleSync) {
    windhawkStyleSync = createWindhawkColorSync({
      stateFile: path.join(app.getPath("userData"), "windhawk-color-backup.json"),
      getAdapter: async () => createWindhawkBetaCli(await findWindhawkInstallation())
    });
  }
  return windhawkStyleSync;
}

async function syncWindhawkStyle(currentSettings = settings) {
  if (process.platform !== "win32" || !desktopOverlayReady || quitting || desktopRestoring) {
    return { enabled: false, contrastFallback: false };
  }
  const activeTheme = loadTheme(resolveDisplayedThemeName(currentSettings));
  const result = await getWindhawkStyleSync().sync(activeTheme);
  lastWindhawkSyncError = "";
  return result;
}

function reportWindhawkSyncError(error) {
  const detail = error?.message || String(error);
  appLog.error("windows-style.sync", "Fehler beim Synchronisieren der Windhawk-Farben", { error: detail });
  if (detail === lastWindhawkSyncError || quitting) return;
  lastWindhawkSyncError = detail;
  dialog.showErrorBox("Windows-Farbsynchronisierung", detail);
}

function activateDesktopOverlay() {
  if (desktopActivationAttempted || quitting || desktopRestoring) return;
  desktopActivationAttempted = true;
  try {
    desktopRecovery.activate();
    desktopOverlayReady = true;
    desktopRecovery.update("desktop icons", () => hideDesktopIcons(app.getPath("userData")));
    desktopRecovery.update("Windhawk-Farben", () => syncWindhawkStyle()).catch(reportWindhawkSyncError);
    scheduleWallpaper();
  } catch (error) {
    reportDesktopRecoveryError("Der Windows-Desktop wurde nicht verändert.", error);
  }
}

function restoreDesktopStateOnExit() {
  desktopRestoring = true;
  clearTimeout(scheduleWallpaper.timer);
  if (!exitDesktopRestore) {
    exitDesktopRestore = desktopRecovery ? desktopRecovery.finish() : Promise.resolve();
  }
  return exitDesktopRestore;
}

function makeDesktopRecovery() {
  return createDesktopRecovery({
    app,
    userData: app.getPath("userData"),
    restoreIcons: restoreDesktopIcons,
    restoreWallpaper,
    restoreStyles: () => getWindhawkStyleSync().restore(),
    allowMissingWallpaperBackup: true
  });
}

function reportDesktopRecoveryError(message, error) {
  const detail = error?.message || String(error);
  appLog.error("desktop.recovery", message, { error: detail });
  console.error("desktop recovery", error);
  dialog.showErrorBox("Windows-Desktop-Wiederherstellung", `${message}\n\n${detail}`);
}
let tray = null;
const terminalSessions = new Map();
const terminalSessionShells = new Map();
const terminalSessionStopping = new WeakSet();
const remoteListingRequests = new Map();

function stopTerminalSession(key, session) {
  if (!session || terminalSessionStopping.has(session)) return;
  terminalSessionStopping.add(session);
  if (terminalSessions.get(key) === session) terminalSessions.delete(key);
  terminalSessionShells.delete(key);
  const pending = remoteListingRequests.get(key);
  if (pending) {
    clearTimeout(pending.timer);
    pending.resolve({ root: pending.root, items: [], error: "SSH-Sitzung wurde beendet" });
    remoteListingRequests.delete(key);
  }
  try {
    session.kill();
  } catch (error) {
    appLog.warn("terminal.stop", "Terminal-Sitzung konnte nicht beendet werden", {
      paneId: key,
      error: error.message
    });
  }
}

function stopWindowTerminalSessions(winId) {
  for (const [key, session] of terminalSessions) {
    if (key.startsWith(`${winId}:`)) stopTerminalSession(key, session);
  }
}

async function stopAllTerminalSessions() {
  const active = [...terminalSessions.entries()];
  active.forEach(([key, session]) => stopTerminalSession(key, session));
  if (active.length) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (terminalSessions.size) {
    appLog.warn("terminal.stop", "Terminal-Sitzungen wurden vor dem Beenden nicht vollständig bestätigt", {
      count: terminalSessions.size
    });
  }
}

const { allowedWallpaper, wallpaperThumbnail } = require("./lib/wallpaper-thumbnail");
const selectedWallpapers = new WeakMap();
const storageReports = new WeakMap();
const storageBusy = new WeakSet();
ipcMain.handle("storage-manager", async (event, action) => {
  const win = requireTrustedWindow(event);
  const sender = event.sender;
  if (storageBusy.has(sender)) throw Error("Storage scan in progress");
  const storage = require("./lib/storage-manager");
  const { protectedWallpapers } = require("./lib/system-desktop");
  const root = app.getPath("userData");
  storageBusy.add(sender);
  try {
    let result;
    if (action === "clean") {
      const report = storageReports.get(sender);
      storageReports.delete(sender);
      if (!report?.candidates.length) throw Error("Scan required");
      const messages = require("./src/locales/" + (["en","de","zh-Hant"].includes(settings.locale) ? settings.locale : "de") + ".json");
      const choice = await dialog.showMessageBox(win, {
        type:"warning", title:messages["packs.storage"],
        message:messages["packs.deleteWarning"],
        detail:report.summary.eligible + " BMP · " + (report.summary.bytes / 1048576).toFixed(1) + " MiB",
        buttons:[messages["packs.cancelCleanup"],messages["packs.clean"]],
        defaultId:0, cancelId:0, noLink:true
      });
      requireTrustedWindow(event);
      if (choice.response === 1) result = await storage.clean(root,protectedWallpapers,report.candidates);
    } else if (action !== "scan") throw Error("Unknown storage operation");
    const report = await storage.analyze(root,protectedWallpapers);
    storageReports.set(sender,report);
    return { ...report.summary, result };
  } finally { storageBusy.delete(sender); }
});

ipcMain.handle("pick-windows-wallpaper", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const desktopPath = path.join(os.homedir(), "Desktop");
  const result = await dialog.showOpenDialog(win, {
    title: "Bild vom Desktop auswählen",
    defaultPath: fs.existsSync(desktopPath) ? desktopPath : os.homedir(),
    properties: ["openFile"],
    filters: [{ name: "Bilder", extensions: ["jpg", "jpeg", "png", "bmp"] }]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  selectedWallpapers.set(event.sender, result.filePaths[0]);
  return result.filePaths[0];
});
ipcMain.handle("settings-wallpaper-thumbnail", async (event, file) => {
  requireTrustedWindow(event);
  if (!allowedWallpaper(file, settings?.windowsWallpaper, selectedWallpapers.get(event.sender))) return null;
  try { return await wallpaperThumbnail(file, nativeImage); } catch { return null; }
});
const approvedPathRoots = new PathPolicy();

function systemText(de, en, zh) {
  const locale = settings?.locale || "de";
  return locale === "zh-Hant" ? zh : locale === "en" ? en : de;
}

function approvePathRoot(root) {
  return approvedPathRoots.add(root);
}

function requireApprovedPath(target) {
  if (!approvedPathRoots.allows(target)) {
    throw new Error("Pfad wurde nicht über einen freigegebenen Ordner ausgewählt");
  }
  return String(target);
}

function approveLayoutRoots(layout) {
  const roots = [
    ...(Array.isArray(layout?.pathCards) ? layout.pathCards.flatMap((card) => [
      card?.path,
      ...(Array.isArray(card?.tabs) ? card.tabs.map((tab) => tab?.path) : [])
    ]) : []),
    ...(Array.isArray(layout?.desktopFolderTabs) ? layout.desktopFolderTabs.map((tab) => tab?.path) : [])
  ];
  for (const root of roots) {
    if (typeof root === "string" && fs.existsSync(root) && fs.statSync(root).isDirectory()) {
      approvePathRoot(root);
    }
  }
}

function makeTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const edge = x <= 1 || y <= 1 || x >= size - 2 || y >= size - 2;
      buf[i] = edge ? 170 : 5;
      buf[i + 1] = edge ? 207 : 8;
      buf[i + 2] = edge ? 209 : 13;
      buf[i + 3] = 255;
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function createTray() {
  if (tray) return;
  tray = new Tray(makeTrayIcon());
  tray.setToolTip("Bockis-eDEX Desktop UI");
  const menu = Menu.buildFromTemplate([
    {
      label: systemText("Container anzeigen", "Show containers", "顯示容器"),
      click: () => {
        for (const win of windows.values()) {
          if (!win.isDestroyed()) showBehindApps(win);
        }
        refitExistingWindows();
      }
    },
    {
      label: systemText("Monitore neu ausrichten", "Realign monitors", "重新對齊顯示器"),
      click: () => syncAllWindows()
    },
    { type: "separator" },
    { id: "touch-portal-connect", label: "Touch Portal Connect", type: "checkbox", checked: connectManager.running, click: toggleTouchPortal },
    { label: systemText("Connect-Token kopieren", "Copy Connect token", "複製 Connect 權杖"), click: () => { try { clipboard.writeText(getConnectPrefs().token); } catch (error) { dialog.showErrorBox("BOCKIS Connect", error.message); } } },
    { label: "Connect Manager / Status", click: showConnectStatus },
    { label: systemText("BOCKIS Ressourcen-Diagnose", "BOCKIS Resource Diagnostics", "BOCKIS 資源診斷"), click: showResourceStatus },
    { label: systemText("Connect Live-Vorschau", "Connect Live Preview", "Connect 即時預覽"), click: showConnectSettings },
    { type: "separator" },
    {
      label: "Beenden",
      click: () => {
        if (windows.size > 0) broadcast("shutdown-request");
        else app.quit();
      }
    }
  ]);
  connectTrayItem = menu.getMenuItemById("touch-portal-connect");
  tray.setContextMenu(menu);
  tray.on("click", () => {
    for (const win of windows.values()) {
      if (!win.isDestroyed()) showBehindApps(win);
    }
    refitExistingWindows();
  });
}

function resolveDesktop() {
  try {
    const dir = app.getPath("desktop");
    if (dir && fs.existsSync(dir)) return dir;
  } catch {
    // fall through
  }
  const fallback = path.join(os.homedir(), "Desktop");
  return fs.existsSync(fallback) ? fallback : (app.getPath("desktop") || fallback);
}

function listDisplays() {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((display, index) => {
    const { x, y, width, height } = display.bounds;
    const scale = display.scaleFactor || 1;
    const physW = Math.round(width * scale);
    const physH = Math.round(height * scale);
    return {
      appVersion: APP_VERSION,
      index,
      id: display.id,
      primary: display.id === primaryId,
      bounds: { x, y, width, height },
      size: { width, height },
      physicalSize: { width: physW, height: physH },
      scaleFactor: scale,
      label: `Monitor ${index + 1} (${physW}×${physH}${display.id === primaryId ? ", Hauptmonitor" : ""})`
    };
  });
}

function displayScale(display) {
  return display?.scaleFactor || 1;
}

function applyPhysicalZoom(win, display) {
  if (!win || win.isDestroyed()) return;
  const sf = displayScale(display || findDisplay(getWindowDisplayId(win)));
  // Undo Windows DPI so a 4K panel is 3840×2160 CSS px, not 2K DIP.
  win.webContents.setZoomFactor(1 / sf);
  win.webContents.setVisualZoomLevelLimits(1, 1);
}

function findDisplay(displayId) {
  const id = Number(displayId);
  return screen.getAllDisplays().find((d) => d.id === id) || screen.getPrimaryDisplay();
}

function getSenderWindow(event) {
  return BrowserWindow.fromWebContents(event.sender);
}

const { trustedDocument, isDocumentUrl } = require("./lib/ipc-trust");
function requireTrustedWindow(event) {
  const win = getSenderWindow(event);
  if (!win || win.isDestroyed() || !trustedDocument(event, path.join(__dirname, "src", "index.html")) || ![...windows.values()].includes(win)) {
    throw new Error("Nicht autorisierter IPC-Absender");
  }
  return win;
}

function getWindowDisplayId(win) {
  for (const [id, w] of windows.entries()) {
    if (w === win) return id;
  }
  return screen.getPrimaryDisplay().id;
}

function fitWindowToDisplay(win, display) {
  if (!win || win.isDestroyed() || !display) return;
  const { x, y, width, height } = display.bounds;
  win.setFullScreen(false);
  win.setBounds({ x, y, width, height });
  applyPhysicalZoom(win, display);
  pinAndKeepBounds(win, display);
  console.log(`[edex] fit display=${display.id} ${x},${y} ${width}x${height}`);
}

async function pinAndKeepBounds(win, display) {
  if (quitting || !win || win.isDestroyed()) return;
  if (isFileDragActive()) return;
  const displayId = display?.id ?? getWindowDisplayId(win);
  const generation = (win.__bockisFitGeneration || 0) + 1;
  win.__bockisFitGeneration = generation;
  await pinWindowBottom(win);
  if (quitting || win.isDestroyed() || win.__bockisFitGeneration !== generation) return;
  // A native Z-order response may arrive after a DPI change or monitor removal.
  const target = screen.getAllDisplays().find(d => d.id === displayId);
  if (!target) return;
  win.setBounds({
    x: target.bounds.x,
    y: target.bounds.y,
    width: target.bounds.width,
    height: target.bounds.height
  });
  applyPhysicalZoom(win, target);
}

function showBehindApps(win) {
  if (quitting || !win || win.isDestroyed()) return;
  try {
    win.showInactive();
  } catch {
    win.show();
  }
  pinAndKeepBounds(win);
}

function pinWindowBottom(win, options) {
  if (!win || win.isDestroyed()) return Promise.resolve();
  const host = win32Embed.hwndFromBuffer(win.getNativeWindowHandle());
  return pinOverlay(win, { ...options, browsers: win32Embed.browserChildren(host) });
}

function softPinWindow(win) {
  if (quitting || !win || win.isDestroyed() || win.__bockisUtilityWindow || isFileDragActive()) return;
  return pinWindowBottom(win, { force: true }).catch(() => {});
}

/** Burst re-pin after taskbar / app switches raise our overlay above Explorer. */
function burstPinBottom(win) {
  if (quitting) return;
  softPinWindow(win);
  for (const timer of win.__bockisPinTimers || []) clearTimeout(timer);
  win.__bockisPinTimers = [50, 120, 280, 600, 1200].map(ms => setTimeout(() => softPinWindow(win), ms));
}

function bindDesktopZOrder(win) {
  win.on("show", () => pinAndKeepBounds(win));
  // Focus fires on every click — only re-pin z-order, never setBounds (that stuttered the UI).
  win.on("focus", () => {
    if (isFileDragActive()) return;
    burstPinBottom(win);
  });
  win.on("blur", () => {
    if (isFileDragActive()) return;
    softPinWindow(win);
  });
}

let zOrderKeepalive = null;
let zOrderKeepaliveBusy = false;
function startZOrderKeepalive() {
  if (quitting || zOrderKeepalive) return;
  zOrderKeepalive = setInterval(async () => {
    if (quitting || zOrderKeepaliveBusy || isFileDragActive()) return;
    zOrderKeepaliveBusy = true;
    try { await Promise.all(BrowserWindow.getAllWindows().map(softPinWindow)); }
    finally { zOrderKeepaliveBusy = false; }
  }, 900);
}

function createWindowForDisplay(display, index) {
  const existing = windows.get(display.id);
  if (existing && !existing.isDestroyed()) {
    fitWindowToDisplay(existing, display);
    return existing;
  }

  const { x, y, width, height } = display.bounds;
  const scale = display.scaleFactor || 1;
  const win = new BrowserWindow({
    title: `Bockis-eDEX Desktop UI - Monitor ${index + 1}`,
    x,
    y,
    width,
    height,
    show: false,
    frame: false,
    thickFrame: false,
    transparent: true,
    // Near-clear (not fully 00): Windows layered windows ignore hits on 0-alpha pixels,
    // which breaks file drag gestures on "transparent" icon boxes.
    backgroundColor: "#01000000",
    hasShadow: false,
    resizable: false,
    movable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    skipTaskbar: display.id !== screen.getPrimaryDisplay().id,
    roundedCorners: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      zoomFactor: 1 / scale,
      additionalArguments: [
        `--edex-display-id=${display.id}`,
        `--edex-display-index=${index}`,
        `--edex-primary=${display.id === screen.getPrimaryDisplay().id ? "1" : "0"}`,
        `--edex-width=${width}`,
        `--edex-height=${height}`,
        `--edex-scale=${scale}`
      ]
    }
  });

  require("./lib/media-panel").configureMediaSession(win.webContents.session);
  windows.set(display.id, win);
  bindDesktopZOrder(win);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  // location.reload() is renderer-initiated and fires will-navigate; preset apply depends on it.
  win.webContents.on("will-navigate", (event, url) => {
    if (!isDocumentUrl(url, path.join(__dirname, "src", "index.html"))) event.preventDefault();
  });

  win.loadFile(path.join(__dirname, "src", "index.html"), {
    query: {
      displayId: String(display.id),
      index: String(index),
      primary: display.id === screen.getPrimaryDisplay().id ? "1" : "0",
      width: String(width),
      height: String(height),
      scale: String(scale)
    }
  });

  win.webContents.on("did-finish-load", () => {
    applyPhysicalZoom(win, findDisplay(display.id));

  });
  win.webContents.on("did-fail-load", (_e, code, desc) => {
    console.error("did-fail-load", display.id, code, desc);
  });
  const rendererFailures = [];
  let rendererReloadTimer = null;
  win.webContents.on("render-process-gone", (_e, details) => {
    stopWindowTerminalSessions(win.id);
    if (quitting || win.isDestroyed()) return;

    const failure = {
      displayId: display.id, reason: details.reason, exitCode: details.exitCode,
      systemCpu: getSampledCpuLoad(), safeGpuMode
    };
    appLog.error("desktop.renderer-gone", "Fenster-Renderer ausgefallen", failure);
    if (details.reason === "crashed" && !safeGpuMode && typeof app.relaunch === "function") {
      appLog.warn("desktop.renderer-gpu-fallback", "Renderer-Ausfall. BOCKIS startet mit deaktivierter GPU-Beschleunigung neu.", failure);
      app.relaunch({
        args: [...process.argv.slice(1).filter((arg) => arg !== SAFE_GPU_ARGUMENT), SAFE_GPU_ARGUMENT]
      });
      app.quit();
      return;
    }

    const now = performance.now();
    while (rendererFailures.length && now - rendererFailures[0] >= 60000) rendererFailures.shift();
    rendererFailures.push(now);
    if (rendererFailures.length >= 3) {
      clearTimeout(rendererReloadTimer);
      rendererReloadTimer = null;
      appLog.error("desktop.renderer-recovery", "Wiederholte Renderer-Ausfälle. Der Windows-Desktop wird wiederhergestellt.", failure);
      // The normal quit path releases embedded windows and restores the desktop.
      app.quit();
      return;
    }
    if (rendererReloadTimer !== null) return;
    rendererReloadTimer = setTimeout(() => {
      rendererReloadTimer = null;
      if (quitting || win.isDestroyed()) return;
      const hostHwnd = win32Embed.hwndFromBuffer(win.getNativeWindowHandle());
      win32Embed.releaseEmbedsForHost(hostHwnd).catch(err => {
        console.error("release embeds before renderer reload", err);
      }).finally(() => {
        if (!quitting && !win.isDestroyed()) win.webContents.reload();
      });
    }, 750);
  });

  win.once("ready-to-show", () => {
    fitWindowToDisplay(win, findDisplay(display.id));
    if (!win.isDestroyed()) {
      win.setBackgroundColor("#01000000");
      applyFileDragMouseMode(win);
      showBehindApps(win);
      activateDesktopOverlay();
    }
  });

  if (process.platform === "win32") {
    win.on("session-end", () => {
      const hostHwnd = win32Embed.hwndFromBuffer(win.getNativeWindowHandle());
      win32Embed.releaseEmbedsForHost(hostHwnd).catch(err => {
        console.error("release embeds on session-end", err);
      });
      restoreDesktopStateOnExit().catch((err) => {
        console.error("restore desktop on session-end", err);
      });
    });

    let embedCleanupClosePending = false;
    let allowEmbedCleanupClose = false;
    win.on("close", event => {
      if (quitting) return;
      if (allowEmbedCleanupClose) {
        allowEmbedCleanupClose = false;
        return;
      }
      event.preventDefault();
      if (embedCleanupClosePending) return;
      embedCleanupClosePending = true;
      const hostHwnd = win32Embed.hwndFromBuffer(win.getNativeWindowHandle());
      win32Embed.releaseEmbedsForHost(hostHwnd).catch(err => {
        console.error("release embeds before window close", err);
      }).finally(() => {
        embedCleanupClosePending = false;
        allowEmbedCleanupClose = true;
        if (!win.isDestroyed()) win.close();
      });
    });
  }

  const terminalOwnerId = win.id;
  win.on("closed", () => {
    clearTimeout(win.__bockisShowTimer);
    clearTimeout(rendererReloadTimer);
    for (const timer of win.__bockisPinTimers || []) clearTimeout(timer);
    stopWindowTerminalSessions(terminalOwnerId);
    webPaneManager.removeWindow(win);
    if (windows.get(display.id) === win) windows.delete(display.id);
  });

  return win;
}

function notifyDisplay(win, display, index) {
  if (!win || win.isDestroyed()) return;
  const displays = listDisplays();
  win.webContents.send("display-info", {
    displays,
    presetDisplaySources: presetModel.previewSources(settings.presets, displays, app.getPath("userData")),
    displayId: display.id,
    index,
    bounds: display.bounds,
    scaleFactor: display.scaleFactor || 1,
    physicalSize: {
      width: Math.round(display.bounds.width * (display.scaleFactor || 1)),
      height: Math.round(display.bounds.height * (display.scaleFactor || 1))
    }
  });
}

function refitExistingWindows() {
  for (const [id, win] of windows.entries()) {
    if (win.isDestroyed()) {
      windows.delete(id);
      continue;
    }
    const display = screen.getAllDisplays().find((d) => d.id === id);
    if (display) fitWindowToDisplay(win, display);
  }
}

function restoreConnectedDisplays() {
  const userData = app.getPath("userData");
  try {
    const patch = displayMapping.workingPatch(settings, listDisplays(), userData);
    if (!patch) return;
    backupPresetState(userData, "displays");
    settings = saveSettings(userData, patch, { replaceDisplayLayouts: true });
    appLog.info("display.remap", "Monitoranordnung nach Kennungswechsel wiederhergestellt");
  } catch (error) {
    appLog.error("display.remap", error.message || String(error));
  }
}

function syncAllWindows() {
  if (quitting) return;
  syncing = true;
  try {
    const displays = screen.getAllDisplays();
    if (!displays.length) return;

    restoreConnectedDisplays();
    const liveIds = new Set(displays.map((d) => d.id));
    for (const [id, win] of [...windows.entries()]) {
      if (!liveIds.has(id)) {
        if (!win.isDestroyed()) win.close();
        windows.delete(id);
      }
    }

    displays.forEach((display, index) => {
      const win = createWindowForDisplay(display, index);
      fitWindowToDisplay(win, display);
      // Ensure hidden windows become visible after load/refit.
      if (!win.isDestroyed() && !win.isVisible() && !win.__bockisShowTimer) {
        // The creation path already owns the ready-to-show listener.
        win.__bockisShowTimer = setTimeout(() => {
          win.__bockisShowTimer = null;
          if (!quitting && !win.isDestroyed() && !win.isVisible()) showBehindApps(win);
        }, 300);
      }
      notifyDisplay(win, display, index);
    });

    console.log(`[edex] displays=${displays.length} windows=${windows.size}`);
  } finally {
    clearTimeout(syncSettleTimer);
    syncSettleTimer = setTimeout(() => {
      syncSettleTimer = null;
      syncing = false;
    }, 500);
  }
}

function scheduleSync(reason) {
  if (quitting) return;
  // A metrics event must never downgrade a pending topology change.
  fullDisplaySyncPending ||= reason !== "metrics";
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    if (quitting) return;
    const full = fullDisplaySyncPending;
    fullDisplaySyncPending = false;
    if (full) syncAllWindows();
    else {
      refitExistingWindows();
      screen.getAllDisplays().forEach((display, index) => notifyDisplay(windows.get(display.id), display, index));
    }
    scheduleWallpaper();
  }, fullDisplaySyncPending ? 50 : 200);
}

function scheduleWallpaper() {
  clearTimeout(scheduleWallpaper.timer);
  if (!desktopOverlayReady || quitting || desktopRestoring) return;
  scheduleWallpaper.timer = setTimeout(() => {
    if (quitting || desktopRestoring) return;
    desktopRecovery.update("desktop wallpaper", async () => {
      await applyAppWallpaper(
        app.getPath("userData"),
        // Match the committed desktop theme used by the desktop and Windhawk.
        loadTheme(resolveDisplayedThemeName(settings)),
        settings.wallpaper || "grid",
        settings.gridSize,
        "2k",
        String(settings.windowsWallpaper || "").trim()
      );
    });
  }, 400);
}

function windowsAccentHex() {
  let accent = "#00eaff";
  try {
    const raw = String(systemPreferences.getAccentColor?.() || "").replace(/^#/, "");
    const hex = raw.length === 8 ? raw.slice(2) : raw;
    if (/^[0-9a-f]{6}$/i.test(hex)) accent = `#${hex}`;
  } catch {
    // Keep the cyan fallback when Windows cannot provide its accent color.
  }
  return accent;
}

function broadcast(channel, payload) {
  for (const win of windows.values()) {
    if (!win.isDestroyed()) win.webContents.send(channel, channel === "settings-updated" && payload.settings ? { ...payload, settings: monitorLayout.effective(payload.settings, getWindowDisplayId(win)) } : payload);
  }
}

async function checkForUpdates(source = "manual") {
  if (quitting) return { ok: false, source, currentVersion: APP_VERSION, error: "BOCKIS wird beendet" };
  if (updateCheckInFlight) {
    if (updateCheckInFlight.source === "manual") updateCheckInFlight.source = source;
    return updateCheckInFlight.promise;
  }
  const check = { source, promise: null, phase: null };
  updateCheckInFlight = check;
  const onPhase = (phase) => {
    if (check.phase === phase) return;
    check.phase = phase;
    broadcast("update-check-progress", { phase, source: check.source });
  };
  check.promise = (async () => {
    try {
      const currentVersion = APP_VERSION;
      onPhase("connecting");
      const release = await fetchLatestRelease("ReXx09", "Bockis-eDEX_Desktop_UI", undefined, { onPhase });
      const comparison = compareVersions(release.version, currentVersion);
      if (comparison == null) throw new Error("Versionsformat konnte nicht verglichen werden");
      const autoCandidate = comparison > 0 && process.platform === "win32" && app.isPackaged && Boolean(release.installer);
      const publisher = autoCandidate ? await readAuthenticodeFingerprint(process.execPath).catch(error => {
        appLog.error("update.publisher", "Signatur der installierten Anwendung konnte nicht geprüft werden", { error: error.message });
        return "";
      }) : "";
      const source = check.source;
      const result = {
        ok: true,
        source,
        currentVersion,
        latestVersion: release.version,
        updateAvailable: comparison > 0,
        installable: autoCandidate && Boolean(release.installer),
        manualReason: autoCandidate && !publisher ? "unsigned" : "",
        release
      };
      lastUpdatePublisher = publisher;
      lastUpdateResult = result;
      broadcast("update-check-progress", {
        phase: "complete",
        source,
        result
      });
      appLog.info("update.check", "Updateprüfung abgeschlossen", {
        source,
        currentVersion,
        latestVersion: release.version,
        updateAvailable: result.updateAvailable,
        installable: result.installable
      });
      broadcast("update-check-result", result);
      if (result.updateAvailable) broadcast("update-available", result);
      return result;
    } catch (error) {
      const source = check.source;
      lastUpdatePublisher = "";
      const result = {
        ok: false,
        source,
        currentVersion: APP_VERSION,
        failedPhase: check.phase,
        error: error?.message || String(error)
      };
      lastUpdateResult = result;
      broadcast("update-check-progress", {
        phase: "error",
        source,
        result
      });
      appLog.error("update.check", "Updateprüfung fehlgeschlagen", {
        source,
        error: result.error
      });
      broadcast("update-check-result", result);
      return result;
    } finally {
      updateCheckInFlight = null;
    }
  })();
  return check.promise;
}

function checkForStartupUpdates() {
  if (startupUpdateRequested) return updateCheckInFlight?.promise ?? lastUpdateResult;
  startupUpdateRequested = true;
  return checkForUpdates("startup");
}

// Installs only the release main itself verified; the renderer merely triggers it.
async function installUpdate() {
  if (quitting) throw new Error("BOCKIS wird beendet");
  if (updateInstallInFlight) return updateInstallInFlight;
  if (pendingUpdateInstaller) return { ok: true, version: pendingUpdateInstaller.version };
  const result = lastUpdateResult;
  const publisher = lastUpdatePublisher;
  if (!result?.installable || !result.release?.installer) throw new Error("Kein installierbares Update verfügbar");
  updateInstallInFlight = (async () => {
    let lastPercent = -1;
    let directory;
    try {
      directory = await createUpdateDirectory(app.getPath("userData"));
      if (quitting) throw new Error("BOCKIS wird beendet");
      const installer = result.release.installer;
      const file = await downloadInstaller(installer, directory, {
        onProgress: ({ received, total }) => {
          const percent = Math.floor((received / total) * 100);
          if (percent === lastPercent) return;
          lastPercent = percent;
          broadcast("update-install-progress", { phase: "download", percent, received, total, version: result.latestVersion });
        }
      });
      if (publisher && await readAuthenticodeFingerprint(file) !== publisher) {
        if (lastUpdateResult === result) {
          lastUpdateResult = { ...result, installable: false, manualReason: "signature" };
          broadcast("update-check-result", lastUpdateResult);
        }
        throw new Error("Die Signatur des Installers passt nicht zur installierten Anwendung. Öffne die GitHub-Release-Seite für die manuelle Installation.");
      }
      if (quitting) throw new Error("BOCKIS wird beendet");
      pendingUpdateInstaller = { file, directory, installer, publisher, version: result.latestVersion };
      broadcast("update-install-progress", { phase: "installing", percent: 100, version: result.latestVersion });
      setTimeout(() => app.quit(), 300);
      return { ok: true, version: result.latestVersion };
    } catch (error) {
      if (directory) await removeUpdateDirectory(directory).catch(() => {});
      broadcast("update-install-progress", { phase: "error", error: error.message, version: result.latestVersion });
      throw error;
    } finally {
      updateInstallInFlight = null;
    }
  })();
  return updateInstallInFlight;
}

async function launchPendingUpdateInstaller() {
  if (!pendingUpdateInstaller) return;
  const update = pendingUpdateInstaller;
  pendingUpdateInstaller = null;
  try {
    await launchElevatedUpdateInstaller(update, path.dirname(process.execPath));
  } catch (error) {
    await removeUpdateDirectory(update.directory).catch(() => {});
    console.error("update installer", error);
    dialog.showErrorBox(
      "BOCKIS Update",
      `Der Installer konnte nicht gestartet werden. BOCKIS wird erneut geöffnet.\n\n${error.message}`
    );
    app.relaunch();
  }
}

function rezoomAllWindows() {
  for (const [id, win] of windows.entries()) {
    if (win.isDestroyed()) continue;
    const display = screen.getAllDisplays().find((d) => d.id === id);
    applyPhysicalZoom(win, display);
    pinWindowBottom(win);
  }
}

const desktopRecoveryOnly = process.argv.includes(RECOVERY_ARGUMENT);
const gotLock = desktopRecoveryOnly || app.requestSingleInstanceLock();
const adminStartup = gotLock && !desktopRecoveryOnly ? require("./lib/admin-startup") : null;
const adminDecision = adminStartup ? adminStartup.startupDecision({
  platform: process.platform, isPackaged: app.isPackaged,
  recoveryOnly: desktopRecoveryOnly, argv: process.argv
}) : "continue";
if (!gotLock) {
  app.quit();
} else if (adminDecision !== "continue") {
  // No desktop changes, hardware process or terminal before the elevation decision.
  if (adminDecision === "elevate") {
    app.releaseSingleInstanceLock();
    if (adminStartup.requestElevation(process.execPath)) app.exit(0);
    else app.exit(1); // UAC declined or launch failed; no automatic retry.
  } else {
    dialog.showErrorBox("BOCKIS – Administratorrechte", "Administratorrechte konnten nicht bestätigt werden. / Administrator privileges could not be verified.");
    app.exit(1);
  }
} else if (desktopRecoveryOnly) {
  app.whenReady().then(async () => {
    appLog.init(app.getPath("userData"));
    try {
      await makeDesktopRecovery().start({ recoveryOnly: true });
      appLog.close();
      app.exit(0);
    } catch (error) {
      reportDesktopRecoveryError("Der gesicherte Windows-Desktop konnte nicht wiederhergestellt werden.", error);
      appLog.close();
      app.exit(1);
    }
  });
} else {
  app.on("second-instance", () => {
    scheduleSync("second-instance");
    for (const win of windows.values()) {
      if (!win.isDestroyed()) showBehindApps(win);
    }
  });

  startupTask = app.whenReady().then(async () => {
    navidrome.register({protocol, ipcMain, requireTrustedWindow});
    if (quitting) return;
    appLog.init(app.getPath("userData"));
    appLog.info("desktop.graphics-mode", "Grafikmodus beim Start", { safeGpuMode, electron: process.versions.electron });
    app.once("gpu-info-update", () => {
      const { gpu_compositing: compositing, webgl } = app.getGPUFeatureStatus();
      appLog.info("desktop.gpu-status", "Electron-Grafikfunktionen", {
        hardwareAcceleration: app.isHardwareAccelerationEnabled(), compositing, webgl
      });
    });
    app.on("child-process-gone", logGpuProcessExit);
    startStartupCpuDiagnostics();
    if (process.platform === "win32" && app.isPackaged) appLog.info("app.admin", "Administratorrechte beim Start bestätigt");
    desktopRecovery = makeDesktopRecovery();
    try {
      const recoveryReady = await desktopRecovery.start();
      if (!recoveryReady) {
        throw new Error("Die Windows-Desktop-Wiederherstellung wird bereits von einer anderen BOCKIS-Instanz verwaltet.");
      }
    } catch (error) {
      reportDesktopRecoveryError("Der gesicherte Windows-Desktop konnte nicht wiederhergestellt werden.", error);
      appLog.close();
      app.exit(1);
      return;
    }
    if (quitting) return;
    themeStudioStore = createThemeStudioStore(app.getPath("userData"), themesDir, () => packRegistry.data.themes);
    packStore = require("./lib/pack-store").createStore(app.getPath("userData"), {
      getSettings: () => settings,
      reservedThemes: () => themeStudioStore.categories().custom
    });
    featureBundleStore = require("./lib/feature-bundle-store").createStore(app.getPath("userData"), {
      contentPacks: () => packStore.snapshot()
    });
    packRegistry.replace(packStore.snapshot());
    configureThemeStore(themeStudioStore);
    settings = loadSettings(app.getPath("userData"));
    try {
      // Preserve the original settings before the first normal save on this version.
      backupPresetState(app.getPath("userData"), "migration");
    } catch (error) {
      appLog.error("preset.migration", error.message || String(error));
    }
    recoverPendingPanelTransfers();
    let releaseSelectionPending = false;
    try {
      const mode = releaseOnboarding.releaseMode(settings, APP_VERSION);
      if (mode === "first") {
        settings = saveSettings(app.getPath("userData"), { releaseOnboarding: {version:APP_VERSION,tourPending:false} });
      } else if (mode === "update") {
        // The primary renderer asks after its boot screen; startup presets wait for that choice.
        releaseSelectionPending = true;
        releaseChoicePending = true;
      }
    } catch (error) {
      releaseSelectionPending = true;
      appLog.error("release.onboarding", error.message || String(error));
      dialog.showErrorBox("BOCKIS Update", `Update-Auswahl nicht gespeichert / Update choice not saved: ${error.message}`);
    }
    if (quitting) return;
    try {
      if (!releaseSelectionPending) {
        if (settings.startupPresetMode === "preset" && settings.startupPreset) {
          const preset = settings.presets.find(p => p.name === settings.startupPreset);
          if (preset) {
            const next = presetModel.apply(settings, preset, screen.getPrimaryDisplay().id, listDisplays(), app.getPath("userData"));
            if (next.theme) next.theme = resolveThemeName(next.theme);
            backupPresetState(app.getPath("userData"), "startup");
            settings = saveSettings(app.getPath("userData"), next, { replaceDisplayLayouts: Boolean(preset.displayLayouts) });
          }
        }
      }
    } catch (error) {
      appLog.error("preset.startup", error.message || String(error));
      dialog.showErrorBox("BOCKIS Preset", `Start-Preset nicht geladen: ${error.message}`);
    }
    if (process.platform === "win32") {
      const backupFile = path.join(app.getPath("userData"), "windows-theme-backup.json");
      const recoveryStatus = windowsThemeRegistryStore.inspect(backupFile);
      if (!recoveryStatus.backupValid) {
        appLog.error("windows-theme.backup-check", "Windows-Theme-Backup ist beim Start ungültig", {
          error: recoveryStatus.error
        });
      }
      let previewRecoveryBlocked = false;
      try {
        if (await windowsThemeRegistryStore.recoverPreview(backupFile)) {
          appLog.warn("windows-theme.test-recovery", "Unterbrochenen Windows-Farbtest beim Start wiederhergestellt");
        }
      } catch (error) {
        previewRecoveryBlocked = true;
        appLog.error("windows-theme.test-recovery", "Windows-Farbtest konnte nicht wiederhergestellt werden", { error: error.message || String(error) });
        // Keep the desktop usable, but do not overwrite a pending preview journal.
        dialog.showErrorBox("BOCKIS Windows-Farbtest", `Die früheren Windows-Farben konnten nicht automatisch wiederhergestellt werden. Weitere Windows-Theme-Änderungen bleiben gesperrt, bis das Testjournal wiederhergestellt wurde.\n\n${error.message || String(error)}`);
      }
      let recoveredTransaction = false;
      if (recoveryStatus.pendingRecovery && !previewRecoveryBlocked) {
        try {
          await windowsThemeRegistryStore.recover(backupFile);
          recoveredTransaction = true;
          appLog.warn("windows-theme.recovery", "Windows-Theme-Transaktion beim Start bereinigt oder zurückgesetzt", {
            backupEntries: recoveryStatus.backupEntries
          });
        } catch (error) {
          appLog.error("windows-theme.recovery", "Windows-Theme-Transaktion konnte beim Start nicht wiederhergestellt werden", {
            error: error.message || String(error)
          });
        }
      }
      if (recoveredTransaction && !Object.values(normalizeFeatures(settings.windowsThemeFeatures)).some(Boolean)) {
        try {
          const restored = await windowsThemeRegistryStore.restore(
            backupFile,
            windowsThemeEntries(Object.keys(FEATURES))
          );
          if (restored) {
            appLog.warn("windows-theme.recovery", "Verwaltete Windows-Werte nach abgebrochener Deaktivierung wiederhergestellt");
          }
        } catch (error) {
          appLog.error("windows-theme.recovery", "Windows-Werte konnten nach der Recovery nicht wiederhergestellt werden", {
            error: error.message || String(error)
          });
        }
      }
      try {
        if (previewRecoveryBlocked) throw new Error("Windows-Theme-Synchronisierung wegen offenem Testjournal ausgesetzt.");
        const startupTheme = loadTheme(resolveThemeName(settings.theme || "tron"));
        await syncWindowsThemeSettings(app.getPath("userData"), settings, startupTheme.colors);
      } catch (error) {
        appLog.error("windows-theme.startup", "Windows-Theme konnte beim Start nicht synchronisiert werden", {
          error: error.message || String(error)
        });
      }
    }
    if (quitting) return;
    if (process.platform === "win32") {
      try {
        const expected = settings.startWithWindows === true;
        const read = () => Boolean(app.getLoginItemSettings(loginItemOptions(true)).openAtLogin);
        if (read() !== expected) app.setLoginItemSettings(loginItemOptions(expected));
        if (read() !== expected) throw new Error("Windows-Autostart konnte beim Start nicht abgeglichen werden");
      }
      catch (error) { appLog.error("autostart.startup", error.message); dialog.showErrorBox("BOCKIS Autostart", error.message); }
    }
    try {
      const interrupted = await pendingRecovery(journalPath());
      if (interrupted.length) dialog.showMessageBox({ type: "warning", message: systemText("Unterbrochene Dateiorganisation", "Interrupted file organization", "檔案整理中斷"), detail: systemText("Bitte im Desktop-Kontextmenü „Letzte Organisation zurücksetzen“ ausführen. Bis dahin sind neue Organisationsvorgänge gesperrt.", "Use Undo in the file organizer. New organization runs are blocked until recovery.", "請在檔案整理器執行復原。") }).catch(() => {});
    } catch (error) { appLog.error("organizer.recovery", error.message); }
    if (quitting) return;
    currentRoot = resolveDesktop();
    approvePathRoot(currentRoot);
    { const result = await connectManager.restore(); if (result.error) dialog.showErrorBox("BOCKIS Connect", result.error); }
    if (quitting) return;
    createTray();
    await ensureDaemon();
    if (quitting) return;
    warmOleDragDaemon();
    startZOrderKeepalive();
    fileSearch.configure({
      roots: settings.searchRoots || [],
      includeLocal: settings.searchLocalDrives !== false
    });
    fileSearch.setEnabled(!settings.disabledPanels.includes("filesearch"));
    syncAllWindows();
    scheduleStartupJob(() => syncAllWindows(), 600);
    [1500, 3500, 7000].forEach((delay) => {
      scheduleStartupJob(() => {
        if (!desktopOverlayReady && !quitting) syncAllWindows();
      }, delay);
    });
    // The boot log normally starts this check. Keep a fallback when the renderer cannot finish booting.
    scheduleStartupJob(checkForStartupUpdates, 45000);
    updateTimer = setInterval(() => { checkForUpdates("interval"); }, 6 * 60 * 60 * 1000);

    screen.on("display-added", () => scheduleSync("added"));
    screen.on("display-removed", () => scheduleSync("removed"));
    screen.on("display-metrics-changed", () => scheduleSync("metrics"));
  });

  const shutdownGate = createShutdownGate(async () => {
      quitting = true;
      // Do not race recovery against an unfinished startup transaction.
      await startupTask.catch(error => console.error("startup during shutdown", error));
      clearTimeout(syncTimer);
      clearTimeout(syncSettleTimer);
      fullDisplaySyncPending = false;
      clearTimeout(scheduleWallpaper.timer);
      clearInterval(updateTimer);
      clearInterval(zOrderKeepalive);
      zOrderKeepalive = null;
      for (const timer of startupTimers) clearTimeout(timer);
      startupTimers.clear();
      // Restore Windows state before native browser cleanup, which can fail
      // independently and must not leave the desktop modified on exit.
      appLog.info("desktop.recovery", "Windows-Desktop-Wiederherstellung beim Beenden gestartet");
      try {
        await restoreDesktopStateOnExit();
        appLog.info("desktop.recovery", "Windows-Desktop wurde beim Beenden wiederhergestellt");
      } catch (err) {
        reportDesktopRecoveryError("Der Windows-Desktop konnte beim Beenden nicht vollständig wiederhergestellt werden.", err);
      }
      for (const win of windows.values()) {
        clearTimeout(win.__bockisShowTimer);
        for (const timer of win.__bockisPinTimers || []) clearTimeout(timer);
      }
      // Detach user-owned windows and close only browser windows launched by BOCKIS
      // before slower services stop or the Electron owner HWNDs are destroyed.
      try {
        if (!await win32Embed.closeAllEmbeds()) {
          console.error("Some embedded windows could not be cleaned up before shutdown.");
        }
      } catch (error) {
        console.error("clean up embedded windows", error);
      }
      fileSearch.stop();
      try { tray?.destroy(); } catch { /* ignore */ }
      tray = null;
      stopZOrderDaemon();
      stopOleDragDaemon();
      try { await connectManager.stop(); } catch (error) { console.error("stop Connect", error); }
      try { await hardwareMonitor.stop(); } catch (error) {
        console.error("stop hardware monitor", error);
      }
      try { await stopAllTerminalSessions(); } catch (error) {
        console.error("stop terminal sessions", error);
      }
      audioWorker.stop();
      mixerWorker.stop();
      try { nowPlaying.close(); } catch (error) {
        console.error("stop Now-Playing reader", error);
      }
      try { awake.close(); } catch (error) {
        console.error("stop AWAKE mode", error);
      }
      try { win32Embed.stopEmbedDaemon(); } catch { /* ignore */ }
      await launchPendingUpdateInstaller();
      appLog.close();
  }, () => app.quit());
  app.on("before-quit", event => {
    quitting = true;
    shutdownGate.handle(event);
  });

  app.on("window-all-closed", () => {
    if (syncing || quitting) return;
    console.warn(`[edex] window-all-closed windows=${windows.size}; keeping tray process alive`);
    // Display embedding can briefly close every overlay during startup or reconfiguration.
    setTimeout(() => {
      if (!quitting && windows.size === 0 && !syncing) syncAllWindows();
    }, 400);
  });
}

ipcMain.handle("get-bootstrap", (event) => {
  requireTrustedWindow(event);
  if (!settings) settings = loadSettings(app.getPath("userData"));
  const win = getSenderWindow(event);
  const displayId = getWindowDisplayId(win);
  const display = findDisplay(displayId);
  const displays = listDisplays();
  const meta = displays.find((d) => d.id === displayId) || displays[0];
  const themeName = resolveThemeName(settings.theme || "tron");
  if (settings.theme !== themeName) {
    settings = saveSettings(app.getPath("userData"), { theme: themeName });
  }
  const rawLayout = settings.displayLayouts?.[String(displayId)] || null;
  const localSettings = monitorLayout.effective(settings, displayId);
  const layout = rawLayout?.layout ? { ...rawLayout, layout: monitorLayout.normalizeLayout(rawLayout.layout, localSettings) } : rawLayout;
  approveLayoutRoots(layout);

  return {
    appVersion: APP_VERSION,
    username: os.userInfo().username,
    desktop: resolveDesktop(),
    root: currentRoot,
    hostname: os.hostname(),
    platform: process.platform,
    windowsThemeCapabilities: windowsThemeCapabilities(process.platform, os.release()),
    settings: localSettings,
    displays,
    displayId,
    displayIndex: meta?.index ?? 0,
    primary: Boolean(meta?.primary),
    bounds: display.bounds,
    scaleFactor: display.scaleFactor || 1,
    physicalSize: {
      width: Math.round(display.bounds.width * (display.scaleFactor || 1)),
      height: Math.round(display.bounds.height * (display.scaleFactor || 1))
    },
    displayLayout: layout,
    presetDisplaySources: presetModel.previewSources(settings.presets, displays, app.getPath("userData")),
    dirIcon: dirIcon(),
    themes: listThemes(),
    wallpapers: [...WALLPAPERS, ...Object.values(packRegistry.data.wallpapers)],
    contentPacks: packRegistry.data,
    featureBundles: featureBundleStore?.snapshot() || { installed: [], warnings: [] },
    theme: loadTheme(themeName),
    themeName
  };
});

require("./lib/pack-ipc").register({
  ipcMain, dialog, nativeImage, requireTrustedWindow, store: () => packStore,
  changed(info) {
    const data = packStore.snapshot();
    packRegistry.replace(data);
    broadcast("content-packs-updated", { data, themes: listThemes() });
    // Refresh active resources after a compatible update, without touching unrelated layouts.
    const ids = new Set(info.items.map(i => "pack_" + info.id + "_" + i.key));
    if (ids.has(settings.theme) || ids.has(settings.wallpaper)) scheduleWallpaper();
    if (ids.has(settings.theme) || ids.has(settings.wallpaper) || ids.has(settings.desktopIconPack)
      || Object.values(settings.displayWallpapers || {}).some(id => ids.has(id))) {
      const themeName = resolveDisplayedThemeName(settings);
      broadcast("settings-updated", { settings, themeName, theme: loadTheme(themeName) });
    }
  }
});

require("./lib/feature-bundle-ipc").register({
  ipcMain, dialog, requireTrustedWindow,
  store: () => featureBundleStore,
  contentPacks: () => packStore.snapshot(),
  changed() {
    broadcast("feature-bundles-updated", featureBundleStore.snapshot());
  }
});

ipcMain.on("ui-log", (event, payload) => {
  requireTrustedWindow(event);
  const item = payload && typeof payload === "object" ? payload : {};
  const level = ["info", "warn", "error"].includes(String(item.level)) ? String(item.level) : "info";
  appLog[level](String(item.event || "ui.action"), String(item.message || ""), item.details);
});

ipcMain.handle("get-app-log", (event, limit) => {
  requireTrustedWindow(event);
  return { file: appLog.file(), entries: appLog.read(limit) };
});

ipcMain.handle("get-windows-colors", (event) => {
  requireTrustedWindow(event);
  return { accent: windowsAccentHex(), dark: Boolean(nativeTheme.shouldUseDarkColors) };
});

function findWindhawkInstallation() {
  if (process.platform !== "win32") return Promise.resolve(null);
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "$items = @()",
    "foreach ($hive in @([Microsoft.Win32.RegistryHive]::CurrentUser, [Microsoft.Win32.RegistryHive]::LocalMachine)) {",
    "  foreach ($view in @([Microsoft.Win32.RegistryView]::Registry64, [Microsoft.Win32.RegistryView]::Registry32)) {",
    "    $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey($hive, $view)",
    "    try {",
    "      $root = $base.OpenSubKey('Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall')",
    "      if ($null -eq $root) { continue }",
    "      try {",
    "        foreach ($subName in $root.GetSubKeyNames()) {",
    "          $item = $root.OpenSubKey($subName)",
    "          if ($null -eq $item) { continue }",
    "          try {",
    "            $displayName = [string]$item.GetValue('DisplayName', '')",
    "            if ($displayName -match '^Windhawk(?:\\s|$)') {",
    "              $location = [string]$item.GetValue('InstallLocation', '')",
    "              $executable = if ($location) { Join-Path $location 'windhawk.exe' } else { '' }",
    "              $executableExists = $false",
    "              if ($executable) { $executableExists = Test-Path -LiteralPath $executable -PathType Leaf }",
    "              if (-not $executableExists) {",
    "                $icon = [string]$item.GetValue('DisplayIcon', '')",
    "                if ($icon -match ('^\\s*' + [char]34 + '([^' + [char]34 + ']+\\.exe)' + [char]34)) { $executable = $Matches[1] }",
    "                elseif ($icon -match '^\\s*(.+?\\.exe)(?:,\\s*\\d+)?\\s*$') { $executable = $Matches[1].Trim([char]34) }",
    "              }",
    "              $executableExists = $false",
    "              if ($executable) { $executableExists = Test-Path -LiteralPath $executable -PathType Leaf }",
    "              if ($executableExists) {",
    "                if (-not $location) { $location = Split-Path -Parent $executable }",
    "                $cliExists = $location -and (Test-Path -LiteralPath (Join-Path $location 'windhawk-cli.exe') -PathType Leaf)",
    "                $items += [pscustomobject]@{ version = [string]$item.GetValue('DisplayVersion', ''); installLocation = $location; executableExists = $true; cliExists = [bool]$cliExists }",
    "              }",
    "            }",
    "          } finally { $item.Dispose() }",
    "        }",
    "      } finally { $root.Dispose() }",
    "    } finally { $base.Dispose() }",
    "  }",
    "}",
    "[Console]::Out.WriteLine((ConvertTo-Json -InputObject @($items) -Compress))"
  ].join("\n");
  const encodedScript = Buffer.from(script, "utf16le").toString("base64");
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encodedScript], {
      windowsHide: true,
      encoding: "utf8",
      timeout: 8000,
      maxBuffer: 1024 * 1024
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Windhawk-Installation konnte nicht geprüft werden: ${(stderr || error.message).trim()}`));
        return;
      }
      try {
        const parsed = JSON.parse(String(stdout || "").trim());
        const installations = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
        const installation = installations.find((entry) => entry?.version === WINDHAWK_BETA_VERSION && entry.cliExists === true)
          || installations.find((entry) => entry?.version === WINDHAWK_BETA_VERSION)
          || installations.find((entry) => entry?.cliExists === true)
          || installations.find((entry) => entry?.executableExists === true);
        resolve(installation || null);
      } catch (parseError) {
        reject(new Error(`Windhawk-Installationsstatus konnte nicht ausgewertet werden: ${parseError.message}`));
      }
    });
  });
}

ipcMain.handle("theme-studio-windows-style-status", async (event) => {
  requireTrustedWindow(event);
  let installation = null;
  let cli = { state: "unsupported-platform", version: "" };
  let modChecks = [];
  if (process.platform === "win32") {
    try {
      installation = await findWindhawkInstallation();
      cli = null;
    } catch (error) {
      cli = { state: "discovery-failed", version: "", detail: String(error.message || error).slice(0, 500) };
    }
    if (!cli) {
      try {
        const adapter = await createWindhawkBetaCli(installation);
        cli = { state: "ready", version: WINDHAWK_BETA_VERSION };
        const ids = ["windows-11-taskbar-styler", "windows-11-start-menu-styler", "windows-11-file-explorer-styler"];
        modChecks = await Promise.all(ids.map(async (id) => {
          try {
            return await adapter.inspect(id);
          } catch (error) {
            return { id, ready: false, reason: error.message || String(error) };
          }
        }));
      } catch (error) {
        cli = error.windhawkStatus || { state: "cli-unavailable", version: "", detail: String(error.message || error).slice(0, 500) };
      }
    }
  }
  return {
    ...assessWindhawk(process.platform, installation),
    beta: {
      ...getWindhawkStyleSync().status(),
      version: cli.version, available: cli.state === "ready", cliState: cli.state,
      cliDetail: cli.detail || "", requiredVersion: WINDHAWK_BETA_VERSION, modChecks
    }
  };
});

ipcMain.handle("theme-studio-windows-style-set", async (event, payload) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") throw new Error("Windows-Farben sind nur unter Windows verfügbar.");
  if (typeof payload?.enabled !== "boolean") throw new Error("Ungültige Windhawk-Aktion.");
  const sync = getWindhawkStyleSync();
  if (payload.enabled) {
    if (payload.confirmed !== true) throw new Error("Die Windhawk-Farbsynchronisierung benötigt eine ausdrückliche Bestätigung.");
    if (!desktopOverlayReady || quitting || desktopRestoring) {
      throw new Error("Der eDEX-Desktop ist noch nicht für die Windows-Farbsynchronisierung bereit.");
    }
    const activeTheme = loadTheme(resolveDisplayedThemeName(settings));
    const result = await sync.enable(activeTheme);
    return { ...result, ...sync.status() };
  }
  await sync.restore(true);
  return sync.status();
});

// Explicit and allowlisted provisioning via the installed official Windhawk 2.0 CLI.
// This endpoint never installs Windhawk itself, updates mods or removes existing mods.
ipcMain.handle("theme-studio-windhawk-provision", async (event, payload) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") throw new Error("Windhawk-Mods können nur unter Windows eingerichtet werden.");
  if (!desktopOverlayReady || quitting || desktopRestoring) throw new Error("Der BOCKIS-Desktop ist noch nicht bereit.");
  if (payload?.confirmed !== true) throw new Error("Die Mod-Installation benötigt eine ausdrückliche Bestätigung.");
  // A single new mod can be provisioned while a *different*, already-owned
  // Styler is active. Never change an owned mod or run during recovery.
  const style = getWindhawkStyleSync().status();
  const owned = Array.isArray(style.pendingMods) ? style.pendingMods : [];
  if (!style.enabled && owned.length) throw new Error("Bitte zuerst die offene Windhawk-Wiederherstellung abschließen.");
  if (!Array.isArray(payload.ids) || payload.ids.some((id) => owned.includes(id))) {
    throw new Error("Bereits von BOCKIS verwaltete Mods werden nicht während der Synchronisierung verändert.");
  }
  if (windhawkProvisionBusy || windhawkApplyBusy) throw new Error("Eine andere Windhawk-Aktion läuft bereits.");
  windhawkProvisionBusy = true;
  try {
    const installation = await findWindhawkInstallation();
    const adapter = await createWindhawkBetaCli(installation);
    const result = await provisionSelected({ ids: payload.ids, confirmed: true, adapter });
    appLog.info("windhawk.provision", "Benutzerbestätigte Mod-Einrichtung abgeschlossen", { actions: result.actions, failures: result.failures });
    return result;
  } finally {
    windhawkProvisionBusy = false;
  }
});

// A guided, on-demand runtime installer: explicit opt-in, pinned hash and a
// separate opt-in for upgrading an existing Windhawk installation. The OS setup
// remains interactive (UAC/license prompts are never bypassed).
ipcMain.handle("theme-studio-windhawk-runtime-install", async (event, payload) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") throw new Error("Windhawk ist nur unter Windows verfügbar.");
  if (payload?.confirmed !== true) throw new Error("Bitte die Installation ausdrücklich bestätigen.");
  if (windhawkRuntimeBusy) throw new Error("Ein Windhawk-Download läuft bereits.");
  if (!desktopOverlayReady || quitting || desktopRestoring) throw new Error("Der BOCKIS-Desktop ist noch nicht bereit.");
  windhawkRuntimeBusy = true;
  try {
    const installation = await findWindhawkInstallation();
    const cli = await inspectWindhawkCli(installation);
    if (cli.state === "ready") return { alreadyInstalled: true, version: cli.version };
    const current = installation ? cli.version || String(installation.version || "unbekannt") : "";
    if (current && payload?.allowUpgrade !== true) {
      throw new Error("Vorhandenes Windhawk wird nur nach separater Upgrade-Bestätigung verändert.");
    }
    const file = await prepareVerifiedRuntime({
      directory: path.join(app.getPath("userData"), "verified-installers"),
      confirmed: true,
      allowUpgrade: payload.allowUpgrade === true,
      existingVersion: current
    });
    const failure = await shell.openPath(file);
    if (failure) throw new Error(`Windhawk-Setup konnte nicht geöffnet werden: ${failure}`);
    appLog.info("windhawk.runtime", "Benutzerbestätigter, SHA-256-geprüfter Installer geöffnet", { version: RUNTIME.version });
    return { launched: true, version: RUNTIME.version };
  } finally { windhawkRuntimeBusy = false; }
});

// Apply one chosen Windows element; do not require unrelated Styler modules.
// The per-mod style transaction already preserves third-party rules and backups.
ipcMain.handle("theme-studio-windhawk-apply-selected", async (event, payload) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") throw new Error("Windows-Styling ist nur unter Windows verfügbar.");
  if (payload?.confirmed !== true || !payload.preferences || typeof payload.preferences !== "object") {
    throw new Error("Bitte die Windows-Styling-Änderungen ausdrücklich bestätigen.");
  }
  const allowed = ["windows-11-taskbar-styler", "windows-11-start-menu-styler", "windows-11-file-explorer-styler"];
  if (!allowed.includes(payload.modId)) throw new Error("Unbekanntes Windows-Element.");
  if (!desktopOverlayReady || quitting || desktopRestoring) throw new Error("Der BOCKIS-Desktop ist noch nicht bereit.");
  if (windhawkProvisionBusy || windhawkApplyBusy) throw new Error("Eine andere Windhawk-Aktion läuft bereits.");
  windhawkApplyBusy = true;
  try {
    const adapter = await createWindhawkBetaCli(await findWindhawkInstallation());
    const state = await adapter.inspect(payload.modId);
    if (!state.ready) throw new Error("Das benötigte Windhawk-Mod ist nicht eingerichtet. Bitte die Einrichtung abschließen.");
    // Resolve the committed desktop theme.
    const currentTheme = loadTheme(resolveDisplayedThemeName(settings));
    const style = getWindhawkStyleSync();
    // Other cards may contain unsaved drafts. Persist only the element the user
    // explicitly approved; never silently save or change the other two.
    const selected = payload.preferences[payload.modId];
    if (!selected || typeof selected !== "object") throw new Error("Für das gewählte Windows-Element fehlen gültige Farbwerte.");
    return await style.configureSelected({ [payload.modId]: selected }, currentTheme, [payload.modId]);
  } finally { windhawkApplyBusy = false; }
});

// Only BOCKIS-owned color styles of three known Windhawk modules can be edited.
// This is NOT an installation or enable-mod endpoint.
ipcMain.handle("theme-studio-windhawk-open-mod", async (event, modId) => {
  requireTrustedWindow(event);
  const allowed = ["windows-11-taskbar-styler", "windows-11-start-menu-styler", "windows-11-file-explorer-styler"];
  if (!allowed.includes(modId)) throw new Error("Unbekanntes Windhawk-Mod.");
  const installation = await findWindhawkInstallation().catch(() => null);
  if (await betaVersion(installation) === WINDHAWK_BETA_VERSION) {
    // Registered by Windhawk 2.0 for non-portable installations.
    // Portable installs might not register the protocol, so fall back safely.
    try {
      await shell.openExternal(`windhawk://mods/${modId}`);
      return { native: true };
    } catch (error) {
      appLog.warn("windhawk.open-mod", "Windhawk-Protokoll nicht verfügbar; offizielle Mod-Seite wird geöffnet", { error: error.message || String(error) });
    }
  }
  await shell.openExternal(windhawkLink(modId));
  return { native: false };
});

ipcMain.handle("theme-studio-windhawk-simple-colors", async (event, payload) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") throw new Error("Windhawk-Bearbeitung ist nur auf Windows verfügbar.");
  if (payload?.confirmed !== true || !payload.preferences || typeof payload.preferences !== "object") {
    throw new Error("Windhawk-Änderungen erfordern eine ausdrückliche Bestätigung.");
  }
  if (!desktopOverlayReady || quitting || desktopRestoring) {
    throw new Error("Der BOCKIS-Desktop ist aktuell nicht für Windhawk-Änderungen bereit.");
  }
  const style = getWindhawkStyleSync();
  const activeTheme = loadTheme(resolveDisplayedThemeName(settings));
  const result = await style.configure(payload.preferences, activeTheme);
  return { ...result, ...style.status() };
});

ipcMain.handle("theme-studio-open-windows-style-link", async (event, linkId) => {
  requireTrustedWindow(event);
  const url = windhawkLink(String(linkId || ""));
  await shell.openExternal(url);
  return true;
});

function runRegistry(args) {
  return new Promise((resolve) => {
    const child = spawn("reg.exe", args, { windowsHide: true, stdio: "ignore" });
    child.once("error", () => resolve(false));
    child.once("close", (code) => resolve(code === 0));
  });
}

function readRegistryValues(entries) {
  const items = entries.map((entry) => {
    const subKey = String(entry.key).replace(/^HKCU\\/i, "");
    if (subKey === entry.key) throw new Error(`Nicht unterstützter Registry-Pfad: ${entry.key}`);
    return { key: subKey, name: entry.name };
  });
  const encodedItems = Buffer.from(JSON.stringify(items), "utf16le").toString("base64");
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$items = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encodedItems}')) | ConvertFrom-Json`,
    "foreach ($item in $items) {",
    "  $registryKey = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey([string]$item.key, $false)",
    "  if ($null -eq $registryKey) { [Console]::Out.WriteLine('{\"exists\":false}'); continue }",
    "  try {",
    "    if ($registryKey.GetValueNames() -notcontains [string]$item.name) { [Console]::Out.WriteLine('{\"exists\":false}'); continue }",
    "    $kind = $registryKey.GetValueKind([string]$item.name)",
    "    if ($kind -eq [Microsoft.Win32.RegistryValueKind]::DWord) {",
    "      $data = ([long]$registryKey.GetValue([string]$item.name)) -band 0xffffffffL",
    "      $result = @{ exists = $true; type = 'REG_DWORD'; data = $data }",
    "    } elseif ($kind -eq [Microsoft.Win32.RegistryValueKind]::Binary) {",
    "      $data = @($registryKey.GetValue([string]$item.name)) | ForEach-Object { [int]$_ }",
    "      $result = @{ exists = $true; type = 'REG_BINARY'; data = $data }",
    "    } else { throw \"Unsupported registry type for $($item.name)\" }",
    "    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $result -Compress))",
    "  } finally { $registryKey.Dispose() }",
    "}"
  ].join("\n");
  const encodedScript = Buffer.from(script, "utf16le").toString("base64");
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encodedScript], {
      windowsHide: true,
      encoding: "utf8",
      maxBuffer: 1024 * 1024
    }, (error, stdout, stderr) => {
      if (error) {
        return reject(new Error(`Windows-Registrywerte konnten nicht gelesen werden: ${(stderr || error.message).trim()}`));
      }
      try {
        const lines = String(stdout || "").trim().split(/\r?\n/).filter(Boolean);
        if (lines.length !== entries.length) throw new Error("Unvollständige Antwort aus der Windows-Registry.");
        resolve(lines.map((line) => JSON.parse(line)));
      } catch (parseError) {
        reject(new Error(`Windows-Registrywerte konnten nicht ausgewertet werden: ${parseError.message}`));
      }
    });
  });
}

function readRegistryDwords(entries) {
  return readRegistryValues(entries);
}

function readRegistryDword(key, name) {
  return readRegistryDwords([{ key, name }]).then((values) => values[0]);
}

async function writeRegistryValue(key, name, data, type = "REG_DWORD") {
  if (type === "REG_BINARY") {
    const encoded = data.map((byte) => Number(byte).toString(16).padStart(2, "0")).join("");
    return runRegistry(["ADD", key, "/v", name, "/t", "REG_BINARY", "/d", encoded, "/f"]);
  }
  return runRegistry(["ADD", key, "/v", name, "/t", "REG_DWORD", "/d", `0x${data.toString(16).padStart(8, "0")}`, "/f"]);
}

async function writeRegistryDword(key, name, data) {
  return writeRegistryValue(key, name, data, "REG_DWORD");
}

async function deleteRegistryValue(key, name) {
  if (!(await readRegistryDword(key, name)).exists) return true;
  return runRegistry(["DELETE", key, "/v", name, "/f"]);
}

const windowsThemeRegistryStore = createWindowsThemeRegistryStore({
  read: readRegistryDword,
  readMany: readRegistryDwords,
  write: writeRegistryValue,
  remove: deleteRegistryValue
});

const pendingWidgetTransfers = new Map();
let panelTransferJournal = null;
const windowsThemeTestTimers = new Map();

function getPanelTransferJournal() {
  if (!panelTransferJournal) {
    panelTransferJournal = createPanelTransferJournal(path.join(app.getPath("userData"), "panel-transfer-journal.json"));
  }
  return panelTransferJournal;
}

function recoverPendingPanelTransfers() {
  try {
    const journal = getPanelTransferJournal();
    for (const entry of journal.pending()) {
      const decision = recoveryDecision(entry, settings.displayLayouts);
      if (decision === "defer") {
        console.warn("Unklarer Panel-Transfer; Layouts bleiben unverändert:", entry.id);
        continue;
      }
      if (decision === "rollback") {
        const target = settings.displayLayouts[entry.targetDisplayId];
        const layout = { ...target.layout };
        delete layout[entry.panelId];
        settings = saveSettings(app.getPath("userData"), {
          displayLayoutPatch: { displayId: entry.targetDisplayId, layout: { ...target, layout } }
        });
      }
      journal.update(entry.id, { status: "recovered" });
    }
  } catch (error) {
    console.error("Panel-Transferjournal konnte beim Start nicht verarbeitet werden:", error.message || String(error));
  }
}

function cancelWindowsThemeTest(featureId) {
  const timer = windowsThemeTestTimers.get(featureId);
  if (timer) clearTimeout(timer);
  windowsThemeTestTimers.delete(featureId);
}

function windowsThemeEntries(featureIds) {
  const entries = new Map();
  for (const featureId of featureIds) {
    const feature = FEATURES[featureId];
    if (!feature) throw new Error("Unbekannte Windows-Anpassung.");
    for (const entry of feature.values) entries.set(entryId(entry.key, entry.name), entry);
  }
  return [...entries.values()];
}

function windowsThemeTargets(entries, rgb, options = {}) {
  const windowsOptions = normalizeWindowsOptions(options);
  return Object.fromEntries(entries.map((entry) => {
    const data = entry.value === "accent"
      ? windowsAccentDword(rgb)
      : entry.value === "accentPalette"
        ? windowsAccentPalette(rgb)
      : entry.value === "taskbarAlignment"
        ? windowsOptions.taskbarAlignment === "left" ? 0 : 1
        : entry.value === "taskbarSize"
          ? ({ small: 0, medium: 1, large: 2 })[windowsOptions.taskbarSize]
          : entry.value;
    return [entryId(entry.key, entry.name), {
      exists: true,
      type: entry.type || "REG_DWORD",
      data
    }];
  }));
}

async function applyWindowsThemeFeature(userData, featureId, rgb, options = {}, commit) {
  if (!FEATURES[featureId]) throw new Error("Unbekannte Windows-Anpassung.");
  const entries = windowsThemeEntries([featureId]);
  const backupFile = path.join(userData, "windows-theme-backup.json");
  await windowsThemeRegistryStore.apply(backupFile, entries, windowsThemeTargets(entries, rgb, options), commit);
  notifyWindowsThemeChange();
  return true;
}

async function restoreWindowsThemeFeature(userData, featureId, commit) {
  if (!FEATURES[featureId]) return false;
  const entries = windowsThemeEntries([featureId]);
  const backupFile = path.join(userData, "windows-theme-backup.json");
  const restored = await windowsThemeRegistryStore.restore(backupFile, entries, commit);
  if (!restored) return false;
  notifyWindowsThemeChange();
  return true;
}

function writeWindowsThemeState(file, features, rgb, options = {}) {
  if (!Object.values(features).some(Boolean)) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return;
  }
  writeJsonAtomically(file, { features, rgb, options: normalizeWindowsOptions(options) });
}

function readWindowsThemeState(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

function restoreWindowsThemeState(file, state, existed) {
  if (existed) writeJsonAtomically(file, state);
  else if (fs.existsSync(file)) fs.unlinkSync(file);
}

function commitWindowsFeatureSettings(userData, stateFile, features, rgb, options, previousFeatures) {
  const previousStateExists = fs.existsSync(stateFile);
  const previousState = readWindowsThemeState(stateFile);
  let updated;
  try {
    updated = saveSettings(userData, { windowsThemeFeatures: features });
    writeWindowsThemeState(stateFile, features, rgb, options);
  } catch (error) {
    try {
      settings = saveSettings(userData, { windowsThemeFeatures: previousFeatures });
      restoreWindowsThemeState(stateFile, previousState, previousStateExists);
    } catch (rollbackError) {
      throw new Error(`${error.message || error}; Windows-Einstellungen konnten nicht zurückgesetzt werden: ${rollbackError.message || rollbackError}`);
    }
    throw error;
  }
  settings = updated;
  return updated;
}

async function syncWindowsThemeSettings(userData, currentSettings, rgb) {
  const stateFile = path.join(userData, "windows-theme-state.json");
  const features = normalizeFeatures(currentSettings.windowsThemeFeatures);
  const previousState = readWindowsThemeState(stateFile);
  const previousFeatures = normalizeFeatures(previousState.features, previousState.mode);
  const disabledIds = Object.keys(FEATURES).filter((id) => previousFeatures[id] && !features[id]);
  const backupFile = path.join(userData, "windows-theme-backup.json");
  const activeIds = Object.keys(FEATURES).filter((id) => features[id]);
  const capabilities = windowsThemeCapabilities(process.platform, os.release());
  const unsupported = activeIds.find((id) => capabilities.features[id].status === "requires-windows-11");
  if (unsupported) throw new Error(`Windows-Anpassung ${unsupported} erfordert Windows 11.`);
  const activeEntries = windowsThemeEntries(activeIds);
  const restored = await windowsThemeRegistryStore.reconcile(
    backupFile,
    windowsThemeEntries(disabledIds),
    activeEntries,
    windowsThemeTargets(activeEntries, rgb, currentSettings),
    () => writeWindowsThemeState(stateFile, features, rgb, currentSettings)
  );
  if (activeIds.length || restored) {
    notifyWindowsThemeChange();
  }
  const registryWritten = activeIds.length > 0 || restored;
  return { registryWritten, registryVerified: registryWritten };
}

ipcMain.handle("apply-windows-theme", async (event, payload = {}) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") return { applied: false, error: "Windows-Anpassungen sind nur unter Windows verfügbar." };
  const userData = app.getPath("userData");
  const stateFile = path.join(userData, "windows-theme-state.json");
  const action = payload.action;
  const featureId = String(payload.feature || "");
  const currentSettings = loadSettings(userData);
  const currentFeatures = normalizeFeatures(currentSettings.windowsThemeFeatures);
  const testTimers = typeof windowsThemeTestTimers === "undefined" ? new Map() : windowsThemeTestTimers;
  let rgb = payload.rgb && typeof payload.rgb === "object" ? payload.rgb : null;

  try {
    if (!rgb && fs.existsSync(stateFile)) rgb = readWindowsThemeState(stateFile).rgb;
    if (!rgb || typeof rgb !== "object") rgb = { r: 0, g: 234, b: 255 };
    if (action === "sync") {
      Object.keys(FEATURES).forEach((id) => {
        if (typeof cancelWindowsThemeTest === "function") cancelWindowsThemeTest(id);
      });
      const registry = await syncWindowsThemeSettings(userData, currentSettings, rgb);
      try {
        await syncWindhawkStyle(currentSettings);
      } catch (error) {
        reportWindhawkSyncError(error);
        return { applied: false, ...registry, visibleEffect: "unverified", error: error.message || String(error), features: currentFeatures };
      }
      const warning = themeStudioStore?.recordActivityWarning("windows-sync", "active");
      return { applied: true, ...registry, visibleEffect: "unverified", features: currentFeatures, ...(warning && { warning }) };
    }
    if (action === "test") {
      if (!FEATURES[featureId]) return { applied: false, error: "Unbekannte Windows-Anpassung." };
      if (windowsThemeCapabilities(process.platform, os.release()).features[featureId].status === "requires-windows-11") {
        return { applied: false, error: "Diese Taskleisten-Anpassung erfordert Windows 11." };
      }
      // Restore the *immediately preceding* Windows values, not the historic
      // long-lived Windows theme backup. Other pending tests are closed first.
      for (const id of Object.keys(FEATURES)) cancelWindowsThemeTest(id);
      const testBackup = path.join(userData, "windows-theme-backup.json");
      const testEntries = windowsThemeEntries([featureId]);
      const applied = await windowsThemeRegistryStore.preview(
        testBackup, testEntries, windowsThemeTargets(testEntries, rgb, currentSettings)
      );
      notifyWindowsThemeChange();
      const timer = typeof setTimeout === "function"
        ? setTimeout(async () => {
          testTimers.delete(featureId);
          try {
            await windowsThemeRegistryStore.recoverPreview(testBackup);
            notifyWindowsThemeChange();
          } catch (error) {
            if (typeof appLog !== "undefined") appLog.error("windows-theme.test-restore", error);
          }
        }, 15000)
        : null;
      timer?.unref?.();
      if (timer) testTimers.set(featureId, timer);
      const warning = applied ? themeStudioStore?.recordActivityWarning("windows-test", featureId) : "";
      return {
        applied,
        registryWritten: applied,
        registryVerified: applied,
        visibleEffect: "unverified",
        error: applied ? undefined : "Windows hat mindestens einen Registry-Wert abgelehnt.",
        ...(warning && { warning })
      };
    }
    if (action === "restore") {
      if (!FEATURES[featureId]) return { applied: false, error: "Unbekannte Windows-Anpassung." };
      const backupFile = path.join(userData, "windows-theme-backup.json");
      // During a running 15-second test, Restore means "before this test",
      // never "the original Windows backup from weeks ago".
      if (windowsThemeRegistryStore.inspect(backupFile).previewPending) {
        for (const id of Object.keys(FEATURES)) cancelWindowsThemeTest(id);
        await windowsThemeRegistryStore.recoverPreview(backupFile);
        notifyWindowsThemeChange();
        return {
          applied: true, registryWritten: true, registryVerified: true,
          previewRestored: true, visibleEffect: "unverified", features: currentFeatures
        };
      }
      for (const id of Object.keys(FEATURES)) cancelWindowsThemeTest(id);
      const state = readWindowsThemeState(stateFile);
      const features = { ...currentFeatures, [featureId]: false };
      const applied = await restoreWindowsThemeFeature(userData, featureId, () => {
        commitWindowsFeatureSettings(userData, stateFile, features, rgb, currentSettings, currentFeatures);
      });
      const legacyStartSwitch = featureId === "startTaskbarAccent"
        && state.features?.taskbarWindowAccent === true
        && state.features.startTaskbarAccent === undefined;
      if (!applied && !legacyStartSwitch) return { applied: false, error: "Kein gültiges Backup für diese Anpassung vorhanden." };
      if (!applied) commitWindowsFeatureSettings(userData, stateFile, features, rgb, currentSettings, currentFeatures);
      const warning = themeStudioStore?.recordActivityWarning("windows-restore", featureId);
      broadcast("settings-updated", {
        settings,
        theme: loadTheme(settings.theme || "tron"),
        themeName: settings.theme || "tron",
        displays: listDisplays()
      });
      return { applied: true, registryWritten: applied, registryVerified: applied, visibleEffect: "unverified", features, ...(warning && { warning }) };
    }
    if (action !== "set-feature" || !FEATURES[featureId] || typeof payload.enabled !== "boolean") {
      return { applied: false, error: "Ungültige Windows-Anpassung oder Aktion." };
    }
    const enabled = payload.enabled;
    if (typeof cancelWindowsThemeTest === "function") cancelWindowsThemeTest(featureId);
    if (enabled && windowsThemeCapabilities(process.platform, os.release()).features[featureId].status === "requires-windows-11") {
      return { applied: false, error: "Diese Taskleisten-Anpassung erfordert Windows 11." };
    }
    const features = { ...currentFeatures, [featureId]: enabled };
    const commit = () => commitWindowsFeatureSettings(userData, stateFile, features, rgb, currentSettings, currentFeatures);
    let registryWritten = enabled;
    if (enabled) {
      await applyWindowsThemeFeature(userData, featureId, rgb, currentSettings, commit);
    } else {
      const state = readWindowsThemeState(stateFile);
      const activeFeatures = normalizeFeatures(state.features, state.mode);
      const restored = await restoreWindowsThemeFeature(userData, featureId, commit);
      registryWritten = restored;
      const legacyStartSwitch = featureId === "startTaskbarAccent"
        && state.features?.taskbarWindowAccent === true
        && state.features.startTaskbarAccent === undefined;
      if (!restored && activeFeatures[featureId] && !legacyStartSwitch) {
        return { applied: false, error: "Die aktive Windows-Anpassung hat kein wiederherstellbares Backup." };
      }
      if (!restored) commit();
    }
    const warning = themeStudioStore?.recordActivityWarning(enabled ? "windows-enable" : "windows-disable", featureId);
    broadcast("settings-updated", {
      settings,
      theme: loadTheme(settings.theme || "tron"),
      themeName: settings.theme || "tron",
      displays: listDisplays()
    });
    return { applied: true, registryWritten, registryVerified: registryWritten, visibleEffect: "unverified", features, ...(warning && { warning }) };
  } catch (error) {
    return { applied: false, error: error.message || String(error) };
  }
});

function loginItemOptions(openAtLogin) {
  return {
    openAtLogin: Boolean(openAtLogin),
    path: process.execPath,
    args: app.isPackaged ? [] : [app.getAppPath()]
  };
}

ipcMain.handle("get-start-with-windows", (event) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") return false;
  return Boolean(app.getLoginItemSettings(loginItemOptions(true)).openAtLogin);
});

ipcMain.handle("set-start-with-windows", (event, enabled) => {
  requireTrustedWindow(event);
  const next = process.platform === "win32" && enabled === true;
  const persist = () => saveSettings(app.getPath("userData"), { startWithWindows: next });
  settings = process.platform === "win32" ? commitLoginSettings({
    enabled: next, read: () => Boolean(app.getLoginItemSettings(loginItemOptions(true)).openAtLogin),
    write: value => app.setLoginItemSettings(loginItemOptions(value)), persist
  }) : persist();
  return next;
});

ipcMain.handle("open-monitor-settings", (event, id) => {
  requireTrustedWindow(event);
  if (!Number.isSafeInteger(id) || !listDisplays().some(d => d.id === id)) throw new Error("Monitor nicht verbunden");
  const target = windows.get(id);
  if (!target || target.isDestroyed()) throw new Error("Monitorfenster nicht verfügbar");
  target.webContents.send("open-monitor-settings");
  target.focus();
  return true;
});

ipcMain.handle("get-release-choice", (event) => {
  requireTrustedWindow(event);
  const displayId = getWindowDisplayId(getSenderWindow(event));
  if (!releaseChoicePending || quitting || displayId !== screen.getPrimaryDisplay().id) return { pending: false };
  return { pending: true, version: APP_VERSION, presets: (settings.presets || []).map(p => p.name) };
});

ipcMain.handle("apply-release-choice", (event, choice) => {
  requireTrustedWindow(event);
  const displayId = getWindowDisplayId(getSenderWindow(event));
  if (displayId !== screen.getPrimaryDisplay().id) throw new Error("Update-Auswahl nur auf dem Hauptmonitor");
  if (!releaseChoicePending) throw new Error("Keine Update-Auswahl offen");
  if (quitting) throw new Error("BOCKIS wird beendet");
  if (!choice || typeof choice !== "object" || Array.isArray(choice)) throw new Error("Invalid release selection");
  const kind = choice.kind;
  if (kind === "later") {
    releaseChoicePending = false;
    return { applied: false, presetApplied: false };
  }
  if (!["keep", "standard", "user"].includes(kind)) throw new Error("Invalid release selection");
  const name = kind === "user" && typeof choice.name === "string" ? choice.name : "";
  if (kind !== "keep" && pendingWidgetTransfers.size) throw new Error("Panel-Übertragung läuft noch");
  const next = releaseOnboarding.releasePatch(settings, APP_VERSION, kind === "user" ? { kind, name } : { kind }, screen.getPrimaryDisplay().id, listDisplays(), app.getPath("userData"));
  if (next.theme) next.theme = resolveThemeName(next.theme);
  backupPresetState(app.getPath("userData"), `release-${APP_VERSION}`);
  settings = saveSettings(app.getPath("userData"), next, { replaceDisplayLayouts: kind === "standard" || (kind === "user" && Boolean(settings.presets.find(p => p.name === name)?.displayLayouts)) });
  releaseChoicePending = false;
  const presetApplied = kind !== "keep";
  if (presetApplied) {
    const themeName = resolveThemeName(settings.theme);
    const payload = { settings, theme: loadTheme(themeName), themeName, displays: listDisplays(), presetApplied: true };
    for (const notify of [() => broadcast("settings-updated", payload), scheduleWallpaper, rezoomAllWindows]) {
      try { notify(); } catch (error) { appLog.error("release.onboarding.refresh", error.message || String(error)); }
    }
  }
  return { applied: true, presetApplied, settings: monitorLayout.effective(settings, displayId) };
});

ipcMain.handle("save-settings", (event, patch) => {
  requireTrustedWindow(event);
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("Ungültige Einstellungen");
  const win = getSenderWindow(event);
  const displayId = getWindowDisplayId(win);
  if (Object.hasOwn(patch, "updateTourCompleted")) {
    if (Object.keys(patch).length !== 1 || patch.updateTourCompleted !== APP_VERSION || displayId !== screen.getPrimaryDisplay().id || settings.releaseOnboarding?.version !== APP_VERSION) throw new Error("Ungültiger Update-Tour-Abschluss");
    if (settings.releaseOnboarding.tourPending) settings = saveSettings(app.getPath("userData"), {releaseOnboarding:{version:APP_VERSION,tourPending:false}});
    return {settings:monitorLayout.effective(settings,displayId)};
  }
  if (Object.hasOwn(patch, "panelEnableChange") || Object.hasOwn(patch, "quickLaunchAction")) {
    if (Object.keys(patch).length !== 1) throw new Error("Ungültige Panel-Einstellungen");
    if (Object.hasOwn(patch, "panelEnableChange")) {
      const { id, enabled } = patch.panelEnableChange || {};
      if (!panelTypeExists(id) || typeof enabled !== "boolean") throw new Error("Ungültiger Panel-Typ");
      const disabledPanels = new Set(settings.disabledPanels);
      if (enabled) disabledPanels.delete(id);
      else disabledPanels.add(id);
      settings = saveSettings(app.getPath("userData"), { disabledPanels: [...disabledPanels] });
      if (id === "filesearch") fileSearch.setEnabled(enabled);
      if (id === "terminal" && !enabled) {
        for (const [key, session] of terminalSessions) stopTerminalSession(key, session);
      }
    } else {
      if (settings.disabledPanels.includes("quicklaunch")) throw new Error("Schnellstart ist deaktiviert");
      const quickLaunchEntries = quickLaunch.applyAction(settings.quickLaunchEntries, patch.quickLaunchAction);
      settings = saveSettings(app.getPath("userData"), { quickLaunchEntries });
    }
    broadcast("settings-updated", { settings, panelPreferencesChanged: true });
    return { settings: monitorLayout.effective(settings, displayId) };
  }
  if (Object.hasOwn(patch, "presetAction") && patch.presetAction?.type === "apply-standard") {
    if (Object.keys(patch).length !== 1 || Object.keys(patch.presetAction).length !== 1) throw new Error("Ungültiger Standard-Preset-Auftrag");
    if (pendingWidgetTransfers.size) throw new Error("Panel-Übertragung läuft noch");
    const next = releaseOnboarding.standardPatch(settings);
    backupPresetState(app.getPath("userData"), "apply");
    settings = saveSettings(app.getPath("userData"), next, {replaceDisplayLayouts:true});
    const themeName = resolveThemeName(settings.theme);
    const payload = {settings, theme:loadTheme(themeName), themeName, displays:listDisplays(), presetApplied:true};
    for (const notify of [() => broadcast("settings-updated",payload),scheduleWallpaper,rezoomAllWindows]) {
      try {notify();} catch (error) {appLog.error("preset.standard.refresh",error.message || String(error));}
    }
    return {...payload,settings:monitorLayout.effective(settings,displayId)};
  }
  const profileCommit = Object.hasOwn(patch, "performanceCommit");
  const storeOptions = profileCommit ? { displayId, performanceCommit: patch.performanceCommit } : {};
  if (profileCommit && Object.hasOwn(patch, "presetAction")) throw new Error("Preset und Leistungsprofil getrennt speichern");
  const hasDisplayLayout = Object.prototype.hasOwnProperty.call(patch, "displayLayout");
  const displayLayout = patch.displayLayout;
  if (hasDisplayLayout && (!displayLayout || typeof displayLayout !== "object" || Array.isArray(displayLayout))) {
    throw new Error("Ungültiges Display-Layout");
  }

  if (hasDisplayLayout && Number(displayLayout.layoutRevision || 0) !== Number(settings.presetLayoutRevision || 0)) {
    throw new Error("Layout gehört zu einer älteren Preset-Sitzung; bitte neu laden");
  }
  if (Object.hasOwn(patch, "presetAction")) {
    const action = patch.presetAction;
    if (!action || typeof action !== "object" || !["create", "update", "delete", "apply"].includes(action.type)) throw new Error("Ungültiger Preset-Auftrag");
    const name = typeof action.name === "string" ? action.name.trim().slice(0, 80) : "";
    if (!name) throw new Error("Preset-Name fehlt");
    const preset = settings.presets.find(p => p.name === name);
    if (action.type === "create" ? Boolean(preset) : !preset) throw new Error(action.type === "create" ? "Preset existiert bereits" : "Preset nicht gefunden");
    // Do not race a confirmed panel transfer whose journal may restore older layouts.
    if (["create", "update", "apply"].includes(action.type) && pendingWidgetTransfers.size) throw new Error("Panel-Übertragung läuft noch");
    let next;
    if (action.type === "apply") {
      next = presetModel.apply(settings, preset, screen.getPrimaryDisplay().id, listDisplays(), app.getPath("userData"));
      if (next.theme) next.theme = resolveThemeName(next.theme);
    } else if (action.type === "delete") {
      next = { presets: settings.presets.filter(p => p.name !== name) };
    } else {
      if (Number(action.layout?.layoutRevision || 0) !== Number(settings.presetLayoutRevision || 0)) throw new Error("Layout gehört zu einer älteren Preset-Sitzung; bitte neu laden");
      const snapshot = presetModel.capture(settings, name, displayId, action.layout, listDisplays());
      next = { activePresetName: name, presets: action.type === "create" ? [...settings.presets, snapshot] : settings.presets.map(p => p.name === name ? snapshot : p), displayLayoutPatch: { displayId, layout: snapshot.layout } };
    }
    if (action.type !== "create") backupPresetState(app.getPath("userData"), action.type);
    settings = saveSettings(app.getPath("userData"), next, { replaceDisplayLayouts: action.type === "apply" && Boolean(preset.displayLayouts) });
    const themeName = resolveThemeName(settings.theme);
    const payload = { settings, theme: loadTheme(themeName), themeName, displays: listDisplays(), presetApplied: action.type === "apply" };
    const warnings = [];
    for (const notify of [() => broadcast("settings-updated", payload), ...(payload.presetApplied ? [scheduleWallpaper, rezoomAllWindows] : [])]) {
      try { notify(); } catch (error) { warnings.push(error.message || String(error)); }
    }
    if (warnings.length) payload.warning = `Preset gespeichert, Anzeigeaktualisierung fehlgeschlagen: ${warnings.join("; ")}`;
    return { ...payload, settings: monitorLayout.effective(settings, displayId) };
  }
  const allDisplays = patch.applyLayoutToAllDisplays === true;
  const globalPatch = monitorLayout.scopedPatch(settings, patch, allDisplays ? listDisplays().map(d => d.id) : [displayId]);
  // Resolve the target against the latest settings so another display's changes survive.
  if (Object.hasOwn(globalPatch, "selectWallpaper")) {
    const id = globalPatch.selectWallpaper;
    if (Object.keys(patch).length !== 1 || typeof id !== "string" ||
        (!WALLPAPERS.some(item => item.id === id) && !packRegistry.scene(id))) {
      throw new Error("Unbekannter Hintergrund");
    }
    delete globalPatch.selectWallpaper;
    if (settings.desktopSyncAcrossDisplays === false) {
      globalPatch.displayWallpapers = { ...settings.displayWallpapers, [displayId]: id };
    } else globalPatch.wallpaper = id;
  }
  delete globalPatch.applyLayoutToAllDisplays;
  if (Object.prototype.hasOwnProperty.call(globalPatch, "hardwareSetupPatch")) {
    const { initial, draft } = globalPatch.hardwareSetupPatch || {};
    if (!initial || !draft || typeof initial !== "object" || typeof draft !== "object" || Array.isArray(initial) || Array.isArray(draft)) throw new Error("Invalid hardware setup patch");
    globalPatch.hardwareDashboard = require("./src/panels/hardware-dashboard-options").mergeSetup(settings.hardwareDashboard, initial, draft);
    delete globalPatch.hardwareSetupPatch;
  }
  if (Object.prototype.hasOwnProperty.call(globalPatch, "hardwareSensorMappingPatch")) {
    const { patchMappings } = require("./src/panels/hardware-dashboard-options");
    globalPatch.hardwareDashboard = patchMappings(globalPatch.hardwareDashboard || settings.hardwareDashboard, globalPatch.hardwareSensorMappingPatch);
    delete globalPatch.hardwareSensorMappingPatch;
  }
  if (Object.prototype.hasOwnProperty.call(globalPatch, "hardwareOverviewPatch")) {
    const { normalize } = require("./src/panels/hardware-dashboard-options");
    const current = normalize(globalPatch.hardwareDashboard || settings.hardwareDashboard);
    const incoming = globalPatch.hardwareOverviewPatch;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) throw new Error("Invalid overview patch");
    globalPatch.hardwareDashboard = normalize({ ...current, ...(Object.hasOwn(incoming, "view") ? {view: incoming.view} : {}), ...(Object.hasOwn(incoming, "overviewSlots") ? {overviewSlots: incoming.overviewSlots} : {}), ...(Object.hasOwn(incoming, "overviewTemplate") ? {overviewTemplate: incoming.overviewTemplate} : {}), ...(Object.hasOwn(incoming, "customLayout") ? {customLayout: require("./src/panels/hardware-overview-model").validateLayout(incoming.customLayout)} : {}) });
    delete globalPatch.hardwareOverviewPatch;
  }
  delete globalPatch.displayLayout;
  delete globalPatch.displayLayoutPatch;
  delete globalPatch.displayLayouts; // never replay a renderer's stale full layout map
  delete globalPatch.displayPerformanceProfiles; // never accept a renderer-provided map
  delete globalPatch.performanceCommit; // command consumed via storeOptions, never persisted
  if (Object.hasOwn(globalPatch, "retiredPanelCleanup")) {
    const cleanup = globalPatch.retiredPanelCleanup;
    delete globalPatch.retiredPanelCleanup;
    if (Number(cleanup?.layoutRevision || 0) !== Number(settings.presetLayoutRevision || 0)) throw new Error("Layout gehört zu einer älteren Preset-Sitzung; bitte neu laden");
    const retired = new Set(["sysinfo", "hw", "netstat", "shortcuts"]);
    const ids = Array.isArray(cleanup?.ids) ? cleanup.ids.filter(id => retired.has(id)) : [];
    const next = {};
    for (const [id, entry] of Object.entries(settings.displayLayouts || {})) {
      if (!entry?.layout || !ids.some(key => Object.hasOwn(entry.layout, key))) continue;
      const layout = {...entry.layout};
      for (const key of ids) delete layout[key];
      next[id] = {...entry, layout};
    }
    if (Object.keys(next).length) globalPatch.displayLayouts = next;
  }
  delete globalPatch.desktopCustomizationDirectory; // only set through native folder picker
  delete globalPatch.disabledPanels; // writes go through the per-panel command
  delete globalPatch.quickLaunchEntries; // writes go through the per-entry command
  // Ignore obsolete implicit preset-refresh requests.
  delete globalPatch.refreshStartupPreset;
  delete globalPatch.releaseOnboarding; // release state is main-process owned
  delete globalPatch.activePresetName;
  delete globalPatch.presets; // Preset writes require an explicit presetAction.
  delete globalPatch.applyPreset;
  delete globalPatch.presetLayoutRevision;
  if (Object.prototype.hasOwnProperty.call(globalPatch, "theme")) {
    globalPatch.theme = resolveThemeName(globalPatch.theme);
  }
  const themeName = resolveThemeName(globalPatch.theme || settings.theme || "tron");
  const theme = loadTheme(themeName);
  const displays = listDisplays();
  if (Object.prototype.hasOwnProperty.call(globalPatch, "startWithWindows")) {
    const startWithWindows = process.platform === "win32" && globalPatch.startWithWindows === true;
    globalPatch.startWithWindows = startWithWindows;
  }
  const storePatch = hasDisplayLayout
    ? { ...globalPatch, displayLayoutPatch: { displayId, layout: displayLayout, display: displays.find(d => d.id === displayId) } }
    : globalPatch;
  if (Object.keys(storePatch).length || profileCommit) {
    const persist = () => saveSettings(app.getPath("userData"), storePatch, storeOptions);
    settings = process.platform === "win32" && Object.hasOwn(storePatch, "startWithWindows")
      ? commitLoginSettings({ enabled: storePatch.startWithWindows,
        read: () => Boolean(app.getLoginItemSettings(loginItemOptions(true)).openAtLogin),
        write: value => app.setLoginItemSettings(loginItemOptions(value)), persist })
      : persist();
  } else {
    settings = loadSettings(app.getPath("userData"));
  }
  const warnings = [];
  if (themeStudioStore && [
    "displayWallpapers", "desktopSyncAcrossDisplays", "gridSize", "desktopIconPack",
    "desktopCursorPack", "panelOpacity", "contrastMode"
  ].some((key) => Object.prototype.hasOwnProperty.call(globalPatch, key))) {
    const warning = themeStudioStore.recordActivityWarning("desktop-settings", "display");
    if (warning) warnings.push(warning);
  }
  appLog.info("settings.update", "Einstellungen aktualisiert", {
    theme: settings.theme,
    wallpaper: settings.wallpaper,
  });

  const payload = {
    settings,
    theme,
    themeName,
    displays
  };

  if (Object.hasOwn(globalPatch, "desktopMouseMode") && settings.desktopMouseMode !== "overlay") {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win || win.isDestroyed() || win.__bockisUtilityWindow) continue;
      try { applyFileDragMouseMode(win); } catch (error) { console.warn("desktop mouse mode", error); }
    }
  }

  // Sync appearance to every independent display page (layouts stay per-display).
  try {
    broadcast("settings-updated", payload);
  } catch (error) {
    const warning = `Einstellungen gespeichert, aber die Aktualisierung anderer Fenster ist fehlgeschlagen: ${error.message || String(error)}`;
    appLog.error("settings.broadcast", warning);
    warnings.push(warning);
  }
  if (
    Object.prototype.hasOwnProperty.call(globalPatch, "uiScale")
    || Object.prototype.hasOwnProperty.call(globalPatch, "layoutMode")
  ) {
    try {
      rezoomAllWindows();
    } catch (error) {
      const warning = `Einstellungen gespeichert, aber die Fensterskalierung ist fehlgeschlagen: ${error.message || String(error)}`;
      appLog.error("settings.rezoom", warning);
      warnings.push(warning);
    }
  }
  if (
    Object.prototype.hasOwnProperty.call(globalPatch, "theme")
    || Object.prototype.hasOwnProperty.call(globalPatch, "wallpaper")
    || Object.prototype.hasOwnProperty.call(globalPatch, "displayWallpapers")
    || Object.prototype.hasOwnProperty.call(globalPatch, "gridSize")
    || Object.prototype.hasOwnProperty.call(globalPatch, "windowsWallpaper")
  ) {
    try {
      scheduleWallpaper();
    } catch (error) {
      const warning = `Einstellungen gespeichert, aber der Hintergrund konnte nicht aktualisiert werden: ${error.message || String(error)}`;
      appLog.error("settings.wallpaper", warning);
      warnings.push(warning);
    }
  }
  if (warnings.length) payload.warning = warnings.join(" ");
  return { ...payload, settings: monitorLayout.effective(settings, displayId) };
});

ipcMain.handle("save-display-layout", (event, layout) => {
  requireTrustedWindow(event);
  if (!layout || typeof layout !== "object" || Array.isArray(layout)) {
    throw new Error("Ungültiges Display-Layout");
  }
  const win = getSenderWindow(event);
  const displayId = getWindowDisplayId(win);
  if (Number(layout.layoutRevision || 0) !== Number(settings.presetLayoutRevision || 0)) throw new Error("Layout gehört zu einer älteren Preset-Sitzung; bitte neu laden");
  settings = saveSettings(app.getPath("userData"), {
    displayLayoutPatch: { displayId, layout, display: listDisplays().find(d => d.id === displayId) }
  });
  return true;
});

ipcMain.handle("raise-overlay", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  allowForeground();
  return raiseOverlayWindow(win);
});

ipcMain.handle("transfer-widget", async (event, payload) => {
  requireTrustedWindow(event);
  const transferStore = typeof pendingWidgetTransfers === "undefined"
    ? new Map()
    : pendingWidgetTransfers;
  const { targetDisplayId, widget } = payload || {};
  const nativeGrid = widget?.type === "native-grid-window";
  if (nativeGrid && (process.platform !== "win32" || !payload.confirmReceipt || !nativeGridIdentity(widget.data))) {
    return { ok: false, message: "Ungültiges Windows-Fenster." };
  }
  const target = windows.get(Number(targetDisplayId));
  if (!target || target.isDestroyed()) {
    return { ok: false, message: "目標顯示器不存在" };
  }
  if (widget?.type === "desktop") {
    const meta = listDisplays().find((d) => d.id === Number(targetDisplayId));
    if (!meta?.primary) {
      return { ok: false, message: "系統桌面僅能顯示在主顯示器" };
    }
  }
  if (!payload.confirmReceipt) {
    target.webContents.send("receive-widget", widget);
    target.focus();
    return { ok: true };
  }
  const contents = target.webContents;
  const transferId = crypto.randomUUID();
  const sourceDisplayId = [...windows.entries()]
    .find(([, candidate]) => candidate?.webContents === event.sender)?.[0] || "unknown";
  const journal = typeof getPanelTransferJournal === "function" ? getPanelTransferJournal() : null;
  const panelId = widget?.type === "panel" ? widget.id : "";
  if (panelId && journal) {
    journal.begin({ id: transferId, sourceDisplayId, targetDisplayId, panelId });
  }
  return new Promise((resolve) => {
    let timer;
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      ipcMain.removeListener("widget-transfer-receipt", onReceipt);
      target.removeListener("closed", onClosed);
      resolve(result);
    };
    const onReceipt = (reply, receipt) => {
      if (reply.sender !== contents || reply.senderFrame !== contents.mainFrame || receipt?.transferId !== transferId) return;
      if (typeof receipt.ok !== "boolean") {
        finish({ ok: false, uncertain: true, reason: "invalidReceipt", message: "Ungültige Bestätigung vom Zielbildschirm." });
        return;
      }
      try {
        if (receipt.ok) {
          if (panelId && journal) journal.update(transferId, { status: "target-persisted" });
          if (!nativeGrid) transferStore.set(transferId, {
            source: event.sender,
            target,
            expiresAt: Date.now() + 30000
          });
        }
        if (!receipt.ok && receipt.uncertain !== true && panelId && journal) journal.update(transferId, { status: "canceled" });
      } catch (error) {
        finish({ ok: false, uncertain: true, reason: "journalError", message: error.message || String(error) });
        return;
      }
      finish({
        ok: receipt.ok,
        ...(receipt.ok && { transferId }),
        ...(receipt.uncertain === true && { uncertain: true }),
        ...(typeof receipt.message === "string" && { message: receipt.message }),
        ...(typeof receipt.warning === "string" && { warning: receipt.warning })
      });
    };
    const onClosed = () => finish({ ok: false, uncertain: true, reason: "targetClosed", message: "Zielbildschirm wurde während der Übertragung geschlossen." });
    ipcMain.on("widget-transfer-receipt", onReceipt);
    target.once("closed", onClosed);
    timer = setTimeout(() => {
      try {
        if (panelId && journal) journal.update(transferId, { status: "uncertain" });
      } catch (error) {
        finish({ ok: false, uncertain: true, reason: "journalError", message: error.message || String(error) });
        return;
      }
      finish({ ok: false, uncertain: true, reason: "timeout", message: "Der Zielbildschirm hat die Übertragung nicht rechtzeitig bestätigt." });
    }, 15000);
    try {
      contents.send("receive-widget", widget, transferId);
      if (!nativeGrid) target.focus();
    } catch (error) {
      finish({ ok: false, uncertain: true, message: error.message || String(error) });
    }
  });
});

function showThemeStudio(target) {
  // Compatibility entry point: use the calling monitor's existing Settings UI.
  if (!target || target.isDestroyed() || ![...windows.values()].includes(target)) {
    throw new Error("Monitorfenster nicht verfügbar");
  }
  target.webContents.send("open-monitor-settings", "theme-library");
  target.focus();
  return true;
}

ipcMain.handle("theme-studio-open", (event) => {
  return showThemeStudio(requireTrustedWindow(event));
});

ipcMain.handle("theme-studio-list", (event) => {
  requireTrustedWindow(event);
  const categories = themeStudioStore?.categories?.() || { builtin: [], custom: [] };
  const active = resolveDisplayedThemeName(settings);
  return { themes: listThemes(), builtinThemes: categories.builtin, customThemes: categories.custom, active, configured: resolveThemeName(settings.theme || "tron"),
    preset: "" };
});

ipcMain.handle("theme-studio-load", (event, name) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  if (!listThemes().includes(name)) throw new Error("Theme nicht gefunden");
  return themeStudioStore.load(name);
});

ipcMain.handle("theme-studio-save", (event, payload) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const saved = themeStudioStore.save(payload?.name, payload?.theme);
  broadcast("themes-updated", saved.themes);
  return saved;
});

ipcMain.handle("theme-studio-export", async (event, name) => {
  const win = requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const key = resolveThemeName(name);
  const result = await dialog.showSaveDialog(win, {
    title: "Theme-Paket exportieren",
    defaultPath: `${key}.bockis-theme.json`,
    filters: [{ name: "Bockis Theme-Paket", extensions: ["json"] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  const desktop = {
    wallpaper: settings.wallpaper,
    wallpaperMotion: settings.wallpaperMotion,
    displayWallpapers: settings.displayWallpapers,
    desktopSyncAcrossDisplays: settings.desktopSyncAcrossDisplays,
    gridSize: settings.gridSize,
    desktopIconPack: settings.desktopIconPack,
    desktopCursorPack: settings.desktopCursorPack,
    panelOpacity: settings.panelOpacity,
    contrastMode: settings.contrastMode,
    windowsThemeFeatures: settings.windowsThemeFeatures,
    windowsTaskbarAlignment: settings.windowsTaskbarAlignment,
    windowsTaskbarSize: settings.windowsTaskbarSize
  };
  themeStudioStore.exportPackage(key, result.filePath, desktop);
  return { exported: true, name: key };
});

ipcMain.handle("theme-studio-import", async (event) => {
  const win = requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const result = await dialog.showOpenDialog(win, {
    title: "Theme-Paket importieren",
    properties: ["openFile"],
    filters: [{ name: "Bockis Theme-Paket", extensions: ["json"] }]
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const imported = themeStudioStore.importPackage(result.filePaths[0]);
  broadcast("themes-updated", imported.themes);
  return imported;
});

ipcMain.handle("theme-studio-import-windows-theme", async (event) => {
  const win = requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const result = await dialog.showOpenDialog(win, {
    title: "Windows-Theme-Datei importieren",
    properties: ["openFile"],
    filters: [{ name: "Windows-Theme-Datei", extensions: ["theme"] }]
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const imported = parseWindowsThemeFile(result.filePaths[0]);
  const theme = loadTheme(resolveThemeName(settings.theme || "tron"));
  theme.windowsThemeImport = imported;
  const importedAccent = imported.colors.accent;
  if (importedAccent) {
    theme.colors.r = Number.parseInt(importedAccent.slice(1, 3), 16);
    theme.colors.g = Number.parseInt(importedAccent.slice(3, 5), 16);
    theme.colors.b = Number.parseInt(importedAccent.slice(5, 7), 16);
  }
  if (imported.colors.foreground) {
    theme.colors.text = imported.colors.foreground;
    theme.colors.heading = imported.colors.foreground;
    theme.colors.secondaryText = imported.colors.foreground;
  }
  theme.colors.buttonText = imported.colors.entries?.buttontext || theme.colors.buttonText;
  if (imported.colors.panel || imported.colors.background) {
    theme.colors.black = imported.colors.panel || imported.colors.background;
  }
  if (imported.colors.background) theme.colors.light_black = imported.colors.background;
  if (imported.colors.foreground || imported.colors.background) {
    theme.terminal = {
      ...theme.terminal,
      foreground: imported.colors.foreground || theme.terminal?.foreground,
      background: imported.colors.background || theme.terminal?.background
    };
  }
  themeStudioStore.recordActivity("windows-theme-import", imported.displayName);
  const suggestedName = path.basename(imported.sourceName, path.extname(imported.sourceName))
    .replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "windows_theme";
  return { canceled: false, theme, name: suggestedName, imported };
});

ipcMain.handle("theme-studio-windows-recovery-status", (event) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") return { available: false };
  const backupFile = path.join(app.getPath("userData"), "windows-theme-backup.json");
  return { available: true, ...windowsThemeRegistryStore.inspect(backupFile) };
});

ipcMain.handle("theme-studio-windows-emergency-restore", async (event) => {
  requireTrustedWindow(event);
  if (process.platform !== "win32") return { restored: false, error: "Nur unter Windows verfügbar." };
  const userData = app.getPath("userData");
  const backupFile = path.join(userData, "windows-theme-backup.json");
  const recoveryStatus = windowsThemeRegistryStore.inspect(backupFile);
  let recoveredTransaction = false;
  try {
    if (recoveryStatus.pendingRecovery && recoveryStatus.transactionValid) {
      await windowsThemeRegistryStore.recover(backupFile);
      recoveredTransaction = true;
    }
    const currentSettings = loadSettings(userData);
    const currentFeatures = normalizeFeatures(currentSettings.windowsThemeFeatures);
    const features = Object.fromEntries(Object.keys(FEATURES).map((id) => [id, false]));
    const theme = loadTheme(resolveThemeName(currentSettings.theme || "tron"));
    const restored = await windowsThemeRegistryStore.emergencyRestore(
      backupFile,
      windowsThemeEntries(Object.keys(FEATURES)),
      () => commitWindowsFeatureSettings(
        userData,
        path.join(userData, "windows-theme-state.json"),
        features,
        theme.colors,
        currentSettings,
        currentFeatures
      )
    );
    if (!restored) {
      return {
        restored: false,
        recovered: recoveredTransaction,
        error: recoveredTransaction
          ? "Unterbrochene Transaktion wurde zurückgesetzt; es gibt kein separates Windows-Backup."
          : "Kein gültiges Backup für verwaltete Windows-Werte vorhanden."
      };
    }
    notifyWindowsThemeChange();
    const warning = themeStudioStore?.recordActivityWarning("windows-emergency-restore", "all-managed-values");
    broadcast("settings-updated", {
      settings,
      theme,
      themeName: currentSettings.theme || "tron",
      displays: listDisplays()
    });
    return { restored: true, features, ...(warning && { warning }) };
  } catch (error) {
    return { restored: false, error: error.message || String(error) };
  }
});

ipcMain.handle("theme-studio-create-backup", (event) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const themeName = resolveThemeName(settings.theme || "tron");
  return themeStudioStore.createProfileBackup(themeName, loadTheme(themeName), settings);
});

ipcMain.handle("theme-studio-list-backups", (event) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  return themeStudioStore.listProfileBackups();
});

ipcMain.handle("theme-studio-restore-backup", async (event, id) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const snapshot = themeStudioStore.loadProfileBackup(id);
  let name = snapshot.name;
  const builtInFile = path.join(themesDir, `${name}.json`);
  if (fs.existsSync(builtInFile)) name = `${name}_restored`;
  let suffix = 2;
  while (name !== snapshot.name && listThemes().includes(name)) {
    name = `${snapshot.name}_restored_${suffix++}`;
  }
  const saved = themeStudioStore.save(name, snapshot.theme);
  broadcast("themes-updated", saved.themes);
  const source = snapshot.settings;
  const restoredSettings = {};
  for (const key of [
    "wallpaper", "wallpaperMotion", "displayWallpapers", "desktopSyncAcrossDisplays", "gridSize",
    "desktopIconPack", "desktopCursorPack", "panelOpacity", "contrastMode",
    "windowsThemeFeatures", "windowsTaskbarAlignment", "windowsTaskbarSize", "windowsWallpaper"
  ]) {
    if (source[key] !== undefined) restoredSettings[key] = source[key];
  }
  settings = saveSettings(app.getPath("userData"), { ...restoredSettings, theme: name });
  const warning = themeStudioStore.recordActivityWarning("restore", name);
  const theme = loadTheme(name);
  const payload = { settings, theme, themeName: name, displays: listDisplays(), themeSelectionCommitted: true };
  broadcast("settings-updated", payload);
  scheduleWallpaper();
  const windowsApplied = process.platform === "win32"
    ? Boolean(await syncWindowsThemeSettings(app.getPath("userData"), settings, theme.colors))
    : false;
  return { name, windowsApplied, ...(warning && { warning }) };
});

ipcMain.handle("theme-studio-activity", (event) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  return themeStudioStore.listActivity(50);
});

ipcMain.handle("theme-studio-delete", (event, name) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const names = themeStudioStore.remove(name);
  if (settings.theme === name) {
    settings = saveSettings(app.getPath("userData"), { theme: "tron" });
    broadcast("settings-updated", {
      settings,
      theme: loadTheme("tron"),
      themeName: "tron",
      displays: listDisplays()
    });
  }
  broadcast("themes-updated", names);
  return names;
});

ipcMain.handle("theme-studio-preview", (event, theme) => {
  requireTrustedWindow(event);
  if (!themeStudioStore) throw new Error("Theme Studio ist noch nicht initialisiert");
  const normalized = themeStudioStore.normalizeTheme(theme);
  activeThemePreviewOwnerId = event.sender.id;
  broadcast("theme-preview", normalized);
  return true;
});

ipcMain.handle("theme-studio-preview-reset", (event) => {
  requireTrustedWindow(event);
  // A stale modal must not cancel the preview owned by a different Studio window.
  if (activeThemePreviewOwnerId !== null && activeThemePreviewOwnerId !== event.sender.id) return false;
  activeThemePreviewOwnerId = null;
  broadcast("theme-preview-reset", {});
  return true;
});

ipcMain.handle("theme-studio-activate", (event, name) => {
  requireTrustedWindow(event);
  return activateDesktopTheme(name);
});

function activateDesktopTheme(name) {
  const resolved = resolveThemeName(name);
  if (resolved !== name) throw new Error("Theme nicht gefunden");
  settings = saveSettings(app.getPath("userData"), { theme: resolved });
  activeThemePreviewOwnerId = null;
  const warning = themeStudioStore?.recordActivityWarning("activate", resolved);
  const payload = {
    settings,
    theme: loadTheme(resolved),
    themeName: resolved,
    displays: listDisplays(),
    themeSelectionCommitted: true
  };
  broadcast("settings-updated", payload);
  scheduleWallpaper();
  return warning ? { ...payload, warning } : payload;
}

ipcMain.handle("get-theme", (event, name) => {
  requireTrustedWindow(event);
  return loadTheme(name || settings.theme || "tron");
});

ipcMain.handle("get-app-version", (event) => {
  requireTrustedWindow(event);
  return APP_VERSION;
});

ipcMain.handle("check-for-updates", (event) => {
  requireTrustedWindow(event);
  return checkForUpdates("manual");
});

ipcMain.handle("check-for-startup-updates", (event) => {
  requireTrustedWindow(event);
  return checkForStartupUpdates();
});

ipcMain.handle("get-update-result", (event) => {
  requireTrustedWindow(event);
  return lastUpdateResult;
});

ipcMain.handle("open-latest-release-page", async (event) => {
  requireTrustedWindow(event);
  await shell.openExternal(LATEST_RELEASE_URL);
  return true;
});

ipcMain.handle("open-external", async (event, value) => {
  requireTrustedWindow(event);
  let url;
  try { url = new URL(String(value || "")); } catch { throw Error("Ungültige externe Adresse"); }
  if (url.protocol !== "https:" ||
      !["discord.com", "discordapp.com"].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    throw Error("Externe Adresse nicht freigegeben");
  }
  await shell.openExternal(url.toString());
  return true;
});

ipcMain.handle("install-update", (event) => {
  requireTrustedWindow(event);
  return installUpdate();
});

// Desktop file decorations are metadata: never alter the user's Windows Desktop files.
function customDataDirectory() {
  return settings?.desktopCustomizationDirectory || "";
}
ipcMain.handle("desktop-custom-get", (event) => {
  requireTrustedWindow(event);
  const directory = customDataDirectory();
  const result = desktopCustomStore.load(app.getPath("userData"), directory);
  if (result.data.favorites.length && !Array.isArray(settings.desktopFavorites)) {
    settings = saveSettings(app.getPath("userData"), { desktopFavorites: result.data.favorites.map(restoreDesktopFavorite).filter(Boolean) });
  }
  return { ...result, favorites: settings.desktopFavorites, external: Boolean(directory) };
});
ipcMain.handle("desktop-custom-save", (event, data, revision) => {
  requireTrustedWindow(event);
  if (typeof revision !== "string" || !revision) throw new Error("Desktop-Konfiguration muss vor dem Speichern geladen werden.");
  const result = desktopCustomStore.save(app.getPath("userData"), customDataDirectory(), {
    ...data, favorites: (settings.desktopFavorites || []).map(portableDesktopFavorite)
  }, { expectedRevision: revision });
  return { ...result, external: Boolean(customDataDirectory()) };
});
ipcMain.handle("desktop-custom-change-dir", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const oldDirectory = customDataDirectory();
  const pick = await dialog.showOpenDialog(win, {
    title: "Speicherordner für BOCKIS Desktop-Filter auswählen",
    defaultPath: oldDirectory || app.getPath("documents"),
    properties: ["openDirectory", "createDirectory"]
  });
  if (pick.canceled || !pick.filePaths[0]) return null;
  const directory = path.resolve(pick.filePaths[0]);
  let result = desktopCustomStore.changeDirectory(app.getPath("userData"), oldDirectory, directory);
  if (!result.reused) {
    result = { ...desktopCustomStore.save(app.getPath("userData"), directory, {
      ...result.data, favorites: (settings.desktopFavorites || []).map(portableDesktopFavorite)
    }), reused: false };
  }
  settings = saveSettings(app.getPath("userData"), {
    desktopCustomizationDirectory: directory,
    ...(result.data.favorites.length ? { desktopFavorites: result.data.favorites.map(restoreDesktopFavorite).filter(Boolean) } : {})
  });
  // Direct trusted change of the storage-path setting; not accepted from renderer patches.
  return { ...result, external: true };
});
function portableDesktopFavorite(filePath) {
  const root = String(resolveDesktop() || "").replace(/[\\/]+$/, "");
  const raw = String(filePath || "");
  if (root && raw.toLowerCase().startsWith(`${root.toLowerCase()}\\`)) {
    return `desktop://${raw.slice(root.length + 1).replace(/\\/g, "/")}`;
  }
  if (root && raw.toLowerCase().startsWith(`${root.toLowerCase()}/`)) {
    return `desktop://${raw.slice(root.length + 1).replace(/\\/g, "/")}`;
  }
  return raw;
}
function restoreDesktopFavorite(filePath) {
  const raw = String(filePath || "");
  if (!raw.startsWith("desktop://")) return raw;
  const rel = raw.slice("desktop://".length);
  const segments = rel.split("/");
  if (!segments.length || segments.some((part) => !part || part === "." || part === ".." || part.includes(":") || part.includes("\\"))) return "";
  return path.join(resolveDesktop(), ...segments);
}

ipcMain.handle("desktop-custom-export", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const pick = await dialog.showSaveDialog(win, {
    title: "BOCKIS Desktop-Gestaltung sichern",
    defaultPath: path.join(app.getPath("documents"), "BOCKIS-Desktop-Backup.json"),
    filters: [{ name: "BOCKIS Desktop Backup", extensions: ["json"] }]
  });
  if (pick.canceled || !pick.filePath) return null;
  const { data } = desktopCustomStore.load(app.getPath("userData"), customDataDirectory());
  const payload = { ...data, favorites: Array.isArray(settings.desktopFavorites)
    ? settings.desktopFavorites.map(portableDesktopFavorite) : [] };
  // Save dialog grants the target. Backup includes portable inline icons and favorites.
  const text = JSON.stringify(payload, null, 2);
  if (Buffer.byteLength(text) > desktopCustomStore.MAX_FILE_BYTES) throw new Error("Backup überschreitet 12 MB");
  fs.writeFileSync(pick.filePath, text, "utf8");
  return { file: pick.filePath };
});
ipcMain.handle("desktop-custom-import", async (event, confirmed) => {
  requireTrustedWindow(event);
  if (confirmed !== true) throw new Error("Import erfordert Bestätigung");
  const win = getSenderWindow(event);
  const pick = await dialog.showOpenDialog(win, {
    title: "BOCKIS Desktop-Gestaltung wiederherstellen",
    properties: ["openFile"],
    filters: [{ name: "BOCKIS Desktop Backup", extensions: ["json"] }]
  });
  if (pick.canceled || !pick.filePaths[0]) return null;
  const file = pick.filePaths[0];
  const raw = desktopCustomStore.readFile(file);
  // Validate the complete file before overwriting anything. Only metadata is imported.
  const input = JSON.parse(fs.readFileSync(file, "utf8"));
  const favorites = Array.isArray(input.favorites)
    ? [...new Set(input.favorites.filter((value) => typeof value === "string" && value.length <= 2048).slice(0, 5000)
      .map(restoreDesktopFavorite).filter(Boolean))]
    : null;
  const result = desktopCustomStore.save(app.getPath("userData"), customDataDirectory(), raw);
  if (favorites) settings = saveSettings(app.getPath("userData"), { desktopFavorites: favorites });
  return { ...result, favorites: settings.desktopFavorites || [], external: Boolean(customDataDirectory()) };
});
ipcMain.handle("desktop-custom-save-favorites", (event, favorites) => {
  requireTrustedWindow(event);
  if (!Array.isArray(favorites)) throw new Error("Ungültige Favoriten");
  const clean = [...new Set(favorites.filter((entry) => typeof entry === "string" && entry.trim() && entry.length <= 2048).slice(0, 5000))];
  settings = saveSettings(app.getPath("userData"), { desktopFavorites: clean });
  const directory = customDataDirectory();
  const { data, revision } = desktopCustomStore.load(app.getPath("userData"), directory);
  return desktopCustomStore.save(app.getPath("userData"), directory, {
    ...data, favorites: clean.map(portableDesktopFavorite)
  }, { expectedRevision: revision });
});

ipcMain.handle("desktop-custom-pick-icon", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const pick = await dialog.showOpenDialog(win, {
    title: "Eigenes Kachel-Icon auswählen",
    properties: ["openFile"],
    filters: [{ name: "Icon-Bilder", extensions: ["png", "jpg", "jpeg", "webp", "ico"] }]
  });
  if (pick.canceled || !pick.filePaths[0]) return null;
  const file = pick.filePaths[0];
  const type = ({ ".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp", ".ico": "x-icon" })[path.extname(file).toLowerCase()];
  if (!type || fs.statSync(file).size > desktopCustomStore.ICON_BYTES) throw new Error("Nur PNG/JPEG/WebP/ICO bis 512 KB erlaubt");
  const icon = `data:image/${type};base64,${fs.readFileSync(file).toString("base64")}`;
  if (!desktopCustomStore.safeIcon(icon)) throw new Error("Icon-Datei konnte nicht übernommen werden");
  return { icon, name: path.basename(file) };
});

ipcMain.handle("pick-folder", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const result = await dialog.showOpenDialog(win, {
    title: "Ordner für den Organizer auswählen",
    defaultPath: currentRoot,
    properties: ["openDirectory"]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  currentRoot = result.filePaths[0];
  approvePathRoot(currentRoot);
  return currentRoot;
});

ipcMain.handle("scan", async (event, root) => {
  const target = root || currentRoot;
  requireTrustedWindow(event);
  if (!target) throw new Error("未選擇路徑");
  requireApprovedPath(target);
  if (root) currentRoot = root;
  return scanRoot(target);
});

ipcMain.handle("list-folder", async (event, root, options) => {
  if (!root) throw new Error("未選擇路徑");
  requireTrustedWindow(event);
  const opts = { systemIcons: "fast", ...(options || {}) };
  try {
    return await listFolder(root, opts);
  } catch (error) {
    if (error?.code === "EACCES" || error?.code === "EPERM") {
      return {
        root,
        items: [],
        destFolders: [],
        total: 0,
        readError: `Ordner kann nicht gelesen werden (keine Berechtigung): ${root}`
      };
    }
    throw error;
  }
});

ipcMain.handle("list-drives", async (event) => {
  requireTrustedWindow(event);
  return listDrives();
});

ipcMain.handle("terminal-run", async (event, command, cwd) => {
  requireTrustedWindow(event);
  const text = String(command || "").trim();
  if (!text) return { ok: true, stdout: "", stderr: "", code: 0, cwd: os.homedir() };
  const workingDirectory = typeof cwd === "string" && fs.existsSync(cwd) && fs.statSync(cwd).isDirectory()
    ? cwd
    : os.homedir();
  return new Promise((resolve) => {
    const child = spawn("powershell.exe", [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "RemoteSigned",
      "-Command",
      text
    ], {
      cwd: workingDirectory,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill(), 30000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, stdout, stderr: error.message || "PowerShell konnte nicht gestartet werden", code: 1, cwd: workingDirectory });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, stdout, stderr, code: code ?? 1, cwd: workingDirectory });
    });
  });
});

ipcMain.handle("cancel-widget-transfer", (event, transferId) => {
  requireTrustedWindow(event);
  const id = String(transferId || "");
  const transfer = pendingWidgetTransfers.get(id);
  if (!transfer || transfer.source !== event.sender) return false;
  pendingWidgetTransfers.delete(id);
  if (!transfer.target.isDestroyed()) transfer.target.webContents.send("cancel-widget-transfer", id);
  if (getPanelTransferJournal().get(id)) getPanelTransferJournal().update(id, { status: "canceled" });
  return true;
});

ipcMain.handle("mark-widget-transfer-source-committed", (event, payload) => {
  requireTrustedWindow(event);
  if (typeof getPanelTransferJournal !== "function") return false;
  const id = String(payload?.transferId || "");
  const entry = getPanelTransferJournal().get(id);
  const sourceDisplayId = [...windows.entries()]
    .find(([, candidate]) => candidate?.webContents === event.sender)?.[0];
  if (!entry || String(entry.sourceDisplayId) !== String(sourceDisplayId)) return false;
  getPanelTransferJournal().update(id, { status: "source-committed" });
  return true;
});

ipcMain.handle("complete-widget-transfer", (event, transferId) => {
  requireTrustedWindow(event);
  const id = String(transferId || "");
  const transfer = pendingWidgetTransfers.get(id);
  if (!transfer || transfer.source !== event.sender) return false;
  pendingWidgetTransfers.delete(id);
  if (!transfer.target.isDestroyed()) transfer.target.webContents.send("complete-widget-transfer", id);
  if (getPanelTransferJournal().get(id)) getPanelTransferJournal().update(id, { status: "completed" });
  return true;
});

ipcMain.handle("recover-widget-transfer-result", (event, payload) => {
  requireTrustedWindow(event);
  const id = String(payload?.transferId || "");
  const entry = getPanelTransferJournal().get(id);
  if (!entry || String(entry.targetDisplayId) !== String(getWindowDisplayId(getSenderWindow(event)))) return false;
  if (payload?.ok) getPanelTransferJournal().update(id, { status: "recovered" });
  return Boolean(payload?.ok);
});
function findOpenSsh() {
  const candidates = [
    path.join(process.env.SystemRoot || "C:\\Windows", "System32", "OpenSSH", "ssh.exe"),
    path.join(process.env.SystemRoot || "C:\\Windows", "ssh.exe")
  ];
  const local = candidates.find((candidate) => fs.existsSync(candidate));
  if (local) return local;
  return findExecutable("ssh.exe");
}

function validateSshOptions(options = {}) {
  const host = String(options.host || "").trim();
  const user = String(options.user || "").trim();
  const port = Number(options.port || 22);
  const identityFile = String(options.identityFile || "").trim();
  if (!host || host.length > 253 || /[\r\n\t]/.test(host)) throw new Error("SSH-Ziel ist ungültig");
  if (!user || user.length > 100 || /[\s\r\n@]/.test(user)) throw new Error("SSH-Benutzer ist ungültig");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SSH-Port ist ungültig");
  if (identityFile && (!path.isAbsolute(identityFile) || !fs.existsSync(identityFile) || !fs.statSync(identityFile).isFile())) {
    throw new Error("SSH-Schlüsseldatei wurde nicht gefunden");
  }
  return { host, user, port, identityFile };
}

ipcMain.handle("terminal-create", (event, paneId, cwd, shellType, options = {}) => {
  const win = requireTrustedWindow(event);
  if (quitting) throw new Error("Die Anwendung wird bereits beendet");
  if (settings.disabledPanels.includes("terminal")) throw new Error("Terminal ist deaktiviert");
  if (!nodePty) throw new Error("ConPTY ist nicht verfügbar. Bitte node-pty für Electron rebuilden.");
  const key = `${win.id}:${String(paneId || "default")}`;
  stopTerminalSession(key, terminalSessions.get(key));
  const workingDirectory = typeof cwd === "string" && fs.existsSync(cwd) && fs.statSync(cwd).isDirectory()
    ? cwd
    : os.homedir();
  const selectedShell = shellType === "cmd" ? "cmd" : shellType === "ssh" ? "ssh" : "powershell";
  const sshPath = selectedShell === "ssh" ? findOpenSsh() : "";
  if (selectedShell === "ssh" && !sshPath) throw new Error("OpenSSH (ssh.exe) wurde nicht gefunden");
  const sshOptions = selectedShell === "ssh" ? validateSshOptions(options) : null;
  const shell = selectedShell === "cmd"
    ? (process.env.ComSpec || path.join(process.env.SystemRoot || "C:\\Windows", "System32", "cmd.exe"))
    : selectedShell === "ssh"
      ? sshPath
    : path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const shellArgs = selectedShell === "cmd"
    ? []
    : selectedShell === "ssh"
      ? [
        "-p", String(sshOptions.port),
        ...(sshOptions.identityFile ? ["-i", sshOptions.identityFile] : []),
        `${sshOptions.user}@${sshOptions.host}`
      ]
      : ["-NoLogo", "-NoProfile", "-ExecutionPolicy", "RemoteSigned"];
  const session = nodePty.spawn(shell, shellArgs, {
    cwd: workingDirectory,
    name: "xterm-256color",
    cols: 120,
    rows: 32,
    useConpty: true,
    backend: "conpty",
    env: { ...process.env, TERM: "xterm-256color", EDEX_SHELL: selectedShell }
  });
  terminalSessions.set(key, session);
  terminalSessionShells.set(key, selectedShell);
  appLog.info("terminal.create", "Terminal-Sitzung gestartet", {
    paneId,
    shell: selectedShell,
    cwd: workingDirectory,
    sshHost: sshOptions?.host || ""
  });
  let lastCwd = workingDirectory;
  let promptBuffer = "";
  const sendData = (data) => {
    if (terminalSessions.get(key) !== session || win.isDestroyed()) return;
    let suppressTerminalData = false;
    promptBuffer = `${promptBuffer}${String(data || "")}`.slice(-8192);
    const cleanPromptBuffer = promptBuffer.replace(/\x1b(?:\[[0-?]*[ -\/]*[@-~]|\][^\x07]*(?:\x07|\x1b\\))/g, "");
    const promptMatches = selectedShell === "cmd"
      ? [...cleanPromptBuffer.matchAll(/(?:^|\r?\n)([A-Za-z]:\\[^\r\n>]*|\\\\[^\r\n>]+)>[ \t]*/g)]
      : selectedShell === "powershell"
        ? [...cleanPromptBuffer.matchAll(/(?:^|\r?\n)PS[ \t]+([^\r\n>]+)>[ \t]*/g)]
        : selectedShell === "ssh"
          ? [...cleanPromptBuffer.matchAll(/(?:^|\r?\n)[^@\r\n]+@[^:\r\n]+:([~\/][^\r\n$#>]*?)[ \t]*[#$>][ \t]*/g)]
          : [];
    const promptMatch = promptMatches[promptMatches.length - 1];
    if (promptMatch) {
      const nextCwd = String(promptMatch[1] || "").trim();
      if (nextCwd && nextCwd !== lastCwd && (selectedShell === "ssh" || fs.existsSync(nextCwd))) {
        lastCwd = nextCwd;
        if (!win.isDestroyed()) win.webContents.send("terminal-cwd", { paneId, cwd: nextCwd });
      }
    }
    const pending = remoteListingRequests.get(key);
    if (pending) {
      suppressTerminalData = true;
      pending.buffer = `${pending.buffer}${String(data || "")}`.slice(-30000);
      const begin = pending.buffer.lastIndexOf(pending.begin);
      const end = pending.buffer.indexOf(pending.end, begin + pending.begin.length);
      if (begin >= 0 && end >= 0) {
        const body = pending.buffer.slice(begin + pending.begin.length, end)
          .replace(/\x1b(?:\[[0-?]*[ -\/]*[@-~]|\][^\x07]*(?:\x07|\x1b\\))/g, "")
          .replace(/\r/g, "");
        let items = body.split("\n")
          .map((line) => {
            const tabParts = line.split("\t");
            if (tabParts.length >= 3) return tabParts;
            const match = line.match(/^\s*([df])\s+(\d+)\s+(.+?)\s*$/);
            return match ? [match[1], match[2], match[3]] : [];
          })
          .filter((parts) => parts.length >= 3 && (parts[0] === "d" || parts[0] === "f"))
        if (!items.length) {
          const fallback = [...body.matchAll(/(?:^|\n)\s*([df])\s+(\d+)\s+([^\r\n]+?)(?=\r?$)/gm)];
          items = fallback.map((match) => [match[1], match[2], match[3].trim()]);
        }
        items = items.map(([kind, size, name]) => ({
            name,
            displayName: name,
            path: `${pending.root.replace(/\/+$/, "")}/${name}`,
            isDirectory: kind === "d",
            sizeLabel: kind === "d" ? "Ordner" : `${Number(size) || 0} B`
          }));
        appLog.info("terminal.remote-list", "SSH-Verzeichnis gelesen", {
          paneId,
          root: pending.root,
          itemCount: items.length
        });
        clearTimeout(pending.timer);
        pending.resolve({ root: pending.root, items });
        remoteListingRequests.delete(key);
        const visibleData = `${pending.buffer.slice(0, begin)}${pending.buffer.slice(end + pending.end.length)}`;
        if (!win.isDestroyed() && visibleData) {
          win.webContents.send("terminal-data", { paneId, data: visibleData });
        }
      }
    }
    if (!suppressTerminalData && !win.isDestroyed()) {
      win.webContents.send("terminal-data", { paneId, data });
    }
  };
  session.onData(sendData);
  session.onExit(({ exitCode }) => {
    terminalSessionStopping.delete(session);
    if (terminalSessions.get(key) !== session) return;
    terminalSessions.delete(key);
    terminalSessionShells.delete(key);
    const pending = remoteListingRequests.get(key);
    if (pending) {
      clearTimeout(pending.timer);
      remoteListingRequests.delete(key);
      pending.resolve({ root: pending.root, items: [], error: "SSH-Sitzung wurde beendet" });
    }
    if (!win.isDestroyed()) win.webContents.send("terminal-exit", { paneId, exitCode: exitCode ?? 1 });
  });
  return { ok: true, paneId, cwd: workingDirectory };
});
ipcMain.on("terminal-cd", (event, paneId, target) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const key = `${win?.id}:${String(paneId || "default")}`;
  const session = terminalSessions.get(key);
  if (!session || typeof target !== "string") return;
  const selectedShell = terminalSessionShells.get(key) || "powershell";
  if (selectedShell === "ssh") {
    session.write(`cd -- ${remotePathExpression(target)}\r`);
    return;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) return;
  if (selectedShell === "cmd") {
    session.write(`cd /d "${target.replace(/"/g, "")}"\r`);
    return;
  }
  const escaped = escapePsLiteral(target);
  session.write(`Set-Location -LiteralPath '${escaped}'\r`);
});
ipcMain.handle("terminal-list-remote", (event, paneId, target) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const pane = String(paneId || "default");
  const exactKey = `${win?.id}:${pane}`;
  let key = exactKey;
  let session = terminalSessions.get(key);
  if (!session || terminalSessionShells.get(key) !== "ssh") {
    const candidates = [...terminalSessions.keys()]
      .filter((candidate) => candidate.endsWith(`:${pane}`))
      .filter((candidate) => terminalSessionShells.get(candidate) === "ssh");
    if (candidates.length === 1) {
      key = candidates[0];
      session = terminalSessions.get(key);
    }
  }
  if (!session || terminalSessionShells.get(key) !== "ssh") {
    const sshCandidates = [...terminalSessions.keys()]
      .filter((candidate) => terminalSessionShells.get(candidate) === "ssh");
    if (sshCandidates.length === 1) {
      key = sshCandidates[0];
      session = terminalSessions.get(key);
    }
  }
  if (!session || terminalSessionShells.get(key) !== "ssh") {
    throw new Error("Keine aktive SSH-Sitzung");
  }
  const root = typeof target === "string" && target ? target : ".";
  const token = `__EDEX_REMOTE_${Date.now()}_${Math.random().toString(36).slice(2, 8)}__`;
  const begin = `${token}_BEGIN`;
  const end = `${token}_END`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const pending = remoteListingRequests.get(key);
      if (pending?.token === token) {
        remoteListingRequests.delete(key);
        if (!win.isDestroyed() && pending.buffer) {
          win.webContents.send("terminal-data", { paneId, data: pending.buffer });
        }
      }
      resolve({ root, items: [], error: "SSH-Verzeichnis konnte nicht gelesen werden" });
    }, 10000);
    remoteListingRequests.set(key, { token, begin, end, root, buffer: "", timer, resolve });
    const targetExpression = remotePathExpression(root);
    session.write(`cd -- ${targetExpression} 2>/dev/null && { printf '\\n${begin}\\n'; for item in ./* ./.[!.]* ./..?*; do [ -e "$item" ] || continue; if [ -d "$item" ]; then kind=d; else kind=f; fi; size=$(wc -c < "$item" 2>/dev/null || echo 0); name=\${item##*/}; printf '%s\\t%s\\t%s\\n' "$kind" "$size" "$name"; done; } || printf '\\n${begin}\\n'; printf '${end}\\n'\r`);
  });
});
ipcMain.handle("terminal-admin", (event, cwd) => {
  requireTrustedWindow(event);
  const workingDirectory = typeof cwd === "string" && fs.existsSync(cwd) && fs.statSync(cwd).isDirectory()
    ? cwd
    : os.homedir();
  const escaped = escapePsLiteral(workingDirectory);
  const child = spawn("powershell.exe", [
    "-NoLogo",
    "-NoProfile",
    "-Command",
    `Start-Process -FilePath powershell.exe -Verb RunAs -WorkingDirectory '${escaped}'`
  ], { windowsHide: true, stdio: "ignore", detached: true });
  child.unref();
  return { ok: true };
});
ipcMain.on("terminal-input", (event, paneId, data) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const session = terminalSessions.get(`${win?.id}:${String(paneId || "default")}`);
  if (session && typeof data === "string") session.write(data);
});
ipcMain.on("terminal-resize", (event, paneId, cols, rows) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const session = terminalSessions.get(`${win?.id}:${String(paneId || "default")}`);
  if (!session) return;
  const nextCols = Math.max(20, Math.min(240, Number(cols) || 100));
  const nextRows = Math.max(5, Math.min(100, Number(rows) || 30));
  session.resize(nextCols, nextRows);
});
ipcMain.on("terminal-close", (event, paneId) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const key = `${win?.id}:${String(paneId || "default")}`;
  const session = terminalSessions.get(key);
  stopTerminalSession(key, session);
});
ipcMain.handle("search-files", async (event, query, limit) => {
  requireTrustedWindow(event);
  fileSearch.ensureIndex();
  return fileSearch.search(query, limit);
});
ipcMain.handle("search-status", (event) => {
  requireTrustedWindow(event);
  fileSearch.ensureIndex();
  return fileSearch.status();
});
ipcMain.handle("search-rebuild", async (event) => {
  requireTrustedWindow(event);
  return fileSearch.rebuild();
});
ipcMain.handle("pick-search-root", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const result = await dialog.showOpenDialog(win, {
    title: "Ordner oder Netzlaufwerk für die Suche auswählen",
    properties: ["openDirectory"]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  return result.filePaths[0];
});
ipcMain.handle("add-search-root", async (event, target) => {
  requireTrustedWindow(event);
  if (settings.disabledPanels.includes("filesearch")) return fileSearch.status();
  const normalized = fileSearch.normalizeRoot(target);
  const roots = fileSearch.addRoot(normalized);
  const ok = await fileSearch.pathReachable(normalized);
  if (!ok) {
    fileSearch.removeRoot(normalized);
    throw new Error("無法存取此路徑，請確認本機或局域網磁碟已連線");
  }
  settings = saveSettings(app.getPath("userData"), { searchRoots: roots });
  fileSearch.configure({ roots, includeLocal: settings.searchLocalDrives !== false });
  fileSearch.rebuild().catch((err) => console.error("file-search", err));
  return { roots, ...fileSearch.status() };
});
ipcMain.handle("remove-search-root", async (event, target) => {
  requireTrustedWindow(event);
  if (settings.disabledPanels.includes("filesearch")) return fileSearch.status();
  const roots = fileSearch.removeRoot(target);
  settings = saveSettings(app.getPath("userData"), { searchRoots: roots });
  fileSearch.configure({ roots, includeLocal: settings.searchLocalDrives !== false });
  fileSearch.rebuild().catch((err) => console.error("file-search", err));
  return { roots, ...fileSearch.status() };
});
ipcMain.handle("set-search-local", async (event, enabled) => {
  requireTrustedWindow(event);
  if (settings.disabledPanels.includes("filesearch")) return fileSearch.status();
  settings = saveSettings(app.getPath("userData"), { searchLocalDrives: Boolean(enabled) });
  fileSearch.configure({
    roots: settings.searchRoots || [],
    includeLocal: settings.searchLocalDrives !== false
  });
  fileSearch.rebuild().catch((err) => console.error("file-search", err));
  return fileSearch.status();
});
ipcMain.handle("reveal-path", async (event, target) => {
  requireTrustedWindow(event);
  if (!target) return false;
  shell.showItemInFolder(String(target));
  return true;
});

ipcMain.handle("plan", async (event, scan, options) => {
  requireTrustedWindow(event);
  requireApprovedPath(scan?.root);
  return buildPlan(scan, options);
});

ipcMain.handle("organize", async (event, scan, options) => {
  requireTrustedWindow(event);
  requireApprovedPath(scan?.root);
  return executePlan(scan, options, journalPath());
});

ipcMain.handle("undo", async (event) => {
  requireTrustedWindow(event);
  return undoLast(journalPath());
});

ipcMain.handle("import-files", async (event, destDir, sources) => {
  requireTrustedWindow(event);
  requireApprovedPath(destDir);
  if (!Array.isArray(sources)) throw new Error("Quellpfade müssen aus einer Dateiauswahl stammen");
  return importFiles(destDir, sources);
});

ipcMain.handle("read-file-preview", async (event, target) => {
  requireTrustedWindow(event);
  requireApprovedPath(target);
  return require("./lib/file-preview").readFilePreview(target);
});

ipcMain.handle("read-file-properties", async (event, target) => {
  requireTrustedWindow(event);
  const file = requireApprovedPath(target);
  const stat = await fs.promises.stat(file);
  return {
    isDirectory: stat.isDirectory(),
    size: stat.isFile() ? stat.size : null,
    created: stat.birthtimeMs,
    modified: stat.mtimeMs,
    targetPath: /\.lnk$/i.test(file) ? clipboardFiles.resolveShortcutTarget(file) : ""
  };
});

ipcMain.handle("get-calendar-notes", (event) => {
  requireTrustedWindow(event);
  return loadNotes(app.getPath("userData"));
});
ipcMain.handle("add-calendar-note", (event, dateKey, text) => {
  requireTrustedWindow(event);
  return addNote(app.getPath("userData"), dateKey, text);
});
ipcMain.handle("update-calendar-note", (event, dateKey, id, text) => {
  requireTrustedWindow(event);
  return updateNote(app.getPath("userData"), dateKey, id, text);
});
ipcMain.handle("remove-calendar-note", (event, dateKey, id) => {
  requireTrustedWindow(event);
  return removeNote(app.getPath("userData"), dateKey, id);
});
ipcMain.handle("copy-text", (event, text) => {
  requireTrustedWindow(event);
  clipboard.writeText(String(text || ""));
  return true;
});

ipcMain.handle("clipboard-write-files", (event, paths) => {
  requireTrustedWindow(event);
  return clipboardFiles.writeFiles(paths || []);
});
ipcMain.handle("clipboard-read-files", (event) => {
  requireTrustedWindow(event);
  return clipboardFiles.readFiles();
});

ipcMain.handle("prepare-file-drag", async (event) => {
  const win = requireTrustedWindow(event);
  try {
    return Boolean(await prepareWindowForFileDrag(win));
  } catch (err) {
    console.error("prepare-file-drag", err);
    return false;
  }
});

ipcMain.on("cancel-file-drag-prepare", (event) => {
  const win = requireTrustedWindow(event);
  cancelPreparedFileDrag(win);
});

/** Official Electron startDrag — must run inside Chromium dragstart (sendSync). */
ipcMain.on("start-file-drag-electron", (event, paths) => {
  const win = requireTrustedWindow(event);
  // Expand .lnk → real targets (WeChat/IM often reject shortcut files).
  const files = clipboardFiles.normalizeDragPaths(paths || []);
  if (!files.length) {
    event.returnValue = false;
    return;
  }
  fileDragArmed = true;
  fileDragInFlight = true;
  try {
    if (win && !win.isDestroyed()) {
      prepareWindowForFileDragSync(win);
      // In-flight: click-through + HWND_BOTTOM so Explorer/WeChat receive DragEnter.
      // (ignore=false here covers the whole display and blocks Explorer drops.)
      applyFileDragMouseMode(win);
    }
    const iconPath = ensureDragIconPath();
    let icon = iconPath || dragIcon;
    // startDrag blocks until the user drops or cancels.
    if (files.length === 1) event.sender.startDrag({ file: files[0], icon });
    else event.sender.startDrag({ files, icon });
    event.returnValue = true;
  } catch (err) {
    console.error("start-file-drag-electron", err);
    event.returnValue = false;
  } finally {
    fileDragInFlight = false;
    fileDragArmed = false;
    if (win && !win.isDestroyed()) {
      restoreWindowAfterFileDrag(win);
      applyFileDragMouseMode(win);
    }
  }
});

/** OLE file drag — primary path for overlay → Explorer / other apps. */
ipcMain.handle("start-file-drag", async (event, paths) => {
  const win = requireTrustedWindow(event);
  const files = clipboardFiles.normalizeDragPaths(paths || []);
  if (!files.length) {
    return { ok: false, message: "沒有可拖放的檔案" };
  }
  fileDragArmed = true;
  fileDragInFlight = false;
  try {
    if (win && !win.isDestroyed()) {
      prepareWindowForFileDragSync(win);
      win.setBackgroundColor("#01000000");
      // Armed: ignore=false so GetAsyncKeyState still sees LBUTTON.
      applyFileDragMouseMode(win);
    }
    const ole = await startOleFileDrag(files, {
      onArmed: () => {
        // Daemon confirmed LBUTTON — now click-through so Explorer/WeChat get DragEnter.
        fileDragInFlight = true;
        if (win && !win.isDestroyed()) applyFileDragMouseMode(win);
      }
    });
    return {
      ok: Boolean(ole.ok),
      message: ole.message || (ole.ok ? "拖放完成" : "拖放失敗"),
      via: "ole"
    };
  } catch (err) {
    console.error("start-file-drag", err);
    return { ok: false, message: err.message || "拖放失敗" };
  } finally {
    fileDragInFlight = false;
    fileDragArmed = false;
    if (win && !win.isDestroyed()) {
      restoreWindowAfterFileDrag(win);
      applyFileDragMouseMode(win);
    }
  }
});

ipcMain.handle("list-desktop-shortcuts", (event, options) => {
  requireTrustedWindow(event);
  return listDesktopShortcuts(resolveDesktop(), options || { decorate: "fast" });
});
ipcMain.handle("list-desktop-files", async (event) => {
  requireTrustedWindow(event);
  const dir = resolveDesktop();
  if (!dir) return { items: [], total: 0, root: "" };
  const listing = await listFolder(dir, { systemIcons: "fast" });
  // Attach .lnk targets (sync, no PowerShell) for OS drag / WeChat drops / Ctrl+dblclick tabs.
  for (const item of listing.items || []) {
    if (!item?.path || !/\.lnk$/i.test(item.path)) continue;
    const target = clipboardFiles.resolveShortcutTarget(item.path);
    if (!target) continue;
    item.targetPath = target;
    try {
      item.targetIsDirectory = fs.statSync(target).isDirectory();
    } catch {
      item.targetIsDirectory = false;
    }
  }
  return listing;
});
ipcMain.handle("get-file-tags", (event) => {
  requireTrustedWindow(event);
  return fileOps.MACOS_TAGS.map((tag) => ({ ...tag }));
});

ipcMain.handle("create-folder", async (event, parent, folderName) => {
  requireTrustedWindow(event);
  requireApprovedPath(parent);
  return fileOps.createFolder(parent, folderName);
});
ipcMain.handle("rename-item", async (event, target, name) => {
  requireTrustedWindow(event);
  requireApprovedPath(target);
  return fileOps.renameItem(target, name);
});
ipcMain.handle("trash-item", async (event, target) => {
  const win = requireTrustedWindow(event);
  requireApprovedPath(target);
  return fileOps.trashItem(target, win, settings?.locale || "de");
});
ipcMain.handle("set-item-tags", async (event, target, tags) => {
  requireTrustedWindow(event);
  requireApprovedPath(target);
  const next = await fileOps.writeTags(target, tags);
  return { ok: true, tags: next, path: target };
});

function explorerExe() {
  return path.join(process.env.SystemRoot || "C:\\Windows", "explorer.exe");
}

/** Fallback open when shell.openPath fails (rare Unicode / association edge cases). */
function invokeItem(targetPath) {
  const literal = escapePsLiteral(targetPath);
  return new Promise((resolve) => {
    const child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-STA",
        "-WindowStyle",
        "Hidden",
        "-Command",
        `[Console]::OutputEncoding = [Text.Encoding]::UTF8; Invoke-Item -LiteralPath '${literal}'`
      ],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }
    );
    let err = "";
    child.stderr.on("data", (chunk) => {
      err += String(chunk);
    });
    child.on("exit", (code) => {
      resolve({ ok: code === 0, message: err.trim() });
    });
    child.on("error", (e) => {
      resolve({ ok: false, message: e.message || "Invoke-Item failed" });
    });
  });
}

function pinAllOverlaysBottom({ blur = true } = {}) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win || win.isDestroyed() || win.__bockisUtilityWindow) continue;
    // blur() while the cursor is over the taskbar fights Explorer and can freeze the UI.
    if (blur) {
      try {
        win.blur();
      } catch {
        // ignore
      }
    }
    pinWindowBottom(win, { force: true }).catch(() => {});
  }
}

/** Soft re-pin (no blur) — safe for dock keepalive while hovering the taskbar. */
ipcMain.handle("pin-overlays-bottom", (event, opts = {}) => {
  requireTrustedWindow(event);
  pinAllOverlaysBottom({ blur: opts?.blur !== false && opts?.soft !== true });
  return { ok: true };
});

ipcMain.handle("pin-overlays-bottom-soft", (event) => {
  requireTrustedWindow(event);
  pinAllOverlaysBottom({ blur: false });
  return { ok: true };
});

ipcMain.handle("open-path", async (event, target) => {
  requireTrustedWindow(event);
  if (!target) return { ok: false, message: "空路徑" };
  const value = String(target).trim();
  if (!value) return { ok: false, message: "空路徑" };
  fileDragArmed = false;
  fileDragInFlight = false;
  allowForeground();
  const win = getSenderWindow(event);
  // Click raised the overlay in z-order — pin every display back to HWND_BOTTOM
  // and, only in legacy overlay mode, temporary click-through.
  pinAllOverlaysBottom();
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w || w.isDestroyed() || w.__bockisUtilityWindow) continue;
    try {
      w.setIgnoreMouseEvents(settings?.desktopMouseMode === "overlay", { forward: true });
    } catch {
      // ignore
    }
  }
  console.log("[edex] open-path", value);
  try {
    if (/^shell:/i.test(value) || value.includes("::{") || value.startsWith("::")) {
      spawn(explorerExe(), [value], { detached: true, stdio: "ignore" }).unref();
      setTimeout(() => {
        allowForeground();
        pinAllOverlaysBottom();
      }, 200);
      return { ok: true, path: value };
    }
    const resolved = path.resolve(value);
    if (!fs.existsSync(resolved)) {
      return { ok: false, message: `路徑不存在：${resolved}`, path: resolved };
    }
    let explorerPath = fs.statSync(resolved).isDirectory() ? resolved : "";
    // Let Windows open the original link, which carries its arguments and working directory.
    let shellErr = "";
    try {
      shellErr = await shell.openPath(resolved);
    } catch (e) {
      shellErr = e?.message || "shell.openPath failed";
    }
    if (shellErr) {
      const invoked = await invokeItem(resolved);
      if (!invoked.ok) {
        console.error("open-path fallback", shellErr || invoked.message);
        return { ok: false, message: shellErr || invoked.message || "開啟失敗", path: resolved };
      }
    }
    allowForeground();
    pinAllOverlaysBottom();
    if (!explorerPath && /\.lnk$/i.test(resolved)) {
      const destination = clipboardFiles.resolveShortcutTarget(resolved);
      try {
        if (destination && fs.statSync(destination).isDirectory()) explorerPath = destination;
      } catch { /* The shell may resolve links to targets the file system cannot stat. */ }
    }
    // Raise Explorer in background via warm z-order daemon (does not block open).
    if (explorerPath) {
      raiseExplorerPath(explorerPath).catch(() => {});
      setTimeout(() => {
        allowForeground();
        pinAllOverlaysBottom();
      }, 280);
    }
    console.log("[edex] open-path ok", resolved, explorerPath ? "(dir)" : "(file)");
    return { ok: true, path: resolved, isDirectory: Boolean(explorerPath) };
  } catch (err) {
    console.error("open-path", err);
    return { ok: false, message: err.message || "開啟失敗" };
  } finally {
    setTimeout(() => {
      pinAllOverlaysBottom();
      if (fileDragInFlight || isFileDragActive() || fileDragArmed) {
        if (win && !win.isDestroyed()) applyFileDragMouseMode(win);
        return;
      }
      // open-path temporarily makes every overlay click-through so Explorer
      // can take focus. Restore hit-testing afterwards for the next click.
      for (const overlay of BrowserWindow.getAllWindows()) {
        if (!overlay || overlay.isDestroyed() || overlay.__bockisUtilityWindow) continue;
        try {
          overlay.setIgnoreMouseEvents(false, { forward: true });
        } catch {
          // ignore destroyed windows during shutdown
        }
      }
    }, 400);
  }
});

ipcMain.handle("pick-quick-launch-path", async (event, directory) => {
  const win = requireTrustedWindow(event);
  if (settings.disabledPanels.includes("quicklaunch")) return null;
  const result = await dialog.showOpenDialog(win, {
    title: systemText("Schnellstartziel auswählen", "Choose a quick launch target", "選擇快速啟動目標"),
    properties: [directory === true ? "openDirectory" : "openFile"]
  });
  return result.canceled ? null : result.filePaths[0] || null;
});

ipcMain.handle("open-quick-launch-link", async (event, id) => {
  requireTrustedWindow(event);
  if (settings.disabledPanels.includes("quicklaunch")) return;
  const entry = settings.quickLaunchEntries.find(item => item.id === id && item.kind === "url");
  if (entry) await shell.openExternal(entry.target);
});

ipcMain.handle("pick-program", async (event) => {
  requireTrustedWindow(event);
  const win = getSenderWindow(event);
  const result = await dialog.showOpenDialog(win, {
    title: "Programm zum Einbetten auswählen",
    properties: ["openFile"],
    filters: [
      { name: systemText("Programm/Verknüpfung", "Program/shortcut", "程式／捷徑"), extensions: ["exe", "lnk", "bat", "cmd", "msc"] },
      { name: systemText("Alle Dateien", "All files", "所有檔案"), extensions: ["*"] }
    ]
  });
  if (result.canceled || !result.filePaths?.[0]) return null;
  const filePath = result.filePaths[0];
  const resolved = await win32Embed.resolveShortcut(filePath);
  return {
    path: filePath,
    targetPath: resolved.path || filePath,
    name: path.basename(filePath, path.extname(filePath)),
    args: resolved.args || ""
  };

});

ipcMain.handle("open-in-vscode", async (event, target) => {
  requireTrustedWindow(event);
  const value = String(target || "").trim();
  if (!value) return { ok: false, message: "Kein Pfad angegeben" };
  const resolved = path.resolve(value);
  if (!fs.existsSync(resolved)) {
    return { ok: false, message: `Pfad nicht gefunden: ${resolved}` };
  }

  const executable = process.platform === "win32" ? findVsCodeExecutable() : "code";
  if (!executable) {
    return { ok: false, message: "Microsoft Visual Studio Code wurde nicht gefunden. Bitte prüfe die Installation oder den PATH." };
  }
  return new Promise((resolve) => {
    const child = spawn(executable, ["--reuse-window", resolved], {
      detached: true,
      stdio: "ignore",
      windowsHide: true
    });
    child.once("error", (error) => {
      resolve({
        ok: false,
        message: error.code === "ENOENT"
          ? "Microsoft Visual Studio Code wurde nicht gefunden. Bitte prüfe die Installation oder den PATH."
          : error.message || "VS Code konnte nicht gestartet werden"
      });
    });
    child.once("spawn", () => {
      child.unref();
      resolve({ ok: true, path: resolved });
    });
  });
});

ipcMain.handle("get-taskbar-metrics", async (event) => {
  const win = requireTrustedWindow(event);
  const display = findDisplay(getWindowDisplayId(win));
  try {
    return await taskbarDock.getTaskbarMetricsForWindow(win, display);
  } catch (err) {
    console.error("get-taskbar-metrics", err);
    return null;
  }
});

ipcMain.handle("list-taskbar-pinned", async (event) => {
  requireTrustedWindow(event);
  try {
    const items = await taskbarDock.listTaskbarPinnedApps();
    console.log("list-taskbar-pinned", {
      directory: taskbarDock.taskbarPinsDir(),
      files: taskbarDock.countTaskbarPinsSync(),
      items: items.length
    });
    return { items, error: "" };
  } catch (err) {
    console.error("list-taskbar-pinned", err);
    return { items: [], error: err?.message || String(err) };
  }
});

ipcMain.handle("list-autostart-items", async (event) => {
  requireTrustedWindow(event);
  try {
    return { items: await listAutostartItems() };
  } catch (err) {
    console.error("list-autostart-items", err);
    return { items: [] };
  }
});

ipcMain.handle("get-path-icon", async (event, target) => {
  requireTrustedWindow(event);
  const dataUrl = await taskbarDock.iconForPath(target);
  return { dataUrl: dataUrl || "" };
});

ipcMain.handle("list-pinned-programs", async (event) => {
  requireTrustedWindow(event);
  const list = Array.isArray(settings?.pinnedPrograms) ? settings.pinnedPrograms : [];
  const items = [];
  for (const item of list) {
    if (!item?.path) continue;
    let iconDataUrl = item.iconDataUrl || "";
    if (!iconDataUrl) iconDataUrl = await taskbarDock.iconForPath(item.path);
    items.push({
      id: String(item.id || item.path),
      name: String(item.name || path.basename(String(item.path))).trim(),
      path: String(item.path),
      iconDataUrl,
      source: item.source || "user"
    });
  }
  return { items };
});

ipcMain.handle("save-pinned-programs", async (event, items) => {
  requireTrustedWindow(event);
  const next = [];
  if (Array.isArray(items)) {
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      if (!item?.path) continue;
      const target = String(item.path);
      let iconDataUrl = item.iconDataUrl || "";
      if (!iconDataUrl) iconDataUrl = await taskbarDock.iconForPath(target);
      next.push({
        id: String(item.id || `pin${Date.now()}_${index}`),
        name: String(item.name || path.basename(target)).trim(),
        path: target,
        iconDataUrl,
        source: item.source || "user"
      });
    }
  }
  settings = saveSettings(app.getPath("userData"), { pinnedPrograms: next });
  {
    const themeName = resolveThemeName(settings.theme || "tron");
    broadcast("settings-updated", {
      settings,
      theme: loadTheme(themeName),
      themeName,
      displays: listDisplays()
    });
  }
  return { items: next };
});

ipcMain.handle("list-embed-windows", async (event) => {
  requireTrustedWindow(event);
  const items = await win32Embed.listTopWindows(50);
  return { items };
});

ipcMain.handle("list-taskbar-windows", async (event) => {
  requireTrustedWindow(event);
  const ownPids = new Set(process.platform === "win32" ? [process.pid] : []);
  const ownHwnds = new Set([...windows.values()]
    .filter((window) => window && !window.isDestroyed())
    .map((window) => win32Embed.hwndFromBuffer(window.getNativeWindowHandle())));
  const taskbar = await win32Embed.listTaskbarWindowsState(100);
  const items = taskbar.items
    .filter((item) => !ownPids.has(Number(item.pid)))
    .filter((item) => !ownHwnds.has(String(item.hwnd)));
  return { items, foreground: taskbar.foreground };
});

ipcMain.handle("activate-taskbar-window", async (event, hwnd) => {
  requireTrustedWindow(event);
  return { ok: await win32Embed.activateWindow(hwnd) };
});

ipcMain.handle("minimize-taskbar-window", async (event, hwnd) => {
  requireTrustedWindow(event);
  return { ok: await win32Embed.minimizeWindow(hwnd) };
});

ipcMain.handle("close-taskbar-window", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const hwnd = String(payload?.hwnd || "").trim();
  const pid = Number(payload?.pid);
  if (!hwnd || !Number.isInteger(pid) || pid <= 0 || pid > 0xffffffff) return { ok: false };
  return { ok: await win32Embed.closeWindow(hwnd, pid) };
});

ipcMain.handle("embed-visible", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const hwnd = String(payload?.hwnd || "").trim();
  const pid = Number(payload?.pid);
  if (!hwnd || !Number.isInteger(pid) || pid <= 0 || pid > 0xffffffff) return { ok: false };
  if (payload.visible === false && payload.preview === true) {
    return win32Embed.hideEmbedWithPreview(hwnd, parentHwndOf(event), payload.w, payload.h, pid);
  }
  return { ok: await win32Embed.setWindowVisible(hwnd, payload.visible !== false, pid) };
});

function parentHwndOf(event) {
  const win = getSenderWindow(event);
  if (!win || win.isDestroyed()) return "";
  return win32Embed.hwndFromBuffer(win.getNativeWindowHandle());
}

function resolveEmbedZone(payload = {}) {
  if (payload.zone === "panel") return "panel";
  return payload.zone === "edge" ? "edge" : "workspace";
}

/** Map renderer CSS host rect → physical screen pixels for docking. */
function mapCssBoundsToScreen(event, bounds = {}, zone = "workspace") {
  const win = getSenderWindow(event);
  if (!win || win.isDestroyed()) {
    return {
      x: Math.round(Number(bounds.x) || 0),
      y: Math.round(Number(bounds.y) || 0),
      w: Math.max(40, Math.round(Number(bounds.w) || 400)),
      h: Math.max(40, Math.round(Number(bounds.h) || 300))
    };
  }
  const zoom = win.webContents.getZoomFactor() || 1;
  const content = win.getContentBounds();
  const display = screen.getDisplayMatching(win.getBounds());
  const primaryDisplay = screen.getPrimaryDisplay();
  let cssX = Number(bounds.x) || 0;
  let cssY = Number(bounds.y) || 0;
  let cssW = Math.max(40, Number(bounds.w) || 400);
  let cssH = Math.max(40, Number(bounds.h) || 300);
  const localSettings = monitorLayout.effective(settings, getWindowDisplayId(win));
  if (zone !== "panel" && (zone === "workspace" || !monitorLayout.edgeAvailable(localSettings)) && localSettings.windowZoneEnabled !== false) {
    const margins = localSettings.windowZoneMargins || {};
    const physicalSize = (item) => ({
      width: Math.round(item.bounds.width * (item.scaleFactor || 1)),
      height: Math.round(item.bounds.height * (item.scaleFactor || 1))
    });
    const currentPhysical = physicalSize(display);
    const primaryPhysical = physicalSize(primaryDisplay);
    const currentShort = Math.min(currentPhysical.width, currentPhysical.height);
    const currentLong = Math.max(currentPhysical.width, currentPhysical.height);
    const primaryShort = Math.min(primaryPhysical.width, primaryPhysical.height);
    const primaryLong = Math.max(primaryPhysical.width, primaryPhysical.height);
    const fitScale = primaryShort > 4 && primaryLong > 4
      ? Math.min(currentShort / primaryShort, currentLong / primaryLong)
      : 1;
    const grid = Math.max(4, Math.round(
      Math.max(12, Math.min(96, Math.round(Number(localSettings.gridSize) || 32)))
      * Math.min(1, Math.max(0.1, fitScale))
    ));
    const cssWidth = content.width / zoom;
    const cssHeight = content.height / zoom;
    const raster = (value) => Math.max(0, Math.min(45, Math.round(Number(value) || 0)));
    const percent = (value) => Math.max(0, Math.min(45, Number(value) || 0));
    const marginPixels = (value, span) => localSettings.windowZoneUnit === "raster"
      ? raster(value) * grid
      : span * percent(value) / 100;
    const gridWidth = Math.floor(cssWidth / grid) * grid;
    const gridHeight = Math.floor(cssHeight / grid) * grid;
    const left = marginPixels(margins.left, cssWidth);
    const top = marginPixels(margins.top, cssHeight);
    const right = localSettings.windowZoneUnit === "raster"
      ? gridWidth - marginPixels(margins.right, cssWidth)
      : cssWidth - marginPixels(margins.right, cssWidth);
    const bottom = localSettings.windowZoneUnit === "raster"
      ? gridHeight - marginPixels(margins.bottom, cssHeight)
      : cssHeight - marginPixels(margins.bottom, cssHeight);
    const zoneWidth = Math.max(40, right - left);
    const zoneHeight = Math.max(40, bottom - top);
    cssW = Math.min(cssW, zoneWidth);
    cssH = Math.min(cssH, zoneHeight);
    cssX = Math.max(left, Math.min(cssX, right - cssW));
    cssY = Math.max(top, Math.min(cssY, bottom - cssH));
  }
  const dipRect = {
    x: Math.round(content.x + cssX * zoom),
    y: Math.round(content.y + cssY * zoom),
    width: Math.max(40, Math.round(cssW * zoom)),
    height: Math.max(40, Math.round(cssH * zoom))
  };
  try {
    const physical = screen.dipToScreenRect(win, dipRect);
    return {
      x: Math.round(physical.x),
      y: Math.round(physical.y),
      w: Math.max(40, Math.round(physical.width)),
      h: Math.max(40, Math.round(physical.height))
    };
  } catch {
    const sf = display?.scaleFactor || 1;
    return {
      x: Math.round(dipRect.x * sf),
      y: Math.round(dipRect.y * sf),
      w: Math.max(40, Math.round(dipRect.width * sf)),
      h: Math.max(40, Math.round(dipRect.height * sf))
    };
  }
}

ipcMain.handle("embed-launch", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const requestedPath = String(payload.path || "").trim();
  if (!requestedPath) throw new Error("未指定程式");
  const appPath = path.resolve(requestedPath);
  if (!fs.existsSync(appPath) || !/\.(exe|lnk)$/i.test(appPath)) {
    throw new Error("只允許存在的 .exe 或 .lnk 程式");
  }
  const screenBounds = mapCssBoundsToScreen(event, payload.bounds || {}, resolveEmbedZone(payload));
  return win32Embed.launchAndDock(appPath, screenBounds, {
    timeoutMs: Number(payload.timeoutMs) || 15000,
    hostHwnd: parentHwndOf(event),
    processName: String(payload.processName || "")
  });
});

ipcMain.handle("embed-file-browser", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const explorerPath = path.join(process.env.WINDIR || "C:\\Windows", "explorer.exe");
  if (!fs.existsSync(explorerPath)) throw new Error("Windows-Datei-Explorer wurde nicht gefunden");
  const target = String(payload.target || "").trim();
  if (!target) throw new Error("Kein Datei-Browser-Ziel angegeben");
  const screenBounds = mapCssBoundsToScreen(event, payload.bounds || {}, resolveEmbedZone({ ...payload, kind: "fileBrowser" }));
  return win32Embed.launchAndDock(explorerPath, screenBounds, {
    timeoutMs: 15000,
    hostHwnd: parentHwndOf(event),
    args: ["/n,", "/e,", target],
    processName: "explorer.exe"
  });
});

ipcMain.handle("browser-list", event => {
  requireTrustedWindow(event);
  const selected = browserRegistry.browserById(settings?.browserId || browserRegistry.DEFAULT_BROWSER).id;
  return {
    selected,
    browsers: browserRegistry.listBrowsers().map(browser => ({
      id: browser.id,
      label: browser.label,
      processName: browser.processName,
      shields: browser.shields,
      installUrl: browser.installUrl,
      installed: Boolean(browser.executable)
    }))
  };
});

ipcMain.handle("browser-select", (event, payload = {}) => {
  requireTrustedWindow(event);
  const browser = browserRegistry.resolveBrowser(payload.id);
  if (!browser.executable) throw new Error(`${browser.label} wurde nicht gefunden.`);
  settings = saveSettings(app.getPath("userData"), { browserId: browser.id });
  broadcast("settings-updated", { settings, panelPreferencesChanged: true });
  return { id: browser.id };
});

async function launchRegisteredBrowser(event, payload = {}) {
  requireTrustedWindow(event);
  const browser = browserRegistry.resolveBrowser(settings?.browserId || browserRegistry.DEFAULT_BROWSER);
  const scope = payload.scope === "media" ? "media" : "panel";
  if (!browser.executable) {
    appLog.error("browser.launch.failed", "Browserprogramm wurde nicht gefunden", {
      browserId: browser.id, scope, stage: "executable-not-found"
    });
    throw new Error(`${browser.label} wurde nicht gefunden. Bitte im Panel-Setup installieren.`);
  }
  const screenBounds = mapCssBoundsToScreen(event, payload.bounds || {}, "panel");
  const url = String(payload.url || "https://www.youtube.com/tv");
  let parsedUrl;
  try { parsedUrl = new URL(url); } catch { throw new Error("Ungültige Browser-Adresse."); }
  if (parsedUrl.protocol !== "https:" ||
      !["youtube.com", "youtube-nocookie.com"].some(host => parsedUrl.hostname === host || parsedUrl.hostname.endsWith(`.${host}`))) {
    throw new Error("Browser darf nur eine freigegebene YouTube-Adresse öffnen.");
  }
  const profileDir = browserRegistry.profilePath(app.getPath("userData"), browser.id, scope);
  const initial = screen.screenToDipRect(getSenderWindow(event), {
    x: screenBounds.x, y: screenBounds.y, width: screenBounds.w, height: screenBounds.h
  });
  const launchDetails = {
    browserId: browser.id, scope,
    displayId: getWindowDisplayId(getSenderWindow(event))
  };
  appLog.info("browser.launch", "Browserstart angefordert", launchDetails);
  let result;
  try {
    result = await win32Embed.launchAndDock(browser.executable, screenBounds, {
      timeoutMs: 20000,
      hostHwnd: parentHwndOf(event),
      args: [`--user-data-dir=${profileDir}`, "--no-first-run", "--no-default-browser-check",
        `--window-position=${initial.x},${initial.y}`, `--window-size=${initial.width},${initial.height}`,
        "--new-window", url],
      requireNewWindow: true,
      closeOnQuit: true,
      ownedTopLevel: true,
      mediaBrowser: scope === "media",
      processName: browser.processName,
      onWindowClosed: ({ hwnd, pid }) => {
        try {
          if (!event.sender.isDestroyed()) event.sender.send("browser-window-closed", { hwnd: String(hwnd), pid, scope });
        } catch { /* The owning panel may have closed between the check and send. */ }
      }
    });
  } catch (error) {
    appLog.error("browser.launch.failed", "Browserstart ist mit einem Fehler abgebrochen", {
      ...launchDetails, error: error?.message || String(error)
    });
    throw error;
  }
  if (!result?.ok) {
    appLog.error("browser.launch.failed", "Browser konnte nicht im Panel gestartet werden", {
      ...launchDetails, stage: result?.stage || "unknown",
      spawnCode: result?.spawnCode || "", pid: result?.pid || 0,
      windowPid: result?.windowPid || 0, message: result?.message || ""
    });
  } else {
    appLog.info("browser.launch.ready", "Browserfenster wurde im Panel gestartet", {
      ...launchDetails, pid: result.pid || 0, windowPid: result.windowPid || 0
    });
  }
  if (result.ok) await softPinWindow(getSenderWindow(event));
  return result;
}

ipcMain.handle("browser-launch", (event, payload = {}) => launchRegisteredBrowser(event, payload));
ipcMain.handle("brave-launch", (event, payload = {}) => launchRegisteredBrowser(event, { ...payload, scope: "panel" }));

const nativeGridUndo = new Map();

function nativeGridIdentity(item) {
  return typeof item?.hwnd === "string" && /^-?\d{1,19}$/.test(item.hwnd)
    && Number.isInteger(item.pid) && item.pid > 0 && item.pid <= 0xffffffff && item.pid !== process.pid;
}

ipcMain.handle("native-grid-windows", async event => {
  const win = requireTrustedWindow(event);
  if (process.platform !== "win32" || ![...windows.values()].includes(win)) return [];
  const content = win.getContentBounds();
  const physical = screen.dipToScreenRect(screen.getDisplayMatching(win.getBounds()), content);
  const xScale = content.width / physical.width / win.webContents.getZoomFactor();
  const yScale = content.height / physical.height / win.webContents.getZoomFactor();
  return (await win32Embed.listGridWindows()).filter(nativeGridIdentity).map(item => ({
    ...item, physical: { x: item.x, y: item.y, w: item.w, h: item.h },
    x: (item.x - physical.x) * xScale, y: (item.y - physical.y) * yScale,
    w: item.w * xScale, h: item.h * yScale
  }));
});

ipcMain.handle("native-grid-move", async (event, item) => {
  const win = requireTrustedWindow(event);
  if (process.platform !== "win32" || ![...windows.values()].includes(win) || !nativeGridIdentity(item)) return { ok: false };
  const existing = nativeGridUndo.get(item.hwnd);
  if (item.undo === true) {
    if (existing?.pid !== item.pid) return { ok: false };
    const restored = await win32Embed.moveGridWindow(item.hwnd, item.pid, existing.before, existing.after);
    if (restored) nativeGridUndo.delete(item.hwnd);
    return { ok: Boolean(restored) };
  }
  const bounds = item.bounds;
  if (!["x", "y", "w", "h"].every(key => Number.isFinite(bounds?.[key])) ||
      bounds.x < 0 || bounds.y < 0 || bounds.w < 40 || bounds.h < 40) return { ok: false };
  const content = win.getContentBounds();
  const zoom = win.webContents.getZoomFactor();
  if ((bounds.x + bounds.w) * zoom > content.width + 1 || (bounds.y + bounds.h) * zoom > content.height + 1) return { ok: false };
  const expected = item.expected;
  if (!["x", "y", "w", "h"].every(key => Number.isSafeInteger(expected?.[key])) ||
      expected.w < 1 || expected.h < 1) return { ok: false };
  const display = screen.getDisplayMatching(win.getBounds());
  const rect = screen.dipToScreenRect(display, {
    x: Math.round(content.x + bounds.x * zoom), y: Math.round(content.y + bounds.y * zoom),
    width: Math.round(bounds.w * zoom), height: Math.round(bounds.h * zoom)
  });
  const target = { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
  const result = await win32Embed.moveGridWindow(item.hwnd, item.pid, target, expected);
  if (!result) return { ok: false };
  nativeGridUndo.delete(item.hwnd);
  nativeGridUndo.set(item.hwnd, { pid: item.pid, ...result });
  if (nativeGridUndo.size > 100) nativeGridUndo.delete(nativeGridUndo.keys().next().value);
  return { ok: true, adjusted: ["x", "y", "w", "h"].some(key => Math.abs(result.after[key] - target[key]) > 2) };
});

ipcMain.handle("embed-attach", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const childHwnd = String(payload.hwnd || "").trim();
  const childPid = Number(payload.pid);
  if (!Number.isInteger(childPid) || childPid <= 0 || childPid > 0xffffffff) return { ok: false };
  if (!childHwnd) throw new Error("視窗無效");
  const screenBounds = mapCssBoundsToScreen(event, payload.bounds || {}, resolveEmbedZone(payload));
  const ok = await win32Embed.dockWindow(
    childHwnd,
    parentHwndOf(event),
    screenBounds.x,
    screenBounds.y,
    screenBounds.w,
    screenBounds.h,
    { expectedPid: childPid }
  );
  if (!ok) throw new Error("對齊視窗失敗");
  return { ok: true, hwnd: childHwnd, pid: childPid };
});

ipcMain.handle("embed-bounds", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const childHwnd = String(payload.hwnd || "").trim();
  if (!childHwnd) return { ok: false };
  if (payload.scope === "media") {
    const bounds = payload.visible === true ? mapCssBoundsToScreen(event, payload.bounds || {}, "panel") : null;
    const ok = await win32Embed.setMediaBrowserBounds(childHwnd, parentHwndOf(event), bounds);
    if (ok) await softPinWindow(getSenderWindow(event));
    return { ok };
  }
  const screenBounds = mapCssBoundsToScreen(event, payload.bounds || {}, resolveEmbedZone(payload));
  const ok = await win32Embed.setDockBounds(
    childHwnd,
    parentHwndOf(event),
    screenBounds.x,
    screenBounds.y,
    screenBounds.w,
    screenBounds.h,
    payload.visible === true ? 1 : 0
  );
  if (ok && payload.visible === true) await softPinWindow(getSenderWindow(event));
  return { ok };
});

ipcMain.handle("embed-release", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const childHwnd = String(payload?.hwnd || "").trim();
  if (!childHwnd) return { ok: false };
  const ok = await win32Embed.releaseEmbed(childHwnd);
  return { ok };
});

ipcMain.handle("embed-close", async (event, payload = {}) => {
  requireTrustedWindow(event);
  const childHwnd = String(payload?.hwnd || "").trim();
  const hostHwnd = parentHwndOf(event);
  if (!childHwnd || !hostHwnd) return { ok: false };
  const ok = await win32Embed.closeEmbed(childHwnd, hostHwnd);
  return { ok };
});

ipcMain.handle("embed-focus", async (event, payload = {}) => {
  const win = requireTrustedWindow(event);
  const childHwnd = String(payload?.hwnd || "").trim();
  if (!childHwnd) return { ok: false };
  const host = parentHwndOf(event);
  // Only this explicit focus action may bring the desktop overlay forward.
  // Activate it before setting focus inside the foreign browser thread.
  win.focus();
  allowForeground();
  await raiseOverlayWindow(win);
  const ok = await win32Embed.focusDock(childHwnd, host);
  if (ok) return { ok: true, closed: false };
  const alive = await win32Embed.ownedWindowAlive(childHwnd, host);
  return { ok: false, closed: !alive };
});

ipcMain.handle("refit-display", (event) => {
  const win = requireTrustedWindow(event);
  const displayId = getWindowDisplayId(win);
  const display = findDisplay(displayId);
  fitWindowToDisplay(win, display);
  return {
    bounds: display.bounds,
    scaleFactor: display.scaleFactor || 1,
    physicalSize: {
      width: Math.round(display.bounds.width * (display.scaleFactor || 1)),
      height: Math.round(display.bounds.height * (display.scaleFactor || 1))
    }
  };
});

ipcMain.handle("quit-app", (event) => {
  requireTrustedWindow(event);
  app.quit();
  return true;
});

ipcMain.on("set-file-drag-armed", (event, armed) => {
  requireTrustedWindow(event);
  fileDragArmed = Boolean(armed);
  if (!armed) fileDragInFlight = false;
  applyFileDragMouseMode(getSenderWindow(event));
});

ipcMain.on("set-mouse-ignore", (event, ignore) => {
  const win = requireTrustedWindow(event);
  // Armed / in-flight modes own hit-testing — don't let hover logic override.
  if (fileDragInFlight || isFileDragActive() || fileDragArmed) {
    applyFileDragMouseMode(win);
    return;
  }
  // Only toggle hit-testing — never pinAndKeepBounds here (setBounds on every
  // hover-enter made holding/dragging file icons feel extremely stuttery).
  win.setIgnoreMouseEvents(settings?.desktopMouseMode === "overlay" && Boolean(ignore), { forward: true });
});

/** Screen cursor → renderer CSS client coords (works even while click-through). */
ipcMain.on("get-cursor-client-point", (event) => {
  const win = requireTrustedWindow(event);
  try {
    const pt = screen.getCursorScreenPoint();
    const bounds = win.getContentBounds();
    const zoom = win.webContents.getZoomFactor() || 1;
    event.returnValue = {
      x: (pt.x - bounds.x) / zoom,
      y: (pt.y - bounds.y) / zoom
    };
  } catch {
    event.returnValue = null;
  }
});

// Read-only resource metrics and a narrowly scoped performance preference write.
// Local-only API management: no token is returned through IPC.
function requireConnectWindow(event) {
  const win = requireTrustedWindow(event);
  if (![...windows.values()].includes(win)) throw new Error("Monitor renderer required");
}
ipcMain.handle("plugin-access", (event, action, value) => {
  requireConnectWindow(event);
  const api = getPluginAccess();
  if (action === "review") {
    if (typeof value !== "string" || value.length > 4096) throw Error("Invalid manifest");
    return require("./lib/plugin-api").manifest(JSON.parse(value));
  }
  if (action === "grant") {
    const key = api.issue(value);
    try { clipboard.writeText(key); }
    catch (error) { api.revoke(value.id); throw error; }
  } else if (action === "revoke") api.revoke(value);
  else if (action !== "list") throw Error("Unknown plugin operation");
  return api.list();
});
ipcMain.handle("connect-manager-status", event => { requireConnectWindow(event); return connectManager.status(); });
ipcMain.handle("connect-manager-enable", (event, enabled) => { requireConnectWindow(event); if (quitting) throw new Error("BOCKIS wird beendet"); return connectManager.setEnabled(enabled); });
ipcMain.handle("connect-manager-copy-token", event => { requireConnectWindow(event); return connectManager.copyToken(token => clipboard.writeText(token)); });
ipcMain.handle("connect-manager-test", event => { requireConnectWindow(event); return connectManager.test(); });
ipcMain.handle("get-resource-status", (event) => {
  requireTrustedWindow(event);
  return resourceSnapshot(app.getAppMetrics(), hardwareMonitor.status(), connectManager.status().stats);
});
ipcMain.handle("save-performance-profile", (event, profile, expected) => {
  const win = requireTrustedWindow(event);
  if (![...windows.values()].includes(win)) throw new Error("Monitor renderer required");
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("Invalid performance profile");
  const id = getWindowDisplayId(win);
  const model = require("./src/renderer/performance-profile");
  settings = saveSettings(app.getPath("userData"), {}, { displayId: id, performanceCommit: { draft: profile, expected } });
  return { profile: model.effective(settings, id), displayPerformanceProfiles: settings.displayPerformanceProfiles };
});

ipcMain.handle("get-net-status", async (event) => {
  requireTrustedWindow(event);
  return getNetStatus();
});
ipcMain.handle("get-live-connections", async (event) => {
  requireTrustedWindow(event);
  return getLiveConnections();
});
ipcMain.handle("get-net-traffic", async (event) => {
  requireTrustedWindow(event);
  return getTrafficSample();
});
ipcMain.handle("get-cpu-metrics", (event) => {
  requireTrustedWindow(event);
  return getCpuMetrics(hardwareMonitor.peekSnapshot(5000)?.sensors);
});
ipcMain.handle("get-mem-metrics", (event) => {
  requireTrustedWindow(event);
  return getMemMetrics();
});
ipcMain.handle("get-sys-metrics", (event) => {
  requireTrustedWindow(event);
  return getSysMetrics();
});
ipcMain.handle("get-hardware-info", async (event) => {
  requireTrustedWindow(event);
  return getHardwareInfo();
});
ipcMain.handle("scan-hardware-prerequisites", (event) => {
  requireTrustedWindow(event);
  if (quitting) throw new Error("BOCKIS wird beendet");
  return hardwareMonitor.getSnapshot("scan");
});
ipcMain.handle("get-connect-preview", (event) => {
  requireTrustedWindow(event);
  return require("./lib/connect-preview").readConnectPreview(app.getPath("appData"));
});
// Routine polling during shutdown is expected; answer quietly instead of logging an IPC error.
const shutdownSensorSnapshot = () => ({ state: "waiting", pawnIoInstalled: false, sampleAt: "", sensors: [], error: "BOCKIS wird beendet" });
ipcMain.handle("get-hardware-sensor-data", (event) => {
  requireTrustedWindow(event);
  if (quitting) return shutdownSensorSnapshot();
  return hardwareMonitor.getSnapshot().catch((error) => {
    if (quitting) return shutdownSensorSnapshot();
    throw error;
  });
});
ipcMain.handle("get-top-processes", async (event) => {
  requireTrustedWindow(event);
  return getTopProcesses();
});

const BOOT_COMPONENTS = [
  ["bockis-core", "main.js"],
  ["bockis-preload", "preload.js"],
  ["hud-renderer", "src/renderer.js"],
  ["edex-effects", "src/edex-effects.js"],
  ["i18n-bridge", "src/i18n.js"],
  ["cockpit-panel", "src/panels/cockpit-panel.js"],
  ["cpu-rail-panel", "src/panels/cpu-rail-panel.js"],
  ["dock-panel", "src/renderer/dock.js"],
  ["net-monitor", "lib/net-info.js"],
  ["fs-organizer", "lib/organizer.js"],
  ["theme-engine", "lib/themes.js"],
  ["node-pty", "node_modules/node-pty/package.json", true],
  ["xterm", "node_modules/@xterm/xterm/package.json", true],
  ["xterm-addon-fit", "node_modules/@xterm/addon-fit/package.json", true]
];

async function describeBootComponent([name, relPath, readVersion]) {
  try {
    const data = await fs.promises.readFile(path.join(__dirname, relPath));
    let version = "";
    if (readVersion) {
      try { version = String(JSON.parse(data.toString("utf8")).version || ""); } catch { /* version stays empty */ }
    }
    return { name, version, ok: true, size: data.length, sha: crypto.createHash("sha256").update(data).digest("hex").slice(0, 8) };
  } catch {
    return { name, version: "", ok: false, size: 0, sha: "" };
  }
}

let bootInventory = null;
let bootInventoryAt = 0;
function queryBootSystem(system32) {
  if (process.platform !== "win32") return Promise.resolve({});
  if (bootInventory && Date.now() - bootInventoryAt < 10000) return bootInventory;
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8",
    "$os = Get-CimInstance Win32_OperatingSystem",
    "$computer = Get-CimInstance Win32_ComputerSystem | Select-Object -First 1",
    "$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1",
    "$cpus = @(Get-CimInstance Win32_Processor)",
    "$gpus = @(Get-CimInstance Win32_VideoController | Where-Object Name | ForEach-Object { @{name = $_.Name; driver = $_.DriverVersion} })",
    "$battery = Get-CimInstance Win32_Battery | Where-Object { $null -ne $_.EstimatedChargeRemaining -and $_.EstimatedChargeRemaining -le 100 } | Select-Object -First 1",
    "@{os = $os.Caption; build = $os.BuildNumber; bios = $bios.Manufacturer; biosVersion = $bios.SMBIOSBIOSVersion;",
    "  manufacturer = $computer.Manufacturer; model = $computer.Model;",
    "  bootAt = $(if ($os.LastBootUpTime) { $os.LastBootUpTime.ToUniversalTime().ToString('o') });",
    "  physicalCores = ($cpus | Measure-Object NumberOfCores -Sum).Sum;",
    "  logicalThreads = ($cpus | Measure-Object NumberOfLogicalProcessors -Sum).Sum;",
    "  gpus = $gpus; batteryPercent = $battery.EstimatedChargeRemaining} | ConvertTo-Json -Compress -Depth 3"
  ].join("\n");
  bootInventoryAt = Date.now();
  bootInventory = new Promise((resolve) => {
    const powershell = path.join(system32, "WindowsPowerShell", "v1.0", "powershell.exe");
    execFile(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, timeout: 4000 }, (error, stdout) => {
      if (error) return resolve({});
      try { resolve(JSON.parse(String(stdout).trim()) || {}); } catch { resolve({}); }
    });
  });
  return bootInventory;
}

ipcMain.handle("get-boot-diagnostics", async (event) => {
  requireTrustedWindow(event);
  const system32 = path.join(process.env.SystemRoot || "C:\\Windows", "System32");
  const build = Number(String(os.release()).split(".").pop()) || 0;
  let userDataWritable = true;
  try { fs.accessSync(app.getPath("userData"), fs.constants.W_OK); } catch { userDataWritable = false; }

  const [system, packages] = await Promise.all([
    queryBootSystem(system32),
    Promise.all(BOOT_COMPONENTS.map(describeBootComponent))
  ]);
  const uptime = os.uptime();
  const sensorSample = hardwareMonitor.peekSnapshot(5000);

  return {
    versions: { app: APP_VERSION, electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
    system: {
      hostname: os.hostname(),
      arch: os.arch(),
      kernel: os.release(),
      build: system.build || String(build),
      os: system.os || `${os.type()} ${os.release()}`,
      manufacturer: system.manufacturer || "",
      model: system.model || "",
      gpus: Array.isArray(system.gpus) ? system.gpus : [],
      bios: system.bios ? `${system.bios} ${system.biosVersion || ""}`.trim() : "",
      uptime,
      bootAt: system.bootAt || new Date(Date.now() - uptime * 1000).toISOString(),
      physicalCores: system.physicalCores || null,
      logicalThreads: system.logicalThreads || os.cpus().length || null,
      batteryPercent: system.batteryPercent ?? null,
      onBattery: system.batteryPercent != null ? powerMonitor.isOnBatteryPower() : null
    },
    deps: [
      { id: "arch", label: "Windows x64", ok: process.arch === "x64" || os.arch() === "x64" },
      { id: "conpty", label: `ConPTY build ${build}`, ok: build >= 17763 },
      { id: "powershell", label: "Windows PowerShell", ok: fs.existsSync(path.join(system32, "WindowsPowerShell", "v1.0", "powershell.exe")) },
      { id: "vcruntime", label: "Visual C++ runtime", ok: fs.existsSync(path.join(system32, "VCRUNTIME140.dll")) && fs.existsSync(path.join(system32, "VCRUNTIME140_1.dll")) },
      { id: "node-pty", label: "node-pty native module", ok: Boolean(nodePty) },
      { id: "userdata", label: "User data directory writable", ok: userDataWritable }
    ],
    packages,
    sensorSample
  };
});
ipcMain.handle("get-weather", async (event, location) => {
  requireTrustedWindow(event);
  return getWeather(location);
});
ipcMain.handle("get-globe-grid", (event) => {
  requireTrustedWindow(event);
  try {
    return loadGlobeGrid();
  } catch (err) {
    console.error("globe grid", err);
    return { tiles: [] };
  }
});
