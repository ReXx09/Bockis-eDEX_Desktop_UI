const { mergeProfileCommit } = require("./settings-profile-commit");
const performanceProfile = require("../src/renderer/performance-profile");
const monitorLayout = require("../src/renderer/monitor-layout-settings");
const { forDisplay } = require("./display-mapping");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { normalizeFeatures, normalizeWindowsOptions } = require("./windows-theme-manager");
const { WALLPAPERS } = require("./themes");
const packRegistry = require("../src/renderer/pack-registry");
const { normalize: normalizeHardwareDashboard } = require("../src/panels/hardware-dashboard-options");
const { panels: panelVersions } = require("../src/component-versions");
const shortcuts = require("../src/renderer/keyboard-shortcuts");
const quickLaunch = require("./quick-launch");
const WALLPAPER_IDS = new Set(WALLPAPERS.map((wallpaper) => wallpaper.id));

function panelTypeExists(id) {
  return typeof id === "string" && Object.hasOwn(panelVersions, id);
}

function normalizeDisabledPanels(value) {
  return Array.isArray(value) ? Object.keys(panelVersions).filter(id => value.includes(id)) : [];
}

const DEFAULTS = {
  browserId: "brave",
  keyboardShortcuts: shortcuts.defaults,
  disabledPanels: [],
  quickLaunchEntries: [],
  locale: "de",
  firstRun: { schemaVersion: 1, completed: false, showTips: true, windowsIntegrationRequested: false },
  releaseOnboarding: { version: "", tourPending: false },
  panelTours: { seen: {}, disabled: {}, commonSeen: false, desktopSeen: false },
  includeFolders: false,
  snapWidgets: true,
  snapGap: 12,
  theme: "tron",
  windowsThemeFeatures: {
    accentColor: false,
    appsDarkMode: false,
    systemDarkMode: false,
    startTaskbarAccent: false,
    windowTitleAccent: false,
    transparencyEffects: false,
    taskbarAlignment: false,
    taskbarSize: false
  },
  windowsTaskbarAlignment: "center",
  windowsTaskbarSize: "medium",
  wallpaper: "grid",
  wallpaperMotion: true,
  displayWallpapers: {},
  desktopSyncAcrossDisplays: true,
  desktopIconPack: "standard",
  desktopCursorPack: "system",
  panelOpacity: 100,
  contrastMode: "standard",
  windowsWallpaper: "",
  keepThemeWallpaper: false,
  rainmeterEnabled: false,
  startWithWindows: false,
  iconView: "grid",
  gridSize: 32,
  liveGridOnDrag: false,
  liveGridOpacity: 35,
  liveGridCompact: false,
  // LED pixel size vs wallpaper grid (1 = one grid cell).
  clockScale: 1,
  // Highlight color for lit LED cells (hex / rgba).
  clockLedColor: "#ffffff",
  // Show YYYY/MM/DD under the time.
  clockShowDate: true,
  clockDisplayMode: "digital",
  clockDigitalView: "matrix",
  clockTimeFormat: "24h-seconds",
  clockDateFormat: "yy/m/d",
  clockPanelFrame: false,
  ramGaugeMode: "used",
  hardwareDashboard: normalizeHardwareDashboard(),
  // Code-rain glyph size (px) and speed multiplier.
  rainFontSize: 14,
  rainSpeed: 1,
  searchFontSize: 12,
  desktopIconScale: 1,
  desktopFontScale: 1,
  pathIconScale: 1,
  pathFontScale: 1,
  // Shared 2K / 4K layout ruler for every display.
  layoutMode: "2k",
  desktopMouseMode: "desktop",
  uiScale: 1,
  settingsModalWidth: 1420,
  settingsModalHeight: 736,
  panelMenuWidth: 360,
  panelMenuHeight: 520,
  previewModalWidth: 520,
  previewModalHeight: 720,
  favoriteThemes: [],
  // Per-display independent layouts keyed by display.id
  displayLayouts: {},
  displayLayoutSettings: {},
  displayPerformanceProfiles: {},
  // A missing list allows migration from older layouts or portable desktop metadata.
  desktopFavorites: undefined,
  desktopCustomizationDirectory: "",
  searchRoots: [],
  searchLocalDrives: true,
  weatherLocation: "Berlin",
  migrateFiles: false,
  // Fixed programs that can be opened inside program containers.
  pinnedPrograms: [],
  // Random slow H/V grid-line sweep highlight.
  gridLineSweep: true,
  // Concurrent sweep lines (1–8).
  gridSweepCount: 3,
  // Trail length in grid cells (2–24).
  gridSweepLength: 8,
  // Motion speed multiplier (0.2–3).
  gridSweepSpeed: 1,
  // Bottom dock chrome (primary display).
  dockEnabled: true,
  taskbarIntegrationEnabled: false,
  taskDockAutoGrow: true,
  taskDockMaxWidth: 90,
  taskDockTileSize: "standard",
  taskDockShowLabels: true,
  dockFrameStyle: "rounded",
  dockPosition: "bottom",
  dockWidth: 720,
  dockHeight: 72,
  // "theme" follows the active theme; otherwise a validated hex color is used.
  dockLabelColor: "theme",
  windowZoneEnabled: true,
  edgeZoneEnabled: true,
  windowZoneMargins: { left: 18, top: 8, right: 18, bottom: 8 },
  windowZoneUnit: "percent",
  connectionProfiles: [],
  cpuRailEffects: {
    flow: true,
    cores: true,
    glow: true,
    waveforms: true,
    scan: true,
    temperature: true,
    hover: true,
    railMeter: true,
    pins: true
  },
  presets: [],
  activePresetName: "",
  startupPreset: "",
  startupPresetMode: "last"
};

