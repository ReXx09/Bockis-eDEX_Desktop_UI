"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const { normalizeTheme } = require("./theme-studio-store");
const { writeJsonAtomically } = require("./windows-theme-registry");
const { WINDHAWK_BETA_VERSION } = require("./windows-style-integration");

const MODS = Object.freeze({
  "windows-11-taskbar-styler": "1.11.2",
  "windows-11-start-menu-styler": "1.8",
  "windows-11-file-explorer-styler": "1.7.2"
});
const MOD_IDS = Object.keys(MODS);
const MAX_INDEX = 4096;
const CONTROL_KEY = /^controlStyles\[(0|[1-9]\d*)\]\..+$/;
const OWNED_KEY = /^controlStyles\[(0|[1-9]\d*)\]\.(?:target|styles\[(0|[1-9]\d*)\])$/;

// The simple editor only manages colors in BOCKIS-owned, appended control styles.
// Users keep all existing Windhawk presets, rules, and mod installation settings.
const HEX = /^#[0-9a-fA-F]{6}$/;
function normalizeSimplePreferences(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const result = {};
  for (const id of MOD_IDS) {
    const raw = source[id] || {};
    if (raw.mode !== undefined && !["theme", "custom"].includes(raw.mode)) throw new Error("Unbekannter Windhawk-Farbmodus.");
    const mode = raw.mode === "custom" ? "custom" : "theme";
    const colors = {};
    for (const key of ["accent", "background", "text"]) {
      const candidate = raw[key] === undefined ? { accent: "#41d9ff", background: "#000000", text: "#ffffff" }[key] : raw[key];
      if (typeof candidate !== "string" || !HEX.test(candidate)) throw new Error("Windhawk-Farben müssen sechsstellige HEX-Werte sein.");
      colors[key] = candidate.toLowerCase();
    }
    result[id] = { mode, ...colors };
  }
  return result;
}

function preferencesPath(stateFile) { return `${stateFile}.simple.json`; }
function readPreferences(stateFile) {
  const file = preferencesPath(stateFile);
  return normalizeSimplePreferences(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});
}

function luminance(hex) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function readableBackground(text, preferred) {
  if (contrastRatio(text, preferred) >= 4.5) return preferred;
  return contrastRatio(text, "#000000") >= contrastRatio(text, "#ffffff") ? "#000000" : "#ffffff";
}

function mixColors(from, to, amount) {
  return "#" + [1, 3, 5].map(index => {
    const base = parseInt(from.slice(index, index + 2), 16);
    const color = parseInt(to.slice(index, index + 2), 16);
    return Math.round(base + (color - base) * amount).toString(16).padStart(2, "0");
  }).join("");
}

function tintedBackground(background, accent, text, amount) {
  const tint = mixColors(background, accent, amount);
  const readable = readableBackground(text, tint);
  return readable === tint ? tint : mixColors(background, readable, amount);
}

