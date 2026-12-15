(function(root, factory) {
  const api = factory(root.edexComponentVersions || { panels: {} });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.edexPanelCatalog = api;
})(typeof window !== "undefined" ? window : globalThis, (componentVersions) => {
  const removedPanels = new Set(["sysinfo", "hw", "netstat", "shortcuts"]);
  const defaultDesktopPrimary = Object.freeze({ x: 18, y: 2, w: 47, h: 78 });
  const defaultDesktopSecondary = Object.freeze({ x: 8, y: 8, w: 84, h: 84 });
  const panelMeta = {
    clock: { title: "Uhr", icon: "clock", box: { x: 1.2, y: 2, w: 16, h: 8 } },
    coderain: { title: "Code-Regen", icon: "code-rain", box: { x: 34, y: 64, w: 16, h: 22 } },
    cpu: { title: "Prozessor", icon: "cpu", box: { x: 1.2, y: 13, w: 16, h: 20 } },
    gpu: { title: "GPU", icon: "gpu", box: { x: 1.2, y: 34, w: 18, h: 20 } },
    ram: { title: "Arbeitsspeicher", icon: "ram", box: { x: 1.2, y: 34, w: 16, h: 16 } },
    toplist: { title: "Prozesse", icon: "processes", box: { x: 1.2, y: 51, w: 16, h: 18 } },
    globe: { title: "Weltansicht", icon: "world", box: { x: 82, y: 2, w: 16.5, h: 48 } },
    conninfo: { title: "Netzwerkverkehr", icon: "network", box: { x: 82, y: 52, w: 16.5, h: 23 } },
    calendar: { title: "Kalender", icon: "calendar", box: { x: 66, y: 2, w: 15, h: 38 } },
    drives: { title: "Laufwerke", icon: "drive", box: { x: 66, y: 42, w: 15, h: 38 } },
    filesearch: { title: "Schnellsuche", icon: "search", box: { x: 18, y: 82, w: 47, h: 16 } },
    terminal: { title: "Terminal", icon: "terminal", box: { x: 19, y: 42, w: 31, h: 36 } },
    weather: { title: "Wetter", icon: "weather", box: { x: 52, y: 42, w: 13, h: 28 } },
    hwinfo: { title: "Hardware-Monitor", icon: "computer", box: { x: 66, y: 44, w: 18, h: 28 } },
    cockpit: { title: "Cockpit", icon: "cockpit", box: { x: 20, y: 22, w: 38, h: 54 } },
    media: { title: "Media Center", icon: "sound", box: { x: 12, y: 12, w: 60, h: 62 } },
    discord: { title: "Discord", icon: "cloud", box: { x: 16, y: 14, w: 68, h: 70 } },
    brave: { title: "Brave Browser", icon: "brave", box: { x: 10, y: 10, w: 80, h: 78 } },
    mediaMixer: { title: "Musik-Mixer", icon: "media-mixer", box: { x: 18, y: 18, w: 64, h: 64 } },
    awake: { title: "AWAKE", icon: "settings", box: { x: 38, y: 30, w: 24, h: 30 } },
    networkProcess: { title: "Netzwerk nach Prozess", icon: "email", box: { x: 20, y: 20, w: 60, h: 58 } },
    cassette: { title: "Musikkassette", icon: "cassette", box: { x: 28, y: 28, w: 36, h: 38 } },
    ddj: { title: "DDJ-1000", icon: "ddj", box: { x: 8, y: 6, w: 84, h: 86 } },
    cpuRail: { title: "CPU-Versorgung", icon: "cpu-rail", box: { x: 20, y: 28, w: 42, h: 40 } },
    calculator: { title: "Rechner", icon: "calculator", box: { x: 40, y: 18, w: 18, h: 48 } },
    autostart: { title: "Autostart", icon: "power", box: { x: 20, y: 28, w: 42, h: 36 } },
    log: { title: "Log", icon: "log", box: { x: 52, y: 42, w: 29, h: 38 } },
    quicklaunch: { title: "Schnellstart", icon: "browser", box: { x: 20, y: 28, w: 30, h: 32 } },
    dock: { title: "Dock", icon: "dock", box: { x: 25, y: 94, w: 50, h: 6 } },
    taskdock: { title: "Task-Panel", icon: "task-panel", box: { x: 25, y: 86, w: 50, h: 7, zone: "edge" } }
  };
  for (const [id, meta] of Object.entries(panelMeta)) {
    meta.version = componentVersions.panels?.[id] || "v1.0.0";
  }
  const previewAssets = {
    hwinfo: "hwinfo.png", clock: "clock.png", ram: "ram.png", toplist: "toplist.png",
    calendar: "calendar.png", globe: "globe.png", drives: "drives.png", cpu: "cpu.png",
    terminal: "terminal.png", calculator: "calculator.png", weather: "weather.png",
    autostart: "autostart.png", conninfo: "conninfo.png", log: "log.png",
    filesearch: "filesearch.png", ddj: "ddj.png", coderain: "coderain.png",
    cockpit: "cockpit.png", cpuRail: "cpuRail.png", cassette: "cassette.png",
    quicklaunch: "quicklaunch.png", desktop: "desktop.png", taskdock: "taskdock.png"
  };
  const panelIconChoices = [
    { id: "cpu", label: "Prozessor" },
    { id: "gpu", label: "GPU" },
    { id: "processes", label: "Prozesse" },
    { id: "clock", label: "Uhr" },
    { id: "world", label: "Welt" },
    { id: "ram", label: "Arbeitsspeicher" },
    { id: "network", label: "Netzwerk" },
    { id: "drive", label: "Laufwerk" },
    { id: "directories", label: "Verzeichnisse" },
    { id: "weather", label: "Wetter" },
    { id: "folders", label: "Ordner" },
    { id: "desktop", label: "Desktop" },
    { id: "search", label: "Suche" },
    { id: "terminal", label: "Terminal" },
    { id: "sound", label: "Audio" },
    { id: "calendar", label: "Kalender" },
    { id: "editor", label: "Editor" },
    { id: "folder-clipboard", label: "Ordnerablage" },
    { id: "archive", label: "Archiv" },
    { id: "browser", label: "Browser" },
    { id: "brave", label: "Brave Browser" },
    { id: "media-mixer", label: "Musik-Mixer" },
    { id: "calculator", label: "Rechner" },
    { id: "computer", label: "Computer" },
    { id: "cloud", label: "Cloud" },
    { id: "log", label: "Log" },
    { id: "settings", label: "Einstellungen" },
    { id: "power", label: "Power" },
    { id: "email", label: "E-Mail" },
    { id: "code-rain", label: "Code-Regen" },
    { id: "cockpit", label: "Cockpit" },
    { id: "cassette", label: "Musikkassette" },
    { id: "ddj", label: "DDJ-1000" },
    { id: "cpu-rail", label: "CPU-Versorgung" },
    { id: "dock", label: "Dock" },
    { id: "task-panel", label: "Task-Panel" }
  ];
  return {
    REMOVED_PANELS: removedPanels,
    DEFAULT_DESKTOP_PRIMARY: defaultDesktopPrimary,
    DEFAULT_DESKTOP_SECONDARY: defaultDesktopSecondary,
    PANEL_META: panelMeta,
    PANEL_ICON_CHOICES: panelIconChoices,
    PANEL_ICON_IDS: new Set(panelIconChoices.map(({ id }) => id)),
    PANEL_PREVIEW_ASSETS: previewAssets
  };
});