function settingsPath(userData) {
  return path.join(userData, "organizer-settings.json");
}

// Shared validation for scalar fields previously accepted through raw spreads.
function numberSetting(value, fallback, min, max, integer = false) {
  if (!['number', 'string'].includes(typeof value) || (typeof value === 'string' && !value.trim())) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, integer ? Math.round(number) : number));
}
function scalarSettings(raw, fallback = DEFAULTS) {
  const scale = numberSetting(raw.uiScale, fallback.uiScale, 0.4, 1.5);
  const out = { uiScale: scale === 0.72 ? fallback.uiScale : scale };
  for (const [key, min, max, integer] of [
    ['gridSize',12,96,true], ['liveGridOpacity',15,80,true], ['pathIconScale',0.6,2,false],
    ['pathFontScale',0.7,1.8,false], ['desktopIconScale',0.6,2,false], ['desktopFontScale',0.7,1.8,false]
  ]) out[key] = numberSetting(raw[key], fallback[key], min, max, integer);
  for (const key of ['snapWidgets','includeFolders','liveGridOnDrag','liveGridCompact','startWithWindows']) {
    out[key] = typeof raw[key] === 'boolean' ? raw[key] : fallback[key];
  }
  out.iconView = ['grid','list'].includes(raw.iconView) ? raw.iconView : fallback.iconView;
  return out;
}

function normalizeDisplayScales(layouts, fallback) {
  if (!layouts || typeof layouts !== "object" || Array.isArray(layouts)) return {};
  return Object.fromEntries(Object.entries(layouts).filter(([id, value]) => /^-?\d+$/.test(id) && value && typeof value === "object" && !Array.isArray(value)).map(([id, value]) => {
    if (!Object.hasOwn(value, "uiScale")) return [id, value];
    const scale = numberSetting(value.uiScale, fallback, 0.4, 1.5);
    return [id, { ...value, uiScale: scale }];
  }));
}

function defaultSettings() {
  return structuredClone(DEFAULTS);
}

function quarantineCorruptSettings(file, error) {
  const backup = `${file}.corrupt-${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`;
  try {
    fs.renameSync(file, backup);
  } catch (renameError) {
    throw new Error(`Einstellungen sind beschädigt und konnten nicht gesichert werden (${file}): ${renameError.message || renameError}`, {
      cause: error
    });
  }
  console.error(`[settings] Beschädigte Einstellungen wurden zur Sicherung nach ${backup} verschoben: ${error.message || error}`);
}

function writeSettingsAtomically(file, value) {
  const temporary = `${file}.${process.pid}.${crypto.randomBytes(8).toString("hex")}.tmp`;
  let descriptor;
  try {
    descriptor = fs.openSync(temporary, "wx", 0o600);
    fs.writeFileSync(descriptor, JSON.stringify(value, null, 2), "utf8");
    fs.fsyncSync(descriptor);
    fs.closeSync(descriptor);
    descriptor = undefined;
    fs.renameSync(temporary, file);
  } catch (error) {
    if (descriptor !== undefined) fs.closeSync(descriptor);
    try { fs.unlinkSync(temporary); } catch {}
    throw error;
  }
}

function backupPresetState(userData, reason) {
  if (!["migration", "displays", "apply", "startup", "update", "delete"].includes(reason) && !/^release-\d+\.\d+\.\d+(?:\.\d+)?$/.test(reason)) throw new Error("Invalid preset backup reason");
  const file = settingsPath(userData);
  if (!fs.existsSync(file)) return;
  const target = path.join(userData, `organizer-settings.before-preset-${reason}.json`);
  if ((reason === "migration" || reason.startsWith("release-")) && fs.existsSync(target)) return;
  writeSettingsAtomically(target, JSON.parse(fs.readFileSync(file, "utf8")));
}

