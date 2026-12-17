const { contextBridge, ipcRenderer, webUtils } = require("electron");

function argValue(prefix) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

const displayId = Number(argValue("--edex-display-id=") || 0);
const displayIndex = Number(argValue("--edex-display-index=") || 0);
const isPrimary = argValue("--edex-primary=") === "1";
const launchWidth = Number(argValue("--edex-width=") || 0);
const launchHeight = Number(argValue("--edex-height=") || 0);
const launchScale = Number(argValue("--edex-scale=") || 1);

contextBridge.exposeInMainWorld("edex", {
  mediaMixer: (command, output) => ipcRenderer.invoke("media-mixer", command, output),
  mediaOutputs: () => ipcRenderer.invoke("media-outputs"),
  mediaInputs: () => ipcRenderer.invoke("media-inputs"),
  mediaLevels: (output, input) => ipcRenderer.invoke("media-levels", output, input),
  mediaReleaseLevels: () => ipcRenderer.invoke("media-release-levels"),
  navidrome: payload => ipcRenderer.invoke("navidrome",payload),
  mediaSpectrum: () => ipcRenderer.invoke("media-spectrum"),
  mediaNowPlaying: () => ipcRenderer.invoke("media-now-playing"),
  mediaNowPlayingControl: action => ipcRenderer.invoke("media-now-playing-control", action),
  awakeStatus: () => ipcRenderer.invoke("awake-status"),
  awakeSet: payload => ipcRenderer.invoke("awake-set", payload),
  mediaSearch: query => ipcRenderer.invoke("media-search", query),
  openExternal: url => ipcRenderer.invoke("open-external", url),
  discordMediaAccess: (payload) => ipcRenderer.invoke("discord-media-access", payload),
  webPaneSync: (id, url, bounds, visible, instance) => ipcRenderer.invoke("web-pane-sync", { id, url, bounds, visible, instance }),
  webPaneDispose: (id, instance) => ipcRenderer.invoke("web-pane-dispose", { id, instance }),
  webPaneCommand: (id, action, url) => ipcRenderer.invoke("web-pane-command", { id, action, url }),
  onWebPaneEvent: (fn) => {
    const listener = (_event, data) => fn(data);
    ipcRenderer.on("web-pane-event", listener);
    return () => ipcRenderer.removeListener("web-pane-event", listener);
  },
  displayId,
  displayIndex,
  isPrimary,
  launchWidth,
  launchHeight,
  launchScale,
  bootstrap: () => ipcRenderer.invoke("get-bootstrap"),
  storageManager: action => ipcRenderer.invoke("storage-manager", action),
  contentPacks: (action, id, digest) => ipcRenderer.invoke("content-packs", {action, id, digest}),
  onContentPacksUpdated: (fn) => ipcRenderer.on("content-packs-updated", (_event, data) => fn(data)),
  featureBundles: (action, id, version) => ipcRenderer.invoke("feature-bundles", {action, id, version}),
  getWindowsColors: () => ipcRenderer.invoke("get-windows-colors"),
  applyWindowsTheme: (payload) => ipcRenderer.invoke("apply-windows-theme", payload || {}),
  getStartWithWindows: () => ipcRenderer.invoke("get-start-with-windows"),
  setStartWithWindows: (enabled) => ipcRenderer.invoke("set-start-with-windows", Boolean(enabled)),
  logAction: (event, message, details) => ipcRenderer.send("ui-log", { level: "info", event, message, details }),
  logError: (event, message, details) => ipcRenderer.send("ui-log", { level: "error", event, message, details }),
  getAppLog: (limit) => ipcRenderer.invoke("get-app-log", limit),
  openMonitorSettings: (id) => ipcRenderer.invoke("open-monitor-settings", id),
  onOpenMonitorSettings: (fn) => ipcRenderer.on("open-monitor-settings", (_event, page) => fn(page)),
  saveSettings: (patch) => ipcRenderer.invoke("save-settings", patch),
  getReleaseChoice: () => ipcRenderer.invoke("get-release-choice"),
  applyReleaseChoice: (choice) => ipcRenderer.invoke("apply-release-choice", choice),
  saveDisplayLayout: (layout) => ipcRenderer.invoke("save-display-layout", layout),
  raiseOverlay: () => ipcRenderer.invoke("raise-overlay"),
  transferWidget: (targetDisplayId, widget, options = {}) =>
    ipcRenderer.invoke("transfer-widget", { targetDisplayId, widget, confirmReceipt: options?.confirmReceipt === true }),
  cancelWidgetTransfer: (transferId) => ipcRenderer.invoke("cancel-widget-transfer", String(transferId || "")),
  completeWidgetTransfer: (transferId) => ipcRenderer.invoke("complete-widget-transfer", String(transferId || "")),
  sendWidgetTransferReceipt: (transferId, result) =>
    ipcRenderer.send("widget-transfer-receipt", { ...result, transferId }),
  recoverWidgetTransferResult: (transferId, ok) =>
    ipcRenderer.invoke("recover-widget-transfer-result", { transferId: String(transferId || ""), ok: ok === true }),
  markWidgetTransferSourceCommitted: (transferId) =>
    ipcRenderer.invoke("mark-widget-transfer-source-committed", { transferId: String(transferId || "") }),
  getTheme: (name) => ipcRenderer.invoke("get-theme", name),
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  checkForUpdates: () => ipcRenderer.invoke("check-for-updates"),
  checkForStartupUpdates: () => ipcRenderer.invoke("check-for-startup-updates"),
  getUpdateResult: () => ipcRenderer.invoke("get-update-result"),
  openLatestReleasePage: () => ipcRenderer.invoke("open-latest-release-page"),
  installUpdate: () => ipcRenderer.invoke("install-update"),
  themeStudioOpen: () => ipcRenderer.invoke("theme-studio-open"),
  themeStudioList: () => ipcRenderer.invoke("theme-studio-list"),
  themeStudioLoad: (name) => ipcRenderer.invoke("theme-studio-load", name),
  themeStudioSave: (name, theme) => ipcRenderer.invoke("theme-studio-save", { name, theme }),
  themeStudioDelete: (name) => ipcRenderer.invoke("theme-studio-delete", name),
  themeStudioExport: (name) => ipcRenderer.invoke("theme-studio-export", name),
  themeStudioImport: () => ipcRenderer.invoke("theme-studio-import"),
  themeStudioImportWindowsTheme: () => ipcRenderer.invoke("theme-studio-import-windows-theme"),
  themeStudioWindowsRecoveryStatus: () => ipcRenderer.invoke("theme-studio-windows-recovery-status"),
  themeStudioWindowsEmergencyRestore: () => ipcRenderer.invoke("theme-studio-windows-emergency-restore"),
  themeStudioWindowsStyleStatus: () => ipcRenderer.invoke("theme-studio-windows-style-status"),
  themeStudioSetWindowsStyle: (enabled, confirmed = false) => ipcRenderer.invoke(
    "theme-studio-windows-style-set", { enabled, confirmed }
  ),
  themeStudioWindhawkSimpleColors: (preferences, confirmed = false) => ipcRenderer.invoke("theme-studio-windhawk-simple-colors", { preferences, confirmed }),
  themeStudioWindhawkProvision: (ids, confirmed = false) => ipcRenderer.invoke("theme-studio-windhawk-provision", { ids, confirmed }),
  themeStudioWindhawkRuntimeInstall: (confirmed = false, allowUpgrade = false) => ipcRenderer.invoke("theme-studio-windhawk-runtime-install", { confirmed, allowUpgrade }),
  themeStudioWindhawkApplySelected: (modId, preferences, confirmed = false) => ipcRenderer.invoke("theme-studio-windhawk-apply-selected", { modId, preferences, confirmed }),
  themeStudioWindhawkOpenMod: (id) => ipcRenderer.invoke("theme-studio-windhawk-open-mod", id),
  themeStudioOpenWindowsStyleLink: (id) => ipcRenderer.invoke("theme-studio-open-windows-style-link", id),
  themeStudioCreateBackup: () => ipcRenderer.invoke("theme-studio-create-backup"),
  themeStudioListBackups: () => ipcRenderer.invoke("theme-studio-list-backups"),
  themeStudioRestoreBackup: (id) => ipcRenderer.invoke("theme-studio-restore-backup", id),
  themeStudioActivity: () => ipcRenderer.invoke("theme-studio-activity"),
  themeStudioActivate: (name) => ipcRenderer.invoke("theme-studio-activate", name),
  themeStudioPreview: (theme) => ipcRenderer.invoke("theme-studio-preview", theme),
  themeStudioResetPreview: () => ipcRenderer.invoke("theme-studio-preview-reset"),
  onThemePreview: (fn) => ipcRenderer.on("theme-preview", (_event, theme) => fn(theme)),
  onThemePreviewReset: (fn) => ipcRenderer.on("theme-preview-reset", () => fn()),
  pickFolder: () => ipcRenderer.invoke("pick-folder"),
  pickWindowsWallpaper: () => ipcRenderer.invoke("pick-windows-wallpaper"),
  settingsWallpaperThumbnail: (file) => ipcRenderer.invoke("settings-wallpaper-thumbnail", file),
  scan: (root) => ipcRenderer.invoke("scan", root),
  listFolder: (root, options) => ipcRenderer.invoke("list-folder", root, options || {}),
  listDesktopShortcuts: (options) => ipcRenderer.invoke("list-desktop-shortcuts", options),
  listDesktopFiles: () => ipcRenderer.invoke("list-desktop-files"),
  desktopCustomGet: () => ipcRenderer.invoke("desktop-custom-get"),
  desktopCustomSave: (data, revision) => ipcRenderer.invoke("desktop-custom-save", data, revision),
  desktopCustomSaveFavorites: (favorites) => ipcRenderer.invoke("desktop-custom-save-favorites", favorites),
  desktopCustomChangeDirectory: () => ipcRenderer.invoke("desktop-custom-change-dir"),
  desktopCustomExport: () => ipcRenderer.invoke("desktop-custom-export"),
  desktopCustomImport: (confirmed) => ipcRenderer.invoke("desktop-custom-import", confirmed === true),
  desktopCustomPickIcon: () => ipcRenderer.invoke("desktop-custom-pick-icon"),
  getFileTags: () => ipcRenderer.invoke("get-file-tags"),
  listDrives: () => ipcRenderer.invoke("list-drives"),
	runTerminalCommand: (command, cwd) => ipcRenderer.invoke("terminal-run", command, cwd),
  createTerminal: (paneId, cwd, shellType, options) => ipcRenderer.invoke("terminal-create", paneId, cwd, shellType, options),
  writeTerminal: (paneId, data) => ipcRenderer.send("terminal-input", paneId, data),
  changeTerminalDirectory: (paneId, target) => ipcRenderer.send("terminal-cd", paneId, target),
  listRemoteTerminalFolder: (paneId, target) => ipcRenderer.invoke("terminal-list-remote", paneId, target),
  openAdminTerminal: (cwd) => ipcRenderer.invoke("terminal-admin", cwd),
  resizeTerminal: (paneId, cols, rows) => ipcRenderer.send("terminal-resize", paneId, cols, rows),
  closeTerminal: (paneId) => ipcRenderer.send("terminal-close", paneId),
  onTerminalData: (fn) => ipcRenderer.on("terminal-data", (_event, payload) => fn(payload)),
  onTerminalCwd: (fn) => ipcRenderer.on("terminal-cwd", (_event, payload) => fn(payload)),
  onTerminalExit: (fn) => ipcRenderer.on("terminal-exit", (_event, payload) => fn(payload)),
  searchFiles: (query, limit) => ipcRenderer.invoke("search-files", query, limit),
  searchStatus: () => ipcRenderer.invoke("search-status"),
  searchRebuild: () => ipcRenderer.invoke("search-rebuild"),
  pickSearchRoot: () => ipcRenderer.invoke("pick-search-root"),
  addSearchRoot: (target) => ipcRenderer.invoke("add-search-root", target),
  removeSearchRoot: (target) => ipcRenderer.invoke("remove-search-root", target),
  setSearchLocal: (enabled) => ipcRenderer.invoke("set-search-local", enabled),
  revealPath: (target) => ipcRenderer.invoke("reveal-path", target),
  openInVsCode: (target) => ipcRenderer.invoke("open-in-vscode", target),
  plan: (scan, options) => ipcRenderer.invoke("plan", scan, options),
  organize: (scan, options) => ipcRenderer.invoke("organize", scan, options),
  undo: () => ipcRenderer.invoke("undo"),
  importFiles: (dest, files) => ipcRenderer.invoke("import-files", dest, files),
  readFilePreview: (target) => ipcRenderer.invoke("read-file-preview", target),
  readFileProperties: (target) => ipcRenderer.invoke("read-file-properties", target),
  pathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file?.path || "";
    }
  },
  getCalendarNotes: () => ipcRenderer.invoke("get-calendar-notes"),
  addCalendarNote: (dateKey, text) => ipcRenderer.invoke("add-calendar-note", dateKey, text),
  updateCalendarNote: (dateKey, id, text) => ipcRenderer.invoke("update-calendar-note", dateKey, id, text),
  removeCalendarNote: (dateKey, id) => ipcRenderer.invoke("remove-calendar-note", dateKey, id),
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  clipboardWriteFiles: (paths) => ipcRenderer.invoke("clipboard-write-files", paths),
  clipboardReadFiles: () => ipcRenderer.invoke("clipboard-read-files"),
  prepareFileDrag: () => ipcRenderer.invoke("prepare-file-drag"),
  cancelFileDragPrepare: () => ipcRenderer.send("cancel-file-drag-prepare"),
  /** Async OLE file drag fallback. Call while primary button is still down. */
  startFileDrag: (paths) => ipcRenderer.invoke("start-file-drag", paths),
  /** Official Electron startDrag — MUST be sync from inside dragstart. */
  startFileDragElectron: (paths) => {
    try {
      return Boolean(ipcRenderer.sendSync("start-file-drag-electron", paths));
    } catch {
      return false;
    }
  },
  setFileDragArmed: (armed) => ipcRenderer.send("set-file-drag-armed", Boolean(armed)),
  createFolder: (parent, folderName) => ipcRenderer.invoke("create-folder", parent, folderName),
  renameItem: (target, name) => ipcRenderer.invoke("rename-item", target, name),
  trashItem: (target) => ipcRenderer.invoke("trash-item", target),
  setItemTags: (target, tags) => ipcRenderer.invoke("set-item-tags", target, tags),
  openPath: (target) => ipcRenderer.invoke("open-path", target),
  pickQuickLaunchPath: (directory) => ipcRenderer.invoke("pick-quick-launch-path", directory),
  openQuickLaunchLink: (id) => ipcRenderer.invoke("open-quick-launch-link", id),
  pickProgram: () => ipcRenderer.invoke("pick-program"),
  getTaskbarMetrics: () => ipcRenderer.invoke("get-taskbar-metrics"),
  pinOverlaysBottom: (opts) => ipcRenderer.invoke("pin-overlays-bottom", opts || {}),
  pinOverlaysBottomSoft: () => ipcRenderer.invoke("pin-overlays-bottom-soft"),
  listTaskbarPinned: () => ipcRenderer.invoke("list-taskbar-pinned"),
  listAutostartItems: () => ipcRenderer.invoke("list-autostart-items"),
  getPathIcon: (target) => ipcRenderer.invoke("get-path-icon", target),
  listPinnedPrograms: () => ipcRenderer.invoke("list-pinned-programs"),
  savePinnedPrograms: (items) => ipcRenderer.invoke("save-pinned-programs", items),
  listEmbedWindows: () => ipcRenderer.invoke("list-embed-windows"),
  listTaskbarWindows: () => ipcRenderer.invoke("list-taskbar-windows"),
  nativeGridWindows: () => ipcRenderer.invoke("native-grid-windows"),
  nativeGridMove: item => ipcRenderer.invoke("native-grid-move", item),
  activateTaskbarWindow: (hwnd) => ipcRenderer.invoke("activate-taskbar-window", hwnd),
  minimizeTaskbarWindow: (hwnd) => ipcRenderer.invoke("minimize-taskbar-window", hwnd),
  closeTaskbarWindow: (hwnd, pid) => ipcRenderer.invoke("close-taskbar-window", { hwnd, pid }),
  embedSetVisible: (payload) => ipcRenderer.invoke("embed-visible", payload),
  embedLaunch: (payload) => ipcRenderer.invoke("embed-launch", payload),
  embedFileBrowser: (payload) => ipcRenderer.invoke("embed-file-browser", payload),
  embedAttach: (payload) => ipcRenderer.invoke("embed-attach", payload),
  embedBounds: (payload) => ipcRenderer.invoke("embed-bounds", payload),
  embedRelease: (payload) => ipcRenderer.invoke("embed-release", payload),
  embedClose: (payload) => ipcRenderer.invoke("embed-close", payload),
  embedFocus: (payload) => ipcRenderer.invoke("embed-focus", payload),
  braveLaunch: (payload) => ipcRenderer.invoke("brave-launch", payload || {}),
  onBrowserWindowClosed: (fn) => {
    const listener = (_event, payload) => fn(payload);
    ipcRenderer.on("browser-window-closed", listener);
    return () => ipcRenderer.removeListener("browser-window-closed", listener);
  },
  browserLaunch: (payload) => ipcRenderer.invoke("browser-launch", payload || {}),
  browserList: () => ipcRenderer.invoke("browser-list"),
  browserSelect: (id) => ipcRenderer.invoke("browser-select", { id }),
  mediaBlocklistStatus: () => ipcRenderer.invoke("media-blocklist-status"),
  mediaBlocklistUpdate: () => ipcRenderer.invoke("media-blocklist-update"),
  refitDisplay: () => ipcRenderer.invoke("refit-display"),
  quitApp: () => ipcRenderer.invoke("quit-app"),
  setMouseIgnore: (ignore) => ipcRenderer.send("set-mouse-ignore", ignore),
  /** Sync cursor in CSS client space — usable while setIgnoreMouseEvents(true). */
  getCursorClientPoint: () => {
    try {
      return ipcRenderer.sendSync("get-cursor-client-point");
    } catch {
      return null;
    }
  },
  getNetStatus: () => ipcRenderer.invoke("get-net-status"),
  getLiveConnections: () => ipcRenderer.invoke("get-live-connections"),
  getNetTraffic: () => ipcRenderer.invoke("get-net-traffic"),
  getCpuMetrics: () => ipcRenderer.invoke("get-cpu-metrics"),
  getMemMetrics: () => ipcRenderer.invoke("get-mem-metrics"),
  pluginAccess: (action, value) => ipcRenderer.invoke("plugin-access", action, value),
  getConnectManagerStatus: () => ipcRenderer.invoke("connect-manager-status"),
  setConnectManagerEnabled: enabled => ipcRenderer.invoke("connect-manager-enable", enabled),
  copyConnectManagerToken: () => ipcRenderer.invoke("connect-manager-copy-token"),
  testConnectManager: () => ipcRenderer.invoke("connect-manager-test"),
  getResourceStatus: () => ipcRenderer.invoke("get-resource-status"),
  savePerformanceProfile: (profile, expected) => ipcRenderer.invoke("save-performance-profile", profile, expected),
  getSysMetrics: () => ipcRenderer.invoke("get-sys-metrics"),
  getHardwareInfo: () => ipcRenderer.invoke("get-hardware-info"),
  scanHardwarePrerequisites: () => ipcRenderer.invoke("scan-hardware-prerequisites"),
  getConnectPreview: () => ipcRenderer.invoke("get-connect-preview"),
  getHardwareSensorData: () => ipcRenderer.invoke("get-hardware-sensor-data"),
  getTopProcesses: () => ipcRenderer.invoke("get-top-processes"),
  getBootDiagnostics: () => ipcRenderer.invoke("get-boot-diagnostics"),
  getWeather: (location) => ipcRenderer.invoke("get-weather", location),
  getGlobeGrid: () => ipcRenderer.invoke("get-globe-grid"),
  onDisplaysChanged: (fn) => {
    ipcRenderer.on("display-info", (_e, payload) => fn(payload));
  },
  onSettingsUpdated: (fn) => {
    ipcRenderer.on("settings-updated", (_e, payload) => fn(payload));
  },
  onThemesUpdated: (fn) => {
    ipcRenderer.on("themes-updated", (_e, themes) => fn(themes));
  },
  onUpdateCheckResult: (fn) => {
    ipcRenderer.on("update-check-result", (_e, payload) => fn(payload));
  },
  onUpdateAvailable: (fn) => {
    ipcRenderer.on("update-available", (_e, payload) => fn(payload));
  },
  onUpdateCheckProgress: (fn) => {
    const listener = (_event, payload) => fn(payload);
    ipcRenderer.on("update-check-progress", listener);
    return () => ipcRenderer.removeListener("update-check-progress", listener);
  },
  onUpdateInstallProgress: (fn) => {
    const listener = (_event, payload) => fn(payload);
    ipcRenderer.on("update-install-progress", listener);
    return () => ipcRenderer.removeListener("update-install-progress", listener);
  },
  onReceiveWidget: (fn) => {
    ipcRenderer.on("receive-widget", (_e, widget, transferId) => fn(widget, transferId));
  },
  onCancelWidgetTransfer: (fn) => {
    ipcRenderer.on("cancel-widget-transfer", (_e, transferId) => fn(String(transferId || "")));
  },
  onCompleteWidgetTransfer: (fn) => {
    ipcRenderer.on("complete-widget-transfer", (_e, transferId) => fn(String(transferId || "")));
  },
  onRecoverWidgetTransfer: (fn) => {
    ipcRenderer.on("recover-widget-transfer", (_e, transferId, panelId) => fn(String(transferId || ""), String(panelId || "")));
  },
  onShutdownRequested: (fn) => {
    ipcRenderer.on("shutdown-request", () => fn());
  }
});
