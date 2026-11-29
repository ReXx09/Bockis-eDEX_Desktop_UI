/* BOCKIS Windows Style Preview 2.1: an intentionally offline, reversible visual simulation.
 * This file never calls Windows APIs, IPC, registry operations or theme activation. */
(function (global) {
  "use strict";
  const FALLBACK_ACCENT = "#0078d4";
  const FIELDS = Object.freeze([
    "appsDarkMode", "systemDarkMode", "startTaskbarAccent", "windowTitleAccent", "transparencyEffects"
  ]);
  const HEX = /^#[0-9a-f]{6}$/i;
  const clone = (state) => ({ ...state });
  const bool = (value, fallback) => typeof value === "boolean" ? value : fallback;

  function normalize(input = {}) {
    const source = input && typeof input === "object" ? input : {};
    const accent = typeof source.accent === "string" && HEX.test(source.accent) ? source.accent.toLowerCase() : FALLBACK_ACCENT;
    return {
      accent,
      appsDarkMode: bool(source.appsDarkMode, true),
      systemDarkMode: bool(source.systemDarkMode, true),
      startTaskbarAccent: bool(source.startTaskbarAccent, false),
      windowTitleAccent: bool(source.windowTitleAccent, false),
      transparencyEffects: bool(source.transparencyEffects, true),
      taskbarAlignment: source.taskbarAlignment === "left" ? "left" : "center",
      taskbarSize: ["small", "medium", "large"].includes(source.taskbarSize) ? source.taskbarSize : "medium"
    };
  }
  function createModel(initial) {
    let baseline = normalize(initial);
    let draft = clone(baseline);
    let compare = false;
    return {
      draft: () => clone(draft),
      baseline: () => clone(baseline),
      displayed: () => clone(compare ? baseline : draft),
      comparing: () => compare,
      isDirty: () => FIELDS.concat("accent", "taskbarAlignment", "taskbarSize").some((key) => draft[key] !== baseline[key]),
      set(field, value) {
        if (!(field in draft)) return false;
        const next = normalize({ ...draft, [field]: value });
        // Reject invalid hex values rather than silently changing to default.
        if (field === "accent" && (typeof value !== "string" || !HEX.test(value))) return false;
        draft = next;
        compare = false;
        return true;
      },
      updateApplied(features = {}) {
        // Actual switches changed through the separate Windows Color Manager.
        const changes = {};
        for (const key of FIELDS) {
          if (typeof features[key] === "boolean") changes[key] = features[key];
        }
        const previous = baseline;
        baseline = normalize({ ...baseline, ...changes });
        // An explicitly changed preview draft must not be overwritten by real
        // Windows-manager changes. Only untouched fields follow the baseline.
        for (const key of Object.keys(changes)) {
          if (draft[key] === previous[key]) draft[key] = baseline[key];
        }
      },
      reset() { draft = clone(baseline); compare = false; },
      toggleCompare() { compare = !compare; return compare; },
      setBaseline(initial, { preserveDraft = false } = {}) {
        const previous = baseline;
        baseline = normalize(initial);
        if (!preserveDraft) draft = clone(baseline);
        else {
          for (const key of Object.keys(draft)) if (draft[key] === previous[key]) draft[key] = baseline[key];
        }
        compare = false;
      }
    };
  }

  function mount(container, options = {}) {
    if (!container || container.__bockisWindowsPreview) return container?.__bockisWindowsPreview;
    const t = (key) => typeof options.t === "function" ? options.t(`studio.winPreview.${key}`) : key;
    container.innerHTML = `
      <div class="win-preview-intro">
        <span class="win-preview-simulation" data-i18n="studio.winPreview.simulation">SIMULATION · Keine Windows-Änderung</span>
        <p data-i18n="studio.winPreview.description">Die Ansicht illustriert Windows-11-Oberflächen anhand deiner Entwurfswerte. Windows kann Farben je nach Edition, Modus und Aktivierung anders darstellen.</p>
      </div>
      <div class="win-preview-controls">
        <label class="win-preview-accent-label"><span data-i18n="studio.winPreview.accent">Windows-Akzentfarbe (Vorschau)</span><span class="win-preview-accent-fields"><input type="color" data-win-color aria-label="Windows-Vorschau: Akzentfarbe"><input type="text" data-win-hex maxlength="7" spellcheck="false" aria-label="Windows-Vorschau: Hex-Farbwert"></span></label>
        <label><span data-i18n="studio.winPreview.appsMode">Apps: Dunkler Modus</span><input type="checkbox" data-win-feature="appsDarkMode"></label>
        <label><span data-i18n="studio.winPreview.systemMode">System: Dunkler Modus</span><input type="checkbox" data-win-feature="systemDarkMode"></label>
        <label><span data-i18n="studio.winPreview.titleAccent">Akzent auf Fensterrahmen</span><input type="checkbox" data-win-feature="windowTitleAccent"></label>
        <label><span data-i18n="studio.winPreview.taskbarAccent">Akzent auf Start und Taskleiste</span><input type="checkbox" data-win-feature="startTaskbarAccent"></label>
        <label><span data-i18n="studio.winPreview.transparency">Transparenzeffekt simulieren</span><input type="checkbox" data-win-feature="transparencyEffects"></label>
        <label><span data-i18n="studio.winPreview.alignment">Taskleiste ausrichten</span><select data-win-feature="taskbarAlignment"><option value="center" data-i18n="studio.windows.center">Zentriert</option><option value="left" data-i18n="studio.windows.left">Links</option></select></label>
        <label><span data-i18n="studio.winPreview.taskbarSize">Taskleisten-Größe (experimentell)</span><select data-win-feature="taskbarSize"><option value="small" data-i18n="studio.windows.small">Klein</option><option value="medium" data-i18n="studio.windows.medium">Mittel</option><option value="large" data-i18n="studio.windows.large">Groß</option></select></label>
      </div>
      <div class="win-preview-actions">
        <button type="button" data-win-action="use-edex" data-i18n="studio.winPreview.useEdexAccent">eDEX-Akzent ausprobieren</button>
        <button type="button" data-win-action="compare" data-i18n="studio.winPreview.compare">Vorher / Nachher</button>
        <button type="button" data-win-action="reset" data-i18n="studio.winPreview.reset">Entwurf zurücksetzen</button>
        <button type="button" data-win-action="manager" data-i18n="studio.winPreview.openManager">Windows-Farbmanager öffnen</button>
      </div>
      <p class="win-preview-compare-status" role="status" data-win-status></p>
      <div class="win-preview-board" data-win-board aria-label="Simulierte Windows-11-Oberflächen">
        <div class="win-preview-desktop-area">
          <div class="win-preview-window win-preview-explorer">
            <div class="win-preview-title"><span class="win-preview-win-icon">▣</span><span data-i18n="studio.winPreview.explorer">Datei-Explorer</span><span class="win-preview-window-controls">−　□　×</span></div>
            <div class="win-preview-command"><span>‹　›　⌃</span><span class="win-preview-address" data-i18n="studio.winPreview.thisPc">Dieser PC</span><span>↻</span></div>
            <div class="win-preview-command"><span data-i18n="studio.winPreview.new">＋ Neu</span><span>✂　▤　▣　⋯</span></div>
            <div class="win-preview-explorer-body"><div class="win-preview-sidebar"><span data-i18n="studio.winPreview.home">⌂ Start</span><span data-i18n="studio.winPreview.documents">▤ Dokumente</span><span data-i18n="studio.winPreview.downloads">↓ Downloads</span></div><div class="win-preview-files"><strong data-i18n="studio.winPreview.quickAccess">Schnellzugriff</strong><div><span>📁</span><span data-i18n="studio.winPreview.documents">Dokumente</span></div><div><span>📁</span><span data-i18n="studio.winPreview.pictures">Bilder</span></div></div></div>
          </div>
          <div class="win-preview-window win-preview-settings">
            <div class="win-preview-title"><span class="win-preview-win-icon">⚙</span><span data-i18n="studio.winPreview.settings">Einstellungen</span><span class="win-preview-window-controls">−　□　×</span></div>
            <div class="win-preview-settings-body"><div class="win-preview-settings-nav"><span data-i18n="studio.winPreview.system">System</span><span class="win-preview-selected" data-i18n="studio.winPreview.personalization">Personalisierung</span><span data-i18n="studio.winPreview.accessibility">Barrierefreiheit</span></div><div class="win-preview-settings-page"><strong data-i18n="studio.winPreview.colors">Farben</strong><div class="win-preview-settings-chip"><i></i><span data-i18n="studio.winPreview.accent">Akzentfarbe</span></div><div class="win-preview-settings-chip"><span data-i18n="studio.winPreview.appearance">Darstellungsmodus</span><span class="win-preview-current-mode" data-win-mode></span></div></div></div>
          </div>
          <div class="win-preview-start"><header><span data-i18n="studio.winPreview.startMenu">Startmenü</span><span>⋯</span></header><div class="win-preview-start-items"><span>▣</span><span>⚙</span><span>▤</span><span>✉</span></div><footer><span data-i18n="studio.winPreview.user">Benutzer</span><span>⏻</span></footer></div>
        </div>
        <div class="win-preview-taskbar"><span class="win-preview-taskbar-widgets">☀</span><div class="win-preview-taskbar-icons"><span class="win-preview-start-logo">⊞</span><span>⌕</span><span>▣</span><span>▤</span><span>⚙</span></div><span class="win-preview-clock">12:00　◉</span></div>
      </div>
      <p class="win-preview-restriction" data-win-restriction></p>
      <p class="studio-help" data-i18n="studio.winPreview.disclaimer">Nur illustrative Simulation, kein Screenshot und keine Zusage, dass Windows diese Farben wirklich übernimmt. Die Vorschau schreibt weder Registrywerte noch eDEX-Themes. Echte Änderungen erfolgen ausschließlich im Windows-Farbmanager nach Bestätigung.</p>`;
    const model = createModel(options.initial);
    const find = (selector) => container.querySelector(selector);
    const board = find("[data-win-board]");
    const accentInput = find("[data-win-color]");
    const hexInput = find("[data-win-hex]");
    const fields = [...container.querySelectorAll("[data-win-feature]")];
    const update = () => {
      const state = model.displayed();
      const draft = model.draft();
      board.style.setProperty("--win-accent", state.accent);
      board.dataset.appsDark = String(state.appsDarkMode);
      board.dataset.systemDark = String(state.systemDarkMode);
      board.dataset.titleAccent = String(state.windowTitleAccent);
      board.dataset.taskbarAccent = String(state.startTaskbarAccent && state.systemDarkMode);
      board.dataset.transparent = String(state.transparencyEffects);
      board.dataset.alignment = state.taskbarAlignment;
      board.dataset.taskbarSize = state.taskbarSize;
      accentInput.value = draft.accent;
      hexInput.value = draft.accent;
      fields.forEach((field) => {
        const key = field.dataset.winFeature;
        if (field.type === "checkbox") field.checked = Boolean(draft[key]);
        else field.value = draft[key];
      });
      find("[data-win-mode]").textContent = state.appsDarkMode ? t("dark") : t("light");
      const compareButton = find('[data-win-action="compare"]');
      compareButton.setAttribute("aria-pressed", String(model.comparing()));
      find("[data-win-status]").textContent = model.comparing() ? t("before") : model.isDirty() ? t("draft") : t("baseline");
      find("[data-win-restriction]").textContent = state.startTaskbarAccent && !state.systemDarkMode ? t("darkRequired") : "";
    };
    const accentEdited = (value) => {
      if (model.set("accent", value)) options.onAccentChange?.(model.draft().accent);
      update();
    };
    accentInput.addEventListener("input", () => accentEdited(accentInput.value));
    hexInput.addEventListener("change", () => accentEdited(hexInput.value.trim()));
    fields.forEach((field) => field.addEventListener("change", () => {
      model.set(field.dataset.winFeature, field.type === "checkbox" ? field.checked : field.value);
      update();
    }));
    find('[data-win-action="compare"]').addEventListener("click", () => { model.toggleCompare(); update(); });
    find('[data-win-action="reset"]').addEventListener("click", () => { model.reset(); options.onAccentChange?.(model.draft().accent); update(); });
    find('[data-win-action="use-edex"]').addEventListener("click", () => {
      const accent = options.getEdexAccent?.();
      if (accent) accentEdited(accent);
      else update();
    });
    find('[data-win-action="manager"]').addEventListener("click", () => options.openManager?.());
    const controller = {
      model,
      update,
      setAppliedFeatures(features) { model.updateApplied(features); update(); },
      setSystemBaseline(initial, opts) { model.setBaseline(initial, opts); update(); },
      refreshLocale() { update(); }
    };
    container.__bockisWindowsPreview = controller;
    update();
    return controller;
  }
  const exported = { normalize, createModel, mount };
  if (typeof module !== "undefined" && module.exports) module.exports = exported;
  global.BockisWindowsStylePreview = exported;
})(typeof window !== "undefined" ? window : globalThis);