function loadSettings(userData) {
  const file = settingsPath(userData);
  let text;
  try { text = fs.readFileSync(file, "utf8"); }
  catch (error) {
    if (error.code === "ENOENT") return defaultSettings();
    // A locked/unreadable file is not corrupt. Never replace it with defaults.
    throw new Error(`Einstellungen konnten nicht gelesen werden: ${error.message}`, { cause: error });
  }
  let raw;
  try {
    raw = JSON.parse(text);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("Einstellungsdatei enthält kein JSON-Objekt.");
    }
  } catch (error) {
    quarantineCorruptSettings(file, error);
    return defaultSettings();
  }
  // Normalization bugs must not quarantine an otherwise readable JSON file.
  {
    const defaults = defaultSettings();
    const legacyWindowsColorMode = raw.windowsColorMode;
    const windowsThemeFeatures = raw.windowsThemeFeatures === undefined
      ? ["off", "subtle", "strong"].includes(legacyWindowsColorMode)
        ? normalizeFeatures(undefined, legacyWindowsColorMode)
        : defaults.windowsThemeFeatures
      : normalizeFeatures(raw.windowsThemeFeatures, legacyWindowsColorMode);
    delete raw.hwinfoLogPath;
    delete raw.windowsColorMode;
    return {
      ...defaults,
      ...raw,
      keyboardShortcuts: shortcuts.load(raw.keyboardShortcuts),
      disabledPanels: normalizeDisabledPanels(raw.disabledPanels),
      quickLaunchEntries: quickLaunch.normalizeEntries(raw.quickLaunchEntries),
      firstRun: normalizeFirstRun(raw.firstRun, true),
      releaseOnboarding: normalizeReleaseOnboarding(raw.releaseOnboarding),
      panelTours: normalizePanelTours(raw.panelTours),
      locale: ["zh-Hant", "de", "en"].includes(String(raw.locale)) ? String(raw.locale) : DEFAULTS.locale,
      windowsThemeFeatures,
      windowsTaskbarAlignment: normalizeWindowsOptions(raw).taskbarAlignment,
      windowsTaskbarSize: normalizeWindowsOptions(raw).taskbarSize,
      wallpaper: normalizeWallpaper(raw.wallpaper),
      wallpaperMotion: raw.wallpaperMotion !== false,
      displayWallpapers: normalizeDisplayWallpapers(raw.displayWallpapers),
      desktopSyncAcrossDisplays: raw.desktopSyncAcrossDisplays !== false,
      desktopIconPack: normalizeDesktopIconPack(raw.desktopIconPack),
      desktopCursorPack: normalizeDesktopCursorPack(raw.desktopCursorPack),
      panelOpacity: normalizePanelOpacity(raw.panelOpacity),
      contrastMode: raw.contrastMode === "high" ? "high" : "standard",
      keepThemeWallpaper: raw.keepThemeWallpaper === true,
      windowsWallpaper: typeof raw.windowsWallpaper === "string" ? raw.windowsWallpaper.trim() : DEFAULTS.windowsWallpaper,
      rainmeterEnabled: raw.rainmeterEnabled === true,
      startWithWindows: raw.startWithWindows === true,
      displayLayoutSettings: monitorLayout.profiles(raw.displayLayoutSettings),
      displayPerformanceProfiles: performanceProfile.profiles(raw.displayPerformanceProfiles),
      displayLayouts: normalizeDisplayScales(raw.displayLayouts, scalarSettings(raw).uiScale),
      desktopCustomizationDirectory: typeof raw.desktopCustomizationDirectory === "string"
        ? raw.desktopCustomizationDirectory.trim().slice(0, 2048) : "",
      desktopFavorites: Array.isArray(raw.desktopFavorites)
        ? [...new Set(raw.desktopFavorites.map((value) => String(value || "").trim()).filter(Boolean))]
        : DEFAULTS.desktopFavorites,
      ...scalarSettings(raw),
      desktopMouseMode: raw.desktopMouseMode === "overlay" ? "overlay" : "desktop",
      layoutMode: raw.layoutMode === "4k" ? "4k" : "2k",
      settingsModalWidth: Number.isFinite(Number(raw.settingsModalWidth))
        ? Math.max(760, Math.min(1600, Math.round(Number(raw.settingsModalWidth))))
        : DEFAULTS.settingsModalWidth,
      settingsModalHeight: Number.isFinite(Number(raw.settingsModalHeight))
        ? Math.max(480, Math.min(900, Math.round(Number(raw.settingsModalHeight))))
        : DEFAULTS.settingsModalHeight,
      panelMenuWidth: Number.isFinite(Number(raw.panelMenuWidth))
        ? Math.max(240, Math.min(640, Math.round(Number(raw.panelMenuWidth))))
        : DEFAULTS.panelMenuWidth,
      panelMenuHeight: Number.isFinite(Number(raw.panelMenuHeight))
        ? Math.max(240, Math.min(900, Math.round(Number(raw.panelMenuHeight))))
        : DEFAULTS.panelMenuHeight,
      previewModalWidth: Number.isFinite(Number(raw.previewModalWidth))
        ? Math.max(360, Math.min(900, Math.round(Number(raw.previewModalWidth))))
        : DEFAULTS.previewModalWidth,
      previewModalHeight: Number.isFinite(Number(raw.previewModalHeight))
        ? Math.max(360, Math.min(1000, Math.round(Number(raw.previewModalHeight))))
        : DEFAULTS.previewModalHeight,
      favoriteThemes: Array.isArray(raw.favoriteThemes)
        ? [...new Set(raw.favoriteThemes.map((value) => String(value || "").trim()).filter(Boolean))]
        : defaults.favoriteThemes,
      clockScale: Number.isFinite(Number(raw.clockScale))
        ? Math.max(0.25, Math.min(2, Number(raw.clockScale)))
        : DEFAULTS.clockScale,
      clockLedColor: typeof raw.clockLedColor === "string" && raw.clockLedColor
        ? String(raw.clockLedColor).trim()
        : DEFAULTS.clockLedColor,
      clockShowDate: raw.clockShowDate !== false,
      clockDisplayMode: raw.clockDisplayMode === "analog" ? "analog" : DEFAULTS.clockDisplayMode,
      clockDigitalView: ["matrix", "segment", "text"].includes(String(raw.clockDigitalView))
        ? String(raw.clockDigitalView)
        : DEFAULTS.clockDigitalView,
      clockPanelFrame: raw.clockPanelFrame === true,
      hardwareDashboard: normalizeHardwareDashboard(raw.hardwareDashboard),
      ramGaugeMode: ["used", "free", "cached", "available", "total"].includes(String(raw.ramGaugeMode))
        ? String(raw.ramGaugeMode)
        : DEFAULTS.ramGaugeMode,
      rainFontSize: Number.isFinite(Number(raw.rainFontSize))
        ? Math.max(8, Math.min(72, Math.round(Number(raw.rainFontSize))))
        : DEFAULTS.rainFontSize,
      rainSpeed: Number.isFinite(Number(raw.rainSpeed))
        ? Math.max(0.1, Math.min(8, Number(raw.rainSpeed)))
        : DEFAULTS.rainSpeed,
      searchFontSize: Number.isFinite(Number(raw.searchFontSize))
        ? Math.max(8, Math.min(72, Math.round(Number(raw.searchFontSize))))
        : DEFAULTS.searchFontSize,
      searchRoots: Array.isArray(raw.searchRoots) ? raw.searchRoots.filter(Boolean) : [],
      searchLocalDrives: raw.searchLocalDrives !== false,
      weatherLocation: typeof raw.weatherLocation === "string" && raw.weatherLocation.trim()
        ? raw.weatherLocation.trim().slice(0, 128)
        : DEFAULTS.weatherLocation,
      cpuRailEffects: {
        ...DEFAULTS.cpuRailEffects,
        ...(raw.cpuRailEffects && typeof raw.cpuRailEffects === "object" ? Object.fromEntries(
          Object.keys(DEFAULTS.cpuRailEffects).map((key) => [key, raw.cpuRailEffects[key] !== false])
        ) : {})
      },
      dockPosition: raw.dockPosition === "top" ? "top" : DEFAULTS.dockPosition,
      dockLabelColor: normalizeDockLabelColor(raw.dockLabelColor),
      migrateFiles: Boolean(raw.migrateFiles),
      pinnedPrograms: Array.isArray(raw.pinnedPrograms)
        ? raw.pinnedPrograms
          .filter((item) => item && item.path)
          .map((item) => ({
            id: String(item.id || `pin${Date.now()}`),
            name: String(item.name || "").trim() || require("path").basename(String(item.path)),
            path: String(item.path)
          }))
        : [],
      gridLineSweep: raw.gridLineSweep !== false,
      gridSweepCount: Number.isFinite(Number(raw.gridSweepCount))
        ? Math.max(1, Math.min(8, Math.round(Number(raw.gridSweepCount))))
        : DEFAULTS.gridSweepCount,
      gridSweepLength: Number.isFinite(Number(raw.gridSweepLength))
        ? Math.max(2, Math.min(24, Math.round(Number(raw.gridSweepLength))))
        : DEFAULTS.gridSweepLength,
      gridSweepSpeed: Number.isFinite(Number(raw.gridSweepSpeed))
        ? Math.max(0.2, Math.min(3, Math.round(Number(raw.gridSweepSpeed) * 20) / 20))
        : DEFAULTS.gridSweepSpeed,
      dockEnabled: raw.dockEnabled !== false,
      taskbarIntegrationEnabled: raw.taskbarIntegrationEnabled === true,
      taskDockAutoGrow: raw.taskDockAutoGrow !== false,
      taskDockMaxWidth: Number.isFinite(Number(raw.taskDockMaxWidth))
        ? Math.max(50, Math.min(100, Math.round(Number(raw.taskDockMaxWidth))))
        : DEFAULTS.taskDockMaxWidth,
      taskDockTileSize: ["compact", "standard", "large"].includes(raw.taskDockTileSize)
        ? raw.taskDockTileSize
        : DEFAULTS.taskDockTileSize,
      taskDockShowLabels: raw.taskDockShowLabels !== false,
      dockFrameStyle: ["rounded", "trapezoid", "rect"].includes(String(raw.dockFrameStyle || "").toLowerCase())
        ? String(raw.dockFrameStyle).toLowerCase()
        : DEFAULTS.dockFrameStyle,
      dockWidth: Number.isFinite(Number(raw.dockWidth))
        ? Math.max(200, Math.min(2400, Math.round(Number(raw.dockWidth))))
        : DEFAULTS.dockWidth,
      dockHeight: Number.isFinite(Number(raw.dockHeight))
        ? Math.max(40, Math.min(160, Math.round(Number(raw.dockHeight))))
        : DEFAULTS.dockHeight,
      windowZoneEnabled: raw.windowZoneEnabled !== false,
      edgeZoneEnabled: raw.edgeZoneEnabled !== false,
      windowZoneMargins: normalizeWindowZoneMargins(raw.windowZoneMargins),
      windowZoneUnit: raw.windowZoneUnit === "raster" ? "raster" : "percent",
      connectionProfiles: normalizeConnectionProfiles(raw.connectionProfiles),
      presets: normalizePresets(raw.presets),
      activePresetName: normalizePresets(raw.presets).some(p => p.name === raw.activePresetName) ? raw.activePresetName : "",
      startupPreset: typeof raw.startupPreset === "string" ? raw.startupPreset.trim().slice(0, 80) : "",
      startupPresetMode: raw.startupPresetMode === "preset" ? "preset" : "last"
    };
  }
}