function stylesForTheme(theme, preferences = {}) {
  const colors = normalizeTheme(theme).colors;
  const accent = `#${[colors.r, colors.g, colors.b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  const pref = normalizeSimplePreferences(preferences);
  const palette = (id, defaultBackground) => {
    const choice = pref[id];
    const foreground = choice.mode === "custom" ? choice.text : colors.text;
    const preferred = choice.mode === "custom" ? choice.background : defaultBackground;
    const background = readableBackground(foreground, preferred);
    const highlight = choice.mode === "custom" ? choice.accent : accent;
    return {
      text: foreground,
      background,
      accent: highlight,
      surface: tintedBackground(background, highlight, foreground, 0.12),
      hover: tintedBackground(background, highlight, foreground, 0.23),
      selected: tintedBackground(background, highlight, foreground, 0.34),
      fallback: background !== preferred
    };
  };
  const taskbar = palette("windows-11-taskbar-styler", colors.black);
  const start = palette("windows-11-start-menu-styler", colors.light_black);
  const explorer = palette("windows-11-file-explorer-styler", colors.light_black);
  const startHighlight = [start.background, start.surface, start.hover, start.selected]
    .every(color => contrastRatio(start.accent, color) >= 3) ? start.accent : start.text;
  const startItemStates = [
    `Background=${start.surface}`, `Background@Normal=${start.surface}`,
    `Background@PointerOver=${start.hover}`, `Background@Pressed=${start.selected}`,
    `BorderBrush@PointerOver=${startHighlight}`, `BorderBrush@Pressed=${startHighlight}`,
    "BorderThickness@PointerOver=1", "BorderThickness@Pressed=1"
  ];
  const startSelection = [
    `Background@Selected=${start.selected}`, `Background@SelectedPointerOver=${start.hover}`,
    `Background@SelectedPressed=${start.selected}`, `BorderBrush@Selected=${startHighlight}`,
    "BorderThickness@Selected=1"
  ];
  const startSearch = ["StartMenu.SearchBoxToggleButton", "StartDocked.SearchBoxToggleButton"];
  const startPower = "StartDocked.NavigationPaneButton#PowerButton";
  const startPowerGlyph = `${startPower} > Grid > ContentPresenter > Grid > FontIcon`;
  const startGridItem = " > Border > ScrollViewer > Border > Grid > ScrollContentPresenter > ItemsPresenter > ItemsWrapGrid > GridViewItem";
  const taskButtonStates = [
    `Background@InactivePointerOver=${taskbar.hover}`, `Background@InactivePressed=${taskbar.selected}`,
    `Background@ActiveNormal=${taskbar.surface}`, `Background@ActivePointerOver=${taskbar.hover}`,
    `Background@ActivePressed=${taskbar.selected}`,
    `BorderBrush@InactivePointerOver=${taskbar.accent}`, "BorderThickness@InactivePointerOver=1",
    `BorderBrush@ActiveNormal=${taskbar.accent}`, "BorderThickness@ActiveNormal=1",
    `BorderBrush@ActivePointerOver=${taskbar.accent}`, "BorderThickness@ActivePointerOver=1"
  ];
  const explorerPage = [
    `Background=${explorer.background}`,
    `RequestedTheme=${contrastRatio("#ffffff", explorer.background) > contrastRatio("#000000", explorer.background) ? 2 : 1}`
  ];
  return {
    contrastFallback: taskbar.fallback || start.fallback || explorer.fallback,
    styles: {
      "windows-11-taskbar-styler": [
        {
          target: "Taskbar.TaskbarFrame > Grid#RootGrid > Taskbar.TaskbarBackground > Grid > Rectangle#BackgroundFill",
          styles: [`Fill=${taskbar.background}`]
        },
        { target: "Rectangle#BackgroundStroke", styles: [`Fill=${taskbar.accent}`] },
        {
          target: "Grid#IconPanel@RunningIndicatorStates > Rectangle#RunningIndicator, Taskbar.TaskListLabeledButtonPanel@RunningIndicatorStates > Rectangle#RunningIndicator",
          styles: [`Fill=${taskbar.accent}`]
        },
        {
          target: "TextBlock#LabelControl, TextBlock#TimeInnerTextBlock, TextBlock#DateInnerTextBlock, SystemTray.AdaptiveTextBlock#Base > TextBlock#InnerTextBlock, SystemTray.AdaptiveTextBlock#LanguageInnerTextBlock > TextBlock#InnerTextBlock, TextBlock#BatteryTextBlock, TextBlock#SearchBoxTextBlock",
          styles: [`Foreground=${taskbar.text}`]
        },
        {
          target: "SearchUx.SearchUI.SearchButtonRootGrid#SearchBoxButtonRootPanel@CommonStates > Grid > Border#BackgroundElement, SearchUx.SearchUI.SearchButtonRootGrid#SearchBoxButtonRootPanel@CommonStates > Border#BackgroundElement",
          styles: [`Background=${taskbar.surface}`, ...taskButtonStates]
        },
        {
          target: "Border#SearchPillBackgroundElement",
          styles: [`Background=${taskbar.surface}`, `BorderBrush=${taskbar.accent}`, "BorderThickness=1"]
        },
        {
          target: "Grid#IconPanel@CommonStates > Border#BackgroundElement, Taskbar.TaskListLabeledButtonPanel@CommonStates > Border#BackgroundElement",
          styles: [...taskButtonStates, `Background@MultiWindowActive=${taskbar.surface}`,
            `Background@MultiWindowPointerOver=${taskbar.hover}`, `Background@MultiWindowPressed=${taskbar.selected}`]
        },
        {
          target: "Taskbar.TaskListButtonPanel@CommonStates > Grid > Border#BackgroundElement, Taskbar.TaskListButtonPanel@CommonStates > Border#BackgroundElement",
          styles: taskButtonStates
        },
        {
          target: "SystemTray.OmniButton > Grid@CommonStates > Border#BackgroundBorder",
          styles: [`Background@PointerOver=${taskbar.hover}`, `Background@Pressed=${taskbar.selected}`,
            `Background@Checked=${taskbar.surface}`, `Background@CheckedPointerOver=${taskbar.hover}`,
            `Background@CheckedPressed=${taskbar.selected}`]
        }
      ],
      "windows-11-start-menu-styler": [
        {
          target: "Grid#MainMenu > Border#AcrylicBorder, Grid#RootContent > Border#AcrylicBorder",
          styles: [`Background=${start.background}`, `BorderBrush=${start.accent}`, "BorderThickness=1"]
        },
        { target: "Border#AcrylicOverlay", styles: ["Visibility=Collapsed"] },
        { target: "Border#AppBorder, Border#AccentAppBorder", styles: [`Background=${start.background}`, `BorderBrush=${start.accent}`, "BorderThickness=1"] },
        { target: "Border#LayerBorder, Border#AccentLayerBorder", styles: ["Visibility=Collapsed"] },
        { target: "TextBlock", styles: [`Foreground=${start.text}`] },
        {
          target: "Grid#CompanionRoot > Border#AcrylicBorder",
          styles: [`Background=${start.surface}`, `BorderBrush=${start.accent}`, "BorderThickness=1"]
        },
        {
          target: "Border#ContentBorder@CommonStates > Grid > Border#BackgroundBorder",
          styles: [`Background@Normal=${start.surface}`, `Background@PointerOver=${start.hover}`,
            `Background@Pressed=${start.selected}`, `BorderBrush@PointerOver=${start.accent}`,
            `BorderBrush@Pressed=${start.accent}`, "BorderThickness@PointerOver=1", "BorderThickness@Pressed=1"]
        },
        {
          target: "StartMenu.CategoryControl > Grid#RootGrid > Border, StartMenu.ExpandedFolderList > Grid > Border, StartMenu.FolderModal > Grid > Border",
          styles: [`Background=${start.surface}`, `BorderBrush=${start.accent}`, "BorderThickness=1"]
        },
        {
          target: "StartMenu.SearchBoxToggleButton > Grid@CommonStates > Border#BorderElement, StartDocked.SearchBoxToggleButton > Grid@CommonStates > Border#BorderElement",
          styles: [`Background=${start.surface}`, `BorderBrush=${start.accent}`, "BorderThickness=1",
            `Background@PointerOver=${start.hover}`, `Background@Pressed=${start.selected}`,
            `Background@Checked=${start.selected}`, `Background@CheckedPointerOver=${start.hover}`,
            `Background@CheckedPressed=${start.selected}`]
        },
        {
          target: "Border#TaskbarSearchBackground",
          styles: [`Background=${start.surface}`, `BorderBrush=${start.accent}`, "BorderThickness=1"]
        },
        {
          target: "Cortana.UI.Views.CortanaRichSearchBox#SearchTextBox, TextBlock#PlaceholderTextContentPresenter",
          styles: [`Foreground=${start.text}`]
        },
        {
          target: "Border#ContentBorder@CommonStates > Grid#DroppedFlickerWorkaroundWrapper > Border#BackgroundBorder, Grid#ContentBorder@CommonStates > Border#BorderBackground",
          styles: [...startItemStates, ...startSelection]
        },
        {
          target: "StartDocked.AllAppsGridListViewItem > Grid@CommonStates > Border#BackgroundBorder, StartDocked.AppListViewItem > Grid@CommonStates > Border#BackgroundBorder",
          styles: [...startItemStates, ...startSelection]
        },
        {
          target: `Button#LogoContainer > Grid@CommonStates > Border, ${startPower} > Grid@CommonStates > Border#BackgroundBorder`,
          styles: startItemStates
        },
        {
          target: "StartMenu.PinnedListTile > Grid#Root > Grid#DisplayNameAndDownloadIconContainer > TextBlock#DisplayName, StartMenu.PinnedListCollapsedFolder > Grid#Root > TextBlock#DisplayName",
          styles: [`Foreground=${start.text}`]
        },
        {
          target: startSearch.flatMap(control => [
            `${control} > Grid > Image#SearchIconOn`, `${control} > Grid > Image#SearchIconOff`
          ]).join(", "),
          styles: ["Visibility=Collapsed"]
        },
        {
          target: startSearch.map(control => `${control} > Grid > FontIcon#SearchGlyph`).join(", "),
          styles: ["Visibility=Visible", `Foreground=${startHighlight}`]
        },
        {
          target: [
            ...startSearch.map(control => `${control} > Grid > FontIcon#SearchGlyph > Grid > TextBlock`),
            startPowerGlyph, `${startPowerGlyph} > Grid > TextBlock`
          ].join(", "),
          styles: [`Foreground=${startHighlight}`]
        },
        {
          target: [
            `GridView#PinnedList${startGridItem}`, `GridView#RecommendedList${startGridItem}`,
            "ListView#RecommendedList > Border > ScrollViewer > Border > Grid > ScrollContentPresenter > ItemsPresenter > ItemsStackPanel > ListViewItem",
            "StartDocked.AllAppsGridListViewItem", "StartDocked.AppListViewItem", "Button#LogoContainer",
            "Microsoft.UI.Xaml.Controls.DropDownButton#ViewSelectionButton",
            "Windows.UI.Xaml.Controls.Primitives.ToggleButton#ShowHideCompanion",
            ...startSearch, startPower
          ].join(", "),
          styles: ["UseSystemFocusVisuals=True", `FocusVisualPrimaryBrush=${startHighlight}`,
            "FocusVisualPrimaryThickness=2", `FocusVisualSecondaryBrush=${start.background}`]
        }
      ],
      "windows-11-file-explorer-styler": [
        { target: "Grid#NavigationBarControlGrid", styles: [`Background=${explorer.background}`] },
        { target: "FileExplorerExtensions.CommandBarControl_Wave1 > Grid, Grid#CommandBarControlRootGrid, CommandBar#FileExplorerCommandBar", styles: [`Background=${explorer.background}`] },
        { target: "TabViewItem > Grid#LayoutRoot > Canvas > Microsoft.UI.Xaml.Shapes.Path#SelectedBackgroundPath", styles: [`Fill=${explorer.surface}`] },
        { target: "ContentPresenter > StackPanel > TextBlock", styles: [`Foreground=${explorer.text}`] },
        { target: "AppBarButton", styles: [`Foreground=${explorer.text}`] },
        {
          target: "AutoSuggestBox#FileExplorerSearchBox > Grid#LayoutRoot > TextBox > Grid@CommonStates > Border#BorderElement",
          styles: [`Background=${explorer.surface}`, `BorderBrush=${explorer.accent}`, "BorderThickness=1",
            `Background@PointerOver=${explorer.hover}`, `Background@Focused=${explorer.selected}`]
        },
        {
          target: "FileExplorerExtensions.AddressBarControl > Grid#PART_LayoutRoot",
          styles: [`Background=${explorer.surface}`]
        },
        {
          target: "AutoSuggestBox#PART_AutoSuggestBox > Grid#LayoutRoot > TextBox#TextBox, AutoSuggestBox#FileExplorerSearchBox > Grid#LayoutRoot > TextBox",
          styles: [`Foreground=${explorer.text}`]
        },
        {
          target: "AutoSuggestBox#PART_AutoSuggestBox > Grid#LayoutRoot > TextBox#TextBox",
          styles: [`Background=${explorer.surface}`, `BorderBrush=${explorer.accent}`]
        },
        {
          target: "AppBarButton > Grid#Root@CommonStates > Border#AppBarButtonInnerBorder",
          styles: [`Background@PointerOver=${explorer.hover}`, `Background@Pressed=${explorer.selected}`]
        },
        {
          target: "Grid#DetailsViewControlRootGrid, Grid#HomeViewRootGrid, FileExplorerExtensions.GalleryViewControl#GalleryViewControl > Grid, FileExplorerExtensions.GalleryViewControl#GalleryViewControl > Grid > Grid#GalleryRootGrid",
          styles: explorerPage
        }
      ]
    }
  };
}

