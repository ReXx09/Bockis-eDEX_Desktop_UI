const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const {
  cardToolsHtml,
  closeCardMenus,
  openMenuPopup,
  openCardMenu,
  deskIconAt,
  setupDesktopClickThrough,
  itemFromDeskNode
} = window.edexRendererPanels || {};
const {
  REMOVED_PANELS,
  DEFAULT_DESKTOP_PRIMARY,
  DEFAULT_DESKTOP_SECONDARY,
  PANEL_META,
  PANEL_ICON_CHOICES,
  PANEL_ICON_IDS
} = window.edexPanelCatalog;

const FILE_FORMAT_FILTERS = [
  { id: "documents", label: "Dokumente" },
  { id: "images", label: "Bilder" },
  { id: "videos", label: "Videos" },
  { id: "audio", label: "Audio" },
  { id: "archives", label: "Archive" },
  { id: "apps", label: "Anwendungen" },
  { id: "other", label: "Sonstige" }
];

const DESK_FILTERS = [
  { id: "all", label: "Alle" },
  { id: "favorites", label: "Favoriten" },
  { id: "folders", label: "Ordner" },
  { id: "icons", label: "Symbole" },
  ...FILE_FORMAT_FILTERS
];

const WEATHER_LOCATION_PRESETS = [
  "Berlin",
  "Hamburg",
  "München",
  "Köln",
  "Frankfurt am Main",
  "Stuttgart",
  "Traunreut",
  "Wien",
  "Zürich"
];

let MACOS_TAGS = [];

const fileStageCtx = window.edexFileStageCtx;
let terminalGridMode = "1x1";
let terminalNextPane = 1;
const terminalPaneIds = [];
const terminalBuffers = new Map();
const terminalStarted = new Set();
const terminalInstances = new Map();
const terminalFitAddons = new Map();
const terminalResizeObservers = new Map();
const terminalCwds = new Map();
const terminalShells = new Map();
const terminalModes = new Map();
const terminalSshOptions = new Map();
const terminalBrowserState = new Map();
const terminalBrowserTimers = new Map();
let terminalBridgeBound = false;
let taskbarDockItems = [];
let taskbarWindowItems = [];
const taskbarWindowIconCache = new Map();
let taskbarWindowTimer = null;
let taskbarWindowRefreshBusy = false;
let taskbarDockLoaded = false;
let taskbarDockLoadPromise = null;
let taskbarDockRetryTimer = null;
let taskbarDockLoadAttempts = 0;

function logUiAction(event, message, details) {
  window.edex?.logAction?.(event, message, details);
}

function bindUiErrorLogging() {
  window.addEventListener("error", (event) => {
    window.edex?.logError?.("renderer.error", event.message || "Unbekannter Renderer-Fehler", {
      source: event.filename,
      line: event.lineno,
      column: event.colno
    });
  });
  window.addEventListener("unhandledrejection", (event) => {
    window.edex?.logError?.("renderer.unhandledrejection", String(event.reason?.message || event.reason || "Unbehandelte Promise-Ablehnung"));
  });
}

const state = {
  bootstrap: null,
  settings: {},
  displays: [],
  displayId: null,
  displayIndex: 0,
  primary: true,
  displayUiScale: null,
  displayDockEnabled: null,
  displayDockSettings: null,
  bounds: null,
  scaleFactor: 1,
  physicalSize: null,
  themes: [],
  wallpapers: [],
  themeName: "tron",
  theme: null,
  appVersion: "",
  updateResult: null,
  windowsColors: null,
  scan: null,
  plan: null,
  includeFolders: false,
  iconView: "grid",
  busy: false,
  pathCards: [],
  activePathId: null,
  fileClipboard: { paths: [], cut: false },
  layout: {},
  desktopStage: { ...DEFAULT_DESKTOP_PRIMARY },
  desktopEnabled: true,
  desktopLocked: false,
  desktopFilter: "all",
  desktopGrouped: false,
  desktopFavorites: [],
  desktopIconScale: 1,
  desktopSymbolStyle: "bockis",
  desktopFontScale: 1,
  desktopTabId: "classify",
  desktopFolderTabs: [],
  iconPositions: {},
  zTop: 10,
  clockTimer: null,
  calCursor: new Date(),
  calSelected: null,
  calNotes: {},
  desktopListing: null,
  cockpitRaf: null,
  cockpitMatrixTimer: null,
  cassetteRaf: null,
  ddjRaf: null,
  ddjResizeObs: null,
  cpuRailRaf: null,
  dockTimer: null,
  dockRaf: null
  ,weatherTimer: null
};
window.edexRendererState = state;
window.edexDesktopCustomizations.listDesktopItems = () => desktopItems().filter(item =>
  item.path && !isVirtualPath(item.path) && !["drive", "thispc", "recycle"].includes(item.kind) && !isDriveRoot(item.path));
window.edexDesktopCustomizations.onChange = () => {
  if (document.getElementById("desk-filter-bar")) {
    if ((state.desktopFilter || "").startsWith("c_") && !window.edexDesktopCustomizations.customFilterIds().includes(state.desktopFilter)) {
      state.desktopFilter = "all";
      persistLayout().catch((error) => console.warn("Desktop filter could not be saved:", error));
    }
    refreshDesktopFilters();
    arrangeDesktop();
  }
};

function defaultDesktop() {
  return { ...(state.primary ? DEFAULT_DESKTOP_PRIMARY : DEFAULT_DESKTOP_SECONDARY) };
}

function panelBody(id) {
  return window.edexRendererPanels.panelBody(id);
}
function bindDesktopIconClicks() {
  if (document.documentElement.dataset.iconClicksBound === "1") return;
  document.documentElement.dataset.iconClicksBound = "1";
  let pairCtrl = false;
  let lastPath = "";
  let lastAt = 0;
  const runActivate = (icon, ctrl) => {
    if (!icon) return;
    holdOverlayHits(500);
    const pathStage = icon.closest(".path-stage");
    const cardId = pathStage?.dataset.pathStage;
    const card = cardId ? state.pathCards.find((item) => item.id === cardId) : null;
    const item = itemFromDeskNode(icon);
    if (card && item?.isDirectory && !ctrl) {
      navigatePathCard(card, item.path, item.name);
      return;
    }
    activateDesktopItem(item, { ctrl });
  };
  // Prefer native detail===2; also accept a timed second click (some overlay builds drop detail).
  document.addEventListener("click", (event) => {
    if (event.button !== 0) return;
    if (window.edexDesktopLayout.isInteractiveClickTarget(event.target)) return;
    const icon = event.target?.closest?.(".desk-icon[data-path]") || deskIconAt(event.clientX, event.clientY);
    if (!icon) return;
    holdOverlayHits(1500);
    if (event.ctrlKey || event.metaKey) pairCtrl = true;
    const path = icon.dataset.path || "";
    const now = Date.now();
    const timedDbl = now - lastAt < 500 && lastPath === path;
    lastAt = now;
    lastPath = path;
    if (event.detail !== 2 && !timedDbl) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const ctrl = event.ctrlKey || event.metaKey || pairCtrl;
    pairCtrl = false;
    runActivate(icon, ctrl);
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || document.querySelector(".live-grid-overlay")) return;
    const selected = document.querySelector(
      "#desktop-stage .desk-icon.selected[data-path], .path-stage .desk-icon.selected[data-path]"
    );
    if (!selected) return;
    event.preventDefault();
    runActivate(selected, event.ctrlKey || event.metaKey);
  }, true);
}

let overlayHoldTimer = 0;
function holdOverlayHits(ms = 800) {
  // A timed desktop click must not release a modal's mouse hold.
  document.body.classList.add("is-ui-hold-temporary");
  window.edex?.setMouseIgnore?.(false);
  clearTimeout(overlayHoldTimer);
  overlayHoldTimer = setTimeout(() => {
    document.body.classList.remove("is-ui-hold-temporary");
  }, ms);
}

function activateDesktopItem(item, { ctrl = false } = {}) {
  if (!item?.path && !item?.targetPath) {
    toast("Dieser Eintrag kann nicht geöffnet werden");
    return;
  }
  document.body.classList.remove("is-file-drag-armed", "is-file-dragging");
  window.edex?.setFileDragArmed?.(false);
  window.edex?.cancelFileDragPrepare?.();
  hideFileDragGhost();
  holdOverlayHits(500);
  if (item.kind === "thispc") {
    if (!state.layout.drives) {
      addPanel("drives").catch((err) => toast(err?.message || "Laufwerke konnten nicht geöffnet werden"));
    } else {
      state.layout.drives = { ...state.layout.drives, minimized: false };
      rebuildWorkspace();
    }
    return;
  }
  if (item.kind === "recycle") {
    toast("Der Papierkorb ist derzeit nicht als integrierter Ordner verfügbar");
    return;
  }
  const folder = resolveFolderForTab(item);
  if (ctrl) {
    if (folder) {
      openFolderInDesktopTab(folder);
      return;
    }
    toast("請對資料夾（或資料夾捷徑）使用 Ctrl+雙擊");
    return;
  }
  const openPath = folder?.path || item.path || item.targetPath;
  if (!openPath) {
    toast("Dieser Eintrag kann nicht geöffnet werden");
    return;
  }
  const title = folder?.name || itemLabel(item) || "項目";
  if (folder) {
    addPathCardAt(openPath, { name: title, promptName: false }).catch((err) => {
      toast(err?.message || "Ordner-Panel konnte nicht geöffnet werden");
    });
    return;
  }
  // Fire-and-forget: no “正在開啟” toast; only report hard failures.
  Promise.resolve(window.edex.openPath(openPath))
    .then((result) => {
      if (result && result.ok === false) {
        toast(result.message || `„${title}“ konnte nicht geöffnet werden`);
      }
    })
    .catch((err) => {
      toast(err?.message || "開啟失敗");
    });
}

async function openInVsCode(target) {
  const value = String(target || "").trim();
  if (!value || !window.edex?.openInVsCode) return;
  try {
    const result = await window.edex.openInVsCode(value);
    if (!result?.ok) toast(result?.message || "VS Code konnte nicht geöffnet werden");
  } catch (err) {
    toast(err?.message || "VS Code konnte nicht geöffnet werden");
  }
}

function toast(message) {
  document.querySelector(".toast:not(.update-progress)")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = window.edexI18n?.translateDynamic?.(message) || message;
  document.body.appendChild(el);
  el.style.left = "50%";
  el.style.top = "auto";
  el.style.bottom = "9vh";
  el.style.transform = "translateX(-50%)";
  setTimeout(() => el.remove(), 2400);
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function gridSize() {
  const cell = settingsGridSize();
  const fit = layoutFitScale();
  return Math.max(4, Math.round(cell * fit));
}

function settingsGridSize() {
  const raw = Number(state.settings?.gridSize);
  if (!Number.isFinite(raw)) return 32;
  return Math.max(12, Math.min(96, Math.round(raw)));
}

function clockScale() {
  const raw = Number(state.settings?.clockScale);
  if (!Number.isFinite(raw)) return 1;
  return Math.max(0.25, Math.min(2, Math.round(raw * 20) / 20));
}

function clockLedColor() {
  return toHex6(state.settings?.clockLedColor || "#ffffff");
}

function clockShowDate() {
  if (typeof panelTourClockDatePreview === "boolean") return panelTourClockDatePreview;
  return state.settings?.clockShowDate !== false;
}

let panelTourClockPreview = null;
let panelTourClockDatePreview = null;
function clockDisplayMode() {
  if (panelTourClockPreview !== null) return panelTourClockPreview;
  return state.settings?.clockDisplayMode === "analog" ? "analog" : "digital";
}

function clockDigitalView() {
  const value = String(state.settings?.clockDigitalView || "matrix");
  return ["matrix", "segment", "text"].includes(value) ? value : "matrix";
}

const CLOCK_SEGMENTS = {
  "0": "abcdef", "1": "bc", "2": "abdeg", "3": "abcdg", "4": "bcfg",
  "5": "acdfg", "6": "acdefg", "7": "abc", "8": "abcdefg", "9": "abcdfg"
};

function buildSegmentClockMarkup(time, date, showDate) {
  const render = (value) => [...String(value)].map((character) => {
    if (character === ":") return '<span class="clock-segment-colon" aria-hidden="true">:</span>';
    const active = CLOCK_SEGMENTS[character] || "";
    return `<span class="clock-segment-digit" aria-hidden="true">${"abcdefg".split("").map((segment) => `<i class="${active.includes(segment) ? `is-on segment-${segment}` : `segment-${segment}`}"></i>`).join("")}</span>`;
  }).join("");
  return `<div class="clock-segment-time">${render(time)}</div>${showDate ? `<div class="clock-segment-date">${escapeHtml(date)}</div>` : ""}`;
}

async function setClockDigitalView(view) {
  const next = ["matrix", "segment", "text"].includes(view) ? view : "matrix";
  state.settings = { ...state.settings, clockDisplayMode: "digital", clockDigitalView: next };
  renderClock();
  try {
    const result = await window.edex.saveSettings({ clockDisplayMode: "digital", clockDigitalView: next });
    if (result?.settings) state.settings = result.settings;
  } catch {
    // Keep the local view if saving fails.
  }
  const label = window.edexI18n?.t?.(`panel.clock.view${next[0].toUpperCase()}${next.slice(1)}`) || next;
  toast(`Uhransicht: ${label}`);
}

function analogClockMinimum() {
  const cells = 5;
  return { cells, px: cellsPx(cells) };
}

function clockTimeFormat() {
  const value = String(state.settings?.clockTimeFormat || "24h-seconds");
  return ["24h-seconds", "24h-short", "12h-seconds", "12h-short"].includes(value) ? value : "24h-seconds";
}

function clockDateFormat() {
  const value = String(state.settings?.clockDateFormat || "yy/m/d");
  return ["yy/m/d", "dd/mm/yy", "mm/dd/yy", "dd.mm.yy", "yyyy/mm/dd"].includes(value) ? value : "yy/m/d";
}

function ramGaugeMode() {
  const value = String(state.settings?.ramGaugeMode || "used");
  return ["used", "free", "cached", "available", "total"].includes(value) ? value : "used";
}

async function setRamGaugeMode(mode) {
  const next = ["used", "free", "cached", "available", "total"].includes(mode) ? mode : "used";
  state.settings = { ...state.settings, ramGaugeMode: next };
  document.documentElement.dataset.ramGaugeMode = next;
  const result = await window.edex.saveSettings({ ramGaugeMode: next });
  if (result?.settings) state.settings = result.settings;
}

window.setRamGaugeMode = setRamGaugeMode;

function searchFontSize() {
  const raw = Number(state.settings?.searchFontSize);
  if (!Number.isFinite(raw)) return 12;
  return Math.max(8, Math.min(72, Math.round(raw)));
}

function rainFontSize() {
  const raw = Number(state.settings?.rainFontSize);
  if (!Number.isFinite(raw)) return 14;
  return Math.max(8, Math.min(72, Math.round(raw)));
}

function rainSpeed() {
  const raw = Number(state.settings?.rainSpeed);
  if (!Number.isFinite(raw)) return 1;
  return Math.max(0.1, Math.min(8, Math.round(raw * 10) / 10));
}

function applyClockMetrics() {
  const cell = Math.max(2, Math.round(gridSize() * clockScale()));
  document.documentElement.style.setProperty("--clock-scale", String(clockScale()));
  document.documentElement.style.setProperty("--clock-cell", `${cell}px`);
  document.documentElement.style.setProperty("--clock-led", clockLedColor());
  const host = document.getElementById("mod_clock_led");
  if (host) host.style.setProperty("--clock-led", clockLedColor());
}

function applyRainMetrics() {
  const font = rainFontSize();
  const speed = rainSpeed();
  document.documentElement.style.setProperty("--rain-font", `${font}px`);
  document.documentElement.style.setProperty("--rain-speed", String(speed));
  window.edexEffects?.setRainOptions?.({
    fontSize: font,
    speed
  });
  const meta = document.getElementById("mod_coderain_meta");
  if (meta) meta.textContent = `${font}PX · ${speed.toFixed(1)}×`;
}

/* 5×7 LED glyphs — lit cells map onto the wallpaper grid. */
const LED_GLYPHS = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  ":": ["0", "1", "0", "1", "0"],
  ".": ["0", "0", "0", "0", "1"],
  "/": ["001", "001", "010", "100", "100"],
  "-": ["000", "000", "111", "000", "000"],
  " ": ["0", "0", "0", "0", "0"]
};

const LED_ROWS = 5;

const snapGap = (...args) => window.edexDesktopLayout.snapGap(...args);
const alignGrid = (...args) => window.edexDesktopLayout.alignGrid(...args);
const gridCells = (...args) => window.edexDesktopLayout.gridCells(...args);
const cellsPx = (...args) => window.edexDesktopLayout.cellsPx(...args);
const alignGridSpan = (...args) => window.edexDesktopLayout.alignGridSpan(...args);
const snapExclusiveEdge = (...args) => window.edexDesktopLayout.snapExclusiveEdge(...args);
const gridLineOf = (...args) => window.edexDesktopLayout.gridLineOf(...args);
const pxFromBox = (...args) => window.edexDesktopLayout.pxFromBox(...args);
const boxToPx = (...args) => window.edexDesktopLayout.boxToPx(...args);
const snapBoxVwVh = (...args) => window.edexDesktopLayout.snapBoxVwVh(...args);
const pxToGridFields = (...args) => window.edexDesktopLayout.pxToGridFields(...args);
const applyBoxPx = (...args) => window.edexDesktopLayout.applyBoxPx(...args);
const rectsTooClose = (...args) => window.edexDesktopLayout.rectsTooClose(...args);
const otherCardRects = (...args) => window.edexDesktopLayout.otherCardRects(...args);
const overlapsAny = (...args) => window.edexDesktopLayout.overlapsAny(...args);
const resolveMoveNoOverlap = (...args) => window.edexDesktopLayout.resolveMoveNoOverlap(...args);
const clampResizeNoOverlap = (...args) => window.edexDesktopLayout.clampResizeNoOverlap(...args);
const snapAllLayoutToGrid = (...args) => window.edexDesktopLayout.snapAllLayoutToGrid(...args);

/** Occupied card rects from layout state (DOM may not exist yet during add). */
function occupiedLayoutRects(exclude = {}) {
  const rects = [];
  Object.keys(state.layout).forEach((id) => {
    if (id === "status" || !Object.hasOwn(PANEL_META,id) || !state.layout[id]) return;
    if (exclude.unplaced?.has(`panel:${id}`)) return;
    if (state.layout[id].minimized) return;
    if (exclude.panelId === id) return;
    if (id === "dock") {
      const el = document.getElementById("card_dock");
      if (el) { const r = el.getBoundingClientRect(); rects.push({x:r.left,y:r.top,w:r.width,h:r.height}); }
      else {
        const ws = workspaceRect();
        const w = Math.min(ws.width * .98, state.displayDockSettings?.width || 720);
        const h = Math.min(ws.height, state.displayDockSettings?.height || 72);
        rects.push({x:(ws.width-w)/2,y:state.displayDockSettings?.position === "top" ? 0 : ws.height-h,w,h});
      }
    } else rects.push(pxFromBox(state.layout[id]));
  });
  if (
    state.desktopEnabled !== false
    && state.desktopStage
    && !state.desktopStage.minimized
    && !exclude.desktop
    && !exclude.unplaced?.has("desktop")
  ) {
    rects.push(pxFromBox(state.desktopStage));
  }
  (state.pathCards || []).forEach((card) => {
    if (exclude.unplaced?.has(`path:${card.id}`)) return;
    if (card.minimized) return;
    if (exclude.pathId === card.id) return;
    rects.push(pxFromBox(card));
  });
  return rects;
}

/**
 * Place a new card in the first free grid slot (row-major), preferring the
 * suggested box when it does not overlap existing containers/plugins.
 */
function findEmptyBox(preferredBox, exclude = {}, options = {}) {
  const g = gridSize();
  const ws = workspaceRect();
  const base = snapBoxVwVh({ ...(preferredBox || {}) });
  let { x, y, w, h } = pxFromBox(base);
  w = alignGridSpan(w, 2);
  h = alignGridSpan(h, 2);
  const others = occupiedLayoutRects(exclude);
  const fits = (rect) => (
    rect.x >= 0
    && rect.y >= 0
    && rect.x + rect.w <= ws.width + g
    && rect.y + rect.h <= ws.height + g
    && !overlapsAny(rect, others)
  );
  if (fits({ x, y, w, h })) {
    return snapBoxVwVh({ ...base, ...pxToGridFields(x, y, w, h) });
  }
  const maxDx = Math.max(0, Math.floor(Math.max(0, ws.width - w) / g));
  const maxDy = Math.max(0, Math.floor(Math.max(0, ws.height - h) / g));
  for (let dy = 0; dy <= maxDy; dy += 1) {
    for (let dx = 0; dx <= maxDx; dx += 1) {
      const rect = { x: dx * g, y: dy * g, w, h };
      if (!fits(rect)) continue;
      return snapBoxVwVh({ ...base, ...pxToGridFields(rect.x, rect.y, rect.w, rect.h) });
    }
  }
  // Workspace full — keep preferred snapped position (user can drag later).
  if (options.strict) return null;
  return snapBoxVwVh({ ...base, ...pxToGridFields(x, y, w, h) });
}

function normalizeSavedLayout() {
  let changed = false;
  const targets = [];
  if (state.desktopEnabled !== false && state.desktopStage) {
    targets.push({ key: "desktop", box: state.desktopStage, exclude: { desktop: true } });
  }
  Object.keys(state.layout).forEach((id) => {
    if (id !== "status" && id !== "dock" && state.layout[id]) {
      targets.push({ key: `panel:${id}`, box: state.layout[id], exclude: { panelId: id } });
    }
  });
  state.pathCards.forEach((card) => {
    targets.push({ key: `path:${card.id}`, box: card, exclude: { pathId: card.id } });
  });
  const unplaced = new Set(targets.map((target) => target.key));
  const place = (target) => {
    const { box, exclude } = target;
    if (!box || box.minimized) return;
    unplaced.delete(target.key);
    let placed = findEmptyBox(box, { ...exclude, unplaced }, { strict: true });
    if (!placed) {
      if (target.key === "panel:taskdock") return;
      placed = findEmptyBox(
        { ...box, gx: 0, gy: 0, gw: 2, gh: 2 },
        { ...exclude, unplaced },
        { strict: true }
      );
    }
    if (!placed) {
      box.minimized = true;
      changed = true;
      return;
    }
    if (
      placed.gx !== box.gx
      || placed.gy !== box.gy
      || placed.gw !== box.gw
      || placed.gh !== box.gh
    ) {
      Object.assign(box, placed);
      changed = true;
    }
  };

  targets.forEach(place);
  return changed;
}

const workspaceRect = (...args) => window.edexDesktopLayout.workspaceRect(...args);
const panelZoneMode = (...args) => window.edexDesktopLayout.panelZoneMode(...args);
const centralZoneRect = (...args) => window.edexDesktopLayout.centralZoneRect(...args);
const panelZoneRect = (...args) => window.edexDesktopLayout.panelZoneRect(...args);
// Snap-Grid is a scaling-zone feature. Edge panels use temporary focus instead.
const isEdgeZonePanel = (id) => state.settings?.windowZoneEnabled !== false && state.settings?.edgeZoneEnabled !== false
  && window.edexEdgePanelFocus.isEdge(state.layout, id);
let edgeFocusSession = null;
function updateEdgeSnapButton(el, focused = false) {
  const button = el?.querySelector('[data-card-act="snap"]');
  if (!button) return;
  const labelKey = focused ? "edgeFocus.exit" : "edgeFocus.enter";
  button.removeAttribute("data-i18n-title");
  button.removeAttribute("data-i18n-aria-label");
  const label = window.edexI18n?.t?.(labelKey) || (focused ? "Fokus beenden" : "In Skalierzone fokussieren");
  button.title = label;
  button.setAttribute("aria-label", label);
  button.textContent = focused ? "⤡" : "⤢";
  button.setAttribute("aria-pressed", String(focused));
}
function exitEdgePanelFocus() {
  const session = edgeFocusSession;
  if (!session) return false;
  edgeFocusSession = null;
  window.removeEventListener("resize", session.onResize);
  document.removeEventListener("keydown", session.onKeyDown, true);
  session.shade.remove();
  if (session.el.isConnected) {
    for (const [name, value] of Object.entries(session.original)) {
      if (value) session.el.style.setProperty(name, value);
      else session.el.style.removeProperty(name);
    }
    session.el.classList.remove("edge-panel-focused");
    updateEdgeSnapButton(session.el);
  }
  if (!session.wasHeld) document.body.classList.remove("is-ui-hold");
  if (session.el.isConnected) session.el.querySelector('[data-card-act="snap"]')?.focus?.();
  return true;
}
function enterEdgePanelFocus(id) {
  if (!isEdgeZonePanel(id)) return false;
  const el = document.getElementById(`card_${id}`);
  const workspace = document.getElementById("workspace");
  if (!el || !workspace) return false;
  if (edgeFocusSession?.id === id) return exitEdgePanelFocus();
  exitEdgePanelFocus();
  const zone = state.settings.windowZoneEnabled === false ? workspaceRect() : centralZoneRect();
  const rect = window.edexEdgePanelFocus.focusBounds(zone, {
    width: el.offsetWidth, height: el.offsetHeight
  }, gridSize());
  if (!rect) {
    toast(window.edexI18n?.t?.("edgeFocus.noRoom") || "Skalierzone ist für eine Fokusansicht zu klein.");
    return false;
  }
  closeCardMenus();
  const shade = document.createElement("div");
  shade.id = "edge-panel-focus-shade";
  shade.setAttribute("aria-label", window.edexI18n?.t?.("edgeFocus.exit") || "Fokus beenden");
  shade.addEventListener("click", () => exitEdgePanelFocus());
  workspace.appendChild(shade);
  const names = ["left", "top", "width", "height", "z-index"];
  const original = Object.fromEntries(names.map(name => [name, el.style.getPropertyValue(name)]));
  const onResize = () => {
    if (edgeFocusSession?.id !== id) return;
    const next = window.edexEdgePanelFocus.focusBounds(
      state.settings.windowZoneEnabled === false ? workspaceRect() : centralZoneRect(),
      { width: Number(original.width.replace("px", "")), height: Number(original.height.replace("px", "")) }, gridSize()
    );
    if (!next) { exitEdgePanelFocus(); return; }
    Object.entries({ left: next.x, top: next.y, width: next.width, height: next.height }).forEach(([key, value]) => {
      el.style.setProperty(key, `${value}px`);
    });
  };
  const onKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    exitEdgePanelFocus();
  };
  edgeFocusSession = { id, el, shade, original, onResize, onKeyDown,
    wasHeld: document.body.classList.contains("is-ui-hold") };
  document.body.classList.add("is-ui-hold");
  window.edex?.setMouseIgnore?.(false);
  el.classList.add("edge-panel-focused");
  Object.entries({ left: rect.x, top: rect.y, width: rect.width, height: rect.height }).forEach(([key, value]) => {
    el.style.setProperty(key, `${value}px`);
  });
  updateEdgeSnapButton(el, true);
  document.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("resize", onResize);
  el.querySelector('[data-card-act="snap"]')?.focus?.();
  return true;
}

const constrainPanelPosition = (...args) => window.edexDesktopLayout.constrainPanelPosition(...args);
const findPanelZonePosition = (...args) => window.edexDesktopLayout.findPanelZonePosition(...args);
const repositionPanelInZone = (...args) => window.edexDesktopLayout.repositionPanelInZone(...args);
const clampPanelToZone = (...args) => window.edexDesktopLayout.clampPanelToZone(...args);

function vw(px) {
  const den = layoutProfile().w * layoutFitScale();
  return den > 0 ? (px / den) * 100 : 0;
}

function vh(px) {
  const den = layoutProfile().h * layoutFitScale();
  return den > 0 ? (px / den) * 100 : 0;
}

function pxFromVw(v) {
  return (v / 100) * layoutProfile().w * layoutFitScale();
}

function pxFromVh(v) {
  return (v / 100) * layoutProfile().h * layoutFitScale();
}

const LAYOUT_PROFILES = {
  "2k": { id: "2k", label: "2K（2560×1440）", w: 2560, h: 1440 },
  "4k": { id: "4k", label: "4K（3840×2160）", w: 3840, h: 2160 }
};

function pageSize() {
  const phys = state.physicalSize;
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  return {
    width: Math.max(cssW, phys?.width || 0),
    height: Math.max(cssH, phys?.height || 0)
  };
}

function defaultLayoutMode() {
  const primary = (state.displays || []).find((d) => d.primary) || state.displays?.[0];
  const width = Number(primary?.physicalSize?.width) || pageSize().width;
  const height = Number(primary?.physicalSize?.height) || pageSize().height;
  return (width >= 3200 || height >= 2000) ? "4k" : "2k";
}

function layoutMode() {
  const raw = state.settings?.layoutMode;
  if (raw === "4k" || raw === "2k") return raw;
  return defaultLayoutMode();
}

function layoutProfile() {
  return LAYOUT_PROFILES[layoutMode()];
}

function layoutFitScale() {
  const primary = (state.displays || []).find((d) => d.primary) || state.displays?.[0];
  const pw = Number(primary?.physicalSize?.width);
  const ph = Number(primary?.physicalSize?.height);
  const mine = state.physicalSize;
  const width = Number(mine?.width) || pageSize().width;
  const height = Number(mine?.height) || pageSize().height;
  if (!(pw > 4 && ph > 4 && width > 4 && height > 4)) return 1;
  const short = Math.min(width, height) / Math.min(pw, ph);
  const long = Math.max(width, height) / Math.max(pw, ph);
  const scale = Math.min(short, long);
  if (!Number.isFinite(scale) || scale <= 0) return 1;
  return Math.min(1, scale);
}

function displayUiScale() {
  const raw = Number(state.displayUiScale ?? state.settings?.uiScale);
  if (raw === 0.72 || !Number.isFinite(raw) || raw <= 0) return 1;
  return Math.max(0.4, Math.min(1.5, raw));
}

async function migrateWindowZoneToRaster() {
  if (state.settings?.windowZoneUnit === "raster") return;
  const margins = state.settings?.windowZoneMargins || {};
  const grid = gridSize();
  const width = Math.max(1, document.getElementById("workspace")?.clientWidth || window.innerWidth);
  const height = Math.max(1, document.getElementById("workspace")?.clientHeight || window.innerHeight);
  const percent = (value) => Math.max(0, Math.min(45, Number(value) || 0));
  const toRaster = (value, span) => Math.max(0, Math.min(45, Math.round((span * percent(value) / 100) / grid)));
  const windowZoneMargins = {
    left: toRaster(margins.left, width),
    top: toRaster(margins.top, height),
    right: toRaster(margins.right, width),
    bottom: toRaster(margins.bottom, height)
  };
  state.settings = { ...state.settings, windowZoneMargins, windowZoneUnit: "raster" };
  try {
    await window.edex.saveSettings({ windowZoneMargins, windowZoneUnit: "raster" });
  } catch {
    // Keep the in-memory migration; it will be retried on the next save.
  }
}

function applyUiMetrics() {
  const user = displayUiScale();
  const design = layoutProfile();
  const fit = layoutFitScale();
  document.documentElement.style.setProperty("--ui-scale", String(user * fit));
  document.documentElement.style.setProperty("--disp-h", `${design.h}px`);
  document.documentElement.style.setProperty("--disp-w", `${design.w}px`);
  document.documentElement.style.setProperty("--grid-size", `${gridSize()}px`);
  document.body?.classList?.toggle("native-grid-background", state.settings.desktopMouseMode !== "overlay" && document.body.classList.contains("wp-grid"));
  document.documentElement.style.setProperty("--snap-gap", `${gridSize()}px`);
  document.documentElement.style.setProperty("--search-font", `${searchFontSize()}px`);
  const controlUnit = (design.h / 100) * user * fit;
  document.documentElement.style.setProperty("--ui-card-tool-size", `${Math.max(16, controlUnit * 1.7)}px`);
  document.documentElement.style.setProperty("--ui-card-tool-gap", `${Math.max(3, controlUnit * 0.45)}px`);
  document.documentElement.style.setProperty("--ui-card-tool-font-size", `${Math.max(10, controlUnit)}px`);
  applyClockMetrics();
}

function mixThemeColor(base, accent, amount) {
  const baseMatch = String(base || "").replace(/^#/, "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  const accentMatch = String(accent || "").replace(/^#/, "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!baseMatch || !accentMatch) return base;
  const values = baseMatch.slice(1).map((part, index) => Math.round(
    parseInt(part, 16) * (1 - amount) + parseInt(accentMatch[index + 1], 16) * amount
  ));
  return rgbToHex(...values);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function panelDisplayTitle(id) {
  const title = PANEL_META[id]?.title || id;
  const key = `panel.title.${id}`;
  const translated = window.edexI18n?.t?.(key);
  const missing = typeof translated === "string" && translated.startsWith("[missing:");
  return state.layout[id]?.title || (translated && translated !== key && !missing ? translated : title);
}

function panelEnabled(id) {
  return !state.settings?.disabledPanels?.includes(id);
}

function createPanelTypeSettings() {
  const section = document.createElement("section");
  section.className = "panel-type-settings";
  section.innerHTML = `
    <h4 data-i18n="settings.panelTypes.title">Panel-Typen auf allen Monitoren</h4>
    <p class="settings-view-help" data-i18n="settings.panelTypes.help">Schalter wirken sofort. Position und Einstellungen bleiben gespeichert. Beim Abschalten des Terminals enden die offenen Terminal- und SSH-Sitzungen.</p>
    <div class="panel-type-switches">
      ${Object.keys(PANEL_META).map(id => `<label class="panel-type-switch">
        <span class="dock-item-icon panel-title-icon dock-item-icon-${PANEL_META[id].icon}" aria-hidden="true"></span>
        <span>${escapeHtml(panelDisplayTitle(id))}</span>
        <input type="checkbox" role="switch" data-panel-type-switch="${id}" ${panelEnabled(id) ? "checked" : ""}>
      </label>`).join("")}
    </div>`;
  section.addEventListener("change", async (event) => {
    const control = event.target;
    const id = control.dataset.panelTypeSwitch;
    if (!id) return;
    control.disabled = true;
    try {
      await window.edex.saveSettings({ panelEnableChange: { id, enabled: control.checked } });
    } catch (error) {
      control.checked = panelEnabled(id);
      toast(error.message || String(error));
    } finally {
      control.disabled = false;
    }
  });
  return section;
}

function applyPanelPreferences(settings) {
  const previous = state.settings;
  state.settings = {
    ...previous,
    disabledPanels: settings.disabledPanels,
    quickLaunchEntries: settings.quickLaunchEntries
  };
  const previousDisabled = previous.disabledPanels || [];
  const disabled = settings.disabledPanels || [];
  const changed = Object.keys(PANEL_META).filter(id => previousDisabled.includes(id) !== disabled.includes(id));
  if (changed.length) {
    document.querySelectorAll("[data-panel-type-switch]").forEach(control => {
      control.checked = panelEnabled(control.dataset.panelTypeSwitch);
    });
    if (changed.includes("terminal") && !panelEnabled("terminal")) terminalPaneIds.forEach(forgetTerminalPane);
    if (changed.includes("taskdock") && !panelEnabled("taskdock")) {
      taskbarDockLoaded = false;
      taskbarDockLoadAttempts = 0;
      taskbarDockItems = [];
      taskbarWindowItems = [];
      taskbarWindowIconCache.clear();
    }
    const picker = document.getElementById("addPickerModal");
    const pickerPage = picker?.querySelector('[data-picker-nav][aria-current="true"]')?.dataset.pickerNav;
    if (changed.some(id => state.layout[id] && !state.layout[id].minimized)) {
      rebuildWorkspace();
    } else {
      renderDockItems();
    }
    if (picker) openAddPicker(pickerPage || "regular");
  }
  if (JSON.stringify(previous.quickLaunchEntries) !== JSON.stringify(settings.quickLaunchEntries)) renderQuickLaunchEntries();
}

const applyTheme = (...args) => window.edexDesktopLayout.applyTheme(...args);

function ledGlyph(ch) {
  return LED_GLYPHS[ch] || LED_GLYPHS[" "];
}

function pushLedCols(rows, count) {
  for (let i = 0; i < count; i += 1) rows.forEach((row) => row.push(0));
}

function buildLedLine(text) {
  const rows = Array.from({ length: LED_ROWS }, () => []);
  [...String(text || "")].forEach((ch, i) => {
    const glyph = ledGlyph(ch);
    const w = glyph[0].length;
    const prev = i ? text[i - 1] : "";
    if (ch === ":" || ch === ".") pushLedCols(rows, 2);
    else if (prev === ":" || prev === ".") pushLedCols(rows, 2);
    else if (i) pushLedCols(rows, 1);
    for (let r = 0; r < LED_ROWS; r += 1) {
      const bits = glyph[r] || "".padEnd(w, "0");
      for (let c = 0; c < w; c += 1) rows[r].push(bits[c] === "1" ? 1 : 0);
    }
  });
  return rows;
}

function buildLedMatrix(lines) {
  const blocks = (lines || []).filter(Boolean).map((line) => buildLedLine(line));
  if (!blocks.length) return [[]];
  const width = Math.max(...blocks.map((block) => block[0].length));
  const pad = (block) => block.map((row) => {
    const next = row.slice();
    while (next.length < width) next.push(0);
    return next;
  });
  const grid = [];
  blocks.forEach((block, i) => {
    if (i) grid.push(Array(width).fill(0));
    grid.push(...pad(block));
  });
  return grid;
}

function parseLedColor(color) {
  const s = String(color || "#ffffff").trim();
  const hex = s.replace(/^#/, "");
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) {
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    return { r, g, b, css: `rgb(${r}, ${g}, ${b})` };
  }
  const fill = colorToFill(s) || "rgb(255,255,255)";
  const m = fill.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) {
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    return { r, g, b, css: `rgb(${r}, ${g}, ${b})` };
  }
  return { r: 255, g: 255, b: 255, css: "rgb(255, 255, 255)" };
}

function toHex6(color) {
  const parsed = parseLedColor(color);
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${h(parsed.r)}${h(parsed.g)}${h(parsed.b)}`;
}

function wallpaperGridCell() {
  return Math.max(1, Math.round(gridSize()));
}

function alignClockToWallpaperGrid() {
  const card = document.getElementById("card_clock");
  const host = document.getElementById("mod_clock_led");
  if (!card || !host || card.classList.contains("dragging")) return;
  if (!card.classList.contains("clock-bare")) {
    host.style.left = "auto";
    host.style.top = "auto";
    return;
  }
  const g = wallpaperGridCell();
  // Smaller LED pixels are fitted to their panel, not aligned to the wallpaper.
  if (Number.parseFloat(host.style.getPropertyValue("--led-cell")) !== g) { host.style.left = "0px"; host.style.top = "0px"; return; }
  const scale = Number(state.scaleFactor) || 1;
  const originX = (Number(state.bounds?.x) || 0) * scale;
  const originY = (Number(state.bounds?.y) || 0) * scale;
  const rect = host.getBoundingClientRect();
  const worldX = originX + rect.left;
  const worldY = originY + rect.top;
  const dx = Math.round(worldX / g) * g - worldX;
  const dy = Math.round(worldY / g) * g - worldY;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
    host.style.left = host.style.left || "0px";
    host.style.top = host.style.top || "0px";
    return;
  }
  const left = Number.parseFloat(host.style.left) || 0;
  const top = Number.parseFloat(host.style.top) || 0;
  host.style.left = `${Math.round(left + dx)}px`;
  host.style.top = `${Math.round(top + dy)}px`;
}

function clockTextParts(now, timeMode, dateMode) {
  const hour24 = now.getHours();
  const timeHour = String(timeMode).startsWith("12h") ? hour24 % 12 || 12 : hour24;
  const time = `${pad(timeHour)}:${pad(now.getMinutes())}${String(timeMode).endsWith("seconds") ? `:${pad(now.getSeconds())}` : ""}`;
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  const dateFormats = {
    "yy/m/d": `${String(year).slice(-2)}/${Number(month)}/${Number(day)}`,
    "dd/mm/yy": `${day}/${month}/${String(year).slice(-2)}`,
    "mm/dd/yy": `${month}/${day}/${String(year).slice(-2)}`,
    "dd.mm.yy": `${day}.${month}.${String(year).slice(-2)}`,
    "yyyy/mm/dd": `${year}/${month}/${day}`
  };
  return { time, date: dateFormats[dateMode] || dateFormats["yy/m/d"] };
}

function renderClock() {
  const host = document.getElementById("mod_clock_led");
  const segment = document.getElementById("mod_clock_segment");
  const textView = document.getElementById("mod_clock_text");
  const analog = document.getElementById("mod_clock_analog");
  const analogDate = document.getElementById("mod_clock_analog_date");
  if (!host || !analog || !analogDate) return;
  applyClockMetrics();
  const now = new Date();
  const isAnalog = clockDisplayMode() === "analog";
  const digitalView = clockDigitalView();
  host.hidden = isAnalog || digitalView !== "matrix";
  if (segment) segment.hidden = isAnalog || digitalView !== "segment";
  if (textView) textView.hidden = isAnalog || digitalView !== "text";
  if (!isAnalog && digitalView === "segment" && segment) {
    const { time, date } = clockTextParts(now, clockTimeFormat(), clockDateFormat());
    segment.innerHTML = buildSegmentClockMarkup(time, date, clockShowDate());
    segment.style.setProperty("--clock-led", clockLedColor());
    segment.setAttribute("aria-label", clockShowDate() ? `${time} ${date}` : time);
  }
  if (!isAnalog && digitalView === "text" && textView) {
    const { time, date } = clockTextParts(now, clockTimeFormat(), clockDateFormat());
    textView.innerHTML = `<div class="clock-text-time">${escapeHtml(time)}</div>${clockShowDate() ? `<div class="clock-text-date">${escapeHtml(date)}</div>` : ""}`;
    textView.style.setProperty("--clock-led", clockLedColor());
    textView.setAttribute("aria-label", clockShowDate() ? `${time} ${date}` : time);
  }
  analog.hidden = !isAnalog;
  analogDate.hidden = !isAnalog || !clockShowDate();
  if (isAnalog) {
    const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
    const minute = now.getMinutes() + seconds / 60;
    const hour = (now.getHours() % 12) + minute / 60;
    analog.style.setProperty("--clock-hour-angle", `${hour * 30}deg`);
    analog.style.setProperty("--clock-minute-angle", `${minute * 6}deg`);
    analog.style.setProperty("--clock-second-angle", `${seconds * 6}deg`);
    analogDate.textContent = `${String(now.getFullYear()).slice(-2)}/${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getDate()).padStart(2, "0")}`;
    return;
  }
  const { time, date } = clockTextParts(now, clockTimeFormat(), clockDateFormat());
  const matrix = buildLedMatrix(clockShowDate() ? [time, date] : [time]);
  const rows = matrix.length;
  const cols = matrix[0]?.length || 0;
  if (!cols) return;

  const body = host.closest(".card-body");
  const preferred = Math.max(2, Math.round(wallpaperGridCell() * clockScale()));
  const cell = body?.clientWidth > 0 && body?.clientHeight > 0
    ? window.edexAdaptiveStart.clockCell(preferred, cols, rows, body.clientWidth, body.clientHeight) : preferred;
  const led = clockLedColor();
  host.style.setProperty("--led-cell", `${cell}px`);
  host.style.setProperty("--clock-led", led);
  host.style.width = `${cols * cell}px`;
  host.style.height = `${rows * cell}px`;
  host.style.gridTemplateColumns = `repeat(${cols}, ${cell}px)`;
  host.style.gridTemplateRows = `repeat(${rows}, ${cell}px)`;

  const total = rows * cols;
  const layoutKey = `${cols}x${rows}`;
  if (host.dataset.ledLayout !== layoutKey || host.childElementCount !== total) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i += 1) {
      frag.appendChild(document.createElement("span"));
    }
    host.replaceChildren(frag);
    host.dataset.ledLayout = layoutKey;
  }
  const nodes = host.children;
  let i = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const on = Boolean(matrix[r][c]);
      nodes[i].className = on ? "on" : "";
      if (on) nodes[i].style.setProperty("background-color", led, "important");
      else nodes[i].style.removeProperty("background-color");
      i += 1;
    }
  }
  alignClockToWallpaperGrid();
}

function iconSvg(icon) {
  if (!icon) return "";
  if (icon.dataUrl) {
    const dataUrl = String(icon.dataUrl);
    if (!/^data:image\//i.test(dataUrl)) return "";
    return `<img class="sys-icon" src="${escapeHtml(dataUrl)}" alt="" width="${escapeHtml(icon.width || 32)}" height="${escapeHtml(icon.height || 32)}" draggable="false" />`;
  }
  if (!icon.svg) return "";
  const color = "rgb(var(--color_r), var(--color_g), var(--color_b))";
  return `<svg viewBox="0 0 ${icon.width} ${icon.height}" fill="${color}">${icon.svg}</svg>`;
}

const FILE_BROWSER_ICON_DIR = "../assets/file-icons/";
const FILE_BROWSER_ICON_BY_EXTENSION = {
  ".css": "datei_css.png",
  ".exe": "datei_exe.png",
  ".appx": "datei_exe.png",
  ".bat": "datei_exe.png",
  ".cmd": "datei_exe.png",
  ".dll": "datei_exe.png",
  ".7z": "datei_7z.png",
  ".avi": "datei_avi.png",
  ".csv": "datei_csv.png",
  ".doc": "datei_docx.png",
  ".docx": "datei_docx.png",
  ".flac": "datei_flac.png",
  ".gif": "datei_gif.png",
  ".html": "datei_html.png",
  ".htm": "datei_html.png",
  ".iso": "datei_iso.png",
  ".jpg": "datei_jpg.png",
  ".jpeg": "datei_jpg.png",
  ".js": "datei_js.png",
  ".json": "datei_json.png",
  ".lnk": "datei_exe.png",
  ".md": "datei_md.png",
  ".mkv": "datei_mkv.png",
  ".mp3": "datei_mp3.png",
  ".mp4": "datei_mp4.png",
  ".msi": "datei_exe.png",
  ".pdf": "datei_pdf.png",
  ".png": "datei_png.png",
  ".ppt": "datei_pptx.png",
  ".pptx": "datei_pptx.png",
  ".ps1": "datei_exe.png",
  ".rar": "datei_rar.png",
  ".txt": "datei_txt.png",
  ".url": "datei_html.png",
  ".wav": "datei_wav.png",
  ".webp": "datei_webp.png",
  ".xls": "datei_xls.png",
  ".xlsx": "datei_xlsx.png",
  ".zip": "datei_zip.png"
};

function fileBrowserIcon(item) {
  if (!item) return "";
  const name = String(item.displayName || item.name || "").trim();
  const fileName = String(item.name || name).trim();
  const normalized = name.toLocaleLowerCase();
  const normalizedFileName = fileName.toLocaleLowerCase();
  const folderKey = normalized.replace(/[\s_-]+/g, "");
  let asset = item.isDirectory ? "ordner.png" : "";
  if (item.isDirectory || item.kind === "thispc" || item.kind === "drive" || item.kind === "remote") {
    if (item.kind === "thispc" || folderKey === "dieserpc" || folderKey === "thispc") asset = "dieser_pc.png";
    else if (folderKey === "benutzer" || folderKey === "user" || folderKey === "users") asset = "benutzer.png";
    else if (folderKey === "bilder" || folderKey === "pictures") asset = "bilder.png";
    else if (folderKey === "cloud") asset = "cloud.png";
    else if (folderKey === "desktop") asset = "desktop.png";
    else if (folderKey === "dokumente" || folderKey === "documents") asset = "dokumente.png";
    else if (folderKey === "musik" || folderKey === "music") asset = "musik.png";
    else if (folderKey === "netzwerk" || folderKey === "network") asset = "netzwerk.png";
    else if (folderKey === "programme" || folderKey === "programs") asset = "programme.png";
    else if (item.kind === "remote" || folderKey === "remote") asset = "remote.png";
    else if (folderKey === "temp" || folderKey === "temporary") asset = "temp.png";
    else if (folderKey === "video" || folderKey === "videos") asset = "video.png";
    else if (folderKey === "windows") asset = "windows.png";
    else if (normalized === "downloads" || normalized === "download") asset = "downloads.png";
    else if (normalized === "home") asset = "home.png";
    else if (normalized.includes("favorit")) asset = "favoriten.png";
    else if (normalized.includes("papierkorb") || normalized === "recycle.bin") asset = "papierkorb.png";
    else if (normalized.includes("geschützt") || normalized.includes("protected")) asset = "geschuetzt.png";
    else if (normalized.includes("shared") || normalized.includes("freigegeben")) asset = "shared.png";
    else if (normalized.includes("setting") || normalized.includes("einstellung")) asset = "einstellungen.png";
  } else {
    const dot = normalizedFileName.lastIndexOf(".");
    asset = FILE_BROWSER_ICON_BY_EXTENSION[dot >= 0 ? normalizedFileName.slice(dot) : ""] || "datei_txt.png";
  }
  return `<img class="sys-icon file-browser-icon" src="${FILE_BROWSER_ICON_DIR}${asset}" alt="" draggable="false">`;
}

const DESKTOP_SYMBOL_STYLES = {
  bockis: "BOCKIS",
  windows: "Originale Windows-Symbole",
  mixed: "Gemischt · Originale für Programme",
  hover: "Original bei Mouseover",
  badge: "Original als Mini-Symbol"
};

function normalizeDesktopSymbolStyle(value) {
  return Object.hasOwn(DESKTOP_SYMBOL_STYLES, value) ? value : "bockis";
}

function isDesktopProgram(item) {
  if (item.isDirectory || item.targetIsDirectory) return false;
  const executable = /\.(exe|com|msi|bat|cmd|ps1|appx|appref-ms|msix)$/i;
  return item.category === "apps" || executable.test(item.targetPath || item.path || "")
    || /^shell:AppsFolder[\\/]/i.test(item.targetPath || "");
}

function desktopSymbolMarkup(item, style) {
  const themed = fileBrowserIcon(item);
  const original = item.icon?.dataUrl;
  if (style === "bockis" || (style === "mixed" && !isDesktopProgram(item))
    || !/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(original || "")) return themed;
  const nativeImage = `<img class="desktop-original-symbol" src="${escapeHtml(original)}" alt="" draggable="false">`;
  if (style === "hover" || style === "badge") {
    return `<span class="desktop-symbol-pair is-${style}">${themed}${nativeImage}</span>`;
  }
  return nativeImage;
}

function fileBrowserTreeIcon(name, root = false) {
  return fileBrowserIcon({
    name: name || "",
    isDirectory: true
  }).replace("file-browser-icon", "file-browser-icon file-browser-tree-icon")
    .replace(' alt=""', ` alt="${root ? "Ordner" : "Unterordner"}"`);
}

function itemLabel(item) {
  return item?.displayName || item?.name || "";
}

let fileNameFocus = null;

window.addEventListener("scroll", () => hideFileNameFocus(), { capture: true, passive: true });
window.addEventListener("resize", () => hideFileNameFocus());
window.addEventListener("blur", () => hideFileNameFocus());

function ensureFileBrowserTooltip() {
  let tooltip = document.getElementById("file-browser-tooltip");
  if (tooltip) return tooltip;
  tooltip = document.createElement("div");
  tooltip.id = "file-browser-tooltip";
  tooltip.className = "file-browser-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.dir = "auto";
  tooltip.hidden = true;
  document.body.appendChild(tooltip);
  return tooltip;
}

function showFileNameFocus(node, name) {
  if (!name || document.querySelector(".card-menu, dialog[open]")) return;
  hideFileNameFocus();
  const liveBox = node.closest(".desktop-card")?.querySelector("[data-file-name-live]");
  fileNameFocus = { node, liveBox, tooltip: null };
  if (liveBox) {
    liveBox.textContent = name;
    if (liveBox.clientWidth > 0 && liveBox.scrollWidth <= liveBox.clientWidth) return;
  }
  const tooltip = ensureFileBrowserTooltip();
  fileNameFocus.tooltip = tooltip;
  tooltip.textContent = name;
  tooltip.hidden = false;
  const tile = node.getBoundingClientRect();
  const { width, height } = tooltip.getBoundingClientRect();
  const margin = 10;
  const gap = 4;
  const left = tile.left + (tile.width - width) / 2;
  const below = tile.bottom + gap;
  const top = below + height <= window.innerHeight - margin ? below : tile.top - height - gap;
  tooltip.style.left = `${Math.max(margin, Math.min(left, window.innerWidth - width - margin))}px`;
  tooltip.style.top = `${Math.max(margin, top)}px`;
}

function hideFileNameFocus(scope) {
  if (!fileNameFocus || (scope && !scope.contains(fileNameFocus.node))) return;
  const { liveBox, tooltip } = fileNameFocus;
  fileNameFocus = null;
  if (liveBox) liveBox.textContent = "";
  if (tooltip) tooltip.hidden = true;
}

const currentDisplayLayout = (...args) => window.edexDesktopLayout.currentDisplayLayout(...args);
const persistLayout = (...args) => window.edexDesktopLayout.persistLayout(...args);

function clearSnapGuides() {
  const box = document.getElementById("snap-guides");
  if (!box) return;
  box.classList.remove("on");
  box.innerHTML = "";
  const zone = document.getElementById("zone-overlay");
  if (zone) {
    zone.classList.remove("on");
    zone.classList.remove("edge");
  }
}

function showPanelZone(el) {
  const overlay = document.getElementById("zone-overlay");
  if (!overlay) return;
  const edge = panelZoneMode(el) === "edge"
    && state.settings.windowZoneEnabled !== false
    && state.settings.edgeZoneEnabled !== false;
  const zone = edge ? centralZoneRect() : panelZoneRect(el);
  overlay.classList.toggle("edge", edge);
  overlay.classList.add("on");
  overlay.style.left = `${zone.x}px`;
  overlay.style.top = `${zone.y}px`;
  overlay.style.width = `${zone.width}px`;
  overlay.style.height = `${zone.height}px`;
}

function showWindowZonePreview(settingsModal) {
  const overlay = document.getElementById("zone-overlay");
  const guides = document.getElementById("snap-guides");
  if (!overlay || !guides) return;
  const enabled = Boolean(settingsModal.querySelector("#set-window-zone-enabled")?.checked);
  const readMargin = (id, fallback) => {
    const value = Number(settingsModal.querySelector(id)?.value);
    return Number.isFinite(value) ? Math.max(0, Math.min(45, value)) : fallback;
  };
  const zone = enabled
    ? window.edexDesktopLayout.centralZoneRect({
      left: readMargin("#set-zone-left", 18),
      top: readMargin("#set-zone-top", 8),
      right: readMargin("#set-zone-right", 18),
      bottom: readMargin("#set-zone-bottom", 8)
    })
    : workspaceRect();
  overlay.classList.remove("edge");
  overlay.classList.add("on", "preview");
  overlay.style.left = `${zone.x}px`;
  overlay.style.top = `${zone.y}px`;
  overlay.style.width = `${zone.width}px`;
  overlay.style.height = `${zone.height}px`;
  guides.classList.add("on");
  const grid = gridSize();
  guides.style.backgroundSize = `${grid}px ${grid}px`;
}

const showSnapGuides = (...args) => window.edexDesktopLayout.showSnapGuides(...args);
const collectSnapTargets = (...args) => window.edexDesktopLayout.collectSnapTargets(...args);
const referenceGuides = (...args) => window.edexDesktopLayout.referenceGuides(...args);

const neighborDisplay = (...args) => window.edexDesktopLayout.neighborDisplay(...args);
const maybeTransferCard = (...args) => window.edexDesktopLayout.maybeTransferCard(...args);

const magneticSnap = (...args) => window.edexDesktopLayout.magneticSnap(...args);
const gridMinSize = (...args) => window.edexDesktopLayout.gridMinSize(...args);
const magneticResize = (...args) => window.edexDesktopLayout.magneticResize(...args);

function isCardLocked(el) {
  return el?.classList.contains("locked");
}

let panelDragHintTimer = 0;
let panelDragHintElement = null;
function hidePanelDragHint() {
  window.clearTimeout(panelDragHintTimer);
  panelDragHintTimer = 0;
  panelDragHintElement?.remove();
  panelDragHintElement = null;
}
function showPanelDragHint(handle) {
  hidePanelDragHint();
  const text = handle.dataset.dragHint;
  if (!text) return;
  panelDragHintTimer = window.setTimeout(() => {
    panelDragHintTimer = 0;
    if (!handle.isConnected) return;
    const tooltip = document.createElement("div");
    tooltip.className = "panel-drag-tooltip";
    tooltip.setAttribute("role", "tooltip");
    tooltip.textContent = text;
    document.body.appendChild(tooltip);
    const anchor = handle.getBoundingClientRect();
    const bounds = tooltip.getBoundingClientRect();
    const viewportWidth = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    const viewportHeight = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    const padding = 8;
    const left = Math.max(padding, Math.min(anchor.left, viewportWidth - bounds.width - padding));
    let top = anchor.bottom + padding;
    if (top + bounds.height > viewportHeight - padding) top = anchor.top - bounds.height - padding;
    top = Math.max(padding, Math.min(top, viewportHeight - bounds.height - padding));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    panelDragHintElement = tooltip;
  }, 350);
}

function cardResizeHandles() {
  return ["nw", "ne", "sw", "se"].map(corner =>
    `<div class="resize-handle" data-resize-corner="${corner}" aria-hidden="true"></div>`).join("");
}

function makeInteractive(el, opts) {
  const handle = el.classList.contains("clock-bare") ? el : (el.querySelector(".card-title") || el);
  const resizeHandles = el.querySelectorAll("[data-resize-corner]");
  if (opts.widgetType === "panel" && !handle.title) {
    handle.dataset.dragHint = state.settings.liveGridOnDrag === true
      ? liveGridText("normalDragHint", "Ziehen: Live Grid · Alt + Ziehen: Monitortransfer")
      : liveGridText("dragHint", "Umschalt + Ziehen: Live Grid über alle Zonen");
    handle.setAttribute("aria-description", handle.dataset.dragHint);
    if (handle.dataset.dragHintBound !== "true") {
      handle.dataset.dragHintBound = "true";
      let pointerWithin = false;
      let focusWithin = false;
      const hideIfInactive = () => {
        if (!pointerWithin && !focusWithin) hidePanelDragHint();
      };
      handle.addEventListener("pointerenter", () => {
        pointerWithin = true;
        showPanelDragHint(handle);
      });
      handle.addEventListener("pointerleave", () => {
        pointerWithin = false;
        hideIfInactive();
      });
      handle.addEventListener("focusin", () => {
        focusWithin = true;
        showPanelDragHint(handle);
      });
      handle.addEventListener("focusout", (event) => {
        if (!handle.contains(event.relatedTarget)) focusWithin = false;
        hideIfInactive();
      });
      handle.addEventListener("pointerdown", hidePanelDragHint);
    }
  }

  handle.addEventListener("pointerdown", (event) => {
    if (event.target.closest(
      "button, .resize-handle, .view-toggle, .card-tools, .card-tool, input, " +
      ".cockpit-root, .cockpit-knob, .cockpit-pad-btn, .cockpit-fader, .cockpit-radar-wrap, .cockpit-sector, " +
      "#mod_ddj, .ddj-jog, .ddj-knob, .ddj-tempo, .ddj-ch-fader, .ddj-h-fader, .ddj-xfader, .ddj-pad, .ddj-round, .ddj-chcue, " +
      "#mod_cassette, .cass-btn, .cass-reel"
    )) return;
    if (isCardLocked(el) || el.classList.contains("edge-panel-focused")) return;
    if (event.button !== 0) return;
    // Explicit zonal drag preserves the established ordinary multi-monitor drag path.
    if (opts.widgetType === "panel" && !event.altKey && (event.shiftKey || state.settings.liveGridOnDrag === true)) {
      event.preventDefault();
      openLiveGrid(el, event);
      return;
    }
    event.preventDefault();
    el.classList.add("dragging");
    showPanelZone(el);
    el.style.zIndex = String(++state.zTop);
    const startX = event.clientX;
    const startY = event.clientY;
    const origX = alignGrid(el.offsetLeft);
    const origY = alignGrid(el.offsetTop);
    const w = alignGridSpan(el.offsetWidth, 2);
    const h = alignGridSpan(el.offsetHeight, 2);
    document.body.classList.add("is-card-dragging");
    el.style.left = `${origX}px`;
    el.style.top = `${origY}px`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    let lastRawX = 0;
    let lastClientX = startX;
    let lastClientY = startY;
    let lastX = origX;
    let lastY = origY;

    const move = (ev) => {
      let x = origX + (ev.clientX - startX);
      let y = origY + (ev.clientY - startY);
      lastRawX = ev.clientX - startX;
      lastClientX = ev.clientX;
      lastClientY = ev.clientY;
      const snapped = magneticSnap(el, x, y, w, h, { x: ev.clientX, y: ev.clientY });
      lastX = snapped.x;
      lastY = snapped.y;
      el.style.left = `${snapped.x}px`;
      el.style.top = `${snapped.y}px`;
      showSnapGuides(snapped.guides);
      opts.onMove?.(snapped.x, snapped.y, w, h);
    };
    const up = async () => {
      el.classList.remove("dragging");
      document.body.classList.remove("is-card-dragging");
      clearSnapGuides();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const x = lastX;
      const y = lastY;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      const transferred = await maybeTransferCard(el, x, y, w, h, {
        rawX: lastRawX,
        clientX: lastClientX,
        clientY: lastClientY,
        widgetType: opts.widgetType,
        widgetId: opts.widgetId,
        widgetData: opts.widgetData?.(),
        onTransferred: opts.onTransferred
      });
      if (!transferred) {
        opts.onEnd?.();
        persistLayout();
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });

  for (const resize of resizeHandles) {
    resize.hidden = opts.resizable === false;
    if (resize.hidden) continue;
    resize.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !event.isPrimary || isCardLocked(el) || el.classList.contains("edge-panel-focused")) return;
      event.preventDefault();
      event.stopPropagation();
      window.edex?.setMouseIgnore?.(false);
      el.style.zIndex = String(++state.zTop);
      el.classList.add("dragging");
      resize.classList.add("is-resizing");
      showPanelZone(el);
      document.body.classList.add("is-card-dragging");

      const g = gridSize();
      const minW = gridMinSize(opts.minW || g * 4);
      const minH = gridMinSize(opts.minH || g * 3);
      const original = {
        x: alignGrid(el.offsetLeft), y: alignGrid(el.offsetTop),
        w: alignGridSpan(el.offsetWidth, gridCells(minW)), h: alignGridSpan(el.offsetHeight, gridCells(minH))
      };
      let current = original;
      const paint = ({ x, y, w, h }) => {
        Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        opts.onMove?.(x, y, w, h);
      };
      const move = next => {
        if (next.pointerId !== event.pointerId) return;
        current = magneticResize(el, original, {
          x: next.clientX - event.clientX, y: next.clientY - event.clientY
        }, resize.dataset.resizeCorner, minW, minH, current);
        paint(current);
        showSnapGuides(current.guides);
      };
      const finish = next => {
        if (next.pointerId !== event.pointerId) return;
        resize.classList.remove("is-resizing");
        el.classList.remove("dragging");
        document.body.classList.remove("is-card-dragging");
        clearSnapGuides();
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        if (resize.hasPointerCapture?.(event.pointerId)) resize.releasePointerCapture(event.pointerId);
        if (current === original) return;
        if (next.type === "pointercancel") { paint(original); return; }
        opts.onEnd?.();
        persistLayout();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
      resize.setPointerCapture?.(event.pointerId);
    });
  }
}

function bootBytes(value) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) return "?";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let amount = bytes;
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index += 1;
  }
  return `${amount.toFixed(index ? 1 : 0)} ${units[index]}`;
}

async function loadBootSnapshot() {
  const api = window.edex;
  if (!api) return null;
  const methods = {
    cpu: "getCpuMetrics", mem: "getMemMetrics",
    processes: "getTopProcesses", network: "getNetStatus", drives: "listDrives"
  };
  const snapshot = {};
  const reads = Object.entries(methods).map(async ([name, method]) => {
    const result = await api[method]?.();
    if (result != null) snapshot[name] = result;
  });
  let deadline;
  try {
    await Promise.race([
      Promise.allSettled(reads),
      new Promise((resolve) => { deadline = setTimeout(resolve, 4500); })
    ]);
  } finally {
    clearTimeout(deadline);
  }
  return Object.keys(snapshot).length ? { ...snapshot } : null;
}

function createBootProgressRow(label) {
  const cells = 20;
  const root = document.createElement("div");
  root.className = "boot-line boot-progress-row";
  const title = document.createElement("span");
  title.className = "boot-progress-label b";
  title.textContent = label;
  const meter = document.createElement("span");
  meter.className = "boot-progress-meter";
  const track = document.createElement("span");
  track.className = "boot-progress-track";
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", label);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100");
  const outline = document.createElement("span");
  outline.className = "boot-progress-dots";
  outline.setAttribute("aria-hidden", "true");
  outline.textContent = ".".repeat(cells);
  const fill = document.createElement("span");
  fill.className = "boot-progress-fill";
  fill.setAttribute("aria-hidden", "true");
  fill.textContent = "#".repeat(cells);
  const value = document.createElement("span");
  value.className = "boot-progress-value";
  const detail = document.createElement("span");
  detail.className = "boot-progress-detail d";
  track.append(outline, fill);
  meter.append(track, value);
  root.append(title, meter, detail);

  let current = 0;
  const update = ({ percent = current, state = "active", caption, detailText } = {}) => {
    current = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    root.dataset.state = state;
    if (state === "running") track.removeAttribute("aria-valuenow");
    else track.setAttribute("aria-valuenow", String(current));
    track.style.setProperty("--boot-filled-columns", String(Math.floor(current * cells / 100)));
    value.textContent = caption ?? `${current}%`;
    if (detailText !== undefined) detail.textContent = detailText;
  };
  const animateFill = (progress) => {
    // Resolve the previous style so a cached result can animate immediately after insertion.
    track.getAnimations();
    update(progress);
    if (document.hidden) return;
    const transition = track.getAnimations().find((animation) => animation.transitionProperty === "--boot-filled-columns");
    return transition?.finished.catch(() => {});
  };
  update({ state: "pending" });
  return { root, update, animateFill };
}

function createBootUpdateSection(title) {
  const section = document.createElement("section");
  section.className = "boot-update-log";
  section.setAttribute("aria-label", title);
  const heading = document.createElement("div");
  heading.className = "boot-line w";
  heading.textContent = `:: ${title}`;
  section.append(heading);
  return section;
}

async function runBootUpdate(log, { skipPromise, bootText, setInstalling, actions }) {
  const api = window.edex;
  const section = createBootUpdateSection(bootText("updateHeading", "Updatecheck"));
  const connectionStep = createBootProgressRow(bootText("updateConnectionStep", "GitHub-Verbindung"));
  const verificationStep = createBootProgressRow(bootText("updateVerificationStep", "Release & Installer"));
  const resultStep = createBootProgressRow(bootText("updateResultStep", "Ergebnis"));
  resultStep.root.setAttribute("aria-live", "polite");
  section.append(connectionStep.root, verificationStep.root, resultStep.root);
  log.appendChild(section);

  const scrollToEnd = () => { log.scrollTop = log.scrollHeight; };
  const waiting = bootText("updateStepWaiting", "Wartet");
  const notStarted = bootText("updateStepNotStarted", "Nicht gestartet");
  const inProgress = bootText("updateStepInProgress", "Läuft");
  const complete = { percent: 100, state: "done" };
  const connectionReady = { ...complete, caption: bootText("updateStepConnected", "Verbunden"), detailText: "" };
  for (const step of [connectionStep, verificationStep, resultStep]) {
    step.update({ state: "pending", caption: waiting });
  }
  if (!state.primary) {
    connectionStep.update({
      state: "pending", caption: waiting,
      detailText: bootText("secondaryChannel", "Warte auf die Updateprüfung am Hauptmonitor …")
    });
  }
  scrollToEnd();

  let stopped = false;
  const stopDisplay = skipPromise.then(() => {
    stopped = true;
    return null;
  });
  let phaseDisplay = Promise.resolve();
  const showPhase = (render) => {
    phaseDisplay = phaseDisplay.then(() => {
      if (stopped) return;
      const animation = render();
      scrollToEnd();
      return animation;
    });
  };
  const finishConnection = () => {
    if (connectionStep.root.dataset.state !== "done") return connectionStep.animateFill(connectionReady);
  };
  let observedPhase;
  let finishFromProgress;
  const fromProgress = new Promise((resolve) => { finishFromProgress = resolve; });
  const unsubscribeCheck = api?.onUpdateCheckProgress?.((progress) => {
    switch (progress.phase) {
      case "connecting":
        observedPhase = progress.phase;
        showPhase(() => connectionStep.update({
          state: "running",
          caption: inProgress,
          detailText: bootText("updateConnecting", "Verbindung zu GitHub wird aufgebaut …")
        }));
        break;
      case "connected":
        observedPhase = progress.phase;
        showPhase(finishConnection);
        break;
      case "verifying":
        observedPhase = progress.phase;
        showPhase(finishConnection);
        showPhase(() => verificationStep.update({
          state: "running",
          caption: inProgress,
          detailText: bootText("updateVerifying", "Release- und Installer-Daten werden geprüft …")
        }));
        break;
      case "complete":
      case "error":
        finishFromProgress(progress.result ?? { ok: false, error: progress.error });
        break;
    }
  });
  let secondaryDeadline;
  let result;
  try {
    const readResult = state.primary ? api?.checkForStartupUpdates?.() : api?.getUpdateResult?.();
    const pending = state.primary
      ? Promise.resolve(readResult)
      : Promise.resolve(readResult).then((cached) => cached || fromProgress);
    const responses = [pending, stopDisplay];
    if (!state.primary) {
      responses.push(new Promise((resolve) => { secondaryDeadline = setTimeout(() => resolve(null), 6500); }));
    }
    result = await Promise.race(responses);
  } catch (error) {
    result = { ok: false, error: error?.message };
  } finally {
    clearTimeout(secondaryDeadline);
    unsubscribeCheck?.();
  }

  if (!result) {
    stopped = true;
    const noResult = bootText("updateStepNoResult", "Kein Ergebnis");
    for (const step of [connectionStep, verificationStep]) {
      if (step.root.dataset.state === "done") continue;
      step.update({ state: "idle", caption: step.root.dataset.state === "running" ? noResult : notStarted, detailText: "" });
    }
    resultStep.update({ state: "idle", caption: noResult });
    return false;
  }

  const failedPhase = result.failedPhase ?? observedPhase;
  const connected = result.ok || failedPhase === "connected" || failedPhase === "verifying";
  const failed = { state: "error", caption: bootText("updateStepFailed", "Fehlgeschlagen"), detailText: "" };
  showPhase(connected ? finishConnection : () => connectionStep.update(failed));
  const version = result.latestVersion;
  const availableTitle = bootText("updateAvailableHeading", "Update verfügbar");
  if (!result.ok) {
    showPhase(() => verificationStep.update(failedPhase === "verifying" ? failed : { state: "idle", caption: notStarted, detailText: "" }));
    showPhase(() => resultStep.animateFill({
      ...failed,
      percent: 100,
      detailText: result.error || bootText("updateUnavailable", "Updateprüfung fehlgeschlagen.")
    }));
  } else {
    showPhase(() => verificationStep.animateFill({ ...complete, caption: bootText("updateStepVerified", "Geprüft"), detailText: "" }));
    showPhase(() => resultStep.animateFill({
      ...complete,
      caption: result.updateAvailable ? availableTitle : bootText("updateStepCurrent", "Aktuell"),
      detailText: `v${result.updateAvailable ? version : result.currentVersion}`
    }));
  }
  await Promise.race([phaseDisplay, stopDisplay]);
  if (stopped || !result.ok || !result.updateAvailable) return false;

  const updateSection = createBootUpdateSection(availableTitle);
  const downloadStep = createBootProgressRow(bootText("updateDownloadStep", "Download"));
  const installStep = createBootProgressRow(bootText("updateInstallStep", "Installation"));
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  updateSection.append(downloadStep.root, installStep.root, status);
  log.appendChild(updateSection);

  const setStepStatus = (step, caption) => step.update({ percent: 0, state: "idle", caption, detailText: "" });
  const setRemainingStatus = (caption) => {
    setStepStatus(downloadStep, caption);
    setStepStatus(installStep, caption);
  };
  setRemainingStatus(waiting);
  const showStatus = (text, tone = "d") => {
    status.className = `boot-line ${tone}`;
    status.textContent = text;
    status.hidden = !text;
    scrollToEnd();
  };
  if (!result.installable) {
    setRemainingStatus(bootText("updateStepManual", "Nur manuell"));
    showStatus(result.manualReason === "signature"
      ? bootText("updateManualSignature", "Automatik erfordert passende Codesignaturen. Download über GitHub Releases.")
      : bootText("updateManualDownload", "Download über GitHub Releases."));
    return false;
  }
  if (!state.primary) {
    setRemainingStatus(bootText("updateStepOnPrimary", "Am Hauptmonitor"));
    scrollToEnd();
    return false;
  }

  updatePromptedVersions.add(version);
  actions.setAttribute("aria-label", availableTitle);
  const install = document.createElement("button");
  install.type = "button";
  install.className = "boot-update-install";
  install.textContent = bootText("install", "Installieren");
  const skipUpdate = document.createElement("button");
  skipUpdate.type = "button";
  skipUpdate.textContent = bootText("updateSkipAction", "Überspringen");
  actions.append(install, skipUpdate);
  actions.hidden = false;

  const choose = async () => {
    let timer;
    try {
      return await Promise.race([
        skipPromise.then(() => "later"),
        new Promise((resolve) => {
          install.onclick = () => resolve("install");
          skipUpdate.onclick = () => resolve("later");
          timer = setTimeout(() => resolve("timeout"), 30000);
          scrollToEnd();
          install.focus({ preventScroll: true });
        })
      ]);
    } finally {
      clearTimeout(timer);
      install.onclick = null;
      skipUpdate.onclick = null;
    }
  };
  let choice;
  while ((choice = await choose()) === "install") {
    if (result.manualReason === "unsigned") {
      const accepted = await showThemedConfirmDialog({
        title: bootText("unsignedUpdateTitle", "Unsigniertes Update"),
        message: bootText("unsignedUpdateMessage", "Der Installer ist nicht digital signiert. Nur fortfahren, wenn du diesem GitHub-Release vertraust. BOCKIS wird beendet und neu gestartet. Jetzt fortfahren?"),
        confirmLabel: bootText("install", "Installieren"),
        cancelLabel: bootText("updateSkipAction", "Überspringen"),
        variant: "warning"
      });
      if (!accepted) {
        choice = "later";
        break;
      }
    }
    setInstalling(true);
    actions.hidden = true;
    downloadStep.update({ percent: 0, detailText: "" });
    setStepStatus(installStep, waiting);
    showStatus(bootText("updatePreparing", "Bereite Download vor …"));
    let handingOff = false;
    const showHandoff = () => {
      handingOff = true;
      downloadStep.update({ percent: 100, state: "done" });
      installStep.update({
        percent: 100,
        state: "handoff",
        caption: bootText("updateInstallerHandoff", "Installer-Übergabe")
      });
      showStatus(bootText("installerStarting", "Installer wird gestartet …"), "ok");
    };
    const unsubscribeInstall = api.onUpdateInstallProgress?.((progress) => {
      if (progress.version !== version) return;
      if (progress.phase === "download") {
        const detailText = Number.isFinite(progress.received) && Number.isFinite(progress.total)
          ? `${bootBytes(progress.received)} / ${bootBytes(progress.total)}` : "";
        downloadStep.update({ percent: progress.percent, detailText });
        showStatus("");
      } else if (progress.phase === "installing") {
        showHandoff();
      }
    });
    try {
      await api.installUpdate();
      if (!handingOff) showHandoff();
      return true;
    } catch (error) {
      const failedStep = handingOff ? installStep : downloadStep;
      failedStep.update({ state: "error" });
      if (!handingOff) setStepStatus(installStep, notStarted);
      showStatus(`${bootText("updateFailed", "Update fehlgeschlagen.")} ${error?.message || String(error)}`, "er");
      actions.hidden = false;
      setInstalling(false);
    } finally {
      unsubscribeInstall?.();
    }
  }
  if (downloadStep.root.dataset.state !== "error" && installStep.root.dataset.state !== "error") {
    setRemainingStatus(bootText("updateStepDeferred", "Zurückgestellt"));
  }
  actions.hidden = true;
  showStatus(choice === "timeout"
    ? bootText("updateTimeout", "Update zurückgestellt.")
    : bootText("updateSkipped", "Update auf später verschoben."));
  return false;
}

async function boot() {
  const bootScreen = document.getElementById("boot_screen");
  if (!bootScreen) return;

  const bootText = (key, fallback, values = {}) => {
    const value = window.edexI18n?.t?.(`boot.${key}`, values);
    return value && !value.startsWith("[missing:")
      ? value : fallback.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
  };
  const started = performance.now();
  let fast = false;
  let resolveSkip;
  const skipPromise = new Promise((resolve) => {
    resolveSkip = resolve;
  });
  let done = 0;
  let total = 1;
  const withTimeout = (promise, timeoutMs = 4500) => Promise.race([promise, delay(timeoutMs).then(() => null)]);
  const snapshotPromise = loadBootSnapshot();
  const diagPromise = withTimeout(Promise.resolve(window.edex?.getBootDiagnostics?.()).catch(() => null));

  bootScreen.className = "boot_terminal";
  bootScreen.tabIndex = -1;
  bootScreen.innerHTML = `
    <button type="button" class="boot-skip" data-boot-skip>${escapeHtml(bootText("skip", "SKIP"))} &gt;</button>
    <div class="boot-shell">
      <section class="boot-terminal-pane">
        <div class="boot-pane-title">${escapeHtml(bootText("systemInitialization", "SYSTEM INITIALIZATION"))} <span>${escapeHtml(bootText("liveChannel", "LIVE CHANNEL"))}</span></div>
        <div class="boot-log" data-boot-log tabindex="0" aria-live="polite"></div>
      </section>
      <aside class="boot-brand-pane">
        <img class="boot-logo" src="../assets/icons/branding/logo.webp" alt="Bockis eDEX">
        <pre class="boot-ascii">${BOOT_ASCII_LOGO}</pre>
        <div class="boot-tagline">DESKTOP UI / TRON SYSTEM <span class="boot-version">v${escapeHtml(state.appVersion || "unbekannt")}</span></div>
        <div class="boot-update-buttons" data-boot-update-actions role="group" hidden></div>
        <div class="boot-progress-panel">
          <div class="boot-progress-meta">
            <span data-boot-percent>BOOT 0%</span>
            <span>${escapeHtml(state.primary ? bootText("primary", "PRIMARY") : bootText("secondary", "SECONDARY"))} / ${escapeHtml(bootText("display", "DISPLAY"))} ${state.displayIndex + 1}</span>
          </div>
          <div class="boot-track" role="progressbar" aria-label="${escapeHtml(bootText("bootProgress", "Boot-Fortschritt"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i data-boot-fill></i></div>
        </div>
      </aside>
    </div>
    <div class="boot-final" data-boot-final>
      <img src="../assets/icons/branding/logo.webp" alt="Bockis eDEX">
      <h1>BOCKIS-eDEX</h1>
      <div class="sub">${escapeHtml(bootText("systemOnline", "SYSTEM ONLINE"))}</div>
      <div class="boot-version">v${escapeHtml(state.appVersion || "unbekannt")}</div>
      <div class="count" data-boot-count>${escapeHtml(bootText("startingDashboard", "starte Dashboard ..."))}</div>
    </div>`;

  const log = bootScreen.querySelector("[data-boot-log]");
  const fill = bootScreen.querySelector("[data-boot-fill]");
  const percent = bootScreen.querySelector("[data-boot-percent]");
  const finalScreen = bootScreen.querySelector("[data-boot-final]");
  const countdown = bootScreen.querySelector("[data-boot-count]");
  const wait = (ms) => (fast ? Promise.resolve() : delay(ms));
  let bootAudioContext = null;
  let bootAudioOut = null;
  let bootNoise = null;
  let bootVoices = 0;
  const bootLast = {};
  const bootAudio = () => {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return null;
    if (!bootAudioContext) {
      const ctx = new AudioContextCtor();
      const master = ctx.createGain();
      master.gain.value = 0.55;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 4800;
      // Compressor catches overlapping voices so peaks cannot clip.
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -22;
      compressor.knee.value = 24;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;
      master.connect(lowpass).connect(compressor).connect(ctx.destination);
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      bootNoise = buffer;
      bootAudioOut = master;
      bootAudioContext = ctx;
    }
    if (bootAudioContext.state === "suspended") bootAudioContext.resume().catch(() => {});
    return bootAudioContext;
  };
  // Linear attack avoids the click of an instant start; exponential decay avoids a hard cut-off.
  const bootEnvelope = (ctx, node, peak, start, attack, duration) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    node.connect(gain).connect(bootAudioOut);
  };
  const bootTone = (freq, duration, { type = "sine", peak = 0.12, attack = 0.006, to = freq, delay: offset = 0 } = {}) => {
    const ctx = fast ? null : bootAudio();
    if (!ctx || bootVoices > 14) return;
    const start = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    bootEnvelope(ctx, osc, peak, start, attack, duration);
    bootVoices += 1;
    osc.onended = () => { bootVoices -= 1; };
    osc.start(start);
    osc.stop(start + duration + 0.02);
  };
  const bootNoiseBurst = (duration, freq, q, peak, offset = 0, attack = 0.002) => {
    const ctx = fast ? null : bootAudio();
    if (!ctx || bootVoices > 14) return;
    const start = ctx.currentTime + offset;
    const source = ctx.createBufferSource();
    source.buffer = bootNoise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    source.connect(filter);
    bootEnvelope(ctx, filter, peak, start, attack, duration);
    bootVoices += 1;
    source.onended = () => { bootVoices -= 1; };
    source.start(start, Math.random() * 0.15, duration + 0.02);
  };
  const bootThrottle = (name, gap) => {
    const now = performance.now();
    if (now - (bootLast[name] || 0) < gap) return false;
    bootLast[name] = now;
    return true;
  };
  const bootSfx = {
    key() {
      if (!bootThrottle("key", 38)) return;
      bootNoiseBurst(0.022, 2400 + Math.random() * 900, 1.4, 0.16);
      bootTone(150 + Math.random() * 30, 0.03, { peak: 0.07, to: 100 });
    },
    seek() {
      if (!bootThrottle("seek", 90)) return;
      const clicks = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < clicks; i += 1) {
        const at = i * (0.035 + Math.random() * 0.03);
        bootNoiseBurst(0.04, 700 + Math.random() * 500, 2.5, 0.2, at);
        bootTone(95, 0.05, { peak: 0.1, to: 60, delay: at });
      }
    },
    ok() { bootTone(1175, 0.09, { peak: 0.07 }); },
    warn() {
      bootTone(554, 0.12, { type: "triangle", peak: 0.1, to: 494 });
      bootTone(466, 0.14, { type: "triangle", peak: 0.1, to: 415, delay: 0.14 });
    },
    error() {
      for (let i = 0; i < 3; i += 1) bootTone(220, 0.14, { type: "triangle", peak: 0.14, to: 196, delay: i * 0.2 });
    },
    section() {
      bootTone(659.25, 0.1, { peak: 0.08 });
      bootTone(880, 0.16, { peak: 0.08, delay: 0.09 });
      bootSfx.seek();
    },
    power() {
      bootTone(55, 1.1, { peak: 0.2, attack: 0.25, to: 110 });
      bootTone(110.5, 1.1, { peak: 0.08, attack: 0.3, to: 220 });
      bootNoiseBurst(0.9, 260, 0.8, 0.08, 0, 0.3);
    },
    online() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
        bootTone(freq, 0.9, { peak: 0.1, attack: 0.02, delay: index * 0.12 });
        bootTone(freq / 2, 0.9, { type: "triangle", peak: 0.04, attack: 0.03, delay: index * 0.12 });
      });
    }
  };
  const bootSound = (name) => {
    try { bootSfx[name]?.(); } catch { /* boot audio is optional */ }
  };
  const span = (cls, text) => `<span class="${cls}">${escapeHtml(text)}</span>`;
  const stamp = () => `<span class="d">[${((performance.now() - started) / 1000).toFixed(6).padStart(11, " ")}]</span> `;
  const setProgress = (value) => {
    const clamped = Math.max(0, Math.min(100, value));
    if (fill) fill.style.width = `${clamped}%`;
    if (percent) percent.textContent = `BOOT ${Math.round(clamped)}%`;
  };
  const tick = (count = 1) => {
    done = Math.min(done + count, total);
    setProgress((done / total) * 100);
  };
  const line = (html = "") => {
    const row = document.createElement("div");
    row.className = "boot-line";
    row.innerHTML = html;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
    return row;
  };
  const skipButton = bootScreen.querySelector("[data-boot-skip]");
  let startingInstaller = false;
  const skipBoot = () => {
    if (fast || startingInstaller) return;
    fast = true;
    resolveSkip();
    if (state.primary) window.edex?.checkForStartupUpdates?.()?.catch(() => {});
  };
  skipButton?.addEventListener("click", skipBoot);
  bootScreen.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    skipBoot();
  });
  skipButton?.focus({ preventScroll: true });

  bootSound("power");
  applyTheme(state.theme || state.bootstrap?.theme, state.settings.wallpaper || "grid");
  document.documentElement.dataset.ramGaugeMode = ramGaugeMode();

  line(`${stamp()}Bockis-eDEX Boot-Loader  ${span("d", new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }))}`);
  line(`${stamp()}Electron IPC-Bridge: ${window.edex ? span("ok", "online") : span("er", "nicht verfügbar")}`);
  const size = state.physicalSize || {};
  const scale = Math.round(state.scaleFactor * 100);
  const display = bootText("display", "Monitor");
  const displayRole = state.primary ? bootText("primary", "Haupt") : bootText("secondary", "Zusatz");
  line(`${stamp()}${span("b", `${display} ${state.displayIndex + 1}/${state.displays.length || "?"}`)} ${span("d", `${displayRole} · ${size.width || "?"}×${size.height || "?"} · ${bootText("displayScale", "Skalierung {percent} %", { percent: scale })}`)}`);
  const pending = line(`${stamp()}Sammle Systemdaten (live) ...`);
  await wait(450);

  const [snapshot, diag] = await Promise.race([
    Promise.all([snapshotPromise, diagPromise]),
    skipPromise.then(() => [null, null])
  ]);
  if (fast) {
    bootScreen.remove();
    return;
  }
  pending.innerHTML = `${stamp()}Sammle Systemdaten (live) ... ${snapshot ? span("ok", "fertig") : span("w", "keine Daten")}`;

  const cpu = snapshot?.cpu || {};
  const mem = snapshot?.mem || {};
  const processes = Array.isArray(snapshot?.processes?.list) ? snapshot.processes.list : [];
  const network = snapshot?.network || {};
  const drives = Array.isArray(snapshot?.drives?.items) ? snapshot.drives.items : [];
  const sys = diag?.system || {};
  const versions = diag?.versions || {};
  const deps = Array.isArray(diag?.deps) ? diag.deps : [];
  const packages = Array.isArray(diag?.packages) ? diag.packages : [];
  const locale = state.settings.locale || "de";
  const detailLines = [];
  if (Number.isFinite(Date.parse(sys.bootAt)) && Number.isFinite(sys.uptime)) {
    const bootTime = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(sys.bootAt));
    const elapsed = Math.floor(sys.uptime);
    const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "short" }).format(Math.floor(elapsed / 86400));
    const clock = [Math.floor(elapsed / 3600) % 24, Math.floor(elapsed / 60) % 60, elapsed % 60]
      .map((value) => String(value).padStart(2, "0")).join(":");
    detailLines.push(`${span("b", bootText("systemStart", "Windows-Start"))} ${span("d", bootTime)}  ${span("b", bootText("uptime", "Laufzeit"))} ${span("d", `${days} ${clock}`)}`);
  }
  for (const gpu of sys.gpus || []) {
    if (gpu.name) detailLines.push(`GPU: ${span("b", gpu.name)} ${gpu.driver ? span("d", bootText("gpuDriver", "Treiber {version}", { version: gpu.driver })) : ""}`);
  }
  if (Number.isFinite(sys.batteryPercent)) {
    const power = sys.onBattery ? bootText("batteryPower", "Akkubetrieb") : bootText("linePower", "Netzbetrieb");
    detailLines.push(span("b", bootText("battery", "Akku {percent} % · {power}", { percent: sys.batteryPercent, power })));
  }
  const hardwareOptions = state.settings.hardwareDashboard;
  const sensors = diag?.sensorSample && window.edexHardwareDashboard?.buildModel(diag.sensorSample, hardwareOptions?.gpuId, hardwareOptions?.sensorMappings);
  const temperatures = [["CPU", sensors?.cpu?.temperature ?? cpu.temperature], ["GPU", sensors?.gpu?.temperature]]
    .filter(([, value]) => Number.isFinite(value))
    .map(([name, value]) => `${name} ${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)} °C`);
  if (temperatures.length) detailLines.push(`${span("b", bootText("temperatures", "Temperaturen"))} ${span("d", temperatures.join(" · "))}`);
  const modules = [
    ["EFFECTS", Boolean(window.edexEffects)],
    ["I18N", Boolean(window.edexI18n)],
    ["COCKPIT", Boolean(window.cockpitPanel)],
    ["CPU RAIL", Boolean(window.cpuRailPanel)],
    ["DOCK", Boolean(window.dockPanel)]
  ];
  const liveChecks = 3;

  total = 7 + detailLines.length + modules.length + 2 + 1 + Math.max(1, drives.length) + Math.min(5, processes.length)
    + deps.length + liveChecks + packages.length + 2;
  done = 0;

  // Phase 1: Hardware
  bootSound("section");
  line(`${stamp()}Kernel: ${span("b", sys.kernel || "?")}  Host: ${span("b", sys.hostname || "?")}`); tick();
  await wait(60);
  line(`${stamp()}OS: ${span("b", sys.os || "Windows")}  Build ${span("d", sys.build || "?")}  ${span("d", sys.arch || "")}`); tick();
  await wait(60);
  if (sys.manufacturer || sys.model) line(`${stamp()}${span("b", [sys.manufacturer, sys.model].filter(Boolean).join(" "))}`);
  tick();
  await wait(50);
  if (sys.bios) line(`${stamp()}BIOS: ${escapeHtml(sys.bios)}`);
  tick();
  await wait(50);
  const cpuSpeed = Number.isFinite(cpu.speedMax) && cpu.speedMax > 0 ? ` · ${cpu.speedMax.toFixed(1)} GHz` : "";
  const threads = sys.logicalThreads || cpu.cores;
  const topology = sys.physicalCores && threads
    ? bootText("cpuTopology", "{cores} Kerne / {threads} Threads", { cores: sys.physicalCores, threads })
    : threads ? bootText("cpuThreads", "{threads} Threads", { threads }) : "";
  const load = Number.isFinite(cpu.avg) ? ` · ${bootText("cpuLoad", "Last {percent} %", { percent: cpu.avg.toFixed(1) })}` : "";
  line(`${stamp()}CPU: ${span("b", cpu.fullName || cpu.name || "?")} ${span("d", topology + cpuSpeed + load)}`); tick();
  await wait(70);
  if (Number.isFinite(mem.total) && mem.total > 0 && Number.isFinite(mem.used)) {
    const memFilled = Math.min(20, Math.max(0, Math.round(mem.used / mem.total * 20)));
    const memBar = `${span("boot-bar ok", "▓".repeat(memFilled))}${span("boot-bar d", "░".repeat(20 - memFilled))}`;
    line(`${stamp()}RAM: [${memBar}] ${span("b", `${bootBytes(mem.used)} / ${bootBytes(mem.total)}`)} ${span("d", bootText("memoryFree", "{size} frei", { size: bootBytes(mem.free) }))}`);
  }
  tick();
  await wait(60);
  for (const detail of detailLines) {
    line(`${stamp()}${detail}`);
    tick();
    await wait(55);
  }
  bootSound(snapshot ? "ok" : "warn");
  line(`${stamp()}Daten: ${snapshot ? span("ok", "echte Systemdaten via window.edex") : span("w", "keine Systemdaten verfügbar")}`); tick();
  await wait(80);
  line();

  // Phase 2: Module und Dienste
  bootSound("section");
  const services = [
    ["Loading HUD effects", modules[0]],
    ["Loading i18n bridge", modules[1]],
    ["Loading cockpit radar", modules[2]],
    ["Loading CPU supply rail", modules[3]],
    ["Loading task dock", modules[4]]
  ];
  for (const [label, [, loaded]] of services) {
    bootSound(loaded ? "ok" : "warn");
    line(`[${loaded ? span("ok", "  OK  ") : span("w", " WAIT ")}] ${span("d", label)}`);
    tick();
    await wait(70 + Math.random() * 90);
  }
  bootSound("ok");
  line(`[${span("ok", "  OK  ")}] ${span("d", `Theme ${String(state.themeName || "tron").toUpperCase()} synchronisiert`)}`); tick();
  await wait(80);
  bootSound("ok");
  line(`[${span("ok", "  OK  ")}] ${span("d", `Workspace Display ${state.displayIndex + 1} (${state.primary ? "primary" : "secondary"})`)}`); tick();
  await wait(80);
  line();

  // Phase 3: Netzwerk
  bootSound("section");
  line(span("w", ":: Netzwerk-Schnittstelle"));
  bootSound(network.iface && network.ip4 ? "ok" : "warn");
  if (network.iface && network.ip4) {
    const ping = Number.isFinite(network.ping) ? `  ${network.ping} ms` : "";
    line(`   ${span("ok", "↑")}  ${escapeHtml(String(network.iface).padEnd(16, " "))} ${span("b", String(network.ip4).padEnd(16, " "))} ${span("d", `${network.mac ? `MAC ${network.mac}` : ""}${ping}  ${network.state || ""}`)}`);
  } else {
    line(`   ${span("w", "keine aktive Schnittstelle")}`);
  }
  tick();
  await wait(120);
  line();

  // Phase 4: Laufwerke
  bootSound("section");
  line(span("w", ":: Dateisystem / Laufwerke"));
  if (drives.length) {
    for (const drive of drives) {
      const usedPct = Math.max(0, Math.min(100, Number(drive.pct) || 0));
      const filled = Math.round((usedPct / 100) * 22);
      const tone = usedPct > 85 ? "er" : usedPct > 65 ? "w" : "ok";
      line(`   ${span("b", String(drive.letter || "").padEnd(4, " "))}  [${span(`boot-bar ${tone}`, "▓".repeat(filled))}${span("boot-bar d", "░".repeat(22 - filled))}] ${span(tone, `${String(usedPct).padStart(3, " ")}%`)}  ${span("d", `${drive.usedLabel || bootBytes(drive.used)} / ${drive.totalLabel || bootBytes(drive.total)}  ${drive.volumeName ? `(${drive.volumeName})` : ""}  ${drive.fs || ""}`)}`);
      bootSound("seek");
      tick();
      await wait(65);
    }
  } else {
    bootSound("warn");
    line(`   ${span("w", "keine Laufwerke gefunden")}`);
    tick();
  }
  line();
  await wait(120);

  // Phase 5: Prozesse
  if (processes.length) {
    bootSound("section");
    line(span("w", `:: Top-Prozesse (RAM)  ${snapshot?.processes?.tasks || processes.length} aktiv`));
    for (const proc of processes.slice(0, 5)) {
      bootSound("key");
      line(`   ${span("d", String(proc.pid ?? 0).padStart(6, " "))}  ${span("b", String(proc.name || "?").padEnd(20, " "))} MEM ${span("ok", `${Number(proc.mem || 0).toFixed(1).padStart(5, " ")}%`)}  ${span("d", `${proc.conn || 0} conn`)}`);
      tick();
      await wait(40);
    }
    line();
  }

  // Phase 6: Systemdiagnose
  bootSound("section");
  line(span("w", ":: Systemdiagnose"));
  if (!deps.length) line(`   ${span("w", "Diagnose nicht verfügbar")}`);
  for (const dep of deps) {
    bootSound(dep.ok ? "ok" : "error");
    line(`   prüfe ${span("d", dep.label.padEnd(32, " "))} ${dep.ok ? span("ok", "bestanden") : span("er", "FEHLT")}`);
    tick();
    await wait(80 + Math.random() * 80);
  }
  const liveResults = [
    ["Electron IPC-Bridge", Boolean(window.edex)],
    ["Netzwerk-Interface", Boolean(network.iface)],
    ["Dateisystem-Zugriff", drives.length > 0]
  ];
  for (const [label, ok] of liveResults) {
    bootSound(ok ? "ok" : "warn");
    line(`   prüfe ${span("d", label.padEnd(32, " "))} ${ok ? span("ok", "bestanden") : span("w", "WARNUNG")}`);
    tick();
    await wait(80 + Math.random() * 80);
  }
  line();
  await wait(180);

  // Phase 7: Komponenten
  bootSound("section");
  line(span("w", `:: ${bootText("components", "Komponentendateien")}`));
  if (versions.electron) line(span("d", `Electron ${versions.electron} / Chromium ${versions.chrome} / Node ${versions.node}`));

  const animateComponents = !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  for (const pkg of packages) {
    bootSound("seek");
    const component = createBootProgressRow(pkg.name);
    component.root.classList.add("boot-component-progress");
    log.appendChild(component.root);
    log.scrollTop = log.scrollHeight;
    if (pkg.ok && animateComponents) {
      for (let percent = 5; percent < 100 && !fast; percent += 5) {
        await wait(18);
        if (!fast) component.update({ percent });
      }
    }
    component.update(pkg.ok ? {
      percent: 100, state: "done", caption: bootText("componentRead", "gelesen"),
      detailText: [pkg.version && `v${pkg.version}`, bootBytes(pkg.size), pkg.sha && `SHA-256 ${pkg.sha}…`].filter(Boolean).join(" · ")
    } : { state: "error", caption: bootText("componentUnavailable", "nicht lesbar") });
    bootSound(pkg.ok ? "ok" : "error");
    tick();
    if (animateComponents) await wait(25);
  }

  const readable = packages.filter((pkg) => pkg.ok).length;
  if (packages.length) {
    line(span(readable === packages.length ? "ok" : "w", bootText("componentsRead", "{readable}/{total} Komponentendateien gelesen", { readable, total: packages.length })));
  } else {
    line(span("w", bootText("componentsUnavailable", "Komponentenliste nicht verfügbar.")));
  }
  tick();
  if (!fast && await runBootUpdate(log, {
    skipPromise, bootText,
    actions: bootScreen.querySelector("[data-boot-update-actions]"),
    setInstalling: (active) => {
      startingInstaller = active;
      if (skipButton) skipButton.disabled = active;
    }
  })) {
    try { await bootAudioContext?.close?.(); } catch { /* optional audio cleanup */ }
    return true;
  }

  // Abschluss
  await wait(650);
  setProgress(100);
  bootSound("online");
  finalScreen?.classList.add("is-visible");
  for (let seconds = 2; seconds > 0 && !fast; seconds -= 1) {
    if (countdown) countdown.textContent = `starte Dashboard in ${seconds} ...`;
    await delay(550);
  }
  if (countdown) countdown.textContent = "bereit.";
  if (!fast) await delay(250);
  try { await bootAudioContext?.close?.(); } catch { /* optional audio cleanup */ }
  bootScreen.remove();
}

const BOOT_ASCII_LOGO = [
  "██████╗  ██████╗  ██████╗██╗  ██╗██╗███████╗",
  "██╔══██╗██╔═══██╗██╔════╝██║ ██╔╝██║██╔════╝",
  "██████╔╝██║   ██║██║     █████╔╝ ██║███████╗",
  "██╔══██╗██║   ██║██║     ██╔═██╗ ██║╚════██║",
  "██████╔╝╚██████╔╝╚██████╗██║  ██╗██║███████║",
  "╚═════╝  ╚═════╝  ╚═════╝╚═╝  ╚═╝╚═╝╚══════╝"
].join("\n");

let shutdownInProgress = false;

function showThemedConfirmDialog({
  title = "BOCKIS",
  message = "",
  details = [],
  confirmLabel = "OK",
  cancelLabel = window.edexI18n?.t?.("powerMenu.cancel") || "Abbrechen",
  variant = "warning",
  input = null
} = {}) {
  // cancelLabel === null renders a single-button notice instead of a confirmation.
  const notice = cancelLabel === null;
  const kicker = notice ? "INFO" : (input ? "INPUT" : "CONFIRM");
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = `edex-themed-dialog edex-confirm-dialog variant-${escapeHtml(variant)}`;
    dialog.setAttribute("aria-label", title);
    dialog.innerHTML = `
      <form method="dialog" class="edex-dialog-frame">
        <header class="edex-dialog-header">
          <div>
            <div class="edex-dialog-kicker">BOCKIS // ${kicker}</div>
            <h2>${escapeHtml(title)}</h2>
          </div>
          <span class="edex-dialog-badge">${escapeHtml(String(variant).toUpperCase())}</span>
        </header>
        <div class="edex-dialog-body">
          ${message ? `<p class="edex-dialog-message">${escapeHtml(message)}</p>` : ""}
          ${details.length ? `<dl class="edex-dialog-details">${details.map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`).join("")}</dl>` : ""}
          ${input ? `<input class="edex-dialog-input" name="value" type="text" maxlength="${Number(input.maxLength) || 80}" value="${escapeHtml(input.value || "")}" aria-label="${escapeHtml(input.label || title)}" autofocus>` : ""}
        </div>
        <footer class="edex-dialog-actions">
          ${notice ? "" : `<button value="cancel" type="submit" ${input ? "" : "autofocus "}class="edex-dialog-secondary">${escapeHtml(cancelLabel)}</button>`}
          <button value="confirm" type="submit" ${notice ? "autofocus " : ""}class="edex-dialog-primary">${escapeHtml(confirmLabel)}</button>
        </footer>
      </form>`;
    const field = dialog.querySelector(".edex-dialog-input");
    dialog.addEventListener("close", () => {
      const accepted = dialog.returnValue === "confirm";
      dialog.remove();
      document.dispatchEvent(new Event("edex:dialog-change"));
      resolve(field ? (accepted ? field.value.trim() : null) : accepted);
    }, { once: true });
    dialog.addEventListener("keydown", (event) => {
      // Implicit form submission would hit the first button (cancel), so Enter in the field confirms explicitly.
      if (event.key === "Enter" && field && event.target === field) {
        event.preventDefault();
        dialog.close("confirm");
        return;
      }
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dialog.close("cancel");
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    field?.select();
    document.dispatchEvent(new Event("edex:dialog-change"));
  });
}

// HUD replacements for window.confirm/alert, shared with the other renderer modules.
window.edexDialog = {
  confirm: (message, options = {}) => showThemedConfirmDialog({
    title: options.title || window.edexI18n?.t?.("dialog.confirmTitle") || "Bestätigen",
    message,
    confirmLabel: options.confirmLabel || window.edexI18n?.t?.("dialog.ok") || "OK",
    ...(options.cancelLabel ? { cancelLabel: options.cancelLabel } : {}),
    variant: options.variant || "warning"
  }),
  alert: (message, options = {}) => showThemedConfirmDialog({
    title: options.title || window.edexI18n?.t?.("dialog.infoTitle") || "Information",
    message,
    details: options.details,
    confirmLabel: options.confirmLabel || window.edexI18n?.t?.("dialog.ok") || "OK",
    cancelLabel: null,
    variant: options.variant || "info"
  }).then(() => undefined),
  // Resolves the trimmed text, or null when cancelled.
  prompt: (message, defaultValue = "", options = {}) => showThemedConfirmDialog({
    title: options.title || window.edexI18n?.t?.("dialog.inputTitle") || "Eingabe",
    message,
    confirmLabel: options.confirmLabel || window.edexI18n?.t?.("dialog.ok") || "OK",
    ...(options.cancelLabel ? { cancelLabel: options.cancelLabel } : {}),
    variant: options.variant || "info",
    input: { value: defaultValue, maxLength: options.maxLength || 80, label: options.label }
  })
};

// Version-change choice, shown on the primary monitor after the boot screen.
function showReleaseChoiceDialog({ version = "", presets = [] } = {}) {
  const t = (key, fallback, values) => {
    const value = window.edexI18n?.t?.(`firstRun.${key}`, values);
    return value && value !== `firstRun.${key}` ? value : fallback;
  };
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "edex-themed-dialog edex-confirm-dialog edex-release-dialog variant-info";
    dialog.setAttribute("aria-label", t("updateTitle", "BOCKIS – Update-Einrichtung"));
    dialog.innerHTML = `
      <form method="dialog" class="edex-dialog-frame">
        <header class="edex-dialog-header">
          <div>
            <div class="edex-dialog-kicker">BOCKIS // UPDATE</div>
            <h2>${escapeHtml(t("updateMessage", `Willkommen bei BOCKIS ${version}`, { version }))}</h2>
          </div>
          <span class="edex-dialog-badge">${escapeHtml(version)}</span>
        </header>
        <div class="edex-dialog-body">
          <p class="edex-dialog-message">${escapeHtml(t("updateDetail", "Wähle die Arbeitskonfiguration für diese Version. Deine gespeicherten Benutzer-Presets bleiben erhalten."))}</p>
          <div class="edex-release-options">
            <button value="keep" type="submit" autofocus class="edex-dialog-primary">${escapeHtml(t("updateKeep", "Aktuelle Arbeitskonfiguration behalten (empfohlen)"))}</button>
            <button value="standard" type="submit" class="edex-dialog-secondary">${escapeHtml(t("updateStandard", "BOCKIS Standard (schreibgeschützt) laden"))}</button>
            ${presets.length ? `
            <div class="edex-release-user">
              <select class="edex-dialog-input" aria-label="${escapeHtml(t("updateUser", "Eigenes Preset auswählen"))}">
                ${presets.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}
              </select>
              <button value="user" type="submit" class="edex-dialog-secondary">${escapeHtml(t("updateUser", "Eigenes Preset auswählen"))}</button>
              <small>${escapeHtml(t("updateUserDetail", "Die aktuelle Arbeitskonfiguration wird ersetzt und vorher gesichert."))}</small>
            </div>` : ""}
          </div>
        </div>
        <footer class="edex-dialog-actions">
          <button value="later" type="submit" class="edex-dialog-secondary">${escapeHtml(t("updateLater", "Später entscheiden"))}</button>
        </footer>
      </form>`;
    const select = dialog.querySelector("select");
    dialog.addEventListener("close", () => {
      const kind = ["keep", "standard", "user"].includes(dialog.returnValue) ? dialog.returnValue : "later";
      dialog.remove();
      document.dispatchEvent(new Event("edex:dialog-change"));
      resolve(kind === "user" ? { kind, name: select?.value || "" } : { kind });
    }, { once: true });
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dialog.close("later");
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    document.dispatchEvent(new Event("edex:dialog-change"));
  });
}

// Returns true when the window reloads to show a newly applied configuration.
async function runReleaseChoice(release) {
  while (true) {
    const choice = await showReleaseChoiceDialog(release);
    if (choice.kind === "standard") {
      const confirmed = await window.edexDialog.confirm(
        window.edexI18n?.t?.("settings.presets.standardConfirm") || "Die aktuelle Desktop-Arbeitskonfiguration aller Monitore wird durch das Standard-Layout ersetzt und vorher gesichert.",
        { title: window.edexI18n?.t?.("firstRun.updateStandard") || "BOCKIS Standard laden", confirmLabel: window.edexI18n?.t?.("settings.presets.load") || "Preset laden" }
      );
      if (!confirmed) continue;
    }
    try {
      const result = await window.edex.applyReleaseChoice(choice);
      if (result?.presetApplied) { location.reload(); return true; }
      if (result?.settings) state.settings = result.settings;
    } catch (error) {
      toast(error.message || String(error));
    }
    return false;
  }
}

const updateText = (key, fallback, values = {}) => window.edexI18n?.t?.(`update.${key}`, values) || fallback;
let updateInstalling = false;
const updatePromptedVersions = new Set();

function updateResultText(result) {
  if (!result?.ok) return `Prüfung fehlgeschlagen: ${result?.error || ""}`;
  if (!result.updateAvailable) return "Keine neue Version verfügbar";
  const version = result.latestVersion;
  if (result.manualReason === "unsigned") {
    return updateText("unsignedAvailable", `Neue Version ${version} verfügbar – unsignierter Installer`, { version });
  }
  if (result.manualReason === "signature") {
    return updateText("manualSignature", `Version ${version} über GitHub Releases laden. Die Automatik erfordert passende Codesignaturen.`, { version });
  }
  return result.installable
    ? updateText("available", `Neue Version ${version} verfügbar`, { version })
    : updateText("manual", `Neue Version ${version} verfügbar – Installer bitte über GitHub Releases laden`, { version });
}

function syncUpdateControls() {
  const button = document.querySelector("#set-install-update");
  if (!button) return;
  button.hidden = !state.updateResult?.installable;
  button.disabled = updateInstalling;
}

function showUpdateProgress(progress) {
  let el = document.getElementById("update-progress");
  if (progress?.phase === "error" || !state.primary) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "update-progress";
    el.className = "toast update-progress";
    el.setAttribute("role", "status");
    Object.assign(el.style, { left: "50%", top: "auto", bottom: "15vh", transform: "translateX(-50%)" });
    document.body.appendChild(el);
  }
  el.textContent = progress?.phase === "download"
    ? updateText("downloading", `Update wird heruntergeladen … ${progress.percent} %`, { percent: progress.percent })
    : updateText("installing", "Installer wird gestartet, BOCKIS wird beendet …");
}

async function installAvailableUpdate() {
  if (updateInstalling || !state.updateResult?.installable) return;
  updateInstalling = true;
  syncUpdateControls();
  try {
    await window.edex.installUpdate();
  } catch (error) {
    updateInstalling = false;
    syncUpdateControls();
    const message = String(error?.message || error).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, "");
    toast(updateText("failed", `Update fehlgeschlagen: ${message}`, { error: message }));
  }
}

async function promptUpdateInstall(result) {
  const version = result.latestVersion;
  if (updateInstalling || shutdownInProgress || updatePromptedVersions.has(version)) return;
  updatePromptedVersions.add(version);
  const unsigned = result.manualReason === "unsigned";
  const accepted = await showThemedConfirmDialog({
    title: updateText(unsigned ? "unsignedPromptTitle" : "promptTitle", "Update verfügbar"),
    message: updateText(
      unsigned ? "unsignedPromptMessage" : "promptMessage",
      unsigned
        ? `BOCKIS ${version} ist verfügbar. Der Installer ist nicht digital signiert. Nur fortfahren, wenn du diesem GitHub-Release vertraust. Jetzt herunterladen und installieren? BOCKIS wird dafür beendet.`
        : `BOCKIS ${version} ist verfügbar (installiert: ${result.currentVersion}). Jetzt herunterladen und installieren? BOCKIS wird dafür beendet und der Installer gestartet.`,
      { version, current: result.currentVersion }
    ),
    confirmLabel: updateText("install", "Jetzt installieren"),
    cancelLabel: updateText("later", "Später"),
    variant: "update"
  });
  if (accepted) await installAvailableUpdate();
}

// The power menu never implicitly modifies a preset. Save failures keep it open.
function openPowerMenu() {
  if (shutdownInProgress || document.getElementById("power-menu")) return;
  window.edexRendererPanels?.closeCardMenus?.();
  const tr = (key, values = {}) => window.edexI18n?.t?.(`powerMenu.${key}`, values) || "";
  const menu = document.createElement("dialog");
  menu.id = "power-menu";
  menu.className = "edex-themed-dialog power-menu-dialog";
  menu.setAttribute("aria-label", tr("title"));
  menu.innerHTML = `
    <div class="edex-dialog-frame power-menu-frame">
      <header class="edex-dialog-header power-menu-header">
        <div>
          <div class="edex-dialog-kicker">BOCKIS // POWER</div>
          <h2>${escapeHtml(tr('title'))}</h2>
          <p class="edex-dialog-message">${escapeHtml(tr('hint'))}</p>
        </div>
        <span class="edex-dialog-badge">PRESET</span>
      </header>
      <div class="edex-dialog-body power-menu-body">
        <section class="power-menu-section">
          <div class="power-menu-section-title">${escapeHtml(tr('preset'))}</div>
          <label class="power-menu-field">
            <span>${escapeHtml(tr('preset'))}</span>
            <select data-power-preset><option value="">${escapeHtml(tr('select'))}</option></select>
          </label>
          <button type="button" class="edex-dialog-primary power-menu-action" data-power-action="update">${escapeHtml(tr('update'))}</button>
        </section>
        <section class="power-menu-section">
          <div class="power-menu-section-title">${escapeHtml(tr('newName'))}</div>
          <label class="power-menu-field">
            <span>${escapeHtml(tr('newName'))}</span>
            <input data-power-name maxlength="80" placeholder="${escapeHtml(tr('placeholder'))}">
          </label>
          <button type="button" class="edex-dialog-primary power-menu-action" data-power-action="create">${escapeHtml(tr('create'))}</button>
        </section>
        <section class="power-menu-section power-menu-exit">
          <button type="button" class="edex-dialog-secondary power-menu-action" data-power-action="quit">${escapeHtml(tr('quit'))}</button>
          <button type="button" class="edex-dialog-secondary power-menu-action" data-power-action="cancel" autofocus>${escapeHtml(tr('cancel'))}</button>
        </section>
        <p role="status" class="edex-dialog-status" data-power-status></p>
      </div>
    </div>`;
  const select = menu.querySelector('[data-power-preset]');
  const nameInput = menu.querySelector('[data-power-name]');
  const status = menu.querySelector('[data-power-status]');
  for (const preset of state.settings.presets || []) select.appendChild(new Option(preset.name, preset.name));
  select.value = state.settings.activePresetName || '';
  const buttons = [...menu.querySelectorAll('button')];
  const update = menu.querySelector('[data-power-action="update"]');
  const create = menu.querySelector('[data-power-action="create"]');
  let busy = false;
  const sync = () => {
    for (const button of buttons) button.disabled = busy;
    select.disabled = nameInput.disabled = busy;
    update.disabled = busy || !select.value;
    create.disabled = busy || !nameInput.value.trim();
    menu.setAttribute("aria-busy", String(busy));
  };
  select.onchange = () => { status.textContent = ""; sync(); };
  nameInput.addEventListener("input", () => { status.textContent = ""; sync(); });
  nameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !create.disabled) {
      event.preventDefault();
      create.click();
    }
  });
  sync();
  menu.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  menu.addEventListener('close', () => {
    menu.remove();
    document.dispatchEvent(new Event("edex:dialog-change"));
  }, {once:true});
  menu.addEventListener('click', async event => {
    const type = event.target.closest('[data-power-action]')?.dataset.powerAction;
    if (!type || busy) return;
    if (type === 'cancel') { menu.close(); return; }
    const name = type === 'create' ? nameInput.value.trim() : select.value;
    if (type !== 'quit' && !name) { status.textContent = tr('missing'); sync(); return; }
    busy = true;
    sync();
    let saved = false;
    try {
      if (type === 'update' && !await showThemedConfirmDialog({
        title: tr('title'), message: tr('confirm', { name }),
        confirmLabel: tr('update'), cancelLabel: tr('cancel'), variant: 'warning'
      })) return;
      status.textContent = tr('saving');
      if (type === 'quit') {
        if (await persistLayout() !== true) throw new Error(tr('saveFailed'));
      } else {
        const result = await window.edex.saveSettings({presetAction:{type,name,layout:currentDisplayLayout()}});
        if (!result?.settings) throw new Error(tr('saveFailed'));
        if (type === 'create' && ![...select.options].some(option => option.value === name)) {
          select.appendChild(new Option(name, name));
        }
        select.value = name;
        nameInput.value = '';
      }
      saved = true;
      status.textContent = tr('closing');
      logUiAction('power.shutdown.request', 'Shutdown requested', {type});
      await shutdown();
      menu.close();
    } catch (error) {
      console.error('[power-menu]', error);
      status.textContent = `${tr(saved ? 'quitFailed' : 'saveFailed')} ${error.message || String(error)}`;
    } finally {
      busy = false;
      sync();
    }
  });
  document.body.appendChild(menu);
  menu.showModal();
  document.dispatchEvent(new Event("edex:dialog-change"));
}

async function shutdown() {
  if (shutdownInProgress) return;
  shutdownInProgress = true;
  document.getElementById("shutdown_screen")?.remove();
  let shutdownScreen;
  let audioTimer;
  try {

  shutdownScreen = document.createElement("section");
  shutdownScreen.id = "shutdown_screen";
  shutdownScreen.innerHTML = `
    <div class="shutdown-shell">
      <div class="shutdown-terminal">
        <div class="shutdown-terminal-head">
          <span>BOCKIS-eDEX / SHUTDOWN CONSOLE</span>
          <strong>POWER MANAGEMENT</strong>
        </div>
        <div class="shutdown-log" data-shutdown-log aria-live="polite"></div>
      </div>
      <aside class="shutdown-brand">
        <img src="../assets/icons/branding/logo.webp" alt="Bockis eDEX">
        <strong>BOCKIS-eDEX</strong>
        <span>SYSTEM POWER DOWN</span>
      </aside>
    </div>
    <div class="crt-beam" aria-hidden="true"></div>
    <div class="crt-dot" aria-hidden="true"></div>
    <div class="shutdown-final" data-shutdown-final>
      <img src="../assets/icons/branding/logo.webp" alt="Bockis eDEX">
      <strong>BOCKIS-eDEX</strong>
      <span>SYSTEM POWER DOWN</span>
    </div>`;
  document.body.appendChild(shutdownScreen);

  const log = shutdownScreen.querySelector("[data-shutdown-log]");
  const line = (label, message, status = "OK") => {
    const row = document.createElement("div");
    row.className = status === "WAIT" ? "shutdown-row wait" : "shutdown-row";
    row.innerHTML = `<span>${new Date().toLocaleTimeString([], { hour12: false })}</span><b>${escapeHtml(label)}</b><span>${escapeHtml(message)}</span><strong>[${escapeHtml(status)}]</strong>`;
    log?.appendChild(row);
  };
  const step = async (label, message, status = "OK") => {
    line(label, message, status);
    await delay(145);
  };

  document.body.classList.add("is-shutting-down");
  await step("STOP", "User interface input locked");
  // Native cleanup belongs to before-quit in the main process. Do not stop
  // renderer services or release embeds before the quit IPC has succeeded.
  await step("LAYOUT", "Workspace saved");
  await step("CLEANUP", "Desktop recovery delegated to main process", "WAIT");
  await step("IPC", "Electron shutdown request queued", "WAIT");
  await delay(180);
  shutdownScreen.classList.add("is-crt-off");
  audioTimer = window.setTimeout(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const audio = new AudioContext();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(1280, audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(420, audio.currentTime + 0.07);
      gain.gain.setValueAtTime(0.035, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.1);
      oscillator.addEventListener("ended", () => audio.close().catch(() => {}), { once: true });
    } catch { /* audio is optional */ }
  }, 2720);
  await delay(3300);
  if (await window.edex.quitApp() !== true) throw new Error("Shutdown request rejected");
  } catch (error) {
    clearTimeout(audioTimer);
    shutdownScreen?.remove();
    document.body.classList.remove("is-shutting-down");
    shutdownInProgress = false;
    document.dispatchEvent(new Event("edex:dialog-change"));
    throw error;
  }
}

function styleFromBox(box) {
  const px = boxToPx(box);
  return `left:${px.x}px;top:${px.y}px;width:${px.w}px;height:${px.h}px;box-sizing:border-box`;
}

function panelHtml(id) {
  if (!state.layout[id] || !PANEL_META[id] || id === "status" || state.layout[id].minimized || !panelEnabled(id)) return "";
  const locked = Boolean(state.layout[id].locked);
  const extra = id === "clock" && state.settings.clockPanelFrame !== true
    ? " clock-bare"
    : id === "dock" ? " dock-bare" : "";
  const forceLocked = locked || id === "dock";
  const layout = extra.includes("bare") ? "standard" : (window.edexFrameLayouts?.resolve?.(window.__edexTheme || state.theme, id) || "standard");
  return `
    <section data-frame-layout="${layout}" class="hud-card${extra}${forceLocked ? " locked" : ""}" id="card_${id}" data-panel-id="${id}" ${id === "globe" ? `data-globe-options="${escapeHtml(JSON.stringify(window.edexGlobeOptions.normalize(state.layout[id].globeOptions)))}"` : ""} style="${styleFromBox(state.layout[id])}">
      <h3 class="card-title">
        <span class="dock-item-icon panel-title-icon dock-item-icon-${dockIcon("panel", id)}" aria-hidden="true"></span>
        <span class="card-title-text">${escapeHtml(panelDisplayTitle(id))}</span>
        ${cardToolsHtml({ allowMinimize: id !== "dock" })}
      </h3>
      <div class="card-body">${panelBody(id)}</div>
      ${cardResizeHandles()}
    </section>`;
}

function dockIcon(kind, id) {
  if (kind === "desktop") return "desktop";
  if (kind === "path") return "folder-clipboard";
  const customIcon = state.layout[id]?.icon;
  return PANEL_ICON_IDS.has(customIcon) ? customIcon : PANEL_META[id]?.icon || "fallback";
}

function renderDockItems() {
  const host = document.querySelector("[data-dock-items]");
  if (!host) {
    renderTaskDockItems();
    loadTaskbarDockItems();
    return;
  }
  const items = [];
  Object.keys(PANEL_META).forEach((id) => {
    if (id !== "dock" && panelEnabled(id) && state.layout[id]?.minimized) {
      items.push({ kind: "panel", id, label: panelDisplayTitle(id) });
    }
  });
  if (state.desktopEnabled !== false && state.desktopStage?.minimized) {
    items.push({ kind: "desktop", id: "desktop", label: "系統桌面" });
  }
  state.pathCards.forEach((card, index) => {
    if (card.minimized) {
      const tabs = Array.isArray(card.tabs) ? card.tabs : [];
      const tabNames = tabs.map((tab) => tab.name || folderTabTitle(tab.path)).filter(Boolean);
      items.push({
        kind: "path",
        id: card.id,
        label: pathTitle(card, index),
        tabs: tabNames
      });
    }
  });
  host.innerHTML = items.map((item) => `
    <button type="button" class="dock-item${item.tabs?.length > 1 ? ` has-tab-group dock-tab-count-${Math.min(9, item.tabs.length)}` : ""}" data-dock-kind="${item.kind}" data-dock-restore="${escapeHtml(item.id)}"${item.path ? ` data-dock-taskbar-path="${escapeHtml(item.path)}"` : ""}${item.tabs?.length > 1 ? ` data-dock-tabs="${escapeHtml(item.tabs.join(" • "))}" aria-label="${escapeHtml(`${item.label}: ${item.tabs.join(", ")}`)}"` : ""} title="${escapeHtml(item.label)}">
      ${item.iconDataUrl ? `<img class="dock-item-icon dock-item-icon-image" src="${escapeHtml(item.iconDataUrl)}" alt="" draggable="false">` : `<span class="dock-item-icon dock-item-icon-${dockIcon(item.kind, item.id)}" aria-hidden="true"></span>`}
      <span class="dock-item-label">${escapeHtml(item.label)}</span>
      ${item.tabs?.length > 1 ? `<span class="dock-tab-count" aria-hidden="true">${item.tabs.length}</span>` : ""}
    </button>`).join("");
  window.edexI18n?.translatePage?.(host);
  window.dockPanel?.refresh?.(state);
  host.querySelectorAll("[data-dock-restore]").forEach((button) => {
      button.addEventListener("click", async () => {
      const kind = button.dataset.dockKind;
      const id = button.dataset.dockRestore;
      if (!id) return;
      if (kind === "panel" && state.layout[id]) {
        state.layout[id] = { ...state.layout[id], minimized: false };
      } else if (kind === "desktop" && state.desktopStage) {
        state.desktopStage = { ...state.desktopStage, minimized: false };
      } else if (kind === "path") {
        const card = state.pathCards.find((item) => item.id === id);
        if (!card) return;
        card.minimized = false;
      } else {
        return;
      }
      state.dockForeground = true;
      await window.edex?.raiseOverlay?.();
      persistLayout();
      rebuildWorkspace();
    });
  });
  renderTaskDockItems();
  loadTaskbarDockItems();
}

function applyTaskDockSizing(host) {
  const card = host.closest("#card_taskdock");
  const savedBox = state.layout.taskdock;
  if (!card || !savedBox || card.hasAttribute("data-settings-live-panel")) return; // Do not measure temporary visual transforms.

  const autoGrow = !state.presetTaskDockFixed && state.settings?.taskDockAutoGrow !== false;
  const tileSize = ["compact", "standard", "large"].includes(state.settings?.taskDockTileSize)
    ? state.settings.taskDockTileSize
    : "standard";
  card.classList.toggle("taskdock-auto-grow", autoGrow);
  card.classList.toggle("taskdock-fixed-size", !autoGrow);
  card.classList.toggle("taskdock-labels-off", state.settings?.taskDockShowLabels === false);
  card.dataset.taskdockTileSize = tileSize;

  const current = boxToPx(savedBox);
  if (!autoGrow) {
    card.style.left = `${current.x}px`;
    card.style.top = `${current.y}px`;
    card.style.width = `${current.w}px`;
    card.style.height = `${current.h}px`;
    return;
  }

  const workspace = workspaceRect();
  const grid = gridSize();
  const defaults = boxToPx(PANEL_META.taskdock.box);
  const collapsed = current.w < defaults.w * 0.35 || current.h < defaults.h * 0.45;
  const anchor = collapsed ? defaults : current;
  const maxWidthPercent = Math.max(50, Math.min(100, Number(state.settings?.taskDockMaxWidth) || 90));
  const maxWidth = Math.max(grid * 4, Math.min(workspace.width, Math.floor(workspace.width * maxWidthPercent / 100)));
  const items = [...host.querySelectorAll(":scope > .dock-item")];
  const hostStyle = getComputedStyle(host);
  const cardStyle = getComputedStyle(card);
  const bodyStyle = getComputedStyle(card.querySelector(".card-body"));
  const gap = parseFloat(hostStyle.columnGap || hostStyle.gap) || 0;
  const horizontalPadding = (style) => (
    (parseFloat(style.paddingLeft) || 0)
    + (parseFloat(style.paddingRight) || 0)
    + (parseFloat(style.borderLeftWidth) || 0)
    + (parseFloat(style.borderRightWidth) || 0)
  );
  const contentWidth = items.reduce((total, item) => total + item.getBoundingClientRect().width, 0)
    + gap * Math.max(0, items.length - 1)
    + horizontalPadding(hostStyle)
    + horizontalPadding(bodyStyle)
    + horizontalPadding(cardStyle);
  const maxWidthGrid = Math.max(4, Math.floor(maxWidth / grid));
  const maxGridWidth = maxWidthGrid * grid;
  const targetWidth = Math.min(
    maxGridWidth,
    Math.ceil(Math.max(anchor.w, defaults.w, contentWidth) / grid) * grid
  );
  card.style.width = `${targetWidth}px`;
  card.style.height = "auto";
  const contentHeight = card.getBoundingClientRect().height;
  const maxGridHeight = Math.max(2, Math.floor(workspace.height / grid)) * grid;
  const targetHeight = Math.min(
    maxGridHeight,
    Math.ceil(Math.max(anchor.h, contentHeight) / grid) * grid
  );
  const centerX = anchor.x + anchor.w / 2;
  const bottom = anchor.y + anchor.h;
  const left = Math.max(0, Math.min(workspace.width - targetWidth, centerX - targetWidth / 2));
  const top = Math.max(0, Math.min(workspace.height - targetHeight, bottom - targetHeight));
  const rawBox = pxToGridFields(left, top, targetWidth, targetHeight);
  const maxGridX = Math.max(0, Math.floor(workspace.width / grid) - rawBox.gw);
  const maxGridY = Math.max(0, Math.floor(workspace.height / grid) - rawBox.gh);
  const next = pxToGridFields(
    Math.max(0, Math.min(maxGridX, rawBox.gx)) * grid,
    Math.max(0, Math.min(maxGridY, rawBox.gy)) * grid,
    targetWidth,
    targetHeight
  );
  const placed = boxToPx(next);
  const changed = next.gx !== savedBox.gx || next.gy !== savedBox.gy
    || next.gw !== savedBox.gw || next.gh !== savedBox.gh;

  card.style.left = `${placed.x}px`;
  card.style.top = `${placed.y}px`;
  card.style.width = `${placed.w}px`;
  card.style.height = `${placed.h}px`;
  if (!changed) return;

  state.layout.taskdock = { ...savedBox, ...next };
  persistLayout().catch((error) => {
    logUiAction("taskdock.layout_save_failed", "Task-Panel-Größe konnte nicht gespeichert werden", {
      message: error?.message || String(error)
    });
    toast("Task-Panel-Größe konnte nicht gespeichert werden");
  });
}

function renderTaskDockItems() {
  const host = document.querySelector("[data-task-dock-items]");
  if (!host) return;
  if (state.settings?.taskbarIntegrationEnabled === true) startTaskbarWindowSync();
  else taskbarWindowItems = [];
  const root = host.closest("#task-dock-panel");
  const card = host.closest(".hud-card");
  if (card) card.hidden = false;
  if (root) root.hidden = false;
  const pinnedHtml = taskbarDockItems.map((item) => `
    <button type="button" class="dock-item taskbar-pinned-item" data-task-dock-path="${escapeHtml(item.path || "")}" title="${escapeHtml(item.name)}">
      ${item.iconDataUrl ? `<img class="dock-item-icon dock-item-icon-image" src="${escapeHtml(item.iconDataUrl)}" alt="" draggable="false">` : `<span class="dock-item-icon dock-item-icon-fallback" aria-hidden="true"></span>`}
      <span class="dock-item-label">${escapeHtml(item.name)}</span>
    </button>`).join("");
  const runningHtml = taskbarWindowItems.map((item) => `
    <button type="button" class="dock-item taskbar-window-item${item.active ? " active" : ""}${item.minimized ? " minimized" : ""}" data-task-window-hwnd="${escapeHtml(item.hwnd)}" title="${escapeHtml(item.title)}">
      ${item.iconDataUrl ? `<img class="dock-item-icon dock-item-icon-image" src="${escapeHtml(item.iconDataUrl)}" alt="" draggable="false">` : '<span class="dock-item-icon dock-item-icon-fallback" aria-hidden="true"></span>'}
      <span class="dock-item-label">${escapeHtml(item.title)}</span>
    </button>`).join("");
  host.innerHTML = `${pinnedHtml}${runningHtml || (!pinnedHtml ? '<span class="task-dock-empty">Keine Windows-Fenster erkannt</span>' : "")}`;
  applyTaskDockSizing(host);
  window.edexI18n?.translatePage?.(host);
  host.querySelectorAll("[data-task-dock-path]").forEach((button) => {
    const item = taskbarDockItems.find((candidate) => candidate.path === button.dataset.taskDockPath);
    button.addEventListener("click", async () => {
      if (item) await openTaskDockItem(item);
    });
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      showTaskDockContextMenu(event, { pinned: true, item });
    });
  });
  host.querySelectorAll("[data-task-window-hwnd]").forEach((button) => {
    button.addEventListener("click", async () => {
      const hwnd = button.dataset.taskWindowHwnd;
      if (!hwnd) return;
      if (button.classList.contains("active")) {
        await window.edex?.minimizeTaskbarWindow?.(hwnd);
      } else {
        await window.edex?.activateTaskbarWindow?.(hwnd);
      }
    });
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      const item = taskbarWindowItems.find((candidate) => String(candidate.hwnd) === button.dataset.taskWindowHwnd);
      if (item) showTaskDockContextMenu(event, { pinned: false, item });
    });
  });
}

function ensureLiveTaskDockVisible() {
  if (!state.primary || !panelEnabled("taskdock")) return false;
  const previous = state.layout.taskdock;
  if (!previous) {
    state.layout.taskdock = { ...PANEL_META.taskdock.box };
    persistLayout().catch((error) => console.warn("Task-Dock-Layout konnte nicht gespeichert werden:", error));
    rebuildWorkspace();
    return true;
  }
  if (!previous.minimized) return false;
  state.layout.taskdock = { ...previous, minimized: false };
  persistLayout().catch((error) => console.warn("Task-Dock-Layout konnte nicht gespeichert werden:", error));
  rebuildWorkspace();
  return true;
}

function showTaskDockContextMenu(event, { pinned, item }) {
  const taskDockText = (key, fallback) => window.edexI18n?.t?.(`taskDock.context.${key}`) || fallback;
  const origin = event.target?.closest?.("[data-task-dock-path], [data-task-window-hwnd]");
  const menu = document.createElement("div");
  menu.className = "task-dock-context-menu";
  const heading = document.createElement("div");
  heading.className = "task-dock-context-heading";
  heading.textContent = pinned ? item.name : item.title;
  heading.setAttribute("aria-hidden", "true");
  menu.appendChild(heading);
  const actions = pinned
    ? [
      ["open", taskDockText("open", "Öffnen")],
      ["reveal", taskDockText("reveal", "Im Explorer anzeigen")]
    ]
    : [
      ["activate", taskDockText("activate", "Aktivieren")],
      [item.minimized ? "restore" : "minimize", item.minimized
        ? taskDockText("restore", "Wiederherstellen")
        : taskDockText("minimize", "Minimieren")],
      ...(!item.minimized && item.pid ? [["live-grid", liveGridText("arrangeWindow", "Im Live Grid anordnen")]] : []),
      ...(nativeGridMovedWindows.get(String(item.hwnd)) === item.pid ? [["undo-grid", liveGridText("undoWindow", "Fensterposition rückgängig")]] : []),
      ["close", taskDockText("close", "Fenster schließen")]
    ];
  actions.forEach(([action, label]) => {
    if (!pinned && action === "close") {
      const separator = document.createElement("div");
      separator.className = "task-dock-context-separator";
      separator.setAttribute("role", "separator");
      menu.appendChild(separator);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    button.setAttribute("role", "menuitem");
    button.tabIndex = -1;
    button.textContent = label;
    button.addEventListener("click", async () => {
      closeMenu({ restoreFocus: true });
      try {
        if (action === "open") await openTaskDockItem(item);
        if (action === "reveal") await window.edex?.revealPath?.(item.path);
        if (action === "activate") await window.edex?.activateTaskbarWindow?.(item.hwnd);
        if (action === "minimize") await window.edex?.minimizeTaskbarWindow?.(item.hwnd);
        if (action === "restore") await window.edex?.activateTaskbarWindow?.(item.hwnd);
        if (action === "close") await window.edex?.closeTaskbarWindow?.(item.hwnd, item.pid);
        if (action === "live-grid") await openNativeWindowGrid(item);
        if (action === "undo-grid") {
          const result = await window.edex.nativeGridMove({ hwnd: String(item.hwnd), pid: item.pid, undo: true });
          if (!result?.ok) throw new Error(liveGridText("undoStale", "Position wurde inzwischen verändert"));
          nativeGridMovedWindows.delete(String(item.hwnd));
        }
        if (action === "close" || action === "minimize" || action === "restore" || action === "activate") {
          window.setTimeout(() => renderTaskDockItems(), 120);
        }
      } catch (error) {
        toast(error.message || "Task-Dock-Aktion fehlgeschlagen");
      }
    });
    menu.appendChild(button);
  });
  const closeMenu = openMenuPopup(menu, origin, {
    point: { x: event.clientX, y: event.clientY },
    label: heading.textContent
  });
}

function taskEmbedNativeBounds(frame) {
  const header = Math.max(34, Math.round(gridSize() * 1.35));
  return {
    x: frame.x,
    y: frame.y + header,
    w: frame.w,
    h: Math.max(80, frame.h - header)
  };
}

function removeTaskEmbedFrame() {
  state.taskEmbedResizeHandler && window.removeEventListener("resize", state.taskEmbedResizeHandler);
  state.taskEmbedResizeHandler = null;
  document.getElementById("task-embed-frame")?.remove();
}

async function closeTaskDockApp() {
  const hwnd = state.taskDockEmbed?.hwnd;
  if (hwnd) await window.edex?.embedRelease?.({ hwnd });
  delete state.taskDockEmbed;
  removeTaskEmbedFrame();
}

async function openTaskDockItem(item) {
  const target = String(item.path || "").trim();
  if (!target) return;
  await closeTaskDockApp();
  const result = await window.edex?.openPath?.(target);
  if (result?.ok === false) toast(result.message || "Programm konnte nicht geöffnet werden");
}

function loadTaskbarDockItems() {
  if (taskbarDockLoaded || taskbarDockLoadPromise || !window.edex?.listTaskbarPinned || !document.querySelector("[data-task-dock-items]")) return;
  taskbarDockLoadPromise = window.edex.listTaskbarPinned()
    .then((result) => {
      if (!panelEnabled("taskdock")) return;
      if (result?.error) throw new Error(result.error);
      taskbarDockItems = Array.isArray(result?.items) ? result.items : [];
      taskbarDockLoaded = true;
      taskbarDockLoadAttempts = 0;
      logUiAction("taskdock.loaded", "Task-Dock geladen", { items: taskbarDockItems.length });
      renderTaskDockItems();
      startTaskbarWindowSync();
    })
    .catch((error) => {
      if (!panelEnabled("taskdock")) return;
      taskbarDockItems = [];
      taskbarDockLoadAttempts += 1;
      logUiAction("taskdock.load_failed", "Task-Dock konnte nicht geladen werden", {
        attempt: taskbarDockLoadAttempts,
        message: error?.message || String(error)
      });
      renderTaskDockItems();
      if (taskbarDockLoadAttempts < 3 && !taskbarDockRetryTimer && document.querySelector("[data-task-dock-items]")) {
        taskbarDockRetryTimer = setTimeout(() => {
          taskbarDockRetryTimer = null;
          loadTaskbarDockItems();
        }, 3000);
      }

    })
    .finally(() => {
      taskbarDockLoadPromise = null;
    });
}

function startTaskbarWindowSync() {
  if (state.settings?.taskbarIntegrationEnabled !== true || taskbarWindowTimer
    || !window.edex?.listTaskbarWindows || !document.querySelector("[data-task-dock-items]")) return;
  const loadWindowIcon = async (item) => {
    const path = String(item.processPath || "").trim();
    if (!path || !window.edex?.getPathIcon) return "";
    const key = path.toLowerCase();
    const cached = taskbarWindowIconCache.get(key);
    if (cached && cached.expires > Date.now()) {
      taskbarWindowIconCache.delete(key);
      taskbarWindowIconCache.set(key, cached);
      return cached.promise;
    }
    taskbarWindowIconCache.delete(key);
    const entry = { expires: Date.now() + 10 * 60 * 1000 };
    entry.promise = window.edex.getPathIcon(path)
      .then(result => result?.dataUrl || "")
      .catch(error => {
        logUiAction("taskbar.icon_failed", "Fenster-Icon konnte nicht geladen werden", {
          process: item.process || "", message: error?.message || String(error)
        });
        return "";
      }).then(value => {
        if (!value) entry.expires = Date.now() + 30 * 1000;
        // Large individual icons should not be retained indefinitely.
        if (value.length > 65536 && taskbarWindowIconCache.get(key) === entry) taskbarWindowIconCache.delete(key);
        return value;
      });
    taskbarWindowIconCache.set(key, entry);
    while (taskbarWindowIconCache.size > 128) taskbarWindowIconCache.delete(taskbarWindowIconCache.keys().next().value);
    return entry.promise;
  };
  const refresh = async () => {
    if (taskbarWindowRefreshBusy || !taskbarWindowTimer) return;
    if (document.visibilityState === "hidden" || state.settings?.taskbarIntegrationEnabled !== true) return;
    const owner = taskbarWindowTimer;
    taskbarWindowRefreshBusy = true;
    try {
      const result = await window.edex.listTaskbarWindows();
      if (owner !== taskbarWindowTimer) return;
      const foreground = String(result?.foreground || "");
      const next = await Promise.all((Array.isArray(result?.items) ? result.items : []).map(async (item) => ({
        ...item,
        active: String(item.hwnd) === foreground,
        iconDataUrl: await loadWindowIcon(item)
      })));
      if (owner !== taskbarWindowTimer) return;
      const changed = JSON.stringify(next) !== JSON.stringify(taskbarWindowItems);
      taskbarWindowItems = next;
      if (changed) renderTaskDockItems();
    } catch (error) {
      logUiAction("taskbar.windows_failed", "Windows-Taskbar konnte nicht synchronisiert werden", {
        message: error?.message || String(error)
      });
    } finally { taskbarWindowRefreshBusy = false; }
  };
  taskbarWindowTimer = setInterval(refresh, 2000);
  refresh();
}

function setCardLocked(el, locked) {
  el.classList.toggle("locked", locked);
  toast(locked ? "已鎖定容器" : "已解鎖容器");
}

async function setClockScale(value) {
  const next = Math.max(0.25, Math.min(2, Math.round(Number(value) * 20) / 20));
  if (!Number.isFinite(next)) {
    toast("請輸入 0.25–2.0 之間的數字");
    return;
  }
  state.settings = { ...state.settings, clockScale: next };
  applyClockMetrics();
  renderClock();
  try {
    const result = await window.edex.saveSettings({ clockScale: next });
    if (result?.settings) state.settings = { ...result.settings, clockScale: next };
  } catch {
    // Keep local value if save fails.
  }
  toast(`Uhr-Raster ${next.toFixed(2)}×`);
}

async function setClockShowDate(show) {
  const next = Boolean(show);
  state.settings = { ...state.settings, clockShowDate: next };
  const host = document.getElementById("mod_clock_led");
  if (host) host.dataset.ledLayout = "";
  renderClock();
  try {
    const result = await window.edex.saveSettings({ clockShowDate: next });
    if (result?.settings) state.settings = { ...result.settings, clockShowDate: next };
  } catch {
    // keep local
  }
  toast(next ? "Datum angezeigt" : "Datum ausgeblendet");
}

async function setClockLedColor(color) {
  const next = toHex6(color);
  state.settings = { ...state.settings, clockLedColor: next };
  applyClockMetrics();
  renderClock();
  try {
    const result = await window.edex.saveSettings({ clockLedColor: next });
    if (result?.settings) state.settings = { ...result.settings, clockLedColor: next };
  } catch {
    // Keep local value if save fails.
  }
  toast(`Uhr-Hervorhebung auf ${next} geändert`);
}

function fabBarHtml() {
  const addBtn = `<button type="button" class="round-fab" id="add-fab" title="Container hinzufügen">+</button>`;
  return `
    ${addBtn}
    <button type="button" class="round-fab" id="settings-fab" title="Einstellungen">⚙</button>
    ${state.primary ? '<button type="button" class="round-fab danger" id="quit-fab" title="Programm beenden">⏻</button>' : ""}
  `;
}

function snapCardToQuarter(kind, ctx, slot) {
  if (kind === "panel" && isEdgeZonePanel(ctx.widgetId)) {
    toast(window.edexI18n?.t?.("edgeFocus.snapDisabled") || "Snap-Grid ist in der Randzone deaktiviert. Nutze die Fokusansicht.");
    return;
  }
  if (ctx.locked) {
    toast("Bitte zuerst entsperren");
    return;
  }
  const box = kind === "panel"
    ? state.layout[ctx.widgetId]
    : kind === "desktop"
      ? state.desktopStage
      : state.pathCards.find((card) => card.id === ctx.id);
  if (!box) return;
  delete box.gx;
  delete box.gy;
  delete box.gw;
  delete box.gh;
  const bounds = panelZoneRect(ctx.el);
  applyBoxPx(
    box,
    bounds.x + bounds.width * (slot.x / 100),
    bounds.y + bounds.height * (slot.y / 100),
    bounds.width * ((slot.w ?? 50) / 100),
    bounds.height * ((slot.h ?? 50) / 100)
  );
  persistLayout();
  rebuildWorkspace();
  toast(`${slot.label} angewendet`);
}

function snapSlotForLayout(layout) {
  if (layout === "half-left") return { x: 0, y: 0, w: 50, h: 100 };
  if (layout === "half-right") return { x: 50, y: 0, w: 50, h: 100 };
  if (layout === "quarter-tl") return { x: 0, y: 0, w: 50, h: 50 };
  if (layout === "quarter-tr") return { x: 50, y: 0, w: 50, h: 50 };
  if (layout === "quarter-bl") return { x: 0, y: 50, w: 50, h: 50 };
  if (layout === "quarter-br") return { x: 50, y: 50, w: 50, h: 50 };
  return null;
}

function resizePanelPreset(kind, ctx, preset) {
  if (kind === "panel" && isEdgeZonePanel(ctx.widgetId)) {
    toast(window.edexI18n?.t?.("edgeFocus.snapDisabled") || "Snap-Grid ist in der Randzone deaktiviert. Nutze die Fokusansicht.");
    return;
  }
  if (ctx.locked) {
    toast("Bitte zuerst entsperren");
    return;
  }
  const box = kind === "panel"
    ? state.layout[ctx.widgetId]
    : kind === "desktop"
      ? state.desktopStage
      : state.pathCards.find((card) => card.id === ctx.id);
  if (!box) return;
  const zone = panelZoneRect(ctx.el);
  const ratio = preset === "compact" ? 0.36 : preset === "large" ? 0.82 : 0.58;
  const g = gridSize();
  const w = Math.max(g * 2, Math.min(zone.width, alignGridSpan(zone.width * ratio, 2)));
  const h = Math.max(g * 2, Math.min(zone.height, alignGridSpan(zone.height * ratio, 2)));
  const current = pxFromBox(box);
  const x = current.x + (current.w - w) / 2;
  const y = current.y + (current.h - h) / 2;
  const position = constrainPanelPosition(ctx.el, x, y, w, h);
  applyBoxPx(box, position.x, position.y, w, h);
  rebuildWorkspace();
  persistLayout();
  toast(`Panelgröße: ${preset === "compact" ? "kompakt" : preset === "large" ? "groß" : "Standard"}`);
}

function snapRectCoverage(target, panel) {
  const overlapWidth = Math.max(0, Math.min(target.right, panel.right) - Math.max(target.left, panel.left));
  const overlapHeight = Math.max(0, Math.min(target.bottom, panel.bottom) - Math.max(target.top, panel.top));
  const overlapArea = overlapWidth * overlapHeight;
  const targetArea = Math.max(1, (target.right - target.left) * (target.bottom - target.top));
  const panelCenterX = panel.left + (panel.right - panel.left) / 2;
  const panelCenterY = panel.top + (panel.bottom - panel.top) / 2;
  const centerInside = panelCenterX >= target.left
    && panelCenterX < target.right
    && panelCenterY >= target.top
    && panelCenterY < target.bottom;
  return centerInside || overlapArea / targetArea >= 0.45;
}

function occupiedSnapLayouts(ctx, items) {
  const zone = panelZoneRect(ctx.el);
  const workspace = document.getElementById("workspace")?.getBoundingClientRect?.() || { left: 0, top: 0 };
  const otherPanels = [...document.querySelectorAll(".hud-card, .path-card, .program-card, .desktop-card")]
    .filter((el) => el !== ctx.el && !el.classList.contains("minimized"));
  return items.map((item) => {
    const slot = snapSlotForLayout(item.layout);
    if (!slot) return item;
    const target = {
      left: workspace.left + zone.x + zone.width * slot.x / 100,
      top: workspace.top + zone.y + zone.height * slot.y / 100,
      right: workspace.left + zone.x + zone.width * (slot.x + slot.w) / 100,
      bottom: workspace.top + zone.y + zone.height * (slot.y + slot.h) / 100
    };
    const occupied = otherPanels.some((panel) => snapRectCoverage(target, panel.getBoundingClientRect()));
    return { ...item, occupied };
  });
}

const liveGridText = (key, fallback) => window.edexI18n?.t?.(`liveGrid.${key}`) || fallback;
let liveGridSession = null;
let liveGridSaving = false;
const liveGridUndo = new Map();
const liveGridUndoKey = id => JSON.stringify([state.displayId,id]);
const liveGridGeometry = box => {const {x,y,w,h}=pxFromBox(box);return JSON.stringify([box?.zone||"workspace",x,y,w,h]);};
function liveGridOccupied(id,workspace,selector = ".hud-card[data-panel-id], .desktop-card, .path-card, .program-card") {
  const bounds=workspace.getBoundingClientRect(), ws=workspaceRect();
  if(!bounds.width||!bounds.height)return [];
  return [...workspace.querySelectorAll(selector)]
    .filter(node=>node.dataset.panelId!==id && !node.classList.contains("minimized") && !node.hidden)
    .map(node=>{
      const style=getComputedStyle(node), rect=node.getBoundingClientRect();
      const visible=node.getClientRects().length>0 && style.visibility==="visible" && style.display!=="none" && Number(style.opacity)>0 && (typeof node.checkVisibility!=="function"||node.checkVisibility({opacityProperty:true,visibilityProperty:true}));
      return {visible,x:(rect.left-bounds.left)*ws.width/bounds.width,y:(rect.top-bounds.top)*ws.height/bounds.height,w:rect.width*ws.width/bounds.width,h:rect.height*ws.height/bounds.height,label:node.dataset.panelId?panelDisplayTitle(node.dataset.panelId):node.querySelector(".card-title-text")?.textContent?.trim()||node.id||"Window"};
    }).filter(a=>a.visible&&a.w>0&&a.h>0).map(({visible,...a})=>a);
}
function liveGridMin(id,g) {
  return id === "clock" && clockDisplayMode() === "analog" ? {w:analogClockMinimum().px,h:analogClockMinimum().px} : {w:2*g,h:2*g};
}
async function undoLiveGrid(el) {
  const id=el?.dataset?.panelId, key=liveGridUndoKey(id), record=liveGridUndo.get(key), current=state.layout[id];
  if(liveGridSaving||liveGridSession||!record||!current||isCardLocked(el))return;
  if(liveGridGeometry(current)!==record.after){toast(liveGridText("undoStale","Position wurde inzwischen verändert"));return;}
  const g=gridSize(), ws=workspaceRect(), areas=window.edexLiveGrid.regions(ws,centralZoneRect(),g,window.edexMonitorLayout.edgeAvailable(state.settings),state.settings.windowZoneEnabled!==false);
  const rect=pxFromBox(record.before), workspace=document.getElementById("workspace");
  if(!workspace||!window.edexLiveGrid.canPlace(rect,record.before.zone||"workspace",areas,liveGridOccupied(id,workspace),liveGridMin(id,g))){toast(liveGridText("unavailable","Ziel nicht mehr verfügbar"));return;}
  const next={...current,zone:record.before.zone||"workspace"};
  for(const name of ["liveGridSizes","liveGridSide","previousEdgePosition"]) {
    if(record.before[name]===undefined)delete next[name];else next[name]=record.before[name];
  }
  applyBoxPx(next,rect.x,rect.y,rect.w,rect.h);
  liveGridSaving=true;state.layout[id]=next;
  try {if(await persistLayout()!==true)throw new Error("save failed");}
  catch(error){if(state.layout[id]===next)state.layout[id]=current;toast(liveGridText("saveError","Grid konnte nicht gespeichert werden"));return;}
  finally{liveGridSaving=false;}
  liveGridUndo.delete(key);rebuildWorkspace();
}
function closeLiveGrid() {
  if (!liveGridSession) return;
  const session = liveGridSession;
  liveGridSession = null;
  session.root.remove();
  window.removeEventListener("resize", session.cancel);
  document.removeEventListener("keydown", session.key, true);
  clearInterval(session.timer);
  session.cleanupDrag?.();
  session.workspace.inert = session.wasInert;
  if (!session.wasHeld) document.body.classList.remove("is-ui-hold");
  session.placement?.finish(null);
}

// New panels are placed through the Live Grid so that the user picks a spot
// that is free in the rendered layout. Without a usable grid, auto placement applies.
function choosePanelPlacement(id, preferredBox) {
  const autoBox = () => findEmptyBox(preferredBox, { panelId: id }, { strict: true });
  if (!window.edexLiveGrid || !document.getElementById("workspace")) return Promise.resolve(autoBox());
  return new Promise((resolve) => {
    const placement = {
      id,
      box: snapBoxVwVh({ ...preferredBox }),
      autoBox,
      done: false,
      finish(box) {
        if (placement.done) return;
        placement.done = true;
        resolve(box);
      }
    };
    openLiveGrid(null, null, placement);
    if (liveGridSession?.placement !== placement) placement.finish(autoBox());
  });
}

const liveGridMonitorUndo = new Map();

function canMoveLiveGridPanel(id, box) {
  return Boolean(box && !box.locked && box.fixedDisplayId == null && !["dock", "taskdock", "status"].includes(id));
}

async function moveLiveGridPanel(id, targetId, point, remember = true) {
  const original = state.layout[id];
  const sourceId = state.displayId;
  if (liveGridSaving || !canMoveLiveGridPanel(id, original) || sourceId === targetId ||
      !state.displays.some(display => display.id === targetId)) return false;
  const work = workspaceRect();
  const rect = pxFromBox(original);
  let transferId = "";
  let committed = false;
  liveGridSaving = true;
  try {
    const transfer = await window.edex.transferWidget(targetId, {
      type: "panel", id,
      data: { panelId: id, box: { ...original }, liveGridPoint: point, liveGridSize: { w: rect.w, h: rect.h },
        ...(remember ? { liveGridUndo: { displayId: sourceId, point: { x: rect.x / work.width, y: rect.y / work.height } } } : {}) }
    }, { confirmReceipt: true });
    if (!transfer?.ok) throw new Error(transfer?.message || liveGridText("unavailable", "Ziel nicht mehr verfügbar"));
    transferId = transfer.transferId;
    if (state.displayId !== sourceId || state.layout[id] !== original) throw new Error(liveGridText("undoStale", "Position wurde inzwischen verändert"));
    delete state.layout[id];
    try {
      if (await persistLayout() !== true) throw new Error(liveGridText("saveError", "Grid konnte nicht gespeichert werden"));
    } catch (error) {
      state.layout[id] = original;
      throw error;
    }
    committed = true;
    liveGridMonitorUndo.delete(id);
    await window.edex.markWidgetTransferSourceCommitted(transferId);
    await window.edex.completeWidgetTransfer(transferId);
  } catch (error) {
    if (!committed && transferId) {
      try { await window.edex.cancelWidgetTransfer(transferId); }
      catch (cancelError) { console.error("Live Grid transfer rollback failed", cancelError); }
    }
    toast(error.message || String(error));
  } finally {
    liveGridSaving = false;
  }
  if (committed) {
    closeLiveGrid();
    rebuildWorkspace();
  }
  return committed;
}

function openLiveGridMonitors(root, id, back, nativeWindow = null) {
  const overview = document.createElement("section");
  overview.className = "live-grid-monitors";
  const map = document.createElement("div");
  map.className = "live-grid-monitor-map";
  const controls = document.createElement("div");
  controls.className = "live-grid-monitor-controls";
  const button = (label) => {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    return element;
  };
  const local = nativeWindow ? button(liveGridText("cancel", "Abbrechen (Esc)")) : button(liveGridText("thisMonitor", "Dieser Monitor"));
  const apply = button(liveGridText("apply", "Übernehmen"));
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const displays = state.displays.filter(display => display.bounds?.width > 0 && display.bounds?.height > 0);
  const own = displays.find(display => display.id === state.displayId);
  if (!own || (!nativeWindow && displays.length < 2)) { back(); return; }
  const left = Math.min(...displays.map(({ bounds }) => bounds.x));
  const top = Math.min(...displays.map(({ bounds }) => bounds.y));
  const width = Math.max(...displays.map(({ bounds }) => bounds.x + bounds.width)) - left;
  const height = Math.max(...displays.map(({ bounds }) => bounds.y + bounds.height)) - top;
  map.style.aspectRatio = `${width} / ${height}`;
  map.style.width = `min(100%, ${45 * width / height}vh)`;
  const allowed = Boolean(nativeWindow) || canMoveLiveGridPanel(id, state.layout[id]);
  let target = null;
  let point = null;
  let busy = false;
  apply.disabled = true;
  status.textContent = allowed ? liveGridText("chooseMonitor", "Zielmonitor wählen oder das Panel auf ihn ziehen.")
    : liveGridText("monitorUnavailable", "Dieses Panel ist gesperrt oder an einen Monitor gebunden.");
  const marker = document.createElement("span");
  marker.className = "live-grid-monitor-marker";
  marker.hidden = true;
  marker.setAttribute("aria-hidden", "true");
  map.append(marker);
  const fraction = value => Math.max(0, Math.min(1, value));
  const tiles = [];
  for (const display of displays) {
    const { bounds } = display;
    const tile = button(display.label);
    tile.className = "live-grid-monitor-tile";
    Object.assign(tile.style, {
      left: `${100 * (bounds.x - left) / width}%`, top: `${100 * (bounds.y - top) / height}%`,
      width: `${100 * bounds.width / width}%`, height: `${100 * bounds.height / height}%`
    });
    const isSource = display === own;
    tile.disabled = (isSource && !nativeWindow) || !allowed;
    tile.setAttribute("aria-pressed", "false");
    const choose = nextPoint => {
      if (busy || tile.disabled) return;
      target = display;
      point = { x: fraction(nextPoint.x), y: fraction(nextPoint.y) };
      marker.style.left = `${100 * (bounds.x - left + bounds.width * point.x) / width}%`;
      marker.style.top = `${100 * (bounds.y - top + bounds.height * point.y) / height}%`;
      marker.hidden = false;
      for (const item of tiles) item.setAttribute("aria-pressed", String(item === tile));
      status.textContent = `${display.label} · ${liveGridText("monitorSnap", "Position wird am Zielraster geprüft und eingerastet.")}`;
      apply.disabled = false;
    };
    tile.addEventListener("click", () => choose({ x: .5, y: .5 }));
    tile.addEventListener("dragover", event => { if (!tile.disabled && !busy) event.preventDefault(); });
    tile.addEventListener("drop", event => {
      event.preventDefault();
      if (event.dataTransfer.getData("application/x-bockis-live-grid") !== id) return;
      const rect = tile.getBoundingClientRect();
      if (rect.width && rect.height) choose({ x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height });
    });
    tiles.push(tile);
    map.append(tile);
    if (isSource) {
      const panel = document.createElement("span");
      panel.className = "live-grid-monitor-panel";
      panel.textContent = nativeWindow ? nativeWindow.title : panelDisplayTitle(id);
      panel.draggable = allowed;
      panel.addEventListener("dragstart", event => event.dataTransfer.setData("application/x-bockis-live-grid", id));
      map.append(panel);
      const work = workspaceRect();
      const rect = nativeWindow ? {
        x: Math.max(0, Math.min(work.width, nativeWindow.rect.x + nativeWindow.rect.w / 2)), 
        y: Math.max(0, Math.min(work.height, nativeWindow.rect.y + nativeWindow.rect.h / 2)), w: 0, h: 0
      } : pxFromBox(state.layout[id]);
      panel.style.left = `${100 * (bounds.x - left + bounds.width * (rect.x + rect.w / 2) / work.width) / width}%`;
      panel.style.top = `${100 * (bounds.y - top + bounds.height * (rect.y + rect.h / 2) / work.height) / height}%`;
    }
  }
  local.addEventListener("click", () => { if (!busy) { overview.remove(); back(); } });
  apply.addEventListener("click", async () => {
    if (busy || !target) return;
    apply.disabled = local.disabled = busy = true;
    try {
      if (nativeWindow) {
        liveGridSaving = true;
        const widget = { type: "native-grid-window", data: { hwnd: id, pid: nativeWindow.pid, point } };
        const result = target.id === state.displayId ? await receiveNativeGridWindow(widget)
          : await window.edex.transferWidget(target.id, widget, { confirmReceipt: true });
        if (!result?.ok) throw new Error(result?.message || liveGridText("unavailable", "Ziel nicht mehr verfügbar"));
        nativeGridMovedWindows.delete(id);
        nativeGridMovedWindows.set(id, nativeWindow.pid);
        if (nativeGridMovedWindows.size > 100) nativeGridMovedWindows.delete(nativeGridMovedWindows.keys().next().value);
        if (result.warning) toast(result.warning);
        closeLiveGrid();
      } else {
        await moveLiveGridPanel(id, target.id, point);
      }
    } catch (error) {
      status.textContent = error.message || String(error);
    } finally {
      if (nativeWindow) liveGridSaving = false;
      apply.disabled = local.disabled = busy = false;
    }
  });
  controls.append(local, apply);
  overview.append(controls, map, status);
  root.append(overview);
  local.focus();
}

const nativeGridMovedWindows = new Map();

async function openNativeWindowGrid(item) {
  if (liveGridSaving) return;
  const workspace = document.getElementById("workspace");
  if (!workspace) return;
  const windows = await window.edex.nativeGridWindows();
  const current = windows.find(window => window.hwnd === String(item.hwnd) && window.pid === item.pid && window.normal);
  if (!current) throw new Error(liveGridText("windowUnavailable", "Fenster nicht verfügbar. Öffne es in normaler Größe."));
  await window.edex.raiseOverlay?.();
  if (liveGridSaving || !workspace.isConnected) return;
  closeLiveGrid();
  exitEdgePanelFocus();
  const root = document.createElement("div");
  root.className = "live-grid-overlay";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", liveGridText("arrangeWindow", "Im Live Grid anordnen"));
  const cancel = () => { if (!liveGridSaving) closeLiveGrid(); };
  const key = event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    cancel();
  };
  liveGridSession = { root, workspace, cancel, key, wasInert: workspace.inert, wasHeld: document.body.classList.contains("is-ui-hold") };
  workspace.inert = true;
  document.body.classList.add("is-ui-hold");
  window.edex.setMouseIgnore(false);
  document.body.append(root);
  document.addEventListener("keydown", key, true);
  window.addEventListener("resize", cancel);
  openLiveGridMonitors(root, String(item.hwnd), cancel, { ...item, rect: current });
}

async function receiveNativeGridWindow(widget) {
  const { hwnd, pid, point } = widget.data || {};
  const workspace = document.getElementById("workspace");
  if (!workspace || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return { ok: false };
  const windows = await window.edex.nativeGridWindows();
  const current = windows.find(item => item.hwnd === hwnd && item.pid === pid);
  if (!current?.normal) return { ok: false, message: liveGridText("windowUnavailable", "Fenster nicht verfügbar. Öffne es in normaler Größe.") };
  const ws = workspaceRect();
  const g = gridSize();
  const occupied = liveGridOccupied(null, workspace).concat(windows.filter(item => item.hwnd !== hwnd));
  const min = Math.max(2 * g, 40);
  const candidates = window.edexLiveGrid.plan({
    ws, central: centralZoneRect(), g, edge: window.edexMonitorLayout.edgeAvailable(state.settings),
    protectedZone: state.settings.windowZoneEnabled !== false, size: current, min: { w: min, h: min },
    fit: true, occupied
  });
  const position = window.edexLiveGrid.nearestMonitorTarget(candidates, ws, point);
  if (!position) return { ok: false, message: liveGridText("unavailable", "Ziel nicht mehr verfügbar") };
  const result = await window.edex.nativeGridMove({ hwnd, pid, bounds: position, expected: current.physical });
  if (!result?.ok) return { ok: false, message: liveGridText("windowUnavailable", "Fenster nicht verfügbar. Öffne es in normaler Größe.") };
  return { ok: true, warning: result.adjusted ? liveGridText("windowAdjusted", "Windows oder das Programm hat die Fenstergröße angepasst.") : "" };
}

function openLiveGrid(el, dragEvent = null, placement = null) {
  if(liveGridSaving)return;
  const id = placement ? placement.id : el?.dataset?.panelId;
  if (placement ? (!id || state.layout[id]) : (!id || !state.layout[id] || isCardLocked(el))) {
    if (!placement) toast("Bitte zuerst entsperren");
    return;
  }
  closeLiveGrid();
  closeCardMenus();
  exitEdgePanelFocus();
  const workspace = document.getElementById("workspace");
  if (!workspace) return;
  const root = document.createElement("div");
  root.className = "live-grid-overlay";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Live Grid");
  const t = (key, fallback) => escapeHtml(liveGridText(key, fallback));
  root.innerHTML = `<canvas class="live-grid-canvas"></canvas><div class="live-grid-toolbar">
    <strong>${placement ? t("placeTitle", "PANEL PLATZIEREN") : "LIVE GRID"} · ${escapeHtml(panelDisplayTitle(id))}</strong>
    <span data-live-status aria-live="polite"></span>
    <small class="live-grid-legend">${placement ? t("placeLegend", "Freie Fläche anklicken, um das Panel dort zu platzieren · Grau: belegt") : t("legend", "Fläche: frei · Punkt: Start · Grau: belegt · Blau: Ursprung")}</small>
    <label><input type="checkbox" data-live-fit> ${t("fit", "Automatisch einpassen")}</label>
    <label><input type="checkbox" data-live-compact> ${t("compact", "Kleinere Freiflächen nutzen")}</label>
    <label><input type="checkbox" data-live-points> ${t("points", "Startpunkte")}</label>
    <label>${t("size", "Panelgröße")} <input type="number" data-live-width min="2" step="1" aria-label="${t("width", "Breite in Grid-Zellen")}"> × <input type="number" data-live-height min="2" step="1" aria-label="${t("height", "Höhe in Grid-Zellen")}"> ${t("cells", "Zellen")}</label>
    <label><input type="checkbox" data-live-remember checked> ${t("remember", "Letzte Zonengröße")}</label>
    <select data-live-side aria-label="${t("zone", "Zone")}"><option value="">${t("all", "Alle Zonen")}</option><option value="workspace">${t("workspace", "Skalierzone")}</option><option value="left">${t("left", "Rand links")}</option><option value="right">${t("right", "Rand rechts")}</option><option value="top">${t("top", "Rand oben")}</option><option value="bottom">${t("bottom", "Rand unten")}</option></select>
    <label>${t("opacity", "Deckkraft")} <input type="range" data-live-opacity min="15" max="80" value="${Math.max(15,Math.min(80,Number(state.settings.liveGridOpacity)||35))}" aria-label="${t("opacity", "Deckkraft")}"></label>
    ${!placement && !dragEvent && state.displays.length > 1 ? `<button type="button" data-live-monitors>${t("allMonitors", "Alle Monitore")}</button>` : ""}
    <button type="button" data-live-toolbar-position>${t("toolbarPosition", "Leiste oben/unten")}</button>
    ${placement ? `<button type="button" data-live-auto>${t("autoPlace", "Automatisch platzieren")}</button>` : ""}
    <button type="button" data-live-apply disabled>${t("apply", "Übernehmen")}</button><button type="button" data-live-cancel>${t("cancel", "Abbrechen (Esc)")}</button>
    </div>`;
  const canvas = root.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) { toast(liveGridText("noCanvas", "Live Grid nicht verfügbar")); return; }
  const fit = root.querySelector("[data-live-fit]");
  const side = root.querySelector("[data-live-side]");
  const remember = root.querySelector("[data-live-remember]");
  const compact = root.querySelector("[data-live-compact]");
  const opacity = root.querySelector("[data-live-opacity]");
  const points = root.querySelector("[data-live-points]");
  const widthInput = root.querySelector("[data-live-width]"), heightInput = root.querySelector("[data-live-height]");
  const apply = root.querySelector("[data-live-apply]");
  const status = root.querySelector("[data-live-status]");
  const original = placement ? placement.box : state.layout[id];
  const g = gridSize();
  const ws = workspaceRect();
  const central = centralZoneRect();
  const edge = window.edexMonitorLayout.edgeAvailable(state.settings);
  const size = pxFromBox(original);
  const min = liveGridMin(id,g);
  for(const [input,axis,extent] of [[widthInput,"w",ws.width],[heightInput,"h",ws.height]]) {
    input.min=String(Math.ceil(min[axis]/g));input.max=String(Math.max(Number(input.min),Math.floor(extent/g)));
    input.value=String(Math.round(size[axis]/g));input.disabled=id==="taskdock";
  }
  const desiredSize=()=>({w:window.edexLiveGrid.inputSpan(widthInput.value,size.w,g,min.w,ws.width),h:window.edexLiveGrid.inputSpan(heightInput.value,size.h,g,min.h,ws.height)});
  fit.disabled = id === "taskdock";
  if(!fit.disabled)fit.checked=true;
  remember.disabled=id==="taskdock";
  compact.checked=state.settings.liveGridCompact===true;
  compact.disabled=!fit.checked||fit.disabled;
  if(remember.disabled)remember.checked=false;
  for (const option of side.options) if (option.value && option.value !== "workspace") option.disabled = !edge;
  const displayId=state.displayId;
  const areas=window.edexLiveGrid.regions(ws,central,g,edge,state.settings.windowZoneEnabled!==false);
  const oldSide=placement?null:window.edexLiveGrid.sideOf(size,original.zone||"workspace",areas,original.liveGridSide);
  const occupancy = () => liveGridOccupied(id,workspace);
  const preferredSizes=()=>{
    const sizes=remember.checked&&!remember.disabled?window.edexLiveGrid.zoneSizes(original.liveGridSizes,g):{};
    delete sizes[oldSide];
    return sizes;
  };
  const makePlan = () => {
    const sizes=preferredSizes();
    return window.edexLiveGrid.plan({ws,central,g,edge,protectedZone:state.settings.windowZoneEnabled!==false,size:desiredSize(),min,fit:fit.checked&&!fit.disabled,compact:compact.checked&&!compact.disabled,occupied:occupancy(),sizes}).filter(a=>!side.value||a.side===side.value);
  };
  const originalGeometry=liveGridGeometry(original);
  const sessionValid=()=>state.displayId===displayId&&(placement
    ? !state.layout[id]
    : el.isConnected&&state.layout[id]===original&&liveGridGeometry(original)===originalGeometry);
  const nearestCandidate=list=>list.reduce((best,a)=>!best||Math.hypot(a.x-size.x,a.y-size.y)<Math.hypot(best.x-size.x,best.y-size.y)?a:best,null);
  let candidates=[], selected=null, hover=null, invalid=null, saving=false, dragActive=Boolean(dragEvent);
  let occupied = occupancy(), free = [];
  const sameTarget = (a,b) => a && b && ["x","y","w","h","zone","side"].every(k=>a[k]===b[k]);
  function paint() {
    ctx.clearRect(0,0,ws.width,ws.height);
    ctx.fillStyle=`rgba(0,0,0,${Number(opacity.value)/100})`; ctx.fillRect(0,0,ws.width,ws.height);
    for(const r of window.edexLiveGrid.regions(ws,central,g,edge,state.settings.windowZoneEnabled!==false)) {
      ctx.strokeStyle=r.zone==="edge"?"#d7ad58":"#65cb92"; ctx.lineWidth=1; ctx.strokeRect(r.x+.5,r.y+.5,r.w-1,r.h-1);
    }
    ctx.strokeStyle="rgba(180,205,210,.17)"; ctx.lineWidth=1; ctx.beginPath();
    for(let x=0;x<=ws.width;x+=g){ctx.moveTo(x+.5,0);ctx.lineTo(x+.5,ws.height);}
    for(let y=0;y<=ws.height;y+=g){ctx.moveTo(0,y+.5);ctx.lineTo(ws.width,y+.5);}ctx.stroke();
    for(const a of occupied) {ctx.fillStyle="rgba(120,130,140,.35)";ctx.fillRect(a.x,a.y,a.w,a.h);if(a.w>45&&a.h>18){ctx.fillStyle="#d5edf0";ctx.font="12px sans-serif";ctx.fillText(a.label||"",a.x+5,a.y+14,Math.max(1,a.w-10));}}
    for(const a of free) {ctx.fillStyle=a.zone==="edge"?"rgba(229,183,76,.18)":"rgba(57,211,125,.18)";ctx.fillRect(a.x+1,a.y+1,g-2,g-2);}
    // Small bright anchor marks are distinct from the full free-cell shading.
    const dot=Math.max(2,Math.min(5,g*.3));
    if(points.checked)for(const a of candidates) {ctx.fillStyle=a.zone==="edge"?"#e5b74c":"#67e5a0";ctx.fillRect(a.x+(g-dot)/2,a.y+(g-dot)/2,dot,dot);}
    ctx.lineWidth=2;
    if(!placement){ctx.strokeStyle="#65caff";ctx.setLineDash([6,4]);ctx.strokeRect(size.x,size.y,size.w,size.h);ctx.setLineDash([]);}
    if(selected && (invalid || (hover && !sameTarget(selected,hover)))){ctx.strokeStyle="#65caff";ctx.strokeRect(selected.x,selected.y,selected.w,selected.h);}
    const target=hover||(!invalid?selected:null);
    if(target){ctx.fillStyle="rgba(57,211,125,.23)";ctx.fillRect(target.x,target.y,target.w,target.h);ctx.strokeStyle="#76ffac";ctx.strokeRect(target.x,target.y,target.w,target.h);}
    if(invalid){ctx.fillStyle="rgba(220,65,65,.2)";ctx.fillRect(invalid.x,invalid.y,invalid.w,invalid.h);ctx.strokeStyle="#ff6969";ctx.strokeRect(invalid.x,invalid.y,invalid.w,invalid.h);}
    apply.disabled=!selected||saving;
    status.textContent=invalid?`${t("invalid", "Kein gültiges Ziel")} · ${invalid.label||t("sizeBlocked", "Größe oder Zonengrenze")}`:target?`${liveGridText(target.side,target.side)} · ${target.w/g} × ${target.h/g} · ${candidates.length} ${liveGridText("free","frei")}`: `${candidates.length} ${liveGridText("freeLegend","Startpunkte · Fläche: frei / Punkt: gültiger Start")}`;
  }
  function refresh(){compact.disabled=!fit.checked||fit.disabled;occupied=occupancy();free=window.edexLiveGrid.freeCells(areas,occupied,g,side.value);candidates=makePlan();selected=null;hover=null;invalid=null;paint();}
  function updateOccupancy(){
    if(saving)return;
    if(!sessionValid()){closeLiveGrid();return;}
    const next=occupancy();if(JSON.stringify(next)===JSON.stringify(occupied))return;
    occupied=next;free=window.edexLiveGrid.freeCells(areas,occupied,g,side.value);candidates=makePlan();selected=candidates.find(a=>sameTarget(a,selected))||null;hover=null;invalid=null;paint();
  }
  function invalidAt(p,grip={x:0,y:0}){
    const rect=window.edexLiveGrid.previewAt(areas,p.x,p.y,g,desiredSize(),min,fit.checked&&!fit.disabled,grip,side.value,preferredSizes());
    if(!rect)return null;
    const blockers=occupied.filter(a=>window.edexLiveGrid.intersects(a,rect));
    return {...rect,label:blockers.map(a=>a.label).filter(Boolean).join(", ")};
  }
  function point(event){const r=canvas.getBoundingClientRect();return {x:(event.clientX-r.left)*ws.width/r.width,y:(event.clientY-r.top)*ws.height/r.height};}
  canvas.addEventListener("pointermove",event=>{if(dragActive)return;const p=point(event);hover=window.edexLiveGrid.dragTargetAt(candidates,areas,p.x,p.y,g,{x:0,y:0});invalid=hover?null:invalidAt(p);paint();});
  canvas.addEventListener("pointerleave",()=>{if(dragActive)return;hover=null;invalid=null;paint();});
  canvas.addEventListener("click",event=>{
    if(dragActive)return;const p=point(event);selected=window.edexLiveGrid.dragTargetAt(candidates,areas,p.x,p.y,g,{x:0,y:0});paint();
    if(placement&&selected)apply.click();
  });
  fit.addEventListener("change",refresh);side.addEventListener("change",refresh);remember.addEventListener("change",refresh);compact.addEventListener("change",refresh);opacity.addEventListener("input",paint);points.addEventListener("change",paint);
  for(const input of [widthInput,heightInput])input.addEventListener("change",()=>{remember.checked=false;const desired=desiredSize();widthInput.value=String(desired.w/g);heightInput.value=String(desired.h/g);refresh();});
  const monitorsButton = root.querySelector("[data-live-monitors]");
  monitorsButton?.addEventListener("click", () => {
    const toolbar = root.querySelector(".live-grid-toolbar");
    canvas.hidden = toolbar.hidden = true;
    openLiveGridMonitors(root, id, () => {
      canvas.hidden = toolbar.hidden = false;
      monitorsButton.focus();
    });
  });
  root.querySelector("[data-live-toolbar-position]").addEventListener("click",()=>root.classList.toggle("live-grid-toolbar-top"));
  root.querySelector("[data-live-cancel]").addEventListener("click",()=>{if(!saving)closeLiveGrid();});
  const placedBox=target=>{const next={...original,zone:target.zone,liveGridSide:target.side};delete next.previousEdgePosition;applyBoxPx(next,target.x,target.y,target.w,target.h);return next;};
  root.querySelector("[data-live-auto]")?.addEventListener("click",()=>{
    if(!sessionValid()){closeLiveGrid();return;}
    const target=nearestCandidate(makePlan());
    placement.finish(target?placedBox(target):placement.autoBox());closeLiveGrid();
  });
  apply.addEventListener("click",async()=>{
    if(saving||liveGridSaving||!selected||!sessionValid()||(!placement&&isCardLocked(el)))return;
    const target=makePlan().find(a=>["x","y","w","h","zone","side"].every(k=>a[k]===selected[k]));
    if(!target){refresh();toast(liveGridText("unavailable", "Ziel nicht mehr verfügbar"));return;}
    // Placement only chooses the box; addPanel persists it and handles errors.
    if(placement){placement.finish(placedBox(target));closeLiveGrid();return;}
    saving=true;liveGridSaving=true;fit.disabled=true;side.disabled=true;remember.disabled=true;compact.disabled=true;widthInput.disabled=true;heightInput.disabled=true;paint();
    const next={...original,zone:target.zone,liveGridSide:target.side}; delete next.previousEdgePosition;
    if(id!=="taskdock")next.liveGridSizes=window.edexLiveGrid.rememberSizes(original.liveGridSizes,g,oldSide,size,target);
    applyBoxPx(next,target.x,target.y,target.w,target.h);
    state.layout[id]=next;
    try { if(await persistLayout()!==true)throw new Error("save failed"); }
    catch(error){if(state.layout[id]===next)state.layout[id]=original;saving=false;fit.disabled=id === "taskdock";side.disabled=false;remember.disabled=id==="taskdock";widthInput.disabled=id==="taskdock";heightInput.disabled=id==="taskdock";compact.disabled=!fit.checked||fit.disabled;paint();toast(liveGridText("saveError", "Grid konnte nicht gespeichert werden"));return;}
    finally{liveGridSaving=false;}
    if(state.displayId===displayId&&state.layout[id]===next)liveGridUndo.set(liveGridUndoKey(id),{before:{...original},after:liveGridGeometry(next)});
    closeLiveGrid();rebuildWorkspace();
  });
  const cancel=()=>{if(!saving)closeLiveGrid();};
  const key=event=>{
    if(event.key==="Escape"){event.preventDefault();event.stopImmediatePropagation();if(!liveGridSaving)cancel();return;}
    if(root.querySelector(".live-grid-monitors"))return;
    if(event.key==="Enter"){event.stopPropagation();return;}
    if(saving||!event.key.startsWith("Arrow")||event.target.closest("select,input"))return;
    event.preventDefault();event.stopImmediatePropagation();
    const old=selected||hover;
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const d=directions[event.key];if(!d)return;
    if(!old)selected=candidates[0]||null;
    else {const forward=candidates.filter(a=>(a.x-old.x)*d[0]+(a.y-old.y)*d[1]>0);forward.sort((a,b)=>Math.hypot(a.x-old.x,a.y-old.y)-Math.hypot(b.x-old.x,b.y-old.y));selected=forward[0]||old;}
    hover=null;invalid=null;paint();
  };
  liveGridSession={root,cancel,key,workspace,placement,wasInert:workspace.inert,wasHeld:document.body.classList.contains("is-ui-hold"),timer:setInterval(updateOccupancy,500)};
  workspace.inert=true;
  document.body.classList.add("is-ui-hold");window.edex?.setMouseIgnore?.(false);
  document.body.appendChild(root);
  const bounds=workspace.getBoundingClientRect();
  Object.assign(root.style,{inset:"auto",left:`${bounds.left}px`,top:`${bounds.top}px`,width:`${bounds.width}px`,height:`${bounds.height}px`});
  const dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(ws.width*dpr);canvas.height=Math.round(ws.height*dpr);ctx.scale(dpr,dpr);
  window.addEventListener("resize",cancel);document.addEventListener("keydown",key,true);
  refresh();root.querySelector("[data-live-cancel]").focus();
  if(placement){selected=nearestCandidate(candidates);paint();if(selected)apply.focus();}
  if(dragEvent) {
    root.classList.add("live-grid-drag-active");
    const pointerId=dragEvent.pointerId, initial=point(dragEvent);
    const grip={x:Math.max(0,Math.min(1,(initial.x-size.x)/size.w)),y:Math.max(0,Math.min(1,(initial.y-size.y)/size.h))};
    let moved=false;
    const dragMove=event=>{
      if(event.pointerId!==pointerId||saving)return;
      const p=point(event);moved ||= Math.hypot(p.x-initial.x,p.y-initial.y)>=4;
      const now=occupancy();if(JSON.stringify(now)!==JSON.stringify(occupied)){occupied=now;free=window.edexLiveGrid.freeCells(areas,occupied,g,side.value);candidates=makePlan();}
      root.classList.toggle("live-grid-toolbar-top",p.y>ws.height/2);
      hover=window.edexLiveGrid.dragTargetAt(candidates,areas,p.x,p.y,g,grip);
      selected=hover;invalid=hover?null:invalidAt(p,grip);paint();
    };
    const cleanup=()=>{dragActive=false;root.classList.remove("live-grid-drag-active","live-grid-toolbar-top");window.removeEventListener("pointermove",dragMove,true);window.removeEventListener("pointerup",dragEnd,true);window.removeEventListener("pointercancel",dragCancel,true);window.removeEventListener("blur",cancel);canvas.removeEventListener("lostpointercapture",dragCancel);if(canvas.hasPointerCapture?.(pointerId))canvas.releasePointerCapture(pointerId);};
    const dragCancel=event=>{if(event.pointerId===pointerId)cancel();};
    const dragEnd=event=>{if(event.pointerId!==pointerId)return;event.preventDefault();event.stopImmediatePropagation();dragMove(event);cleanup();if(!moved||!selected){cancel();return;}apply.click();};
    liveGridSession.cleanupDrag=cleanup;
    window.addEventListener("pointermove",dragMove,true);window.addEventListener("pointerup",dragEnd,true);window.addEventListener("pointercancel",dragCancel,true);window.addEventListener("blur",cancel);
    canvas.addEventListener("lostpointercapture",dragCancel);
    try{canvas.setPointerCapture(pointerId);}catch{}
  }
}

function openSnapLayoutPicker(anchor, items, ctx) {
  const translate = (key, fallback) => window.edexI18n?.t?.(`menu.${key}`) || fallback;
  const occupiedLabel = translate("occupied", "Belegt");
  const markedItems = occupiedSnapLayouts(ctx, items);
  const picker = document.createElement("div");
  picker.className = "snap-layout-picker";
  picker.innerHTML = markedItems.map((item, index) => {
    const label = window.edexI18n?.translateDynamic?.(item.label) || item.label;
    return `
    <button type="button" class="snap-layout-option${item.occupied ? " occupied" : ""}" data-snap-option="${index}" data-occupied-label="${escapeHtml(occupiedLabel)}" role="menuitem" tabindex="-1" aria-label="${escapeHtml(item.occupied ? `${label} · ${occupiedLabel}` : label)}">
      <span class="snap-layout-preview ${escapeHtml(item.layout || "quarter")}" >
        <i></i><i></i><i></i><i></i>
      </span>
    </button>`;
  }).join("");
  if (ctx.el?.dataset?.panelId) {
    const live = document.createElement("button");
    live.type = "button";
    live.className = "live-grid-launch";
    live.setAttribute("role", "menuitem");
    live.tabIndex = -1;
    live.textContent = liveGridText("launch", "Live Grid · alle Zonen");
    live.addEventListener("click", () => {
      close({ restoreFocus: true });
      openLiveGrid(ctx.el);
    });
    picker.appendChild(live);
  }
  const close = openMenuPopup(picker, anchor, { label: translate("snap", "Fenster anordnen") });
  if (!close) return;
  picker.querySelectorAll("[data-snap-option]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      close({ restoreFocus: true });
      markedItems[Number(button.dataset.snapOption)]?.action?.();
    });
  });
}

function menuItemsForCard(kind, ctx) {
  const locked = Boolean(ctx.locked);
  const fixedDisplayId = Number.isFinite(Number(ctx.fixedDisplayId)) ? Number(ctx.fixedDisplayId) : null;
  const currentDisplay = state.displays.find((display) => display.id === state.displayId);
  const items = [
    {
      label: locked ? "Entsperren" : "Sperren",
      action: () => ctx.onLock?.()
    },
    ...(ctx.setFixedDisplay ? [{
      label: fixedDisplayId === state.displayId
        ? "Monitorbindung lösen"
        : "Auf diesem Monitor fixieren",
      action: () => {
        ctx.setFixedDisplay(fixedDisplayId === state.displayId ? null : state.displayId);
        toast(fixedDisplayId === state.displayId ? "Monitorbindung gelöst" : "Auf diesem Monitor fixiert");
      }
    }] : []),
    {
      label: "Container hinzufügen",
      action: () => openAddPicker()
    }
  ];
  if (kind === "panel") {
    items.push({label:liveGridText("launch", "Live Grid · alle Zonen"),action:()=>openLiveGrid(ctx.el)});
    const monitorUndo = liveGridMonitorUndo.get(ctx.widgetId);
    if (monitorUndo) items.push({ label: liveGridText("undoMonitor", "Monitorwechsel rückgängig"), action: () => {
      if (liveGridGeometry(state.layout[ctx.widgetId]) !== monitorUndo.geometry) {
        toast(liveGridText("undoStale", "Position wurde inzwischen verändert"));
        return;
      }
      return moveLiveGridPanel(ctx.widgetId, monitorUndo.displayId, monitorUndo.point, false);
    } });
    if(liveGridUndo.has(liveGridUndoKey(ctx.widgetId)))items.push({label:liveGridText("undo", "Letzte Grid-Verschiebung rückgängig"),action:()=>undoLiveGrid(ctx.el)});
  }
  if (kind === "panel" && ctx.widgetId === "cpuRail") {
    const effectLabels = {
      flow: "Lichtpunkte / Leiterbahnen",
      cores: "Kernlast-Pulsieren",
      glow: "Chip-Glow",
      waveforms: "Live-Wellenformen",
      scan: "Diagnose-Scanlinie",
      temperature: "Temperaturwarnung",
      hover: "Mouseover-Details",
      railMeter: "CPU-Lastbalken",
      pins: "I/O-Pin-Aktivität"
    };
    items.push({ sep: true });
    Object.entries(effectLabels).forEach(([key, label]) => {
      items.push({
        group: "CPU-Effekte",
        label: `${state.settings?.cpuRailEffects?.[key] === false ? "Aktivieren" : "Deaktivieren"}: ${label}`,
        action: async () => {
          const nextEffects = {
            ...(state.settings?.cpuRailEffects || {}),
            [key]: state.settings?.cpuRailEffects?.[key] === false
          };
          state.settings = { ...state.settings, cpuRailEffects: nextEffects };
          window.cpuRailPanel?.setEffects?.(nextEffects);
          const result = await window.edex?.saveSettings?.({ cpuRailEffects: nextEffects });
          if (result?.settings) state.settings = result.settings;
        }
      });
    });
    items.push({
      group: "CPU-Effekte",
      label: "Panel aktualisieren",
      action: () => window.cpuRailPanel?.refresh?.()
    });
  }
  if (kind === "panel" && isEdgeZonePanel(ctx.widgetId)) {
    items.push({ sep: true }, {
      label: window.edexI18n?.t?.("edgeFocus.enter") || "In Skalierzone fokussieren",
      action: () => enterEdgePanelFocus(ctx.widgetId)
    });
  }
  if ((kind === "panel" && !isEdgeZonePanel(ctx.widgetId)) || kind === "desktop" || kind === "path") {
    items.push(
      { sep: true },
      { group: "Fenster anordnen", label: "1/2 links", layout: "half-left", action: () => snapCardToQuarter(kind, ctx, { x: 0, y: 0, w: 50, h: 100, label: "Halb links" }) },
      { group: "Fenster anordnen", label: "1/2 rechts", layout: "half-right", action: () => snapCardToQuarter(kind, ctx, { x: 50, y: 0, w: 50, h: 100, label: "Halb rechts" }) },
      { group: "Fenster anordnen", label: "1/4 links oben", layout: "quarter-tl", action: () => snapCardToQuarter(kind, ctx, { x: 0, y: 0, label: "Links oben" }) },
      { group: "Fenster anordnen", label: "1/4 rechts oben", layout: "quarter-tr", action: () => snapCardToQuarter(kind, ctx, { x: 50, y: 0, label: "Rechts oben" }) },
      { group: "Fenster anordnen", label: "1/4 links unten", layout: "quarter-bl", action: () => snapCardToQuarter(kind, ctx, { x: 0, y: 50, label: "Links unten" }) },
      { group: "Fenster anordnen", label: "1/4 rechts unten", layout: "quarter-br", action: () => snapCardToQuarter(kind, ctx, { x: 50, y: 50, label: "Rechts unten" }) }
    );
    items.push(
      { sep: true },
      { group: "Größe ändern", label: "Kompakt", action: () => resizePanelPreset(kind, ctx, "compact") },
      { group: "Größe ändern", label: "Standard", action: () => resizePanelPreset(kind, ctx, "standard") },
      { group: "Größe ändern", label: "Groß", action: () => resizePanelPreset(kind, ctx, "large") }
    );
  }
  if ((kind === "panel" && ctx.widgetId !== "dock") || kind === "desktop" || kind === "path") {
    items.splice(2, 0, {
      label: "Ins Dock minimieren",
      action: () => minimizeContainer(kind, ctx.widgetId)
    });
  }
  const others = (state.displays || []).filter((d) => {
    if (d.id === state.displayId) return false;
    // 系統桌面 only on the primary monitor.
    if (ctx.widgetType === "desktop" && !d.primary) return false;
    return true;
  });
  if (others.length && ctx.widgetType) {
    items.push({ sep: true });
    others.forEach((d) => {
      items.push({
        group: "Monitor wechseln",
        label: `Zu ${d.label || `Monitor ${d.id}`}`,
        action: async () => {
          const el = ctx.el;
          if (!el) return;
          if (isCardLocked(el)) {
            toast("Bitte zuerst entsperren");
            return;
          }
          const box = pxToGridFields(el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight);
          const result = await window.edex.transferWidget(d.id, {
            type: ctx.widgetType,
            id: ctx.widgetId,
            data: ctx.widgetData?.(),
            ...box
          });
          if (result?.ok) {
            ctx.onTransferred?.();
            toast(`Zu ${d.label} verschoben`);
          } else {
            toast(result?.message || "Verschieben auf diesen Monitor nicht möglich");
          }
        }
      });
    });
    loadTaskbarDockItems();
  }
  if (kind === "panel" && ctx.widgetId === "clock") {
    const accent = rgbToHex(state.theme?.colors?.r, state.theme?.colors?.g, state.theme?.colors?.b);
    items.push(
      { sep: true },
      {
        group: "Uhr-Einstellungen",
        label: window.edexI18n?.t?.("panel.clock.viewMatrix") || "Ansicht: Punktmatrix",
        action: () => setClockDigitalView("matrix")
      },
      {
        group: "Uhr-Einstellungen",
        label: window.edexI18n?.t?.("panel.clock.viewSegment") || "Ansicht: 7-Segment",
        action: () => setClockDigitalView("segment")
      },
      {
        group: "Uhr-Einstellungen",
        label: window.edexI18n?.t?.("panel.clock.viewText") || "Ansicht: Terminaltext",
        action: () => setClockDigitalView("text")
      },
      {
        group: "Uhr-Einstellungen",
        label: clockShowDate() ? "Datum ausblenden" : "Datum anzeigen",
        action: () => setClockShowDate(!clockShowDate())
      },
      { group: "Uhr-Einstellungen", label: "Hervorhebung: Weiß", action: () => setClockLedColor("#ffffff") },
      { group: "Uhr-Einstellungen", label: "Hervorhebung: Theme-Farbe", action: () => setClockLedColor(accent) },
      { group: "Uhr-Einstellungen", label: "Hervorhebung: Rot", action: () => setClockLedColor("#ff3c3c") },
      { group: "Uhr-Einstellungen", label: "Hervorhebung: Gelb", action: () => setClockLedColor("#ffd23c") },
      { group: "Uhr-Einstellungen", label: "Hervorhebung: Cyan", action: () => setClockLedColor("#2ee6c7") },
      {
        group: "Uhr-Einstellungen",
        label: `Benutzerdefinierte Farbe (${clockLedColor()})`,
        action: () => openInputDialog("Uhr-Hervorhebung", [
          { id: "value", label: "Farbe (#RRGGBB)", value: clockLedColor() }
        ]).then((result) => {
          if (result?.value != null) setClockLedColor(result.value);
        })
      },
      {
        group: "Uhr-Einstellungen",
        label: "Uhr kleiner",
        action: () => setClockScale(clockScale() - 0.05)
      },
      {
        group: "Uhr-Einstellungen",
        label: "Uhr größer",
        action: () => setClockScale(clockScale() + 0.05)
      },
      {
        group: "Uhr-Einstellungen",
        label: `Raster ${clockScale().toFixed(2)}× (verkleinerbar)`,
        action: () => openInputDialog("Uhr-Rasterfaktor", [
          { id: "value", label: "Faktor (0,25–2,0)", value: String(clockScale()) }
        ]).then((result) => {
          if (result?.value != null) setClockScale(Number(result.value));
        })
      }
    );
  }
  if (kind === "panel" && ctx.widgetId === "drives") {
    items.push(
      { sep: true },
      {
        group: "Laufwerke",
        label: "Aktualisieren",
        action: () => fillDrivesStage()
      }
    );
  }
  if (kind === "panel" && ctx.widgetId === "filesearch") {
    items.push(
      { sep: true },
      { group: "Suchpfade", label: "Ordner/Netzlaufwerk hinzufügen", action: () => addSearchFolder() },
      { group: "Suchpfade", label: "LAN-Pfad hinzufügen", action: () => openLanPathPrompt() },
      { group: "Suchpfade", label: "Suchpfade verwalten", action: () => openSearchRootsEditor() },
      { group: "Suchpfade", label: "Index neu erstellen", action: () => rebuildFileSearch() }
    );
  }
  if (kind === "desktop") {
    items.push(
      { sep: true },
      {
        group: "Desktop",
        label: state.iconView === "list" ? "Als Raster anzeigen" : "Als Liste anzeigen",
        action: () => toggleIconView("desktop")
      },
      {
        group: "Desktop",
        label: "Erneut scannen",
        action: () => doScan()
      },
      {
        group: "Desktop",
        label: "Desktop-Ordner in VS Code öffnen",
        action: () => openInVsCode(state.bootstrap?.desktop)
      },
      {
        group: "Desktop",
        label: "Organisation anzeigen",
        action: async () => {
          try {
            const scan = await window.edex.scan(state.bootstrap.desktop);
            state.scan = scan;
            await refreshPlan();
            const migrate = Boolean(state.settings?.migrateFiles);
            toast(migrate
              ? `Vorschau: ${state.plan?.count || 0} Elemente verschieben`
              : `Vorschau: ${desktopItems().length} Elemente filtern (Dateien werden nicht verschoben)`);
          } catch (err) {
            toast(err.message || "Vorschau nicht möglich");
          }
        }
      },
      {
        group: "Desktop",
        label: "Organisation ausführen",
        action: () => runOrganize()
      },
      {
        group: "Desktop",
        label: "Organisation konfigurieren",
        action: () => openOrganizerSettings()
      },
      {
        group: "Desktop",
        label: "Desktop-Layout speichern",
        action: () => saveDesktopLayout()
      },
      {
        group: "Desktop",
        label: "Desktop-Layout zurücksetzen",
        action: () => resetDesktopLayout()
      },
      {
        group: "Desktop",
        label: "Letzte Organisation zurücksetzen",
        action: async () => {
          try {
            const result = await window.edex.undo();
            const detail = Array.isArray(result.errors) && result.errors.length ? ` ${result.errors.join(" ")}` : "";
            toast(`${result.message || ""}${detail}`.trim());
            await doScan();
          } catch (error) { toast(String(error.message || error)); }
        }
      }
    );
  }
  if (kind === "path") {
    const view = ctx.iconView === "list" ? "list" : "grid";
    items.push(
      { sep: true },
      {
        group: "Ordner",
        label: view === "list" ? "Als Raster anzeigen" : "Als Liste anzeigen",
        action: () => toggleIconView("path", ctx.id)
      },
      { group: "Ordner", label: "Diesen Ordner aktivieren", action: () => setActivePath(ctx.id) },
      { group: "Ordner", label: "Als eDEX-Ordnerfenster öffnen", action: () => setActivePath(ctx.id) },
      { group: "Ordner", label: "In VS Code öffnen", action: () => openInVsCode(ctx.path) },
      { group: "Ordner", label: "Pfad ändern", action: () => changePath(ctx.id) },
      { group: "Ordner", label: "Panel-Namen ändern", action: () => renamePathPanel(ctx.id) },
      { group: "Ordner", label: "Erneut scannen", action: () => scanCard(state.pathCards.find((c) => c.id === ctx.id)) }
    );
  }
  items.push(
    { sep: true },
    {
      label: "Container schließen",
      action: () => {
        if (locked) {
          toast("Bitte zuerst entsperren, bevor der Container geschlossen wird");
          return;
        }
        ctx.onClose?.();
      }
    }
  );
  return items;
}

function panelSetupId(el) {
  if (el?.dataset?.panelId) return el.dataset.panelId;
  if (el?.id === "card_desktop") return "desktop";
  if (el?.id?.startsWith("path_")) return "path";
  return "panel";
}

// Ephemeral visual preview used exclusively by the trusted Panel Tour.
// Never edits settings, layout or disk; all effects have a reversible token.
function previewPanelTourControl(target, value) {
  const panel = document.getElementById(`card_${({
    "setup:#panel-clock-mode": "clock", "setup:#panel-ram-mode": "ram",
    "setup:#panel-weather-location": "weather", "setup:#panel-search-font": "filesearch",
    "setup:#panel-taskdock-tile-size": "taskdock",
    "setup:#panel-clock-date": "clock", "setup:#panel-taskdock-show-labels": "taskdock"
  })[target] || ""}`);
  const setupPanelId = target === "setup:#panel-font-scale"
    ? document.querySelector(".panel-setup-modal")?.dataset.panelId
    : null;
  const targetPanel = panel || (setupPanelId ? document.getElementById(`card_${setupPanelId}`) : null);
  if (!targetPanel) return null;
  if (target === "setup:#panel-clock-mode") {
    if (!["digital", "analog"].includes(value)) return null;
    const prior = panelTourClockPreview;
    panelTourClockPreview = value;
    renderClock();
    return () => { panelTourClockPreview = prior; renderClock(); };
  }
  if (target === "setup:#panel-clock-date") {
    if (typeof value !== "boolean") return null;
    const prior = panelTourClockDatePreview;
    panelTourClockDatePreview = value;
    renderClock();
    return () => { panelTourClockDatePreview = prior; renderClock(); };
  }
  if (target === "setup:#panel-ram-mode") {
    if (!["used", "free", "cached", "available", "total"].includes(value)) return null;
    const root = document.documentElement;
    const prior = root.dataset.ramGaugeMode;
    root.dataset.ramGaugeMode = value;
    return () => { if (prior === undefined) delete root.dataset.ramGaugeMode; else root.dataset.ramGaugeMode = prior; };
  }
  if (target === "setup:#panel-search-font") {
    const num = Number(value);
    if (!Number.isInteger(num) || num < 8 || num > 72) return null;
    const root = document.documentElement;
    const prior = root.style.getPropertyValue("--search-font");
    const priority = root.style.getPropertyPriority("--search-font");
    root.style.setProperty("--search-font", `${num}px`);
    return () => { if (prior) root.style.setProperty("--search-font", prior, priority); else root.style.removeProperty("--search-font"); };
  }
  if (target === "setup:#panel-taskdock-tile-size") {
    if (!["compact", "standard", "large"].includes(value)) return null;
    const prior = targetPanel.getAttribute("data-taskdock-tile-size");
    targetPanel.setAttribute("data-taskdock-tile-size", value);
    return () => { if (prior === null) targetPanel.removeAttribute("data-taskdock-tile-size"); else targetPanel.setAttribute("data-taskdock-tile-size", prior); };
  }
  if (target === "setup:#panel-taskdock-show-labels") {
    if (typeof value !== "boolean") return null;
    const prior = targetPanel.classList.contains("taskdock-labels-off");
    targetPanel.classList.toggle("taskdock-labels-off", !value);
    return () => targetPanel.classList.toggle("taskdock-labels-off", prior);
  }
  if (target === "setup:#panel-font-scale") {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0.7 || num > 1.8) return null;
    const prior = targetPanel.style.getPropertyValue("--panel-font-scale");
    const priority = targetPanel.style.getPropertyPriority("--panel-font-scale");
    targetPanel.style.setProperty("--panel-font-scale", String(num));
    return () => { if (prior) targetPanel.style.setProperty("--panel-font-scale", prior, priority); else targetPanel.style.removeProperty("--panel-font-scale"); };
  }
  if (target === "setup:#panel-weather-location") {
    if (!WEATHER_LOCATION_PRESETS.includes(value)) return null;
    // A location badge is honest preview feedback: fetching real weather would be a side effect.
    const badge = document.createElement("div");
    badge.className = "bockis-weather-location-preview";
    badge.textContent = value;
    badge.setAttribute("aria-label", `Preview location: ${value}`);
    targetPanel.append(badge);
    return () => badge.remove();
  }
  return null;
}

// Refresh visuals from persisted settings after a successful guided save.
function syncPanelTourSavedVisual(target) {
  if (target === "setup:#panel-clock-mode") renderClock();
  else if (target === "setup:#panel-clock-date") renderClock();
  else if (target === "setup:#panel-ram-mode") document.documentElement.dataset.ramGaugeMode = ramGaugeMode();
  else if (target === "setup:#panel-search-font") document.documentElement.style.setProperty("--search-font", `${searchFontSize()}px`);
  else if (target === "setup:#panel-taskdock-tile-size") {
    const card = document.getElementById("card_taskdock");
    if (card) card.dataset.taskdockTileSize = state.settings.taskDockTileSize || "standard";
  }
  else if (target === "setup:#panel-taskdock-show-labels") {
    document.getElementById("card_taskdock")?.classList.toggle("taskdock-labels-off", state.settings.taskDockShowLabels === false);
  }
  // Weather location is reloaded by the standard panel save/rebuild flow.
}

// Central scale zone in viewport coordinates; null when zones are disabled.
function panelTourZoneRect() {
  if (state.settings?.windowZoneEnabled === false) return null;
  const zone = window.edexDesktopLayout?.centralZoneRect?.();
  if (!zone) return null;
  const origin = document.getElementById("workspace")?.getBoundingClientRect() || { left: 0, top: 0 };
  return { x: origin.left + zone.x, y: origin.top + zone.y, width: zone.width, height: zone.height };
}

function startPanelTour(id, { includeCommon = false } = {}) {
  const card = () => document.getElementById(`card_${id}`);
  if (!card()?.isConnected) return false;
  return window.edexPanelTour?.show?.(id, card, {
    includeCommon,
    openSetup: () => card()?.isConnected ? openPanelSetup(card()) : null,
    preview: previewPanelTourControl,
    onSaved: syncPanelTourSavedVisual,
    zoneRect: panelTourZoneRect
  }) === true;
}

async function savePanelTourState(panelTours) {
  const result = await window.edex.saveSettings({ panelTours });
  if (!result?.settings) throw new Error("Tour-Einstellungen konnten nicht gespeichert werden.");
  state.settings = result.settings;
  return result.settings.panelTours;
}

function attachPanelSetupNavigation(modal) {
  const viewBody = modal.querySelector(".settings-view-body");
  const buttons = [...modal.querySelectorAll("[data-panel-setup-nav]")];
  const sections = [...modal.querySelectorAll("[data-panel-setup-section]")];
  const sectionOf = key => sections.find(section => section.dataset.panelSetupSection === key);
  let current = null;
  const show = key => {
    const next = sectionOf(key);
    if (!next || next === current) return;
    current = next;
    for (const section of sections) section.hidden = section !== next;
    for (const button of buttons) {
      const active = button.dataset.panelSetupNav === key;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    if (viewBody) viewBody.scrollTop = 0;
  };
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => show(button.dataset.panelSetupNav));
    button.addEventListener("keydown", event => {
      const offset = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
        : offset ? (index + offset + buttons.length) % buttons.length : -1;
      if (next < 0) return;
      event.preventDefault();
      buttons[next].click();
      buttons[next].focus();
    });
  });
  modal.__revealPanelSetupControl = control => {
    const section = control?.closest("[data-panel-setup-section]");
    if (section) show(section.dataset.panelSetupSection);
  };
  show(buttons[0]?.dataset.panelSetupNav);
  return sectionOf;
}

function attachPanelSetupWorkspace(modal, id, title = "") {
  const field = (selector) => modal.querySelector(selector);
  attachSettingsWheelScroll(field(".settings-main"));
  const tr = (key, fallback) => {
    const value = window.edexI18n?.t?.(key);
    return value && value !== key ? value : fallback;
  };
  const sectionOf = attachPanelSetupNavigation(modal);

  const stage = field("[data-panel-setup-preview]");
  if (!stage) return;
  stage.innerHTML = `
    <div class="panel-setup-preview-card">
      <div class="panel-setup-preview-title"><span class="dock-item-icon panel-setup-preview-icon" aria-hidden="true"></span><span class="panel-setup-preview-name"></span></div>
      <div class="panel-setup-preview-body"></div>
    </div>
    <div class="panel-setup-preview-meta"></div>`;
  const card = stage.querySelector(".panel-setup-preview-card");
  const icon = stage.querySelector(".panel-setup-preview-icon");
  const name = stage.querySelector(".panel-setup-preview-name");
  const previewBody = stage.querySelector(".panel-setup-preview-body");
  const meta = stage.querySelector(".panel-setup-preview-meta");
  let clockCanvas = null;
  let originalDesktopSamples;
  let originalDesktopSamplesPending = false;

  const controlText = (control) => {
    if (control.type === "checkbox") return control.checked ? tr("panelSetup.previewOn", "an") : tr("panelSetup.previewOff", "aus");
    if (control.tagName === "SELECT") return control.selectedOptions?.[0]?.textContent?.trim() || control.value;
    return String(control.value || "").trim();
  };
  const optionSummary = () => {
    const rows = [...(sectionOf("options")?.querySelectorAll("tr") || [])];
    return rows.map((row) => {
      const cells = row.querySelectorAll(":scope > td");
      if (cells.length < 2) return null;
      const controls = [...cells[1].querySelectorAll("select, input")].filter((control) => !control.hidden && control.type !== "color");
      const value = controls.length ? controls.map(controlText).filter(Boolean).join(" ") : cells[1].textContent.trim();
      return value ? { label: cells[0].textContent.trim(), value } : null;
    }).filter(Boolean);
  };
  const clockColor = () => {
    const hex = field("#panel-clock-led-hex")?.value?.trim() || "";
    return /^#[0-9a-f]{6}$/i.test(hex) ? hex : toHex6(field("#panel-clock-led")?.value || clockLedColor());
  };
  const renderClockPreview = () => {
    const color = clockColor();
    const analog = field("#panel-clock-mode")?.value === "analog";
    const digitalView = field("#panel-clock-digital-view")?.value || "matrix";
    const showDate = field("#panel-clock-date")?.checked !== false;
    const now = new Date();
    const { time, date } = clockTextParts(now, field("#panel-clock-time-format")?.value || clockTimeFormat(), field("#panel-clock-date-format")?.value || clockDateFormat());
    previewBody.dataset.clockMode = analog ? "analog" : "digital";
    previewBody.dataset.clockDigitalView = digitalView;
    if (analog) {
      clockCanvas = null;
      const seconds = now.getSeconds();
      const minute = now.getMinutes() + seconds / 60;
      const hour = (now.getHours() % 12) + minute / 60;
      const hand = (angle, length, width) => {
        const rad = (angle - 90) * Math.PI / 180;
        return `<line x1="60" y1="60" x2="${(60 + Math.cos(rad) * length).toFixed(1)}" y2="${(60 + Math.sin(rad) * length).toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
      };
      const ticks = Array.from({ length: 12 }, (_, index) => {
        const rad = (index * 30 - 90) * Math.PI / 180;
        return `<line x1="${(60 + Math.cos(rad) * 46).toFixed(1)}" y1="${(60 + Math.sin(rad) * 46).toFixed(1)}" x2="${(60 + Math.cos(rad) * 52).toFixed(1)}" y2="${(60 + Math.sin(rad) * 52).toFixed(1)}" stroke="${color}" stroke-width="2"/>`;
      }).join("");
      previewBody.innerHTML = `<svg class="panel-setup-preview-analog" viewBox="0 0 120 120" role="img" aria-label="${escapeHtml(time)}"><circle cx="60" cy="60" r="55" fill="none" stroke="${color}" stroke-width="2" opacity=".75"/>${ticks}${hand(hour * 30, 28, 4)}${hand(minute * 6, 40, 3)}${hand(seconds * 6, 46, 1)}<circle cx="60" cy="60" r="3" fill="${color}"/></svg>${showDate ? `<div class="panel-setup-preview-date" style="color:${color}">${escapeHtml(date)}</div>` : ""}`;
      return;
    }
    if (digitalView === "segment") {
      clockCanvas = null;
      previewBody.innerHTML = `<div class="panel-setup-preview-segment">${buildSegmentClockMarkup(time, date, showDate)}</div>`;
      return;
    }
    if (digitalView === "text") {
      clockCanvas = null;
      previewBody.innerHTML = `<div class="panel-setup-preview-text"><strong>${escapeHtml(time)}</strong>${showDate ? `<span>${escapeHtml(date)}</span>` : ""}</div>`;
      return;
    }
    if (!clockCanvas?.isConnected) {
      previewBody.innerHTML = "";
      clockCanvas = document.createElement("canvas");
      clockCanvas.className = "panel-setup-preview-led";
      previewBody.appendChild(clockCanvas);
    }
    const matrix = buildLedMatrix(showDate ? [time, date] : [time]);
    const rows = matrix.length;
    const cols = matrix[0]?.length || 0;
    if (!cols) return;
    const width = Math.max(160, previewBody.clientWidth - 16 || 280);
    const cell = Math.max(2, Math.min(8, Math.floor(Math.min(width / cols, 150 / rows))));
    clockCanvas.width = cols * cell;
    clockCanvas.height = rows * cell;
    clockCanvas.setAttribute("aria-label", showDate ? `${time} ${date}` : time);
    const context = clockCanvas.getContext("2d");
    if (!context) return;
    const lit = parseLedColor(color);
    context.clearRect(0, 0, clockCanvas.width, clockCanvas.height);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        context.fillStyle = matrix[r][c] ? lit.css : `rgba(${lit.r}, ${lit.g}, ${lit.b}, 0.08)`;
        context.fillRect(c * cell, r * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
      }
    }
  };
  const renderDesktopPreview = () => {
    const style = normalizeDesktopSymbolStyle(field("#panel-desktop-symbol-style")?.value);
    const needsOriginals = style !== "bockis";
    if (needsOriginals && !originalDesktopSamples && !originalDesktopSamplesPending) {
      originalDesktopSamplesPending = true;
      window.edex.listDesktopShortcuts({ decorate: "originals" })
        .then((listing) => { originalDesktopSamples = listingItems(listing); })
        .catch(() => { originalDesktopSamples = []; })
        .finally(() => { if (modal.isConnected) renderDesktopPreview(); });
    }
    const items = (needsOriginals && originalDesktopSamples?.length) ? originalDesktopSamples : desktopItems();
    const program = items.find((item) => isDesktopProgram(item) && item.icon?.dataUrl)
      || items.find(isDesktopProgram) || items.find((item) => item.kind === "shortcut");
    const folder = items.find((item) => item.isDirectory && item.kind === "item");
    const system = items.find((item) => item.kind === "thispc");
    const samples = [program, folder, system].filter(Boolean);
    const iconScale = Math.max(0.6, Math.min(2, Number(field("#panel-desktop-icon-scale")?.value) || 1));
    const listView = field("#panel-desktop-view")?.value === "list";
    previewBody.innerHTML = `<div class="desktop-symbol-preview${listView ? " is-list" : ""}" style="--path-icon-size:${2.1 * iconScale}rem">${samples.map((item) => {
      const label = itemLabel(item);
      const focus = style === "hover" ? ' tabindex="0"' : "";
      return `<div class="desk-icon desktop-symbol-sample" title="${escapeHtml(label)}"${focus}><span class="desk-icon-face">${desktopSymbolMarkup(item, style)}</span><h3>${escapeHtml(label)}</h3></div>`;
    }).join("")}</div>`;
    [...previewBody.querySelectorAll(".desktop-symbol-sample")].forEach((node, index) => {
      window.edexDesktopCustomizations?.decorate(node, samples[index]);
    });
    let hint = "";
    if (needsOriginals && !originalDesktopSamples) hint = tr("panelSetup.desktopSymbolsLoading", "Windows-Symbole werden geladen …");
    else if (needsOriginals && !previewBody.querySelector(".desktop-original-symbol")) hint = tr("panelSetup.desktopSymbolsFallback", "Für diese Beispiele werden BOCKIS- oder eigene Symbole angezeigt.");
    else if (style === "hover") hint = tr("panelSetup.desktopSymbolsHoverHelp", "Zeige mit der Maus auf eine Beispielkachel oder wähle sie mit Tab.");
    if (hint) {
      const status = document.createElement("p");
      status.className = "panel-setup-preview-empty";
      status.setAttribute("role", "status");
      status.textContent = hint;
      previewBody.appendChild(status);
    }
  };
  const renderOptionPreview = () => {
    const summary = optionSummary();
    previewBody.innerHTML = summary.length
      ? `<dl class="panel-setup-preview-options">${summary.map((item) => `<dt>${escapeHtml(item.label)}</dt><dd>${escapeHtml(item.value)}</dd>`).join("")}</dl>`
      : `<p class="panel-setup-preview-empty">${escapeHtml(tr("panelSetup.previewContent", "Panel-Inhalt"))}</p>`;
  };
  const update = () => {
    const nameInput = field("#panel-name");
    name.textContent = nameInput?.value.trim() || nameInput?.placeholder || title;
    const iconKind = id === "desktop" || id === "path" ? id : "panel";
    const iconId = field("#panel-icon-select")?.value || dockIcon(iconKind, id);
    icon.className = `dock-item-icon panel-setup-preview-icon dock-item-icon-${iconId}`;
    const bgSelect = field("#panel-bg-select");
    const bg = bgSelect?.value === "__custom__" ? field("#panel-bg-custom")?.value || "" : bgSelect && bgSelect.value !== "__default__" ? bgSelect.value : "";
    const fill = bg ? colorToFill(bg) : "";
    if (fill) card.style.setProperty("--panel-setup-preview-bg", fill);
    else card.style.removeProperty("--panel-setup-preview-bg");
    card.classList.toggle("has-custom-bg", Boolean(fill));
    const fontScale = Math.max(0.7, Math.min(1.8, Number(field("#panel-font-scale")?.value) || 1));
    card.style.setProperty("--panel-font-scale", String(fontScale));
    card.classList.toggle("is-bare", id === "clock" && field("#panel-clock-panel")?.checked !== true);
    const zone = field("#panel-zone");
    const version = PANEL_META[id]?.version;
    meta.textContent = [zone ? controlText(zone) : "", version || ""].filter(Boolean).join(" · ");
    if (id === "clock") renderClockPreview();
    else if (id === "desktop") renderDesktopPreview();
    else renderOptionPreview();
  };
  modal.addEventListener("input", update);
  modal.addEventListener("change", update);
  update();
  if (id === "clock") {
    const timer = setInterval(() => {
      if (!modal.isConnected) clearInterval(timer);
      else renderClockPreview();
    }, 1000);
  }
}

function openPanelSetup(el) {
  if (!el?.isConnected) {
    toast(window.edexI18n?.t?.("panelSetup.unavailable") || "Das Panel ist nicht mehr verfügbar.");
    return null;
  }
  closeCardMenus();
  const id = panelSetupId(el);
  const pathCard = id === "path"
    ? state.pathCards.find((card) => card.id === el?.id?.slice(5))
    : null;
  if (id === "panel" || (id === "path" && !pathCard)
    || (id !== "desktop" && id !== "path" && (!PANEL_META[id] || !state.layout[id]))) {
    toast(window.edexI18n?.t?.("panelSetup.unavailable") || "Das Panel ist nicht mehr verfügbar.");
    return null;
  }
  const title = id === "desktop"
    ? "Systemdesktop"
    : id === "path"
      ? "Ordner-Panel"
      : panelDisplayTitle(id);
  const currentPanelBg = id !== "desktop" && id !== "path" ? colorToFill(state.layout[id]?.bg) : "";
  const bgChoices = [...themeColorSwatches(), { label: "Standard", color: "" }];
  const bgOptions = bgChoices.map((item) => {
    const color = colorToFill(item.color);
    return `<option value="${escapeHtml(item.color || "__default__")}" ${color === currentPanelBg ? "selected" : ""}>${escapeHtml(item.label)}</option>`;
  }).join("");
  const nameSetup = PANEL_META[id] && id !== "desktop"
    ? `<tr><td data-i18n="panelSetup.name">Panel-Name / Dock-Beschriftung</td><td><input id="panel-name" type="text" maxlength="48" spellcheck="false" placeholder="${escapeHtml(PANEL_META[id].title)}"></td></tr>`
    : "";
  const hardwareOptionsApi = window.edexHardwareDashboardOptions;
  const hardwareOptions = hardwareOptionsApi?.normalize(state.settings.hardwareDashboard);
  const hardwareBody = id === "hwinfo" ? `
    <tr><td colspan="2" data-hardware-setup-host></td></tr>` : "";
  const body = id === "desktop"
    ? `<tr><td data-i18n="panelSetup.view">Ansicht</td><td><select id="panel-desktop-view"><option value="grid" data-i18n="panelSetup.grid">Raster</option><option value="list" data-i18n="panelSetup.list">Liste</option></select></td></tr>
      <tr><td data-i18n="panelSetup.filter">Filter</td><td><select id="panel-desktop-filter">
        <option value="all" data-i18n="panelSetup.all">Alle</option>
        <option value="folders" data-i18n="panelSetup.folders">Ordner</option>
        <option value="icons" data-i18n="panelSetup.icons">Symbole</option>
        <option value="documents" data-i18n="panelSetup.documents">Dokumente</option>
        <option value="images" data-i18n="panelSetup.images">Bilder</option>
        <option value="videos" data-i18n="panelSetup.videos">Videos</option>
        <option value="audio" data-i18n="panelSetup.audio">Audio</option>
        <option value="archives" data-i18n="panelSetup.archives">Archive</option>
        <option value="apps" data-i18n="panelSetup.apps">Anwendungen</option>
        <option value="other" data-i18n="panelSetup.other">Sonstige</option>
      </select></td></tr>
      <tr><td data-i18n="panelSetup.grouping">Gruppierung</td><td><input id="panel-desktop-grouped" type="checkbox"> <span data-i18n="panelSetup.groupCategories">Kategorien gruppieren</span></td></tr>`
      + `<tr><td data-i18n="panelSetup.iconSize">Icongröße</td><td><input id="panel-desktop-icon-scale" type="number" min="0.6" max="2" step="0.1"></td></tr>`
    : id === "hwinfo" ? hardwareBody
    : id === "clock"
    ? `
      <tr><td data-i18n="panelSetup.display">Darstellung</td><td><select id="panel-clock-mode"><option value="digital" data-i18n="panelSetup.digital">Digital</option><option value="analog" data-i18n="panelSetup.analog">Analog</option></select></td></tr>
      <tr><td data-i18n="panelSetup.digitalView">Digitale Ansicht</td><td><select id="panel-clock-digital-view"><option value="matrix" data-i18n="panelSetup.digitalMatrix">Punktmatrix</option><option value="segment" data-i18n="panelSetup.digitalSegment">7-Segment</option><option value="text" data-i18n="panelSetup.digitalText">Terminaltext</option></select></td></tr>
      <tr><td data-i18n="panelSetup.date">Datum</td><td><input id="panel-clock-date" type="checkbox"></td></tr>
      <tr><td data-i18n="panelSetup.scale">Skalierung</td><td><input id="panel-clock-scale" type="number" min="0.25" max="2" step="0.05"></td></tr>
      <tr><td data-i18n="panelSetup.timeFormat">Zeitformat</td><td><select id="panel-clock-time-format">
        <option value="24h-seconds">24h · HH:MM:SS</option>
        <option value="24h-short">24h · HH:MM</option>
        <option value="12h-seconds">12h · hh:MM:SS</option>
        <option value="12h-short">12h · hh:MM</option>
      </select></td></tr>
      <tr><td data-i18n="panelSetup.dateFormat">Datumsformat</td><td><select id="panel-clock-date-format">
        <option value="yy/m/d">YY/M/D</option>
        <option value="dd/mm/yy">DD/MM/YY</option>
        <option value="mm/dd/yy">MM/DD/YY</option>
        <option value="dd.mm.yy">DD.MM.YY</option>
        <option value="yyyy/mm/dd">YYYY/MM/DD</option>
      </select></td></tr>
      <tr><td data-i18n="panelSetup.clockAccent">Uhr-Hervorhebung</td><td><input id="panel-clock-led" type="color"><input id="panel-clock-led-hex" type="text" spellcheck="false"></td></tr>
      <tr><td data-i18n="panelSetup.gridSize">Rastergröße</td><td>${gridSize()} × ${gridSize()} px</td></tr>
      <tr><td data-i18n="panelSetup.analogMinimum">Mindestgröße analog</td><td>${analogClockMinimum().cells} × ${analogClockMinimum().cells} <span data-i18n="panelSetup.gridCells">Rasterfelder</span> (${analogClockMinimum().px} × ${analogClockMinimum().px} px)</td></tr>`
    : id === "globe"
      ? `<tr><td data-i18n="panelSetup.globeView">Standardansicht</td><td><select id="panel-globe-view"><option value="globe">GLOBE</option><option value="list" data-i18n="panelSetup.list">Liste</option></select></td></tr>
      <tr><td data-i18n="panelSetup.globeFilter">Standardfilter</td><td><select id="panel-globe-filter"><option value="world">WORLD</option><option value="outgoing">OUT</option><option value="incoming">IN</option><option value="local">LOCAL</option></select></td></tr>
      <tr><td data-i18n="panelSetup.globeControls">Schnellwahl anzeigen</td><td><input id="panel-globe-controls" type="checkbox"></td></tr>
      <tr><td data-i18n="panelSetup.globeZoom">Globus-Zoom (automatisch angepasst)</td><td><input id="panel-globe-zoom" type="number" min="0.75" max="1.15" step="0.05"></td></tr>
      <tr><td data-i18n="panelSetup.globeRotation">Rotation</td><td><input id="panel-globe-rotation" type="checkbox"></td></tr>
      <tr><td data-i18n="panelSetup.globeRotationSeconds">Sekunden pro Umdrehung</td><td><input id="panel-globe-rotationSeconds" type="number" min="15" max="180" step="5"></td></tr>
      <tr><td data-i18n="panelSetup.globeSatellites">Satellitenanimation</td><td><input id="panel-globe-satellites" type="checkbox"></td></tr>
      <tr><td data-i18n="panelSetup.globeLabels">Verbindungsbeschriftungen</td><td><input id="panel-globe-labels" type="checkbox"></td></tr>
      <tr><td data-i18n="panelSetup.globeRefresh">Aktualisierungsintervall (Sekunden)</td><td><input id="panel-globe-refreshSeconds" type="number" min="5" max="120" step="5"></td></tr>`
    : id === "ram"
      ? `<tr><td data-i18n="panelSetup.display">Anzeige</td><td><select id="panel-ram-mode"><option value="used">USED</option><option value="free">FREE</option><option value="cached">CACHED</option><option value="available">AVAILABLE</option><option value="total">TOTAL</option></select></td></tr>`
      : id === "path"
        ? `<tr><td data-i18n="panelSetup.iconSize">Icongröße</td><td><input id="panel-path-icon-scale" type="number" min="0.6" max="2" step="0.1"></td></tr>
      <tr><td data-i18n="panelSetup.fontSize">Schriftgröße</td><td><input id="panel-path-font-scale" type="number" min="0.7" max="1.8" step="0.1"></td></tr>`
      : id === "filesearch"
        ? `<tr><td data-i18n="panelSetup.fontSize">Schriftgröße</td><td><input id="panel-search-font" type="number" min="8" max="72" step="1"></td></tr>`
        : id === "taskdock"
          ? `<tr><td data-i18n="panelSetup.autoGrow">Automatisch wachsen</td><td><input id="panel-taskdock-auto-grow" type="checkbox"> <span data-i18n="panelSetup.autoGrowHelp">Inhalt vergrößern, nicht automatisch verkleinern</span></td></tr>
      <tr><td data-i18n="panelSetup.maxWidth">Maximale Breite</td><td><input id="panel-taskdock-max-width" type="number" min="50" max="100" step="5"> <span data-i18n="panelSetup.workspacePercent">% der Arbeitsfläche</span></td></tr>
      <tr><td data-i18n="panelSetup.tileSize">Kachelgröße</td><td><select id="panel-taskdock-tile-size">
        <option value="compact" data-i18n="panelSetup.compact">Kompakt</option>
        <option value="standard" data-i18n="panelSetup.standard">Standard</option>
        <option value="large" data-i18n="panelSetup.large">Groß</option>
      </select></td></tr>
      <tr><td data-i18n="panelSetup.labels">Beschriftungen</td><td><input id="panel-taskdock-show-labels" type="checkbox"> <span data-i18n="panelSetup.labelsHelp">Namen unter den Icons anzeigen</span></td></tr>`
        : id === "weather"
          ? `<tr><td data-i18n="panelGuide.weather.location.title">Wetter-Standort</td><td><select id="panel-weather-location">
        ${WEATHER_LOCATION_PRESETS.map((location) => `<option value="${escapeHtml(location)}">${escapeHtml(location)}</option>`).join("")}
        <option value="__custom__" data-i18n="panelSetup.custom">Benutzerdefiniert</option>
      </select><input id="panel-weather-location-custom" type="text" maxlength="128" placeholder="Ort, Stadt oder Region" data-i18n-placeholder="panelSetup.locationPlaceholder" hidden></td></tr>`
        : "";
  const panelFontScale = id === "desktop"
    ? state.desktopFontScale || state.settings.desktopFontScale || 1
    : id === "path" ? pathCard.fontScale || 1 : state.layout[id]?.fontScale || 1;
  const edgeAllowed = window.edexMonitorLayout.edgeAvailable(state.settings);
  const zoneSetup = PANEL_META[id]
    ? `<tr><td data-i18n="panelSetup.zone">Positionierungszone</td><td><select id="panel-zone">
        <option value="workspace" ${state.settings.windowZoneEnabled === false ? "" : 'data-i18n="panelSetup.workspaceZone"'} ${!edgeAllowed || state.layout[id]?.zone !== "edge" ? "selected" : ""}>${state.settings.windowZoneEnabled === false ? "Grid" : "Skalierzone"}</option>
        ${edgeAllowed ? `<option value="edge" data-i18n="panelSetup.edgeZone" ${state.layout[id]?.zone === "edge" ? "selected" : ""}>Randzone</option>` : ""}
      </select></td></tr>`
    : "";
  const tourAvailable = Boolean(PANEL_META[id] && id !== "dock");
  const tourDisabled = Boolean(state.settings?.panelTours?.disabled?.[id]);
  const tourSetup = tourAvailable
    ? `<tr><td data-i18n="panelGuide.section.title">Hilfe & Einführung</td><td><label><input type="checkbox" id="panel-tour-auto" ${tourDisabled ? "" : "checked"}> <span data-i18n="panelGuide.auto">Einführung für diesen Panel-Typ beim ersten Hinzufügen anzeigen</span></label><div class="panel-tour-help-actions"><button type="button" id="panel-tour-replay" data-i18n="panelGuide.replaySpecific">Panel-Funktionen erklären</button><button type="button" id="panel-tour-replay-all" data-i18n="panelGuide.replayCommon">Tour mit Zonen-Grundlagen starten</button></div><small data-i18n="panelGuide.commonAuto">Die Zonen-Grundlagen werden nur einmal für alle Panel-Typen gezeigt.</small></td></tr>`
    : "";
  const backgroundSetup = id !== "desktop" && id !== "path"
    ? `<tr><td data-i18n="panelSetup.background">Hintergrundfarbe</td><td><select id="panel-bg-select">${bgOptions}<option value="__custom__" data-i18n="panelSetup.custom" ${currentPanelBg && !bgChoices.some((item) => colorToFill(item.color) === currentPanelBg) ? "selected" : ""}>Benutzerdefiniert</option></select><input id="panel-bg-custom" type="color" value="${escapeHtml(toHex6(currentPanelBg) || "#05080d")}" title="Benutzerdefinierte Farbe" data-i18n-title="panelSetup.customColor"></td></tr>`
    : "";
  const iconSetup = id !== "desktop" && id !== "path"
    ? `<tr><td data-i18n="panelSetup.icon">Panel-Icon</td><td><select id="panel-icon-select">${PANEL_ICON_CHOICES.map((icon) => `<option value="${escapeHtml(icon.id)}" ${dockIcon("panel", id) === icon.id ? "selected" : ""}>${escapeHtml(icon.label)}</option>`).join("")}</select></td></tr>`
    : "";
  const versionSetup = PANEL_META[id]
    ? `<tr><td data-i18n="panelSetup.version">Panel-Version</td><td><strong>${escapeHtml(PANEL_META[id].version)}</strong></td></tr>`
    : "";
  const accountSetup = id === "media" || id === "discord"
    ? `<tr><td data-i18n="panelSetup.${id}Account">${id === "media" ? "YouTube-Konto" : "Discord-Konto"}</td><td><button type="button" id="panel-${id}-account-connect" data-i18n="panelSetup.accountConnect">Konto verbinden</button><small class="settings-inline-help" data-i18n="panelSetup.accountHelp">Die Anmeldung wird in der persistenten Panel-Session gespeichert. BOCKIS speichert kein Passwort.</small></td></tr>`
    : "";
  const browserSetup = id === "brave"
    ? `<tr><td data-i18n="panelSetup.browser">Browser</td><td><select id="panel-browser-select"><option data-i18n="panelSetup.browserLoading">Browser werden geladen …</option></select><small class="settings-inline-help" id="panel-browser-status" data-i18n="panelSetup.browserHelp">Installierte Browser können für dieses Panel ausgewählt werden.</small></td></tr>`
    : "";
  const discordHost = id === "discord" ? el.querySelector(".discord-panel") : null;
  const discordAccess = discordHost?.discordMedia;
  const discordSetup = discordAccess ? `<tr>
    <td data-i18n="discord.devices">Gerätezugriff</td>
    <td>
      <label class="panel-setup-check"><input type="checkbox" id="discord-allow-audio" ${discordAccess.audio ? "checked" : ""}><span data-i18n="discord.microphone">Mikrofon</span></label>
      <label class="panel-setup-check"><input type="checkbox" id="discord-allow-video" ${discordAccess.video ? "checked" : ""}><span data-i18n="discord.camera">Kamera</span></label>
      <small class="settings-inline-help" data-i18n="discord.devicesHelp">Zugriff nur für discord.com bis zum Schließen des Panels. Beim Entziehen wird Discord neu geladen.</small>
    </td></tr>` : "";
  const clockFrameSetup = id === "clock"
    ? `<tr><td data-i18n="panelSetup.clockPanelFrame">Als Panel anzeigen</td><td><label class="panel-setup-check"><input id="panel-clock-panel" type="checkbox" ${state.settings.clockPanelFrame === true ? "checked" : ""}> <span data-i18n="panelSetup.clockPanelFrameHelp">Uhr mit Rahmen und Titelleiste als verschiebbares Panel anzeigen</span></label></td></tr>`
    : "";
  const desktopSymbolSetup = id === "desktop"
    ? `<tr><td><label for="panel-desktop-symbol-style" data-i18n="panelSetup.desktopSymbolStyle">Symbolstil</label></td><td><select id="panel-desktop-symbol-style">${Object.entries(DESKTOP_SYMBOL_STYLES).map(([key, label]) => `<option value="${key}" data-i18n="panelSetup.desktopSymbols.${key}">${escapeHtml(label)}</option>`).join("")}</select></td></tr>`
    : "";
  const fontScaleSetup = `<tr><td data-i18n="panelSetup.panelFontSize">Panel-Schriftgröße</td><td><input id="panel-font-scale" type="number" min="0.7" max="1.8" step="0.1"></td></tr>`;
  const setupSections = [
    { key: "general", i18n: "panelSetup.sectionGeneral", label: "Allgemein", rows: `${versionSetup}${nameSetup}${zoneSetup}${iconSetup}${accountSetup}${browserSetup}${discordSetup}` },
    { key: "appearance", i18n: "panelSetup.sectionAppearance", label: "Darstellung", rows: `${clockFrameSetup}${backgroundSetup}${desktopSymbolSetup}${fontScaleSetup}` },
    { key: "options", i18n: "panelSetup.sectionOptions", label: "Panel-Optionen", rows: body },
    { key: "help", i18n: "panelGuide.section.title", label: "Hilfe & Einführung", rows: tourSetup }
  ].filter((section) => section.rows);
  const modal = document.createElement("div");
  modal.className = "modal_popup info panel-setup-modal settings-modal settings-clean48";
  modal.dataset.panelId = id;
  modal.innerHTML = `
    <h1>${escapeHtml(title)} - Setup</h1>
    <div class="settings-workspace panel-setup-workspace">
      <aside class="settings-sidebar">
        <nav class="settings-navigation" aria-label="Panel-Setup">
          ${setupSections.map((section, index) => `<button type="button" class="settings-submenu${index ? "" : " active"}" data-panel-setup-nav="${section.key}" aria-controls="panel-setup-page-${section.key}" ${index ? "" : 'aria-current="page"'} data-i18n="${section.i18n}">${section.label}</button>`).join("")}
        </nav>
      </aside>
      <div class="settings-main panel-setup-main">
        <div class="settings-view-header">
          <h2 class="settings-view-title">${escapeHtml(title)}</h2>
          <p class="settings-view-help" data-i18n="panelSetup.previewHelp">Änderungen erscheinen sofort in der Live-Vorschau und werden erst mit „Speichern“ übernommen.</p>
        </div>
        <div class="settings-view-body">
          ${setupSections.map((section, index) => `<section id="panel-setup-page-${section.key}" class="settings-view-panel" data-panel-setup-section="${section.key}" ${index ? "hidden" : ""}>
            <h3 data-i18n="${section.i18n}">${section.label}</h3>
            <table class="settings-section-table"><tr><th data-i18n="panelSetup.option">Option</th><th data-i18n="panelSetup.value">Wert</th></tr>${section.rows}</table>
          </section>`).join("")}
        </div>
        <aside class="settings-layout-preview panel-setup-preview">
          <div class="settings-preview-toolbar"><h3 data-i18n="panelSetup.livePreview">Live-Vorschau</h3></div>
          <div class="panel-setup-preview-stage" data-panel-setup-preview></div>
          <p class="settings-preview-status" data-i18n="panelSetup.previewNote">Nur Vorschau – gespeichert wird erst mit „Speichern“.</p>
        </aside>
      </div>
    </div>
    <div class="settings-footer settings-actions-footer">
      <button type="button" id="panel-setup-save" data-i18n="studio.save">Speichern</button>
      <button type="button" id="panel-setup-close" data-i18n="settings.close">Schließen</button>
    </div>`;
  document.body.appendChild(modal);
  placeCentered(modal, { width: 1120 });
  window.edexI18n?.translatePage?.(modal);
  const clockMode = modal.querySelector("#panel-clock-mode");
  const clockDigitalViewInput = modal.querySelector("#panel-clock-digital-view");
  const clockDate = modal.querySelector("#panel-clock-date");
  const clockScaleInput = modal.querySelector("#panel-clock-scale");
  const clockTimeFormatInput = modal.querySelector("#panel-clock-time-format");
  const clockDateFormatInput = modal.querySelector("#panel-clock-date-format");
  const clockLedInput = modal.querySelector("#panel-clock-led");
  const clockLedHexInput = modal.querySelector("#panel-clock-led-hex");
  if (clockMode) clockMode.value = state.settings.clockDisplayMode || "digital";
  if (clockDigitalViewInput) clockDigitalViewInput.value = state.settings.clockDigitalView || "matrix";
  if (clockDate) clockDate.checked = state.settings.clockShowDate !== false;
  if (clockScaleInput) clockScaleInput.value = String(state.settings.clockScale || 1);
  if (clockTimeFormatInput) clockTimeFormatInput.value = clockTimeFormat();
  if (clockDateFormatInput) clockDateFormatInput.value = clockDateFormat();
  if (clockLedInput) clockLedInput.value = clockLedColor();
  if (clockLedHexInput) clockLedHexInput.value = clockLedColor();
  for (const eventType of ["input", "change"]) clockLedInput?.addEventListener(eventType, () => { if (clockLedHexInput) clockLedHexInput.value = clockLedInput.value; });
  clockLedHexInput?.addEventListener("input", () => {
    if (clockLedInput && /^#[0-9a-f]{6}$/i.test(clockLedHexInput.value.trim())) clockLedInput.value = clockLedHexInput.value.trim();
  });
  const hardwareSetup = id === "hwinfo" ? window.edexHardwareDashboard.attachSetup(el.querySelector('[data-hardware-panel]'), modal.querySelector('[data-hardware-setup-host]'), hardwareOptions) : null;
  if (id === "hwinfo") {
    window.edexI18n?.translatePage?.(modal);
    for (const input of modal.querySelectorAll("[data-hardware-section]")) {
      input.value = hardwareOptions.sections[input.dataset.hardwareSection];
    }
    const networkSelect = modal.querySelector("#panel-hardware-network");
    if (networkSelect) {
      const networkId = hardwareOptions.networkAdapter;
      if (![...networkSelect.options].some((item) => item.value === networkId)) {
        const unavailableOption = document.createElement("option");
        unavailableOption.value = networkId;
        unavailableOption.textContent = `${networkId} (${window.edexI18n?.t?.("hardwareDashboard.notDetected") || "nicht erkannt"})`;
        networkSelect.appendChild(unavailableOption);
      }
      networkSelect.value = networkId;
      networkSelect.addEventListener('change',()=>{
        if(!hardwareSetup)return;
        hardwareSetup.overviewDraft=hardwareOptionsApi.normalize({...hardwareSetup.overviewDraft,networkAdapter:networkSelect.value});
        window.edexHardwareDashboard.refreshSetup(el.querySelector('[data-hardware-panel]'));
      });
    }
  }
  const globeOptions = id === "globe" ? window.edexGlobeOptions.normalize(state.layout[id]?.globeOptions) : null;
  if (globeOptions) for (const [key, value] of Object.entries(globeOptions)) {
    const input = modal.querySelector(`#panel-globe-${key}`);
    if (!input) continue;
    if (typeof value === "boolean") input.checked = value;
    else input.value = String(value);
  }
  const ramMode = modal.querySelector("#panel-ram-mode");
  if (ramMode) ramMode.value = state.settings.ramGaugeMode || "used";
  const searchFont = modal.querySelector("#panel-search-font");
  if (searchFont) searchFont.value = String(state.settings.searchFontSize || 12);
  const taskDockAutoGrow = modal.querySelector("#panel-taskdock-auto-grow");
  const taskDockMaxWidth = modal.querySelector("#panel-taskdock-max-width");
  const taskDockTileSize = modal.querySelector("#panel-taskdock-tile-size");
  const taskDockShowLabels = modal.querySelector("#panel-taskdock-show-labels");
  if (taskDockAutoGrow) taskDockAutoGrow.checked = !state.presetTaskDockFixed && state.settings.taskDockAutoGrow !== false;
  if (taskDockMaxWidth) taskDockMaxWidth.value = String(state.settings.taskDockMaxWidth || 90);
  if (taskDockTileSize) taskDockTileSize.value = state.settings.taskDockTileSize || "standard";
  if (taskDockShowLabels) taskDockShowLabels.checked = state.settings.taskDockShowLabels !== false;
  const weatherLocationSelect = modal.querySelector("#panel-weather-location");
  const weatherLocationCustom = modal.querySelector("#panel-weather-location-custom");
  const configuredWeatherLocation = String(state.settings.weatherLocation || "Berlin").trim() || "Berlin";
  const weatherLocationIsPreset = WEATHER_LOCATION_PRESETS.includes(configuredWeatherLocation);
  if (weatherLocationSelect) weatherLocationSelect.value = weatherLocationIsPreset ? configuredWeatherLocation : "__custom__";
  if (weatherLocationCustom) weatherLocationCustom.value = weatherLocationIsPreset ? "" : configuredWeatherLocation;
  const updateWeatherLocationControls = () => {
    if (!weatherLocationCustom) return;
    const custom = weatherLocationSelect?.value === "__custom__";
    weatherLocationCustom.hidden = !custom;
    weatherLocationCustom.disabled = !custom;
  };
  weatherLocationSelect?.addEventListener("change", updateWeatherLocationControls);
  updateWeatherLocationControls();
  const pathIconScale = modal.querySelector("#panel-path-icon-scale");
  const pathFontScale = modal.querySelector("#panel-path-font-scale");
  if (pathIconScale) pathIconScale.value = String(pathCard?.fileIconScale || state.settings.pathIconScale || 1);
  if (pathFontScale) pathFontScale.value = String(pathCard?.fileFontScale || state.settings.pathFontScale || 1);
  const desktopView = modal.querySelector("#panel-desktop-view");
  const desktopFilter = modal.querySelector("#panel-desktop-filter");
  const desktopGrouped = modal.querySelector("#panel-desktop-grouped");
  const desktopSymbolStyle = modal.querySelector("#panel-desktop-symbol-style");
  if (desktopSymbolStyle) desktopSymbolStyle.value = normalizeDesktopSymbolStyle(state.desktopSymbolStyle);
  const desktopIconScale = modal.querySelector("#panel-desktop-icon-scale");
  const panelFontScaleInput = modal.querySelector("#panel-font-scale");
  if (desktopView) desktopView.value = state.iconView === "list" ? "list" : "grid";
  if (desktopFilter) desktopFilter.value = state.desktopFilter || "all";
  if (desktopGrouped) desktopGrouped.checked = Boolean(state.desktopGrouped);
  if (desktopIconScale) desktopIconScale.value = String(state.desktopIconScale || state.settings.desktopIconScale || 1);
  if (panelFontScaleInput) panelFontScaleInput.value = String(panelFontScale);
  const panelZoneInput = modal.querySelector("#panel-zone");
  const panelNameInput = modal.querySelector("#panel-name");
  const panelIconSelect = modal.querySelector("#panel-icon-select");
  const panelBgSelect = modal.querySelector("#panel-bg-select");
  const panelBgCustom = modal.querySelector("#panel-bg-custom");
  const saveButton = modal.querySelector("#panel-setup-save");
  const closeButton = modal.querySelector("#panel-setup-close");
  const browserSelect = modal.querySelector("#panel-browser-select");
  const browserStatus = modal.querySelector("#panel-browser-status");
  let saving = false;
  let completedTransferId = "";
  if (browserSelect) {
    window.edex?.browserList?.().then(data => {
      browserSelect.replaceChildren();
      for (const browser of data.browsers || []) {
        const option = document.createElement("option");
        option.value = browser.id;
        option.textContent = `${browser.label}${browser.shields ? " · Shields" : ""}${browser.installed ? "" : " · nicht installiert"}`;
        option.disabled = !browser.installed;
        browserSelect.append(option);
      }
      if ([...browserSelect.options].some(option => option.value === data.selected && !option.disabled)) {
        browserSelect.value = data.selected;
      }
      browserSelect.onchange = async () => {
        browserSelect.disabled = true;
        try {
          await window.edex.browserSelect(browserSelect.value);
          browserStatus.textContent = window.edexI18n?.t?.("panelSetup.browserSaved") || "Browserauswahl gespeichert.";
        } catch (error) {
          browserStatus.textContent = error.message || window.edexI18n?.t?.("panelSetup.browserFailed") || "Browserauswahl konnte nicht gespeichert werden.";
          browserSelect.value = data.selected;
        } finally {
          browserSelect.disabled = false;
        }
      };
      browserStatus.replaceChildren();
      for (const browser of data.browsers || []) {
        if (browser.installed) continue;
        const link = document.createElement("a");
        link.href = browser.installUrl;
        link.textContent = `${browser.label} installieren`;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.addEventListener("click", event => {
          event.preventDefault();
          window.edex?.openExternal?.(browser.installUrl);
        });
        browserStatus.append(document.createTextNode(" "));
        browserStatus.append(link);
      }
    }).catch(error => {
      browserStatus.textContent = error.message || window.edexI18n?.t?.("panelSetup.browserFailed") || "Browserliste konnte nicht geladen werden.";
    });
  }
  async function applyDiscordAccess() {
    const audio = modal.querySelector("#discord-allow-audio")?.checked === true;
    const video = modal.querySelector("#discord-allow-video")?.checked === true;
    if (audio === discordAccess.audio && video === discordAccess.video) return true;
    const updated = await window.edex.discordMediaAccess({instance:discordAccess.instance, audio, video}).catch(() => false);
    if (!updated) {
      modal.dispatchEvent(new Event("edex:panel-setup-error"));
      toast(window.edexI18n.t("discord.devicesFailed"));
      return false;
    }
    Object.assign(discordAccess, {audio, video});
    return true;
  }
  modal.querySelector(`#panel-${id}-account-connect`)?.addEventListener("click", async (event) => {
    if (saving) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const paneId = id === "media" ? "youtube" : id;
      if (id === "media") el.querySelector('[data-media-mode="youtube"]')?.click();
      const loginUrl = id === "media"
        ? "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F"
        : "https://discord.com/login";
      const opened = await window.edex?.webPaneCommand?.(paneId, "navigate", loginUrl);
      if (opened !== true) throw new Error(`${id}-Web-Pane ist nicht aktiv.`);
      modal.remove();
    } catch (error) {
      button.disabled = false;
      console.error(`${id} account connection could not be opened:`, error);
      toast(window.edexI18n?.t?.("panelSetup.accountFailed") || "Die Konto-Anmeldung konnte nicht geöffnet werden.");
    }
  });
  if (panelNameInput) panelNameInput.value = panelDisplayTitle(id);
  if (typeof attachPanelSetupWorkspace === "function") attachPanelSetupWorkspace(modal, id, title);
  panelBgCustom?.addEventListener("input", () => {
    if (panelBgSelect) panelBgSelect.value = "__custom__";
  });
  modal.querySelector("#panel-tour-replay")?.addEventListener("click", () => {
    if (saving) return;
    modal.remove();
    startPanelTour(id, { includeCommon: false });
  });
  modal.querySelector("#panel-tour-replay-all")?.addEventListener("click", () => {
    if (saving) return;
    modal.remove();
    startPanelTour(id, { includeCommon: true });
  });
  closeButton?.addEventListener("click", () => { if (!saving) modal.remove(); });
  saveButton?.addEventListener("click", async () => {
    if (saving) return;
    if (!el.isConnected || (id !== "desktop" && id !== "path" && !state.layout[id])) {
      modal.dispatchEvent(new Event("edex:panel-setup-error"));
      toast(window.edexI18n?.t?.("panelSetup.unavailable") || "Das Panel ist nicht mehr verfügbar.");
      return;
    }
    const patch = {};
    const tourAutoInput = modal.querySelector("#panel-tour-auto");
    const tourDisabledNext = tourAutoInput ? !tourAutoInput.checked : null;
    const tourDisabledCurrent = Boolean(state.settings?.panelTours?.disabled?.[id]);
    const tourOptionChanged = tourAutoInput && tourDisabledNext !== tourDisabledCurrent;
    if (tourOptionChanged) {
      const previous = state.settings?.panelTours || { seen: {}, disabled: {} };
      const disabled = { ...previous.disabled };
      if (tourDisabledNext) disabled[id] = true;
      else delete disabled[id];
      patch.panelTours = {
        ...previous,
        seen: { ...previous.seen },
        disabled,
        commonSeen: previous.commonSeen === true,
        desktopSeen: previous.desktopSeen === true
      };
    }
    let weatherLocation = "";
    if (id === "weather") {
      weatherLocation = weatherLocationSelect?.value === "__custom__"
        ? weatherLocationCustom?.value.trim() || ""
        : weatherLocationSelect?.value || "";
      if (!weatherLocation) {
        modal.dispatchEvent(new Event("edex:panel-setup-error"));
        toast(window.edexI18n?.t?.("panelSetup.locationRequired") || "Bitte einen Wetter-Standort auswählen oder eingeben.");
        return;
      }
    }
    const previousLayout = state.layout[id] ? { ...state.layout[id] } : null;
    const previousPathAppearance = pathCard
      ? { fileIconScale: pathCard.fileIconScale, fileFontScale: pathCard.fileFontScale, fontScale: pathCard.fontScale }
      : null;
    const previousDesktop = {
      iconView: state.iconView,
      desktopFilter: state.desktopFilter,
      desktopGrouped: state.desktopGrouped,
      desktopIconScale: state.desktopIconScale,
      desktopSymbolStyle: state.desktopSymbolStyle,
      desktopFontScale: state.desktopFontScale
    };
    const previousStyle = el ? {
      left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height
    } : null;
    saving = true;
    const wasInert = Boolean(modal.inert);
    modal.inert = true;
    saveButton.disabled = true;
    if (closeButton) closeButton.disabled = true;
    let committed = false;
    let transferStarted = false;
    try {
      const panelName = panelNameInput?.value.trim().replace(/\s+/g, " ") || "";
      const previousPanelName = panelDisplayTitle(id);
      const defaultPanelName = PANEL_META[id]?.title || id;
      const nextPanelName = panelName || defaultPanelName;
      const panelNameChanged = Boolean(panelNameInput && nextPanelName !== previousPanelName);
      if (panelNameChanged) {
        state.layout[id] = { ...state.layout[id] };
        if (nextPanelName === defaultPanelName) delete state.layout[id].title;
        else state.layout[id].title = nextPanelName.slice(0, 48);
      }
      const previousZone = state.layout[id]?.zone === "edge" ? "edge" : "workspace";
      const nextZone = window.edexMonitorLayout.edgeAvailable(state.settings) && panelZoneInput?.value === "edge" ? "edge" : "workspace";
      const zoneChanged = Boolean(PANEL_META[id] && panelZoneInput && nextZone !== previousZone);
      let moveTarget = null;
      if (zoneChanged) {
        state.layout[id] = { ...state.layout[id], zone: nextZone };
        const zonePosition = findPanelZonePosition(el);
        if (!zonePosition && nextZone === "edge") {
          const target = (state.displays || []).find((display) => display.id !== state.displayId);
          const targetLabel = target?.label || window.edexI18n?.t?.("panelSetup.anotherDisplay") || "dem zweiten Monitor";
          const title = panelDisplayTitle(id);
          const confirmText = window.edexI18n?.t?.("panelSetup.transferConfirm", { name: title, display: targetLabel })
            || `In der Randzone ist kein ausreichender Platz für „${title}“. Auf ${targetLabel} verschieben? Das Ziel muss die Speicherung bestätigen.`;
          const moveToOtherDisplay = Boolean(target && await showThemedConfirmDialog({
            title: window.edexI18n?.t?.("panelSetup.transferTitle") || "Panel verschieben",
            message: confirmText,
            confirmLabel: window.edexI18n?.t?.("panelSetup.transferAccept") || "Verschieben",
            cancelLabel: window.edexI18n?.t?.("powerMenu.cancel") || "Abbrechen",
            variant: 'warning'
          }));
          if (!moveToOtherDisplay) {
            toast(window.edexI18n?.t?.("panelSetup.noEdgeSpace") || "Nicht genügend Platz in der Randzone");
            modal.dispatchEvent(new Event("edex:panel-setup-error"));
            return;
          }
          moveTarget = { id: target.id, label: targetLabel };
        } else {
          repositionPanelInZone(el);
        }
      }
      const previousPanelIcon = id !== "desktop" && id !== "path" ? dockIcon("panel", id) : "";
      const selectedPanelIcon = panelIconSelect?.value || previousPanelIcon;
      const panelIconChanged = selectedPanelIcon && selectedPanelIcon !== previousPanelIcon;
      const nextPanelFontScale = Math.max(0.7, Math.min(1.8, Number(panelFontScaleInput?.value) || 1));
      const previousPanelFontScale = id === "desktop"
        ? Number(state.desktopFontScale) || 1
        : id === "path" ? Number(pathCard.fontScale) || 1 : Number(state.layout[id]?.fontScale) || 1;
      const panelFontScaleChanged = nextPanelFontScale !== previousPanelFontScale;
      if (panelFontScaleChanged) {
        if (id === "desktop") state.desktopFontScale = nextPanelFontScale;
        else if (id === "path") pathCard.fontScale = nextPanelFontScale;
        else state.layout[id] = { ...state.layout[id], fontScale: nextPanelFontScale };
      }
      let pathAppearanceChanged = false;
      let nextIconScale = null;
      let nextFontScale = null;
      if (pathCard && pathIconScale && pathFontScale) {
        nextIconScale = Math.max(0.6, Math.min(2, Number(pathIconScale.value) || 1));
        nextFontScale = Math.max(0.7, Math.min(1.8, Number(pathFontScale.value) || 1));
        pathAppearanceChanged = nextIconScale !== (Number(pathCard.fileIconScale) || 1)
          || nextFontScale !== (Number(pathCard.fileFontScale) || 1);
        pathCard.fileIconScale = nextIconScale;
        pathCard.fileFontScale = nextFontScale;
      }
      const selectedBg = panelBgSelect?.value === "__custom__"
        ? (panelBgCustom?.value || "")
        : panelBgSelect?.value === "__default__" ? "" : (panelBgSelect?.value || "");
      const backgroundChanged = id !== "desktop" && id !== "path" && selectedBg !== (state.layout[id]?.bg || "");
      if (backgroundChanged) state.layout[id] = { ...state.layout[id], bg: selectedBg };
      if (id === "hwinfo") {
        const sections = Object.fromEntries([...modal.querySelectorAll("[data-hardware-section]")]
          .map((input) => [input.dataset.hardwareSection, input.value]));
        const draft = hardwareOptionsApi.normalize({
          ...(hardwareSetup?.overviewDraft || hardwareOptions),
          ...(hardwareSetup?.overviewDraft?.overviewTemplate === 'custom' ? {customLayout:window.edexOverviewView.readLayoutDraft(hardwareSetup)||hardwareSetup.overviewDraft.customLayout} : {}),
          sections,
          networkAdapter: modal.querySelector("#panel-hardware-network")?.value || "auto"
        });
        const currentHardwareOptions = hardwareOptionsApi.normalize(state.settings.hardwareDashboard);
        const nextHardwareOptions = hardwareOptionsApi.mergeSetup(currentHardwareOptions, hardwareOptions, draft);
        if (JSON.stringify(nextHardwareOptions) !== JSON.stringify(currentHardwareOptions))
          patch.hardwareSetupPatch = { initial: hardwareOptions, draft };
      }
      if (id === "clock") {
        patch.clockDisplayMode = clockMode?.value === "analog" ? "analog" : "digital";
        patch.clockDigitalView = ["matrix", "segment", "text"].includes(clockDigitalViewInput?.value)
          ? clockDigitalViewInput.value
          : "matrix";
        patch.clockShowDate = Boolean(clockDate?.checked);
        patch.clockScale = Math.max(0.25, Math.min(2, Number(clockScaleInput?.value) || 1));
        patch.clockTimeFormat = ["24h-seconds", "24h-short", "12h-seconds", "12h-short"].includes(clockTimeFormatInput?.value)
          ? clockTimeFormatInput.value
          : "24h-seconds";
        patch.clockDateFormat = ["yy/m/d", "dd/mm/yy", "mm/dd/yy", "dd.mm.yy", "yyyy/mm/dd"].includes(clockDateFormatInput?.value)
          ? clockDateFormatInput.value
          : "yy/m/d";
        patch.clockLedColor = /^#[0-9a-f]{6}$/i.test(clockLedHexInput?.value?.trim() || "")
          ? clockLedHexInput.value.trim().toLowerCase() : toHex6(clockLedInput?.value || clockLedColor());
        const clockPanelInput = modal.querySelector("#panel-clock-panel");
        patch.clockPanelFrame = clockPanelInput ? Boolean(clockPanelInput.checked) : state.settings.clockPanelFrame === true;
      } else if (id === "ram") {
        patch.ramGaugeMode = ["used", "free", "cached", "available", "total"].includes(ramMode?.value)
          ? ramMode.value
          : "used";
      } else if (id === "filesearch") {
        patch.searchFontSize = Math.max(8, Math.min(72, Math.round(Number(searchFont?.value) || 12)));
      } else if (id === "taskdock") {
        patch.taskDockAutoGrow = Boolean(taskDockAutoGrow?.checked);
        patch.taskDockMaxWidth = Math.max(50, Math.min(100, Math.round(Number(taskDockMaxWidth?.value) || 90)));
        patch.taskDockTileSize = ["compact", "standard", "large"].includes(taskDockTileSize?.value)
          ? taskDockTileSize.value
          : "standard";
        patch.taskDockShowLabels = Boolean(taskDockShowLabels?.checked);
      } else if (id === "weather") {
        patch.weatherLocation = weatherLocation.slice(0, 128);
      } else if (id === "desktop") {
        state.iconView = desktopView?.value === "list" ? "list" : "grid";
        state.desktopFilter = desktopFilter?.value || "all";
        state.desktopGrouped = Boolean(desktopGrouped?.checked);
        state.desktopSymbolStyle = normalizeDesktopSymbolStyle(desktopSymbolStyle?.value);
        state.desktopIconScale = Math.max(0.6, Math.min(2, Number(desktopIconScale?.value) || 1));
      }
      if (panelIconChanged && state.layout[id] && PANEL_ICON_IDS.has(selectedPanelIcon)) {
        state.layout[id] = { ...state.layout[id], icon: selectedPanelIcon };
      }
      if (pathCard && pathAppearanceChanged) {
        patch.pathIconScale = nextIconScale;
        patch.pathFontScale = nextFontScale;
      }
      let globeOptionsChanged = false;
      if (globeOptions) {
        const draft = {};
        for (const [key, value] of Object.entries(globeOptions)) {
          const input = modal.querySelector(`#panel-globe-${key}`);
          draft[key] = !input ? value : typeof value === "boolean" ? input.checked : typeof value === "number" ? (input.value.trim() ? Number(input.value) : value) : input.value;
        }
        const normalized = window.edexGlobeOptions.normalize(draft);
        globeOptionsChanged = JSON.stringify(normalized) !== JSON.stringify(window.edexGlobeOptions.normalize(state.layout[id]?.globeOptions));
        if (globeOptionsChanged) state.layout[id] = { ...state.layout[id], globeOptions: normalized };
      }
      const desktopChanged = id === "desktop";
      if (!Object.keys(patch).length && !zoneChanged && !backgroundChanged && !panelIconChanged && !panelNameChanged && !pathAppearanceChanged && !panelFontScaleChanged && !desktopChanged && !globeOptionsChanged) {
        if (discordAccess && !moveTarget && !await applyDiscordAccess()) return;
        modal.dispatchEvent(new Event("edex:panel-setup-saved"));
        modal.remove();
        return;
      }
      let layoutChanged = zoneChanged || backgroundChanged || panelIconChanged || panelNameChanged
        || pathAppearanceChanged || panelFontScaleChanged || desktopChanged || globeOptionsChanged;
      if (id === "clock" && patch.clockDisplayMode === "analog" && state.layout.clock) {
        const minimum = analogClockMinimum().px;
        const box = pxFromBox(state.layout.clock);
        if (box.w < minimum || box.h < minimum) {
          state.layout.clock = { ...state.layout.clock };
          applyBoxPx(state.layout.clock, box.x, box.y, Math.max(box.w, minimum), Math.max(box.h, minimum));
          layoutChanged = true;
        }
      }
      let movedPanelTitle = "";
      if (moveTarget) {
        movedPanelTitle = panelDisplayTitle(id);
        const panelBox = pxFromBox(state.layout[id]);
        const box = pxToGridFields(
          el.offsetLeft, el.offsetTop,
          Math.max(el.offsetWidth, panelBox.w), Math.max(el.offsetHeight, panelBox.h)
        );
        transferStarted = true;
        const transfer = await window.edex.transferWidget(moveTarget.id, {
          type: "panel",
          id,
          data: { panelId: id, box: { ...state.layout[id] } },
          ...box
        }, { confirmReceipt: true });
        if (!transfer?.ok) {
          const reasonKeys = { invalidReceipt: "transferInvalidReceipt", targetClosed: "transferTargetClosed", timeout: "transferTimeout" };
          const reasonKey = reasonKeys[transfer?.reason];
          const message = (reasonKey && window.edexI18n?.t?.(`panelSetup.${reasonKey}`))
            || transfer?.message || window.edexI18n?.t?.("panelSetup.transferFailed") || "Verschieben auf den zweiten Monitor nicht möglich";
          const warning = window.edexI18n?.t?.("panelSetup.transferWarning") || "Bitte das Panel auf beiden Bildschirmen prüfen.";
          toast(transfer?.uncertain ? `${message}. ${warning}` : message);
          modal.dispatchEvent(new Event("edex:panel-setup-error"));
          return;
        }
        completedTransferId = String(transfer.transferId || "");
        moveTarget.warning = transfer.warning;
        delete state.layout[id];
        layoutChanged = true;
      }
      const result = await window.edex.saveSettings({
        ...patch,
        ...(layoutChanged ? { displayLayout: currentDisplayLayout() } : {})
      });
      if (!result?.settings) throw new Error(window.edexI18n?.t?.("panelSetup.saveFailed") || "Panel-Einstellungen konnten nicht gespeichert werden.");
      state.settings = result.settings;
      if (id === "taskdock" && state.presetTaskDockFixed && patch.taskDockAutoGrow) {
        state.presetTaskDockFixed = false; persistLayout().catch(error => toast(error.message));
      }
      if (id === "hwinfo") window.edexHardwareDashboard?.configure?.(state.settings.hardwareDashboard);
      // The source is already durable. Never cancel the target after this point.
      committed = true;
      if (completedTransferId) {
        await window.edex.markWidgetTransferSourceCommitted?.(completedTransferId);
        await window.edex.completeWidgetTransfer?.(completedTransferId);
      }
      if (discordAccess && !moveTarget && !await applyDiscordAccess()) return;
      modal.dispatchEvent(new Event("edex:panel-setup-saved"));
      modal.remove();
      rebuildWorkspace();
      const notices = [];
      if (moveTarget) {
        const message = window.edexI18n?.t?.("panelSetup.moved", { name: movedPanelTitle, display: moveTarget.label })
          || `„${movedPanelTitle}“ zu ${moveTarget.label} verschoben`;
        notices.push(message);
        if (moveTarget.warning) notices.push(moveTarget.warning);
      }
      if (result.warning) notices.push(result.warning);
      if (notices.length) toast(notices.join(" "));
    } catch (error) {
      if (!committed && completedTransferId) {
        try {
          await window.edex.cancelWidgetTransfer?.(completedTransferId);
        } catch (cancelError) {
          console.error("Could not roll back the transferred panel on the target display:", cancelError);
        }
      }
      if (committed) {
        console.error("Panel setup was saved, but the workspace could not be refreshed:", error);
        toast(window.edexI18n?.t?.("panelSetup.refreshFailed") || "Panel gespeichert, aber die Anzeige konnte nicht aktualisiert werden.");
      } else {
        modal.dispatchEvent(new Event("edex:panel-setup-error"));
        const message = error?.message || window.edexI18n?.t?.("panelSetup.saveFailed") || "Panel-Einstellungen konnten nicht gespeichert werden";
        const warning = window.edexI18n?.t?.("panelSetup.transferWarning") || "Bitte das Panel auf beiden Bildschirmen prüfen.";
        toast(transferStarted ? `${message}. ${warning}` : message);
      }
    } finally {
      if (!committed) {
        if (previousLayout) state.layout[id] = previousLayout;
        else delete state.layout[id];
        if (pathCard && previousPathAppearance) Object.assign(pathCard, previousPathAppearance);
        Object.assign(state, previousDesktop);
        if (el && previousStyle) Object.assign(el.style, previousStyle);
      }
      saving = false;
      modal.inert = wasInert;
      saveButton.disabled = false;
      if (closeButton) closeButton.disabled = false;
    }
  });
  return modal;
}

function bindCardTools(el, getItems) {
  el.querySelectorAll('[data-card-act="minimize"]').forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => event.stopPropagation());
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      exitEdgePanelFocus();
      const cardId = el.id || "";
      if (cardId === "card_desktop") {
        minimizeContainer("desktop", "desktop");
      } else if (cardId.startsWith("path_")) {
        minimizeContainer("path", cardId.slice(5));
      } else if (cardId.startsWith("card_")) {
        minimizeContainer("panel", cardId.slice(5));
      }
    });
  });
  el.querySelectorAll('[data-card-act="snap"]').forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => event.stopPropagation());
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const panelId = el.dataset.panelId;
      if (panelId && isEdgeZonePanel(panelId)) {
        enterEdgePanelFocus(panelId);
        return;
      }
      const snapItems = getItems().filter((item) => item.label && /^(1\/2|1\/3|1\/4) /.test(item.label));
      openSnapLayoutPicker(btn, snapItems, { el });
    });
  });
  el.querySelectorAll('[data-card-act="settings"]').forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => event.stopPropagation());
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      exitEdgePanelFocus();
      openPanelSetup(el);
    });
  });
  el.querySelectorAll('[data-card-act="more"]').forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => event.stopPropagation());
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      exitEdgePanelFocus();
      openCardMenu(btn, getItems());
    });
  });
  el.addEventListener("contextmenu", (event) => {
    if (event.target.closest(".path-stage, #desktop-stage, #shortcuts-stage, .desk-icon, .fs-row, .drives-stage, .drive-row")) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  });
}

function applyCardBg(el, color) {
  if (!el) return;
  const value = colorToFill(color);
  el.classList.toggle("has-custom-bg", Boolean(value));
  if (!value) {
    el.style.removeProperty("--card-bg");
    el.style.removeProperty("background");
    el.style.removeProperty("background-color");
    el.querySelectorAll(".card-title, .card-body, .path-stage, #desktop-stage").forEach((node) => {
      node.style.removeProperty("background");
      node.style.removeProperty("background-color");
    });
    return;
  }
  el.style.setProperty("--card-bg", value);
  el.style.background = value;
  el.style.backgroundColor = value;
  el.querySelectorAll(":scope > .card-title, :scope > .card-body").forEach((node) => {
    node.style.background = value;
    node.style.backgroundColor = value;
  });
}

function colorToFill(color) {
  if (color == null || color === false) return "";
  const s = String(color).trim();
  if (!s || s === "transparent" || s === "none") return "";
  const rgba = s.match(/^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/i);
  if (rgba) {
    return `rgba(${Math.round(Number(rgba[1]))}, ${Math.round(Number(rgba[2]))}, ${Math.round(Number(rgba[3]))}, ${Number(rgba[4])})`;
  }
  const rgb = s.match(/^rgb\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/i);
  if (rgb) {
    return `rgb(${Math.round(Number(rgb[1]))}, ${Math.round(Number(rgb[2]))}, ${Math.round(Number(rgb[3]))})`;
  }
  const hex = s.replace("#", "");
  if (hex.length === 3) {
    const r = hex[0] + hex[0];
    const g = hex[1] + hex[1];
    const b = hex[2] + hex[2];
    return `#${r}${g}${b}`;
  }
  if (hex.length === 6 || hex.length === 8) return `#${hex.slice(0, 6)}`;
  const parsed = parseLedColor(s);
  if (parsed) return rgbToHex(parsed.r, parsed.g, parsed.b);
  return s;
}

function rgbToHex(r, g, b) {
  const h = (n) => Math.max(0, Math.min(255, Number(n) || 0)).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function themeColorSwatches() {
  const colors = state.theme?.colors || {};
  const term = state.theme?.terminal || {};
  const globe = state.theme?.globe || {};
  const accent = rgbToHex(colors.r, colors.g, colors.b);
  const list = [
    { label: "Theme-Farbe", color: accent },
    { label: "Theme-Farbe 55%", color: `rgba(${Number(colors.r) || 170}, ${Number(colors.g) || 207}, ${Number(colors.b) || 209}, 0.55)` },
    { label: "Dunkler Hintergrund", color: colors.light_black || "#05080d" },
    { label: "Schwarz", color: colors.black || "#000000" },
    { label: "Grau", color: colors.grey || "#262828" },
    { label: "Terminal-Vordergrund", color: term.foreground },
    { label: "Terminal-Hintergrund", color: term.background },
    { label: "Globus", color: globe.base },
    { label: "Markierung", color: globe.marker },
    { label: "Rot", color: "#ff3c3c" },
    { label: "Gelb", color: "#ffd23c" }
  ].filter((item) => item.color);
  const seen = new Set();
  return list.filter((item) => {
    const key = String(item.color).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function bindFileDrop(el, getDest, onDone) {
  el.addEventListener("dragover", (event) => {
    if (![...event.dataTransfer.types].includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    el.classList.add("drop-target");
  });
  el.addEventListener("dragleave", (event) => {
    if (!el.contains(event.relatedTarget)) el.classList.remove("drop-target");
  });
  el.addEventListener("drop", async (event) => {
    event.preventDefault();
    el.classList.remove("drop-target");
    const dest = getDest?.();
    const files = [...(event.dataTransfer.files || [])]
      .map((f) => window.edex.pathForFile?.(f) || f.path)
      .filter(Boolean);
    if (!dest || !files.length) {
      toast("此容器無法接收檔案");
      return;
    }
    try {
      const result = await window.edex.importFiles(dest, files);
      toast(`已加入 ${result.count} 個項目`);
      // Refresh immediately so dropped files appear without waiting on a slow full scan.
      await onDone?.(result);
    } catch (err) {
      toast(err.message || "加入失敗");
    }
  });
}

function closePanel(id) {
  if (edgeFocusSession?.id === id) exitEdgePanelFocus();
  if (id === "cockpit") {
    state.cockpitDispose?.();
    if (state.cockpitRaf) cancelAnimationFrame(state.cockpitRaf);
    if (state.cockpitMatrixTimer) clearInterval(state.cockpitMatrixTimer);
    state.cockpitRaf = null;
    state.cockpitMatrixTimer = null;
  }
  if (id === "cassette" && state.cassetteRaf) {
    cancelAnimationFrame(state.cassetteRaf);
    state.cassetteRaf = null;
  }
  if (id === "ddj") {
    state.ddjDispose?.();
    if (state.ddjRaf) cancelAnimationFrame(state.ddjRaf);
    state.ddjRaf = null;
    try { state.ddjResizeObs?.disconnect?.(); } catch { /* ignore */ }
    state.ddjResizeObs = null;
  }
  if (id === "cpuRail") {
    if (state.cpuRailRaf) {
      cancelAnimationFrame(state.cpuRailRaf);
      state.cpuRailRaf = null;
    }
    if (state.cpuRailTimer) {
      clearInterval(state.cpuRailTimer);
      state.cpuRailTimer = null;
    }
    try { state.cpuRailResizeObs?.disconnect?.(); } catch { /* ignore */ }
    state.cpuRailResizeObs = null;
    if (state.cpuRailResizeHandler) {
      window.removeEventListener("resize", state.cpuRailResizeHandler);
      state.cpuRailResizeHandler = null;
    }
    if (state.cpuRailVisHandler) {
      document.removeEventListener("visibilitychange", state.cpuRailVisHandler);
      state.cpuRailVisHandler = null;
    }
    if (window.cpuRailPanel) {
      window.cpuRailPanel.setEffects = () => {};
      window.cpuRailPanel.refresh = () => {};
    }
  }
  if (id === "dock") {
    window.dockPanel?.unbind?.(state);
    state.displayDockEnabled = false;
    if (state.primary) {
      state.settings = { ...state.settings, dockEnabled: false };
      window.edex?.saveSettings?.({ dockEnabled: false }).catch?.(() => {});
    }
  }
  delete state.layout[id];
  document.querySelectorAll(`#card_${id}, [data-panel-id="${id}"], [data-surface-parking="${id}"]`).forEach((el) => el.remove());
  window.edexSurfaces?.refresh?.();
  // Closing a panel affects this monitor only. Other monitors can show the same panel type.
  Promise.resolve(persistLayout()).catch(error => toast(error.message));
  toast(`已關閉「${PANEL_META[id]?.title || id}」`);
}

function minimizeContainer(kind, id) {
  if (kind === "panel") {
    if (!state.layout[id] || id === "dock") return;
    if (!dockEnabled()) {
      toast("Das Panel-Dock ist deaktiviert.");
      return;
    }
    state.layout[id] = { ...state.layout[id], minimized: true };
  } else if (kind === "desktop") {
    if (!state.desktopStage) return;
    state.desktopStage = { ...state.desktopStage, minimized: true };
  } else if (kind === "path") {
    const card = state.pathCards.find((item) => item.id === id);
    if (!card) return;
    card.minimized = true;
  } else {
    return;
  }
  persistLayout();
  rebuildWorkspace();
  const label = kind === "panel" ? PANEL_META[id]?.title : kind === "desktop" ? "系統桌面" : pathTitle(state.pathCards.find((item) => item.id === id), 0);
  toast(`已最小化「${label || id}」`);
}

function closeDesktopCard() {
  state.desktopEnabled = false;
  const card = document.getElementById("card_desktop");
  if (card) {
    hideFileNameFocus(card);
    card.remove();
  }
  persistLayout();
  toast("已關閉桌面容器");
}

/** Reopen the picker only after the folder chooser returns. */
let keepAddPicker = false;

function closeAddPicker() {
  keepAddPicker = false;
  document.getElementById("addPickerModal")?.remove();
  if (state.dockEmbed?.hwnd) {
    Promise.resolve(window.edex?.embedSetVisible?.({ hwnd: state.dockEmbed.hwnd, pid: state.dockEmbed.pid, visible: true })).catch(() => {});
  }
}

function ensureDesktopCard() {
  if (!state.primary) {
    toast("系統桌面僅能顯示在主顯示器");
    return;
  }
  if (state.desktopEnabled !== false) {
    toast("桌面容器已存在");
    return;
  }
  closeAddPicker();
  state.desktopEnabled = true;
  state.desktopStage = findEmptyBox(state.desktopStage || defaultDesktop(), { desktop: true });
  persistLayout();
  rebuildWorkspace();
  toast("Desktop-Container hinzugefügt");
}

function dockEnabled() {
  return state.displayDockEnabled == null
    ? state.settings?.dockEnabled !== false
    : state.displayDockEnabled;
}

function syncDockLayout(enabled, addTaskPanel = true, manageRuntime = true) {
  if (!PANEL_META.dock) {
    if (state.layout.dock) delete state.layout.dock;
    if (manageRuntime) window.dockPanel?.unbind?.(state);
    return;
  }
  if (enabled) {
    if (!state.layout.dock) {
      state.layout.dock = { ...PANEL_META.dock.box, locked: true };
    } else {
      state.layout.dock = { ...state.layout.dock, locked: true };
    }
    if (addTaskPanel && !state.layout.taskdock) state.layout.taskdock = { ...PANEL_META.taskdock.box };
  } else if (state.layout.dock) {
    delete state.layout.dock;
    delete state.layout.taskdock;
    for (const [id, box] of Object.entries(state.layout)) {
      if (id !== "dock" && id !== "taskdock" && box?.minimized) {
        state.layout[id] = { ...box, minimized: false };
      }
    }
    if (state.desktopStage?.minimized) {
      state.desktopStage = { ...state.desktopStage, minimized: false };
    }
    for (const card of state.pathCards || []) {
      if (card.minimized) card.minimized = false;
    }
    if (manageRuntime) window.dockPanel?.unbind?.(state);
  }
}

async function setDockEnabled(on, { rebuild = true } = {}) {
  const enabled = Boolean(on);
  state.displayDockEnabled = enabled;
  if (state.primary) state.settings = { ...state.settings, dockEnabled: enabled };
  syncDockLayout(enabled);
  try {
    if (state.primary) await window.edex.saveSettings({ dockEnabled: enabled });
  } catch {
    // keep local
  }
  await persistLayout();
  if (rebuild) rebuildWorkspace();
  const key = enabled ? (state.displayDockSettings?.position === "top" ? "dockTopEnabled" : "dockBottomEnabled") : "dockDisabled";
  const fallback = enabled ? `${state.displayDockSettings?.position === "top" ? "Oberes" : "Unteres"} Dock aktiviert` : "Dock deaktiviert";
  toast(window.edexI18n?.t?.(`panelSetup.${key}`) || fallback);
}

async function addPanel(id) {
  if (!PANEL_META[id] || !panelEnabled(id)) return;
  if (id === "dock") {
    await setDockEnabled(true);
    return;
  }
  if (state.layout[id]) {
    toast(window.edexI18n?.t?.("panelSetup.alreadyExists") || "Dieses Panel ist auf diesem Bildschirm bereits vorhanden.");
    return;
  }
  closeAddPicker();
  const selected = await choosePanelPlacement(id, window.edexMonitorLayout.normalizeBox({ ...PANEL_META[id].box }, state.settings));
  if (!selected) {
    toast(window.edexI18n?.t?.("liveGrid.placeCancelled") || "Panel wurde nicht hinzugefügt.");
    return;
  }
  const placed = findEmptyBox(selected, { panelId: id }, { strict: true })
    || findEmptyBox(
      { ...selected, gx: 0, gy: 0, gw: 2, gh: 2 },
      { panelId: id },
      { strict: true }
    );
  if (!placed) {
    toast(window.edexI18n?.t?.("panelSetup.noSpace") || "Kein ausreichender Platz für dieses Panel.");
    return;
  }
  if (!panelEnabled(id)) return;
  if (state.layout[id]) {
    toast(window.edexI18n?.t?.("panelSetup.alreadyExists") || "Dieses Panel ist auf diesem Bildschirm bereits vorhanden.");
    return;
  }
  state.layout[id] = placed;
  try {
    await persistLayout();
  } catch (error) {
    delete state.layout[id];
    toast(error?.message || window.edexI18n?.t?.("panelSetup.addFailed") || "Panel konnte nicht gespeichert werden");
    return;
  }
  rebuildWorkspace();
  const title = window.edexI18n?.translateDynamic?.(PANEL_META[id].title) || PANEL_META[id].title;
  toast(window.edexI18n?.t?.("panelSetup.added", { name: title }) || `Panel „${title}“ hinzugefügt`);
  // A tour is offered only after the panel was successfully saved and rendered.
  // The seen flag is per panel type and is shared across displays.
  const tours = state.settings?.panelTours || { seen: {}, disabled: {}, commonSeen: false };
  if (!tours.seen?.[id] && !tours.disabled?.[id] && state.settings?.firstRun?.completed !== false) {
    // Zone basics are presented only once across every panel type.
    const includeCommon = tours.commonSeen !== true;
    try {
      const started = startPanelTour(id, { includeCommon });
      if (started) {
        const updated = {
          ...tours,
          seen: { ...tours.seen, [id]: true },
          disabled: { ...tours.disabled },
          commonSeen: true,
          desktopSeen: tours.desktopSeen === true
        };
        const result = await window.edex.saveSettings({ panelTours: updated });
        state.settings = result.settings || { ...state.settings, panelTours: updated };
      }
    } catch (error) {
      // Optional help must never prevent adding a panel.
      console.warn("Panel introduction could not be recorded:", error);
    }
  }

}

function createNavigationAccordion(navigation) {
  let expandedGroup = null;
  const setExpandedGroup = (target) => {
    expandedGroup = target;
    navigation.querySelectorAll(".settings-navigation-group").forEach((group) => {
      const expanded = group === target;
      group.querySelector(".settings-category").setAttribute("aria-expanded", String(expanded));
      group.querySelector(".settings-navigation-children").hidden = !expanded;
    });
  };
  return {
    get expandedGroup() { return expandedGroup; },
    setExpandedGroup,
    toggleGroup: (group) => setExpandedGroup(expandedGroup === group ? null : group)
  };
}

function bindNavigationSearch({ search, feedback, entries, accordion, activate, searchText, noResultsKey, noResultsFallback, isAvailable = () => true }) {
  const groups = new Set(entries.map(entry => entry.group));
  const activeEntry = () => entries.find(({ button }) => button.getAttribute("aria-current") === "true");
  let matches = [];

  const filter = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const visibleGroups = new Set();
    matches = entries.filter(entry => {
      const visible = isAvailable(entry) && (!query || searchText(entry).toLocaleLowerCase().includes(query));
      entry.button.hidden = !visible;
      if (visible) visibleGroups.add(entry.group);
      return visible;
    });
    for (const group of groups) group.hidden = !visibleGroups.has(group);

    feedback.hidden = !query;
    feedback.textContent = !query ? "" : matches.length
      ? window.edexI18n?.t?.("settings.ux.searchMatches", { count: matches.length }) || `Treffer: ${matches.length}`
      : window.edexI18n?.t?.(noResultsKey) || noResultsFallback;

    const active = activeEntry();
    if (query && active?.button.hidden && matches.length) {
      activate(matches[0]);
    } else if (!query || !accordion.expandedGroup || accordion.expandedGroup.hidden) {
      accordion.setExpandedGroup(active && !active.button.hidden ? active.group : null);
    }
  };

  search.addEventListener("input", filter);
  search.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && search.value) {
      event.preventDefault();
      event.stopPropagation();
      search.value = "";
      filter();
    } else if (event.key === "Enter" && search.value.trim() && matches.length) {
      event.preventDefault();
      const active = activeEntry();
      const target = matches.includes(active) ? active : matches[0];
      activate(target);
      target.button.focus();
    }
  });
  return filter;
}

function attachSettingsWheelScroll(main) {
  if (!main) return;
  const children = [...main.children];
  const header = children.find(element => element.classList.contains("settings-view-header"));
  const content = children.find(element => element.classList.contains("settings-view-body"));
  const preview = children.find(element => element.classList.contains("settings-layout-preview"));
  if (!content) return;

  const canScroll = (element, delta) => element?.clientHeight > 0 && (
    delta < 0 ? element.scrollTop > 0.5 : element.scrollHeight - element.clientHeight - element.scrollTop > 0.5
  );
  const onWheel = (event) => {
    const { deltaMode, deltaX, deltaY } = event;
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.shiftKey ||
        !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return;

    // Let a zoomed preview or a scrollable preview card consume its own wheel input first.
    for (let element = event.target; element; element = element.parentElement) {
      if (canScroll(element, deltaY) && /^(auto|scroll)$/.test(getComputedStyle(element).overflowY)) return;
      if (element === event.currentTarget) break;
    }

    const destination = content.clientHeight ? content : preview;
    if (!canScroll(destination, deltaY)) return;
    const lineHeight = deltaMode === 1 ? (parseFloat(getComputedStyle(destination).lineHeight) || 16) : 1;
    const unit = deltaMode === 2 ? destination.clientHeight : lineHeight;
    event.preventDefault();
    destination.scrollBy({ top: deltaY * unit, behavior: "instant" });
  };
  header?.addEventListener("wheel", onWheel, { passive: false });
  preview?.addEventListener("wheel", onWheel, { passive: false });
}

function setupAddPickerNavigation(modal, initialPage, onPageChange) {
  attachSettingsWheelScroll(modal.querySelector(".settings-main"));
  const navigation = modal.querySelector("[data-picker-navigation]");
  const search = modal.querySelector("#add-picker-search");
  const feedback = modal.querySelector(".settings-search-feedback");
  const breadcrumb = modal.querySelector("[data-picker-breadcrumb]");
  const title = modal.querySelector("[data-picker-title]");
  const viewBody = modal.querySelector(".settings-view-body");
  const pages = new Map([...modal.querySelectorAll("[data-picker-page]")]
    .map((page) => [page.dataset.pickerPage, page]));
  const groups = [...navigation.querySelectorAll(".settings-navigation-group")];
  const entries = [...navigation.querySelectorAll("[data-picker-nav]")].map((button) => {
    const page = pages.get(button.dataset.pickerNav);
    if (!page) throw new Error(`Missing add picker page: ${button.dataset.pickerNav}`);
    return { button, page, group: button.closest(".settings-navigation-group") };
  });
  const accordion = createNavigationAccordion(navigation);
  const activate = (entry) => {
    accordion.setExpandedGroup(entry.group);
    entries.forEach((item) => {
      const active = item === entry;
      item.button.classList.toggle("active", active);
      item.button.setAttribute("aria-current", String(active));
      item.page.hidden = !active;
    });
    const categoryLabel = entry.group.querySelector(".settings-category-label");
    breadcrumb.textContent = categoryLabel.textContent;
    breadcrumb.dataset.i18n = categoryLabel.dataset.i18n;
    title.textContent = entry.button.textContent.trim();
    title.dataset.i18n = entry.button.dataset.i18n;
    viewBody.scrollTop = 0;
    onPageChange?.(entry.page);
  };
  groups.forEach((group) => {
    group.querySelector(".settings-category").addEventListener("click", () => accordion.toggleGroup(group));
  });
  entries.forEach((entry) => entry.button.addEventListener("click", () => activate(entry)));
  bindNavigationSearch({
    search, feedback, entries, accordion, activate,
    searchText: ({ group, button, page }) =>
      `${group.querySelector(".settings-category-label").textContent} ${button.textContent} ${page.textContent}`,
    noResultsKey: "addPicker.noResults",
    noResultsFallback: "Keine passenden Bereiche gefunden."
  });
  const initialEntry = entries.find((entry) => entry.button.dataset.pickerNav === initialPage);
  if (!initialEntry) throw new Error(`Unknown add picker page: ${initialPage}`);
  activate(initialEntry);
}

function openAddPicker(focusPage = "regular") {
  document.getElementById("addPickerModal")?.remove();
  document.getElementById("addPicker")?.closest(".modal_popup")?.remove();
  keepAddPicker = true;
  if ((focusPage === "dock" || focusPage === "embed") && !panelEnabled("dock")) focusPage = "regular";
  // Dock is toggled separately — not listed as a placeable panel.
  const panelExistsOnDisplay = (id) => Boolean(
    state.layout[id] || document.getElementById(`card_${id}`)
  );
  const missing = Object.keys(PANEL_META).filter((id) => {
    if (id === "status" || id === "dock" || !panelEnabled(id) || panelExistsOnDisplay(id)) return false;
    return true;
  });
  const hasDisabledPanels = state.settings?.disabledPanels?.length > 0;
  const animatedPanelIds = ["coderain", "ddj", "cockpit", "cpuRail", "cassette"];
  const missingAnimated = animatedPanelIds.filter((id) => missing.includes(id));
  const missingRegular = missing.filter((id) => !animatedPanelIds.includes(id));
  const panelButtons = (ids) => ids.map((id) =>
    `<button type="button" class="add-picker-panel-button" data-add-panel="${id}" data-add-preview-panel="${id}"><span class="dock-item-icon add-picker-panel-icon dock-item-icon-${escapeHtml(dockIcon("panel", id))}" aria-hidden="true"></span><span class="add-picker-panel-label">${escapeHtml(panelDisplayTitle(id))}</span></button>`
  ).join("");
  const deskDisabled = !state.primary || state.desktopEnabled !== false;
  const dockOn = dockEnabled();
  const dockFrame = state.displayDockSettings?.frameStyle || state.settings?.dockFrameStyle || "rounded";
  const dockPosition = window.dockPanel?.dockPosition?.(state) || "bottom";
  const dockW = window.dockPanel?.dockWidth?.(state)
    ?? (Number(state.settings?.dockWidth) || 720);
  const dockH = window.dockPanel?.dockHeight?.(state)
    ?? (Number(state.settings?.dockHeight) || 72);
  const dockLabelColor = String(state.settings?.dockLabelColor || "theme");
  const taskbarIntegration = state.settings?.taskbarIntegrationEnabled === true;
  const taskDockAutoGrow = !state.presetTaskDockFixed && state.settings?.taskDockAutoGrow !== false;
  const taskDockMaxWidth = Number(state.settings?.taskDockMaxWidth) || 90;
  const taskDockTileSize = ["compact", "standard", "large"].includes(state.settings?.taskDockTileSize)
    ? state.settings.taskDockTileSize : "standard";
  const taskDockShowLabels = state.settings?.taskDockShowLabels !== false;
  const modal = document.createElement("div");
  modal.id = "addPickerModal";
  modal.className = "modal_popup info settings-modal add-picker-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-labelledby", "add-picker-dialog-title");
  const viewportWidth = window.innerWidth || document.documentElement?.clientWidth || 1;
  const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 1;
  const maxWidth = Math.max(320, viewportWidth - 32);
  const maxHeight = Math.max(360, viewportHeight - 48);
  const width = Math.min(Math.max(760, Math.round(Number(state.settings?.settingsModalWidth) || 1420)), Math.min(1600, maxWidth));
  const height = Math.min(Math.max(480, Math.round(Number(state.settings?.settingsModalHeight) || 736)), maxHeight);
  modal.style.setProperty("width", `${width}px`, "important");
  modal.style.setProperty("height", `${height}px`, "important");
  modal.style.setProperty("max-width", `${width}px`, "important");
  modal.style.setProperty("max-height", `${height}px`, "important");
  modal.style.setProperty("left", `${Math.max(8, (viewportWidth - width) / 2)}px`, "important");
  modal.style.setProperty("top", `${Math.max(8, (viewportHeight - height) / 2)}px`, "important");
  modal.style.setProperty("transform", "none", "important");
  modal.innerHTML = `
    <h1 id="add-picker-dialog-title" data-i18n="addPicker.title">Container hinzufügen</h1>
    <div id="addPicker" class="settings-workspace">
      <aside class="settings-sidebar">
        <label class="settings-search">
          <span class="sr-only" data-i18n="addPicker.search">Panels und Bereiche suchen …</span>
          <input type="search" id="add-picker-search" placeholder="Panels und Bereiche suchen …"
            aria-label="Panels und Bereiche suchen" data-i18n-placeholder="addPicker.search" data-i18n-aria-label="addPicker.search">
        </label>
        <p class="settings-search-feedback" role="status" hidden></p>
        <nav class="settings-navigation" data-picker-navigation aria-label="Panel-Kategorien" data-i18n-aria-label="addPicker.navigation">
          <section class="settings-navigation-group" data-picker-group="panels">
            <button type="button" class="settings-category" aria-expanded="false" aria-controls="add-picker-nav-panels">
              <span class="settings-category-icon" aria-hidden="true">▦</span>
              <span class="settings-category-label" data-i18n="addPicker.category.panels">Plugin-Panels</span>
              <span class="settings-category-caret" aria-hidden="true">›</span>
            </button>
            <div class="settings-navigation-children" id="add-picker-nav-panels" hidden>
              <button type="button" class="settings-submenu" data-picker-nav="regular" data-i18n="addPicker.nav.regular" aria-controls="add-picker-page-regular" aria-current="false">Standard-Panels</button>
              <button type="button" class="settings-submenu" data-picker-nav="animated" data-i18n="addPicker.animated" aria-controls="add-picker-page-animated" aria-current="false">Animierte Panels</button>
            </div>
          </section>
          ${panelEnabled("dock") ? `<section class="settings-navigation-group" data-picker-group="dock">
            <button type="button" class="settings-category" aria-expanded="false" aria-controls="add-picker-nav-dock">
              <span class="settings-category-icon" aria-hidden="true">▣</span>
              <span class="settings-category-label" data-i18n="addPicker.category.dock">Dock &amp; Fenster</span>
              <span class="settings-category-caret" aria-hidden="true">›</span>
            </button>
            <div class="settings-navigation-children" id="add-picker-nav-dock" hidden>
              <button type="button" class="settings-submenu" data-picker-nav="dock" data-i18n="addPicker.nav.dock" aria-controls="add-picker-page-dock" aria-current="false">Dock-Einstellungen</button>
              <button type="button" class="settings-submenu" data-picker-nav="embed" data-i18n="addPicker.nav.embed" aria-controls="add-picker-page-embed" aria-current="false">Fenstereinbettung</button>
            </div>
          </section>` : ""}
          <section class="settings-navigation-group" data-picker-group="other">
            <button type="button" class="settings-category" aria-expanded="false" aria-controls="add-picker-nav-other">
              <span class="settings-category-icon" aria-hidden="true">◉</span>
              <span class="settings-category-label" data-i18n="addPicker.category.other">Sonstige</span>
              <span class="settings-category-caret" aria-hidden="true">›</span>
            </button>
            <div class="settings-navigation-children" id="add-picker-nav-other" hidden>
              <button type="button" class="settings-submenu" data-picker-nav="containers" data-i18n="addPicker.nav.containers" aria-controls="add-picker-page-containers" aria-current="false">Desktop &amp; Ordner</button>
            </div>
          </section>
        </nav>
      </aside>
      <main class="settings-main">
        <header class="settings-view-header">
          <div class="settings-breadcrumb"><span data-i18n="addPicker.title">Container hinzufügen</span> / <span data-picker-breadcrumb></span></div>
          <h2 class="settings-view-title" data-picker-title tabindex="-1"></h2>
        </header>
        <div class="settings-view-body">
          <section class="settings-view-panel" id="add-picker-page-regular" data-picker-page="regular">
            ${state.primary ? "" : '<p class="settings-view-help" data-i18n="addPicker.secondary">Panels für diesen Bildschirm auswählen.</p>'}
            <div class="action-row">
              ${missingRegular.length ? panelButtons(missingRegular) : hasDisabledPanels
                ? '<span data-i18n="addPicker.activeEmpty">Keine weiteren aktiven Panels in diesem Bereich.</span>'
                : missing.length
                  ? '<span data-i18n="addPicker.standardEmpty">Alle Standard-Panels wurden bereits hinzugefügt.</span>'
                  : '<span data-i18n="addPicker.allEmpty">Alle Plugin-Panels wurden bereits hinzugefügt</span>'}
            </div>
          </section>
          <section class="settings-view-panel" id="add-picker-page-animated" data-picker-page="animated" hidden>
            ${state.primary ? "" : '<p class="settings-view-help" data-i18n="addPicker.secondary">Panels für diesen Bildschirm auswählen.</p>'}
            <div class="action-row">
              ${missingAnimated.length
                ? panelButtons(missingAnimated)
                : hasDisabledPanels
                  ? '<span data-i18n="addPicker.activeEmpty">Keine weiteren aktiven Panels in diesem Bereich.</span>'
                  : '<span data-i18n="addPicker.animatedEmpty">Alle animierten Panels wurden bereits hinzugefügt.</span>'}
            </div>
          </section>
          <section class="settings-view-panel" id="add-picker-page-dock" data-picker-page="dock" hidden>
            <div class="action-row" style="align-items:center;gap:0.8rem;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:0.45rem;cursor:pointer;">
                <input type="checkbox" id="toggle-dock" ${dockOn ? "checked" : ""}>
                <span class="dock-item-icon panel-title-icon dock-item-icon-dock" aria-hidden="true"></span>
                <span data-dock-label>${dockPosition === "top" ? "Oberes Dock (am oberen Bildschirmrand)" : "Unteres Dock (am unteren Bildschirmrand)"}</span>
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;opacity:${dockOn ? 1 : 0.45};">
                <span>Position</span>
                <select id="dock-position" ${dockOn ? "" : "disabled"}>
                  <option value="bottom" ${dockPosition === "bottom" ? "selected" : ""}>Unten</option>
                  <option value="top" ${dockPosition === "top" ? "selected" : ""}>Oben</option>
                </select>
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;opacity:${dockOn ? 1 : 0.45};">
                <span>Rahmen</span>
                <select id="dock-frame-style" ${dockOn ? "" : "disabled"}>
                  <option value="rounded" ${dockFrame === "rounded" ? "selected" : ""}>Abgerundet</option>
                  <option value="trapezoid" ${dockFrame === "trapezoid" ? "selected" : ""}>Trapez</option>
                  <option value="rect" ${dockFrame === "rect" ? "selected" : ""}>Rechteckig</option>
                </select>
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;opacity:${dockOn ? 1 : 0.45};">
                <span>Breite</span>
                <input id="dock-width" type="number" min="200" max="2400" step="10" value="${dockW}" ${dockOn ? "" : "disabled"} style="width:5.5rem;">
                <span>px</span>
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;opacity:${dockOn ? 1 : 0.45};">
                <span>Höhe</span>
                <input id="dock-height" type="number" min="40" max="160" step="2" value="${dockH}" ${dockOn ? "" : "disabled"} style="width:4.5rem;">
                <span>px</span>
              </label>
            </div>
            <div class="action-row dock-extended-settings" style="align-items:center;gap:0.8rem;flex-wrap:wrap;margin-top:1rem;">
              <label style="display:inline-flex;align-items:center;gap:0.35rem;">
                <input type="checkbox" id="dock-taskbar-integration" ${taskbarIntegration ? "checked" : ""}>
                <span>Windows-Taskbar-Integration</span>
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;">
                <span>Beschriftungsfarbe</span>
                <select id="dock-label-color-mode">
                  <option value="theme" ${dockLabelColor === "theme" ? "selected" : ""}>Theme-Farbe</option>
                  <option value="custom" ${dockLabelColor !== "theme" ? "selected" : ""}>Benutzerdefiniert</option>
                </select>
                <input id="dock-label-color" type="color" value="${dockLabelColor === "theme" ? "#00eaff" : escapeHtml(dockLabelColor)}" ${dockLabelColor === "theme" ? "disabled" : ""} title="Dock-Beschriftungsfarbe">
              </label>
            </div>
            ${panelEnabled("taskdock") ? `<h3 style="margin-top:1.2rem;">Task-Dock</h3>
            <div class="action-row" style="align-items:center;gap:0.8rem;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:0.35rem;"><input type="checkbox" id="dock-task-auto-grow" ${taskDockAutoGrow ? "checked" : ""}><span>Automatisch wachsen</span></label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;"><span>Maximale Breite</span><input id="dock-task-max-width" type="number" min="50" max="100" step="5" value="${taskDockMaxWidth}" style="width:4.5rem;"><span>%</span></label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;"><span>Kachelgröße</span><select id="dock-task-tile-size"><option value="compact" ${taskDockTileSize === "compact" ? "selected" : ""}>Kompakt</option><option value="standard" ${taskDockTileSize === "standard" ? "selected" : ""}>Standard</option><option value="large" ${taskDockTileSize === "large" ? "selected" : ""}>Groß</option></select></label>
              <label style="display:inline-flex;align-items:center;gap:0.35rem;"><input type="checkbox" id="dock-task-labels" ${taskDockShowLabels ? "checked" : ""}><span>Beschriftungen anzeigen</span></label>
            </div>` : ""}
          </section>
          <section class="settings-view-panel" id="add-picker-page-embed" data-picker-page="embed" hidden>
            <div class="embed-guide">
              <h3 data-i18n="addPicker.embedTitle">Fenster Schritt für Schritt andocken</h3>
              <ol>
                <li><strong>1</strong><span data-i18n="addPicker.embedStep1">Fenster laden und ein externes Fenster auswählen.</span></li>
                <li><strong>2</strong><span data-i18n="addPicker.embedStep2">Mit „Andocken“ in das eDEX-Dock übernehmen.</span></li>
                <li><strong>3</strong><span data-i18n="addPicker.embedStep3">Mit „Fokus“ aktivieren; das Fenster bleibt ein echtes Windows-Fenster.</span></li>
                <li><strong>4</strong><span data-i18n="addPicker.embedStep4">Mit „Freigeben“ wieder als normales Fenster lösen.</span></li>
              </ol>
              <p data-i18n="addPicker.embedWarning">Bitte keine sicherheitskritischen oder bereits maximierten Fenster einbetten. Bei Problemen zuerst „Freigeben“ wählen.</p>
            </div>
            <div class="action-row" style="align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <button type="button" id="embed-refresh" data-i18n="addPicker.embedRefresh">Fenster laden</button>
              <select id="embed-window" aria-label="Fenster auswählen" data-i18n-aria-label="addPicker.embedSelect" style="min-width:min(16rem, 100%);max-width:100%;">
                <option value="" data-i18n="addPicker.embedNone">Noch keine Fenster geladen</option>
              </select>
              <button type="button" id="embed-attach" data-i18n="addPicker.embedAttach">Andocken</button>
              <button type="button" id="embed-focus" data-i18n="addPicker.embedFocus" ${state.dockEmbed?.hwnd ? "" : "disabled"}>Fokus</button>
              <button type="button" id="embed-close" data-i18n="addPicker.embedClose" ${state.dockEmbed?.hwnd ? "" : "disabled"}>Fenster schließen</button>
              <button type="button" id="embed-release" data-i18n="addPicker.embedRelease">Freigeben</button>
            </div>
            <p id="embed-status" class="settings-view-help" role="status" data-i18n="addPicker.embedStatusIdle">Noch kein Fenster ausgewählt.</p>
          </section>
          <section class="settings-view-panel" id="add-picker-page-containers" data-picker-page="containers" hidden>
            <div class="action-row">
              ${state.primary
                ? `<button type="button" id="add-desktop" data-add-preview-kind="desktop" ${deskDisabled ? "disabled" : ""}>Desktop-Container</button>`
                : `<span style="opacity:.6">Systemdesktop nur auf dem Hauptbildschirm</span>`}
              <button type="button" id="add-path" data-add-preview-kind="path">Ordner-Panel</button>
            </div>
          </section>
        </div>
        <aside class="settings-layout-preview add-picker-live-preview">
          <div class="settings-preview-toolbar"><h3 data-i18n="addPicker.previewTitle">Beispielansicht</h3></div>
          <div class="add-picker-preview-stage" data-add-preview></div>
          <p class="settings-preview-status" data-i18n="addPicker.previewNote">Nur Vorschau – hinzugefügt wird erst beim Klick auf ein Panel.</p>
        </aside>
      </main>
    </div>
    <div class="settings-actions-footer">
      <span class="settings-save-status" data-i18n="addPicker.footer">Änderungen werden übernommen, sobald du sie hinzufügst. Du kannst sie hier zusätzlich speichern.</span>
      <button type="button" id="add-panel-types" data-i18n="settings.panelTypes.manage">Panel-Typen verwalten</button>
      <button type="button" id="add-save" class="primary-action" data-i18n="addPicker.save">Speichern und schließen</button>
      <button type="button" id="add-cancel" data-i18n="settings.close">Schließen</button>
    </div>
  `;
  document.body.appendChild(modal);
  if (state.dockEmbed?.hwnd) {
    Promise.resolve(window.edex?.embedSetVisible?.({ hwnd: state.dockEmbed.hwnd, pid: state.dockEmbed.pid, visible: false })).catch(() => {});
  }
  window.edexI18n?.translatePage?.(modal);
  const previewStage = modal.querySelector("[data-add-preview]");
  const previewNote = modal.querySelector('[data-i18n="addPicker.previewNote"]');
  const dockDraft = {
    enabled: dockOn,
    position: dockPosition,
    frame: dockFrame
  };
  const previewChoices = "[data-add-preview-panel]:not(:disabled), [data-add-preview-kind]:not(:disabled)";
  const previewText = (key, fallback) => window.edexI18n?.t?.(`addPicker.${key}`) || fallback;
  const previewHardwareSnapshot = {
    state: "ready",
    sensors: [
      { rootHardwareType: "Cpu", rootHardwareId: "cpu", rootHardwareName: "CPU", sensorType: "Load", sensorName: "CPU Total", value: 42 },
      { rootHardwareType: "Cpu", rootHardwareId: "cpu", rootHardwareName: "CPU", sensorType: "Temperature", sensorName: "CPU Package", value: 48 },
      { rootHardwareType: "GpuNvidia", rootHardwareId: "gpu", rootHardwareName: "GPU", sensorType: "Load", sensorName: "GPU Core", value: 27 },
      { rootHardwareType: "Memory", rootHardwareId: "memory", rootHardwareName: "RAM", sensorType: "Data", sensorName: "Memory Used", value: 8 },
      { rootHardwareType: "Memory", rootHardwareId: "memory", rootHardwareName: "RAM", sensorType: "Data", sensorName: "Memory Total", value: 16 }
    ],
    drives: [{ name: "C:", freeBytes: 240 * 1024 ** 3, totalBytes: 512 * 1024 ** 3 }],
    hwinfo: { status: "ready", readings: [] }
  };
  const previewMarkup = (id) => {
    const previewAsset = window.edexPanelCatalog?.PANEL_PREVIEW_ASSETS?.[id];
    if (previewAsset) {
      return `<img class="add-picker-preview-image" src="../assets/panel-previews/${escapeHtml(previewAsset)}" alt="" draggable="false">`;
    }
    if (id === "clock") {
      const matrix = buildLedMatrix(["12:34:56"]);
      const cols = matrix[0]?.length || 1;
      const cells = matrix.flat().map((on) => `<i class="${on ? "on" : ""}"></i>`).join("");
      return `<div class="add-picker-preview-clock" style="--preview-cols:${cols}">${cells}</div>`;
    }
    if (id === "desktop" || id === "path") {
      const icon = dockIcon(id, id);
      return `<div class="add-picker-preview-container"><span class="add-picker-preview-icon dock-item-icon dock-item-icon-${escapeHtml(icon)}" aria-hidden="true"></span><strong>${escapeHtml(id === "desktop" ? "Desktop-Container" : "Ordner-Panel")}</strong></div>`;
    }
    try {
      const body = panelBody(id).replace(/\sid="([^"]+)"/g, ' data-preview-id="$1"');
      if (body.trim()) return `<div class="add-picker-preview-panel-body">${body}</div>`;
    } catch {}
    const icon = dockIcon("panel", id);
    return `<span class="add-picker-preview-icon dock-item-icon dock-item-icon-${escapeHtml(icon)}" aria-hidden="true"></span>`;
  };
  const updatePreview = (button) => {
    if (previewNote) previewNote.hidden = !button;
    if (!button) {
      previewStage.innerHTML = `
        <div class="add-picker-preview-empty">
          <span class="dock-item-icon dock-item-icon-dock" aria-hidden="true"></span>
          <strong>${escapeHtml(previewText("previewEmpty", "Beispiele findest du unter Panels und Container."))}</strong>
          <small>${escapeHtml(previewText("previewHint", "Wähle links ein Panel, um seine Oberfläche zu sehen."))}</small>
        </div>`;
      return;
    }
    const id = button.dataset.addPreviewPanel || button.dataset.addPreviewKind;
    if (previewStage.firstElementChild?.dataset.previewPanel === id) return;
    const title = button.querySelector(".add-picker-panel-label")?.textContent?.trim() || button.textContent.trim();
    const icon = id === "desktop" || id === "path" ? dockIcon(id, id) : dockIcon("panel", id);
    previewStage.innerHTML = `
      <div class="add-picker-preview-card" data-preview-panel="${escapeHtml(id)}">
        <div class="add-picker-preview-card-title">
          <div class="add-picker-preview-card-title-main">
            <span class="dock-item-icon add-picker-preview-icon dock-item-icon-${escapeHtml(icon)}" aria-hidden="true"></span>
            <strong>${escapeHtml(title)}</strong>
          </div>
          <small>${escapeHtml(previewText("previewLive", "Live-Vorschau"))}</small>
        </div>
        <div class="add-picker-preview-body">${previewMarkup(id)}</div>
      </div>`;
    if (id === "hwinfo") {
      const body = previewStage.querySelector(".add-picker-preview-panel-body");
      try { window.edexHardwareDashboard?.render?.(body, previewHardwareSnapshot); } catch {}
    }
  };
  const updateEmbedPreview = () => {
    if (previewNote) previewNote.hidden = true;
    previewStage.innerHTML = `
      <div class="add-picker-preview-card add-picker-embed-preview">
        <div class="add-picker-preview-card-title"><strong>${escapeHtml(previewText("embedTitle", "Fenster einbetten"))}</strong></div>
        <div class="add-picker-preview-body">
          <div class="embed-preview-flow">
            <div class="embed-preview-host">BOCKIS<br><small>Dock / Panel</small></div>
            <span class="embed-preview-arrow">→</span>
            <div class="embed-preview-window">EXTERNES<br><small>Windows-Fenster</small></div>
          </div>
          <small class="embed-preview-caption">${escapeHtml(previewText("embedPreview", "Auswählen → Andocken → Fokus"))}</small>
        </div>
      </div>`;
  };
  const updateDockPreview = () => {
    if (previewNote) previewNote.hidden = true;
    previewStage.innerHTML = `
      <div class="add-picker-preview-card add-picker-dock-preview" data-preview-panel="dock">
        <div class="add-picker-preview-card-title">
          <div class="add-picker-preview-card-title-main">
            <span class="dock-item-icon add-picker-preview-icon dock-item-icon-dock" aria-hidden="true"></span>
            <strong>Dock</strong>
          </div>
          <small>${dockDraft.enabled ? "LIVE-VORSCHAU" : "DEAKTIVIERT"}</small>
        </div>
        <div class="add-picker-preview-body">
          <div class="add-picker-preview-dock-surface ${escapeHtml(dockDraft.frame)} ${dockDraft.position === "top" ? "top" : "bottom"}">
            <span class="dock-item-icon dock-item-icon-clock" aria-hidden="true"></span>
            <span class="dock-item-icon dock-item-icon-cpu" aria-hidden="true"></span>
            <span class="dock-item-icon dock-item-icon-ram" aria-hidden="true"></span>
            <span class="dock-item-icon dock-item-icon-terminal" aria-hidden="true"></span>
          </div>
        </div>
      </div>`;
  };
  modal.querySelectorAll(previewChoices).forEach((button) => {
    const update = () => {
      if (!button.closest("[data-picker-page]")?.hidden) updatePreview(button);
    };
    button.addEventListener("mouseenter", update);
    button.addEventListener("focus", update);
  });
  setupAddPickerNavigation(modal, focusPage, (page) => {
    const choice = page.querySelector(previewChoices);
    if (choice) updatePreview(choice);
    else if (page.dataset.pickerPage === "dock") updateDockPreview();
    else if (page.dataset.pickerPage === "embed") updateEmbedPreview();
    else updatePreview();
  });
  placeCentered(modal, { width: Math.min(1120, window.innerWidth * 0.9) });
  modal.querySelector("#add-cancel").onclick = () => {
    closeAddPicker();
  };
  modal.querySelector("#add-panel-types")?.addEventListener("click", () => {
    closeAddPicker();
    openSettings("panels");
  });
  modal.querySelector("#add-save")?.addEventListener("click", async () => {
    const saveButton = modal.querySelector("#add-save");
    const status = modal.querySelector(".settings-save-status");
    if (saveButton) saveButton.disabled = true;
    try {
      const dockEnabledChanged = dockDraft.enabled !== dockEnabled();
      const dockAppearanceChanged = dockDraft.enabled && (dockDraft.frame !== dockFrame || dockDraft.position !== dockPosition);
      if (dockEnabledChanged) {
        await setDockEnabled(dockDraft.enabled, { rebuild: false });
      }
      if (dockAppearanceChanged) {
        state.displayDockSettings = {
          ...state.displayDockSettings,
          frameStyle: dockDraft.frame,
          position: dockDraft.position
        };
        state.settings = {
          ...state.settings,
          dockFrameStyle: dockDraft.frame,
          dockPosition: dockDraft.position
        };
        await window.edex?.saveSettings?.({
          dockFrameStyle: dockDraft.frame,
          dockPosition: dockDraft.position
        });
      }
      await persistLayout();
      if (status) status.textContent = "Änderungen wurden gespeichert.";
      toast("Änderungen gespeichert");
      closeAddPicker();
      if (dockEnabledChanged || dockAppearanceChanged) rebuildWorkspace();
    } catch (error) {
      if (saveButton) saveButton.disabled = false;
      if (status) status.textContent = "Speichern fehlgeschlagen. Bitte erneut versuchen.";
      console.warn("Add-Picker-Layout konnte nicht gespeichert werden:", error);
      toast("Speichern fehlgeschlagen");
    }
  });
  modal.querySelector("#toggle-dock")?.addEventListener("change", (event) => {
    dockDraft.enabled = event.target.checked;
    updateDockPreview();
    for (const selector of ["#dock-position", "#dock-frame-style", "#dock-width", "#dock-height"]) {
      const control = modal.querySelector(selector);
      if (control) control.disabled = !event.target.checked;
    }
  });
  modal.querySelector("#dock-position")?.addEventListener("change", (event) => {
    const next = event.target.value === "top" ? "top" : "bottom";
    dockDraft.position = next;
    updateDockPreview();
    const label = modal.querySelector("[data-dock-label]");
    if (label) label.textContent = next === "top" ? "Oberes Dock (am oberen Bildschirmrand)" : "Unteres Dock (am unteren Bildschirmrand)";
  });
  modal.querySelector("#dock-frame-style")?.addEventListener("change", (event) => {
    dockDraft.frame = ["rounded", "trapezoid", "rect"].includes(event.target.value) ? event.target.value : "rounded";
    updateDockPreview();
  });
  const applyDockSizeFromInputs = () => {
    const wEl = modal.querySelector("#dock-width");
    const hEl = modal.querySelector("#dock-height");
    window.dockPanel?.setSize?.(state, {
      width: Number(wEl?.value),
      height: Number(hEl?.value)
    });
    persistLayout().catch(error => toast(error.message));
  };
  modal.querySelector("#dock-width")?.addEventListener("change", applyDockSizeFromInputs);
  modal.querySelector("#dock-height")?.addEventListener("change", applyDockSizeFromInputs);
  const saveDockSettings = (patch) => {
    state.settings = { ...state.settings, ...patch };
    window.edex?.saveSettings?.(patch).catch?.(() => {});
  };
  modal.querySelector("#dock-taskbar-integration")?.addEventListener("change", (event) => {
    const enabled = Boolean(event.target.checked);
    saveDockSettings({ taskbarIntegrationEnabled: enabled });
    if (enabled) ensureLiveTaskDockVisible();
    else renderTaskDockItems();
  });
  const labelMode = modal.querySelector("#dock-label-color-mode");
  const labelColor = modal.querySelector("#dock-label-color");
  const updateLabelColorState = () => {
    if (labelColor) labelColor.disabled = labelMode?.value !== "custom";
  };
  labelMode?.addEventListener("change", () => {
    updateLabelColorState();
    const value = labelMode.value === "custom" && /^#[0-9a-f]{6}$/i.test(labelColor?.value || "")
      ? labelColor.value.toLowerCase() : "theme";
    saveDockSettings({ dockLabelColor: value });
    window.dockPanel?.refresh?.(state);
  });
  labelColor?.addEventListener("input", () => {
    if (labelMode?.value !== "custom" || !/^#[0-9a-f]{6}$/i.test(labelColor.value)) return;
    saveDockSettings({ dockLabelColor: labelColor.value.toLowerCase() });
    window.dockPanel?.refresh?.(state);
  });
  const saveTaskDockSettings = (event) => {
    if (event?.target?.id === "dock-task-auto-grow") { state.presetTaskDockFixed = false; persistLayout(); }
    const patch = {
      taskDockAutoGrow: Boolean(modal.querySelector("#dock-task-auto-grow")?.checked),
      taskDockMaxWidth: Math.max(50, Math.min(100, Math.round(Number(modal.querySelector("#dock-task-max-width")?.value) || 90))),
      taskDockTileSize: ["compact", "standard", "large"].includes(modal.querySelector("#dock-task-tile-size")?.value)
        ? modal.querySelector("#dock-task-tile-size").value : "standard",
      taskDockShowLabels: Boolean(modal.querySelector("#dock-task-labels")?.checked)
    };
    saveDockSettings(patch);
    renderTaskDockItems();
  };
  ["#dock-task-auto-grow", "#dock-task-max-width", "#dock-task-tile-size", "#dock-task-labels"]
    .forEach((selector) => modal.querySelector(selector)?.addEventListener("change", saveTaskDockSettings));
  const embedSelect = modal.querySelector("#embed-window");
  const embedStatus = modal.querySelector("#embed-status");
  const setEmbedStatus = (key, fallback) => {
    if (embedStatus) embedStatus.textContent = previewText(key, fallback);
  };
  const updateEmbedActions = () => {
    const attached = Boolean(state.dockEmbed?.hwnd);
    ["#embed-focus", "#embed-close"].forEach((selector) => {
      const button = modal.querySelector(selector);
      if (button) button.disabled = !attached;
    });
  };
  const refreshEmbedWindows = async () => {
    if (!embedSelect) return;
    embedSelect.replaceChildren(new Option(previewText("embedLoading", "Fenster werden geladen …"), ""));
    try {
      const result = await window.edex?.listEmbedWindows?.();
      embedSelect.replaceChildren();
      for (const item of result?.items || []) {
        const option = new Option(`${item.title} (${item.process || "unbekannt"})`, item.hwnd);
        option.dataset.pid = String(item.pid || 0);
        embedSelect.append(option);
      }
      if (!embedSelect.options.length) embedSelect.append(new Option(previewText("embedNone", "Keine Fenster gefunden"), ""));
      setEmbedStatus(embedSelect.options.length
        ? "embedStatusLoaded"
        : "embedStatusEmpty", embedSelect.options.length
        ? "Fenster geladen – jetzt auswählen."
        : "Keine passenden Fenster gefunden.");
    } catch {
      embedSelect.replaceChildren(new Option(previewText("embedUnavailable", "Fensterliste nicht verfügbar"), ""));
      setEmbedStatus("embedStatusError", "Fensterliste konnte nicht geladen werden.");
    }
  };
  modal.querySelector("#embed-refresh")?.addEventListener("click", refreshEmbedWindows);
  modal.querySelector("#embed-attach")?.addEventListener("click", async () => {
    const option = embedSelect?.selectedOptions?.[0];
    const bounds = window.dockPanel?.embedBounds?.();
    if (!option?.value || !bounds) return toast("Bitte zuerst ein Fenster laden und auswählen");
    if (state.dockEmbed?.hwnd) await window.edex?.embedRelease?.({ hwnd: state.dockEmbed.hwnd });
    try {
      const result = await window.edex.embedAttach({
        hwnd: option.value,
        pid: Number(option.dataset.pid) || 0,
        bounds
      });
      if (!result?.ok) throw new Error("Andocken fehlgeschlagen");
      state.dockEmbed = { hwnd: option.value, pid: Number(option.dataset.pid) || 0 };
      await window.edex?.embedSetVisible?.({ hwnd: option.value, pid: state.dockEmbed.pid, visible: false });
      updateEmbedActions();
      setEmbedStatus("embedStatusAttached", "Fenster ist angedockt. Fokus aktiviert es, Freigeben löst es wieder.");
      toast("Fenster im Dock angedockt");
      window.dockPanel?.syncEmbedBounds?.(state);
    } catch (error) {
      toast(error?.message || "Andocken fehlgeschlagen");
    }
  });
  modal.querySelector("#embed-focus")?.addEventListener("click", async () => {
    const hwnd = state.dockEmbed?.hwnd;
    if (!hwnd) return toast("Kein Fenster angedockt");
    const result = await window.edex?.embedFocus?.({ hwnd });
    if (!result?.ok) toast("Fenster konnte nicht aktiviert werden");
    else setEmbedStatus("embedStatusFocused", "Fenster wurde aktiviert.");
  });
  modal.querySelector("#embed-close")?.addEventListener("click", async () => {
    const hwnd = state.dockEmbed?.hwnd;
    if (!hwnd) return toast("Kein Fenster angedockt");
    const result = await window.edex?.closeTaskbarWindow?.(hwnd, state.dockEmbed?.pid);
    if (!result?.ok) return toast("Fenster konnte nicht geschlossen werden");
    delete state.dockEmbed;
    updateEmbedActions();
    closeAddPicker();
  });
  modal.querySelector("#embed-release")?.addEventListener("click", async () => {
    const hwnd = state.dockEmbed?.hwnd;
    if (!hwnd) return toast("Kein Fenster angedockt");
    const result = await window.edex?.embedRelease?.({ hwnd });
    if (!result?.ok) return toast("Fenster konnte nicht freigegeben werden");
    delete state.dockEmbed;
    updateEmbedActions();
    setEmbedStatus("embedStatusReleased", "Fenster wurde freigegeben.");
    toast("Fenster freigegeben");
  });
  modal.querySelectorAll("[data-add-panel]").forEach((btn) => {
    btn.onclick = async () => {
      btn.disabled = true;
      await addPanel(btn.dataset.addPanel);
    };
  });
  modal.querySelector("#add-desktop")?.addEventListener("click", () => {
    ensureDesktopCard();
  });
  modal.querySelector("#add-path").onclick = async () => {
    // Folder dialog steals focus; reopen picker after pick completes.
    modal.style.visibility = "hidden";
    try {
      await addPathCard();
    } catch (error) {
      toast(error?.message || window.edexI18n?.t?.("addPicker.folderError") || "Ordner-Panel konnte nicht hinzugefügt werden");
    } finally {
      if (keepAddPicker) openAddPicker("containers");
    }
  };
}

function stopPluginRuntimes() {
  // The workspace DOM is replaced; release references to the previous terminal panes.
  closeCardMenus();
  disposeAllTerminalInstances();
  terminalBrowserTimers.forEach(timer => clearInterval(timer));
  terminalBrowserTimers.clear();
  for (const browser of terminalBrowserState.values()) delete browser.pending;
  if (taskbarWindowTimer) {
    clearInterval(taskbarWindowTimer);
    taskbarWindowTimer = null;
  }
  clearTimeout(taskbarDockRetryTimer);
  taskbarDockRetryTimer = null;
  state.cockpitDispose?.();
  state.ddjDispose?.();
  state.fileSearchDispose?.();
  if (state.cockpitRaf) {
    cancelAnimationFrame(state.cockpitRaf);
    state.cockpitRaf = null;
  }
  if (state.cockpitMatrixTimer) {
    clearInterval(state.cockpitMatrixTimer);
    state.cockpitMatrixTimer = null;
  }
  if (state.cassetteRaf) {
    cancelAnimationFrame(state.cassetteRaf);
    state.cassetteRaf = null;
  }
  if (state.ddjRaf) {
    cancelAnimationFrame(state.ddjRaf);
    state.ddjRaf = null;
  }
  try { state.ddjResizeObs?.disconnect?.(); } catch { /* ignore */ }
  state.ddjResizeObs = null;
  if (state.cpuRailRaf) {
    cancelAnimationFrame(state.cpuRailRaf);
    state.cpuRailRaf = null;
  }
  if (state.cpuRailTimer) {
    clearInterval(state.cpuRailTimer);
    state.cpuRailTimer = null;
  }
  try { state.cpuRailResizeObs?.disconnect?.(); } catch { /* ignore */ }
  state.cpuRailResizeObs = null;
  if (state.cpuRailResizeHandler) {
    window.removeEventListener("resize", state.cpuRailResizeHandler);
    state.cpuRailResizeHandler = null;
  }
  if (state.cpuRailVisHandler) {
    document.removeEventListener("visibilitychange", state.cpuRailVisHandler);
    state.cpuRailVisHandler = null;
  }
  if (window.cpuRailPanel) {
    window.cpuRailPanel.setEffects = () => {};
    window.cpuRailPanel.refresh = () => {};
  }
  window.dockPanel?.unbind?.(state);
  if (state.weatherTimer) {
    clearInterval(state.weatherTimer);
    state.weatherTimer = null;
  }
  if (state.dockRaf) {
    cancelAnimationFrame(state.dockRaf);
    state.dockRaf = null;
  }
}

function weatherLabel(code) {
  const labels = {
    de: {
      0: "Klar", 1: "Überwiegend klar", 2: "Teilweise bewölkt", 3: "Bedeckt",
      45: "Nebel", 48: "Reifnebel", 51: "Leichter Nieselregen", 53: "Nieselregen",
      55: "Starker Nieselregen", 61: "Leichter Regen", 63: "Regen", 65: "Starker Regen",
      71: "Leichter Schneefall", 73: "Schneefall", 75: "Starker Schneefall",
      80: "Regenschauer", 81: "Regenschauer", 82: "Starke Regenschauer",
      95: "Gewitter", 96: "Gewitter mit Hagel", 99: "Gewitter mit Hagel"
    },
    en: {
      0: "Clear", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
      45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle",
      55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
      71: "Light snow", 73: "Snow", 75: "Heavy snow",
      80: "Rain showers", 81: "Rain showers", 82: "Heavy rain showers",
      95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail"
    },
    "zh-Hant": {
      0: "晴朗", 1: "大致晴朗", 2: "局部多雲", 3: "陰天",
      45: "霧", 48: "霜霧", 51: "小毛毛雨", 53: "毛毛雨",
      55: "大毛毛雨", 61: "小雨", 63: "下雨", 65: "大雨",
      71: "小雪", 73: "降雪", 75: "大雪",
      80: "陣雨", 81: "陣雨", 82: "大陣雨",
      95: "雷雨", 96: "雷雨伴隨冰雹", 99: "雷雨伴隨冰雹"
    }
  };
  const locale = window.edexI18n?.locale?.() || "en";
  return labels[locale]?.[Number(code)] || labels.de[Number(code)] || (locale === "en" ? "Unknown" : locale === "zh-Hant" ? "未知" : "Unbekannt");
}

function weatherIcon(code) {
  const value = Number(code);
  if (value === 0) return "☀";
  if (value <= 3) return "☁";
  if (value >= 71 && value <= 77) return "❄";
  if (value >= 95) return "⚡";
  if (value >= 51) return "☂";
  return "◌";
}

function bindWeatherPanel() {
  const root = document.querySelector(".weather-root");
  if (!root || !window.edex?.getWeather) return;
  const locationInput = root.querySelector("[data-weather-location]");
  if (locationInput) locationInput.value = String(state.settings.weatherLocation || locationInput.value || "Berlin");
  const status = root.querySelector("[data-weather-status]");
  const current = root.querySelector("[data-weather-current]");
  const days = root.querySelector("[data-weather-days]");
  let request = 0;
  const load = async () => {
    const token = ++request;
    const location = locationInput?.value?.trim() || state.settings.weatherLocation || "Berlin";
    const locale = window.edexI18n?.locale?.() || "en";
    const text = locale === "en"
      ? { loading: "Loading weather …", updated: "updated", unavailable: "Weather unavailable", search: "Search location …", refresh: "Refresh weather", felt: "Feels like", wind: "Wind" }
      : locale === "zh-Hant"
        ? { loading: "正在載入天氣…", updated: "更新於", unavailable: "無法取得天氣", search: "搜尋地點…", refresh: "更新天氣", felt: "體感", wind: "風速" }
        : { loading: "Wetter wird geladen …", updated: "aktualisiert", unavailable: "Wetter nicht verfügbar", search: "Ort suchen …", refresh: "Wetter aktualisieren", felt: "Gefühlt", wind: "Wind" };
    if (locationInput) locationInput.placeholder = text.search;
    root.querySelector("[data-weather-refresh]")?.setAttribute("title", text.refresh);
    status.textContent = text.loading;
    try {
      const data = await window.edex.getWeather(location);
      if (token !== request) return;
      const now = data.current || {};
      const dateLocale = locale === "en" ? "en-US" : locale === "zh-Hant" ? "zh-TW" : "de-DE";
      const todayLabel = new Date().toLocaleDateString(dateLocale, { weekday: "long" });
      current.innerHTML = `
        <div class="weather-current-day">${escapeHtml(todayLabel)}</div>
        <div class="weather-main"><span class="weather-icon">${weatherIcon(now.weather_code)}</span><strong>${Math.round(Number(now.temperature_2m) || 0)}°</strong></div>
        <div class="weather-condition">${escapeHtml(weatherLabel(now.weather_code))}</div>
        <div class="weather-meta">${text.felt} ${Math.round(Number(now.apparent_temperature) || 0)}° · ${Math.round(Number(now.relative_humidity_2m) || 0)}% · ${text.wind} ${Math.round(Number(now.wind_speed_10m) || 0)} km/h</div>`;
      const daily = data.daily || {};
      const dates = daily.time || [];
      days.innerHTML = dates.slice(0, 4).map((date, index) => {
        const day = new Date(`${date}T12:00:00`).toLocaleDateString(dateLocale, { weekday: "short" }).toUpperCase();
        return `<div class="weather-day"><span>${escapeHtml(day)}</span><b>${weatherIcon(daily.weather_code?.[index])}</b><strong>${Math.round(Number(daily.temperature_2m_max?.[index]) || 0)}°</strong><small>${Math.round(Number(daily.temperature_2m_min?.[index]) || 0)}°</small></div>`;
      }).join("");
      const timeLocale = locale === "en" ? "en-US" : locale === "zh-Hant" ? "zh-TW" : "de-DE";
      status.textContent = `${data.location} · ${text.updated} ${new Date().toLocaleTimeString(timeLocale, { hour: "2-digit", minute: "2-digit" })}`;
    } catch (error) {
      status.textContent = error?.message || text.unavailable;
      current.innerHTML = "";
      days.innerHTML = "";
    }
  };
  locationInput?.addEventListener("keydown", async (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const location = locationInput.value.trim();
      if (location) {
        try {
          const result = await window.edex.saveSettings({ weatherLocation: location.slice(0, 128) });
          state.settings = result?.settings || { ...state.settings, weatherLocation: location.slice(0, 128) };
        } catch (error) {
          toast(error?.message || "Wetter-Standort konnte nicht gespeichert werden");
        }
      }
      load();
    }
  });
  root.querySelector("[data-weather-refresh]")?.addEventListener("click", load);
  load();
  state.weatherTimer = setInterval(load, 15 * 60 * 1000);
}

function buildLayout() {
  exitEdgePanelFocus();
  hideFileNameFocus();
  const settingsModal = document.getElementById("settingsEditor")?.closest?.(".settings-modal");
  settingsModal?.__layoutPreview?.stopProjection?.();
  closeLiveGrid();
  if (state.clockTimer) {
    clearInterval(state.clockTimer);
    cancelAnimationFrame(state.clockTimer);
    state.clockTimer = null;
  }
  stopPluginRuntimes();
  window.edexEffects?.stop?.();
  if (state.taskDockEmbed?.hwnd) {
    window.edex?.embedRelease?.({ hwnd: state.taskDockEmbed.hwnd });
    delete state.taskDockEmbed;
    removeTaskEmbedFrame();
  }
  delete state.layout.status;

  const panels = Object.keys(PANEL_META).map((id) => panelHtml(id)).join("");
  const deskLocked = Boolean(state.desktopLocked);
  const desktop = state.desktopEnabled === false || state.desktopStage?.minimized ? "" : `
      <section data-frame-layout="${window.edexFrameLayouts?.resolve?.(window.__edexTheme || state.theme, "desktop") || "standard"}" class="desktop-card${deskLocked ? " locked" : ""}" id="card_desktop" style="${styleFromBox(state.desktopStage)}">
        <h3 class="card-title">
          <span class="dock-item-icon panel-title-icon dock-item-icon-${dockIcon("desktop")}" aria-hidden="true"></span>
          <span class="card-title-text">Systemdesktop</span>
          <span class="file-name-live-slot" aria-hidden="true"><span class="file-name-live" data-file-name-live dir="auto"></span></span>
          ${cardToolsHtml()}
        </h3>
        <div class="card-body">
          <p class="path-text" id="desktop-path-text" title="${escapeHtml(state.bootstrap?.desktop || "")}">${escapeHtml(state.bootstrap?.desktop || "")}</p>
          <div class="desk-tab-bar" id="desk-tab-bar"></div>
          <div class="desk-filter-bar" id="desk-filter-bar">
            ${DESK_FILTERS.map((item) => `<button type="button" data-desk-filter="${item.id}">${item.label}</button>`).join("")}
            <button type="button" class="bockis-filter-manage" data-desk-custom-manager>+ Kategorien / Gestaltung</button>
          </div>
          <div id="desktop-stage" class="view-${state.iconView}"></div>
        </div>
        ${cardResizeHandles()}
      </section>`;

  window.edexSurfaces.replaceWorkspace(`
    <div id="workspace">
      <div id="zone-overlay" aria-hidden="true"></div>
      <div id="snap-guides"></div>
      ${desktop}
      ${panels}
    </div>
    <div id="fab-bar">${fabBarHtml()}</div>
    <div id="app-version-badge" title="Installierte App-Version">v${escapeHtml(state.appVersion || "unbekannt")}</div>
  `, id => !!state.layout[id] && panelEnabled(id));
  window.edexScenes?.sync?.(state.settings);
  // A workspace rebuild must not discard the open settings draft or orphan its managers.
  if (settingsModal) document.body.append(settingsModal);
  // Translate all freshly generated panel markup before its interactive handlers start.
  // Existing data-i18n attribute keys are stable across locale switches.
  window.edexI18n?.translatePage?.(document.getElementById("workspace"));
  renderDockItems();

  let zoneAdjusted = false;
  Object.keys(state.layout).forEach((id) => {
    if (id === "status") return;
    const el = document.getElementById(`card_${id}`);
    if (!el) return;
    if (id !== "dock" && !state.preservePresetGeometry) zoneAdjusted = clampPanelToZone(el) || zoneAdjusted;
    bindCardTools(el, () => menuItemsForCard("panel", {
      el,
      locked: Boolean(state.layout[id]?.locked),
      widgetType: "panel",
      widgetId: id,
      fixedDisplayId: state.layout[id]?.fixedDisplayId,
      widgetData: () => ({ panelId: id, box: state.layout[id] }),
      getBg: () => state.layout[id]?.bg || "",
      setBg: (color) => {
        state.layout[id] = { ...state.layout[id], bg: color };
        persistLayout();
      },
      onTransferred: () => {
        delete state.layout[id];
        el.remove();
        persistLayout();
        window.edexEffects?.stop?.();
        window.edexEffects?.start?.();
      },
      onLock: () => {
        state.layout[id] = { ...state.layout[id], locked: !state.layout[id].locked };
        setCardLocked(el, Boolean(state.layout[id].locked));
        persistLayout();
      },
          setFixedDisplay: (displayId) => {
            state.layout[id] = { ...state.layout[id], fixedDisplayId: displayId };
            persistLayout();
          },
      onClose: () => closePanel(id)
    }));
    applyCardBg(el, state.layout[id]?.bg);
    if (isEdgeZonePanel(id)) updateEdgeSnapButton(el);
    el.style.setProperty("--panel-font-scale", `${Math.max(0.7, Math.min(1.8, Number(state.layout[id]?.fontScale) || 1))}`);
    makeInteractive(el, {
      widgetType: "panel",
      widgetId: id,
      resizable: id !== "taskdock" || state.presetTaskDockFixed || state.settings?.taskDockAutoGrow === false,
      minW: id === "clock" && clockDisplayMode() === "analog" ? analogClockMinimum().px : undefined,
      minH: id === "clock" && clockDisplayMode() === "analog" ? analogClockMinimum().px : undefined,
      widgetData: () => ({ panelId: id, box: state.layout[id] }),
      onTransferred: () => {
        delete state.layout[id];
        el.remove();
        persistLayout();
        window.edexEffects?.stop?.();
        window.edexEffects?.start?.();
      },
      onMove: (x, y, w, h) => {
        applyBoxPx(state.layout[id], x, y, w, h);
      }
    });
  });
  if (zoneAdjusted) persistLayout();

  const desk = document.getElementById("card_desktop");
  if (desk) {
    bindCardTools(desk, () => menuItemsForCard("desktop", {
      el: desk,
      locked: state.desktopLocked,
      widgetType: "desktop",
      widgetId: "desktop",
      widgetData: () => ({ box: state.desktopStage }),
      getBg: () => state.desktopStage?.bg || "",
      setBg: (color) => {
        state.desktopStage = { ...state.desktopStage, bg: color };
        persistLayout();
      },
      onTransferred: () => {
        state.desktopEnabled = false;
        persistLayout();
        desk.remove();
      },
      onLock: () => {
        state.desktopLocked = !state.desktopLocked;
        setCardLocked(desk, state.desktopLocked);
        persistLayout();
      },
      onClose: () => closeDesktopCard()
    }));
    applyCardBg(desk, state.desktopStage?.bg);
    desk.style.setProperty("--panel-font-scale", `${Math.max(0.7, Math.min(1.8, Number(state.desktopFontScale) || 1))}`);
    bindDeskTabs(desk);
    bindDeskFilters(desk);
    bindFileDrop(desk, () => activeDesktopDropDir(), async () => {
      await refreshActiveDesktopView();
    });
    makeInteractive(desk, {
      minW: 280,
      minH: 200,
      widgetType: "desktop",
      widgetId: "desktop",
      widgetData: () => ({ box: state.desktopStage }),
      onTransferred: () => {
        state.desktopEnabled = false;
        persistLayout();
        desk.remove();
      },
      onMove: (x, y, w, h) => {
        applyBoxPx(state.desktopStage, x, y, w, h);
      },
      onEnd: () => persistLayout()
    });
  }

  document.getElementById("add-fab")?.addEventListener("click", () => openAddPicker());
  document.getElementById("settings-fab")?.addEventListener("click", () => openSettings());
  if (state.primary) {
    document.getElementById("quit-fab")?.addEventListener("click", () => {
      openPowerMenu();
    });
  }

  applyClockMetrics();
  renderClock();
  if (state.clockTimer) {
    clearInterval(state.clockTimer);
    cancelAnimationFrame(state.clockTimer);
  }
  // 4Hz is enough for LED tenths; 10Hz was rewriting hundreds of DOM nodes.
  if (document.getElementById("card_clock")) state.clockTimer = setInterval(renderClock, 250);
  window.__edexTheme = state.theme;
  applyRainMetrics();
  window.edexEffects?.start?.();
  applyRainMetrics();
  bindCalendar();
  fillDrivesStage();
  bindFileSearch();
  bindPluginPanels();
}

/** Wire optional plugin modules after their card DOM exists. */
function bindPluginPanels() {
  window.mediaPanel?.bind(document.getElementById("card_media"));
  window.discordPanel?.bind(document.getElementById("card_discord"));
  window.bravePanel?.bind(document.getElementById("card_brave"));
  window.mediaMixerPanel?.bind(document.getElementById("card_mediaMixer"));
  window.awakePanel?.bind(document.getElementById("card_awake"));
  window.networkProcessPanel?.bind(document.getElementById("card_networkProcess"));
  if (document.getElementById("card_cockpit")) window.cockpitPanel?.bind?.(state);
  if (document.getElementById("card_cassette")) window.cassettePanel?.bind?.(state);
  if (document.getElementById("card_ddj")) window.ddjPanel?.bind?.(state);
  if (document.getElementById("card_cpuRail")) window.cpuRailPanel?.bind?.(state);
  if (document.getElementById("card_calculator")) window.calculatorPanel?.bind?.(state);
  if (document.getElementById("card_dock")) window.dockPanel?.bind?.(state);
  if (document.getElementById("card_weather")) bindWeatherPanel();
  bindQuickLaunchPanel();
  bindLogPanel();
  bindAutostartPanel();
}

function quickLaunchText(key) {
  return window.edexI18n?.t?.(`quickLaunch.${key}`) || "";
}

function renderQuickLaunchEntries() {
  const list = document.querySelector("#mod_quicklaunch [data-quick-launch-list]");
  if (!list) return;
  const groups = new Map();
  for (const entry of state.settings.quickLaunchEntries || []) {
    if (!groups.has(entry.group)) groups.set(entry.group, []);
    groups.get(entry.group).push(entry);
  }
  const action = (name, symbol, disabled = false) => `<button type="button" data-quick-action="${name}"
    aria-label="${escapeHtml(quickLaunchText(name))}" title="${escapeHtml(quickLaunchText(name))}" ${disabled ? "disabled" : ""}>${symbol}</button>`;
  list.innerHTML = groups.size ? [...groups].map(([group, entries]) => `
    <section class="quick-launch-group">
      <h4>${escapeHtml(group || quickLaunchText("ungrouped"))}</h4>
      ${entries.map((entry, index) => `<div class="quick-launch-row" data-quick-id="${entry.id}">
        <button type="button" class="quick-launch-target" data-quick-action="open" data-quick-kind="${escapeHtml(entry.kind)}" title="${escapeHtml(entry.target)}"><span class="quick-launch-target-name">${escapeHtml(entry.name)}</span><small class="quick-launch-target-path">${escapeHtml(entry.target)}</small></button>
        <div class="quick-launch-actions">${action("edit", "✎")}${action("up", "↑", index === 0)}${action("down", "↓", index === entries.length - 1)}${action("remove", "×")}</div>
      </div>`).join("")}
    </section>`).join("") : `<p class="settings-view-help">${escapeHtml(quickLaunchText("empty"))}</p>`;
}

function bindQuickLaunchPanel() {
  const root = document.getElementById("mod_quicklaunch");
  if (!root) return;
  renderQuickLaunchEntries();
  const name = root.querySelector("[data-quick-name]");
  const group = root.querySelector("[data-quick-group]");
  const url = root.querySelector("[data-quick-url]");
  const source = root.querySelector("[data-quick-source]");
  const importRow = root.querySelector("[data-quick-import]");
  const addControls = root.querySelector("[data-quick-add-controls]");
  const editControls = root.querySelector("[data-quick-edit-controls]");
  let editingId = null;
  const edit = (entry) => {
    editingId = entry?.id || null;
    name.value = entry?.name || "";
    group.value = entry?.group || "";
    addControls.hidden = Boolean(entry);
    editControls.hidden = !entry;
    if (entry) name.focus();
  };
  const save = action => window.edex.saveSettings({ quickLaunchAction: action });
  const add = async (target, fallbackName = "") => {
    if (!target || !root.isConnected) return;
    await save({ type: "add", target, name: name.value.trim() || fallbackName, group: group.value });
    name.value = "";
    url.value = "";
  };
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-quick-action]");
    if (!button || root.dataset.quickBusy === "1") return;
    const action = button.dataset.quickAction;
    const id = button.closest("[data-quick-id]")?.dataset.quickId;
    const entry = state.settings.quickLaunchEntries?.find(item => item.id === id);
    root.dataset.quickBusy = "1";
    try {
      if (action === "open") {
        if (entry?.kind === "url") await window.edex.openQuickLaunchLink(id);
        if (entry?.kind === "path") {
          const result = await window.edex.openPath(entry.target);
          if (!result?.ok) throw new Error(result?.message || quickLaunchText("failed"));
        }
      } else if (action === "remove") {
        await save({ type: "remove", id });
        if (editingId === id) edit(null);
      } else if (action === "edit" && entry) {
        edit(entry);
      } else if (action === "save-edit") {
        await save({ type: "edit", id: editingId, name: name.value, group: group.value });
        edit(null);
      } else if (action === "cancel-edit") {
        edit(null);
      } else if (action === "up" || action === "down") {
        await save({ type: "move", id, direction: action === "up" ? -1 : 1 });
      } else if (action === "url") {
        if (!/^https?:\/\//i.test(url.value.trim()) || !url.reportValidity()) throw new Error(quickLaunchText("invalidUrl"));
        await add(url.value);
      } else if (action === "file" || action === "folder") {
        await add(await window.edex.pickQuickLaunchPath(action === "folder"));
      } else if (action === "pins" || action === "favorites") {
        const pins = action === "pins" ? await window.edex.listTaskbarPinned() : null;
        if (pins?.error) throw new Error(pins.error);
        const items = pins?.items || state.desktopFavorites.map(path => ({ path, name: folderTabTitle(path) }));
        source.replaceChildren(...items.map(item => new Option(item.name, item.path)));
        importRow.hidden = items.length === 0;
        if (!items.length) toast(quickLaunchText("noItems"));
      } else if (action === "import") {
        await add(source.value, source.selectedOptions[0]?.textContent);
      }
    } catch (error) {
      toast(error.message || quickLaunchText("failed"));
    } finally {
      delete root.dataset.quickBusy;
    }
  });
}

let logPanelTimer = null;

function formatLogTimestamp(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return String(value || "");
  const pad = (part, length = 2) => String(part).padStart(length, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
    + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

function bindLogPanel() {
  if (logPanelTimer) clearInterval(logPanelTimer);
  logPanelTimer = null;
  const root = document.getElementById("mod_log");
  if (!root || !window.edex?.getAppLog) return;
  const list = root.querySelector("[data-log-list]");
  const level = root.querySelector("[data-log-level]");
  const file = root.querySelector("[data-log-file]");
  let busy = false;
  const load = async () => {
    if (busy || !root.isConnected) return;
    busy = true;
    try {
      const result = await window.edex.getAppLog(300);
      if (!root.isConnected) return;
      if (file) file.textContent = result.file || "Log-Datei nicht verfügbar";
      const selected = level?.value || "all";
      const entries = (result.entries || []).filter((entry) => selected === "all" || entry.level === selected);
      if (!list) return;
      list.innerHTML = entries.map((entry) => {
        const details = entry.details == null ? "" : ` ${JSON.stringify(entry.details)}`;
        return `<div class="log-entry log-${escapeHtml(entry.level || "info")}"><time>${escapeHtml(formatLogTimestamp(entry.time))}</time><b>${escapeHtml(String(entry.level || "INFO").toUpperCase())}</b><span>${escapeHtml(String(entry.event || ""))}</span><em>${escapeHtml(`${entry.message || ""}${details}`)}</em></div>`;
      }).join("") || `<div class="log-empty">Keine Einträge für diesen Filter</div>`;
      list.scrollTop = list.scrollHeight;
    } catch (error) {
      if (root.isConnected && list) list.innerHTML = `<div class="log-empty">${escapeHtml(error.message || "Log konnte nicht gelesen werden")}</div>`;
    } finally { busy = false; }
  };
  level?.addEventListener("change", load);
  root.querySelector("[data-log-refresh]")?.addEventListener("click", load);
  load();
  logPanelTimer = setInterval(load, 3000);
}

let autostartPanelTimer = null;

function bindAutostartPanel() {
  if (autostartPanelTimer) clearInterval(autostartPanelTimer);
  autostartPanelTimer = null;
  const root = document.getElementById("mod_autostart");
  if (!root || !window.edex?.listAutostartItems) return;
  const list = root.querySelector("[data-autostart-list]");
  const count = root.querySelector("[data-autostart-count]");
  let busy = false;
  const load = async () => {
    if (busy || !root.isConnected) return;
    busy = true;
    try {
      const result = await window.edex.listAutostartItems();
      if (!root.isConnected) return;
      const entries = Array.isArray(result?.items) ? result.items : [];
      if (count) count.textContent = `${entries.length} Autostart-Einträge`;
      if (!list) return;
      list.innerHTML = entries.map((entry) => `
        <div class="autostart-entry" title="${escapeHtml(entry.command || "")}">
          <strong>${escapeHtml(entry.name || "Unbenannt")}</strong>
          <span>${escapeHtml(entry.location || "Unbekannte Quelle")}</span>
          <small>${escapeHtml(entry.user || "")}</small>
          <em>${escapeHtml(entry.command || "Kein Befehl hinterlegt")}</em>
        </div>`).join("") || `<div class="log-empty">Keine Autostart-Einträge gefunden</div>`;
    } catch (error) {
      if (root.isConnected && list) list.innerHTML = `<div class="log-empty">${escapeHtml(error.message || "Autostart konnte nicht gelesen werden")}</div>`;
    } finally { busy = false; }
  };
  root.querySelector("[data-autostart-refresh]")?.addEventListener("click", load);
  load();
  autostartPanelTimer = setInterval(load, 10000);
}

function toggleIconView(kind, pathId) {
  if (kind === "path") {
    const card = state.pathCards.find((item) => item.id === pathId);
    if (!card) return;
    card.iconView = card.iconView === "list" ? "grid" : "list";
    fillPathStage(card);
    persistLayout();
    toast(card.iconView === "list" ? "已切換為列表" : "已切換為網格");
    return;
  }
  state.iconView = state.iconView === "list" ? "grid" : "list";
  arrangeDesktop();
  persistLayout();
  toast(state.iconView === "list" ? "已切換為列表" : "已切換為網格");
}

function localBounds() {
  return {
    x: 0,
    y: 0,
    width: window.innerWidth,
    height: window.innerHeight
  };
}

function modalDialogWidth() {
  return Math.min(760, window.innerWidth * 0.62);
}

function placeCentered(el, opts = {}) {
  if (!el) return;
  const b = localBounds();
  const width = Math.min(opts.width || modalDialogWidth(), b.width * 0.92);
  const maxH = Math.floor(b.height * 0.9);
  el.style.width = `${width}px`;
  el.style.maxWidth = "92vw";
  el.style.maxHeight = `${maxH}px`;
  el.style.left = `${(b.width - width) / 2}px`;
  el.style.top = `${Math.max(16, (b.height - Math.min(el.offsetHeight || maxH, maxH)) / 2)}px`;
  el.style.transform = "none";
  el.classList.add("scrollable");
  // After layout, re-center using real height.
  requestAnimationFrame(() => {
    const h = Math.min(el.offsetHeight, maxH);
    el.style.top = `${Math.max(16, (b.height - h) / 2)}px`;
  });
}

function pathTitle(card, index) {
  return card?.name?.trim() || (card?.path ? card.path.split(/[/\\]/).filter(Boolean).pop() : `路徑 ${index + 1}`);
}

function ensurePathTabs(card) {
  if (!card) return [];
  if (!Array.isArray(card.tabs) || !card.tabs.length) {
    card.tabs = [{
      id: `${card.id}:root`,
      path: card.path,
      name: card.name,
      listing: card.listing,
      scan: card.scan,
      listingError: card.listingError
    }];
    card.activeTabId = card.tabs[0].id;
  }
  return card.tabs;
}

function syncPathTab(card) {
  const tab = ensurePathTabs(card).find((item) => item.id === card.activeTabId) || ensurePathTabs(card)[0];
  if (!tab) return;
  card.activeTabId = tab.id;
  Object.assign(tab, {
    path: card.path,
    name: card.name,
    listing: card.listing,
    scan: card.scan,
    listingError: card.listingError
  });
}

function activatePathTab(card, tabId) {
  syncPathTab(card);
  const tab = ensurePathTabs(card).find((item) => item.id === tabId);
  if (!tab) return;
  card.activeTabId = tab.id;
  card.path = tab.path;
  card.name = tab.name;
  card.listing = tab.listing;
  card.scan = tab.scan;
  card.listingError = tab.listingError || "";
  state.activePathId = card.id;
  renderPathCards();
  scanCard(card);
}

function closePathTab(card, tabId) {
  const tabs = ensurePathTabs(card);
  const index = tabs.findIndex((tab) => tab.id === tabId);
  if (index < 0) return;
  if (tabs.length === 1) {
    removePath(card.id);
    return;
  }

  const closingActive = card.activeTabId === tabId;
  tabs.splice(index, 1);
  if (closingActive) {
    const next = tabs[Math.min(index, tabs.length - 1)];
    card.activeTabId = next.id;
    card.path = next.path;
    card.name = next.name;
    card.listing = next.listing;
    card.scan = next.scan;
    card.listingError = next.listingError || "";
  }
  persistLayout();
  renderPathCards();
  if (closingActive) scanCard(card);
}

function listingItems(listing) {
  if (!listing) return [];
  return [...(listing.destFolders || []), ...(listing.items || [])];
}

function fillPathTree(card) {
  const tree = document.querySelector(`[data-path-tree="${card.id}"]`);
  if (!tree) return;
  const folders = listingItems(card.listing || card.scan).filter((item) => item.isDirectory);
  const rootLabel = card.name || folderTabTitle(card.path);
  tree.innerHTML = `
    <button type="button" class="path-tree-node root${card.path === card.tabs?.find((tab) => tab.id === card.activeTabId)?.path ? " current" : ""}" data-tree-path="${escapeHtml(card.path)}">
      <span class="path-tree-chevron">⌄</span><span class="path-tree-icon">${fileBrowserTreeIcon(rootLabel, true)}</span><span>${escapeHtml(rootLabel)}</span>
    </button>
    <div class="path-tree-children">
      ${folders.map((folder) => `
        <button type="button" class="path-tree-node${folder.path === card.path ? " current" : ""}" data-tree-path="${escapeHtml(folder.path)}">
          <span class="path-tree-chevron">›</span><span class="path-tree-icon">${fileBrowserTreeIcon(folder.displayName || folder.name)}</span><span>${escapeHtml(folder.displayName || folder.name)}</span>
        </button>`).join("")}
    </div>`;
  tree.querySelectorAll("[data-tree-path]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const target = button.dataset.treePath;
      if (target && target !== card.path) {
        navigatePathCard(card, target, button.textContent.trim());
      }
    });
  });
}

function navigatePathCard(card, targetPath, name = "") {
  const tab = ensurePathTabs(card).find((item) => item.id === card.activeTabId) || ensurePathTabs(card)[0];
  if (!tab) return;
  if (tab.path && tab.path !== targetPath) {
    tab.backStack = [...(tab.backStack || []), { path: tab.path, name: tab.name }].slice(-50);
    tab.forwardStack = [];
  }
  tab.path = targetPath;
  tab.name = name || folderTabTitle(targetPath);
  tab.listing = null;
  tab.scan = null;
  tab.listingError = "";
  card.path = tab.path;
  card.name = tab.name;
  card.listing = null;
  card.scan = null;
  card.listingError = "";
  syncPathTab(card);
  renderPathCards();
  scanCard(card);
}

function navigatePathCardHistory(card, direction) {
  const tab = ensurePathTabs(card).find((item) => item.id === card.activeTabId);
  if (!tab) return;
  const source = direction === "back" ? tab.backStack : tab.forwardStack;
  const target = source?.pop();
  if (!target) return;
  const current = { path: tab.path, name: tab.name };
  const other = direction === "back" ? tab.forwardStack : tab.backStack;
  other.push(current);
  tab.path = target.path;
  tab.name = target.name;
  tab.listing = null;
  tab.scan = null;
  tab.listingError = "";
  card.path = tab.path;
  card.name = tab.name;
  card.listing = null;
  card.scan = null;
  card.listingError = "";
  syncPathTab(card);
  renderPathCards();
  scanCard(card);
}

function navigatePathCardUp(card) {
  const current = String(card?.path || "").replace(/[\\/]+$/, "");
  const parent = current.replace(/[\\/][^\\/]+$/, "");
  if (!parent || parent === current) return;
  navigatePathCard(card, parent, folderTabTitle(parent));
}

function fillPathStage(card) {
  const stage = document.querySelector(`[data-path-stage="${card.id}"]`);
  if (!stage) return;
  hideFileNameFocus(stage);
  fillPathTree(card);
  const query = String(card.fileSearch || "").trim().toLocaleLowerCase();
  const items = listingItems(card.listing || card.scan)
    .filter((item) => !query || String(item.displayName || item.name || "").toLocaleLowerCase().includes(query));
  const updateInfo = () => {
    const info = document.querySelector(`[data-path-info="${card.id}"]`);
    if (!info) return;
    const selected = selectedPathsInStage(stage).length;
    info.querySelector("[data-path-info-total]").textContent = `${items.length} Element${items.length === 1 ? "" : "e"}`;
    info.querySelector("[data-path-info-selected]").textContent = `${selected} ausgewählt`;
  };
  const view = card.iconView === "list" ? "list" : "grid";
  const iconScale = Math.max(0.6, Math.min(2, Number(card.fileIconScale) || Number(state.settings.pathIconScale) || 1));
  const fontScale = Math.max(0.7, Math.min(1.8, Number(card.fileFontScale) || Number(state.settings.pathFontScale) || 1));
  const browserBody = stage.closest(".path-browser-body");
  browserBody?.style.setProperty("--path-font-size", `${fontScale}em`);
  stage.style.setProperty("--path-icon-size", `${3.2 * iconScale}rem`);
  stage.style.setProperty("--path-list-icon-size", `${2 * iconScale}rem`);
  stage.style.setProperty("--path-grid-min", `${6.6 * iconScale}rem`);
  stage.style.setProperty("--path-font-size", `${fontScale}em`);
  stage.style.setProperty("--path-label-size", `${0.78 * fontScale}rem`);
  const fileOpts = {
    destDir: card.path,
    pathCardId: card.id,
    onRefresh: () => scanCard(card),
    onSelectionChange: updateInfo
  };
  stage.classList.toggle("view-list", view === "list");
  stage.classList.toggle("view-grid", view === "grid");
  if (!items.length) {
    stage.innerHTML = card.listingError
      ? `<p class="path-empty">${escapeHtml(card.listingError)}</p>`
      : `<p class="path-empty">${card.scanning ? "讀取中…" : "此資料夾沒有可顯示的項目"}</p>`;
    window.edexI18n?.translatePage?.(stage);
    bindFileStage(stage, fileOpts);
    updateInfo();
    return;
  }
  fillIconStage(stage, items, { draggable: false, view, ...fileOpts });
  window.edexI18n?.translatePage?.(stage);
  updateInfo();
}

async function scanCard(card) {
  if (!card?.path) return;
  if (card.scanning) {
    while (card.scanning) await delay(40);
    return;
  }
  card.scanning = true;
  card.listingError = "";
  fillPathStage(card);
    try {
    card.listing = await window.edex.listFolder(card.path);
      if (card.listing?.readError) throw new Error(card.listing.readError);
      syncPathTab(card);
    fillPathStage(card);
    if (card.id === state.activePathId) {
      try {
        card.scan = await window.edex.scan(card.path);
        syncPathTab(card);
        state.scan = card.scan;
        await refreshPlan();
        renderStats();
        arrangeDesktop();
      } catch {
        // Listing can still show even if organize scan fails.
      }
      log(`掃描 ${card.path}：${card.listing.total} 個項目`);
    }
  } catch (err) {
    card.listing = { items: [], total: 0 };
    card.listingError = err.message || "無法讀取資料夾";
    syncPathTab(card);
    fillPathStage(card);
    toast(card.listingError);
    log(`讀取失敗：${card.listingError}`);
  } finally {
    card.scanning = false;
    fillPathStage(card);
  }
}

function activeCard() {
  return state.pathCards.find((card) => card.id === state.activePathId) || state.pathCards[0];
}

function renderPathCards() {
  const focusedTabCard = document.activeElement?.closest(".path-tab")?.closest(".path-card")?.id;
  document.querySelectorAll(".path-card").forEach((el) => {
    hideFileNameFocus(el);
    el.remove();
  });
  const workspace = document.getElementById("workspace");
  const label = (key, params) => escapeHtml(window.edexI18n.t(`explorer.${key}`, params));
  state.pathCards.forEach((card, index) => {
    if (card.minimized) return;
    const tabs = ensurePathTabs(card);
    const selectedTab = tabs.find((tab) => tab.id === card.activeTabId);
    const el = document.createElement("section");
    const locked = Boolean(card.locked);
    el.className = `path-card${card.id === state.activePathId ? " active-path" : ""}${locked ? " locked" : ""}`;
    el.dataset.frameLayout = window.edexFrameLayouts?.resolve?.(window.__edexTheme || state.theme, "path") || "standard";
    el.id = `path_${card.id}`;
    el.style.cssText = styleFromBox(card);
    el.style.setProperty("--panel-font-scale", `${Math.max(0.7, Math.min(1.8, Number(card.fontScale) || 1))}`);
    el.innerHTML = `
      <header class="card-title path-card-header">
        <button type="button" class="path-tab-scroll" data-path-tab-scroll="-1" aria-label="${label("scrollLeft")}" title="${label("scrollLeft")}">‹</button>
        <div class="path-tab-bar" role="tablist" aria-label="${label("tabs")}">${tabs.map((tab, tabIndex) => {
          const active = tab.id === card.activeTabId;
          const name = tab.name || pathTitle(tab, tabIndex);
          const tabId = escapeHtml(tab.id);
          const closeLabel = label("closeTab", { name });
          return `<div class="path-tab${active ? " active" : ""}" role="presentation">
            <button type="button" class="path-tab-button" data-path-tab="${tabId}" role="tab" aria-selected="${active}" tabindex="${active ? 0 : -1}" title="${escapeHtml(tab.path || name)}">
              ${fileBrowserIcon({ name, path: tab.path, isDirectory: true })}
              <span class="path-tab-label">${escapeHtml(name)}</span>
            </button>
            <button type="button" class="path-tab-close" data-close-path-tab="${tabId}" tabindex="${active ? 0 : -1}" aria-label="${closeLabel}" title="${closeLabel}">×</button>
          </div>`;
        }).join("")}</div>
        <button type="button" class="path-tab-scroll" data-path-tab-scroll="1" aria-label="${label("scrollRight")}" title="${label("scrollRight")}">›</button>
        ${cardToolsHtml()}
      </header>
      <div class="path-browser-toolbar">
        <div class="path-browser-navigation">
          <button type="button" data-path-back aria-label="${label("back")}" title="${label("back")}" ${selectedTab?.backStack?.length ? "" : "disabled"}>←</button>
          <button type="button" data-path-forward aria-label="${label("forward")}" title="${label("forward")}" ${selectedTab?.forwardStack?.length ? "" : "disabled"}>→</button>
          <button type="button" data-path-up aria-label="${label("up")}" title="${label("up")}">↑</button>
          <button type="button" data-path-refresh aria-label="${label("refresh")}" title="${label("refresh")}">↻</button>
        </div>
        <input type="search" data-path-search placeholder="${label("searchPlaceholder")}" value="${escapeHtml(card.fileSearch || "")}" aria-label="${label("search")}">
        <input type="text" class="path-current-directory" dir="ltr" readonly spellcheck="false" value="${escapeHtml(card.path || "")}" title="${escapeHtml(card.path || "")}" aria-label="${label("directory")}">
      </div>
      <div class="card-body path-browser-body">
        <aside class="path-tree" data-path-tree="${card.id}" aria-label="Arbeitsbaum" style="--path-tree-width:${Number.isFinite(Number(card.treeWidth)) ? Number(card.treeWidth) : 192}px"></aside>
        <div class="path-tree-resizer" data-path-tree-resizer="${card.id}" role="separator" aria-orientation="vertical" aria-label="Breite des Arbeitsbaums ändern" tabindex="0"></div>
        <div class="path-browser-main">
          <div class="path-stage view-${card.iconView === "list" ? "list" : "grid"}" data-path-stage="${card.id}"></div>
        </div>
      </div>
      <footer class="path-info-bar" data-path-info="${card.id}">
        <span data-path-info-total>0 Elemente</span>
        <span data-path-info-selected>0 ausgewählt</span>
      </footer>
      ${cardResizeHandles()}
    `;
    el.addEventListener("dblclick", () => setActivePath(card.id));
    workspace.appendChild(el);
    fillPathTree(card);
    const browserBody = el.querySelector(".path-browser-body");
    const tree = el.querySelector("[data-path-tree]");
    const resizer = el.querySelector("[data-path-tree-resizer]");
    const applyTreeWidth = (width) => {
      const max = Math.max(180, (browserBody?.clientWidth || 640) * 0.45);
      const next = Math.max(140, Math.min(max, width));
      card.treeWidth = next;
      if (tree) tree.style.setProperty("--path-tree-width", `${next}px`);
    };
    resizer?.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      resizer.setPointerCapture?.(event.pointerId);
      window.edex?.setMouseIgnore?.(false);
      const move = (moveEvent) => {
        const rect = browserBody.getBoundingClientRect();
        applyTreeWidth(moveEvent.clientX - rect.left);
      };
      const finish = () => {
        resizer.releasePointerCapture?.(event.pointerId);
        resizer.removeEventListener("pointermove", move);
        resizer.removeEventListener("pointerup", finish);
        persistLayout();
      };
      resizer.addEventListener("pointermove", move);
      resizer.addEventListener("pointerup", finish, { once: true });
    });
    el.querySelectorAll("[data-path-tab]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        activatePathTab(card, button.dataset.pathTab);
      });
    });
    const tabBar = el.querySelector(".path-tab-bar");
    const activeTab = tabBar.querySelector('[aria-selected="true"]');
    if (focusedTabCard === el.id) activeTab?.focus({ preventScroll: true });
    tabBar.addEventListener("keydown", (event) => {
      const current = tabs.findIndex((tab) => tab.id === event.target.dataset.pathTab);
      if (current < 0) return;
      const next = {
        ArrowLeft: (current - 1 + tabs.length) % tabs.length,
        ArrowRight: (current + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      if (next !== current) activatePathTab(card, tabs[next].id);
    });
    const updateTabScrollButtons = () => {
      if (!tabBar) return;
      const maxScroll = Math.max(0, tabBar.scrollWidth - tabBar.clientWidth);
      el.querySelectorAll("[data-path-tab-scroll]").forEach((button) => {
        const direction = Number(button.dataset.pathTabScroll);
        button.disabled = direction < 0 ? tabBar.scrollLeft <= 1 : tabBar.scrollLeft >= maxScroll - 1;
      });
    };
    tabBar?.addEventListener("scroll", updateTabScrollButtons, { passive: true });
    el.querySelectorAll("[data-path-tab-scroll]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!tabBar) return;
        const direction = Number(button.dataset.pathTabScroll) || 1;
        tabBar.scrollLeft += direction * Math.max(144, tabBar.clientWidth * 0.7);
        updateTabScrollButtons();
      });
    });
    requestAnimationFrame(() => {
      activeTab?.closest(".path-tab").scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
      updateTabScrollButtons();
    });
    el.querySelectorAll("[data-close-path-tab]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        closePathTab(card, button.dataset.closePathTab);
      });
    });
    el.querySelector("[data-path-up]")?.addEventListener("click", (event) => {
      event.stopPropagation();
      navigatePathCardUp(card);
    });
    el.querySelector("[data-path-back]")?.addEventListener("click", (event) => {
      event.stopPropagation();
      navigatePathCardHistory(card, "back");
    });
    el.querySelector("[data-path-forward]")?.addEventListener("click", (event) => {
      event.stopPropagation();
      navigatePathCardHistory(card, "forward");
    });
    el.querySelector("[data-path-refresh]")?.addEventListener("click", (event) => {
      event.stopPropagation();
      scanCard(card);
    });
    el.querySelector("[data-path-search]")?.addEventListener("input", (event) => {
      card.fileSearch = String(event.target.value || "");
      fillPathStage(card);
    });
    bindCardTools(el, () => menuItemsForCard("path", {
      el,
      id: card.id,
      path: card.path,
      locked: Boolean(card.locked),
      iconView: card.iconView,
      widgetType: "path",
      widgetId: card.id,
      fixedDisplayId: card.fixedDisplayId,
      widgetData: () => ({ path: card.path, box: { ...card }, locked: card.locked, iconView: card.iconView, bg: card.bg }),
      getBg: () => card.bg || "",
      setBg: (color) => {
        card.bg = color;
        persistLayout();
      },
      onTransferred: () => {
        state.pathCards = state.pathCards.filter((c) => c.id !== card.id);
        if (state.activePathId === card.id) {
          state.activePathId = state.pathCards[0]?.id || null;
        }
        el.remove();
        persistLayout();
        doScan();
      },
      onLock: () => {
        card.locked = !card.locked;
        setCardLocked(el, Boolean(card.locked));
        persistLayout();
      },
      setFixedDisplay: (displayId) => {
        card.fixedDisplayId = displayId;
        persistLayout();
      },
      onClose: () => {
        state.pathCards = state.pathCards.filter((c) => c.id !== card.id);
        if (state.activePathId === card.id) {
          state.activePathId = state.pathCards[0]?.id || null;
        }
        el.remove();
        persistLayout();
        doScan();
        toast("Ordner-Panel geschlossen");
      }
    }));
    makeInteractive(el, {
      minW: 280,
      minH: 220,
      widgetType: "path",
      widgetId: card.id,
      widgetData: () => ({ path: card.path, box: { ...card }, locked: card.locked }),
      onTransferred: () => {
        state.pathCards = state.pathCards.filter((c) => c.id !== card.id);
        if (state.activePathId === card.id) {
          state.activePathId = state.pathCards[0]?.id || null;
        }
        el.remove();
        persistLayout();
        doScan();
      },
      onMove: (x, y, w, h) => {
        applyBoxPx(card, x, y, w, h);
      },
      onEnd: () => {
        updateTabScrollButtons();
        fillPathStage(card);
        persistLayout();
      }
    });
    applyCardBg(el, card.bg);
    bindFileDrop(el, () => card.path, async () => scanCard(card));
    fillPathStage(card);
    if (!card.listing) requestAnimationFrame(() => scanCard(card));
    else requestAnimationFrame(() => fillPathStage(card));
  });
}

async function setActivePath(id) {
  state.activePathId = id;
  renderPathCards();
  await doScan();
}

async function changePath(id) {
  const picked = await window.edex.pickFolder();
  if (!picked) return;
  const card = state.pathCards.find((item) => item.id === id);
  card.path = picked;
  persistLayout();
  renderPathCards();
  await scanCard(card);
}

function removePath(id) {
  state.pathCards = state.pathCards.filter((card) => card.id !== id);
  if (state.activePathId === id) state.activePathId = state.pathCards[0]?.id || null;
  persistLayout();
  renderPathCards();
  doScan();
}

async function addPathCard() {
  const picked = await window.edex.pickFolder();
  if (!picked) return;
  await addPathCardAt(picked);
}

async function addPathCardAt(folderPath, options = {}) {
  const picked = String(folderPath || "").trim();
  if (!picked || isVirtualPath(picked)) {
    toast("Dieser Eintrag kann nicht als Ordner-Panel hinzugefügt werden");
    return;
  }
  const comparablePath = (value) => String(value || "")
    .trim()
    .replace(/[\\/]+$/, "")
    .toLowerCase();
  const existing = state.pathCards.find(
    (card) => comparablePath(card.path) === comparablePath(picked)
  );
  if (existing) {
    if (existing.minimized) {
      existing.minimized = false;
      renderPathCards();
    }
    await setActivePath(existing.id);
    toast("Dieses Ordner-Panel ist bereits vorhanden");
    return;
  }
  const defaultName = picked.split(/[/\\]/).filter(Boolean).pop() || "Ordner-Panel";
  const panelName = options.promptName === false
    ? String(options.name || defaultName)
    : await promptTextInput({
      title: "Ordner-Panel anlegen",
      hint: "Panel-Name",
      value: defaultName,
      okLabel: "Hinzufügen"
    });
  if (panelName == null) return;
  const id = `p${Date.now()}`;
  const placed = findEmptyBox({
    id,
    path: picked,
    name: panelName.trim() || defaultName,
    x: 18,
    y: 16,
    w: 46,
    h: 52,
    iconView: "grid",
    fileIconScale: Math.max(0.6, Math.min(2, Number(state.settings.pathIconScale) || 1)),
    fileFontScale: Math.max(0.7, Math.min(1.8, Number(state.settings.pathFontScale) || 1))
  }, { pathId: id });
  const occupied = occupiedLayoutRects({ pathId: id });
  if (overlapsAny(pxFromBox(placed), occupied)) {
    const targetCard = activeCard();
    if (targetCard) {
      ensurePathTabs(targetCard);
      syncPathTab(targetCard);
      const tab = {
        id: `${targetCard.id}:${Date.now()}`,
        path: picked,
        name: panelName.trim() || defaultName,
        listing: null,
        scan: null,
        listingError: ""
      };
      targetCard.tabs.push(tab);
      activatePathTab(targetCard, tab.id);
      persistLayout();
      toast(`Ordner als Tab „${tab.name}“ geöffnet`);
      return;
    }
  }
  state.pathCards.push(placed);
  state.activePathId = id;
  persistLayout();
  renderPathCards();
  const card = state.pathCards.find((item) => item.id === id);
  await scanCard(card);
  toast(`Ordner-Panel „${pathTitle(card, state.pathCards.length - 1)}“ hinzugefügt`);
}

async function renamePathPanel(id) {
  const card = state.pathCards.find((item) => item.id === id);
  if (!card) return;
  const next = await promptTextInput({
    title: "Ordner-Panel umbenennen",
    hint: "Panel-Name",
    value: pathTitle(card, 0),
    okLabel: "Speichern"
  });
  if (next == null) return;
  card.name = next.trim() || pathTitle({ path: card.path }, 0);
  persistLayout();
  renderPathCards();
}

function desktopItems() {
  return listingItems(state.desktopListing);
}

let desktopListingRequest = 0;

async function loadDesktopListing() {
  const request = ++desktopListingRequest;
  const opts = {
    decorate: state.desktopSymbolStyle === "bockis" ? false : "originals",
    includeShell: false
  };
  let listing;
  try {
    listing = await window.edex.listDesktopShortcuts(opts);
  } catch {
    try {
      listing = await window.edex.listDesktopFiles();
    } catch {
      listing = { items: [], total: 0 };
    }
  }
  if (request === desktopListingRequest) state.desktopListing = listing;
}

async function fillDrivesStage() {
  const stage = document.getElementById("drives-stage");
  if (!stage) return;
  const translate = (value) => window.edexI18n?.translateDynamic?.(value) || value;
  try {
    const listing = await window.edex.listDrives();
    const items = listing.items || [];
    if (!items.length) {
      stage.innerHTML = `<p class="path-empty">${escapeHtml(translate("找不到本機磁碟"))}</p>`;
      return;
    }
    stage.innerHTML = items.map((d) => `
      <button type="button" class="drive-row" data-path="${escapeHtml(d.path)}">
        ${iconSvg(d.icon) || `<svg class="drive-fallback" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="6" width="18" height="12" rx="1.5"/><rect x="5" y="9" width="4" height="2"/></svg>`}
        <div class="drive-main">
          <div class="drive-head">
            <span class="drive-name">${escapeHtml(d.name)}</span>
            <span class="drive-meta">${escapeHtml(d.freeLabel)} ${escapeHtml(translate("可用"))} / ${escapeHtml(d.totalLabel)}</span>
          </div>
          <div class="drive-bar"><i style="width:${d.pct}%"></i></div>
          <div class="drive-foot">${escapeHtml(translate(d.type))}${d.fs ? ` · ${escapeHtml(d.fs)}` : ""} · ${escapeHtml(translate("已用"))} ${d.pct}%</div>
        </div>
      </button>
    `).join("");
    window.edexI18n?.translatePage?.(stage);
    stage.querySelectorAll("[data-path]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const driveName = btn.querySelector(".drive-name")?.textContent?.trim() || btn.dataset.path;
        addPathCardAt(btn.dataset.path, { name: driveName, promptName: false }).catch((err) => {
          toast(err?.message || "Laufwerk-Panel konnte nicht geöffnet werden");
        });
      });
    });
    bindFileStage(stage, {
      destDir: "",
      itemFromNode: (node) => {
        const target = node?.dataset?.path;
        if (!target) return null;
        return { path: target, name: node.querySelector(".drive-name")?.textContent || target, isDirectory: true, kind: "drive" };
      },
      onRefresh: () => fillDrivesStage()
    });
  } catch (err) {
    stage.innerHTML = `<p class="path-empty">${escapeHtml(err.message || translate("無法讀取磁碟"))}</p>`;
  }
}

function openInputDialog(title, fields) {
  return new Promise((resolve) => {
    const modal = document.createElement("div");
    modal.className = "modal_popup info terminal-input-dialog";
    modal.innerHTML = `
      <h2>${escapeHtml(title)}</h2>
      <form data-input-dialog-form>
        ${fields.map((field) => `
          <label class="settings-field">
            <span>${escapeHtml(field.label)}</span>
            <input type="${field.type === "number" ? "number" : "text"}"
              data-input-dialog="${escapeHtml(field.id)}"
              value="${escapeHtml(field.value || "")}"
              placeholder="${escapeHtml(field.placeholder || "")}"
              ${field.required ? "required" : ""}>
          </label>
        `).join("")}
        <div class="modal-actions">
          <button type="button" data-input-dialog-cancel>Abbrechen</button>
          <button type="submit" data-input-dialog-submit>Übernehmen</button>
        </div>
      </form>
    `;
    const finish = (result) => {
      modal.remove();
      resolve(result);
    };
    document.body.appendChild(modal);
    window.edexI18n?.translatePage?.(modal);
    placeCentered(modal, { width: Math.min(520, window.innerWidth * 0.8) });
    const first = modal.querySelector("[data-input-dialog]");
    first?.focus();
    modal.querySelector("[data-input-dialog-cancel]")?.addEventListener("click", () => finish(null));
    modal.querySelector("[data-input-dialog-form]")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = {};
      fields.forEach((field) => {
        result[field.id] = modal.querySelector(`[data-input-dialog="${CSS.escape(field.id)}"]`)?.value || "";
      });
      finish(result);
    });
    modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(null);
      }
    });
  });
}

function openConnectionDialog(type, current) {
  const profiles = (state.settings.connectionProfiles || []).filter((profile) => profile.type === "ssh");
  return new Promise((resolve) => {
    let selected = profiles.find((profile) => profile.id === current?.profileId);
    const values = selected || current || {};
    const modal = document.createElement("div");
    modal.className = "modal_popup info terminal-input-dialog";
    modal.innerHTML = `
      <h2>SSH-Verbindung</h2>
      <form data-connection-form>
        <label class="settings-field">
          <span>Gespeichertes Profil</span>
          <select data-connection-profile>
            <option value="">Neue Verbindung</option>
            ${profiles.map((profile) => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</option>`).join("")}
          </select>
        </label>
        <label class="settings-field">
          <span>Profilname zum Speichern</span>
          <input type="text" data-connection-field="name" value="${escapeHtml(values.name || "")}" placeholder="z. B. Mein Server">
        </label>
        <label class="settings-field"><span>Host oder IP-Adresse</span><input required type="text" data-connection-field="host" value="${escapeHtml(values.host || "")}"></label>
        <label class="settings-field"><span>Benutzer</span><input required type="text" data-connection-field="user" value="${escapeHtml(values.user || "")}"></label>
        <label class="settings-field"><span>Port</span><input required type="number" min="1" max="65535" data-connection-field="port" value="${escapeHtml(String(values.port || 22))}"></label>
        <label class="settings-field"><span>Privater Schlüssel (optional)</span><input type="text" data-connection-field="identityFile" value="${escapeHtml(values.identityFile || "")}"></label>
        <div class="modal-actions">
          <button type="button" data-connection-cancel>Abbrechen</button>
          <button type="button" data-connection-delete ${selected ? "" : "disabled"}>Profil löschen</button>
          <button type="button" data-connection-save>Profil speichern</button>
          <button type="submit" data-connection-connect>Verbinden</button>
        </div>
      </form>
    `;
    const finish = (action) => {
      modal.remove();
      resolve(action);
    };
    const readValues = () => {
      const result = { type };
      modal.querySelectorAll("[data-connection-field]").forEach((field) => {
        result[field.dataset.connectionField] = field.value.trim();
      });
      result.port = Number(result.port || 22);
      return result;
    };
    const applyProfile = (profile) => {
      modal.querySelectorAll("[data-connection-field]").forEach((field) => {
        field.value = profile?.[field.dataset.connectionField] || (field.dataset.connectionField === "port" ? "22" : "");
      });
      modal.querySelector("[data-connection-delete]").disabled = !profile;
    };
    document.body.appendChild(modal);
    placeCentered(modal, { width: Math.min(620, window.innerWidth * 0.86) });
    modal.querySelector("[data-connection-profile]")?.addEventListener("change", (event) => {
      selected = profiles.find((profile) => profile.id === event.target.value);
      applyProfile(selected);
    });
    modal.querySelector("[data-connection-cancel]")?.addEventListener("click", () => finish(null));
    modal.querySelector("[data-connection-delete]")?.addEventListener("click", () => {
      const id = modal.querySelector("[data-connection-profile]")?.value;
      if (id) finish({ action: "delete", id });
    });
    modal.querySelector("[data-connection-save]")?.addEventListener("click", () => {
      const result = readValues();
      if (!result.name) {
        toast("Bitte einen Profilnamen eingeben");
        return;
      }
      finish({ action: "save", profile: { ...result, id: selected?.id || "" } });
    });
    modal.querySelector("[data-connection-form]")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = readValues();
      if (type === "ssh" && (!result.host || !result.user || !Number.isInteger(result.port) || result.port < 1 || result.port > 65535)) {
        toast("Bitte Host, Benutzer und einen gültigen Port eingeben");
        return;
      }
      finish({ action: "connect", profile: { ...result, id: selected?.id || "" } });
    });
    modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(null);
      }
    });
    modal.querySelector("[data-connection-field]")?.focus();
  });
}

async function updateConnectionProfiles(action) {
  const profiles = [...(state.settings.connectionProfiles || [])];
  if (action.action === "delete") {
    const next = profiles.filter((profile) => profile.id !== action.id);
    const result = await window.edex.saveSettings({ connectionProfiles: next });
    state.settings = result?.settings || { ...state.settings, connectionProfiles: next };
  } else if (action.action === "save") {
    const profile = { ...action.profile, id: action.profile.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
    const next = profiles.filter((item) => item.id !== profile.id && item.name !== profile.name);
    next.unshift(profile);
    const result = await window.edex.saveSettings({ connectionProfiles: next.slice(0, 50) });
    state.settings = result?.settings || { ...state.settings, connectionProfiles: next.slice(0, 50) };
  }
}

function terminalParentPath(value) {
  const target = String(value || "").replace(/[\\/]+$/, "");
  if (target.startsWith("/") || target.startsWith("~")) {
    if (!target || target === "/") return "/";
    const parent = target.slice(0, target.lastIndexOf("/"));
    return parent || (target.startsWith("~") ? "~" : "/");
  }
  const root = /^[A-Za-z]:$/.test(target) ? `${target}\\` : target.slice(0, Math.max(0, target.lastIndexOf("\\")));
  return root || target;
}

async function refreshTerminalFileBrowser(id, pane) {
  const browser = pane?.querySelector("[data-terminal-file-browser]");
  if (!browser || !pane.isConnected || !terminalBrowserState.get(id)?.open) return;
  const state = terminalBrowserState.get(id);
  const target = state.path || terminalCwds.get(id) || "";
  if (!target) {
    browser.innerHTML = `<div class="terminal-file-empty">Warte auf Arbeitsverzeichnis …</div>`;
    return;
  }
  // Polling an unchanged path must not accumulate requests or invalidate a slow result.
  if (state.pending?.target === target && state.pending?.pane === pane) return;
  const request = { target, pane };
  state.pending = request;
  const isCurrent = () => terminalBrowserState.get(id) === state && state.pending === request
    && state.open && pane.isConnected;
  try {
    const isRemote = terminalModes.get(id) === "ssh";
    const listing = isRemote
      ? await window.edex.listRemoteTerminalFolder(id, target)
      : await window.edex.listFolder(target, { systemIcons: "fast" });
    if (listing?.error) throw new Error(listing.error);
    if (!isCurrent()) return;
    state.path = listing.root;
    browser.innerHTML = `
      <div class="terminal-file-head">
        <button type="button" data-terminal-file-up title="Übergeordneten Ordner öffnen">↑</button>
        <span title="${escapeHtml(listing.root)}">${escapeHtml(listing.root)}</span>
        <button type="button" data-terminal-file-refresh title="Ordner aktualisieren">↻</button>
      </div>
      <div class="terminal-file-list">
        ${listing.items.map((item) => `
          <button type="button" class="terminal-file-item" data-terminal-file-path="${escapeHtml(item.path)}" data-terminal-file-directory="${item.isDirectory ? "1" : "0"}">
            <span class="terminal-file-icon">${item.isDirectory ? "▣" : "·"}</span>
            <span class="terminal-file-name" title="${escapeHtml(item.name)}">${escapeHtml(item.displayName || item.name)}</span>
            <span class="terminal-file-meta">${escapeHtml(item.sizeLabel || "")}</span>
          </button>`).join("") || `<div class="terminal-file-empty">Ordner ist leer</div>`}
      </div>`;
    browser.querySelector("[data-terminal-file-up]")?.addEventListener("click", () => {
      state.path = terminalParentPath(state.path);
      terminalCwds.set(id, state.path);
      window.edex.changeTerminalDirectory(id, state.path);
      refreshTerminalFileBrowser(id, pane);
    });
    browser.querySelector("[data-terminal-file-refresh]")?.addEventListener("click", () => refreshTerminalFileBrowser(id, pane));
    browser.querySelectorAll("[data-terminal-file-path]").forEach((item) => item.addEventListener("dblclick", () => {
      const nextPath = item.dataset.terminalFilePath;
      if (item.dataset.terminalFileDirectory === "1") {
        state.path = nextPath;
        terminalCwds.set(id, nextPath);
        window.edex.changeTerminalDirectory(id, nextPath);
        refreshTerminalFileBrowser(id, pane);
      } else {
        if (terminalModes.get(id) !== "ssh") window.edex.openPath(nextPath);
      }
    }));
    if (!terminalBrowserTimers.has(id) && terminalModes.get(id) !== "ssh") {
      const timer = setInterval(() => {
        if (!pane.isConnected || !terminalBrowserState.get(id)?.open) {
          clearInterval(timer);
          if (terminalBrowserTimers.get(id) === timer) terminalBrowserTimers.delete(id);
          return;
        }
        refreshTerminalFileBrowser(id, pane);
      }, 2000);
      terminalBrowserTimers.set(id, timer);
    }
  } catch (error) {
    if (isCurrent()) browser.innerHTML = `<div class="terminal-file-empty">${escapeHtml(error.message || "Ordner konnte nicht gelesen werden")}</div>`;
  } finally {
    if (state.pending === request) delete state.pending;
  }
}

function fitTerminalPane(id, terminal, output, attempt = 0) {
  const fitAddon = terminalFitAddons.get(id);
  if (!terminal || !fitAddon || terminalInstances.get(id) !== terminal
    || !output?.isConnected || !terminal.element?.isConnected
    || output.clientWidth < 2 || output.clientHeight < 2) return;
  if (attempt < 12) {
    const dimensions = terminal._core?._renderService?.dimensions;
    if (!dimensions?.css?.width || !dimensions?.css?.height) {
      requestAnimationFrame(() => fitTerminalPane(id, terminal, output, attempt + 1));
      return;
    }
  }
  try {
    fitAddon.fit();
  } catch (error) {
    const message = String(error?.message || error || "");
    if (attempt < 20 && message.includes("dimensions")) {
      setTimeout(() => fitTerminalPane(id, terminal, output, attempt + 1), 50);
      return;
    }
    if (!message.includes("dimensions")) window.edex?.logError?.("terminal.fit", "Terminalgröße konnte nicht angepasst werden", {
      paneId: id,
      message
    });
  }
}

function disposeTerminalInstance(id) {
  terminalResizeObservers.get(id)?.disconnect();
  terminalResizeObservers.delete(id);
  terminalFitAddons.delete(id);
  terminalInstances.get(id)?.dispose();
  terminalInstances.delete(id);
}

function forgetTerminalPane(id) {
  clearInterval(terminalBrowserTimers.get(id));
  terminalBrowserTimers.delete(id);
  terminalStarted.delete(id);
  for (const map of [terminalBuffers, terminalCwds, terminalShells, terminalModes, terminalSshOptions, terminalBrowserState]) map.delete(id);
  disposeTerminalInstance(id);
}

function disposeAllTerminalInstances() {
  terminalResizeObservers.forEach((observer) => observer.disconnect());
  terminalResizeObservers.clear();
  terminalFitAddons.clear();
  terminalInstances.forEach((terminal) => terminal.dispose());
  terminalInstances.clear();
}

function applyTerminalTheme(theme) {
  const config = theme?.terminal || {};
  const colors = theme?.colors || {};
  const accent = `#${[colors.r ?? 0, colors.g ?? 234, colors.b ?? 255]
    .map((value) => Number(value).toString(16).padStart(2, "0")).join("")}`;
  const terminalOptions = {
    fontFamily: `"${config.fontFamily || "Fira Mono"}", "Share Tech Mono", Consolas, monospace`,
    cursorStyle: config.cursorStyle || "block",
    theme: {
      background: config.background || colors.light_black || "#01080b",
      foreground: config.foreground || accent,
      cursor: config.cursor || config.foreground || accent
    }
  };
  for (const terminal of terminalInstances.values()) {
    terminal.options = terminalOptions;
    terminal.refresh(0, Math.max(0, terminal.rows - 1));
  }
}

function bindTerminal() {
  const root = document.querySelector(".terminal-root");
  if (!root) return;
  const grid = root.querySelector("[data-terminal-grid]");
  const status = root.querySelector("[data-terminal-status]");
  if (!grid) return;
  if (!terminalBridgeBound) {
    terminalBridgeBound = true;
    window.edex.onTerminalData(({ paneId, data }) => {
      if (!terminalPaneIds.includes(paneId)) return;
      const next = `${terminalBuffers.get(paneId) || ""}${data}`.slice(-100000);
      terminalBuffers.set(paneId, next);
      const terminal = terminalInstances.get(paneId);
      if (!terminal) return;
      const activeBuffer = terminal.buffer?.active;
      const wasAtBottom = !activeBuffer
        || activeBuffer.viewportY >= activeBuffer.baseY;
      terminal.write(data, () => {
        if (wasAtBottom) terminal.scrollToBottom?.();
      });
    });
    window.edex.onTerminalCwd(({ paneId, cwd }) => {
      if (!paneId || !cwd || !terminalPaneIds.includes(paneId)) return;
      terminalCwds.set(paneId, cwd);
      const browserState = terminalBrowserState.get(paneId);
      if (browserState) browserState.path = cwd;
      const pane = document.querySelector(`[data-terminal-pane="${CSS.escape(paneId)}"]`);
      if (pane && terminalBrowserState.get(paneId)?.open) refreshTerminalFileBrowser(paneId, pane);
    });
    window.edex.onTerminalExit(({ paneId }) => {
      terminalInstances.get(paneId)?.writeln("\r\n[Terminal beendet]");
    });
    // Register the resize listener once; do not capture a replaced workspace DOM.
    window.addEventListener("resize", () => {
      terminalInstances.forEach((terminal, id) => {
        const pane = document.querySelector(`[data-terminal-pane="${CSS.escape(id)}"]`);
        fitTerminalPane(id, terminal, pane?.querySelector("[data-terminal-output]"));
      });
    }, { passive: true });
  }
  if (!terminalPaneIds.length) terminalPaneIds.push(`terminal-${terminalNextPane++}`);
  grid.style.setProperty("--terminal-columns", terminalGridMode === "1x1" ? "1" : "2");
  const layoutSelect = root.querySelector("[data-terminal-layout]");
  if (layoutSelect) layoutSelect.value = terminalGridMode;
  disposeAllTerminalInstances();
  terminalBrowserTimers.forEach((timer) => clearInterval(timer));
  terminalBrowserTimers.clear();
  grid.innerHTML = terminalPaneIds.map((id, index) => `
    <section class="terminal-pane" data-terminal-pane="${id}">
      <header class="terminal-pane-head"><span data-terminal-title>PowerShell-Konsole</span><span class="terminal-pane-actions"><select class="terminal-select" data-terminal-mode aria-label="Terminalansicht"><option value="shell">SHELL</option><option value="ssh">SSH</option></select><button type="button" class="terminal-mode-action" data-terminal-browser>FILES</button><button type="button" class="terminal-close" data-terminal-close aria-label="Grid schließen" title="Grid schließen">×</button></span></header>
      <div class="terminal-pane-body">
        <div class="terminal-output" data-terminal-output aria-label="Terminalausgabe"></div>
        <aside class="terminal-file-browser" data-terminal-file-browser hidden></aside>
      </div>
    </section>`).join("");
  terminalPaneIds.forEach((id) => {
    const pane = grid.querySelector(`[data-terminal-pane="${CSS.escape(id)}"]`);
    const output = pane?.querySelector("[data-terminal-output]");
    const fileBrowser = pane?.querySelector("[data-terminal-file-browser]");
    const modeSelect = pane?.querySelector("[data-terminal-mode]");
    const title = pane?.querySelector("[data-terminal-title]");
    if (!pane || !output || !fileBrowser) return;
    const currentMode = terminalModes.get(id) || "shell";
    if (modeSelect) modeSelect.value = currentMode;
    if (title) title.textContent = currentMode === "ssh"
      ? `SSH · ${terminalSshOptions.get(id)?.user || "?"}@${terminalSshOptions.get(id)?.host || "Ziel"}`
      : "PowerShell-Konsole";
    const existing = terminalInstances.get(id);
    const terminalConfig = state.theme?.terminal || {};
    const terminalAccent = `#${[state.theme?.colors?.r ?? 0, state.theme?.colors?.g ?? 234, state.theme?.colors?.b ?? 255]
      .map((value) => Number(value).toString(16).padStart(2, "0")).join("")}`;
    const terminal = existing || (window.Terminal ? new window.Terminal({
      cursorBlink: true,
      convertEol: true,
      fontFamily: `"${terminalConfig.fontFamily || "Fira Mono"}", "Share Tech Mono", Consolas, monospace`,
      fontSize: 13,
      cursorStyle: terminalConfig.cursorStyle || "block",
      theme: {
        background: terminalConfig.background || state.theme?.colors?.light_black || "#01080b",
        foreground: terminalConfig.foreground || terminalAccent,
        cursor: terminalConfig.cursor || terminalConfig.foreground || terminalAccent
      },
      scrollback: 5000
    }) : null);
    if (!terminal) return;
    if (!existing) {
      terminalInstances.set(id, terminal);
      terminal.open(output);
      const fitAddon = new window.FitAddon.FitAddon();
      terminal.loadAddon(fitAddon);
      terminalFitAddons.set(id, fitAddon);
      const bufferedOutput = terminalBuffers.get(id);
      if (bufferedOutput) {
        terminal.write(bufferedOutput, () => terminal.scrollToBottom?.());
      }
      terminal.onData((data) => window.edex.writeTerminal(id, data));
      terminal.onResize(({ cols, rows }) => window.edex.resizeTerminal(id, cols, rows));
    }
    if (!terminalResizeObservers.has(id) && window.ResizeObserver) {
      const resizeObserver = new window.ResizeObserver(() => {
        requestAnimationFrame(() => fitTerminalPane(id, terminal, output));
      });
      resizeObserver.observe(output);
      terminalResizeObservers.set(id, resizeObserver);
    }
    const browserButton = pane.querySelector("[data-terminal-browser]");
    browserButton?.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const browser = terminalBrowserState.get(id) || { open: false, path: "" };
      browser.open = !browser.open;
      terminalBrowserState.set(id, browser);
      fileBrowser.hidden = !browser.open;
      pane.classList.toggle("terminal-pane-files", browser.open);
      browserButton.classList.toggle("on", browser.open);
      if (browser.open) refreshTerminalFileBrowser(id, pane);
      else {
        clearInterval(terminalBrowserTimers.get(id));
        terminalBrowserTimers.delete(id);
        delete browser.pending;
      }
    });
    modeSelect?.addEventListener("change", async () => {
      if (modeSelect.value === "ssh") {
        const result = await openConnectionDialog("ssh", terminalSshOptions.get(id));
        if (!terminalPaneIds.includes(id)) return;
        if (!result) {
          modeSelect.value = terminalModes.get(id) || "shell";
          return;
        }
        if (result.action !== "connect") {
          await updateConnectionProfiles(result);
          modeSelect.value = terminalModes.get(id) || "shell";
          return;
        }
        const profile = result.profile;
        terminalSshOptions.set(id, {
          profileId: profile.id,
          host: profile.host,
          user: profile.user,
          port: profile.port,
          identityFile: profile.identityFile
        });
        terminalModes.set(id, "ssh");
        window.edex.closeTerminal(id);
        terminalStarted.delete(id);
        bindTerminal();
        return;
      } else {
        terminalStarted.delete(id);
        terminalModes.set(id, "shell");
        terminalSshOptions.delete(id);
        bindTerminal();
      }
    });
    pane.querySelector("[data-terminal-close]")?.addEventListener("click", () => {
      window.edex.closeTerminal(id);
      const index = terminalPaneIds.indexOf(id);
      if (index < 0) return;
      terminalPaneIds.splice(index, 1);
      forgetTerminalPane(id);
      if (!terminalPaneIds.length) terminalPaneIds.push(`terminal-${terminalNextPane++}`);
      bindTerminal();
    });
    fitTerminalPane(id, terminal, output);
    requestAnimationFrame(() => fitTerminalPane(id, terminal, output));
    if (!terminalStarted.has(id) && window.edex?.createTerminal) {
      terminalStarted.add(id);
      const shellType = currentMode === "ssh" ? "ssh" : "powershell";
      window.edex.createTerminal(id, terminalCwds.get(id), shellType, terminalSshOptions.get(id)).then((result) => {
        if (!terminalPaneIds.includes(id) || !result?.cwd) return;
        terminalCwds.set(id, result.cwd);
        const browserState = terminalBrowserState.get(id);
        if (browserState?.open) {
          browserState.path = result.cwd;
          refreshTerminalFileBrowser(id, pane);
        }
      }).catch?.((error) => {
        if (!terminalPaneIds.includes(id)) return;
        terminalStarted.delete(id);
        if (currentMode === "ssh") {
          toast(error.message || "SSH-Sitzung konnte nicht gestartet werden");
          terminalModes.set(id, "shell");
        }
      });
    }
    const browserState = terminalBrowserState.get(id);
    if (browserState?.open) {
      fileBrowser.hidden = false;
      pane.classList.add("terminal-pane-files");
      pane.querySelector("[data-terminal-browser]")?.classList.add("on");
      refreshTerminalFileBrowser(id, pane);
    }
  });
  const addButton = root.querySelector("[data-terminal-add]");
  if (addButton) addButton.onclick = () => {
    if (terminalPaneIds.length >= 4) return;
    terminalPaneIds.push(`terminal-${terminalNextPane++}`);
    bindTerminal();
  };
  if (layoutSelect) layoutSelect.onchange = (event) => {
    terminalGridMode = event.target.value;
    if (terminalGridMode === "2x2" && terminalPaneIds.length < 2) {
      terminalPaneIds.push(`terminal-${terminalNextPane++}`);
    }
    bindTerminal();
  };
  if (status) status.textContent = `${terminalPaneIds.length} Terminal-Sitzung${terminalPaneIds.length === 1 ? "" : "en"}`;
}

function formatSearchEngine(status) {
  const engine = status?.engine === "everything" ? "Everything" : "Lokaler Index";
  const count = Number(status?.count) || 0;
  const extra = (status?.roots || []).length;
  const bits = [engine];
  if (status?.indexing) bits.push("Indexierung läuft");
  else if (count) bits.push(`${count.toLocaleString()} Ergebnisse`);
  if (extra) bits.push(`${extra} LAN-Pfade`);
  if (status?.lastError) bits.push(status.lastError);
  return bits.join(" · ");
}

function bindFileSearch() {
  const input = document.getElementById("fs_query");
  const go = document.getElementById("fs_go");
  const results = document.getElementById("fs_results");
  if (!input || !results) return;
  let timer = 0;
  let token = 0;
  state.fileSearchDispose = () => {
    clearTimeout(timer);
    token++;
    state.fileSearchDispose = null;
  };
  const run = async () => {
    const query = input.value.trim();
    const stamp = ++token;
    if (!query) {
      results.innerHTML = "";
      await refreshSearchStatus();
      return;
    }
    setText("fs_status", "Suche läuft …");
    try {
      const payload = await window.edex.searchFiles(query, 80);
      if (stamp !== token || !input.isConnected) return;
      renderSearchResults(payload, query);
    } catch (err) {
      if (stamp !== token || !input.isConnected) return;
      results.innerHTML = `<p class="path-empty">${escapeHtml(err.message || "Suche fehlgeschlagen")}</p>`;
      setText("fs_status", "Suche fehlgeschlagen");
    }
  };
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(run, 160);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      clearTimeout(timer);
      run();
    }
  });
  go?.addEventListener("click", () => {
    clearTimeout(timer);
    run();
  });
  results.addEventListener("click", (event) => {
    const row = event.target.closest("[data-path]");
    if (!row) return;
    window.edex.openPath(row.dataset.path);
  });
  bindFileStage(results, {
    destDir: "",
    allowCreate: false,
    itemFromNode: (node) => {
      const target = node?.dataset?.path;
      if (!target) return null;
      const name = node.querySelector(".fs-name")?.textContent || target;
      return { path: target, name, isDirectory: false };
    },
    onRefresh: async () => {
      const q = document.getElementById("fs_query")?.value?.trim();
      if (q) document.getElementById("fs_go")?.click();
    }
  });
  refreshSearchStatus();
}

function renderSearchResults(payload, query) {
  const results = document.getElementById("fs_results");
  if (!results) return;
  const items = payload?.items || [];
  setText("fs_status", `${formatSearchEngine(payload)} · ${items.length} Ergebnisse`);
  if (!items.length) {
    results.innerHTML = `<p class="path-empty">Keine Dateien für „${escapeHtml(query)}“ gefunden</p>`;
    return;
  }
  results.innerHTML = items.map((item) => `
    <button type="button" class="fs-row" data-path="${escapeHtml(item.path)}" title="${escapeHtml(item.path)}">
      <span class="fs-name">${escapeHtml(item.name)}</span>
      <span class="fs-path">${escapeHtml(item.dir || item.path)}</span>
    </button>
  `).join("");
  window.edexI18n?.translatePage?.(results);
}

async function refreshSearchStatus() {
  const el = document.getElementById("fs_status");
  if (!el) return;
  try {
    const status = await window.edex.searchStatus();
    el.textContent = formatSearchEngine(status) + " · Suchbegriff eingeben";
  } catch {
    el.textContent = "Suche noch nicht bereit";
  }
}

async function addSearchFolder() {
  const folder = await window.edex.pickSearchRoot();
  if (!folder) return;
  try {
    await window.edex.addSearchRoot(folder);
    toast(`Suchpfad hinzugefügt: ${folder}`);
    refreshSearchStatus();
  } catch (err) {
    toast(err.message || "Pfad konnte nicht hinzugefügt werden");
  }
}

function openLanPathPrompt() {
  document.getElementById("lanPathEditor")?.closest(".modal_popup")?.remove();
  const modal = document.createElement("div");
  modal.className = "modal_popup info";
  modal.innerHTML = `
    <h1>LAN-Pfad</h1>
    <h2>例如 \\\\NAS\\share 或已對應的網路磁碟資料夾</h2>
    <table id="lanPathEditor">
      <tr><th>路徑</th><th><input id="lan_path_input" type="text" spellcheck="false" placeholder="\\\\伺服器\\分享" /></th></tr>
    </table>
    <div class="settings-footer">
      <button type="button" id="lan-cancel">Abbrechen</button>
      <button type="button" id="lan-ok">Hinzufügen und indizieren</button>
    </div>`;
  document.body.appendChild(modal);
  window.edexI18n?.translatePage?.(modal);
  const input = document.getElementById("lan_path_input");
  if (input && window.edexI18n?.locale?.() !== "zh-Hant") input.placeholder = "\\\\Server\\Share";
  input?.focus();
  document.getElementById("lan-cancel").onclick = () => modal.remove();
  document.getElementById("lan-ok").onclick = async () => {
    const value = input.value.trim();
    if (!value) return toast("Bitte einen Pfad eingeben");
    try {
      await window.edex.addSearchRoot(value);
      modal.remove();
      toast(`Hinzugefügt: ${value}`);
      refreshSearchStatus();
    } catch (err) {
      toast(err.message || "Pfad konnte nicht hinzugefügt werden");
    }
  };
  input?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") document.getElementById("lan-ok")?.click();
  });
}

async function openSearchRootsEditor() {
  document.getElementById("searchRootsEditor")?.closest(".modal_popup")?.remove();
  let status;
  try {
    status = await window.edex.searchStatus();
  } catch (err) {
    toast(err.message || "Suchpfade konnten nicht gelesen werden");
    return;
  }
  const roots = status.roots || [];
  const modal = document.createElement("div");
  modal.className = "modal_popup info";
  modal.innerHTML = `
    <h1>Suchpfade</h1>
    <h2>${status.includeLocal ? "Lokale Laufwerke eingeschlossen" : "Lokale Laufwerke nicht indiziert"} · ${status.engine === "everything" ? "Everything beschleunigt" : "Dateinamen-Index"}</h2>
    <div id="searchRootsEditor" class="fs-roots">
      ${roots.length
        ? roots.map((root) => `
          <div class="fs-root-row">
            <span>${escapeHtml(root)}</span>
            <button type="button" data-del-root="${escapeHtml(root)}">Entfernen</button>
          </div>`).join("")
        : `<p class="cal-editor-empty">Noch keine LAN-Pfade oder zusätzlichen Ordner hinzugefügt.</p>`}
    </div>
    <div class="settings-footer">
      <button type="button" id="fs-local-toggle">${status.includeLocal ? "Lokale Laufwerke deaktivieren" : "Lokale Laufwerke aktivieren"}</button>
      <button type="button" id="fs-roots-close">Schließen</button>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelectorAll("[data-del-root]").forEach((btn) => {
    btn.onclick = async () => {
      try {
        await window.edex.removeSearchRoot(btn.dataset.delRoot);
        toast("Suchpfad entfernt");
        modal.remove();
        openSearchRootsEditor();
        refreshSearchStatus();
      } catch (err) {
        toast(err.message || "Pfad konnte nicht entfernt werden");
      }
    };
  });
  document.getElementById("fs-local-toggle").onclick = async () => {
    await window.edex.setSearchLocal(!status.includeLocal);
    modal.remove();
    toast(status.includeLocal ? "Index lokaler Laufwerke deaktiviert" : "Index lokaler Laufwerke aktiviert");
    openSearchRootsEditor();
    refreshSearchStatus();
  };
  document.getElementById("fs-roots-close").onclick = () => modal.remove();
}

async function rebuildFileSearch() {
  toast("Index wird neu erstellt …");
  try {
    await window.edex.searchRebuild();
    toast("Index wurde neu erstellt");
    refreshSearchStatus();
  } catch (err) {
    toast(err.message || "Index konnte nicht erstellt werden");
  }
}

function dateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function bindCalendar() {
  if (!document.getElementById("cal_grid")) return;
  document.getElementById("cal_prev")?.addEventListener("click", () => {
    state.calCursor.setMonth(state.calCursor.getMonth() - 1);
    renderCalendar();
  });
  document.getElementById("cal_next")?.addEventListener("click", () => {
    state.calCursor.setMonth(state.calCursor.getMonth() + 1);
    renderCalendar();
  });
  refreshCalendar();
}

async function refreshCalendar() {
  try {
    state.calNotes = await window.edex.getCalendarNotes() || {};
  } catch (error) {
    console.error("[calendar]", error);
    toast(String(error.message || error));
  }
  renderCalendar();
}

function mondayIndex(jsDay) {
  return (jsDay + 6) % 7;
}

function renderCalendar() {
  const grid = document.getElementById("cal_grid");
  const title = document.getElementById("cal_title");
  if (!grid || !title) return;
  const y = state.calCursor.getFullYear();
  const m = state.calCursor.getMonth();
  title.textContent = `${y} / ${m + 1}`;
  const start = mondayIndex(new Date(y, m, 1).getDay());
  const days = new Date(y, m + 1, 0).getDate();
  const today = dateKey(new Date());
  const cells = [];
  for (let i = 0; i < start; i++) {
    cells.push({ empty: true, sun: i === 6 });
  }
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${pad(m + 1)}-${pad(d)}`;
    const jsDay = new Date(y, m, d).getDay();
    cells.push({
      empty: false,
      key,
      day: d,
      sun: jsDay === 0,
      holiday: window.edexMacauHolidays?.get(key) || "",
      notes: state.calNotes[key] || [],
      today: key === today,
      selected: key === state.calSelected
    });
  }
  while (cells.length < 42) {
    cells.push({ empty: true, sun: cells.length % 7 === 6 });
  }
  grid.innerHTML = cells.map((cell) => {
    if (cell.empty) {
      return `<span class="cal-cell empty${cell.sun ? " sun" : ""}"></span>`;
    }
    const cls = ["cal-cell"];
    if (cell.sun) cls.push("sun");
    if (cell.today) cls.push("today");
    if (cell.selected) cls.push("selected");
    if (cell.holiday) cls.push("holiday");
    if (cell.notes.length) cls.push("has-notes");
    const holiday = cell.holiday
      ? `<span class="cal-holiday" title="${escapeHtml(cell.holiday)}">${escapeHtml(cell.holiday)}</span>`
      : "";
    const previews = cell.notes.slice(0, 4).map((n, i) =>
      `<span class="cal-preview">${i + 1}. ${escapeHtml(n.text)}</span>`
    ).join("");
    const more = cell.notes.length > 4 ? `<span class="cal-preview more">+${cell.notes.length - 4}</span>` : "";
    return `<button type="button" class="${cls.join(" ")}" data-date="${cell.key}">
      <span class="cal-num">${cell.day}</span>
      ${holiday}
      <span class="cal-previews">${previews}${more}</span>
    </button>`;
  }).join("");
  grid.querySelectorAll("[data-date]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.calSelected = btn.dataset.date;
      grid.querySelectorAll(".cal-cell.selected").forEach((el) => el.classList.remove("selected"));
      btn.classList.add("selected");
    });
    btn.addEventListener("dblclick", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openCalNoteEditor(btn.dataset.date);
    });
  });
}

function formatNotesForWeChat(dateKey, notes = []) {
  const lines = [`${dateKey} Kalendereinträge`];
  if (!notes.length) {
    lines.push("(Keine Einträge)");
  } else {
    notes.forEach((n, i) => lines.push(`${i + 1}. ${n.text}`));
  }
  return lines.join("\n");
}

function openCalNoteEditor(key) {
  document.getElementById("calNoteEditor")?.closest(".modal_popup")?.remove();
  state.calSelected = key;
  const notes = state.calNotes[key] || [];
  const holiday = window.edexMacauHolidays?.get(key) || "";
  let editingId = null;
  const modal = document.createElement("div");
  modal.className = "modal_popup info cal-editor";
  modal.innerHTML = `
    <div class="cal-editor-head">
      <div class="cal-editor-heading">
        <h1>Kalendereinträge</h1>
        <h2>${escapeHtml(key)}${holiday ? ` · ${escapeHtml(holiday)}` : ""}</h2>
      </div>
      <div class="cal-editor-actions">
        <button type="button" id="cal-note-wechat">Zu WeChat kopieren</button>
        <button type="button" id="cal-note-cancel">Schließen</button>
      </div>
    </div>
    <div class="cal-editor-list" id="calNoteEditor">
      ${notes.length
        ? notes.map((n, i) => `
          <div class="cal-editor-item" data-edit="${escapeHtml(n.id)}">
            <span class="cal-editor-idx">${i + 1}.</span>
            <span class="cal-editor-text">${escapeHtml(n.text)}</span>
            <button type="button" data-edit-btn="${escapeHtml(n.id)}">Bearbeiten</button>
            <button type="button" data-del="${escapeHtml(n.id)}">Löschen</button>
          </div>`).join("")
        : `<p class="cal-editor-empty">Für diesen Tag gibt es noch keine Einträge.</p>`}
    </div>
    <label class="cal-editor-label" for="cal_note_text" id="cal_note_label">Eintrag hinzufügen</label>
    <textarea id="cal_note_text" rows="4" placeholder="Eintrag eingeben …"></textarea>
    <div class="cal-editor-add">
      <button type="button" id="cal-note-save">Eintrag hinzufügen</button>
    </div>
  `;
  document.body.appendChild(modal);
  window.edexI18n?.translatePage?.(modal);
  placeCentered(modal);
  window.edex?.setMouseIgnore?.(false);
  const input = modal.querySelector("#cal_note_text");
  const label = modal.querySelector("#cal_note_label");
  const saveBtn = modal.querySelector("#cal-note-save");
  input?.focus();

  const setEditMode = (id, text) => {
    editingId = id || null;
    modal.querySelectorAll(".cal-editor-item").forEach((el) => {
      el.classList.toggle("active", Boolean(id) && el.dataset.edit === id);
    });
    if (id) {
      label.textContent = "Eintrag bearbeiten";
      saveBtn.textContent = window.edexI18n?.translateDynamic?.("儲存修改") || "Änderungen speichern";
      input.value = text || "";
      input.focus();
    } else {
      label.textContent = "Eintrag hinzufügen";
      saveBtn.textContent = "Eintrag hinzufügen";
      input.value = "";
      input.focus();
    }
  };

  const close = () => modal.remove();
  modal.querySelector("#cal-note-cancel").onclick = close;

  const startEdit = (id) => {
    const note = (state.calNotes[key] || []).find((n) => n.id === id);
    if (note) setEditMode(id, note.text);
  };

  modal.querySelectorAll("[data-edit]").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest("[data-del]")) return;
      startEdit(row.dataset.edit);
    });
  });

  modal.querySelectorAll("[data-del]").forEach((btn) => {
    btn.onclick = async (event) => {
      event.stopPropagation();
      try { state.calNotes = await window.edex.removeCalendarNote(key, btn.dataset.del) || {}; }
      catch (error) { toast(String(error.message || error)); return; }
      renderCalendar();
      close();
      openCalNoteEditor(key);
    };
  });

  modal.querySelector("#cal-note-wechat").onclick = async () => {
    const list = state.calNotes[key] || [];
    const text = formatNotesForWeChat(key, list);
    await window.edex.copyText(text);
    toast("Kopiert, bereit zum Einfügen in WeChat");
  };

  const save = async () => {
    const text = input.value.trim();
    if (!text) {
      toast("Bitte einen Eintrag eingeben");
      return;
    }
    let result;
    try {
      if (editingId) result = await window.edex.updateCalendarNote(key, editingId, text);
      else result = await window.edex.addCalendarNote(key, text);
    } catch (error) { toast(String(error.message || error)); return; }
    state.calNotes = result?.notes || result || {};
    renderCalendar();
    close();
    openCalNoteEditor(key);
  };
  saveBtn.onclick = save;
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      save();
    }
  });
}

function parentDir(target) {
  const value = String(target || "");
  const idx = Math.max(value.lastIndexOf("\\"), value.lastIndexOf("/"));
  return idx > 0 ? value.slice(0, idx) : "";
}

function isVirtualPath(target) {
  const value = String(target || "");
  return !value || /^shell:/i.test(value) || value.includes("::{") || value.startsWith("::");
}

function isDriveRoot(target) {
  return /^[a-zA-Z]:\\?$/.test(String(target || "").trim());
}

function tagDotsHtml(tags) {
  const list = Array.isArray(tags) ? tags : [];
  if (!list.length) return "";
  const dots = list.map((id) => {
    const tag = MACOS_TAGS.find((t) => t.id === id);
    if (!tag) return "";
    return `<i class="tag-dot" style="background:${tag.color}" title="${escapeHtml(tag.label)}"></i>`;
  }).join("");
  return dots ? `<span class="tag-dots">${dots}</span>` : "";
}

const bindFileStage = (...args) => window.edexFolderPanel.bindFileStage(...args);
const itemFromIcon = (...args) => window.edexFolderPanel.itemFromIcon(...args);
const fileMenuItems = (...args) => window.edexFolderPanel.fileMenuItems(...args);
const canNativeFileItem = (...args) => window.edexFolderPanel.canNativeFileItem(...args);
const fileStageRoot = (...args) => window.edexFolderPanel.fileStageRoot(...args);
const stageFileNodes = (...args) => window.edexFolderPanel.stageFileNodes(...args);
const clearStageSelection = (...args) => window.edexFolderPanel.clearStageSelection(...args);
const selectedPathsInStage = (...args) => window.edexFolderPanel.selectedPathsInStage(...args);
const selectFileNode = (...args) => window.edexFolderPanel.selectFileNode(...args);
const hideFileDragGhost = (...args) => window.edexFolderPanel.hideFileDragGhost(...args);
const bindNativeFileDrag = (...args) => window.edexFolderPanel.bindNativeFileDrag(...args);
const promptTextInput = (...args) => window.edexFolderPanel.promptTextInput(...args);
const promptFolderName = (...args) => window.edexFolderPanel.promptFolderName(...args);
const promptRename = (...args) => window.edexFolderPanel.promptRename(...args);
const startRename = (...args) => window.edexFolderPanel.startRename(...args);

function fillIconStage(stage, items, opts = {}) {
  const view = opts.view === "list" ? "list" : "grid";
  const listMode = view === "list";
  const dragRoot = fileStageRoot(stage) || stage;
  stage.classList.toggle("view-list", listMode);
  stage.classList.toggle("view-grid", !listMode);
  stage.innerHTML = "";
  const gap = snapGap();

  items.forEach((item) => {
    const node = document.createElement("div");
    node.className = "desk-icon";
    if (isDesktopFavorite(item)) node.classList.add("favorite");
    node.dataset.path = item.path;
    node.dataset.name = item.name || "";
    node.dataset.dir = item.isDirectory ? "1" : "0";
    node.dataset.kind = item.kind || "";
    if (item.targetPath) node.dataset.targetPath = item.targetPath;
    if (item.targetIsDirectory) node.dataset.targetDir = "1";
    node.dataset.tags = JSON.stringify(item.tags || []);
    try {
      node.dataset.itemJson = JSON.stringify({
        path: item.path,
        name: item.name,
        displayName: item.displayName,
        isDirectory: Boolean(item.isDirectory),
        targetPath: item.targetPath || "",
        targetIsDirectory: Boolean(item.targetIsDirectory),
        kind: item.kind || "",
        category: item.category || "",
        size: item.size,
        sizeLabel: item.sizeLabel || "",
        mtime: Number(item.mtime) || 0,
        tags: item.tags || []
      });
    } catch {
      // ignore
    }
    const label = itemLabel(item);
    const symbol = opts.symbolStyle ? desktopSymbolMarkup(item, opts.symbolStyle) : fileBrowserIcon(item);
    node.innerHTML = `<span class="desk-icon-face">${symbol}${tagDotsHtml(item.tags)}</span><h3>${escapeHtml(label)}</h3><span class="meta">${escapeHtml(item.sizeLabel || "")}</span>`;
    if (opts.desktopActions) window.edexDesktopCustomizations?.decorate(node, item);
    node.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || event.buttons) return;
      const name = isVirtualPath(item.path) ? window.edexI18n?.translateDynamic?.(label) || label : item.name || label;
      showFileNameFocus(node, name);
    });
    node.addEventListener("pointerleave", () => hideFileNameFocus(node));
    node.addEventListener("contextmenu", () => hideFileNameFocus(node));
    node.addEventListener("pointerdown", (event) => {
      hideFileNameFocus(node);
      if (event.button !== 0) return;
      holdOverlayHits(1500);
    }, true);
    // OS file drag — only after a real drag; do not steal double-clicks.
    bindNativeFileDrag(node, item, dragRoot, opts.desktopActions ? confirmDesktopCategoryDrop : null);
    if (opts.draggable && !listMode) bindIconDrag(node, item, gap);
    stage.appendChild(node);
  });
  bindFileStage(stage, {
    destDir: opts.destDir || "",
    allowCreate: opts.allowCreate,
    desktopActions: opts.desktopActions,
    onRefresh: opts.onRefresh
  });
}

function bindIconDrag(node, item, gap) {
  node.addEventListener("pointerdown", (event) => {
    if (event.detail > 1) return;
    event.preventDefault();
    node.classList.add("dragging");
    node.style.zIndex = String(++state.zTop);
    const startX = event.clientX;
    const startY = event.clientY;
    const origX = node.offsetLeft;
    const origY = node.offsetTop;
    const move = (ev) => {
      let x = origX + (ev.clientX - startX);
      let y = origY + (ev.clientY - startY);
      if (state.settings.snapWidgets) {
        x = Math.round(x / gap) * gap;
        y = Math.round(y / gap) * gap;
      }
      x = Math.max(0, x);
      y = Math.max(0, y);
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      state.iconPositions[item.path] = { x, y };
    };
    const up = () => {
      node.classList.remove("dragging");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      persistLayout();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
}

function itemKindBucket(item) {
  if (!item) return "other";
  if (item.kind === "thispc" || item.kind === "recycle") return "icons";
  const name = String(item.name || "");
  if (/\.(lnk|url)$/i.test(name) || item.category === "shortcuts" || item.kind === "shortcut") {
    return "icons";
  }
  if (item.isDirectory) return "folders";
  return item.category || "other";
}

function desktopFavoritePath(itemOrPath) {
  return String(typeof itemOrPath === "string" ? itemOrPath : itemOrPath?.path || "").trim();
}

function isDesktopFavorite(itemOrPath) {
  const path = desktopFavoritePath(itemOrPath);
  return Boolean(path) && state.desktopFavorites.includes(path);
}

async function toggleDesktopFavorite(item) {
  const path = desktopFavoritePath(item);
  if (!path) return;
  const favorites = new Set(state.desktopFavorites);
  if (favorites.has(path)) favorites.delete(path);
  else favorites.add(path);
  state.desktopFavorites = [...favorites];
  try {
    await window.edex.desktopCustomSaveFavorites(state.desktopFavorites);
    await persistLayout();
  } catch (error) {
    // Preserve the existing favorite even if a removable backup drive is offline.
    try { await window.edex.saveSettings({ desktopFavorites: state.desktopFavorites }); }
    catch (fallbackError) { toast(fallbackError?.message || "Favorit konnte nicht gespeichert werden"); return; }
    toast(`Favorit gespeichert, aber Desktop-Backup fehlgeschlagen: ${error?.message || error}`);
  }
  arrangeDesktop();
}

state.isDesktopFavorite = isDesktopFavorite;
state.toggleDesktopFavorite = toggleDesktopFavorite;

function deskFilterBuckets() {
  return [
    ...(window.edexDesktopCustomizations?.categories() || []).map((category) => ({ id: category.id, label: `${category.icon || ""} ${category.name}`.trim() })),
    { id: "folders", label: "文件夾" },
    { id: "icons", label: "圖標" },
    ...FILE_FORMAT_FILTERS
  ];
}

function matchesDeskFilter(item, filter) {
  if (window.edexDesktopCustomizations?.customFilterIds().includes(filter))
    return window.edexDesktopCustomizations.matches(item, filter);
  if (filter === "favorites") return isDesktopFavorite(item);
  const bucket = itemKindBucket(item);
  if (!filter || filter === "all") return true;
  if (filter === "files") return !["folders", "icons"].includes(bucket);
  return bucket === filter;
}

const activeDesktopFolderTab = (...args) => window.edexFolderPanel.activeDesktopFolderTab(...args);
const activeDesktopDropDir = (...args) => window.edexFolderPanel.activeDesktopDropDir(...args);
const folderTabTitle = (...args) => window.edexFolderPanel.folderTabTitle(...args);

function ensureDesktopEnabled() {
  if (!state.primary) return false;
  if (state.desktopEnabled !== false && document.getElementById("card_desktop")) return true;
  state.desktopEnabled = true;
  if (!state.desktopStage) state.desktopStage = findEmptyBox(defaultDesktop(), { desktop: true });
  persistLayout();
  // rebuildWorkspace keeps state.layout; never assign defaultWidgets() here.
  rebuildWorkspace();
  return Boolean(document.getElementById("card_desktop"));
}

/** Remove retired panel types from working layouts, without replaying a stale full map. */
async function purgePanelFromSavedLayouts(panelIds) {
  const ids = (Array.isArray(panelIds) ? panelIds : [panelIds]).filter(id => REMOVED_PANELS.has(id));
  if (!ids.length) return;
  try {
    const result = await window.edex.saveSettings({ retiredPanelCleanup: { ids, layoutRevision: Number(state.bootstrap?.settings?.presetLayoutRevision || 0) } });
    if (result?.settings) state.settings = result.settings;
  } catch (error) { logUiAction("preset.cleanup", error.message); }
}

/** Resolve a real folder path for desktop tab open (folder or .lnk → folder). */
function resolveFolderForTab(item) {
  if (!item) return null;
  const pathValue = String(item.path || "").trim();
  const target = String(item.targetPath || "").trim();
  const name = itemLabel(item) || item.name || item.displayName || "";
  if (item.isDirectory && pathValue && !isVirtualPath(pathValue)) {
    return { path: pathValue, name: name || folderTabTitle(pathValue), isDirectory: true };
  }
  if ((item.targetIsDirectory || item.kind === "shortcut") && target && !isVirtualPath(target)) {
    // Folder shortcuts often only set targetPath; treat as folder when target has no file ext
    // or explicit targetIsDirectory flag.
    const base = target.split(/[/\\]/).pop() || "";
    const looksFile = /\.[a-z0-9]{1,8}$/i.test(base);
    if (item.targetIsDirectory || !looksFile) {
      return { path: target, name: name || folderTabTitle(target), isDirectory: true };
    }
  }
  return null;
}

const renderDeskTabs = (...args) => window.edexFolderPanel.renderDeskTabs(...args);
const bindDeskTabs = (...args) => window.edexFolderPanel.bindDeskTabs(...args);
const openFolderInDesktopTab = (...args) => window.edexFolderPanel.openFolderInDesktopTab(...args);
const closeDesktopFolderTab = (...args) => window.edexFolderPanel.closeDesktopFolderTab(...args);
const refreshActiveDesktopView = (...args) => window.edexFolderPanel.refreshActiveDesktopView(...args);
const loadFolderTabListing = (...args) => window.edexFolderPanel.loadFolderTabListing(...args);

function refreshDesktopFilters() {
  const bar = document.getElementById("desk-filter-bar");
  if (!bar) return;
  const categories = window.edexDesktopCustomizations?.categories() || [];
  bar.innerHTML = [
    ...DESK_FILTERS.map((entry) => `<button type="button" data-desk-filter="${escapeHtml(entry.id)}">${escapeHtml(window.edexI18n?.translateDynamic?.(entry.label) || entry.label)}</button>`),
    ...categories.map((entry) => `<button type="button" data-desk-category data-desk-filter="${escapeHtml(entry.id)}" style="--bockis-filter-color:${escapeHtml(entry.color || "#41d9ff")}" title="${escapeHtml(entry.name)}">${escapeHtml(entry.icon || "")} ${escapeHtml(entry.name)}</button>`),
    `<button type="button" class="bockis-filter-manage" data-desk-custom-manager>${escapeHtml(window.edexI18n?.t?.("desktopCustom.manageButton") || "+ Kategorien / Gestaltung")}</button>`
  ].join("");
  syncDeskFilters();
}
let desktopCategoryDropPending = false;
async function confirmDesktopCategoryDrop(item, categoryId) {
  const customizations = window.edexDesktopCustomizations;
  const category = customizations?.categories().find(entry => entry.id === categoryId);
  if (!category || desktopCategoryDropPending || customizations.matches(item, categoryId)) return;
  const t = (key, fallback, args) => window.edexI18n?.t?.(`desktopCustom.${key}`, args) || fallback;
  desktopCategoryDropPending = true;
  try {
    const name = item.displayName || item.name || item.path;
    if (!await showThemedConfirmDialog({
      title: t("assignCategory", "Einer Kategorie hinzufügen"),
      message: t("dropConfirm", `„${name}“ der Kategorie „${category.name}“ zuordnen?`, { name, category: category.name }),
      confirmLabel: t("confirmAssign", "Zuordnen"),
      variant: "info"
    })) return;
    if (await customizations.assignCategory(item, categoryId)) {
      const buttons = document.querySelectorAll("#desk-filter-bar [data-desk-category]");
      const target = [...buttons].find(button => button.dataset.deskFilter === categoryId);
      target?.click();
      target?.focus({ preventScroll: true });
    }
  } catch (error) {
    toast(error.message || String(error));
  } finally {
    desktopCategoryDropPending = false;
  }
}
function bindDeskFilters(desk) {
  const bar = desk.querySelector("#desk-filter-bar");
  if (!bar || bar.dataset.bockisBound === "1") return;
  bar.dataset.bockisBound = "1";
  bar.addEventListener("click", (event) => {
    if (event.target.closest("[data-desk-custom-manager]")) {
      event.preventDefault(); event.stopPropagation();
      window.edexDesktopCustomizations?.manager();
      return;
    }
    const button = event.target.closest("[data-desk-filter]");
    if (!button) return;
    event.preventDefault(); event.stopPropagation();
    state.desktopFilter = button.dataset.deskFilter || "all";
    state.desktopTabId = "classify";
    persistLayout();
    arrangeDesktop();
  });
  refreshDesktopFilters();
}

const syncDeskFilters = (...args) => window.edexDesktopLayout.syncDeskFilters(...args);
const renderGroupedDesktop = (...args) => window.edexDesktopLayout.renderGroupedDesktop(...args);
const renderDesktopFolderTab = (...args) => window.edexDesktopLayout.renderDesktopFolderTab(...args);
const syncDesktopChrome = (...args) => window.edexDesktopLayout.syncDesktopChrome(...args);

async function arrangeDesktop() {
  const stage = document.getElementById("desktop-stage");
  if (!stage) return;
  hideFileNameFocus(stage);
  syncDesktopChrome();
  const iconScale = Math.max(0.6, Math.min(2, Number(state.desktopIconScale) || Number(state.settings.desktopIconScale) || 1));
  const fontScale = Math.max(0.7, Math.min(1.8, Number(state.desktopFontScale) || Number(state.settings.desktopFontScale) || 1));
  stage.style.setProperty("--path-icon-size", `${3.2 * iconScale}rem`);
  stage.style.setProperty("--path-list-icon-size", `${2 * iconScale}rem`);
  stage.style.setProperty("--path-grid-min", `${6.6 * iconScale}rem`);
  stage.style.setProperty("--path-font-size", `${fontScale}em`);
  stage.style.setProperty("--path-label-size", `${0.78 * fontScale}rem`);

  const folderTab = activeDesktopFolderTab();
  const view = state.iconView === "list" ? "list" : "grid";

  if (folderTab) {
    await renderDesktopFolderTab(stage, folderTab, view, arrangeDesktop);
    return;
  }

  const destDir = state.bootstrap?.desktop || "";
  const all = desktopItems();
  const filter = state.desktopFilter || "all";
  const fileOpts = {
    destDir,
    desktopActions: true,
    symbolStyle: state.desktopSymbolStyle,
    isFavorite: isDesktopFavorite,
    onFavoriteToggle: toggleDesktopFavorite,
    onRefresh: async () => {
      await loadDesktopListing();
      arrangeDesktop();
    }
  };
  const buckets = deskFilterBuckets();
  if (state.desktopGrouped && filter === "all") {
    renderGroupedDesktop(stage, all, buckets, view, fileOpts);
    return;
  }
  stage.classList.remove("view-grouped");
  const items = all.filter((item) => matchesDeskFilter(item, filter));
  fillIconStage(stage, items, { draggable: false, view, ...fileOpts });
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = window.edexI18n?.translateDynamic?.(text) || text;
}

function renderStats() {
  // Category / storage panels removed — keep no-op for existing call sites.
}

function log(text) {
  const node = document.getElementById("op_log");
  if (!node) return;
  const time = new Date().toLocaleTimeString(window.edexI18n?.locale?.() || "zh-Hant", { hour12: false });
  const entry = document.createDocumentFragment();
  entry.append(document.createTextNode(`[${time}] ${window.edexI18n?.translateDynamic?.(text) || String(text)}`));
  entry.append(document.createElement("br"));
  node.prepend(entry);
}

function updateDisplayChip() {
  const chip = document.getElementById("display_chip");
  if (!chip) return;
  const { width, height } = pageSize();
  const role = state.primary ? "主螢幕" : "獨立頁面";
  const who = state.bootstrap?.username || "";
  const monitor = `顯示器 ${state.displayIndex + 1} · ${layoutMode().toUpperCase()}`;
  const localize = (value) => window.edexI18n?.translateDynamic?.(value) || value;
  chip.textContent = `${localize(monitor)} · ${width}×${height} · ${who} · ${localize(role)}`;
}

async function refreshPlan() {
  if (!state.scan) return;
  state.plan = await window.edex.plan(state.scan, { includeFolders: state.includeFolders });
  setText("st_plan", `${state.plan.count} 筆`);
  setText("st_folders", state.includeFolders ? "一併移動" : "略過");
}

async function doScan() {
  const cards = state.pathCards.filter((card) => card.path);
  setText("st_mode", "掃描中");
  try {
    if (!cards.length) {
      state.scan = null;
      state.plan = null;
    } else {
      await Promise.all(cards.map((card) => scanCard(card)));
    }
  } finally {
    setText("st_mode", "待命");
  }
  await loadDesktopListing();
  arrangeDesktop();
}

async function confirmStudioDraftClose(modal) {
  const studio = modal.querySelector(".theme-studio-in-settings");
  if (studio?.__bockisIsBusy?.()) return false;
  if (await studio?.__bockisConfirmDiscardDraft?.() === false) return false;
  return await modal.__performanceManager?.confirmDiscard?.() !== false;
}

async function closeSettings(draftConfirmed = false) {
  const modal = document.getElementById("settingsEditor")?.closest(".modal_popup");
  if (modal && !draftConfirmed) {
    if (modal.__settingsSaving || modal.__closeConfirmPending) return false;
    modal.__closeConfirmPending = true;
    let confirmed = false;
    try {
      confirmed = await modal.__confirmGeneralDraftClose?.() !== false && await confirmStudioDraftClose(modal);
    } finally { modal.__closeConfirmPending = false; }
    if (!confirmed || modal.__settingsSaving || modal.isConnected === false) return false;
  }
  if (modal?.querySelector(".theme-studio-in-settings")) {
    const studio = modal.querySelector(".theme-studio-in-settings");
    studio?.__bockisDisposeLocale?.();
    studio?.__bockisStopDesktopPreview?.().catch?.((error) =>
      console.error("Theme Studio preview cleanup failed:", error));
  }
  modal?.__performanceManager?.dispose();
  modal?.__connectManager?.dispose();
  modal?.__disposeDesignPickers?.();
  modal?.__layoutPreview?.dispose();
  modal?.__presetThumbnail?.dispose();
  clearSnapGuides();
  modal?.remove();
  return true;
}

async function requestPresetName() {
  const value = await window.edexDialog.prompt("", "Mein Preset", {
    title: "Preset speichern",
    label: "Preset-Name",
    confirmLabel: "Speichern"
  });
  return value || null;
}

async function saveDesktopLayout() {
  snapAllLayoutToGrid();
  try {
    await persistLayout();
    toast("Desktop-Layout dieses Monitors gespeichert");
    return true;
  } catch (err) {
    toast(err?.message || "Layout konnte nicht gespeichert werden");
    return false;
  }
}

function planAdaptiveStart() {
  return window.edexAdaptiveStart.plan({
    ...workspaceRect(), grid: gridSize(), central: centralZoneRect(), primary: state.primary,
    dockEnabled: dockEnabled(), dockPosition: state.displayDockSettings?.position || state.settings.dockPosition || "bottom",
    dockHeight: window.dockPanel?.dockHeight?.(state) || 72,
    edgeEnabled: window.edexMonitorLayout.edgeAvailable(state.settings)
  });
}

async function resetDesktopLayout() {
  const adaptive = planAdaptiveStart();
  state.preservePresetGeometry = true;
  state.presetTaskDockFixed = true;
  state.layout = adaptive.layout;
  if (dockEnabled()) state.layout.dock = { ...PANEL_META.dock.box, locked: true };
  state.desktopStage = adaptive.desktopStage || defaultDesktop();
  state.desktopEnabled = Boolean(adaptive.desktopStage);
  state.pathCards = [];
  state.desktopFolderTabs = [];
  state.desktopTabId = "classify";
  try {
    rebuildWorkspace();
    await persistLayout();
    toast("Desktop-Layout zurückgesetzt");
  } catch (err) {
    toast(err?.message || "Layout konnte nicht zurückgesetzt werden");
  }
}

function openOrganizerSettings() {
  document.getElementById("organizerSettingsModal")?.remove();
  const modal = document.createElement("div");
  modal.id = "organizerSettingsModal";
  modal.className = "modal_popup info central-settings-modal";
  modal.innerHTML = `
    <h1>Desktop organisieren</h1>
    <p>Lege fest, ob die Desktop-Inhalte nur gruppiert angezeigt oder tatsächlich in Kategorie- und Endungsordner verschoben werden.</p>
    <table>
      <tr><th>Option</th><th>Wert</th></tr>
      <tr>
        <td>Dateien verschieben</td>
        <td><label><input id="organizer-migrate" type="checkbox" ${state.settings?.migrateFiles ? "checked" : ""}> Dateien beim Organisieren verschieben</label></td>
      </tr>
      <tr>
        <td>Ordner einbeziehen</td>
        <td><label><input id="organizer-folders" type="checkbox" ${state.includeFolders ? "checked" : ""}> Ordner ebenfalls einbeziehen</label></td>
      </tr>
    </table>
    <div class="settings-footer">
      <button type="button" id="organizer-save">Speichern</button>
      <button type="button" id="organizer-run">Speichern und ausführen</button>
      <button type="button" id="organizer-close">Schließen</button>
    </div>`;
  document.body.appendChild(modal);
  placeCentered(modal, { width: Math.min(620, window.innerWidth * 0.55), topRatio: 0.22 });

  const save = async () => {
    const migrateFiles = Boolean(modal.querySelector("#organizer-migrate")?.checked);
    const includeFolders = Boolean(modal.querySelector("#organizer-folders")?.checked);
    const result = await window.edex.saveSettings({ migrateFiles, includeFolders });
    state.settings = result.settings || { ...state.settings, migrateFiles, includeFolders };
    state.includeFolders = includeFolders;
    toast("Organisations-Einstellungen gespeichert");
  };
  modal.querySelector("#organizer-save")?.addEventListener("click", async () => {
    try {
      await save();
      modal.remove();
    } catch (err) {
      toast(err?.message || "Organisations-Einstellungen konnten nicht gespeichert werden");
    }
  });
  modal.querySelector("#organizer-run")?.addEventListener("click", async () => {
    try {
      await save();
      modal.remove();
      await runOrganize();
    } catch (err) {
      toast(err?.message || "Organisation konnte nicht gestartet werden");
    }
  });
  modal.querySelector("#organizer-close")?.addEventListener("click", () => modal.remove());
}

function updateAvailableThemes(themes) {
  if (!Array.isArray(themes) || themes.some((name) => typeof name !== "string")) {
    console.error("[Theme Studio] Ungültige Theme-Liste erhalten");
    return;
  }
  state.themes = themes.slice();
  const select = document.querySelector("#set-theme");
  if (select) {
    const previous = select.value;
    const options = themes.map((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = (typeof window !== "undefined" && window.edexPacks?.label?.(name)) || name;
      return option;
    });
    select.replaceChildren(...options);
    select.value = themes.includes(previous) ? previous : state.themeName;
  }
  document.querySelector(".theme-studio-in-settings")?.__bockisSetThemeList?.(themes);
}

const panelLayoutTemplates = {
  media: { media: [0, 0, .7, 1], desktop: [.7, 0, 1, .72], clock: [.7, .72, 1, 1] },
  standard: { desktop: [0, 0, .66, .72], clock: [.66, 0, 1, .2], drives: [.66, .2, 1, .72], filesearch: [0, .72, 1, 1] },
  diagnostics: { desktop: [0, 0, .36, .55], cpu: [0, .55, .18, 1], ram: [.18, .55, .36, 1], hwinfo: [.36, 0, 1, .63], toplist: [.36, .63, 1, 1] },
  terminal: { terminal: [0, 0, .64, .75], filesearch: [0, .75, .64, 1], desktop: [.64, 0, 1, .7], drives: [.64, .7, 1, 1] }
};

function panelLayoutTemplateTitle(id) {
  const title=window.edexPacks?.data.panels[id]?.label;
  if (title) return title;
  return window.edexI18n?.t?.(`actionPalette.template.${id}`) || {
    media: "Media Center", standard: "Standard", diagnostics: "Systemdiagnose", terminal: "Terminal & Dateien"
  }[id];
}

function templateWithDesktop(boxes) {
  if (!boxes || boxes.desktop || !state.primary || state.desktopEnabled === false) return boxes;
  const result = { desktop: [0, 0, .32, 1] };
  for (const [id, [x, y, right, bottom]] of Object.entries(boxes)) {
    result[id] = [.32 + .68 * x, y, .32 + .68 * right, bottom];
  }
  return result;
}

function templateHasPinnedPanels(layout) {
  return Object.entries(layout).some(([id, box]) => id !== "dock" && (box.locked || box.fixedDisplayId != null));
}

function buildPanelLayoutTemplate(id) {
  const definition = templateWithDesktop(panelLayoutTemplates[id]);
  if (!definition) return null;
  const entry = currentDisplayLayout();
  const zone = { ...centralZoneRect() };
  const grid = gridSize();
  const ws = workspaceRect();
  const height = dockEnabled() ? window.dockPanel.dockHeight(state) : 0;
  const top = height && window.dockPanel.dockPosition(state) === "top" ? height : 0;
  const bottom = Math.min(zone.y + zone.height, ws.height - (height - top));
  zone.y = Math.ceil(Math.max(zone.y, top) / grid) * grid;
  zone.height = Math.floor(bottom / grid) * grid - zone.y;
  zone.width = Math.floor(zone.width / grid) * grid;
  const align = (start, span, fraction) => Math.round((start + span * fraction) / grid) * grid;
  const boxes = {};
  for (const [panel, [left, top, right, bottom]] of Object.entries(definition)) {
    if (panel === "desktop" ? !state.primary || !entry.desktopEnabled : !panelEnabled(panel)) continue;
    const x = align(zone.x, zone.width, left);
    const y = align(zone.y, zone.height, top);
    const w = align(zone.x, zone.width, right) - x;
    const h = align(zone.y, zone.height, bottom) - y;
    if (w < 2 * grid || h < 2 * grid) return null;
    const box = { ...(panel === "desktop" ? entry.desktopStage : entry.layout[panel]), zone: "workspace" };
    delete box.previousEdgePosition;
    delete box.liveGridSide;
    applyBoxPx(box, x, y, w, h);
    boxes[panel] = box;
  }
  const { desktop, ...layout } = boxes;
  if (!Object.keys(layout).length) return null;
  return { ...entry, layout, ...(desktop ? { desktopStage: desktop } : {}) };
}

function panelTemplateCards() {
  return Object.entries(panelLayoutTemplates).map(([id, boxes]) => `<button type="button" data-panel-template="${id}" aria-pressed="false">
            <span class="settings-template-mini" aria-hidden="true">${Object.values(templateWithDesktop(boxes)).map(([x, y, right, bottom]) =>
              `<i style="left:${x * 100}%;top:${y * 100}%;width:${(right - x) * 100}%;height:${(bottom - y) * 100}%"></i>`).join("")}</span>
            <span>${escapeHtml(panelLayoutTemplateTitle(id))}</span></button>`).join("");
}

function openPanelLayoutTemplate(id) {
  openSettings("presets");
  document.getElementById("settingsEditor")?.closest(".settings-modal")?.__selectPanelLayoutTemplate?.(id);
}

function openSettings(focusPanel = "") {
  window.edexRendererPanels?.closeCardMenus?.();
  const existing = document.getElementById("settingsEditor");
  if (existing) {
    const dialog = existing.closest(".settings-modal");
    if (focusPanel) dialog?.__navigateSettings?.(focusPanel);
    return;
  }
  const modal = document.createElement("div");
  modal.className = "modal_popup info settings-modal settings-ux44 settings-clean48";
  modal.dataset.settingsMode = "standard";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-labelledby", "settings-dialog-title");
  const applySettingsModalDimensions = (settings) => {
    const viewportWidth = window.innerWidth || document.documentElement?.clientWidth || 1;
    const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 1;
    const maxWidth = Math.max(320, viewportWidth - 32);
    const maxHeight = Math.max(360, viewportHeight - 48);
    const width = Math.min(Math.max(760, Math.round(Number(settings.settingsModalWidth) || 1420)), Math.min(1600, maxWidth));
    const height = Math.min(Math.max(480, Math.round(Number(settings.settingsModalHeight) || 736)), maxHeight);
    if (!modal.style?.setProperty) return;
    modal.style.setProperty("width", `${width}px`, "important");
    modal.style.setProperty("height", `${height}px`, "important");
    modal.style.setProperty("max-width", `${width}px`, "important");
    modal.style.setProperty("max-height", `${height}px`, "important");
    modal.style.setProperty("left", `${Math.max(8, (viewportWidth - width) / 2)}px`, "important");
    modal.style.setProperty("top", `${Math.max(8, (viewportHeight - height) / 2)}px`, "important");
  };
  const enableSettingsDragging = () => {
    const handle = modal.querySelector(":scope > h1");
    if (!handle) return;
    handle.classList.add("settings-drag-handle");
    handle.title = "Zum Verschieben ziehen";
    handle.setAttribute("aria-label", "Einstellungen verschieben");
    let drag = null;
    const stopDragging = (event) => {
      if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
      handle.releasePointerCapture?.(drag.pointerId);
      drag = null;
      modal.classList.remove("settings-is-dragging");
    };
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      const rect = modal.getBoundingClientRect?.();
      if (!rect) return;
      const viewportWidth = window.innerWidth || document.documentElement?.clientWidth || 1;
      const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 1;
      modal.style.setProperty("left", `${rect.left}px`, "important");
      modal.style.setProperty("top", `${rect.top}px`, "important");
      modal.style.setProperty("transform", "none", "important");
      drag = {
        pointerId: event.pointerId,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        viewportWidth,
        viewportHeight
      };
      modal.classList.add("settings-is-dragging");
      handle.setPointerCapture?.(event.pointerId);
      event.preventDefault?.();
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
      const maxLeft = Math.max(8, drag.viewportWidth - drag.width - 8);
      const maxTop = Math.max(8, drag.viewportHeight - drag.height - 8);
      const left = Math.max(8, Math.min(maxLeft, event.clientX - drag.offsetX));
      const top = Math.max(8, Math.min(maxTop, event.clientY - drag.offsetY));
      modal.style.setProperty("left", `${left}px`, "important");
      modal.style.setProperty("top", `${top}px`, "important");
      modal.dispatchEvent(new CustomEvent("settings-modal-moved"));
    });
    handle.addEventListener("pointerup", stopDragging);
    handle.addEventListener("pointercancel", stopDragging);
  };
  const themeOpts = state.themes.map((t) =>
    `<option value="${escapeHtml(t)}" ${t === state.themeName ? "selected" : ""}>${escapeHtml((typeof window !== "undefined" && window.edexPacks?.label?.(t)) || t)}</option>`
  ).join("");
  const wallOpts = [...state.wallpapers].sort((a,b) => Number(!!b.image) - Number(!!a.image)).map((w) =>
    `<option value="${escapeHtml(w.id)}" ${w.pack ? 'data-pack="true"' : ""} ${w.id === (state.settings.wallpaper || "grid") ? "selected" : ""}>${escapeHtml(w.pack ? w.label : window.edexI18n?.t?.(`settings.design.wallpaper.${w.id}`) || window.edexI18n?.translateDynamic?.(w.label) || w.label)}</option>`
  ).join("");
  const presetOpts = (state.settings.presets || []).map((preset) =>
    `<option value="${escapeHtml(preset.name)}">${escapeHtml(preset.name)}</option>`
  ).join("");
  const dockLabelColor = String(state.settings?.dockLabelColor || "theme");
  const currentLocale = state.settings.locale || "de";
  const zhLanguageLabel = currentLocale === "zh-Hant"
    ? "繁體中文"
    : currentLocale === "en"
      ? "Traditional Chinese"
      : "Chinesisch (traditionell)";
  const layoutProfile = !state.settings.windowZoneEnabled && !state.settings.edgeZoneEnabled
    ? "full-grid"
    : state.settings.windowZoneEnabled && !state.settings.edgeZoneEnabled
      ? "protected"
      : state.settings.windowZoneEnabled && state.settings.edgeZoneEnabled
        ? "standard"
        : "full-grid";
  const layoutProfileLabel = {
    standard: window.edexI18n?.t?.("settings.layoutProfile.standard") || "Standard: Skalierzone und Randzone",
    protected: window.edexI18n?.t?.("settings.layoutProfile.protected") || "Windows-Fenster schützen",
    "full-grid": window.edexI18n?.t?.("settings.layoutProfile.fullGrid") || "Vollbild-Grid",
    custom: window.edexI18n?.t?.("settings.layoutProfile.custom") || "Benutzerdefiniert"
  }[layoutProfile];

  modal.innerHTML = `
    <h1 id="settings-dialog-title">Einstellungen · Monitor ${state.displayIndex + 1}${state.primary ? " (Hauptmonitor)" : ""}</h1>
    <h2>Sprache / 語言</h2>
    <table><tr><td>Sprache</td><td>UI-Sprache der Anwendung</td><td>
      <select id="set-locale">
        <option value="zh-Hant" ${currentLocale === "zh-Hant" ? "selected" : ""}>${zhLanguageLabel}</option>
        <option value="de" ${state.settings.locale === "de" ? "selected" : ""}>Deutsch</option>
        <option value="en" ${state.settings.locale === "en" ? "selected" : ""}>English</option>
      </select>
    </td></tr></table>
    <h2>Presets</h2>
    <div class="settings-footer preset-controls">
      <section class="settings-template-gallery">
        <h3 data-i18n="actionPalette.templates">Panel-Vorlagen</h3>
        <div class="settings-template-cards">
          ${panelTemplateCards()}
        </div>
        <button type="button" id="set-template-apply" disabled data-i18n="actionPalette.templateApply">Auf diesem Monitor übernehmen</button>
      </section>
      <select id="set-preset" ${presetOpts ? "" : "disabled"}>
        <option value="" data-i18n="settings.presets.select">Preset auswählen …</option>
        ${presetOpts}
      </select>
      <select id="set-startup-preset" ${presetOpts ? "" : "disabled"} data-i18n-title="settings.presets.startupHint" title="Optional: Original-Preset bei jedem Programmstart laden (Arbeitsänderungen werden ersetzt)">
        <option value="" data-i18n="settings.presets.last">Letzte Arbeitskonfiguration</option>
        ${((state.settings.presets || []).map((preset) =>
          `<option value="${escapeHtml(preset.name)}" ${state.settings.startupPresetMode === "preset" && preset.name === state.settings.startupPreset ? "selected" : ""}>Start: ${escapeHtml(preset.name)}</option>`
        )).join("")}
      </select>
      <button type="button" id="set-preset-save" data-i18n="settings.presets.create">Neues Preset speichern</button>
      <button type="button" id="set-preset-update" data-i18n="settings.presets.update" ${presetOpts ? "" : "disabled"}>Preset aktualisieren</button>
      <button type="button" id="set-preset-load" data-i18n="settings.presets.load" ${presetOpts ? "" : "disabled"}>Preset laden / zurücksetzen</button>
      <button type="button" id="set-preset-standard" data-i18n="settings.presets.standard">BOCKIS Standard laden (schreibgeschützt)</button>
      <button type="button" id="set-preset-delete" data-i18n="settings.presets.delete" ${presetOpts ? "" : "disabled"}>Preset löschen</button>
      <p class="settings-preset-note" data-i18n="settings.presets.help">Normales Speichern ändert nur die Arbeitskonfiguration. Ein Preset speichert den zuletzt gespeicherten Desktop-Zustand. Zum Zurücksetzen das Original-Preset erneut laden.</p>
    </div>
    <h2>畫面與外觀（解析度與網格全顯示器同步）</h2>
    <table id="settingsEditor">
      <tr><th>項目</th><th>說明</th><th>值</th></tr>
      <tr>
        <td>本顯示器</td>
        <td>實體解析度（非系統 2K 縮放）</td>
        <td>顯示器 ${state.displayIndex + 1} · ${pageSize().width}×${pageSize().height}</td>
      </tr>
      <tr>
        <td>顯示器數量</td>
        <td>各自獨立視窗，非鏡像</td>
        <td>${state.displays.length || 1} 台</td>
      </tr>
      <tr class="settings-compact-pair">
        <td>Settings-Fenster</td>
        <td>Breite und Höhe des Einstellungsfensters in Pixeln</td>
        <td><div class="settings-compact-fields">
          <label>Breite <input id="set-settings-width" type="number" min="760" max="1600" step="10" value="${Math.round(Number(state.settings.settingsModalWidth) || 1420)}"></label>
          <label>Höhe <input id="set-settings-height" type="number" min="480" max="900" step="10" value="${Math.round(Number(state.settings.settingsModalHeight) || 736)}"></label>
        </div></td>
      </tr>
      <tr class="settings-compact-pair">
        <td data-i18n="settings.panelMenuSize">Panel-Menü</td>
        <td data-i18n="settings.panelMenuSizeHelp">Breite und Höhe des Panel-Menüs in Pixeln</td>
        <td><div class="settings-compact-fields">
          <label><span data-i18n="settings.panelMenuWidth">Breite</span> <input id="set-panel-menu-width" type="number" min="240" max="640" step="10" value="${Math.round(Number(state.settings.panelMenuWidth) || 360)}"></label>
          <label><span data-i18n="settings.panelMenuHeight">Höhe</span> <input id="set-panel-menu-height" type="number" min="240" max="900" step="10" value="${Math.round(Number(state.settings.panelMenuHeight) || 520)}"></label>
        </div></td>
      </tr>
      <tr class="settings-compact-pair">
        <td data-i18n="settings.live.centralTitle">Zentrale Vorschau</td>
        <td data-i18n="settings.live.centralSize">Maximale Breite und Höhe der Live-Ansicht in Pixeln (abhängig vom verfügbaren Platz)</td>
        <td><div class="settings-compact-fields">
          <label>Breite <input id="set-preview-width" type="number" min="360" max="900" step="10" value="${Math.round(Number(state.settings.previewModalWidth) || 520)}"></label>
          <label>Höhe <input id="set-preview-height" type="number" min="360" max="1000" step="10" value="${Math.round(Number(state.settings.previewModalHeight) || 720)}"></label>
        </div></td>
      </tr>
      <tr>
        <td>主題</td>
        <td>原版介面主題</td>
        <td><select id="set-theme">${themeOpts}</select></td>
      </tr>
      <tr>
        <td data-i18n="settings.startup.version">Version & Updates</td>
        <td>Installierte Version und Prüfung auf neue GitHub-Releases</td>
        <td><span id="set-app-version">${escapeHtml(state.appVersion || "unbekannt")}</span> <button type="button" id="set-check-updates">Jetzt prüfen</button> <button type="button" id="set-install-update" data-i18n="update.install" ${state.updateResult?.installable ? "" : "hidden"}>Jetzt installieren</button> <a id="set-download-exe" class="settings-release-download" href="https://github.com/ReXx09/Bockis-eDEX_Desktop_UI/releases/latest" data-i18n="update.downloadExe">EXE herunterladen</a> <span id="set-update-status" class="settings-inline-status" aria-live="polite">${escapeHtml(state.updateResult ? updateResultText(state.updateResult) : "")}</span></td>
      </tr>
      <tr id="set-windows-sync-row">
        <td>Windows-Synchronisierung</td>
        <td>Einzelne Windows-Anpassungen im Theme Studio aktivieren, testen und wiederherstellen</td>
        <td><button type="button" id="set-windows-sync-open" data-i18n="settings.live.centralWindowsManager">Windows Style öffnen</button></td>
      </tr>
      <tr>
        <td>Theme-Hintergrund beibehalten</td>
        <td>Theme-Wallpaper auch ohne aktive Desktop-UI-Oberfläche als Windows-Desktop verwenden</td>
        <td><input id="set-keep-theme-wallpaper" type="checkbox" ${state.settings.keepThemeWallpaper === true ? "checked" : ""}></td>
      </tr>
      <tr>
        <td>Rainmeter-HUD</td>
        <td>Optionales Rainmeter-Overlay mit Uhr, CPU und RAM im aktiven Theme verwenden</td>
        <td><input id="set-rainmeter" type="checkbox" ${state.settings.rainmeterEnabled === true ? "checked" : ""}> <span id="rainmeter-status" class="settings-inline-status">Status wird geprüft …</span></td>
      </tr>
      <tr>
        <td>Mit Windows starten</td>
        <td>Desktop UI automatisch bei der Windows-Anmeldung öffnen</td>
        <td><input id="set-start-with-windows" type="checkbox" ${state.settings.startWithWindows === true ? "checked" : ""}></td>
      </tr>
      <tr>
        <td>壁紙</td>
        <td>所有顯示器共用背景</td>
        <td><select id="set-wall">${wallOpts}</select></td>
      </tr>
      <tr>
        <td data-i18n="settings.design.sceneMotion">Szenen animieren</td>
        <td data-i18n="settings.design.sceneMotionHelp">Lichteffekte für Glutspur, Nebelstadt und Lichtportal auf allen Monitoren. Windows verwendet das Standbild.</td>
        <td><input id="set-wallpaper-motion" type="checkbox" ${state.settings.wallpaperMotion !== false ? "checked" : ""}></td>
      </tr>
      <tr>
        <td data-i18n="packs.icons">Icon-Pakete</td>
        <td data-i18n="packs.iconHelp">Theme-Symbole auf Systemdesktop und im Dateibrowser.</td>
        <td><select id="set-pack-icons">
          <option value="standard">Standard</option><option value="cyan">Cyan</option>
          <option value="mono">Mono</option><option value="contrast" data-i18n="packs.contrast">Kontrast</option>
        </select><div class="pack-icon-strip"></div></td>
      </tr>
      <tr>
        <td>Windows-Hintergrundbild</td>
        <td>Eigenes Bild als Windows-Desktop verwenden; leer lassen zum Wiederherstellen des vorherigen Hintergrunds</td>
        <td>
          <input id="set-windows-wallpaper" type="text" readonly value="${escapeHtml(state.settings.windowsWallpaper || "")}" title="${escapeHtml(state.settings.windowsWallpaper || "")}">
          <button type="button" id="set-pick-windows-wallpaper">Bild auswählen</button>
          <button type="button" id="set-clear-windows-wallpaper">Entfernen</button>
        </td>
      </tr>
      <tr>
        <td>圖示顯示</td>
        <td>桌面容器內圖示排列</td>
        <td>
          <select id="set-icon-view">
            <option value="grid" ${state.iconView === "grid" ? "selected" : ""}>圖示網格</option>
            <option value="list" ${state.iconView === "list" ? "selected" : ""}>圖示列表</option>
          </select>
        </td>
      </tr>
      <tr>
        <td>自動吸附</td>
        <td>容器拖曳時自動對齊（含螢幕邊緣）</td>
        <td><input id="set-snap" type="checkbox" ${state.settings.snapWidgets !== false ? "checked" : ""}></td>
      </tr>
      <tr>
        <td data-i18n="settings.dockEnabledLabel">Dock aktivieren</td>
        <td data-i18n="settings.dockEnabledScope">Dock am oberen oder unteren Bildschirmrand dieses Monitors.</td>
        <td><input id="set-dock" type="checkbox" ${dockEnabled() ? "checked" : ""}></td>
      </tr>
      <tr>
        <td data-i18n="settings.dockPosition">Dock-Position</td>
        <td data-i18n="settings.dockPositionHelp">Bildschirmrand dieses Monitors.</td>
        <td><select id="set-dock-position" ${!dockEnabled() ? "disabled" : ""}>
          <option value="top" data-i18n="settings.dockTop" ${state.displayDockSettings?.position === "top" ? "selected" : ""}>Oben</option>
          <option value="bottom" data-i18n="settings.dockBottom" ${state.displayDockSettings?.position !== "top" ? "selected" : ""}>Unten</option>
        </select></td>
      </tr>
      <tr>
        <td>Windows-Taskbar-Integration</td>
        <td>Laufende Windows-Fenster im eDEX-Task-Dock anzeigen und aktivieren/minimieren</td>
        <td><input id="set-taskbar-integration" type="checkbox" ${state.settings.taskbarIntegrationEnabled === true ? "checked" : ""}></td>
      </tr>
      <tr>
        <td>Dock 外框</td>
        <td>圓角 / 梯形 / 直角；邊框帶電路發光點</td>
        <td>
          <select id="set-dock-frame" ${!dockEnabled() ? "disabled" : ""}>
            <option value="rounded" ${(state.displayDockSettings?.frameStyle || state.settings?.dockFrameStyle || "rounded") === "rounded" ? "selected" : ""}>圓角</option>
            <option value="trapezoid" ${(state.displayDockSettings?.frameStyle || state.settings?.dockFrameStyle) === "trapezoid" ? "selected" : ""}>梯形</option>
            <option value="rect" ${(state.displayDockSettings?.frameStyle || state.settings?.dockFrameStyle) === "rect" ? "selected" : ""}>直角</option>
          </select>
        </td>
      </tr>
      <tr>
        <td>Dock-Beschriftungsfarbe</td>
        <td>Beschriftungen werden automatisch an die Theme-Farbe angepasst oder verwenden eine eigene Farbe</td>
        <td>
          <select id="set-dock-label-color-mode" ${!dockEnabled() ? "disabled" : ""}>
            <option value="theme" ${dockLabelColor === "theme" ? "selected" : ""}>Automatisch (Theme)</option>
            <option value="custom" ${dockLabelColor !== "theme" ? "selected" : ""}>Benutzerdefiniert</option>
          </select>
          <input id="set-dock-label-color" type="color" value="${escapeHtml(dockLabelColor === "theme" ? "#00eaff" : dockLabelColor)}" ${!dockEnabled() || dockLabelColor === "theme" ? "disabled" : ""} title="Dock-Beschriftungsfarbe">
        </td>
      </tr>
      <tr>
        <td data-i18n="settings.layoutProfile">Layout-Modus</td>
        <td data-i18n="settings.layoutProfileHelp">Wählt eine verständliche Grundkonfiguration für Grid, Windows-Fenster und Randbereiche.</td>
        <td>
          <select id="set-layout-profile">
            <option value="standard" data-i18n="settings.layoutProfile.standard" ${layoutProfile === "standard" ? "selected" : ""}>Standard: Skalierzone und Randzone</option>
            <option value="protected" data-i18n="settings.layoutProfile.protected" ${layoutProfile === "protected" ? "selected" : ""}>Windows-Fenster schützen</option>
            <option value="full-grid" data-i18n="settings.layoutProfile.fullGrid" ${layoutProfile === "full-grid" ? "selected" : ""}>Vollbild-Grid</option>
            <option value="custom" data-i18n="settings.layoutProfile.custom" ${layoutProfile === "custom" ? "selected" : ""}>Benutzerdefiniert</option>
          </select>
          <small class="settings-control-help" data-i18n="settings.monitorScopeHint">Nur dieser Monitor, sofern nicht alle ausgewählt sind.</small>
          <label><span data-i18n="settings.monitorSelect">Monitor auswählen</span> <select id="set-monitor-target">${(state.displays || []).map(d=>`<option value="${escapeHtml(String(d.id))}" ${Number(d.id)===Number(state.displayId)?"selected":""}>${escapeHtml(d.label || String(d.id))}</option>`).join("")}</select></label>
          <button type="button" id="set-monitor-open" data-i18n="settings.monitorOpen">Monitor-Einstellungen öffnen</button>
          <small id="set-layout-profile-status" class="settings-control-help">${escapeHtml(layoutProfileLabel)}</small>
          <label><input id="set-layout-all-displays" type="checkbox"> <span data-i18n="settings.layoutAllDisplays">Layout auf alle verbundenen Monitore anwenden</span></label>
        </td>
      </tr>
      <tr>
        <td data-i18n="settings.windowZone">Windows-Skalierzone</td>
        <td data-i18n="settings.windowZoneHelp">Geschützter Bereich für eingebettete Windows-Fenster und skalierbare Programme. Deaktivieren, wenn das Grid den kompletten Monitor nutzen soll.</td>
        <td><label><input id="set-window-zone-enabled" type="checkbox" ${state.settings.windowZoneEnabled !== false ? "checked" : ""}> <span data-i18n="settings.windowZoneActive">Skalierzone aktiv</span></label></td>
      </tr>
      <tr>
        <td data-i18n="settings.edgeZone">Randzone</td>
        <td data-i18n="settings.edgeZoneHelp">Reservierte Bildschirmränder für Panels mit Randzonen-Layout. Deaktivieren, um Rand- und Arbeitsbereich zusammenzuführen.</td>
        <td><label><input id="set-edge-zone-enabled" type="checkbox" ${state.settings.edgeZoneEnabled !== false ? "checked" : ""}> <span data-i18n="settings.edgeZoneActive">Randzone aktiv</span></label><small class="settings-control-help" data-i18n="settings.fullGridHint">Für eine vollständige Win11-ähnliche Grid-Ansicht beide Zonen deaktivieren.</small></td>
      </tr>
      <tr>
        <td>Skalierzone-Ränder</td>
        <td>Abstand der Zone vom linken, oberen, rechten und unteren Bildschirmrand in Rasterzellen</td>
        <td>
          <div class="zone-margin-fields" aria-label="Skalierzone-Ränder in Rasterzellen">
            <label>L <input id="set-zone-left" type="number" min="0" max="45" step="1" value="${Number(state.settings.windowZoneMargins?.left ?? 18)}"> Raster</label>
            <label>O <input id="set-zone-top" type="number" min="0" max="45" step="1" value="${Number(state.settings.windowZoneMargins?.top ?? 8)}"> Raster</label>
            <label>R <input id="set-zone-right" type="number" min="0" max="45" step="1" value="${Number(state.settings.windowZoneMargins?.right ?? 18)}"> Raster</label>
            <label>U <input id="set-zone-bottom" type="number" min="0" max="45" step="1" value="${Number(state.settings.windowZoneMargins?.bottom ?? 8)}"> Raster</label>
          </div>
        </td>
      </tr>
      <tr>
        <td>Rastergröße</td>
        <td data-i18n="settings.gridScope">Basis-Rastergröße dieses Monitors; effektive Größe siehe Live-Ansicht.</td>
        <td><input id="set-grid" type="number" min="12" max="96" step="1" value="${settingsGridSize()}"></td>
      </tr>
      <tr>
        <td>Live Grid</td>
        <td data-i18n="liveGrid.normalDragHint">Ziehen: Live Grid · Alt + Ziehen: Monitortransfer</td>
        <td><label><input id="set-live-grid-drag" type="checkbox" ${state.settings.liveGridOnDrag===true?"checked":""}> <span data-i18n="liveGrid.normalDrag">Live Grid beim normalen Ziehen</span></label></td>
      </tr>
      <tr>
        <td data-i18n="liveGrid.opacity">Deckkraft</td>
        <td>Live Grid</td>
        <td><input id="set-live-grid-opacity" type="number" min="15" max="80" value="${Math.max(15,Math.min(80,Number(state.settings.liveGridOpacity)||35))}"> %</td>
      </tr>
      <tr>
        <td data-i18n="liveGrid.compact">Kleinere Freiflächen nutzen</td>
        <td>Live Grid · <span data-i18n="liveGrid.fit">Automatisch einpassen</span></td>
        <td><input id="set-live-grid-compact" type="checkbox" ${state.settings.liveGridCompact===true?"checked":""}></td>
      </tr>
      <tr>
        <td>Uhr als Panel</td>
        <td>Uhr und Datum mit sichtbarem Rahmen als normales verschiebbares Panel anzeigen</td>
        <td><input id="set-clock-panel" type="checkbox" ${state.settings.clockPanelFrame === true ? "checked" : ""}></td>
      </tr>
      <tr>
        <td>Suchschriftgröße</td>
        <td>Einheitliche Schriftgröße für Dateisuche, Pfade und Eingabefelder (px, Standard 12)</td>
        <td><input id="set-search-font" type="text" inputmode="numeric" spellcheck="false" value="${searchFontSize()}"></td>
      </tr>
      <tr>
        <td>Code-Regen-Schriftgröße</td>
        <td>Schriftgröße des Code-Hintergrunds (px, 8–72)</td>
        <td><input id="set-rain-font" type="text" inputmode="numeric" spellcheck="false" value="${rainFontSize()}"></td>
      </tr>
      <tr>
        <td>Code-Regen-Geschwindigkeit</td>
        <td>Fallgeschwindigkeit (0,1–8,0)</td>
        <td><input id="set-rain-speed" type="text" inputmode="decimal" spellcheck="false" value="${rainSpeed()}"></td>
      </tr>
      <tr>
        <td data-i18n="settings.desktopMouseMode">Desktop-Mausmodus</td>
        <td data-i18n="settings.desktopMouseModeHelp">Standard: vollständige BOCKIS-Oberfläche. Overlay: freie Bereiche an Windows durchreichen.</td>
        <td><select id="set-desktop-mouse-mode">
          <option value="desktop" data-i18n="settings.desktopMouseNative" ${state.settings.desktopMouseMode !== "overlay" ? "selected" : ""}>Eigenständiger Desktop (Standard)</option>
          <option value="overlay" data-i18n="settings.desktopMouseOverlay" ${state.settings.desktopMouseMode === "overlay" ? "selected" : ""}>Windows-Overlay (Click-through)</option>
        </select></td>
      </tr>
      <tr>
        <td data-i18n="settings.layoutReference">Layout-Referenzauflösung</td>
        <td data-i18n="settings.layoutResolutionScope">Referenzauflösung für dieses Monitorprofil (keine Änderung der Windows-Auflösung).</td>
        <td>
          <select id="set-layout-mode">
            <option value="2k" ${layoutMode() === "2k" ? "selected" : ""}>2K（2560×1440）</option>
            <option value="4k" ${layoutMode() === "4k" ? "selected" : ""}>4K（3840×2160）</option>
          </select>
        </td>
      </tr>
      <tr>
        <td>UI-Skalierung</td>
        <td>Individuelle Skalierung für diesen Monitor, zusätzlich zur Layout-Auflösung</td>
        <td><input id="set-ui-scale" type="number" min="0.4" max="1.5" step="0.05" value="${displayUiScale()}"></td>
      </tr>
    </table>

    <div class="settings-footer">
      <span id="settings-save-status" class="settings-save-status" aria-live="polite">Keine ungespeicherten Änderungen</span>
      <button type="button" id="set-quit">Programm beenden</button>
      <button type="button" id="set-cancel">Schließen</button>
      <button type="button" id="set-save" data-i18n-title="settings.ux.saveAllHint" title="Speichert Einstellungen und Leistungsprofil. Offene Theme-Änderungen werden zuerst zur bewussten Speicherung geöffnet.">Einstellungen speichern</button>
    </div>
  `;
  const settingsTable = modal.querySelector("#settingsEditor");
  const menuEntries = new Map();
  let activateSettingsSubmenu = null;
  let smartStatus = () => {};
  let activeSettingsPage = "overview";
  if (settingsTable) {
    const headings = [...modal.querySelectorAll(":scope > h2")];
    const [languageHeading, presetsHeading, displayHeading] = headings;
    const languageTable = languageHeading?.nextElementSibling;
    const presetControls = presetsHeading?.nextElementSibling;
    const settingsFooter = modal.querySelector("#set-save")?.parentElement;
    const rows = [...settingsTable.querySelectorAll("tr")];
    const header = rows.shift();
    const panels = new Map();
    const rowTables = new Map();
    const rowBodies = new Map();

    const addPanel = (id, title, description = "") => {
      const panel = document.createElement("section");
      panel.className = "settings-section settings-view-panel";
      panel.id = `settings-page-${id}`;
      panel.dataset.settingsPanel = id;
      panel.hidden = true;
      const heading = document.createElement("h3");
      heading.textContent = title;
      panel.append(heading);
      if (description) {
        const help = document.createElement("p");
        help.className = "settings-view-help";
        help.textContent = description;
        panel.append(help);
      }
      const body = document.createElement("div");
      body.className = "settings-view-panel-body";
      panel.append(body);
      panels.set(id, panel);
      return body;
    };

    const rowContains = (row, id) => Boolean(row.querySelector(`#${id}`));
    const sectionForRow = (row, index) => {
      if (index < 2) return "display-info";
      const groups = {
        "interface": ["set-settings-width", "set-preview-width"],
        "display-info": ["set-layout-mode", "set-ui-scale", "set-desktop-mouse-mode"],
        "layout": ["set-layout-profile"],
        "scale-zone": ["set-window-zone-enabled"],
        "edge-zone": ["set-edge-zone-enabled", "set-zone-left"],
        "grid": ["set-grid"],
        "live-grid": ["set-live-grid-drag", "set-live-grid-opacity", "set-live-grid-compact", "set-snap"],
        "background": ["set-theme", "set-keep-theme-wallpaper", "set-wall", "set-wallpaper-motion", "set-pack-icons", "set-windows-wallpaper", "set-rain-font", "set-rain-speed"],
        "dock": ["set-dock", "set-dock-position", "set-dock-frame", "set-dock-label-color-mode"],
        "panels": ["set-icon-view", "set-clock-panel", "set-search-font", "set-taskbar-integration"],
        "extensions": ["set-rainmeter"],
        "startup": ["set-start-with-windows", "set-check-updates"]
      };
      if (row.id === "set-windows-sync-row") return "windows-sync";
      return Object.keys(groups).find(key => groups[key].some(id => rowContains(row, id))) || "other";
    };
    const translated = (key, fallback) => {
      const value = window.edexI18n?.t?.(key);
      return value && value !== key ? value : fallback;
    };
    const overviewBody = addPanel("overview", translated("settings.nav.overview", "Übersicht"));
    addPanel("language", "Sprache", "Sprache der eDEX-Oberfläche festlegen.");
    addPanel("presets", "Presets", "Gespeicherte Layouts auswählen, laden und verwalten.");
    addPanel("startup", "Start & Updates", "Startverhalten und Versionsprüfung verwalten.");
    addPanel("interface", translated("settings.nav.interface", "Bedienoberfläche"));
    addPanel("display-info", translated("settings.nav.displayInfo", "Auflösung & Skalierung"));
    addPanel("layout", translated("settings.nav.layoutMode", "Layout-Modus"));
    addPanel("scale-zone", translated("settings.nav.scaleZone", "Skalierzone"), translated("settings.live.scaleHelp", "Die Skalierzone ist die zentrale Arbeitsfläche. Ihre Grenzen werden gemeinsam mit der Randzone eingestellt."));
    const scaleHelp = panels.get("scale-zone").querySelector(".settings-view-panel-body");
    const zoneLink = document.createElement("button");
    zoneLink.type = "button"; zoneLink.textContent = translated("settings.live.editMargins", "Zonengrenzen bearbeiten");
    zoneLink.addEventListener("click", () => activateSettingsSubmenu?.("edge-zone"));
    scaleHelp?.append(zoneLink);
    const edgeBody=addPanel("edge-zone", translated("settings.nav.edgeZone", "Randzone"));
    const scaleLink=document.createElement("button"); scaleLink.type="button";
    scaleLink.className="settings-zone-link"; scaleLink.textContent=translated("settings.clean.scaleLink","Skalierzone einstellen");
    scaleLink.addEventListener("click",()=>activateSettingsSubmenu?.("scale-zone")); edgeBody.append(scaleLink);
    addPanel("grid", translated("settings.nav.grid", "Raster & Hintergrundraster"));
    addPanel("live-grid", translated("settings.nav.liveGrid", "Live Grid & Positionierung"));
    addPanel("background", "Theme & Hintergrund");
    const panelSettingsBody = addPanel("panels", translated("settings.nav.panels", "Panel-Einstellungen"));
    panelSettingsBody.append(createPanelTypeSettings());
    addPanel("dock", translated("settings.nav.dock", "Dock"));
    addPanel("extensions", "Rainmeter");
    const packBody = addPanel("packs", translated("settings.nav.packs","Pakete"));
    const shortcutBody = addPanel("shortcuts", translated("settings.nav.shortcuts", "Tastenkürzel"));
    const connectBody = addPanel("connect", translated("settings.nav.connect", "Touch Portal Connect"));
    addPanel("windows-sync", "Windows-Synchronisierung");
    const performanceBody = addPanel("performance", translated("settings.nav.performance", "Performance Manager"));
    addPanel("other", translated("settings.nav.other", "Weitere Einstellungen"));
    const tourManagerBody = addPanel("tours", "Touren & Hilfe", "Einführungen starten, ihren Status prüfen oder die Tour-Fortschritte zurücksetzen.");
    const tourManager = document.createElement("div");
    tourManager.className = "settings-tour-manager";
    tourManagerBody.append(tourManager);
    const studioBody = addPanel("studio", "Theme Studio", "Themes, Windows-Styling und Wiederherstellung.");
    const studioHost = document.createElement("div");
    studioHost.className = "theme-studio-in-settings";
    studioBody.append(studioHost);

    if (languageHeading && languageTable) {
      languageHeading.remove();
      languageHeading.textContent = "Sprache";
      languageTable.classList.add("settings-section-table");
      panels.get("language").querySelector(".settings-view-panel-body").append(languageTable);
    }
    if (presetsHeading && presetControls) {
      presetsHeading.remove();
      presetsHeading.textContent = "Presets";
      presetControls.classList.remove("settings-footer");
      presetControls.classList.add("settings-preset-controls");
      panels.get("presets").querySelector(".settings-view-panel-body").append(presetControls);
    }

    rows.forEach((row, index) => {
      const destination = sectionForRow(row, index);
      if (!rowTables.has(destination)) {
        const table = settingsTable.cloneNode(false);
        table.removeAttribute("id");
        table.classList.add("settings-section-table");
        const body = document.createElement("tbody");
        if (header) body.append(header.cloneNode(true));
        table.append(body);
        rowTables.set(destination, table);
        rowBodies.set(destination, body);
        panels.get(destination).querySelector(".settings-view-panel-body").append(table);
      }
      rowBodies.get(destination).append(row);
    });
    const primaryTable = rowTables.get("layout") || rowTables.get("display-info");
    if (primaryTable) primaryTable.id = "settingsEditor";
    displayHeading?.remove();
    settingsTable.remove();

    const navigationTree = settingsNavigationTree(rowTables.has("other"));
    const modeLabel = document.createElement("label"); modeLabel.className="settings-clean-mode";
    const modeInput = document.createElement("input"); modeInput.type="checkbox"; modeInput.checked=false;
    const modeText = document.createElement("span"); modeText.textContent=translated("settings.clean.expert", "Expertenmodus");
    modeInput.setAttribute("aria-label",modeText.textContent);
    modeLabel.append(modeInput,modeText);
    modeInput.addEventListener("change",()=>{
      modal.dataset.settingsMode=modeInput.checked?"expert":"standard";
      syncZoneMode();
      if(!modeInput.checked) {
        const direct=modal.querySelector(".settings-zone-direct"); if(direct)direct.open=true;
        modal.__layoutPreview?.resetView?.();
      }
      filterSettingsNavigation();
      activateSettingsSubmenu?.(activeSettingsPage);
    });
    const syncZoneMode=()=>{
      const standard=modal.dataset.settingsMode!=="expert";
      const table=rowTables.get("edge-zone");
      if(table)panels.get(standard?"scale-zone":"edge-zone").querySelector(".settings-view-panel-body").append(table);
      const scale=menuEntries.get("scale-zone")?.button;
      if(scale){scale.dataset.i18n=standard?"settings.clean.zones":"settings.nav.scaleZone";scale.textContent=translated(scale.dataset.i18n,standard?"Skalierzone & Randzone":"Skalierzone");}
      zoneLink.hidden=standard;
    };
    const workspace = document.createElement("div");
    workspace.className = "settings-workspace";
    const sidebar = document.createElement("aside");
    sidebar.className = "settings-sidebar";
    const searchLabel = document.createElement("label");
    searchLabel.className = "settings-search";
    searchLabel.innerHTML = '<span class="sr-only">Einstellungen suchen</span>';
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = window.edexI18n?.t?.("settings.search") || "Search settings…";
    search.dataset.i18nPlaceholder = "settings.search";
    search.dataset.i18nAriaLabel = "settings.search";
    search.setAttribute("aria-label", "Einstellungen suchen");
    searchLabel.append(search);
    const searchFeedback = document.createElement("p");
    searchFeedback.className = "settings-search-feedback";
    searchFeedback.setAttribute("role", "status"); searchFeedback.hidden = true;
    const navigation = document.createElement("nav");
    navigation.className = "settings-navigation";
    navigation.setAttribute("aria-label", "Einstellungskategorien");
    const accordion = createNavigationAccordion(navigation);
    navigationTree.forEach((category) => {
      const group = document.createElement("section");
      group.className = "settings-navigation-group";
      group.dataset.category = category.id;
      const categoryButton = document.createElement("button");
      categoryButton.type = "button";
      categoryButton.className = "settings-category";
      categoryButton.setAttribute("aria-expanded", "false");
      categoryButton.setAttribute("aria-controls", `settings-navigation-${category.id}`);
      const icon = document.createElement("span");
      icon.className = "settings-category-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = category.icon;
      const label = document.createElement("span");
      label.dataset.i18n = `settings.category.${category.id}`;
      label.textContent = translated(label.dataset.i18n, category.label);
      const caret = document.createElement("span");
      caret.className = "settings-category-caret";
      caret.setAttribute("aria-hidden", "true");
      caret.textContent = "›";
      categoryButton.append(icon, label, caret);
      const children = document.createElement("div");
      children.className = "settings-navigation-children";
      children.id = `settings-navigation-${category.id}`;
      children.hidden = true;
      category.children.forEach((child) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "settings-submenu";
        button.dataset.submenu = child.id;
        button.dataset.i18n = settingsNavigationKey(child);
        button.textContent = translated(button.dataset.i18n, child.label);
        button.setAttribute("aria-current", "false");
        button.setAttribute("aria-controls", `settings-page-${child.panel}`);
        children.append(button);
        menuEntries.set(child.id, { ...child, category, group, button });
      });
      group.append(categoryButton, children);
      navigation.append(group);
      categoryButton.addEventListener("click", () => {
        accordion.toggleGroup(group);
        // Opening a group only changes navigation visibility; it must not silently
        // switch the selected settings page or alter a user's pending edits.
      });
    });

    const main = document.createElement("main");
    main.className = "settings-main";
    const viewHeader = document.createElement("header");
    viewHeader.className = "settings-view-header";
    const breadcrumb = document.createElement("div");
    breadcrumb.className = "settings-breadcrumb";
    const viewScope = document.createElement("p");
    viewScope.className = "settings-view-scope";
    const viewTitle = document.createElement("h2");
    viewTitle.className = "settings-view-title";
    viewTitle.setAttribute("tabindex", "-1");
    const smartActions = document.createElement("div"); smartActions.className = "settings-smart-actions";
    const home = document.createElement("button"); home.type="button"; home.textContent=translated("settings.smart.home", "Control Center"); home.dataset.smartHome="";
    home.addEventListener("click",()=>activateSettingsSubmenu?.("overview"));
    const reset = document.createElement("button"); reset.type="button"; reset.textContent=translated("settings.smart.reset", "Bereich zurücksetzen"); reset.dataset.smartReset=""; reset.hidden=true;
    reset.addEventListener("click",()=>modal.__resetSettingsPage?.(activeSettingsPage));
    const dirtyLabel=document.createElement("span"); dirtyLabel.className="settings-smart-page-state";
    smartActions.append(home, reset, dirtyLabel);
    viewHeader.append(breadcrumb, viewTitle, viewScope, smartActions);
    const viewBody = document.createElement("div");
    viewBody.className = "settings-view-body";
    panels.forEach((panel) => viewBody.append(panel));
    main.append(viewHeader, viewBody);
    // Reuse the actual monitor selector and existing IPC; no duplicate inputs.
    const monitorSelect = modal.querySelector("#set-monitor-target");
    const monitorOpen = modal.querySelector("#set-monitor-open");
    if (monitorSelect?.parentElement && monitorOpen?.parentElement) {
      const monitorBar = document.createElement("div");
      monitorBar.className = "settings-monitor-bar";
      monitorBar.append(monitorSelect.parentElement, monitorOpen);
      viewHeader.append(monitorBar);
    }
    const livePreview = window.edexSettingsPreview?.attach?.({ modal, main, state,
      gridSize, layoutFitScale, workspaceRect, pxFromBox, panelDisplayTitle,
      isPanelVisible: id => Boolean(PANEL_META[id] && id !== "status" && document.getElementById(`card_${id}`)),
      centralZoneRect: window.edexDesktopLayout.centralZoneRect, translate: translated, onPanelResize: renderClock,
      onEdit: () => { viewTitle.focus?.({preventScroll:true}); viewBody.scrollTop=0; },
      navigate: id => activateSettingsSubmenu?.(id),
      zonePadHosts: Object.fromEntries(["scale-zone", "edge-zone"].map(id => [id, panels.get(id)?.querySelector(".settings-view-panel-body")])) });
    modal.__layoutPreview = livePreview;
    modal.__packManager = window.edexPackManager?.attach?.({host:packBody,previewHost:livePreview?.slots?.packs,
      modal,translate:translated,navigate:id=>activateSettingsSubmenu?.(id)});
    attachSettingsWheelScroll(main);
    const performanceManager = window.edexPerformanceManager?.attach?.({ host: performanceBody, previewHost: livePreview?.slots?.performance, state, translate: translated,
      onDirty: dirty => {
        const footer = modal.querySelector("#settings-save-status");
        if (footer) footer.dataset.performanceDirty = String(dirty);
        modal.__refreshGeneralDraftStatus?.();
      },
      read: () => window.edex.getResourceStatus(),
      runtime: () => window.edexEffects?.performanceStatus?.(),
      save: async (draft, expected) => {
        const result = await window.edex.savePerformanceProfile(draft, expected);
        state.settings = { ...state.settings, displayPerformanceProfiles: result.displayPerformanceProfiles };
        try { window.edexEffects?.setPerformanceProfile?.(result.profile); }
        catch (error) { console.error("[Settings] Leistungsprofil gespeichert, Anwendung fehlgeschlagen:", error); toast(`Leistungsprofil gespeichert, Anwendung fehlgeschlagen: ${error.message || error}`); }
        return result.profile;
      }
    });
    modal.__performanceManager = performanceManager;
    modal.__shortcutSettings = window.edexShortcutSettings?.attach({
      host: shortcutBody, state, actions: shortcutActions,
      confirmDialog: showThemedConfirmDialog
    });
    const connectManager = window.edexConnectManager?.attach?.({ host: connectBody, previewHost: livePreview?.slots?.connect, translate: translated,
      read: () => window.edex.getConnectManagerStatus(), enable: value => window.edex.setConnectManagerEnabled(value),
      copy: () => window.edex.copyConnectManagerToken(), test: () => window.edex.testConnectManager(), preview: () => window.edex.getConnectPreview() });
    modal.__connectManager = connectManager;
    const overview = window.edexSettingsPreview?.attachOverview?.({host:overviewBody,state,workspaceRect,gridSize,
      isPanelVisible: id => Boolean(PANEL_META[id] && id !== "status" && document.getElementById(`card_${id}`)),
      translate:translated,navigate:id=>activateSettingsSubmenu?.(id)});
    smartStatus = () => {
      const draft=modal.__smartDraft?.(); if(!draft)return;
      const counts=draft.counts;
      const entries=[];
      menuEntries.forEach(({button,id,group,label})=>{
        const combined=modal.dataset.settingsMode!=="expert";
        const count=(counts.get(id)||0)+(combined&&id==="scale-zone"?(counts.get("edge-zone")||0):0);
        const pending=!(combined&&id==="edge-zone")&&(count>0||(id==='theme-library'&&draft.theme)||(id==='performance'&&draft.performance));
        button.classList.toggle('has-settings-draft',pending);
        const name=translated(button.dataset.i18n,label);
        button.dataset.pending=String(pending);
        button.setAttribute('aria-label',pending?`${name} · ${translated('settings.smart.managerPending','Entwurf offen')}`:name);
        if(pending)entries.push({page:id,label:name,count});
      });
      for(const category of navigationTree){const group=navigation.querySelector(`[data-category="${category.id}"]`);group?.classList.toggle('has-settings-draft',category.children.some(child=>entries.some(entry=>entry.page===child.id)));}
      overview?.updateChanges?.(entries);
      home.hidden=activeSettingsPage==='overview';
      const resetCount=draft.resetCount(activeSettingsPage);
      reset.hidden=resetCount===0;
      reset.disabled=!!modal.__settingsSaving;
      reset.title=translated(['layout','scale-zone','edge-zone'].includes(activeSettingsPage)?'settings.smart.resetZonesHint':'settings.smart.resetHint','Nur offene Entwurfswerte zurücksetzen.');
      dirtyLabel.textContent=resetCount?translated(resetCount===1?'settings.smart.oneField':'settings.smart.fieldCount','{count} geänderte Felder').replace('{count}',String(resetCount)):entries.some(entry=>entry.page===activeSettingsPage)||(['studio-colors','studio-panels'].includes(activeSettingsPage)&&draft.theme)?translated('settings.smart.managerPending','Entwurf offen'):'';
    };
    sidebar.append(searchLabel, searchFeedback, navigation, modeLabel);
    workspace.append(sidebar, main);
    modal.querySelector("h1")?.after(workspace);
    if (settingsFooter) {
      settingsFooter.classList.add("settings-actions-footer");
      modal.append(settingsFooter);
    }

    const ensureStudio = () => {
      if (studioHost.dataset.mounted) return;
      window.BockisThemeStudio?.mount?.(studioHost, {
        embedded: true, externalNavigation: true, runtimeThemeName: state.themeName,
        runtimeTheme: state.theme, runtimeSettings: state.settings, previewSlots: livePreview?.slots,
        navigate: id => activateSettingsSubmenu?.(id)
      });
    };
    activateSettingsSubmenu = (id) => {
      if(id==="edge-zone"&&modal.dataset.settingsMode!=="expert")id="scale-zone";
      const entry = menuEntries.get(id);
      if (!entry) return;
      if (search.value.trim() && (entry.group.hidden || entry.button.hidden)) {
        search.value = "";
        filterSettingsNavigation();
      }
      activeSettingsPage=id;
      accordion.setExpandedGroup(entry.group);
      menuEntries.forEach(({ button }) => {
        const active = button === entry.button;
        button.classList.toggle("active", active);
        button.setAttribute("aria-current", String(active));
      });
      panels.forEach((panel) => { panel.hidden = panel.dataset.settingsPanel !== entry.panel; });
      viewBody.scrollTop = 0;
      breadcrumb.textContent = `Einstellungen / ${translated(`settings.category.${entry.category.id}`, entry.category.label)}`;
      viewTitle.textContent = translated(entry.button.dataset.i18n, entry.label);
      const local = ["layout","scale-zone","edge-zone","grid","performance"].includes(id);
      const global = ["language","startup","interface","shortcuts","packs","theme-library","studio-colors","studio-panels"].includes(id);
      viewScope.textContent = local ? translated("settings.ux.scopeMonitor", "Monitorbezogen · Änderungen an diesem Monitor prüfen")
        : global ? translated("settings.ux.scopeGlobal", "Anwendungsweit · Auswirkungen auf andere Monitore beachten")
        : translated("settings.ux.scopeMixed", "Geltungsbereich je Einstellung beachten");
      livePreview?.show(entry.id, viewTitle.textContent);
      if(id==='background')modal.__refreshDesignTheme?.();
      performanceManager?.show(entry.panel === "performance");
      connectManager?.show(entry.panel === "connect");
      if (entry.panel === "shortcuts") modal.__shortcutSettings?.refresh();
      modal.__packManager?.show(entry.panel === "packs");
      if (entry.panel === "overview") overview?.refresh();
      smartStatus();
      if (entry.section) {
        ensureStudio();
        window.BockisThemeStudio?.selectSection?.(studioHost, entry.section, entry.anchor);
      }
    };

    modal.__navigateSettings = activateSettingsSubmenu;
    modal.querySelector("#set-windows-sync-open")?.addEventListener("click", () => activateSettingsSubmenu("windows-style"));
    menuEntries.forEach(({ button, id }) => {
      button.addEventListener("click", () => activateSettingsSubmenu(id));
    });
    const tourText = (key) => window.edexI18n?.t?.(key) || key;
    const showTourMessage = (message, isError = false) => {
      const element = tourManager.querySelector("[data-tour-message]");
      if (element) {
        element.textContent = message;
        element.classList.toggle("is-error", isError);
      }
    };
    const renderTourManager = () => {
      const tours = state.settings?.panelTours || {seen: {}, disabled: {}, commonSeen: false, desktopSeen: false};
      const status = (seen, disabled) => tourText(disabled
        ? "settings.tours.disabled"
        : seen ? "settings.tours.seen" : "settings.tours.pending");
      const panelRows = Object.entries(PANEL_META).filter(([id]) => id !== "dock").map(([id, meta]) => {
        const checked = tours.disabled?.[id] !== true;
        const label = escapeHtml(tourText(`panel.title.${id}`) === `panel.title.${id}` ? meta.title : tourText(`panel.title.${id}`));
        const available = Boolean(document.getElementById(`card_${id}`)?.isConnected);
        const unavailable = available ? "" : `<small>${escapeHtml(tourText("settings.tours.panelUnavailable"))}</small>`;
        return `<div class="settings-tour-row"><div><strong>${label}</strong><small>${escapeHtml(status(tours.seen?.[id] === true, !checked))}</small>${unavailable}</div><label><input type="checkbox" data-tour-auto="${escapeHtml(id)}" ${checked ? "checked" : ""}> ${escapeHtml(tourText("settings.tours.auto"))}</label><button type="button" data-tour-panel="${escapeHtml(id)}" ${available ? "" : "disabled"}>${escapeHtml(tourText("settings.tours.startPanel"))}</button></div>`;
      }).join("");
      tourManager.innerHTML = `
        <div class="settings-tour-card"><div><strong>${escapeHtml(tourText("settings.tours.desktop"))}</strong><small>${escapeHtml(status(tours.desktopSeen === true, false))}</small></div><button type="button" data-tour-action="desktop">${escapeHtml(tourText("settings.tours.start"))}</button></div>
        <div class="settings-tour-card"><div><strong>${escapeHtml(tourText("settings.tours.theme"))}</strong><small>${escapeHtml(status(tours.seen?.themeStudio === true, false))}</small></div><button type="button" data-tour-action="theme">${escapeHtml(tourText("settings.tours.start"))}</button></div>
        <div class="settings-tour-card"><div><strong>${escapeHtml(tourText("settings.tours.windows"))}</strong><small>${escapeHtml(status(tours.seen?.windowsStyle === true, false))}</small></div><button type="button" data-tour-action="windows">${escapeHtml(tourText("settings.tours.start"))}</button></div>
        <h4>${escapeHtml(tourText("settings.tours.panelsHeading"))}</h4>
        ${panelRows}
        <div class="settings-tour-footer"><button type="button" data-tour-reset>${escapeHtml(tourText("settings.tours.reset"))}</button><span data-tour-message role="status" aria-live="polite"></span></div>`;
      tourManager.querySelectorAll("[data-tour-auto]").forEach((input) => input.addEventListener("change", async () => {
        const current = state.settings?.panelTours || {seen: {}, disabled: {}, commonSeen: false};
        const disabled = {...current.disabled};
        if (input.checked) delete disabled[input.dataset.tourAuto];
        else disabled[input.dataset.tourAuto] = true;
        try {
          await savePanelTourState({...current, disabled});
          renderTourManager();
        } catch (error) {
          input.checked = !input.checked;
          showTourMessage(error.message || String(error), true);
        }
      }));
      tourManager.querySelectorAll("[data-tour-panel]").forEach((button) => button.addEventListener("click", async () => {
        const id = button.dataset.tourPanel;
        if (!document.getElementById(`card_${id}`)?.isConnected) {
          showTourMessage(tourText("settings.tours.panelUnavailable"), true);
          return;
        }
        if (!await closeSettings()) return;
        if (!startPanelTour(id, {includeCommon: true})) toast(tourText("settings.tours.unavailable"));
      }));
      tourManager.querySelectorAll("[data-tour-action]").forEach((button) => button.addEventListener("click", async () => {
        const action = button.dataset.tourAction;
        if (action === "desktop") {
          if (!await closeSettings()) return;
          window.edexFirstRun?.showTour?.({
            openSettings: (destination) => openSettings(destination),
            onClose: () => savePanelTourState({
              ...(state.settings?.panelTours || {seen: {}, disabled: {}, commonSeen: false}),
              desktopSeen: true
            }).catch((error) => toast(error.message || String(error)))
          });
          return;
        }
        activateSettingsSubmenu(action === "windows" ? "windows-style" : "studio-colors");
        if (!window.BockisThemeStudio?.startTour?.(studioHost, action)) {
          showTourMessage(tourText("settings.tours.unavailable"), true);
        }
      }));
      tourManager.querySelector("[data-tour-reset]")?.addEventListener("click", async () => {
        const message = tourText("settings.tours.confirmReset");
        if (!await ((window.edexDialog || window).confirm(message))) return;
        try {
          await savePanelTourState({seen: {}, disabled: {}, commonSeen: false, desktopSeen: false});
          renderTourManager();
          showTourMessage(tourText("settings.tours.resetDone"));
        } catch (error) {
          showTourMessage(error.message || String(error), true);
        }
      });
    };
    renderTourManager();
    // Studio pages share a host, so search only the terms for each subsection.
    const studioTerms = {
      "theme-library": "Theme Bibliothek importieren exportieren speichern aktivieren library import export save activate 主題 匯入 匯出",
      "studio-colors": "Akzentfarbe Akzent Primärfarbe Sekundärfarbe Textfarbe Hintergrundfarbe Farbpalette accent color primary secondary text background 色彩 強調色",
      "studio-panels": "Panel Design Rahmen Schrift Typografie Schriftgröße Transparenz Leuchteffekt frame font typography opacity glow 面板 字體 邊框",
      "windows-style": "Windows Akzentfarbe Taskleiste Explorer Startmenü Windhawk dark mode Farbmanager taskbar accent Windows 深色",
      "profiles": "Backup Sicherung Wiederherstellung Profile restore recovery 備份 還原"
    };
    const synonyms = {"scale-zone":"Arbeitsfläche Nutzfläche work area", "edge-zone":"Randabstand Ränder margin border", "background":"Wallpaper Hintergrundbild Code-Regen Matrix", "performance":"Leistung FPS CPU RAM Energie", "dock":"Taskleiste Leiste Rahmen", "grid":"Gitter Rasterzellen"};
    const filterSettingsNavigation = bindNavigationSearch({
      search, feedback: searchFeedback, accordion, entries: [...menuEntries.values()],
      activate: ({ id }) => activateSettingsSubmenu(id),
      isAvailable: ({ id }) => id !== "edge-zone" || modal.dataset.settingsMode === "expert",
      searchText: ({ id, category, label, panel, button }) => {
        const panelText = panel === "overview" ? "" : panel === "studio" ? (studioTerms[id] || "") : (panels.get(panel)?.textContent || "");
        return `${synonyms[id] || ""} ${category.label} ${translated(`settings.category.${category.id}`, category.label)} ${label} ${button.textContent} ${panelText}`;
      },
      noResultsKey: "settings.ux.noResults",
      noResultsFallback: "Keine passenden Einstellungen. Anderen Suchbegriff versuchen."
    });

    syncZoneMode();
    filterSettingsNavigation();
    activateSettingsSubmenu("overview");
    // A shared studio draft survives submenu changes. Mark its menu group when dirty.
    studioHost.addEventListener("bockis-theme-dirty", (event) => {
      const category = navigation.querySelector('[data-category="studio"] .settings-category');
      if (category) {
        category.classList.toggle("has-unsaved-theme", !!event.detail?.dirty);
        category.title = event.detail?.dirty ? "Ungespeicherte Theme-Änderungen – im Theme Studio speichern" : "";
      }
      const footerStatus = modal.querySelector("#settings-save-status");
      if (footerStatus) {
        const themeMessage = "Theme-Änderungen offen – im Theme Studio speichern";
        if (event.detail?.dirty) {
          footerStatus.textContent = themeMessage;
          footerStatus.dataset.themeDirty = "true";
          modal.__refreshGeneralDraftStatus?.();
        } else if (footerStatus.dataset.themeDirty === "true") {
          footerStatus.dataset.themeDirty = "false";
          modal.__refreshGeneralDraftStatus?.();
        }
      }
    });
  }
  document.body.appendChild(modal);
  enableSettingsDragging();
  // Reopen the onboarding without forcing it on existing installations.
  const reopen = document.createElement("button");
  reopen.type = "button";
  reopen.className = "first-run-reopen";
  reopen.textContent = window.edexI18n?.t?.("firstRun.restart") || "Restart setup";
  reopen.addEventListener("click", async () => {
    if (!await closeSettings()) return;
    window.edexFirstRun?.open({
      state, previewTheme: applyTheme, force: true,
      launchTour: () => window.edexFirstRun?.showTour?.({
        openSettings: (destination) => openSettings(destination),
        onClose: () => savePanelTourState({
          ...(state.settings?.panelTours || {seen: {}, disabled: {}, commonSeen: false}),
          desktopSeen: true
        }).catch((error) => toast(error.message || String(error)))
      })
    });
  });
  modal.querySelector(".settings-navigation, .settings-sidebar, .settings-nav")?.appendChild(reopen)
    || modal.insertBefore(reopen, modal.firstChild.nextSibling);
  const replayTour = document.createElement("button");
  replayTour.type = "button";
  replayTour.className = "first-run-reopen";
  replayTour.textContent = window.edexI18n?.t?.("firstRun.startTour") || "Start desktop tour";
  replayTour.addEventListener("click", async () => {
    if (!await closeSettings()) return;
    window.edexFirstRun?.showTour?.({
      openSettings: (destination) => openSettings(destination),
      onClose: () => savePanelTourState({
        ...(state.settings?.panelTours || {seen: {}, disabled: {}, commonSeen: false}),
        desktopSeen: true
      }).catch((error) => toast(error.message || String(error)))
    });
  });
  reopen.insertAdjacentElement("afterend", replayTour);
  modal.querySelector("#set-check-updates")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const status = modal.querySelector("#set-update-status");
    button.disabled = true;
    if (status) status.textContent = "Prüfe …";
    try {
      const result = await window.edex.checkForUpdates();
      state.updateResult = result;
      syncUpdateControls();
      if (status) status.textContent = updateResultText(result);
    } catch (error) {
      if (status) status.textContent = `Prüfung fehlgeschlagen: ${error.message || error}`;
    } finally {
      button.disabled = false;
    }
  });
  modal.querySelector("#set-install-update")?.addEventListener("click", () => installAvailableUpdate());
  modal.querySelector("#set-download-exe")?.addEventListener("click", async (event) => {
    event.preventDefault();
    try {
      await window.edex.openLatestReleasePage();
    } catch (error) {
      toast(error.message || String(error));
    }
  });
  const saveStatus = modal.querySelector("#settings-save-status");
  const setSaveStatus = (message, dirty = false) => {
    if (!saveStatus) return;
    saveStatus.textContent = message;
    saveStatus.dataset.state = dirty ? "dirty" : "saved";
  };
  // The form has independent managers, preview controls and selection-only inputs.
  // Only controls actually committed by the general Save button belong to its draft.
  const packIcons=modal.querySelector("#set-pack-icons");
  const refreshIcons=()=>{
    if(!packIcons)return;
    const strip=modal.querySelector(".pack-icon-strip");
    const icons=window.edexPacks?.data.icons[packIcons.value]?.files || {};
    strip?.replaceChildren(...Object.entries(icons).slice(0,6).map(([name,src])=>{
      const img=document.createElement("img");img.src=src;img.alt=name;return img;
    }));
  };
  window.edexPackManager?.replaceOptions(packIcons,window.edexPacks?.data.icons,state.settings.desktopIconPack);
  packIcons?.addEventListener("input",refreshIcons);
  refreshIcons();
  const generalIds = ["pack-icons", "icon-view", "theme", "keep-theme-wallpaper", "rainmeter", "wall", "wallpaper-motion", "windows-wallpaper",
    "ui-scale", "layout-mode", "desktop-mouse-mode", "grid", "clock-panel", "rain-font", "rain-speed",
    "search-font", "dock", "taskbar-integration", "dock-frame", "dock-position", "dock-label-color-mode",
    "dock-label-color", "start-with-windows", "window-zone-enabled", "edge-zone-enabled", "zone-left",
    "zone-top", "zone-right", "zone-bottom", "locale", "snap", "live-grid-drag", "live-grid-opacity",
    "live-grid-compact", "settings-width", "settings-height", "panel-menu-width", "panel-menu-height", "preview-width", "preview-height",
    "startup-preset", "layout-all-displays"];
  const generalControls = new Map(generalIds.map(id => [id, modal.querySelector(`#set-${id}`)]).filter(([,control])=>control));
  const controlValue = control => typeof control.checked === "boolean" && (control.type === "checkbox" || !control.type)
    ? control.checked : control.value;
  const baseline = new Map([...generalControls].map(([id,control]) => [id,controlValue(control)]));
  // The main process receives a complete general form. Reject a stale form rather
  // than overwriting a setting committed elsewhere while this dialog was open.
  // Exclude separate manager data, telemetry, and preset collection metadata.
  const runtimeSnapshot = () => {
    const keys = ["snapWidgets", "taskbarIntegrationEnabled", "dockLabelColor", "gridSize", "liveGridOnDrag", "liveGridOpacity", "liveGridCompact",
      "clockPanelFrame", "rainFontSize", "rainSpeed", "searchFontSize", "settingsModalWidth", "settingsModalHeight", "panelMenuWidth", "panelMenuHeight", "previewModalWidth", "previewModalHeight",
      "desktopMouseMode", "keepThemeWallpaper", "rainmeterEnabled", "startWithWindows", "wallpaper", "wallpaperMotion", "desktopIconPack", "windowsWallpaper", "windowZoneEnabled", "edgeZoneEnabled",
      "windowZoneUnit", "locale"];
    return JSON.stringify([...keys.map(key => state.settings[key]), layoutMode(), displayUiScale(), dockEnabled(),
      state.displayDockSettings?.position, state.displayDockSettings?.frameStyle, state.iconView,
      ...["left", "right", "top", "bottom"].map(side => state.settings.windowZoneMargins?.[side])]);
  };
  let openingRuntime = runtimeSnapshot();
  // Compare theme independently: explicit Theme Studio activation synchronizes
  // the selection without accepting unrelated external changes as a new baseline.
  let openingTheme = state.themeName;
  const startupSnapshot = () => JSON.stringify([state.settings.startupPreset, state.settings.startupPresetMode]);
  let openingStartup = startupSnapshot();
  const fieldChanged = id => generalControls.has(id) && controlValue(generalControls.get(id)) !== baseline.get(id);
  const generalDirty = () => [...generalControls.keys()].some(fieldChanged);
  const uxText = (key, fallback) => window.edexI18n?.t?.(`settings.ux.${key}`) || fallback;
  const pendingPerformance = () => modal.__performanceManager?.isDirty?.() === true;
  const pendingTheme = () => saveStatus?.dataset.themeDirty === "true";
  const smartApi=window.edexSettingsPreview;
  const fieldPages=new Map([...generalControls].map(([id,control])=>[id,["edge-zone-enabled","zone-left","zone-right","zone-top","zone-bottom"].includes(id)?"edge-zone":control.closest?.("[data-settings-panel]")?.dataset.settingsPanel]).filter(([,page])=>page));
  const fieldsFor=page=>smartApi?.resetFields?.(page,fieldPages)||[];
  modal.__smartDraft=()=>({counts:smartApi?.changedPages?.(fieldPages,fieldChanged)||new Map(),theme:pendingTheme(),performance:pendingPerformance(),resetCount:page=>fieldsFor(page).filter(fieldChanged).length});
  modal.__resetSettingsPage=async page=>{
    if(modal.__settingsSaving)return;
    const ids=fieldsFor(page).filter(fieldChanged);if(!ids.length)return;
    const zones=['layout','scale-zone','edge-zone'].includes(page);
    const resetMessage=uxText(zones?'smartResetZones':'smartReset',zones?'Offene Änderungen an Layout-Modus und beiden Zonen zurücksetzen?':'Offene Änderungen dieses Bereichs zurücksetzen?');
    if(!await ((window.edexDialog || window).confirm(resetMessage))||modal.__settingsSaving)return;
    // Set every field before invoking dependent UI handlers. No persistence or system actions.
    for(const id of ids){const control=generalControls.get(id),value=baseline.get(id);if(typeof value==='boolean')control.checked=value;else control.value=value;}
    for(const id of ids)generalControls.get(id).dispatchEvent(new Event('input',{bubbles:true}));
    if(zones){
      const profile=modal.querySelector('#set-layout-profile');
      if(profile){profile.value=!windowZoneCheckbox?.checked?'full-grid':edgeZoneCheckbox?.checked?'standard':'protected';syncLayoutProfileControls();}
    }
    if(ids.some(id=>id.startsWith('dock'))){for(const id of ['dock','dock-label-color-mode'])generalControls.get(id)?.dispatchEvent(new Event('change',{bubbles:true}));}
    if(ids.includes('theme'))modal.__refreshDesignTheme?.();
    if(ids.includes('grid'))modal.__refreshDesignGrid?.();
    if(ids.includes('windows-wallpaper')){const field=generalControls.get('windows-wallpaper');field.title=field.value;}
    modal.__layoutPreview?.refresh();refreshGeneralDraftStatus();
  };
  const refreshGeneralDraftStatus = () => {
    if (modal.__settingsSaving) return;
    const dirty = generalDirty();
    const message = dirty ? (window.edexI18n?.t?.("settings.generalDirty") || "Ungespeicherte Änderungen")
      : (window.edexI18n?.t?.("settings.noChanges") || "Keine ungespeicherten Änderungen");
    const pending = [];
    if (dirty) pending.push(message);
    if (pendingTheme()) pending.push(uxText("themePending", "Theme-Entwurf offen"));
    if (saveStatus?.dataset.performanceDirty === "true") pending.push(uxText("performancePending", "Leistungsprofil offen"));
    setSaveStatus(pending.length ? pending.join(" · ") : message, pending.length > 0);
    smartStatus();
  };
  modal.__confirmGeneralDraftClose = async () => {
    if (!generalDirty()) return true;
    const message = window.edexI18n?.t?.("settings.generalDiscard") || "Ungespeicherte allgemeine Einstellungen verwerfen?";
    return Boolean(await ((window.edexDialog || window).confirm(message)));
  };
  // A committed Theme Studio selection or async OS status is not a new edit.
  modal.__syncGeneralTheme = (name, force = false) => {
    const control = generalControls.get("theme");
    if (control && (force || !fieldChanged("theme"))) { control.value = name; baseline.set("theme", controlValue(control)); openingTheme = name; }
    modal.__refreshDesignTheme?.();
    refreshGeneralDraftStatus();
  };
  for (const control of generalControls.values()) {
    control.addEventListener("input", refreshGeneralDraftStatus);
    control.addEventListener("change", refreshGeneralDraftStatus);
  }
  modal.__refreshGeneralDraftStatus = refreshGeneralDraftStatus;
  refreshGeneralDraftStatus();
  window.edexI18n?.translatePage?.(modal);
  for (const [index, row] of [...modal.querySelectorAll(".settings-section-table tr")].entries()) {
    const cells = row.querySelectorAll("td");
    if (cells.length !== 3) continue;
    cells[0].id = `settings-field-title-${index}`;
    cells[1].id = `settings-field-help-${index}`;
    for (const control of cells[2].querySelectorAll("input,select")) {
      if (control.labels?.length || control.getAttribute("aria-label") || control.getAttribute("aria-labelledby")) continue;
      control.setAttribute("aria-labelledby", cells[0].id);
      control.setAttribute("aria-describedby", cells[1].id);
    }
  }
  // The visual pickers wrap existing selects, so the existing draft, reset and save paths stay authoritative.
  const pickerApi = window.edexDesignPicker;
  if (pickerApi && window.edexBackgroundDesigns) {
    const translateDesign=(key,fallback)=>window.edexI18n?.t?.(key)||fallback;
    let pickerTheme=state.theme, pickerThemeTicket=0;
    const hoverFor=id=>value=>{
      if(value===null){if(modal.__designHover?.id===id)delete modal.__designHover;else return;}
      else modal.__designHover={id,value};
      modal.__layoutPreview?.refresh();
    };
    const backgroundPicker=pickerApi.attach({select:modal.querySelector('#set-wall'),modal,translate:translateDesign,onHover:hoverFor('set-wall'),render:(node,value)=>pickerApi.wallpaperSample(node,value,pickerTheme?.colors||{},Number(modal.querySelector('#set-grid')?.value)||32)});
    const dockPicker=pickerApi.attach({select:modal.querySelector('#set-dock-frame'),modal,translate:translateDesign,onHover:hoverFor('set-dock-frame'),render:pickerApi.dockSample,labelInSample:true});
    modal.__clearDesignHover=()=>{backgroundPicker?.clear();dockPicker?.clear();modal.querySelector(".theme-studio-in-settings")?.__bockisClearDesignHover?.();delete modal.__designHover;};
    modal.__disposeDesignPickers=()=>{pickerThemeTicket++;backgroundPicker?.dispose();dockPicker?.dispose();};
    modal.querySelector('#set-grid')?.addEventListener('change',()=>backgroundPicker?.refresh());
    async function refreshPickerTheme(){
      const ticket=++pickerThemeTicket,name=modal.querySelector('#set-theme')?.value;
      let theme=state.theme;
      if(name&&name!==state.themeName){try{theme=await window.edex?.themeStudioLoad?.(name)||theme;}catch{ /* same fallback as central preview */ }}
      if(ticket!==pickerThemeTicket||!modal.isConnected)return;pickerTheme=theme;backgroundPicker?.refresh();
    }
    modal.__refreshDesignTheme=refreshPickerTheme;
    modal.__refreshDesignGrid=()=>backgroundPicker?.refresh();
    modal.querySelector('#set-theme')?.addEventListener('change',refreshPickerTheme);
  }
  // Settings needs more room than standard dialogs, especially for Theme Studio.
  placeCentered(modal, { width: Math.min(1420, window.innerWidth * 0.94) });
  applySettingsModalDimensions(state.settings);
  const resizeSetting = () => {
    applySettingsModalDimensions({
      settingsModalWidth: modal.querySelector("#set-settings-width")?.value || state.settings.settingsModalWidth,
      settingsModalHeight: modal.querySelector("#set-settings-height")?.value || state.settings.settingsModalHeight
    });
    refreshGeneralDraftStatus();
    modal.dispatchEvent(new CustomEvent("settings-preview-size-changed"));
  };
  modal.querySelector("#set-settings-width")?.addEventListener("input", resizeSetting);
  modal.querySelector("#set-settings-height")?.addEventListener("input", resizeSetting);
  const resizePreview = () => { modal.__layoutPreview?.refresh(); refreshGeneralDraftStatus(); };
  modal.querySelector("#set-preview-width")?.addEventListener("input", resizePreview);
  modal.querySelector("#set-preview-height")?.addEventListener("input", resizePreview);
  window.edex?.getStartWithWindows?.().then((enabled) => {
    const checkbox = modal.querySelector("#set-start-with-windows");
    if (checkbox && !fieldChanged("start-with-windows") && modal.isConnected !== false) {
      checkbox.checked = Boolean(enabled);
      baseline.set("start-with-windows", controlValue(checkbox));
      refreshGeneralDraftStatus();
    }
  }).catch(() => {});
  modal.querySelector("#set-monitor-open")?.addEventListener("click", async () => {
    const id = Number(modal.querySelector("#set-monitor-target")?.value);
    if (!Number.isSafeInteger(id) || id === Number(state.displayId)) return;
    if (modal.__settingsSaving || !await modal.__confirmGeneralDraftClose() || !await confirmStudioDraftClose(modal)) return;
    try {
      await window.edex.openMonitorSettings(id);
      closeSettings(true);
    } catch (error) { toast(String(error.message || error)); }
  });
  const updateZonePreview = () => modal.__layoutPreview?.refresh();
  const layoutProfileSelect = modal.querySelector("#set-layout-profile");
  const windowZoneCheckbox = modal.querySelector("#set-window-zone-enabled");
  const edgeZoneCheckbox = modal.querySelector("#set-edge-zone-enabled");
  const layoutProfileStatus = modal.querySelector("#set-layout-profile-status");
  const markCustomLayout = () => {
    if (layoutProfileSelect) layoutProfileSelect.value = "custom";
    if (layoutProfileStatus) layoutProfileStatus.textContent = window.edexI18n?.t?.("settings.layoutProfile.custom") || "Benutzerdefiniert";
    updateZonePreview();
    refreshGeneralDraftStatus();
  };
  const syncLayoutProfileControls = () => {
    const profile = layoutProfileSelect?.value || "custom";
    if (profile === "standard") {
      if (windowZoneCheckbox) windowZoneCheckbox.checked = true;
      if (edgeZoneCheckbox) edgeZoneCheckbox.checked = true;
    } else if (profile === "protected") {
      if (windowZoneCheckbox) windowZoneCheckbox.checked = true;
      if (edgeZoneCheckbox) edgeZoneCheckbox.checked = false;
    } else if (profile === "full-grid") {
      if (windowZoneCheckbox) windowZoneCheckbox.checked = false;
      if (edgeZoneCheckbox) edgeZoneCheckbox.checked = false;
    }
    if (edgeZoneCheckbox) {
      edgeZoneCheckbox.disabled = windowZoneCheckbox?.checked === false;
      if (edgeZoneCheckbox.disabled) edgeZoneCheckbox.checked = false;
    }
    if (layoutProfileStatus) {
      layoutProfileStatus.textContent = layoutProfileSelect?.selectedOptions?.[0]?.textContent
        || window.edexI18n?.t?.("settings.layoutProfile.custom")
        || "Benutzerdefiniert";
    }
    updateZonePreview();
    refreshGeneralDraftStatus();
  };
  layoutProfileSelect?.addEventListener("change", syncLayoutProfileControls);
  windowZoneCheckbox?.addEventListener("change", () => {
    if (!windowZoneCheckbox.checked && layoutProfileSelect) layoutProfileSelect.value = "full-grid";
    else if (windowZoneCheckbox.checked && edgeZoneCheckbox?.checked === false && layoutProfileSelect) layoutProfileSelect.value = "protected";
    syncLayoutProfileControls();
  });
  edgeZoneCheckbox?.addEventListener("change", () => {
    if (layoutProfileSelect) {
      layoutProfileSelect.value = windowZoneCheckbox?.checked === false
        ? "full-grid"
        : edgeZoneCheckbox.checked ? "standard" : "protected";
    }
    syncLayoutProfileControls();
  });
  ["#set-zone-left", "#set-zone-top", "#set-zone-right", "#set-zone-bottom", "#set-window-zone-enabled", "#set-edge-zone-enabled"]
    .forEach((selector) => {
      const isMargin = selector.startsWith("#set-zone-");
      modal.querySelector(selector)?.addEventListener("input", isMargin ? markCustomLayout : updateZonePreview);
      modal.querySelector(selector)?.addEventListener("change", isMargin ? markCustomLayout : updateZonePreview);
    });
  updateZonePreview();
  if (edgeZoneCheckbox) edgeZoneCheckbox.disabled = windowZoneCheckbox?.checked === false;
  window.edex?.getRainmeterStatus?.().then((status) => {
    const statusEl = modal.querySelector("#rainmeter-status");
    if (!statusEl) return;
    if (!status?.installed) {
      statusEl.textContent = "Rainmeter nicht gefunden";
      statusEl.dataset.state = "missing";
    } else if (status.enabled) {
      statusEl.textContent = "installiert · aktiviert";
      statusEl.dataset.state = "ready";
    } else {
      statusEl.textContent = "installiert · deaktiviert";
      statusEl.dataset.state = "disabled";
    }
  }).catch(() => {
    const statusEl = modal.querySelector("#rainmeter-status");
    if (statusEl) {
      statusEl.textContent = "Status nicht verfügbar";
      statusEl.dataset.state = "unknown";
    }
  });
  const focusSubmenu = menuEntries.has(focusPanel)
    ? focusPanel
    : focusPanel === "windhawk" ? "windows-style"
    : focusPanel === "coderain"
      ? "background"
      : focusPanel === "clock" || focusPanel === "desktop" ? "panels" : "";
  if (focusSubmenu) activateSettingsSubmenu?.(focusSubmenu);

  const presetSelect = modal.querySelector("#set-preset");
  const startupPresetSelect = modal.querySelector("#set-startup-preset");
  let templateButtons = [...modal.querySelectorAll("[data-panel-template]")];
  const templateApply = modal.querySelector("#set-template-apply");
  let selectedTemplate = "";
  const previewPreset = () => {
    if (!selectedTemplate) return (state.settings.presets || []).find(preset => preset.name === presetSelect?.value);
    const layout = buildPanelLayoutTemplate(selectedTemplate);
    return layout ? { name: panelLayoutTemplateTitle(selectedTemplate), template: true, settings: state.settings,
      displayLayouts: { [state.displayId]: layout } } : null;
  };
  const presetThumbnail = presetSelect && window.edexSettingsPreview?.attachPresetThumbnail?.({
    host: modal.__layoutPreview?.slots?.presets || presetSelect.closest(".preset-controls"), inline: Boolean(modal.__layoutPreview?.slots?.presets), select: presetSelect, getPreset: previewPreset, state, workspaceRect, gridSize,
    panelDisplayTitle: id => PANEL_META[id]?.title || id,
    isPanelKnown: id => Boolean(PANEL_META[id] && !REMOVED_PANELS.has(id)),
    translate: (key, fallback) => { const value = window.edexI18n?.t?.(key); return value && value !== key ? value : fallback; }
  });
  modal.__presetThumbnail = presetThumbnail;
  startupPresetSelect?.addEventListener("change", refreshGeneralDraftStatus);
  const updatePresetButtons = () => {
    presetThumbnail?.refresh();
    templateApply?.toggleAttribute("disabled", !selectedTemplate || !previewPreset());
    for (const button of templateButtons) button.setAttribute("aria-pressed", String(button.dataset.panelTemplate === selectedTemplate));
    const active = Boolean(presetSelect?.value);
    for (const id of ["#set-preset-load", "#set-preset-update", "#set-preset-delete"]) modal.querySelector(id)?.toggleAttribute("disabled", !active);
  };
  presetSelect?.addEventListener("change", () => { selectedTemplate = ""; updatePresetButtons(); });
  modal.__selectPanelLayoutTemplate = id => {
    if (!Object.hasOwn(panelLayoutTemplates, id)) return;
    selectedTemplate = id;
    presetSelect.value = "";
    updatePresetButtons();
  };
  const bindTemplates=()=>{
    for (const button of templateButtons) button.addEventListener("click", () => modal.__selectPanelLayoutTemplate(button.dataset.panelTemplate));
  };
  bindTemplates();
  modal.__refreshPacks=()=>{
    const manager=window.edexPackManager, data=window.edexPacks.data;
    const wall=modal.querySelector("#set-wall");
    manager.replaceOptions(wall,data.wallpapers);
    manager.replaceOptions(packIcons,data.icons);
    refreshIcons();
    modal.__clearDesignHover?.();
    modal.__refreshDesignTheme?.();
    modal.querySelector(".theme-studio-in-settings")?.__refreshPackOptions?.(data);
    const cards=modal.querySelector(".settings-template-cards");
    if(cards){
      cards.innerHTML=panelTemplateCards();
      templateButtons=[...cards.querySelectorAll("[data-panel-template]")];
      if(!Object.hasOwn(panelLayoutTemplates,selectedTemplate))selectedTemplate="";
      bindTemplates();
      updatePresetButtons();
    }
    modal.__packManager?.refresh();
    modal.__layoutPreview?.refresh();
    refreshGeneralDraftStatus();
  };
  templateApply?.addEventListener("click", async () => {
    if (templateApply.disabled) return;
    const id = selectedTemplate;
    const t = (key, fallback) => window.edexI18n?.t?.(`actionPalette.${key}`) || fallback;
    templateApply.disabled = true;
    try {
      if (!await modal.__confirmGeneralDraftClose() || !await confirmStudioDraftClose(modal)) return;
      if (!await showThemedConfirmDialog({
        title: panelLayoutTemplateTitle(id),
        message: t("templateConfirm", "Die Panel-Anordnung dieses Monitors wird ersetzt. Offene Terminal-Sitzungen können dabei beendet werden."),
        confirmLabel: t("templateApply", "Auf diesem Monitor übernehmen")
      })) return;
      const next = buildPanelLayoutTemplate(id);
      if (!next) return;
      const pinnedPanel = templateHasPinnedPanels(state.layout);
      const nextBoxes = Object.values(next.layout).map(pxFromBox);
      if (next.desktopEnabled) nextBoxes.push(pxFromBox(next.desktopStage));
      const extra = liveGridOccupied(null, document.getElementById("workspace"), ".path-card, .program-card");
      if (pinnedPanel || (state.desktopLocked && JSON.stringify(next.desktopStage) !== JSON.stringify(state.desktopStage)) ||
          nextBoxes.some((box, i) => [...extra, ...nextBoxes.slice(0, i)].some(occupied => window.edexLiveGrid.intersects(box, occupied)))) {
        toast(t("templateConflict", "Ein gesperrtes Panel oder ein vorhandener Container verhindert das Übernehmen."));
        return;
      }
      if (await window.edex.saveDisplayLayout(next) !== true) throw new Error(t("templateError", "Layout konnte nicht gespeichert werden."));
      location.reload();
    } catch (error) {
      toast(error.message || String(error));
    } finally { updatePresetButtons(); }
  });
  updatePresetButtons();
  const presetText = (key, fallback, values = {}) => window.edexI18n?.t?.(`settings.presets.${key}`, values) || fallback;
  let presetBusy = false;
  const runPresetAction = async (type, name) => {
    if (presetBusy) return;
    presetBusy = true;
    try {
      const action = { type, name };
      if (type === "create" || type === "update") action.layout = { ...currentDisplayLayout(), uiScale: state.displayUiScale };
      const result = await window.edex.saveSettings({ presetAction: action });
      state.settings = result.settings;
      if (type === "apply") { location.reload(); return; } // also reload if broadcast delivery failed
      const selectedStartup = startupPresetSelect?.value || "";
      const startupWasChanged = fieldChanged("startup-preset");
      for (const select of [presetSelect, startupPresetSelect]) {
        if (!select) continue;
        while (select.options.length > 1) select.remove(1);
        for (const p of state.settings.presets || []) select.appendChild(new Option(select === startupPresetSelect ? `Start: ${p.name}` : p.name, p.name));
        select.toggleAttribute("disabled", !(state.settings.presets || []).length);
      }
      selectedTemplate = "";
      if (presetSelect) presetSelect.value = type === "delete" ? "" : name;
      if (startupPresetSelect) {
        const committedStartup = state.settings.startupPresetMode === "preset" ? state.settings.startupPreset || "" : "";
        startupPresetSelect.value = startupWasChanged ? (type === "delete" && selectedStartup === name ? "" : selectedStartup) : committedStartup;
        if (!startupWasChanged) {
          baseline.set("startup-preset", controlValue(startupPresetSelect));
          openingStartup = startupSnapshot();
        }
      }
      updatePresetButtons();
      refreshGeneralDraftStatus();
      toast(result.warning || presetText(type === "delete" ? "deleted" : "done", `Preset „${name}“ gespeichert`, { name }));
    } catch (error) {
      toast(presetText("failed", `Preset: ${error.message}`, { error: error.message }));
    } finally { presetBusy = false; }
  };
  modal.querySelector("#set-preset-save")?.addEventListener("click", async () => {
    if (!await confirmStudioDraftClose(modal)) return;
    const name = await requestPresetName(modal);
    if (!name) return;
    if ((state.settings.presets || []).some(p => p.name === name)) {
      toast(presetText("exists", "Preset existiert bereits. Bitte ausdrücklich aktualisieren.")); return;
    }
    await runPresetAction("create", name);
  });
  modal.querySelector("#set-preset-update")?.addEventListener("click", async () => {
    const name = presetSelect?.value;
    if (!name || !await confirmStudioDraftClose(modal)) return;
    const accepted = await showThemedConfirmDialog({
      title: presetText("title", "Preset verwalten"),
      message: presetText("confirmUpdate", `Preset „${name}“ wirklich überschreiben?`, { name }),
      confirmLabel: presetText("update", "Preset aktualisieren"),
      cancelLabel: presetText("cancel", "Abbrechen"),
      variant: 'warning'
    });
    if (!accepted) return;
    await runPresetAction("update", name);
  });
  modal.querySelector("#set-preset-load")?.addEventListener("click", async () => {
    const name = presetSelect?.value;
    if (!name || !await modal.__confirmGeneralDraftClose() || !await confirmStudioDraftClose(modal)) return;
    const accepted = await showThemedConfirmDialog({
      title: presetText("title", "Preset laden"),
      message: presetText("confirmLoad", `Preset „${name}“ laden? Die aktuelle Arbeitskonfiguration wird ersetzt.`, { name }),
      confirmLabel: presetText("load", "Preset laden"),
      cancelLabel: presetText("cancel", "Abbrechen"),
      variant: 'warning'
    });
    if (!accepted) return;
    await runPresetAction("apply", name);
  });
  modal.querySelector("#set-preset-standard")?.addEventListener("click", async () => {
    if (presetBusy || !await modal.__confirmGeneralDraftClose() || !await confirmStudioDraftClose(modal)) return;
    if (!await showThemedConfirmDialog({title:presetText("standard", "BOCKIS Standard laden (schreibgeschützt)"),
      message:presetText("standardConfirm", "Die aktuelle Desktop-Arbeitskonfiguration aller Monitore wird durch das Standard-Layout ersetzt. Benutzer-Presets bleiben erhalten."),
      confirmLabel:presetText("load", "Preset laden"),cancelLabel:presetText("cancel","Abbrechen"),variant:"warning"})) return;
    if (presetBusy) return;
    presetBusy = true;
    try {
      const result = await window.edex.saveSettings({presetAction:{type:"apply-standard"}});
      if (!result?.settings) throw new Error("Settings update failed");
      location.reload();
    } catch (error) {toast(presetText("failed", `Preset: ${error.message}`, {error:error.message}));}
    finally {presetBusy=false;}
  });
  modal.querySelector("#set-preset-delete")?.addEventListener("click", async () => {
    const name = presetSelect?.value;
    if (!name) return;
    const accepted = await showThemedConfirmDialog({
      title: presetText("title", "Preset löschen"),
      message: presetText("confirmDelete", `Preset „${name}“ wirklich löschen?`, { name }),
      confirmLabel: presetText("delete", "Preset löschen"),
      cancelLabel: presetText("cancel", "Abbrechen"),
      variant: 'warning'
    });
    if (!accepted) return;
    await runPresetAction("delete", name);
  });

  // General settings remain a draft until Save; Theme Studio has its own explicit preview.
  modal.querySelector("#set-layout-mode")?.addEventListener("change", (event) => {
    modal.__layoutPreview?.refresh();
  });
  modal.querySelector("#set-ui-scale")?.addEventListener("input", (event) => {
    const next = Number(event.target.value);
    if (!Number.isFinite(next)) return;
    modal.__layoutPreview?.refresh();
  });

  modal.querySelector("#set-dock")?.addEventListener("change", (event) => {
    // Stage dock changes until the explicit general settings save.
    modal.__layoutPreview?.refresh();
    for (const id of ["#set-dock-frame", "#set-dock-position", "#set-dock-label-color-mode"]) {
      const control = modal.querySelector(id);
      if (control) control.disabled = !event.target.checked;
    }
    const colorInput = modal.querySelector("#set-dock-label-color");
    if (colorInput) colorInput.disabled = !event.target.checked || modal.querySelector("#set-dock-label-color-mode")?.value !== "custom";
  });
  modal.querySelector("#set-dock-label-color-mode")?.addEventListener("change", (event) => {
    const colorInput = modal.querySelector("#set-dock-label-color");
    if (colorInput) colorInput.disabled = !modal.querySelector("#set-dock")?.checked || event.target.value !== "custom";
  });
  modal.querySelector("#set-pick-windows-wallpaper")?.addEventListener("click", async () => {
    let selected;
    try { selected = await window.edex.pickWindowsWallpaper?.(); } catch (error) { if (modal.isConnected) toast(String(error.message || error)); return; }
    if (!selected || modal.isConnected === false) return;
    const input = modal.querySelector("#set-windows-wallpaper");
    if (input) {
      input.value = selected;
      input.title = selected;
      refreshGeneralDraftStatus();
      modal.__layoutPreview?.refresh();
    }
  });
  modal.querySelector("#set-clear-windows-wallpaper")?.addEventListener("click", () => {
    const input = modal.querySelector("#set-windows-wallpaper");
    if (input) {
      input.value = "";
      input.title = "";
      refreshGeneralDraftStatus();
      modal.__layoutPreview?.refresh();
    }
  });
  modal.querySelector("#set-cancel").onclick = async () => {
    if (modal.__settingsSaving || modal.__closeConfirmPending) return;
    modal.__closeConfirmPending = true;
    try {
      if (!await modal.__confirmGeneralDraftClose() || !await confirmStudioDraftClose(modal) || modal.__settingsSaving) return;
    } finally { modal.__closeConfirmPending = false; }
    // The form has been draft-only since 3.0. Never restore stale runtime metrics.
    closeSettings(true);
  };
  modal.querySelector("#set-quit").onclick = async () => {
    if (modal.__settingsSaving || !await modal.__confirmGeneralDraftClose() || !await confirmStudioDraftClose(modal)) return;
    if (!modal.__settingsSaving) openPowerMenu();
  };
  async function saveGeneralSettings(performanceCommit) {
    const allDisplays = Boolean(modal.querySelector("#set-layout-all-displays")?.checked);
    const edgeNext = Boolean(modal.querySelector("#set-window-zone-enabled")?.checked && modal.querySelector("#set-edge-zone-enabled")?.checked);
    const edgePanels = Object.entries(state.layout).filter(([,box])=>box?.zone === "edge").map(([id])=>panelDisplayTitle(id));
    const askSave = (message) => (window.edexDialog || window).confirm(message);
    if (allDisplays && !await askSave(window.edexI18n?.t?.("settings.layoutAllConfirm") || "Layout-Einstellungen auf alle verbundenen Monitore anwenden?")) { setSaveStatus("Ungespeicherte Änderungen", true); return; }
    if (!edgeNext && (edgePanels.length || allDisplays) && !await askSave((window.edexI18n?.t?.("settings.edgeMigrationConfirm") || "Die Randzone entfällt. Betroffene Panels werden ins Grid übernommen; ihre bisherigen Koordinaten bleiben gespeichert. Fortfahren?") + (edgePanels.length ? "\n\n" + edgePanels.join(", ") : ""))) { setSaveStatus("Ungespeicherte Änderungen", true); return; }
    const restoreEdges = edgeNext && !window.edexMonitorLayout.edgeAvailable(state.settings)
      && Object.values(state.layout).some(box=>box?.previousEdgePosition)
      && Boolean(await askSave(window.edexI18n?.t?.("settings.edgeRestoreConfirm") || "Gesicherte Randzonenpositionen dieses Monitors wiederherstellen?"));
    const previousLayoutMode = layoutMode();
    const previous = { settings: state.settings, layout: JSON.parse(JSON.stringify(state.layout)), desktopStage: state.desktopStage && JSON.parse(JSON.stringify(state.desktopStage)), pathCards: state.pathCards && JSON.parse(JSON.stringify(state.pathCards)), displayDockEnabled: state.displayDockEnabled, displayDockSettings: { ...state.displayDockSettings }, displayUiScale: state.displayUiScale, iconView: state.iconView, preservePresetGeometry: state.preservePresetGeometry, presetTaskDockFixed: state.presetTaskDockFixed };
    const iconViewValue = modal.querySelector("#set-icon-view").value === "list" ? "list" : "grid";
    const themeName = modal.querySelector("#set-theme").value;
    const keepThemeWallpaper = Boolean(modal.querySelector("#set-keep-theme-wallpaper")?.checked);
    const rainmeterEnabled = Boolean(modal.querySelector("#set-rainmeter")?.checked);
    const wallpaper = modal.querySelector("#set-wall").value;
    const windowsWallpaper = String(modal.querySelector("#set-windows-wallpaper")?.value || "").trim();
    const uiScaleRaw = Number(modal.querySelector("#set-ui-scale").value);
    const uiScale = Number.isFinite(uiScaleRaw) ? Math.max(0.4, Math.min(1.5, uiScaleRaw)) : 1;
    const layoutModeValue = modal.querySelector("#set-layout-mode")?.value === "4k" ? "4k" : "2k";
    const gridRaw = Number(modal.querySelector("#set-grid").value);
    const gridSizeValue = Number.isFinite(gridRaw) ? Math.max(12, Math.min(96, Math.round(gridRaw))) : 32;
    const clockPanelFrame = Boolean(modal.querySelector("#set-clock-panel")?.checked);
    const rainFontRaw = Number(modal.querySelector("#set-rain-font").value);
    const rainFontValue = Number.isFinite(rainFontRaw)
      ? Math.max(8, Math.min(72, Math.round(rainFontRaw)))
      : 14;
    const rainSpeedInput = String(modal.querySelector("#set-rain-speed").value).trim();
    const rainSpeedRaw = /^\d+(?:[.,]\d+)?$/.test(rainSpeedInput) ? Number(rainSpeedInput.replace(",", ".")) : NaN;
    if (fieldChanged("rain-speed") && (!Number.isFinite(rainSpeedRaw) || rainSpeedRaw < 0.1 || rainSpeedRaw > 8)) {
      activateSettingsSubmenu?.("background");
      throw new Error(uxText("rainSpeedInvalid", "Code-Regen: Bitte eine Geschwindigkeit von 0,1 bis 8 eingeben."));
    }
    const rainSpeedValue = Number.isFinite(rainSpeedRaw)
      ? Math.max(0.1, Math.min(8, Math.round(rainSpeedRaw * 10) / 10))
      : 1;
    const searchFontRaw = Number(modal.querySelector("#set-search-font")?.value);
    const searchFontValue = Number.isFinite(searchFontRaw)
      ? Math.max(8, Math.min(72, Math.round(searchFontRaw)))
      : 12;
    const settingsModalWidthRaw = Number(modal.querySelector("#set-settings-width")?.value);
    const settingsModalWidth = Number.isFinite(settingsModalWidthRaw)
      ? Math.max(760, Math.min(1600, Math.round(settingsModalWidthRaw)))
      : 1420;
    const settingsModalHeightRaw = Number(modal.querySelector("#set-settings-height")?.value);
    const settingsModalHeight = Number.isFinite(settingsModalHeightRaw)
      ? Math.max(480, Math.min(900, Math.round(settingsModalHeightRaw)))
      : 736;
    const panelMenuWidthRaw = Number(modal.querySelector("#set-panel-menu-width")?.value);
    const panelMenuWidth = Number.isFinite(panelMenuWidthRaw)
      ? Math.max(240, Math.min(640, Math.round(panelMenuWidthRaw)))
      : 360;
    const panelMenuHeightRaw = Number(modal.querySelector("#set-panel-menu-height")?.value);
    const panelMenuHeight = Number.isFinite(panelMenuHeightRaw)
      ? Math.max(240, Math.min(900, Math.round(panelMenuHeightRaw)))
      : 520;
    const previewModalWidthRaw = Number(modal.querySelector("#set-preview-width")?.value);
    const previewModalWidth = Number.isFinite(previewModalWidthRaw)
      ? Math.max(360, Math.min(900, Math.round(previewModalWidthRaw)))
      : 520;
    const previewModalHeightRaw = Number(modal.querySelector("#set-preview-height")?.value);
    const previewModalHeight = Number.isFinite(previewModalHeightRaw)
      ? Math.max(360, Math.min(1000, Math.round(previewModalHeightRaw)))
      : 720;
    const dockEnabledValue = Boolean(modal.querySelector("#set-dock")?.checked);
    const taskbarIntegrationEnabled = Boolean(modal.querySelector("#set-taskbar-integration")?.checked);
    const dockFrameValue = String(modal.querySelector("#set-dock-frame")?.value || state.displayDockSettings?.frameStyle || state.settings?.dockFrameStyle || "rounded");
    const dockPositionValue = (modal.querySelector("#set-dock-position")?.value || state.displayDockSettings?.position) === "top" ? "top" : "bottom";
    const dockLabelColorMode = modal.querySelector("#set-dock-label-color-mode")?.value === "custom" ? "custom" : "theme";
    const dockLabelColorInput = modal.querySelector("#set-dock-label-color")?.value || "#00eaff";
    const dockLabelColorValue = dockLabelColorMode === "custom" && /^#[0-9a-f]{6}$/i.test(dockLabelColorInput)
      ? dockLabelColorInput.toLowerCase()
      : "theme";
    const startWithWindows = Boolean(modal.querySelector("#set-start-with-windows")?.checked);
    const zoneRaster = (selector, fallback) => {
      const value = Number(modal.querySelector(selector)?.value);
      return Number.isFinite(value) ? Math.max(0, Math.min(45, Math.round(value))) : fallback;
    };
    const windowZoneEnabled = Boolean(modal.querySelector("#set-window-zone-enabled")?.checked);
    const edgeZoneEnabled = Boolean(modal.querySelector("#set-edge-zone-enabled")?.checked);
    const windowZoneMargins = {
      left: zoneRaster("#set-zone-left", 18),
      top: zoneRaster("#set-zone-top", 8),
      right: zoneRaster("#set-zone-right", 18),
      bottom: zoneRaster("#set-zone-bottom", 8)
    };
    const localeValue = window.edexI18n?.normalize?.(modal.querySelector("#set-locale")?.value) || "zh-Hant";
    const geometryChanged = gridSizeValue !== Number(previous.settings.gridSize || 32) || layoutModeValue !== previousLayoutMode
        || windowZoneEnabled !== previous.settings.windowZoneEnabled || edgeZoneEnabled !== previous.settings.edgeZoneEnabled
        || ["left", "right", "top", "bottom"].some(side => windowZoneMargins[side] !== Number(previous.settings.windowZoneMargins?.[side]));
    // Do not commit a new zone that cannot contain even the minimum two grid cells.
    if (windowZoneEnabled && (geometryChanged || allDisplays)) {
      const ws = workspaceRect();
      const pitch = Math.max(4, Math.round(gridSizeValue * layoutFitScale()));
      const invalid = (width, height, grid) => windowZoneMargins.left + windowZoneMargins.right + 2 > Math.floor(width / grid)
        || windowZoneMargins.top + windowZoneMargins.bottom + 2 > Math.floor(height / grid);
      if (invalid(ws.width, ws.height, pitch)) throw new Error(window.edexI18n?.t?.("settings.invalidZoneSave") || "Die Skalierzone benötigt mindestens zwei Rasterzellen je Richtung.");
      if (allDisplays) {
        const primary = state.displays.find(d => d.primary) || state.displays[0];
        const physical = primary?.physicalSize;
        if (physical?.width > 0 && physical?.height > 0) {
          for (const display of state.displays) {
            if (Number(display.id) === Number(state.displayId)) continue;
            const size = display.physicalSize;
            if (!(size?.width > 0 && size?.height > 0)) continue;
            const fit = Math.min(1, Math.min(size.width,size.height)/Math.min(physical.width,physical.height), Math.max(size.width,size.height)/Math.max(physical.width,physical.height));
            if (invalid(size.width,size.height,Math.max(4,Math.round(gridSizeValue*fit)))) throw new Error((window.edexI18n?.t?.("settings.invalidZoneSave") || "Die Skalierzone benötigt mindestens zwei Rasterzellen je Richtung.") + ` (${display.label || display.id})`);
          }
        }
      }
    }
    const dockChanged = dockEnabled() !== dockEnabledValue;
    // These controls already have dynamic runtime readers / CSS metrics. Saving
    // only these options must not tear down terminals, native embeds or panels.
    const nonStructural = new Set(["pack-icons", "wall", "wallpaper-motion", "start-with-windows", "startup-preset", "settings-width", "settings-height", "panel-menu-width", "panel-menu-height", "preview-width", "preview-height",
      "snap", "live-grid-drag", "live-grid-opacity", "live-grid-compact", "rain-font", "rain-speed", "search-font", "layout-all-displays"]);
    const changedControls = generalIds.filter(fieldChanged);
    const skipRebuild = changedControls.every(id=>nonStructural.has(id)) && !geometryChanged && !dockChanged && !restoreEdges
      && themeName === state.themeName && iconViewValue === previous.iconView && uiScale === displayUiScale();
    let result;
    try {
      state.iconView = iconViewValue;
      state.displayUiScale = uiScale;
      state.settings = {
        ...state.settings,
        layoutMode: layoutModeValue,
        dockEnabled: dockEnabledValue,
        taskbarIntegrationEnabled,
        dockFrameStyle: dockFrameValue,
        dockLabelColor: dockLabelColorValue,
        startWithWindows,
        windowZoneEnabled,
        edgeZoneEnabled,
        windowZoneMargins,
        windowZoneUnit: "raster",
        gridSize: gridSizeValue
      };
      state.displayDockEnabled = dockEnabledValue;
      if (dockChanged) syncDockLayout(dockEnabledValue, true, false);
      else if (!state.preservePresetGeometry) syncDockLayout(dockEnabledValue, false, false);
      state.displayDockSettings = { ...state.displayDockSettings, frameStyle: dockFrameValue, position: dockPositionValue };
      const settingsPatch = {
        snapWidgets: modal.querySelector("#set-snap").checked,
        dockEnabled: dockEnabledValue,
        taskbarIntegrationEnabled,
        dockFrameStyle: dockFrameValue,
        dockLabelColor: dockLabelColorValue,
        gridSize: gridSizeValue,
        liveGridOnDrag: Boolean(modal.querySelector("#set-live-grid-drag")?.checked),
        liveGridOpacity: Math.max(15,Math.min(80,Math.round(Number(modal.querySelector("#set-live-grid-opacity")?.value)||35))),
        liveGridCompact: Boolean(modal.querySelector("#set-live-grid-compact")?.checked),
        clockPanelFrame,
        rainFontSize: rainFontValue,
        rainSpeed: rainSpeedValue,
        searchFontSize: searchFontValue,
        settingsModalWidth,
        settingsModalHeight,
        panelMenuWidth,
        panelMenuHeight,
        previewModalWidth,
        previewModalHeight,
        layoutMode: layoutModeValue,
        desktopMouseMode: modal.querySelector("#set-desktop-mouse-mode")?.value === "overlay" ? "overlay" : "desktop",
        theme: themeName,
        keepThemeWallpaper,
        rainmeterEnabled,
        startWithWindows,
        wallpaper,
        desktopIconPack: packIcons?.value || state.settings.desktopIconPack || "standard",
        wallpaperMotion: modal.querySelector("#set-wallpaper-motion")?.checked ?? (state.settings.wallpaperMotion !== false),
        windowsWallpaper,
        iconView: state.iconView,
        windowZoneEnabled,
        edgeZoneEnabled,
        windowZoneMargins,
        windowZoneUnit: "raster",
        locale: localeValue,
        startupPreset: startupPresetSelect?.value || "",
        startupPresetMode: startupPresetSelect?.value ? "preset" : "last"
      };
      if (!state.primary) { delete settingsPatch.dockEnabled; delete settingsPatch.dockFrameStyle; }
      if (geometryChanged) {
        state.preservePresetGeometry = false;
        state.presetTaskDockFixed = false;
      }
      if (!state.preservePresetGeometry && (geometryChanged || restoreEdges)) {
        state.layout = window.edexMonitorLayout.normalizeLayout(state.layout, state.settings);
        if (restoreEdges) state.layout = window.edexMonitorLayout.restoreEdgePositions(state.layout, state.settings);
        snapAllLayoutToGrid();
      }
      result = await window.edex.saveSettings({
        ...settingsPatch,
        ...(performanceCommit ? { performanceCommit } : {}),
        applyLayoutToAllDisplays: allDisplays,
        displayLayout: { ...currentDisplayLayout(), uiScale: state.displayUiScale }
      });
    } catch (error) {
      Object.assign(state, previous);
      try { window.dockPanel?.refresh?.(state); applyUiMetrics(); }
      catch (restoreError) { console.error("[Settings] Runtime rollback refresh failed:", restoreError); }
      throw error;
    }
    state.settings = window.edexMonitorLayout.effective(result.settings, state.displayId);
    if (performanceCommit) {
      const profile = window.edexPerformanceProfile.effective(state.settings, state.displayId);
      modal.__performanceManager.acceptCommitted(profile);
    }
    state.themeName = result.themeName;
    if (result.displays) state.displays = result.displays;
    const warnings = result.warning ? [result.warning] : [];
    try {
      if (performanceCommit) window.edexEffects?.setPerformanceProfile?.(window.edexPerformanceProfile.effective(state.settings, state.displayId));
      setupDesktopClickThrough(state.settings.desktopMouseMode);
      if (!taskbarIntegrationEnabled && taskbarWindowTimer) {
        clearInterval(taskbarWindowTimer);
        taskbarWindowTimer = null;
      }
      if (taskbarIntegrationEnabled && state.primary) ensureLiveTaskDockVisible();
      window.edexI18n?.setLocale?.(state.settings.locale);
      applyTheme(result.theme, wallpaper);
      applyClockMetrics();
      applyRainMetrics();
      if (!skipRebuild) rebuildWorkspace();
    } catch (error) {
      console.error("[Settings] Gespeichert, aber Anzeigeaktualisierung fehlgeschlagen:", error);
      warnings.push(`Anzeigeaktualisierung fehlgeschlagen: ${error.message || error}`);
    }
    const successMessage = "Einstellungen und Desktop-Layout gespeichert";
    toast(warnings.length ? `${successMessage}. ${warnings.join(" ")}` : successMessage);
    return true;
  }
  modal.querySelector("#set-save").onclick = async () => {
    if (modal.__settingsSaving || modal.__performanceManager?.isSaving?.() || modal.querySelector(".theme-studio-in-settings")?.__bockisIsBusy?.()) return;
    if (pendingTheme()) {
      modal.__layoutPreview?.collapse?.();
      if (fieldChanged("theme")) {
        setSaveStatus(uxText("themeConflict", "Zwei Theme-Auswahlen offen. Bitte zuerst die Theme-Auswahl unter Theme & Hintergrund auf das aktive Theme zurücksetzen oder den Studio-Entwurf separat speichern."), true);
        activateSettingsSubmenu?.("background");
        return;
      }
      activateSettingsSubmenu?.("theme-library");
      setSaveStatus(uxText("themeFirst", "Theme zuerst speichern oder aktivieren. Andere Entwürfe bleiben erhalten; anschließend erneut Einstellungen speichern."), true);
      modal.querySelector('.theme-studio-in-settings [data-act="save"]')?.click();
      return;
    }
    const needsGeneral = generalDirty();
    if (needsGeneral && (runtimeSnapshot() !== openingRuntime || startupSnapshot() !== openingStartup || state.themeName !== openingTheme)) {
      const message = window.edexI18n?.t?.("settings.generalStale") || "Einstellungen wurden an anderer Stelle geändert. Entwurf bleibt offen; bitte Einstellungen neu öffnen, bevor du speicherst.";
      setSaveStatus(message, generalDirty());
      toast(message);
      return;
    }
    modal.__settingsSaving = true;
    const workspace = modal.querySelector(".settings-workspace");
    const wasInert = Boolean(workspace?.inert);
    const buttons = ["#set-save", "#set-cancel", "#set-quit"]
      .map((selector) => modal.querySelector(selector)).filter(Boolean);
    const disabled = buttons.map((button) => button.disabled);
    if (workspace) workspace.inert = true;
    buttons.forEach((button) => { button.disabled = true; });
    setSaveStatus(window.edexI18n?.t?.("settings.saving") || "Einstellungen werden gespeichert …", true);
    try {
      if (needsGeneral) {
        const performanceCommit = modal.__performanceManager?.pendingCommit?.();
        if (pendingPerformance() && !performanceCommit) throw new Error("Leistungsprofil-Entwurf nicht verfügbar");
        if (!await saveGeneralSettings(performanceCommit)) return;
        for (const [id, control] of generalControls) baseline.set(id, controlValue(control));
        openingRuntime = runtimeSnapshot(); openingStartup = startupSnapshot(); openingTheme = state.themeName;
      }
      if (pendingPerformance() && !await modal.__performanceManager.commit()) {
        throw new Error(modal.__performanceManager.lastError?.() || uxText("performanceFailed", "Leistungsprofil nicht gespeichert. Bitte erneut versuchen."));
      }
      if (pendingTheme()) {
        setSaveStatus(uxText("themeFirst", "Theme zuerst speichern oder aktivieren. Andere Entwürfe bleiben erhalten; anschließend erneut Einstellungen speichern."), true);
        return;
      }
      closeSettings(true);
    } catch (error) {
      console.error("[Settings] Speichern fehlgeschlagen:", error);
      const detail = String(error?.message || error)
        .replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, "");
      const message = window.edexI18n?.t?.("settings.saveFailed", { error: detail })
        || `Einstellungen konnten nicht vollständig gespeichert oder angewendet werden: ${detail}`;
      setSaveStatus(message, true);
      toast(message);
    } finally {
      modal.__settingsSaving = false;
      if (workspace) workspace.inert = wasInert;
      buttons.forEach((button, index) => { button.disabled = disabled[index]; });
      smartStatus();
    }
  };
}

function settingsNavigationTree(includeOther = false) {
  const originalNavigationTree = [
    { id: "overview", label: "Übersicht", icon: "⌂", children: [{ id: "overview", label: "Control Center", panel: "overview", key: "overview" }] },
    { id: "general", label: "Allgemein", icon: "⚙", children: [
      { id: "language", label: "Sprache", panel: "language" },
      { id: "interface", label: "Bedienoberfläche", panel: "interface", key: "interface" },
      { id: "shortcuts", label: "Tastenkürzel", panel: "shortcuts", key: "shortcuts" },
      { id: "startup", label: "Start & Updates", panel: "startup" }
    ] },
    { id: "display", label: "Anzeige & Monitore", icon: "▣", children: [
      { id: "display-info", label: "Auflösung & Skalierung", panel: "display-info", key: "displayInfo" }
    ] },
    { id: "zones", label: "Layout & Zonen", icon: "▦", children: [
      { id: "layout", label: "Layout-Modus", panel: "layout", key: "layoutMode" },
      { id: "scale-zone", label: "Skalierzone", panel: "scale-zone", key: "scaleZone" },
      { id: "edge-zone", label: "Randzone", panel: "edge-zone", key: "edgeZone" },
      { id: "grid", label: "Raster & Hintergrundraster", panel: "grid", key: "grid" },
      { id: "live-grid", label: "Live Grid & Positionierung", panel: "live-grid", key: "liveGrid" }
    ] },
    { id: "modules", label: "Panels & Dock", icon: "▦", children: [
      { id: "panels", label: "Panel-Einstellungen", panel: "panels" },
      { id: "dock", label: "Dock", panel: "dock", key: "dock" }
    ] },
    { id: "presets", label: "Presets", icon: "▤", children: [
      { id: "presets", label: "Presets", panel: "presets" },
      { id: "packs", label: "Pakete", panel: "packs", key: "packs" }
    ] },
    { id: "studio", label: "Theme Studio", icon: "◉", children: [
      { id: "background", label: "Theme & Hintergrund", panel: "background" },
      { id: "theme-library", label: "Theme-Bibliothek", panel: "studio", section: "edex", anchor: "theme-library" },
      { id: "studio-colors", label: "eDEX-Farben", panel: "studio", section: "edex", anchor: "edex-colors" },
      { id: "studio-panels", label: "Fenster & Panels", panel: "studio", section: "edex", anchor: "panel-design" }
    ] },
    { id: "integrations", label: "Integrationen", icon: "◇", children: [
      { id: "connect", label: "Touch Portal Connect", panel: "connect", key: "connect" },
      { id: "extensions", label: "Rainmeter", panel: "extensions", key: "rainmeter" }
    ] },
    { id: "windows", label: "Windows-Integration", icon: "▣", children: [
      { id: "windows-style", label: "Windows Style", panel: "studio", section: "windows", anchor: "windows-style-overview" },
      { id: "windows-sync", label: "Windows-Synchronisierung", panel: "windows-sync" }
    ] },
    { id: "system", label: "System & Sicherheit", icon: "⛨", children: [
      { id: "performance", label: "Leistung & Diagnose", panel: "performance", key: "performance" },
      { id: "profiles", label: "Profile & Wiederherstellung", panel: "studio", section: "profiles", anchor: "profiles" },
      { id: "other", label: "Weitere Einstellungen", panel: "other", key: "other" }
    ] },
    { id: "help", label: "Hilfe & Einführung", icon: "?", children: [
      { id: "tours", label: "Touren & Hilfe", panel: "tours" }
    ] }
  ];
  // Keep an explicit catch-all visible only when an unclassified control exists.
  if (!includeOther) originalNavigationTree.find(c => c.id === "system").children.pop();
  const groupPages = id => originalNavigationTree.find(c => c.id === id).children;
  return [
    {id:"general", label:"Allgemein", icon:"⚙", children:[...groupPages("overview"),...groupPages("general"),...groupPages("display")]},
    {id:"zones", label:"Arbeitsfläche", icon:"▦", children:groupPages("zones")},
    {id:"modules", label:"Panels & Dock", icon:"▣", children:groupPages("modules")},
    {id:"studio", label:"Design", icon:"◉", children:groupPages("studio")},
    {id:"system", label:"System", icon:"◇", children:[...groupPages("windows"),...groupPages("integrations"),...groupPages("system").filter(c=>c.id!=="profiles")]},
    {id:"presets", label:"Verwaltung", icon:"▤", children:[...groupPages("presets"),...groupPages("system").filter(c=>c.id==="profiles"),...groupPages("help")]}
  ];
}

function settingsNavigationKey(child) {
  return child.key ? `settings.nav.${child.key}` : ({"language":"settings.nav.language","presets":"settings.nav.presets","startup":"settings.nav.startup","tours":"settings.nav.tours","layout":"settings.nav.layout","background":"settings.nav.background","panels":"settings.nav.panels","extensions":"settings.nav.extensions","theme-library":"settings.nav.library","studio-colors":"settings.nav.colors","studio-panels":"settings.nav.design","windows-style":"settings.nav.windowsStyle","windows-sync":"settings.nav.sync","profiles":"settings.nav.profiles"})[child.id];
}

function rebuildWorkspace() {
  state.layout = window.edexMonitorLayout.normalizeLayout(state.layout, state.settings);
  buildLayout();
  updateDisplayChip();
  renderPathCards();
  if (state.scan) renderStats();
  loadDesktopListing().then(() => arrangeDesktop());
  bindTerminal();
  window.edexI18n?.translatePage?.();
  const settingsModal = document.getElementById("settingsEditor")?.closest?.(".settings-modal");
  settingsModal?.__layoutPreview?.refresh();
  settingsModal?.__presetThumbnail?.refresh();
}

function receivedPanelBox(widget) {
  return findEmptyBox(window.edexMonitorLayout.normalizeBox({
    ...(widget.data?.box || {}),
    x: widget.x ?? PANEL_META[widget.id].box?.x ?? 2,
    y: widget.y ?? PANEL_META[widget.id].box?.y ?? 4,
    w: widget.w ?? PANEL_META[widget.id].box?.w ?? 16,
    h: widget.h ?? PANEL_META[widget.id].box?.h ?? 14,
    gx: widget.gx,
    gy: widget.gy,
    gw: widget.gw,
    gh: widget.gh
  }, state.settings), { panelId: widget.id });
}

let panelSetupTransferInProgress = false;
const pendingPanelSetupTransfers = new Map();
async function receivePanelSetupTransfer(widget, transferId = "") {
  if (widget?.type !== "panel" || !widget.id || widget.id === "dock" || widget.id === "status" || !PANEL_META[widget.id]) {
    return { ok: false, message: window.edexI18n?.t?.("panelSetup.invalidTransfer") || "Ungültiges Panel für die Übertragung." };
  }
  if (!panelEnabled(widget.id)) return { ok: false, message: "Dieser Panel-Typ ist deaktiviert." };
  if (state.layout[widget.id]) {
    return { ok: false, message: window.edexI18n?.t?.("panelSetup.alreadyExists") || "Dieses Panel ist auf diesem Bildschirm bereits vorhanden." };
  }
  if (panelSetupTransferInProgress) {
    return { ok: false, message: window.edexI18n?.t?.("panelSetup.transferBusy") || "Der Zielbildschirm verarbeitet bereits eine Panel-Übertragung. Bitte erneut versuchen." };
  }
  panelSetupTransferInProgress = true;
  try {
    try {
      state.layout[widget.id] = receivedPanelBox(widget);
      const requested = widget.data?.liveGridPoint;
      let position;
      if (requested && Number.isFinite(requested.x) && Number.isFinite(requested.y)) {
        const workspace = document.getElementById("workspace");
        const ws = workspaceRect();
        const g = gridSize();
        const min = liveGridMin(widget.id, g);
        const proposed = widget.data.liveGridSize;
        const size = Number.isFinite(proposed?.w) && Number.isFinite(proposed?.h) && proposed.w > 0 && proposed.h > 0
          ? proposed : pxFromBox(state.layout[widget.id]);
        const candidates = workspace ? window.edexLiveGrid.plan({
          ws, central: centralZoneRect(), g, edge: window.edexMonitorLayout.edgeAvailable(state.settings),
          protectedZone: state.settings.windowZoneEnabled !== false, size, min, fit: true,
          occupied: liveGridOccupied(widget.id, workspace)
        }) : [];
        position = window.edexLiveGrid.nearestMonitorTarget(candidates, ws, requested);
        if (position) {
          state.layout[widget.id].zone = position.zone;
          state.layout[widget.id].liveGridSide = position.side;
          delete state.layout[widget.id].previousEdgePosition;
        }
      } else {
        position = findPanelZonePosition({ dataset: { panelId: widget.id } });
      }
      if (!position) {
        delete state.layout[widget.id];
        return { ok: false, message: window.edexI18n?.t?.("panelSetup.targetNoSpace") || "Auf dem Zielbildschirm ist nicht genügend Platz für das Panel." };
      }
      applyBoxPx(state.layout[widget.id], position.x, position.y, position.w, position.h);
      if (await persistLayout() !== true) throw new Error("Ziellayout konnte nicht gespeichert werden.");
      if (transferId) pendingPanelSetupTransfers.set(String(transferId), widget.id);
      if (widget.data?.liveGridUndo) {
        liveGridMonitorUndo.set(widget.id, { ...widget.data.liveGridUndo, geometry: liveGridGeometry(state.layout[widget.id]) });
      }
    } catch (error) {
      delete state.layout[widget.id];
      return { ok: false, uncertain: true, message: error?.message || window.edexI18n?.t?.("panelSetup.targetSaveFailed") || "Panel auf dem Zielbildschirm konnte nicht gespeichert werden." };
    }
    try {
      rebuildWorkspace();
      const title = window.edexI18n?.translateDynamic?.(PANEL_META[widget.id].title) || PANEL_META[widget.id].title;
      toast(window.edexI18n?.t?.("panelSetup.received", { name: title }) || `Panel „${title}“ übernommen.`);
    } catch (error) {
      console.error("Transferred panel was saved, but the target display could not be refreshed:", error);
      return { ok: true, warning: window.edexI18n?.t?.("panelSetup.refreshFailed") || "Panel gespeichert, aber die Anzeige konnte nicht aktualisiert werden." };
    }
    return { ok: true };
  } finally {
    panelSetupTransferInProgress = false;
  }
}

window.edex?.onCancelWidgetTransfer?.(async (transferId) => {
  const id = String(transferId || "");
  const panelId = pendingPanelSetupTransfers.get(id);
  if (!panelId) return;
  pendingPanelSetupTransfers.delete(id);
  liveGridMonitorUndo.delete(panelId);
  if (!state.layout[panelId]) return;
  try {
    delete state.layout[panelId];
    await persistLayout();
    rebuildWorkspace();
  } catch (error) {
    console.error("Could not roll back the transferred panel on the target display:", error);
    toast(window.edexI18n?.t?.("panelSetup.transferWarning") || "Bitte das Panel auf beiden Bildschirmen prüfen.");
  }
});
window.edex?.onCompleteWidgetTransfer?.((transferId) => {
  pendingPanelSetupTransfers.delete(String(transferId || ""));
});
window.edex?.onRecoverWidgetTransfer?.(async (transferId, panelId) => {
  const id = String(transferId || "");
  const panel = String(panelId || "");
  let ok = false;
  try {
    if (panel && state.layout[panel]) {
      delete state.layout[panel];
      await persistLayout();
      rebuildWorkspace();
    }
    pendingPanelSetupTransfers.delete(id);
    ok = true;
  } catch (error) {
    console.error("Could not recover an interrupted panel transfer:", error);
  }
  await window.edex.recoverWidgetTransferResult?.(id, ok);
});

function receiveWidget(widget) {
  if (!widget?.type) return;

  if (widget.type === "panel" && widget.id && widget.id !== "status" && PANEL_META[widget.id] && panelEnabled(widget.id)) {
    if (widget.id === "dock") {
      setDockEnabled(true);
      return;
    }
    if (state.layout[widget.id]) {
      toast("此顯示器已有該插件");
      return;
    }
    state.layout[widget.id] = receivedPanelBox(widget);
    persistLayout();
    rebuildWorkspace();
    toast(`已接收面板「${PANEL_META[widget.id].title}」`);
    return;
  }

  if (widget.type === "path") {
    const id = widget.id || `p${Date.now()}`;
    if (!state.pathCards.some((c) => c.id === id)) {
      state.pathCards.push(findEmptyBox({
        id,
        path: widget.data?.path || state.bootstrap.root,
        x: widget.x ?? 20,
        y: widget.y ?? 16,
        w: widget.w ?? 46,
        h: widget.h ?? 52,
        gx: widget.gx,
        gy: widget.gy,
        gw: widget.gw,
        gh: widget.gh,
        iconView: widget.data?.iconView === "list" ? "list" : "grid"
        ,fixedDisplayId: widget.data?.fixedDisplayId ?? null
      }, { pathId: id }));
    } else {
      const card = state.pathCards.find((c) => c.id === id);
      Object.assign(card, findEmptyBox({
        ...card,
        path: widget.data?.path || card.path,
        x: widget.x ?? card.x,
        y: widget.y ?? card.y,
        w: widget.w ?? card.w,
        h: widget.h ?? card.h,
        gx: widget.gx ?? card.gx,
        gy: widget.gy ?? card.gy,
        gw: widget.gw ?? card.gw,
        gh: widget.gh ?? card.gh
        ,fixedDisplayId: widget.data?.fixedDisplayId ?? card.fixedDisplayId ?? null
      }, { pathId: id }));
    }
    if (!state.activePathId) state.activePathId = id;
    persistLayout();
    renderPathCards();
    const card = state.pathCards.find((c) => c.id === id);
    scanCard(card);
    toast("Ordner-Panel übernommen");
    return;
  }

  if (widget.type === "desktop") {
    if (!state.primary) {
      toast("系統桌面僅能顯示在主顯示器");
      return;
    }
    state.desktopEnabled = true;
    state.desktopStage = findEmptyBox({
      ...(state.desktopStage || defaultDesktop()),
      x: widget.x ?? state.desktopStage?.x,
      y: widget.y ?? state.desktopStage?.y,
      w: widget.w ?? state.desktopStage?.w ?? DEFAULT_DESKTOP_PRIMARY.w,
      h: widget.h ?? state.desktopStage?.h ?? DEFAULT_DESKTOP_PRIMARY.h,
      gx: widget.gx,
      gy: widget.gy,
      gw: widget.gw,
      gh: widget.gh
    }, { desktop: true });
    persistLayout();
    rebuildWorkspace();
    toast("已接收桌面容器");
  }
}

async function runOrganize() {
  const root = state.bootstrap?.desktop;
  if (!root) {
    toast("找不到系統桌面路徑");
    return;
  }
  const migrate = Boolean(state.settings?.migrateFiles);
  state.busy = true;
  setText("st_mode", migrate ? "整理中" : "篩選中");
  try {
    const scan = await window.edex.scan(root);
    state.scan = scan;
    await refreshPlan();
    renderStats();
    if (!migrate) {
      state.desktopGrouped = true;
      state.desktopFilter = "all";
      persistLayout();
      await loadDesktopListing();
      arrangeDesktop();
      log("Anzeige nach Ordnern, Symbolen und Dateiformaten gefiltert (Dateien nicht verschoben)");
      toast("已按格式大類篩選顯示，檔案仍在系統桌面");
      return;
    }
    if (!state.plan?.count) {
      toast("沒有需要遷移的項目");
      return;
    }
    const confirmText = `將在系統桌面建立分類／副檔名資料夾並遷移 ${state.plan.count} 個項目。確定？`;
    const organizeMessage = window.edexI18n?.translateDynamic?.(confirmText) || confirmText;
    if (!await ((window.edexDialog || window).confirm(organizeMessage))) {
      return;
    }
    const result = await window.edex.organize(scan, { includeFolders: state.includeFolders });
    log(`已遷移 ${result.moved} 個項目到分類資料夾`);
    toast(`已遷移 ${result.moved} 個項目`);
    await doScan();
  } catch (err) {
    toast(err.message);
    log(`執行失敗：${err.message}`);
  } finally {
    state.busy = false;
    setText("st_mode", "待命");
  }
}

async function revealActionPanel(id) {
  if (!panelEnabled(id)) return openSettings("panels");
  if (id === "dock") return dockEnabled() ? openSettings("dock") : addPanel(id);
  const previous = state.layout[id];
  if (!previous) return addPanel(id);
  if (previous.minimized) {
    const restored = { ...previous, minimized: false };
    state.layout[id] = restored;
    try {
      if (!await persistLayout()) throw new Error(window.edexI18n.t("actionPalette.failed"));
    } catch (error) {
      if (state.layout[id] === restored) state.layout[id] = previous;
      throw error;
    }
    rebuildWorkspace();
  }
  const card = document.getElementById("card_" + id);
  if (!card) return;
  card.style.zIndex = String(++state.zTop);
  if (!card.hasAttribute("tabindex")) card.tabIndex = -1;
  const target = id === "filesearch" && document.getElementById("fs_query");
  (target || card).focus({ preventScroll: true });
  card.animate?.([{ outline: "2px solid currentColor" }, { outline: "2px solid transparent" }], 850);
}

function paletteActions(t) {
  const entries = [];
  const installed = window.edexPacks?.data.installed || [];
  const owners = new Map(installed.flatMap(pack => pack.items.map(item => [item.id, pack.name])));
  const add = (kind, title, keywords, run, id) => {
    const category = t(kind, kind);
    const detail = [category, owners.get(id)].filter(Boolean).join(" · ");
    entries.push({ actionId: kind + ":" + id, title, detail, keywords: detail + " " + keywords, run });
  };
  const change = run => async () => {
    if (document.getElementById("settingsEditor")) return toast(t("closeSettings"));
    const result = await run();
    if (result?.warning) toast(result.warning);
  };
  const aliases = {
    "windows-style": "Windhawk Startmenü Start menu Explorer taskbar Vorschau Windows-Styling",
    performance: "Hardware CPU performance Hintergrundprozesse",
    presets: "Layout workspace Monitor Vorschau Vorlagen",
    connect: "Plugin API Stream Deck Touch Portal Berechtigungen",
    shortcuts: "Shortcuts Hotkeys Tastenkombinationen Tastenbelegung",
    packs: "Paketverwaltung packages updates",
    background: "wallpaper Hintergrundbild"
  };
  for (const group of settingsNavigationTree()) {
    for (const page of group.children) {
      const title = window.edexI18n?.t?.(settingsNavigationKey(page)) || page.label;
      add("settings", title, [group.label, page.label, page.id, aliases[page.id]].join(" "), () => openSettings(page.id), page.id);
    }
  }
  add("settings", window.edexI18n?.t?.("packs.storage") || "Speicherverwaltung", "storage cache bereinigen Speicherplatz", () => {
    openSettings("packs");
    document.getElementById("settingsEditor")?.closest(".settings-modal")?.__packManager?.showStorage();
  }, "storage");
  for (const [id, meta] of Object.entries(PANEL_META)) {
    if (id === "status" || REMOVED_PANELS.has(id) || !panelEnabled(id)) continue;
    add("panel", panelDisplayTitle(id), id + " " + meta.title + (id === "media" ? " YouTube Mixer Audio Lautstärke" : ""), change(() => revealActionPanel(id)), id);
  }
  for (const id of state.themes) {
    add("theme", window.edexPacks?.label(id) || id, id, change(() => window.edex.themeStudioActivate(id)), id);
  }
  for (const {id, label, pack} of state.wallpapers) {
    const title = pack ? label : window.edexI18n?.t?.("settings.design.wallpaper." + id) || label;
    add("wallpaper", title, "wallpaper " + label + " " + id,
      change(() => window.edex.saveSettings({ selectWallpaper: id })), id);
  }
  for (const pack of installed) {
    add("package", pack.name, [pack.id, pack.type, ...pack.items.map(item => item.label)].join(" "), () => {
      openSettings("packs");
      document.getElementById("settingsEditor")?.closest(".settings-modal")?.__packManager?.selectInstalled(pack.id);
    }, pack.id);
  }
  for (const id of Object.keys(panelLayoutTemplates)) {
    add("templates", panelLayoutTemplateTitle(id), id, () => openPanelLayoutTemplate(id), id);
  }
  return entries;
}

function actionPaletteRank(entries, query) {
  const normalize = value => String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const search = normalize(query).trim();
  if (!search) return entries;
  const terms = search.split(/\s+/);
  return entries
    .map(entry => {
      const title = normalize(entry.title);
      const full = `${title} ${normalize(entry.keywords || "")}`;
      const rank = terms.every(term => full.includes(term)) ? (title.startsWith(search) ? 2 : title.includes(search) ? 1 : 0) : -1;
      return { entry, rank };
    })
    .filter(item => item.rank >= 0)
    .sort((a, b) => b.rank - a.rank)
    .map(item => item.entry);
}

function shortcutActions() {
  const t = key => window.edexI18n.t("actionPalette." + key);
  return [
    { actionId:"settings", title: t("settings"), run: () => openSettings() },
    { actionId:"palette", title: t("title"), run: openActionPalette },
    { actionId:"files", title: t("files", "Dateisuche öffnen"), keywords: "Schnellsuche files search", run: () => {
      if (document.getElementById("settingsEditor")) return toast(t("closeSettings"));
      return revealActionPanel("filesearch");
    } },
    { actionId:"add", title: t("add", "Container hinzufügen"), keywords: "Panels Widgets picker", run: () => openAddPicker() },
    ...paletteActions(t),
    ...(state.settings.presets || []).map(preset => ({
      actionId: "preset:" + preset.name, title: preset.name, detail: t("presets"), keywords: t("presets", "Presets und Vorlagen"), run: () => {
        openSettings("presets");
        const select = document.getElementById("set-preset");
        if (!select) return;
        select.value = preset.name;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }))
  ];
}

function openActionPalette() {
  const alreadyOpen = document.getElementById("action-palette");
  if (alreadyOpen) { alreadyOpen.querySelector("input").focus(); return; }
  if (document.querySelector("dialog[open]") || liveGridSession) return;
  window.edexRendererPanels?.closeCardMenus?.();
  const t = (key, fallback) => window.edexI18n?.t?.(`actionPalette.${key}`) || fallback;
  const entries = shortcutActions().filter(entry => entry.actionId !== "palette");
  const previous = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.id = "action-palette";
  dialog.className = "edex-themed-dialog action-palette";
  dialog.setAttribute("aria-label", t("title", "Aktionssuche"));
  const heading = document.createElement("h2");
  heading.textContent = t("title", "Aktionssuche");
  const input = document.createElement("input");
  input.type = "search";
  input.placeholder = t("placeholder", "Aktion, Vorlage oder Einstellung suchen …");
  input.setAttribute("aria-label", input.placeholder);
  const list = document.createElement("div");
  list.className = "action-palette-list";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = t("close", "Schließen");
  close.onclick = () => dialog.close();
  dialog.append(heading, input, list, status, close);
  let rows = [];
  let active = 0;
  let operation = null;
  function select(index) {
    active = index;
    rows.forEach((row, i) => row.classList.toggle("is-active", i === active));
    rows[active]?.scrollIntoView?.({ block: "nearest" });
  }
  function render() {
    const matches = actionPaletteRank(entries, input.value);
    list.replaceChildren();
    rows = matches.map(entry => {
      const row = document.createElement("button");
      row.type = "button";
      row.textContent = entry.title;
      if (entry.detail) {
        const detail = document.createElement("small");
        detail.textContent = entry.detail;
        row.append(detail);
      }
      row.onclick = () => { operation = entry.run; dialog.close(); };
      list.append(row);
      return row;
    });
    status.textContent = rows.length ? "" : t("empty", "Keine passenden Aktionen.");
    select(0);
  }
  input.addEventListener("input", render);
  input.addEventListener("keydown", event => {
    if (event.isComposing || !rows.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select((active + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      rows[active]?.click();
    }
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    document.dispatchEvent(new Event("edex:dialog-change"));
    if (previous?.isConnected) previous.focus({ preventScroll: true });
    if (operation) Promise.resolve().then(operation).catch(error => toast(error?.message || t("failed")));
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  document.dispatchEvent(new Event("edex:dialog-change"));
  render();
  input.focus();
}

window.addEventListener("keydown", event => {
  if (event.target?.closest?.("[data-shortcut-capture]") || !state.settings || liveGridSession ||
      document.querySelector("dialog[open]")) return;
  const keys = window.edexShortcuts;
  const actionId = keys.resolve(event, state.settings.keyboardShortcuts || keys.defaults);
  if (!actionId) return;
  if (actionId !== "settings" && actionId !== "palette" && document.querySelector(".modal_popup")) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.repeat) return;
  if (actionId === "settings") return openSettings();
  if (actionId === "palette") return openActionPalette();
  const entry = shortcutActions().find(item => item.actionId === actionId);
  if (!entry) return toast(window.edexI18n.t("shortcuts.unavailable"));
  Promise.resolve().then(entry.run).catch(error => toast(error?.message || window.edexI18n.t("actionPalette.failed")));
}, true);

(async function start() {
  bindUiErrorLogging();
  logUiAction("ui.start", "Renderer gestartet");
  state.bootstrap = await window.edex.bootstrap();
  window.edexPackManager?.register(state.bootstrap.contentPacks, panelLayoutTemplates);
  window.edex.onContentPacksUpdated?.(({data,themes})=>{
    window.edexPackManager.register(data,panelLayoutTemplates);
    state.bootstrap.contentPacks=data;
    state.bootstrap.wallpapers=state.wallpapers=window.edexBackgroundDesigns.allWallpapers();
    state.bootstrap.themes=themes;
    updateAvailableThemes(themes);
    document.getElementById("settingsEditor")?.closest(".settings-modal")?.__refreshPacks?.();
  });
  const fileTags = await window.edex.getFileTags();
  if (!Array.isArray(fileTags) || fileTags.some((tag) =>
    !tag || typeof tag.id !== "string" || typeof tag.label !== "string" || typeof tag.color !== "string"
  )) {
    throw new Error("Datei-Markierungen konnten nicht geladen werden");
  }
  MACOS_TAGS = fileTags;
  state.settings = state.bootstrap.settings || {};
  window.edexHardwareDashboard?.configure?.(state.settings.hardwareDashboard);
  try {
    state.windowsColors = await window.edex.getWindowsColors?.();
  } catch {
    state.windowsColors = null;
  }
  window.edexI18n?.setLocale?.(state.settings.locale || "de");
  state.displays = state.bootstrap.displays || [];
  state.displayId = state.bootstrap.displayId ?? window.edex.displayId;
  state.displayIndex = state.bootstrap.displayIndex ?? window.edex.displayIndex ?? 0;
  state.primary = Boolean(state.bootstrap.primary ?? window.edex.isPrimary);
  if (state.primary) {
    const desktopCustomization = await window.edexDesktopCustomizations.init();
    if (Array.isArray(desktopCustomization?.favorites)) state.settings.desktopFavorites = desktopCustomization.favorites;
  }
  window.edex.onShutdownRequested?.(() => { if (state.primary) openPowerMenu(); });
  state.bounds = state.bootstrap.bounds || {
    x: 0,
    y: 0,
    width: window.edex.launchWidth || window.innerWidth,
    height: window.edex.launchHeight || window.innerHeight
  };
  state.scaleFactor = state.bootstrap.scaleFactor || window.edex.launchScale || 1;
  state.physicalSize = state.bootstrap.physicalSize || null;
  state.appVersion = state.bootstrap.appVersion || "";
  state.themes = state.bootstrap.themes || [];
  window.edex.onThemesUpdated?.(updateAvailableThemes);
  state.wallpapers = state.bootstrap.wallpapers || [];
  state.themeName = state.bootstrap.themeName || "tron";
  state.includeFolders = Boolean(state.settings.includeFolders);
  let startupTheme = state.bootstrap.theme;
  state.settings = window.edexMonitorLayout.effective(state.settings, state.displayId);
  window.edexEffects?.setPerformanceProfile?.(window.edexPerformanceProfile?.effective(state.settings, state.displayId));
  // Prefer per-display layout; migrate legacy global layout onto primary once.
  let saved = state.bootstrap.displayLayout;
  if (!saved && !state.settings.presetLayoutRevision && state.primary && (state.settings.layout || state.settings.pathCards)) {
    saved = {
      layout: state.settings.layout,
      desktopStage: state.settings.desktopStage,
      pathCards: state.settings.pathCards,
      iconPositions: state.settings.iconPositions,
      iconView: state.settings.iconView
    };
  }
  state.preservePresetGeometry = saved?.preservePresetGeometry === true;
  state.presetTaskDockFixed = state.preservePresetGeometry && saved?.presetTaskDockFixed !== false;
  state.displayUiScale = Number.isFinite(Number(saved?.uiScale))
    ? Math.max(0.4, Math.min(1.5, Number(saved.uiScale)))
    : Math.max(0.4, Math.min(1.5, Number(state.settings.uiScale) || 1));

  state.iconView = (saved?.iconView || state.settings.iconView) === "list" ? "list" : "grid";
  state.desktopSymbolStyle = normalizeDesktopSymbolStyle(saved?.desktopSymbolStyle);
  state.desktopIconScale = Math.max(0.6, Math.min(2, Number(saved?.desktopIconScale) || Number(state.settings.desktopIconScale) || 1));
  state.desktopFontScale = Math.max(0.7, Math.min(1.8, Number(saved?.desktopFontScale) || Number(state.settings.desktopFontScale) || 1));
  state.iconPositions = saved?.iconPositions || {};
  if (state.settings?.layoutMode !== "4k" && state.settings?.layoutMode !== "2k") {
    state.settings = { ...state.settings, layoutMode: defaultLayoutMode() };
  }
  applyTheme(startupTheme, state.settings.wallpaper || "grid");

  try {
    const fitted = await window.edex.refitDisplay();
    if (fitted?.bounds) {
      state.bounds = fitted.bounds;
      state.scaleFactor = fitted.scaleFactor || state.scaleFactor;
      state.physicalSize = fitted.physicalSize || state.physicalSize;
    }
  } catch {
    // Keep launch bounds if refit is unavailable.
  }
  applyUiMetrics();
  await migrateWindowZoneToRaster();

  if (await boot()) return;

  state.layout = {};
  const savedLayout = saved?.layout || null;
  state.displayDockEnabled = typeof saved?.dockEnabled === "boolean"
    ? saved.dockEnabled
    : savedLayout ? Boolean(savedLayout.dock) : state.primary && state.settings?.dockEnabled !== false;
  state.displayDockSettings = {
    position: saved?.dockPosition === "top" ? "top" : String(saved?.dockPosition || state.settings?.dockPosition || "bottom"),
    width: Number(saved?.dockWidth) || Number(state.settings?.dockWidth) || 720,
    height: Number(saved?.dockHeight) || Number(state.settings?.dockHeight) || 72,
    frameStyle: ["rounded", "trapezoid", "rect"].includes(saved?.dockFrameStyle)
      ? saved.dockFrameStyle
      : (state.settings?.dockFrameStyle || "rounded")
  };

  if (savedLayout) {
    // Trust saved layout exactly — missing keys mean the user closed those panels.
    state.layout = {};
    Object.keys(savedLayout).forEach((key) => {
      if (key === "status" || REMOVED_PANELS.has(key)) return;
      if (!PANEL_META[key]) return;
      state.layout[key] = { ...(PANEL_META[key].box || {}), ...savedLayout[key] };
    });
  }

  // A new display is planned once, after refit and raster migration.
  const adaptive = !saved ? planAdaptiveStart() : null;
  if (adaptive) {
    state.layout = adaptive.layout;
    if (dockEnabled()) state.layout.dock = { ...PANEL_META.dock.box, locked: true };
    state.preservePresetGeometry = true;
    state.presetTaskDockFixed = true;
  } else if (!state.preservePresetGeometry) syncDockLayout(dockEnabled(), false);
  state.layout = window.edexMonitorLayout.normalizeLayout(state.layout, state.settings);

  // Drop retired panels from memory + disk so they cannot reappear.
  let strippedRemoved = false;
  for (const key of REMOVED_PANELS) {
    if (state.layout[key]) {
      delete state.layout[key];
      strippedRemoved = true;
    }
  }
  if (strippedRemoved || Object.keys(savedLayout || {}).some((k) => REMOVED_PANELS.has(k))) {
    queueMicrotask(async () => {
      await persistLayout();
      await purgePanelFromSavedLayouts([...REMOVED_PANELS]);
    });
  }

  state.desktopStage = saved?.desktopStage
    ? { ...defaultDesktop(), ...saved.desktopStage }
    : adaptive?.desktopStage || defaultDesktop();
  if (saved?.desktopBg && !state.desktopStage.bg) state.desktopStage.bg = saved.desktopBg;
  // 系統桌面 only on the primary monitor — force off on secondaries and persist.
  if (!state.primary) {
    if (saved && saved.desktopEnabled !== false) {
      queueMicrotask(() => persistLayout());
    }
    state.desktopEnabled = false;
  } else {
    state.desktopEnabled = adaptive ? Boolean(adaptive.desktopStage) : saved?.desktopEnabled !== false;
  }
  state.desktopLocked = Boolean(saved?.desktopLocked);
  state.desktopGrouped = Boolean(saved?.desktopGrouped);
  const savedFavorites = Array.isArray(saved?.desktopFavorites)
    ? saved.desktopFavorites
    : [];
  const hasGlobalFavorites = Array.isArray(state.settings?.desktopFavorites);
  const globalFavorites = hasGlobalFavorites ? state.settings.desktopFavorites : [];
  state.desktopFavorites = [...new Set(
    (hasGlobalFavorites ? globalFavorites : savedFavorites)
      .map((path) => String(path || "").trim())
      .filter(Boolean)
  )];
  if (state.primary && !hasGlobalFavorites && savedFavorites.length) {
    queueMicrotask(() => window.edex.saveSettings({ desktopFavorites: state.desktopFavorites }));
  }
  state.desktopFilter = saved?.desktopFilter || "all";
  state.desktopTabId = saved?.desktopTabId || "classify";
  state.desktopFolderTabs = Array.isArray(saved?.desktopFolderTabs)
    ? saved.desktopFolderTabs
      .filter((tab) => tab?.id && tab?.path)
      .map((tab) => ({
        id: String(tab.id),
        path: String(tab.path),
        name: String(tab.name || folderTabTitle(tab.path)),
        listing: null
      }))
    : [];
  if (
    state.desktopTabId !== "classify"
    && !(state.desktopFolderTabs || []).some((tab) => tab.id === state.desktopTabId)
  ) {
    state.desktopTabId = "classify";
  }

  if (Array.isArray(saved?.pathCards) && saved.pathCards.length) {
    state.pathCards = saved.pathCards
      .filter((card) => card?.path && card.id !== "desktop")
      .map((card) => {
        const tabs = Array.isArray(card.tabs)
          ? card.tabs.filter((tab) => tab?.id && tab?.path).map((tab) => ({
            id: String(tab.id),
            path: String(tab.path),
            name: String(tab.name || ""),
            iconView: tab.iconView === "list" ? "list" : "grid",
            listing: null,
            scan: null,
            listingError: ""
          }))
          : [];
        return {
          ...card,
          name: String(card.name || ""),
          tabs,
          activeTabId: String(card.activeTabId || tabs[0]?.id || `${card.id}:root`)
        };
      });
  } else {
    state.pathCards = [];
  }
  state.pathCards.forEach((card) => {
    ensurePathTabs(card);
    const active = card.tabs.find((tab) => tab.id === card.activeTabId) || card.tabs[0];
    card.activeTabId = active.id;
    card.path = active.path;
    card.name = active.name || card.name;
  });
  state.activePathId = state.pathCards[0]?.id || null;

  if (!state.preservePresetGeometry) snapAllLayoutToGrid();
  const savedLayoutChanged = !state.preservePresetGeometry && normalizeSavedLayout();
  if (savedLayoutChanged) {
    queueMicrotask(() => persistLayout());
  }
  buildLayout();
  bindTerminal();
  if (adaptive) {
    try { await persistLayout(); } catch (error) { logUiAction("layout.first_start.save_failed", String(error.message || error)); }
  }
  window.edexI18n?.translatePage?.();
  setText("info_user", state.bootstrap.username);
  setText("info_host", state.bootstrap.hostname);
  updateDisplayChip();
  renderPathCards();
  if (state.preservePresetGeometry && saved) {
    const viewport = { width: workspaceRect().width, height: workspaceRect().height, grid: gridSize() };
    const changedViewport = saved.presetViewport && Object.keys(viewport).some(key => viewport[key] !== saved.presetViewport[key]);
    const differences = [];
    const check = (id, box, actual, el, shouldShow = !box.minimized) => {
      const fields = ["gx", "gy", "gw", "gh", "zone", "minimized", "locked"];
      const stateMismatch = !actual || fields.some(key => (box[key] ?? null) !== (actual[key] ?? null));
      const expected = boxToPx(box);
      const rendered = el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null;
      const renderMismatch = shouldShow !== Boolean(el) || (shouldShow && Object.keys(expected).some(key => Math.abs(expected[key] - rendered[key]) > 1));
      if (stateMismatch || renderMismatch) differences.push({ id, stateMismatch, expected, rendered });
    };
    for (const [id, box] of Object.entries(saved.layout || {})) {
      if (id === "dock" || id === "status" || !PANEL_META[id] || REMOVED_PANELS.has(id)) continue;
      check(id, box, state.layout[id], document.getElementById(`card_${id}`));
    }
    for (const card of saved.pathCards || []) {
      check(`path:${card.id}`, card, state.pathCards.find(item => item.id === card.id), document.getElementById(`path_${card.id}`));
    }
    if (state.primary && saved.desktopEnabled !== false && saved.desktopStage) {
      check("desktop", saved.desktopStage, state.desktopStage, document.getElementById("card_desktop"));
    }
    logUiAction("preset.restore.geometry", "Preset-Layout nach Aufbau geprüft", { displayId: state.displayId, changedViewport: Boolean(changedViewport), differences });
    if (changedViewport) toast("Preset: Bildschirmgröße oder Raster geändert. Positionen bitte im Live Grid prüfen.");
    else if (differences.length) toast("Preset: Layout-Abweichungen im Protokoll prüfen.");
  }
  if (state.primary && window.edexDesktopCustomizations.loadError) toast(window.edexDesktopCustomizations.loadError);

  window.edex.onDisplaysChanged((payload) => {
    if (Array.isArray(payload)) {
      state.displays = payload;
    } else {
      state.displays = payload.displays || state.displays;
      if (payload.presetDisplaySources) state.bootstrap.presetDisplaySources = payload.presetDisplaySources;
      if (payload.bounds) state.bounds = payload.bounds;
      if (payload.scaleFactor) state.scaleFactor = payload.scaleFactor;
      if (payload.displayId != null) state.displayId = payload.displayId;
      if (payload.index != null) state.displayIndex = payload.index;
      if (payload.physicalSize) state.physicalSize = payload.physicalSize;
    }
    applyUiMetrics();
    document.getElementById("settingsEditor")?.closest(".settings-modal")?.__layoutPreview?.refresh();
    document.getElementById("settingsEditor")?.closest(".settings-modal")?.__presetThumbnail?.refresh();
    updateDisplayChip();
  });

  const handleUpdateCheckResult = (result) => {
    state.updateResult = result;
    syncUpdateControls();
    const status = document.querySelector("#set-update-status");
    if (status) status.textContent = updateResultText(result);
  };
  const handleUpdateAvailable = (result) => {
    if (!result.installable) {
      toast(updateResultText(result));
    } else if (result.source === "manual") {
      toast(`${updateResultText(result)} (aktuell ${result.currentVersion})`);
    } else if (state.primary) {
      promptUpdateInstall(result);
    }
  };
  let receivedUpdateResult = false;
  window.edex.onUpdateCheckResult?.((result) => {
    receivedUpdateResult = true;
    handleUpdateCheckResult(result);
  });
  window.edex.onUpdateAvailable?.(handleUpdateAvailable);
  Promise.resolve(window.edex.getUpdateResult?.()).then((result) => {
    if (!result || receivedUpdateResult) return;
    handleUpdateCheckResult(result);
    if (result.updateAvailable) handleUpdateAvailable(result);
  }).catch((error) => {
    console.error("Startup update result could not be loaded:", error);
  });
  window.edex.onUpdateInstallProgress?.((progress) => {
    showUpdateProgress(progress);
    const status = document.querySelector("#set-update-status");
    if (status && progress?.phase === "error") status.textContent = updateText("failed", `Update fehlgeschlagen: ${progress.error}`, { error: progress.error });
    else if (status && progress?.phase === "download") status.textContent = updateText("downloading", `Update wird heruntergeladen … ${progress.percent} %`, { percent: progress.percent });
  });

  window.edex.onThemePreview?.((theme) => {
    applyTheme(theme, state.settings.wallpaper || "grid", { preview: true });
    applyTerminalTheme(theme);
  });
  window.edex.onThemePreviewReset?.(() => {
    if (state.theme) {
      applyTheme(state.theme, state.settings.wallpaper || "grid");
      applyTerminalTheme(state.theme);
    }
  });

  window.edex.onOpenMonitorSettings?.(page => openSettings(typeof page === "string" ? page : ""));
  window.edex.onSettingsUpdated((payload) => {
    if (payload.panelPreferencesChanged) {
      applyPanelPreferences(payload.settings);
      return;
    }
    document.getElementById?.("settingsEditor")?.closest?.(".settings-modal")?.__layoutPreview?.stopProjection?.();
    if (payload.presetApplied) { location.reload(); return; }
    const previousSettings = state.settings;
    const prevGrid = gridSize();
    const prevGridSetting = settingsGridSize();
    const prevClock = clockScale();
    const prevMode = layoutMode();
    const prevUi = displayUiScale();
    const previousThemeName = state.themeName;
    const previousLocale = state.settings.locale || "de";
    state.settings = window.edexMonitorLayout.effective(payload.settings || state.settings, state.displayId);
    window.edexEffects?.setPerformanceProfile?.(window.edexPerformanceProfile?.effective(state.settings, state.displayId));
    if (previousSettings.desktopMouseMode !== state.settings.desktopMouseMode) setupDesktopClickThrough(state.settings.desktopMouseMode);
    if (JSON.stringify(previousSettings.hardwareDashboard) !== JSON.stringify(state.settings.hardwareDashboard))
      window.edexHardwareDashboard?.configure?.(state.settings.hardwareDashboard);
    window.edexI18n?.setLocale?.(state.settings.locale || "de");
    state.themeName = payload.themeName || state.themeName;
    if (payload.themeSelectionCommitted || state.themeName !== previousThemeName) {
      const select = document.querySelector("#set-theme");
      if (select && state.themes.includes(state.themeName)) {
        const settingsModal = select.closest?.(".settings-modal");
        if (settingsModal?.__syncGeneralTheme) settingsModal.__syncGeneralTheme(state.themeName, payload.themeSelectionCommitted === true);
        else select.value = state.themeName;
      }
    }
    if (payload.displays) state.displays = payload.displays;
    if (previousSettings.ramGaugeMode !== state.settings.ramGaugeMode) {
      const mode = ramGaugeMode();
      document.documentElement.dataset.ramGaugeMode = mode;
      document.querySelectorAll("[data-ram-gauge]").forEach((button) => {
        button.classList.toggle("on", button.dataset.ramGauge === mode);
      });
      window.edexEffects?.refreshMem?.().catch((error) => console.error("RAM display refresh failed:", error));
    }
    if (["taskDockAutoGrow", "taskDockMaxWidth", "taskDockTileSize", "taskDockShowLabels"]
      .some((key) => previousSettings[key] !== state.settings[key])) {
      const host = document.querySelector("[data-task-dock-items]");
      if (host) applyTaskDockSizing(host);
    }
    if (previousSettings.weatherLocation !== state.settings.weatherLocation) {
      const weather = document.querySelector(".weather-root");
      const input = weather?.querySelector("[data-weather-location]");
      if (input && input.value.trim() === String(previousSettings.weatherLocation || "Berlin")) {
        input.value = String(state.settings.weatherLocation || "Berlin");
        weather.querySelector("[data-weather-refresh]")?.click();
      }
    }
    if (payload.theme) {
      applyTheme(payload.theme, state.settings.wallpaper || "grid");
      applyTerminalTheme(payload.theme);
    }
    else applyUiMetrics();
    applyClockMetrics();
    applyRainMetrics();
    updateDisplayChip();
    renderClock();
    if (previousLocale !== (state.settings.locale || "de")) {
      rebuildWorkspace();
    } else if (
      settingsGridSize() !== prevGridSetting
      || gridSize() !== prevGrid
      || layoutMode() !== prevMode
      || displayUiScale() !== prevUi
      || previousSettings.windowZoneEnabled !== state.settings.windowZoneEnabled
      || previousSettings.edgeZoneEnabled !== state.settings.edgeZoneEnabled
      || JSON.stringify(previousSettings.windowZoneMargins) !== JSON.stringify(state.settings.windowZoneMargins)
    ) {
      state.preservePresetGeometry = false;
      state.presetTaskDockFixed = false;
      state.layout = window.edexMonitorLayout.normalizeLayout(state.layout, state.settings);
      snapAllLayoutToGrid();
      rebuildWorkspace();
    } else if (clockScale() !== prevClock) {
      applyClockMetrics();
      renderClock();
    }
    document.getElementById?.("settingsEditor")?.closest(".settings-modal")?.__presetThumbnail?.refresh();
  });

  window.edex.onReceiveWidget((widget, transferId) => {
    if (!transferId) {
      receiveWidget(widget);
      return;
    }
    const received = widget?.type === "native-grid-window" ? receiveNativeGridWindow(widget) : receivePanelSetupTransfer(widget, transferId);
    received.then(
      (result) => window.edex.sendWidgetTransferReceipt(transferId, result),
      (error) => window.edex.sendWidgetTransferReceipt(transferId, { ok: false, uncertain: true, message: error.message || String(error) })
    );
  });
  setupDesktopClickThrough(state.settings.desktopMouseMode);
  bindDesktopIconClicks();

  window.addEventListener("resize", () => {
    applyUiMetrics();
    document.getElementById("settingsEditor")?.closest(".settings-modal")?.__layoutPreview?.refresh();
    document.getElementById("settingsEditor")?.closest(".settings-modal")?.__presetThumbnail?.refresh();
    updateDisplayChip();
  });

  await loadDesktopListing();
  await arrangeDesktop();
  await doScan();
  if (state.primary) {
    const release = await Promise.resolve(window.edex.getReleaseChoice?.()).catch(() => null);
    if (release?.pending && await runReleaseChoice(release)) return;
  }
  if (state.primary && state.settings.releaseOnboarding?.tourPending && state.settings.releaseOnboarding.version === state.appVersion && state.settings.firstRun?.completed !== false) {
    window.edexFirstRun?.showTour?.({
      updateVersion: state.appVersion,
      openSettings: destination => openSettings(destination),
      onClose: () => window.edex.saveSettings({updateTourCompleted:state.appVersion}).then(result => {
        if (result?.settings) state.settings = result.settings;
      }).catch(error => toast(error.message || String(error)))
    });
  } else if (state.primary && state.settings.firstRun?.completed === false) {
    window.edexFirstRun?.open({
      state, previewTheme: applyTheme,
      launchTour: () => window.edexFirstRun?.showTour?.({
        openSettings: (destination) => openSettings(destination),
        onClose: () => savePanelTourState({
          ...(state.settings?.panelTours || {seen: {}, disabled: {}, commonSeen: false}),
          desktopSeen: true
        }).catch((error) => toast(error.message || String(error)))
      })
    });
  }
})();