function normalizeWindowZoneMargins(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    left: clampPercent(source.left, DEFAULTS.windowZoneMargins.left),
    top: clampPercent(source.top, DEFAULTS.windowZoneMargins.top),
    right: clampPercent(source.right, DEFAULTS.windowZoneMargins.right),
    bottom: clampPercent(source.bottom, DEFAULTS.windowZoneMargins.bottom)
  };
}

function clampPercent(value, fallback) {
  return Number.isFinite(Number(value))
    ? Math.max(0, Math.min(45, Math.round(Number(value))))
    : fallback;
}

function normalizeDockLabelColor(value) {
  const color = String(value || "").trim();
  return color === "theme" || /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : DEFAULTS.dockLabelColor;
}

function normalizeDisplayWallpapers(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([id, wallpaper]) => /^\d{1,20}$/.test(id) && (WALLPAPER_IDS.has(String(wallpaper)) || packRegistry.scene(wallpaper)))
    .map(([id, wallpaper]) => [id, String(wallpaper)]));
}

function normalizeWallpaper(value) {
  return WALLPAPER_IDS.has(value) || (typeof value === "string" && packRegistry.scene(value)) ? value : DEFAULTS.wallpaper;
}

function normalizeDesktopIconPack(value) {
  if (typeof value === "string" && packRegistry.hasIcons(value)) return value;
  return ["standard", "cyan", "mono", "contrast"].includes(value) ? value : "standard";
}