function flatStyles(rows, start) {
  const values = {};
  rows.forEach((row, offset) => {
    const prefix = `controlStyles[${start + offset}]`;
    values[`${prefix}.target`] = row.target;
    row.styles.forEach((style, index) => { values[`${prefix}.styles[${index}]`] = style; });
  });
  return values;
}

function sameMap(left, right) {
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length
    && keys.every((key) => Object.prototype.hasOwnProperty.call(right, key) && left[key] === right[key]);
}

function controlTail(settings, start) {
  const tail = {};
  for (const [key, value] of Object.entries(settings)) {
    const match = CONTROL_KEY.exec(key);
    if (match && Number(match[1]) >= start) tail[key] = value;
  }
  return tail;
}

function initialIndex(settings) {
  for (const key of Object.keys(settings)) {
    const match = CONTROL_KEY.exec(key);
    if (match && Number(match[1]) > MAX_INDEX) {
      throw new Error("Die Windhawk-Control-Styles überschreiten die unterstützte Anzahl.");
    }
  }
  let index = 0;
  while (settings[`controlStyles[${index}].target`]) {
    if (typeof settings[`controlStyles[${index}].target`] !== "string" || ++index > MAX_INDEX) {
      throw new Error("Die Windhawk-Control-Styles haben ein ungültiges Format.");
    }
  }
  for (const value of Object.values(controlTail(settings, index))) {
    if (value !== "") {
      throw new Error("Nicht leere Windhawk-Styles nach dem ersten leeren Eintrag werden nicht überschrieben.");
    }
  }
  return index;
}

