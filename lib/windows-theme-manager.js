const FEATURES = Object.freeze({
  accentColor: Object.freeze({
    label: "Windows-Akzentfarbe",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\DWM", name: "AccentColor", value: "accent" },
      { key: "HKCU\\Software\\Microsoft\\Windows\\DWM", name: "ColorizationColor", value: "colorizationAccent" },
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent", name: "AccentColorMenu", value: "accent" },
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent", name: "StartColorMenu", value: "accent" },
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent", name: "AccentPalette", value: "accentPalette", type: "REG_BINARY" }
    ])
  }),
  appsDarkMode: Object.freeze({
    label: "Dunkler Modus für Apps",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", name: "AppsUseLightTheme", value: 0 }
    ])
  }),
  systemDarkMode: Object.freeze({
    label: "Dunkler Windows-Modus",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", name: "SystemUsesLightTheme", value: 0 }
    ])
  }),
  startTaskbarAccent: Object.freeze({
    label: "Akzentfarbe auf Startmenü und Taskleiste",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", name: "ColorPrevalence", value: 1 }
    ])
  }),
  windowTitleAccent: Object.freeze({
    label: "Akzentfarbe auf Fenstertiteln",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\DWM", name: "ColorPrevalence", value: 1 }
    ])
  }),
  transparencyEffects: Object.freeze({
    label: "Windows-Transparenzeffekte",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", name: "EnableTransparency", value: 1 }
    ])
  }),
  taskbarAlignment: Object.freeze({
    label: "Taskleisten-Ausrichtung",
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced", name: "TaskbarAl", value: "taskbarAlignment" }
    ])
  }),
  taskbarSize: Object.freeze({
    label: "Taskleisten-Größe",
    experimental: true,
    values: Object.freeze([
      { key: "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced", name: "TaskbarSi", value: "taskbarSize" }
    ])
  })
});

function windowsThemeCapabilities(platform, release) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(release || ""));
  const build = match ? Number(match[3]) : null;
  const features = Object.fromEntries(Object.keys(FEATURES).map((id) => {
    let status = "available";
    let verification = "registry-readback-only";
    if (platform !== "win32") status = "unsupported-platform";
    else if (id === "taskbarAlignment" || id === "taskbarSize") {
      if (build === null) status = "unknown-build";
      else if (build < 22000) status = "requires-windows-11";
      else if (id === "taskbarSize") status = "experimental";
    }
    return [id, { status, verification }];
  }));
  return { build, features };
}

function normalizeFeatures(value, legacyMode = "off") {
  const source = value && typeof value === "object" ? value : {};
  const legacyTaskbarAccent = source.taskbarWindowAccent === true;
  const legacy = legacyMode === "strong"
    ? { accentColor: true, startTaskbarAccent: true, windowTitleAccent: true, appsDarkMode: true, systemDarkMode: true }
    : legacyMode === "subtle"
      ? { accentColor: true, startTaskbarAccent: true, windowTitleAccent: true, appsDarkMode: false, systemDarkMode: false }
      : {};
  return Object.fromEntries(
    Object.keys(FEATURES).map((id) => {
      const isAccentSwitch = id === "startTaskbarAccent" || id === "windowTitleAccent";
      const fallback = isAccentSwitch && Object.prototype.hasOwnProperty.call(source, "taskbarWindowAccent")
        ? legacyTaskbarAccent
        : legacy[id] === true;
      return [id, source[id] === undefined ? fallback : source[id] === true];
    })
  );
}

function normalizeTaskbarAlignment(value) {
  return value === "left" ? "left" : "center";
}

function normalizeTaskbarSize(value) {
  return ["small", "medium", "large"].includes(value) ? value : "medium";
}

function normalizeWindowsOptions(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    taskbarAlignment: normalizeTaskbarAlignment(source.windowsTaskbarAlignment),
    taskbarSize: normalizeTaskbarSize(source.windowsTaskbarSize)
  };
}

function windowsAccentDword(rgb = {}) {
  const red = Math.max(0, Math.min(255, Number(rgb.r) || 0));
  const green = Math.max(0, Math.min(255, Number(rgb.g) || 0));
  const blue = Math.max(0, Math.min(255, Number(rgb.b) || 0));
  return (0xff000000 | (blue << 16) | (green << 8) | red) >>> 0;
}

function windowsColorizationDword(rgb = {}) {
  const red = Math.max(0, Math.min(255, Number(rgb.r) || 0));
  const green = Math.max(0, Math.min(255, Number(rgb.g) || 0));
  const blue = Math.max(0, Math.min(255, Number(rgb.b) || 0));
  return (0xff000000 | (red << 16) | (green << 8) | blue) >>> 0;
}

function windowsAccentPalette(rgb = {}) {
  const red = Math.max(0, Math.min(255, Number(rgb.r) || 0));
  const green = Math.max(0, Math.min(255, Number(rgb.g) || 0));
  const blue = Math.max(0, Math.min(255, Number(rgb.b) || 0));
  const shades = [
    [1.35, 1.35, 1.35],
    [1.15, 1.15, 1.15],
    [1, 1, 1],
    [0.85, 0.85, 0.85],
    [0.7, 0.7, 0.7],
    [0.55, 0.55, 0.55],
    [0.4, 0.4, 0.4],
    [0.7, 0.55, 0.4]
  ];
  return shades.flatMap(([redScale, greenScale, blueScale]) => [
    Math.round(blue * blueScale),
    Math.round(green * greenScale),
    Math.round(red * redScale),
    0
  ].map((value) => Math.max(0, Math.min(255, value))));
}

module.exports = {
  FEATURES,
  windowsThemeCapabilities,
  normalizeFeatures,
  normalizeWindowsOptions,
  windowsAccentDword,
  windowsColorizationDword,
  windowsAccentPalette
};