function normalizeDesktopCursorPack(value) {
  return ["system", "precision", "large"].includes(value) ? value : "system";
}

function normalizePanelOpacity(value) {
  return Number.isFinite(Number(value)) ? Math.max(50, Math.min(100, Math.round(Number(value)))) : 100;
}

function normalizeConnectionProfiles(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((profile) => profile && typeof profile === "object" && profile.name)
    .slice(0, 50)
    .map((profile) => ({
      id: String(profile.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      name: String(profile.name).trim().slice(0, 80),
      type: "ssh",
      host: String(profile.host || "").trim().slice(0, 255),
      user: String(profile.user || "").trim().slice(0, 255),
      port: Number.isInteger(Number(profile.port)) ? Math.max(1, Math.min(65535, Number(profile.port))) : 22,
      identityFile: String(profile.identityFile || "").trim().slice(0, 1024),
      target: ""
    }))
    .filter((profile) => profile.host && profile.user);
}

function normalizePresets(value) {
  return require("../src/renderer/preset-model").normalize(value);
}

function normalizeFirstRun(value, existing = false) {
  const data = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    schemaVersion: 1,
    completed: typeof data.completed === "boolean" ? data.completed : existing,
    showTips: data.showTips !== false,
    windowsIntegrationRequested: data.windowsIntegrationRequested === true
  };
}

function normalizeReleaseOnboarding(value) {
  const version = typeof value?.version === "string" && /^\d+\.\d+\.\d+(?:\.\d+)?$/.test(value.version) && require("./update-checker").versionParts(value.version) ? value.version : "";
  return {version, tourPending: Boolean(version && value.tourPending === true)};
}

function normalizePanelTours(value) {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const clean = (records) => {
    const result = {};
    if (!records || typeof records !== "object" || Array.isArray(records)) return result;
    for (const [key, flag] of Object.entries(records)) {
      if (/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(key) && flag === true) result[key] = true;
    }
    return result;
  };
  return {
    seen: clean(input.seen),
    disabled: clean(input.disabled),
    commonSeen: input.commonSeen === true,
    desktopSeen: input.desktopSeen === true
  };
}