function validateTail(value, start) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(([key, item]) => {
    const match = CONTROL_KEY.exec(key);
    return match && Number(match[1]) >= start && Number(match[1]) <= MAX_INDEX
      && (typeof item === "string" || typeof item === "number" || typeof item === "boolean");
  });
}

function validOwnedKeys(keys, start) {
  return Array.isArray(keys) && keys.length <= 200
    && new Set(keys).size === keys.length
    && keys.every((key) => {
      const match = typeof key === "string" && OWNED_KEY.exec(key);
      return match && Number(match[1]) >= start && Number(match[1]) <= MAX_INDEX
        && (match[2] === undefined || Number(match[2]) <= MAX_INDEX);
    });
}

function legacyOwnedKeys(record) {
  const states = [record.applied, ...(record.pending ? [record.pending] : [])];
  const keys = new Set([record.original, ...states].flatMap((state) => Object.keys(state)));
  return [...keys].filter((key) => states.some((state) =>
    Object.prototype.hasOwnProperty.call(state, key) !== Object.prototype.hasOwnProperty.call(record.original, key)
      || state[key] !== record.original[key]
  ));
}

function readState(file) {
  if (!fs.existsSync(file)) return { version: 1, enabled: false, identity: "", mods: {} };
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!state || state.version !== 1 || typeof state.enabled !== "boolean"
    || typeof state.identity !== "string" || !state.mods || typeof state.mods !== "object"
    || Array.isArray(state.mods)) {
    throw new Error("Das Windhawk-Farbbackup ist ungültig und wird nicht verwendet.");
  }
  for (const [id, record] of Object.entries(state.mods)) {
    if (!Object.prototype.hasOwnProperty.call(MODS, id) || !record
      || typeof record.scope !== "string" || !record.scope
      || !Number.isInteger(record.start) || record.start < 0
      || record.start > MAX_INDEX || !validateTail(record.original, record.start)
      || !validateTail(record.applied, record.start)
      || (record.pending !== null && !validateTail(record.pending, record.start))
      || typeof record.conflict !== "boolean") {
      throw new Error("Das Windhawk-Farbbackup enthält ungültige Mod-Einstellungen.");
    }
    if (record.owned === undefined) record.owned = legacyOwnedKeys(record);
    if (!validOwnedKeys(record.owned, record.start)) {
      throw new Error("Das Windhawk-Farbbackup enthält ungültige Mod-Einstellungen.");
    }
  }
  if ((state.enabled || Object.keys(state.mods).length) && !state.identity) {
    throw new Error("Im Windhawk-Farbbackup fehlt die Installationszuordnung.");
  }
  return state;
}

