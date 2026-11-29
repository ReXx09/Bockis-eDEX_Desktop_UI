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

function stylesForTheme(theme, preferences = {}) {
  const colors = normalizeTheme(theme).colors;
  const accent = `#${[colors.r, colors.g, colors.b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  const pref = normalizeSimplePreferences(preferences);
  const palette = (id, defaultBackground) => {
    const choice = pref[id];
    const foreground = choice.mode === "custom" ? choice.text : colors.text;
    const background = choice.mode === "custom" ? choice.background : defaultBackground;
    return {
      text: foreground,
      background: readableBackground(foreground, background),
      accent: choice.mode === "custom" ? choice.accent : accent,
      fallback: contrastRatio(foreground, background) < 4.5
    };
  };
  const taskbar = palette("windows-11-taskbar-styler", colors.black);
  const start = palette("windows-11-start-menu-styler", colors.light_black);
  const explorer = palette("windows-11-file-explorer-styler", colors.light_black);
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
        }
      ],
      "windows-11-start-menu-styler": [
        { target: "Border#AcrylicBorder", styles: [`Background=${start.background}`, `BorderBrush=${start.accent}`, "BorderThickness=1"] },
        { target: "Border#AcrylicOverlay", styles: ["Visibility=Collapsed"] },
        { target: "Border#AppBorder, Border#AccentAppBorder", styles: [`Background=${start.background}`, `BorderBrush=${start.accent}`, "BorderThickness=1"] },
        { target: "Border#LayerBorder, Border#AccentLayerBorder", styles: ["Visibility=Collapsed"] },
        { target: "TextBlock", styles: [`Foreground=${start.text}`] }
      ],
      "windows-11-file-explorer-styler": [
        { target: "Grid#NavigationBarControlGrid", styles: [`Background=${explorer.background}`] },
        { target: "FileExplorerExtensions.CommandBarControl_Wave1 > Grid, Grid#CommandBarControlRootGrid", styles: [`Background=${explorer.background}`] },
        { target: "TabViewItem > Grid#LayoutRoot > Canvas > Microsoft.UI.Xaml.Shapes.Path#SelectedBackgroundPath", styles: [`Fill=${explorer.background}`] },
        { target: "ContentPresenter > StackPanel > TextBlock", styles: [`Foreground=${explorer.text}`] },
        { target: "AppBarButton", styles: [`Foreground=${explorer.text}`] },
        {
          target: "AutoSuggestBox#FileExplorerSearchBox > Grid#LayoutRoot > TextBox > Grid@CommonStates > Border#BorderElement",
          styles: [`Background=${explorer.background}`, `BorderBrush=${explorer.accent}`, "BorderThickness=1"]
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

async function betaVersion(installation, run = execute) {
  if (!installation?.executableExists || typeof installation.installLocation !== "string"
    || !path.isAbsolute(installation.installLocation)) return "";
  const executable = path.join(installation.installLocation, "windhawk-cli.exe");
  if (!fs.existsSync(executable) || !fs.existsSync(path.join(installation.installLocation, "windhawk.ini"))) return "";
  const output = await run(executable, ["--version"]);
  const match = /^windhawk-cli\s+(\S+)$/.exec(output);
  return match ? match[1] : "";
}

async function createWindhawkBetaCli(installation, { run = execute } = {}) {
  const version = await betaVersion(installation, run);
  if (version !== WINDHAWK_BETA_VERSION) {
    throw new Error(`Für die optionale Farbsynchronisierung wird Windhawk ${WINDHAWK_BETA_VERSION} mit CLI benötigt.`);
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
    if (data.id !== id || !data.config || typeof data.config !== "object") throw new Error(`Ungültiger Mod-Status für ${id}.`);
    const enabled = data.config.disabled === false && data.config.nuked !== true;
    const version = String(data.metadata?.version || "");
    const compatible = supportedModVersion(version, MODS[id]);
    let scopeActive = false;
    try {
      const info = await command(["mod", "user-config", "status", id]);
      scopeActive = info.id === id && info.userScope === "active" && typeof info.account?.sid === "string" && Boolean(info.account.sid);
    } catch (error) {
      throw new Error(`Der Benutzerstatus von ${id} konnte nicht ermittelt werden: ${error.message}`);
    }
    const nuked = Boolean(data.config.nuked && data.config.nuked !== false);
    const reason = nuked ? `Windhawk hat dieses Mod gesperrt: ${String(data.config.nuked).slice(0, 200)}` : "";
    return { id, installed: true, enabled: enabled && !nuked, scopeActive, compatible,
      version, nuked, reason, ready: enabled && !nuked && scopeActive && compatible };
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
  async function applyRecord(state, adapter, id, next, values) {
    const record = state.mods[id];
    if (record.conflict || record.pending !== null) {
      throw new Error(`Für ${id} ist ein offener Windhawk-Konflikt vorhanden.`);
    }
    if (await adapter.scope(id) !== record.scope) {
      throw new Error(`Die Windhawk-Benutzerkonfiguration von ${id} wurde geändert.`);
    }
    const current = controlTail(await adapter.read(id), record.start);
    if (!sameMap(current, record.applied)) {
      throw new Error(`Die Windhawk-Styles von ${id} wurden außerhalb von eDEX geändert.`);
    }
    if (sameMap(current, next)) return;
    record.pending = next;
    writeState(stateFile, state);
    const changes = await adapter.set(id, values);
    try {
      verifyChangeReport(record, current, values, changes);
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
  async function restoreRecords(state, adapter) {
    requireIdentity(state, adapter);
    const failures = [];
    for (const id of MOD_IDS) {
      const record = state.mods[id];
      if (!record) continue;
      try {
        if (await adapter.scope(id) !== record.scope) {
          throw new Error("Die Windhawk-Benutzerkonfiguration wurde geändert.");
        }
        const currentSettings = await adapter.read(id);
        const current = controlTail(currentSettings, record.start);
        if (sameMap(current, record.original)) {
          delete state.mods[id];
          writeState(stateFile, state);
          continue;
        }
        if (record.conflict) throw new Error("Ein gleichzeitiger Änderungskonflikt muss manuell geprüft werden.");
        if (!sameMap(current, record.applied) && !(record.pending && sameMap(current, record.pending))) {
          throw new Error("Die verwalteten Styles wurden außerhalb von eDEX geändert.");
        }
        const keys = record.owned;
        const desired = { ...currentSettings };
        for (const key of keys) {
          if (Object.prototype.hasOwnProperty.call(record.original, key)) desired[key] = record.original[key];
          else delete desired[key];
        }
        record.applied = current;
        record.pending = record.original;
        writeState(stateFile, state);
        const changes = await adapter.write(id, desired);
        const expected = {};
        for (const key of keys) {
          const previous = Object.prototype.hasOwnProperty.call(current, key) ? current[key] : null;
          const value = Object.prototype.hasOwnProperty.call(record.original, key) ? record.original[key] : null;
          if (previous !== value) expected[key] = value;
        }
        try {
          verifyChangeReport(record, current, expected, changes);
        } finally {
          writeState(stateFile, state);
        }
        if (!sameMap(controlTail(await adapter.read(id), record.start), record.original)) {
          throw new Error("Die wiederhergestellten Windhawk-Styles konnten nicht bestätigt werden.");
        }
        delete state.mods[id];
        writeState(stateFile, state);
      } catch (error) {
        failures.push(`${id}: ${error.message || String(error)}`);
      }
    }
    if (failures.length) {
      throw new Error(`Windhawk-Farben konnten nicht vollständig wiederhergestellt werden. ${failures.join("; ")} Backup: ${stateFile}`);
    }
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
      if (start + styles[id].length > MAX_INDEX) throw new Error(`Zu viele Control-Styles in ${id}.`);
      await adapter.write(id, settings, true);
      const original = controlTail(settings, start);
      const owned = Object.keys(flatStyles(styles[id], start));
      plans[id] = { start, scope, owned, original, applied: { ...original }, pending: null, conflict: false };
    }
    if (!state.identity) state.identity = adapter.identity;
    Object.assign(state.mods, plans);
    writeState(stateFile, state);
  }
  async function applyStyles(state, adapter, styles, selectedIds = MOD_IDS) {
    const ids = [...new Set([...Object.keys(state.mods), ...checkedModIds(selectedIds)])];
    await prepareRecords(state, adapter, styles, ids);
    for (const id of ids) {
      const record = state.mods[id];
      await adapter.show(id);
      const values = flatStyles(styles[id], record.start);
      if (record.owned.length !== Object.keys(values).length
        || record.owned.some((key) => !Object.prototype.hasOwnProperty.call(values, key))) {
        throw new Error(`Das Style-Format von ${id} hat sich geändert; das vorhandene Backup wird wiederhergestellt.`);
      }
      const next = { ...record.original, ...values };
      await applyRecord(state, adapter, id, next, values);
    }
  }
  async function runApply(state, theme, enable, preferences = readPreferences(stateFile), selectedIds = MOD_IDS) {
    const result = stylesForTheme(theme, preferences);
    const adapter = await getAdapter();
    try {
      await applyStyles(state, adapter, result.styles, selectedIds);
      if (enable) {
        state.enabled = true;
        writeState(stateFile, state);
      }
      return { enabled: state.enabled, contrastFallback: result.contrastFallback };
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
      const ownedIds = Object.keys(state.mods);
      if (ownedIds.every((id) => {
        const record = state.mods[id];
        return record && !record.conflict && record.pending === null
          && sameMap(record.applied, { ...record.original, ...flatStyles(result.styles[id], record.start) });
      })) return { enabled: true, contrastFallback: result.contrastFallback };
      return runApply(state, theme, false, readPreferences(stateFile), ownedIds);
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
      const next = normalizeSimplePreferences(preferences);
      const state = readState(stateFile);
      if (Object.keys(state.mods).length && !state.enabled) {
        throw new Error(`Ein offenes Windhawk-Backup muss zuerst wiederhergestellt werden: ${stateFile}`);
      }
      // On first use, the selected mod becomes BOCKIS-owned. Other installed
      // Windhawk mods are neither required nor changed.
      const result = await runApply(state, theme, !state.enabled, next, ids);
      writeJsonAtomically(preferencesPath(stateFile), next);
      return { ...result, preferences: next, selectedMods: ids };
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
  contrastRatio,
  createWindhawkBetaCli,
  createWindhawkColorSync,
  stylesForTheme,
  normalizeSimplePreferences
};