function saveSettings(userData, next, options = {}) {
  const current = loadSettings(userData);
  if (Object.hasOwn(options, "performanceCommit")) {
    if (Object.hasOwn(next, "displayPerformanceProfiles")) throw new Error("Conflicting performance profile writes");
    next = { ...next, displayPerformanceProfiles: mergeProfileCommit(current, options.displayId, options.performanceCommit) };
  }
  const merged = {
    ...current,
    ...next,
    displayPerformanceProfiles: performanceProfile.profiles(next.displayPerformanceProfiles ?? current.displayPerformanceProfiles),
    firstRun: normalizeFirstRun(next.firstRun !== undefined ? next.firstRun : current.firstRun),
    releaseOnboarding: normalizeReleaseOnboarding(next.releaseOnboarding ?? current.releaseOnboarding),
    panelTours: normalizePanelTours(next.panelTours !== undefined ? next.panelTours : current.panelTours),
    locale: ["zh-Hant", "de", "en"].includes(String(next.locale ?? current.locale))
      ? String(next.locale ?? current.locale)
      : current.locale,
    windowsThemeFeatures: next.windowsThemeFeatures !== undefined
      ? normalizeFeatures(next.windowsThemeFeatures)
      : current.windowsThemeFeatures,
    windowsTaskbarAlignment: normalizeWindowsOptions(
      next.windowsTaskbarAlignment !== undefined || next.windowsTaskbarSize !== undefined
        ? {
        windowsTaskbarAlignment: next.windowsTaskbarAlignment ?? current.windowsTaskbarAlignment,
        windowsTaskbarSize: next.windowsTaskbarSize ?? current.windowsTaskbarSize
        }
        : current
    ).taskbarAlignment,
    windowsTaskbarSize: normalizeWindowsOptions(
      next.windowsTaskbarAlignment !== undefined || next.windowsTaskbarSize !== undefined
        ? {
          windowsTaskbarAlignment: next.windowsTaskbarAlignment ?? current.windowsTaskbarAlignment,
          windowsTaskbarSize: next.windowsTaskbarSize ?? current.windowsTaskbarSize
        }
        : current
    ).taskbarSize,
    wallpaper: normalizeWallpaper(next.wallpaper ?? current.wallpaper),
    wallpaperMotion: (next.wallpaperMotion ?? current.wallpaperMotion) !== false,
    displayWallpapers: next.displayWallpapers !== undefined
      ? normalizeDisplayWallpapers(next.displayWallpapers)
      : current.displayWallpapers,
    desktopSyncAcrossDisplays: next.desktopSyncAcrossDisplays !== undefined
      ? Boolean(next.desktopSyncAcrossDisplays)
      : current.desktopSyncAcrossDisplays,
    desktopCustomizationDirectory: typeof next.desktopCustomizationDirectory === "string"
      ? next.desktopCustomizationDirectory.trim().slice(0, 2048) : current.desktopCustomizationDirectory,
    desktopIconPack: normalizeDesktopIconPack(next.desktopIconPack ?? current.desktopIconPack),
    desktopCursorPack: normalizeDesktopCursorPack(next.desktopCursorPack ?? current.desktopCursorPack),
    panelOpacity: normalizePanelOpacity(next.panelOpacity ?? current.panelOpacity),
    contrastMode: (next.contrastMode ?? current.contrastMode) === "high" ? "high" : "standard",
    keepThemeWallpaper: next.keepThemeWallpaper !== undefined
      ? Boolean(next.keepThemeWallpaper)
      : current.keepThemeWallpaper,
    windowsWallpaper: typeof (next.windowsWallpaper ?? current.windowsWallpaper) === "string"
      ? String(next.windowsWallpaper ?? current.windowsWallpaper).trim()
      : current.windowsWallpaper,
    rainmeterEnabled: next.rainmeterEnabled !== undefined
      ? Boolean(next.rainmeterEnabled)
      : current.rainmeterEnabled,
    clockScale: Number.isFinite(Number(next.clockScale ?? current.clockScale))
      ? Math.max(0.25, Math.min(2, Number(next.clockScale ?? current.clockScale)))
      : current.clockScale,
    clockShowDate: next.clockShowDate !== undefined ? Boolean(next.clockShowDate) : current.clockShowDate,
    clockDisplayMode: next.clockDisplayMode === undefined
      ? current.clockDisplayMode
      : next.clockDisplayMode === "analog" ? "analog" : "digital",
    clockDigitalView: ["matrix", "segment", "text"].includes(String(next.clockDigitalView ?? current.clockDigitalView))
      ? String(next.clockDigitalView ?? current.clockDigitalView)
      : current.clockDigitalView,
    clockPanelFrame: next.clockPanelFrame !== undefined
      ? Boolean(next.clockPanelFrame)
      : current.clockPanelFrame,
    dockLabelColor: normalizeDockLabelColor(next.dockLabelColor ?? current.dockLabelColor),
    hardwareDashboard: normalizeHardwareDashboard(next.hardwareDashboard ?? current.hardwareDashboard),
    ramGaugeMode: ["used", "free", "cached", "available", "total"].includes(String(next.ramGaugeMode ?? current.ramGaugeMode))
      ? String(next.ramGaugeMode ?? current.ramGaugeMode)
      : current.ramGaugeMode,
    rainFontSize: Number.isFinite(Number(next.rainFontSize ?? current.rainFontSize))
      ? Math.max(8, Math.min(72, Math.round(Number(next.rainFontSize ?? current.rainFontSize))))
      : current.rainFontSize,
    rainSpeed: Number.isFinite(Number(next.rainSpeed ?? current.rainSpeed))
      ? Math.max(0.1, Math.min(8, Number(next.rainSpeed ?? current.rainSpeed)))
      : current.rainSpeed,
    searchFontSize: Number.isFinite(Number(next.searchFontSize ?? current.searchFontSize))
      ? Math.max(8, Math.min(72, Math.round(Number(next.searchFontSize ?? current.searchFontSize))))
      : current.searchFontSize,
    desktopMouseMode: (next.desktopMouseMode ?? current.desktopMouseMode) === "overlay" ? "overlay" : "desktop",
    layoutMode: (next.layoutMode ?? current.layoutMode) === "4k" ? "4k" : "2k",
    settingsModalWidth: Number.isFinite(Number(next.settingsModalWidth ?? current.settingsModalWidth))
      ? Math.max(760, Math.min(1600, Math.round(Number(next.settingsModalWidth ?? current.settingsModalWidth))))
      : current.settingsModalWidth,
    settingsModalHeight: Number.isFinite(Number(next.settingsModalHeight ?? current.settingsModalHeight))
      ? Math.max(480, Math.min(900, Math.round(Number(next.settingsModalHeight ?? current.settingsModalHeight))))
      : current.settingsModalHeight,
    panelMenuWidth: Number.isFinite(Number(next.panelMenuWidth ?? current.panelMenuWidth))
      ? Math.max(240, Math.min(640, Math.round(Number(next.panelMenuWidth ?? current.panelMenuWidth))))
      : current.panelMenuWidth,
    panelMenuHeight: Number.isFinite(Number(next.panelMenuHeight ?? current.panelMenuHeight))
      ? Math.max(240, Math.min(900, Math.round(Number(next.panelMenuHeight ?? current.panelMenuHeight))))
      : current.panelMenuHeight,
    previewModalWidth: Number.isFinite(Number(next.previewModalWidth ?? current.previewModalWidth))
      ? Math.max(360, Math.min(900, Math.round(Number(next.previewModalWidth ?? current.previewModalWidth))))
      : current.previewModalWidth,
    previewModalHeight: Number.isFinite(Number(next.previewModalHeight ?? current.previewModalHeight))
      ? Math.max(360, Math.min(1000, Math.round(Number(next.previewModalHeight ?? current.previewModalHeight))))
      : current.previewModalHeight,
    favoriteThemes: Array.isArray(next.favoriteThemes)
      ? [...new Set(next.favoriteThemes.map((value) => String(value || "").trim()).filter(Boolean))]
      : current.favoriteThemes,
    searchLocalDrives: next.searchLocalDrives !== undefined
      ? Boolean(next.searchLocalDrives)
      : current.searchLocalDrives,
    weatherLocation: typeof (next.weatherLocation ?? current.weatherLocation) === "string"
      && String(next.weatherLocation ?? current.weatherLocation).trim()
      ? String(next.weatherLocation ?? current.weatherLocation).trim().slice(0, 128)
      : current.weatherLocation,
    migrateFiles: next.migrateFiles !== undefined ? Boolean(next.migrateFiles) : current.migrateFiles,
    pinnedPrograms: next.pinnedPrograms !== undefined
      ? (Array.isArray(next.pinnedPrograms) ? next.pinnedPrograms : current.pinnedPrograms)
      : current.pinnedPrograms,
    gridLineSweep: next.gridLineSweep !== undefined
      ? Boolean(next.gridLineSweep)
      : current.gridLineSweep,
    gridSweepCount: Number.isFinite(Number(next.gridSweepCount ?? current.gridSweepCount))
      ? Math.max(1, Math.min(8, Math.round(Number(next.gridSweepCount ?? current.gridSweepCount))))
      : current.gridSweepCount,
    gridSweepLength: Number.isFinite(Number(next.gridSweepLength ?? current.gridSweepLength))
      ? Math.max(2, Math.min(24, Math.round(Number(next.gridSweepLength ?? current.gridSweepLength))))
      : current.gridSweepLength,
    gridSweepSpeed: Number.isFinite(Number(next.gridSweepSpeed ?? current.gridSweepSpeed))
      ? Math.max(0.2, Math.min(3, Math.round(Number(next.gridSweepSpeed ?? current.gridSweepSpeed) * 20) / 20))
      : current.gridSweepSpeed,
    dockEnabled: next.dockEnabled !== undefined ? Boolean(next.dockEnabled) : current.dockEnabled,
    taskbarIntegrationEnabled: next.taskbarIntegrationEnabled !== undefined
      ? Boolean(next.taskbarIntegrationEnabled)
      : current.taskbarIntegrationEnabled,
    taskDockAutoGrow: next.taskDockAutoGrow !== undefined
      ? Boolean(next.taskDockAutoGrow)
      : current.taskDockAutoGrow,
    taskDockMaxWidth: Number.isFinite(Number(next.taskDockMaxWidth ?? current.taskDockMaxWidth))
      ? Math.max(50, Math.min(100, Math.round(Number(next.taskDockMaxWidth ?? current.taskDockMaxWidth))))
      : current.taskDockMaxWidth,
    taskDockTileSize: ["compact", "standard", "large"].includes(next.taskDockTileSize)
      ? next.taskDockTileSize
      : current.taskDockTileSize,
    taskDockShowLabels: next.taskDockShowLabels !== undefined
      ? Boolean(next.taskDockShowLabels)
      : current.taskDockShowLabels,
    dockFrameStyle: ["rounded", "trapezoid", "rect"].includes(
      String(next.dockFrameStyle ?? current.dockFrameStyle ?? "").toLowerCase()
    )
      ? String(next.dockFrameStyle ?? current.dockFrameStyle).toLowerCase()
      : current.dockFrameStyle,
    dockWidth: Number.isFinite(Number(next.dockWidth ?? current.dockWidth))
      ? Math.max(200, Math.min(2400, Math.round(Number(next.dockWidth ?? current.dockWidth))))
      : current.dockWidth,
    dockHeight: Number.isFinite(Number(next.dockHeight ?? current.dockHeight))
      ? Math.max(40, Math.min(160, Math.round(Number(next.dockHeight ?? current.dockHeight))))
      : current.dockHeight,
    windowZoneEnabled: next.windowZoneEnabled !== undefined
      ? Boolean(next.windowZoneEnabled)
      : current.windowZoneEnabled,
    edgeZoneEnabled: next.edgeZoneEnabled !== undefined
      ? Boolean(next.edgeZoneEnabled)
      : current.edgeZoneEnabled !== false,
    windowZoneUnit: ["raster", "percent"].includes(next.windowZoneUnit) ? next.windowZoneUnit : (current.windowZoneUnit || "percent"),
    windowZoneMargins: next.windowZoneMargins !== undefined
      ? normalizeWindowZoneMargins(next.windowZoneMargins)
      : current.windowZoneMargins,
    connectionProfiles: next.connectionProfiles !== undefined
      ? normalizeConnectionProfiles(next.connectionProfiles)
      : current.connectionProfiles,
    presets: next.presets !== undefined
      ? normalizePresets(next.presets)
      : current.presets,
    startupPreset: typeof (next.startupPreset ?? current.startupPreset) === "string"
      ? String(next.startupPreset ?? current.startupPreset).trim().slice(0, 80)
      : "",
    startupPresetMode: (next.startupPresetMode ?? current.startupPresetMode) === "preset" ? "preset" : "last",
    displayLayouts: next.displayLayouts
      ? (options.replaceDisplayLayouts ? { ...next.displayLayouts } : { ...current.displayLayouts, ...next.displayLayouts })
      : current.displayLayouts
  };
  // Allow full replace of one display layout via displayLayoutPatch
  if (next.displayLayoutPatch) {
    const { displayId, layout, display } = next.displayLayoutPatch;
    merged.displayLayouts = {
      ...merged.displayLayouts,
      [String(displayId)]: forDisplay(layout, display)
    };
    delete merged.displayLayoutPatch;
  }
  if (!merged.presets.some(preset => preset.name === merged.activePresetName)) merged.activePresetName = "";
  if (!merged.presets.some((preset) => preset.name === merged.startupPreset)) {
    merged.startupPreset = "";
    merged.startupPresetMode = "last";
  }
  Object.assign(merged, scalarSettings(next, current));
  merged.keyboardShortcuts = shortcuts.validate(next.keyboardShortcuts ?? current.keyboardShortcuts);
  merged.disabledPanels = normalizeDisabledPanels(next.disabledPanels ?? current.disabledPanels);
  merged.quickLaunchEntries = quickLaunch.normalizeEntries(next.quickLaunchEntries ?? current.quickLaunchEntries);
  merged.displayLayoutSettings = monitorLayout.profiles(merged.displayLayoutSettings);
  merged.displayLayouts = monitorLayout.normalizeSavedLayouts(normalizeDisplayScales(merged.displayLayouts, merged.uiScale), merged);
  delete merged.windowsColorMode;
  delete merged.refreshStartupPreset;
  writeSettingsAtomically(settingsPath(userData), merged);
  return merged;
}

module.exports = { DEFAULTS, loadSettings, saveSettings, backupPresetState, panelTypeExists };