function writeState(file, state) {
  if (!state.enabled && Object.keys(state.mods).length === 0) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return;
  }
  writeJsonAtomically(file, state);
}

function parseModVersion(value) {
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(value || ""));
  return match ? [Number(match[1]), Number(match[2]), Number(match[3] || 0)] : null;
}

function supportedModVersion(value, minimum) {
  const found = parseModVersion(value);
  const required = parseModVersion(minimum);
  if (!found || found[0] !== required[0]) return false;
  for (let index = 0; index < found.length; index += 1) {
    if (found[index] !== required[index]) return found[index] > required[index];
  }
  return true;
}

function execute(executable, args, input) {
  return new Promise((resolve, reject) => {
    const child = execFile(executable, args, {
      windowsHide: true,
      encoding: "utf8",
      timeout: args.includes("install") ? 240000 : 20000,
      maxBuffer: 4 * 1024 * 1024
    }, (error, stdout, stderr) => {
      if (error) {
        let detail = String(stderr || "").trim();
        try {
          const result = JSON.parse(String(stdout || ""));
          if (result?.error?.message) detail = result.error.message;
        } catch (parseError) {
          if (!(parseError instanceof SyntaxError)) return reject(parseError);
        }
        const failure = new Error(`Windhawk-CLI fehlgeschlagen (${args.join(" ")}): ${detail || error.message}`);
        failure.exitCode = Number(error.code);
        return reject(failure);
      }
      resolve(String(stdout || "").trim());
    });
    child.stdin.on("error", (error) => {
      if (error.code !== "EPIPE" && error.code !== "ERR_STREAM_DESTROYED") reject(error);
    });
    child.stdin.end(input === undefined ? undefined : JSON.stringify(input));
  });
}

async function inspectWindhawkCli(installation, run = execute) {
  if (!installation?.executableExists) return { state: "not-installed", version: "" };
  const root = installation.installLocation;
  if (typeof root !== "string" || !path.isAbsolute(root)) return { state: "cli-missing", version: "" };
  const executable = path.join(root, "windhawk-cli.exe");
  if (!fs.existsSync(executable)) return { state: "cli-missing", version: "" };
  if (!fs.existsSync(path.join(root, "windhawk.ini"))) {
    return { state: "cli-unavailable", version: "", detail: "windhawk.ini fehlt." };
  }
  try {
    const output = await run(executable, ["--version"]);
    const version = /^windhawk-cli\s+(\S+)$/.exec(String(output).trim())?.[1];
    if (!version) return { state: "cli-unavailable", version: "", detail: "Unerwartete Antwort auf --version." };
    return { state: version === WINDHAWK_BETA_VERSION ? "ready" : "incompatible", version };
  } catch (error) {
    return { state: "cli-unavailable", version: "", detail: String(error.message || error).slice(0, 500) };
  }
}

async function betaVersion(installation, run) {
  return (await inspectWindhawkCli(installation, run)).version;
}

async function createWindhawkBetaCli(installation, { run = execute } = {}) {
  const status = await inspectWindhawkCli(installation, run);
  if (status.state !== "ready") {
    const detail = status.detail || status.version;
    const error = new Error(`Für die optionale Farbsynchronisierung wird Windhawk ${WINDHAWK_BETA_VERSION} mit CLI benötigt.${detail ? ` (${detail})` : ""}`);
    error.windhawkStatus = status;
    throw error;
  }
  const root = path.resolve(installation.installLocation);
  const executable = path.join(root, "windhawk-cli.exe");
  const identity = process.platform === "win32" ? root.toLowerCase() : root;
  async function command(args, input) {
    const output = await run(executable, ["--json", "--app-root", root, ...args], input);
    let response;
    try { response = JSON.parse(output); }
    catch (error) { throw new Error(`Ungültige JSON-Antwort der Windhawk-CLI: ${error.message}`); }
    if (response?.schemaVersion !== 1 || response.success !== true || !response.data
      || typeof response.data !== "object" || Array.isArray(response.data)) {
      throw new Error(response?.error?.message || "Unerwartete Antwort der Windhawk-CLI.");
    }
    return response.data;
  }
  async function inspect(id) {
    if (!Object.prototype.hasOwnProperty.call(MODS, id)) throw new Error("Unbekanntes Windhawk-Mod.");
    let data;
    try { data = await command(["mod", "show", id]); }
    catch (error) {
      if (error.exitCode === 4) return { id, installed: false, enabled: false, ready: false, scopeActive: false };
      throw error;
    }
    if (data.id !== id || typeof data.config?.disabled !== "boolean") throw new Error(`Ungültiger Mod-Status für ${id}.`);
    const nuked = Boolean(data.config.nuked);
    const enabled = !data.config.disabled && !nuked;
    const version = String(data.metadata?.version || "");
    const compatible = supportedModVersion(version, MODS[id]);
    let scopeActive = null;
    let scopeError = "";
    try {
      const info = await command(["mod", "user-config", "status", id]);
      if (info.id !== id || typeof info.userScope !== "string"
          || (info.userScope === "active" && (typeof info.account?.sid !== "string" || !info.account.sid))) {
        throw new Error("Unvollständige Windhawk-Antwort.");
      }
      scopeActive = info.userScope === "active";
    } catch (error) {
      scopeError = `Die Benutzerkonfiguration konnte nicht geprüft werden. ${String(error.message || error).slice(0, 400)}`;
    }
    const reason = nuked ? `Windhawk hat dieses Mod gesperrt: ${String(data.config.nuked).slice(0, 200)}` : scopeError;
    return { id, installed: true, enabled, scopeActive, compatible,
      version, nuked, reason, ready: enabled && scopeActive === true && compatible };
  }
  async function install(id) {
    if (!Object.prototype.hasOwnProperty.call(MODS, id)) throw new Error("Unbekanntes Windhawk-Mod.");
    await command(["mod", "install", id, "--disabled"]); // Install disabled until per-user scope has been verified.
  }
  async function enableUserScope(id) {
    if (!Object.prototype.hasOwnProperty.call(MODS, id)) throw new Error("Unbekanntes Windhawk-Mod.");
    await command(["--yes", "mod", "user-config", "enable", id]);
  }
  async function enableMod(id) {
    if (!Object.prototype.hasOwnProperty.call(MODS, id)) throw new Error("Unbekanntes Windhawk-Mod.");
    await command(["mod", "enable", id]);
  }
  async function show(id) {
    const data = await command(["mod", "show", id]);
    if (data.id !== id || !data.config || data.config.disabled !== false || data.config.nuked
      || !supportedModVersion(data.metadata?.version, MODS[id])) {
      throw new Error(`Das Mod ${id} muss aktiviert und mindestens Version ${MODS[id]} sein.`);
    }
  }
  async function read(id) {
    const data = await command(["mod", "settings", "get", id]);
    if (data.id !== id || !data.settings || typeof data.settings !== "object" || Array.isArray(data.settings)) {
      throw new Error(`Die Einstellungen von ${id} konnten nicht gelesen werden.`);
    }
    return data.settings;
  }
  async function scope(id) {
    const data = await command(["mod", "user-config", "status", id]);
    if (data.id !== id || data.userScope !== "active" || typeof data.account?.sid !== "string"
      || !data.account.sid) {
      throw new Error(`Für ${id} muss in Windhawk eine eigene Benutzerkonfiguration aktiv sein; globale Einstellungen bleiben unangetastet.`);
    }
    return crypto.createHash("sha256").update(data.account.sid).digest("hex");
  }
  async function set(id, values) {
    const pairs = Object.entries(values).map(([key, value]) => `${key}=${value}`);
    const data = await command(["mod", "settings", "set", id, ...pairs]);
    if (data.id !== id || !Array.isArray(data.changes)) throw new Error(`Ungültige Änderungsbestätigung für ${id}.`);
    return data.changes;
  }
  async function write(id, settings, dryRun = false) {
    const args = ["mod", "settings", "write", id, "-"];
    if (dryRun) args.push("--dry-run");
    const data = await command(args, settings);
    if (data.id !== id || !Array.isArray(data.changes) || typeof data.written !== "boolean"
      || (dryRun && data.written)) {
      throw new Error(`Ungültige Wiederherstellungsbestätigung für ${id}.`);
    }
    return data.changes;
  }
  return { identity, show, read, scope, set, write, inspect, install, enableUserScope, enableMod };
}

function createWindhawkColorSync({ stateFile, getAdapter }) {
  let queue = Promise.resolve();
  function serial(action) {
    const result = queue.then(action);
    queue = result.then(() => undefined, () => undefined);
    return result;
  }
  function status() {
    const state = readState(stateFile);
    return {
      enabled: state.enabled, pendingMods: Object.keys(state.mods), backupFile: stateFile,
      preferences: readPreferences(stateFile)
    };
  }
  function requireIdentity(state, adapter) {
    if (state.identity && state.identity !== adapter.identity) {
      throw new Error("Das Windhawk-Backup gehört zu einer anderen Installation und wird nicht angewendet.");
    }
  }
  function verifyChangeReport(record, before, expectedValues, changes) {
    const expected = Object.keys(expectedValues);
    const reported = new Map(changes.map((change) => [change.key, change]));
    const matches = changes.length === expected.length && reported.size === expected.length
      && expected.every((key) => {
        const change = reported.get(key);
        const previous = Object.prototype.hasOwnProperty.call(before, key) ? before[key] : null;
        return change && change.previousValue === previous && change.value === expectedValues[key];
      });
    if (!matches) {
      record.conflict = true;
      record.observedChanges = changes;
      throw new Error("Windhawk-Einstellungen wurden gleichzeitig geändert; die automatische Wiederherstellung wurde angehalten.");
    }
  }
  async function applyRecord(state, adapter, id, values) {
    const record = state.mods[id];
    if (record.conflict || record.pending !== null) {
      throw new Error(`Für ${id} ist ein offener Windhawk-Konflikt vorhanden.`);
    }
    const owned = Object.keys(values);
    if (!validOwnedKeys(owned, record.start)) {
      throw new Error(`Zu viele Control-Styles in ${id}.`);
    }
    if (record.owned.some(key => !Object.hasOwn(values, key))) {
      throw new Error(`Das Style-Format von ${id} hat sich geändert. Das vorhandene Backup kann wiederhergestellt werden.`);
    }
    await adapter.show(id);
    if (await adapter.scope(id) !== record.scope) {
      throw new Error(`Die Windhawk-Benutzerkonfiguration von ${id} wurde geändert.`);
    }
    const current = controlTail(await adapter.read(id), record.start);
    if (!sameMap(current, record.applied)) {
      throw new Error(`Die Windhawk-Styles von ${id} wurden außerhalb von eDEX geändert.`);
    }
    const updates = Object.fromEntries(owned.filter(key => current[key] !== values[key]).map(key => [key, values[key]]));
    if (!Object.keys(updates).length) return;
    const next = { ...record.original, ...values };
    // Persist the expanded ownership before Windhawk writes any additional slots.
    record.owned = owned;
    record.pending = next;
    writeState(stateFile, state);
    const changes = await adapter.set(id, updates);
    try {
      verifyChangeReport(record, current, updates, changes);
    } finally {
      writeState(stateFile, state);
    }
    const after = controlTail(await adapter.read(id), record.start);
    if (!sameMap(after, next)) {
      throw new Error(`Die Windhawk-Styles von ${id} wurden während der Synchronisierung geändert.`);
    }
    record.applied = next;
    record.pending = null;
    writeState(stateFile, state);
  }
  function finishRestoration(state, id, previous) {
    if (previous) state.mods[id] = previous;
    else delete state.mods[id];
    writeState(stateFile, state);
  }
  async function restoreRecords(state, adapter, ids = MOD_IDS, prior = {}) {
    requireIdentity(state, adapter);
    const failures = [];
    for (const id of ids) {
      const record = state.mods[id];
      if (!record) continue;
      const previous = prior[id];
      const target = previous?.applied ?? record.original;
      try {
        if (await adapter.scope(id) !== record.scope) {
          throw new Error("Die Windhawk-Benutzerkonfiguration wurde geändert.");
        }
        const currentSettings = await adapter.read(id);
        const current = controlTail(currentSettings, record.start);
        if (sameMap(current, target)) {
          finishRestoration(state, id, previous);
          continue;
        }
        if (record.conflict) throw new Error("Ein gleichzeitiger Änderungskonflikt muss manuell geprüft werden.");
        if (!sameMap(current, record.applied) && !(record.pending && sameMap(current, record.pending))) {
          throw new Error("Die verwalteten Styles wurden außerhalb von eDEX geändert.");
        }
        const keys = record.owned;
        const desired = { ...currentSettings };
        for (const key of keys) {
          if (Object.prototype.hasOwnProperty.call(target, key)) desired[key] = target[key];
          else delete desired[key];
        }
        record.applied = current;
        record.pending = target;
        writeState(stateFile, state);
        const changes = await adapter.write(id, desired);
        const expected = {};
        for (const key of keys) {
          const previous = Object.prototype.hasOwnProperty.call(current, key) ? current[key] : null;
          const value = Object.prototype.hasOwnProperty.call(target, key) ? target[key] : null;
          if (previous !== value) expected[key] = value;
        }
        try {
          verifyChangeReport(record, current, expected, changes);
        } finally {
          writeState(stateFile, state);
        }
        if (!sameMap(controlTail(await adapter.read(id), record.start), target)) {
          throw new Error("Die wiederhergestellten Windhawk-Styles konnten nicht bestätigt werden.");
        }
        finishRestoration(state, id, previous);
      } catch (error) {
        failures.push(`${id}: ${error.message || String(error)}`);
      }
    }
    if (failures.length) {
      throw new Error(`Windhawk-Farben konnten nicht vollständig wiederhergestellt werden. ${failures.join("; ")} Backup: ${stateFile}`);
    }
  }
  async function rollbackChanges(state, adapter, ids, prior) {
    const touched = ids.filter(id => {
      const record = state.mods[id];
      return record && (!prior[id] || record.applied !== prior[id].applied || record.pending !== prior[id].pending);
    });
    if (touched.length) await restoreRecords(state, adapter, touched, prior);
  }
  // A guided edit only takes ownership of the selected mod. Existing user rules
  // and other (not selected) Windhawk modules must remain untouched.
  function checkedModIds(ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > MOD_IDS.length ||
      new Set(ids).size !== ids.length || ids.some((id) => !MOD_IDS.includes(id))) {
      throw new Error("Bitte mindestens ein unterstütztes Windows-Element auswählen.");
    }
    return ids;
  }
  async function prepareRecords(state, adapter, styles, ids) {
    requireIdentity(state, adapter);
    const additions = ids.filter((id) => !state.mods[id]);
    if (!additions.length) return;
    const plans = {};
    for (const id of additions) {
      await adapter.show(id);
      const scope = await adapter.scope(id);
      const settings = await adapter.read(id);
      const start = initialIndex(settings);
      const owned = Object.keys(flatStyles(styles[id], start));
      if (!validOwnedKeys(owned, start)) throw new Error(`Zu viele Control-Styles in ${id}.`);
      await adapter.write(id, settings, true);
      const original = controlTail(settings, start);
      plans[id] = { start, scope, owned, original, applied: { ...original }, pending: null, conflict: false };
    }
    if (!state.identity) state.identity = adapter.identity;
    Object.assign(state.mods, plans);
    writeState(stateFile, state);
  }
  async function applyStyles(state, adapter, styles, ids) {
    await prepareRecords(state, adapter, styles, ids);
    for (const id of ids) {
      const record = state.mods[id];
      await applyRecord(state, adapter, id, flatStyles(styles[id], record.start));
    }
  }
  async function runApply(state, theme, enable, preferences = readPreferences(stateFile)) {
    const result = stylesForTheme(theme, preferences);
    const adapter = await getAdapter();
    try {
      await applyStyles(state, adapter, result.styles, MOD_IDS);
      if (enable) {
        state.enabled = true;
        writeState(stateFile, state);
      }
      return { enabled: state.enabled, contrastFallback: result.contrastFallback, settingsVerified: true, visibleEffect: "unverified" };
    } catch (error) {
      // As before: never leave a half-applied BOCKIS style transaction running.
      state.enabled = false;
      writeState(stateFile, state);
      try {
        await restoreRecords(state, adapter);
      } catch (restoreError) {
        throw new Error(`${error.message || error}; ${restoreError.message || restoreError}`);
      }
      throw error;
    }
  }
  function enable(theme) {
    return serial(async () => {
      const state = readState(stateFile);
      if (Object.keys(state.mods).length && !state.enabled) {
        throw new Error(`Ein offenes Windhawk-Backup muss zuerst wiederhergestellt werden: ${stateFile}`);
      }
      return runApply(state, theme, true);
    });
  }
  function sync(theme) {
    return serial(async () => {
      const state = readState(stateFile);
      if (!state.enabled) return { enabled: false, contrastFallback: false };
      const result = stylesForTheme(theme, readPreferences(stateFile));
      const updated = { enabled: true, contrastFallback: result.contrastFallback };
      const modsToUpdate = Object.entries(state.mods)
        .map(([id, record]) => ({ id, record, values: flatStyles(result.styles[id], record.start) }))
        .filter(({ record, values }) => record.conflict || record.pending !== null ||
          !sameMap(record.applied, { ...record.original, ...values }));
      if (!modsToUpdate.length) return updated;

      const adapter = await getAdapter();
      requireIdentity(state, adapter);
      const failures = [];
      for (const { id, record, values } of modsToUpdate) {
        const prior = { [id]: { ...record } };
        try {
          await applyRecord(state, adapter, id, values);
        } catch (error) {
          let detail = error?.message || String(error);
          try {
            await rollbackChanges(state, adapter, [id], prior);
          } catch (restoreError) {
            detail += ` · ${restoreError?.message || restoreError}`;
          }
          failures.push(`${id}: ${detail}`);
        }
      }
      if (failures.length) {
        throw new Error(`Windhawk konnte folgende Mods nicht aktualisieren.\n${failures.join("\n")}`);
      }
      return { ...updated, settingsVerified: true, visibleEffect: "unverified" };
    });
  }
  function configure(preferences, theme) {
    return serial(async () => {
      const next = normalizeSimplePreferences(preferences);
      const state = readState(stateFile);
      if (!state.enabled || MOD_IDS.some((id) => !state.mods[id])) {
        throw new Error("Aktiviere zuerst die freiwillige Windhawk-Integration und die drei erforderlichen Mods.");
      }
      const result = await runApply(state, theme, false, next);
      writeJsonAtomically(preferencesPath(stateFile), next);
      return { ...result, preferences: next };
    });
  }

  function configureSelected(preferences, theme, ids) {
    return serial(async () => {
      checkedModIds(ids);
      const state = readState(stateFile);
      if (Object.keys(state.mods).length && !state.enabled) {
        throw new Error(`Ein offenes Windhawk-Backup muss zuerst wiederhergestellt werden: ${stateFile}`);
      }
      const next = readPreferences(stateFile);
      const selected = normalizeSimplePreferences(Object.fromEntries(ids.map(id => [id, preferences?.[id]])));
      for (const id of ids) next[id] = selected[id];
      const wasEnabled = state.enabled;
      const prior = Object.fromEntries(ids.filter(id => state.mods[id]).map(id => [id, { ...state.mods[id] }]));
      const result = stylesForTheme(theme, next);
      const adapter = await getAdapter();
      try {
        await applyStyles(state, adapter, result.styles, ids);
        if (!state.enabled) {
          state.enabled = true;
          writeState(stateFile, state);
        }
        writeJsonAtomically(preferencesPath(stateFile), next);
        return {
          enabled: state.enabled, contrastFallback: result.contrastFallback, settingsVerified: true, visibleEffect: "unverified",
          preferences: next, selectedMods: ids
        };
      } catch (error) {
        try {
          if (state.enabled !== wasEnabled) {
            state.enabled = wasEnabled;
            writeState(stateFile, state);
          }
          await rollbackChanges(state, adapter, ids, prior);
        } catch (restoreError) {
          throw new Error(`${error.message || error}; ${restoreError.message || restoreError}`);
        }
        throw error;
      }
    });
  }
  function restore(disable = false) {
    return serial(async () => {
      const state = readState(stateFile);
      if (disable) {
        state.enabled = false;
        writeState(stateFile, state);
      }
      if (!Object.keys(state.mods).length) return;
      const adapter = await getAdapter();
      await restoreRecords(state, adapter);
    });
  }
  return { status, enable, sync, restore, configure, configureSelected };
}

module.exports = {
  MODS,
  betaVersion,
  inspectWindhawkCli,
  contrastRatio,
  createWindhawkBetaCli,
  createWindhawkColorSync,
  stylesForTheme,
  normalizeSimplePreferences
};
