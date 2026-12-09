(() => {
  "use strict";
  const api = () => window.edex;
  const clamp = (value) => Math.max(0, Math.min(255, Number(value) || 0));
  const toHex = (colors) => `#${["r", "g", "b"].map((key) => clamp(colors[key]).toString(16).padStart(2, "0")).join("")}`;
  const fromHex = (value) => ({ r: parseInt(value.slice(1, 3), 16), g: parseInt(value.slice(3, 5), 16), b: parseInt(value.slice(5, 7), 16) });
  const validHex = (value) => /^#[\da-f]{6}$/i.test(value);
  const errorMessage = (error) => String(error?.message || error)
    .replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, "");
  const defaultTheme = () => ({
    colors: { r: 0, g: 234, b: 255, black: "#000000", light_black: "#05080d", grey: "#262828", text: "#00eaff", heading: "#00eaff", secondaryText: "#00eaff", buttonText: "#00eaff", red: "#ff3c3c", yellow: "#ffd23c" },
    panelStyle: "square",
    scrollbar: { variant: "neon", color: "#00eaff" },
    frameLayout: "standard",
    frameDetails: { density: "normal", dividerStyle: "ticks", lineWidth: 1, tickMarks: true, gridDots: true, sectionBorders: true },
    cssvars: { font_main: "United Sans Medium" },
    terminal: { fontFamily: "Fira Mono", cursorStyle: "block", foreground: "#00eaff", background: "#05080d" }
  });

  const scrollPreviewMarkup = () => `<div class="studio-scroll-demo"><div class="studio-demo-title"><span>▣ <span data-i18n="studio.preview.files">Dateicontainer</span></span><span class="studio-demo-controls" aria-hidden="true"><i>−</i><i>↗</i><i>⚙</i><i>⋯</i></span></div><div class="studio-demo-tabs"><span>C:\\BOCKIS</span><span>THEMES</span></div><div class="studio-demo-scroll" tabindex="0" role="region" aria-label="Scroll preview"><div class="studio-demo-file-list">${["Documents", "Downloads", "Pictures", "Themes", "Presets", "Hardware", "Touch Portal", "Logs", "Backups", "System"].map((name, i) => `<div${i === 1 ? ' class="is-selected"' : ''}><span>▱ ${name}</span><small>DIR · BOCKIS / Desktop / ${name}</small></div>`).join("")}</div></div></div>`;

  function mount(root, { embedded = false, externalNavigation = false, runtimeThemeName = "", runtimeTheme = null, runtimeSettings = null, previewSlots = null, navigate = null } = {}) {
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = "1";
    root.classList.add("bockis-studio");
    if (embedded) root.classList.add("bockis-studio-embedded");
    if (embedded && externalNavigation) root.classList.add("studio-external-navigation");
    root.innerHTML = `
      <div class="studio-header"><div><strong data-i18n="studio.header">BOCKIS // THEME STUDIO 2.0</strong><small data-i18n="studio.subtitle">Theme-, Windows- und Desktop-Manager</small></div>
      <span class="studio-guide-actions"><button type="button" data-act="guide-theme" data-i18n="studio.tour.theme">Theme-Tour</button><button type="button" data-act="guide-windows" data-i18n="studio.tour.windows">Windows-Tour</button>${embedded ? '<button data-act="popout" data-i18n="studio.popout">↗ Eigenes Fenster öffnen</button>' : '<span class="studio-version">2.0</span>'}<button type="button" data-act="save" class="studio-primary" data-i18n="studio.saveMenu.button">Speichern / übernehmen …</button><button type="button" class="studio-preview-toggle" data-act="toggle-studio-preview" data-i18n="studio.preview.toggle.open" aria-expanded="false">Vorschau öffnen</button></span></div>
      <nav class="studio-nav" aria-label="Theme-Studio-Bereiche">
        <button type="button" class="is-active" data-section="edex" aria-pressed="true"><span>▣</span><span data-i18n="studio.nav.edex">eDEX Design</span></button>
        <button type="button" data-section="windows" aria-pressed="false"><span>▱</span><span data-i18n="studio.nav.windows">Windows 11</span></button>
        <button type="button" data-section="desktop" aria-pressed="false"><span>▦</span><span data-i18n="studio.nav.desktop">Desktop</span></button>
        <button type="button" data-section="profiles" aria-pressed="false"><span>⛨</span><span data-i18n="studio.nav.profiles">Profile &amp; Sicherheit</span></button>
      </nav>
      <div class="studio-toolbar" data-studio-anchor="theme-library">
       <label><span>Theme-Filter</span> <select data-id="theme-filter" aria-label="Theme-Filter"><option value="all">Alle Themes</option><option value="builtin">eDEX-Themes</option><option value="custom">Eigene Themes</option><option value="favorites">Favoriten</option></select></label>
       <select data-id="themes" class="studio-internal-control" aria-hidden="true" tabindex="-1"></select>
       <input data-id="name" class="studio-internal-control" maxlength="48" placeholder="mein_theme" spellcheck="false" aria-hidden="true" tabindex="-1">
       <span class="studio-selected-theme" data-id="selected-theme" role="status"></span>
       <button data-act="new" data-i18n="studio.new">Neues Theme</button>
      </div>
      <section class="studio-section is-active" data-section-panel="edex">
        <div class="studio-layout"><section class="studio-controls">
          <h3 data-i18n="studio.colors.heading" data-studio-anchor="edex-colors">Primär- und Sekundärfarben</h3><div class="studio-colors">
          ${[["accent", "Akzentfarbe"], ["black", "Panel-Hintergrund"], ["light_black", "Oberfläche"], ["grey", "Sekundärfarbe"], ["text", "Haupttext"], ["heading", "Überschriften"], ["secondaryText", "Sekundärer Text"], ["buttonText", "Button-Beschriftung"], ["red", "Warnfarbe"], ["yellow", "Hinweisfarbe"]].map(([key, label]) => `<label class="studio-color"><span data-i18n="${({accent:"studio.colors.accent",black:"studio.colors.background",light_black:"studio.colors.surface",grey:"studio.colors.secondary",text:"studio.colors.text",heading:"studio.colors.headingText",secondaryText:"studio.colors.secondaryText",buttonText:"studio.colors.buttonText",red:"studio.colors.warning",yellow:"studio.colors.notice"})[key]}">${label}</span><input data-color="${key}" type="color"><input data-hex="${key}" maxlength="7" spellcheck="false"></label>`).join("")}
          <label class="studio-color"><span data-i18n="studio.colors.terminalText">Terminal-Text</span><input data-color="terminalForeground" type="color"><input data-hex="terminalForeground" maxlength="7" spellcheck="false"></label>
          <label class="studio-color"><span data-i18n="studio.colors.terminalBackground">Terminal-Hintergrund</span><input data-color="terminalBackground" type="color"><input data-hex="terminalBackground" maxlength="7" spellcheck="false"></label>
          </div>
          <h3 data-i18n="studio.panels.heading" data-studio-anchor="panel-design">Panel-Design und Rahmen</h3>
          <label class="studio-setting"><span data-i18n="studio.panels.font">Panel-Schrift</span><select data-theme-setting="font_main"><option>United Sans Medium</option><option>Rajdhani</option><option>Orbitron</option><option>Oxanium</option><option>Exo 2</option><option>Chakra Petch</option><option>Electrolize</option><option>Titillium Web</option><option>Segoe UI</option><option>Share Tech Mono</option><option>Consolas</option></select></label>
          <label class="studio-setting"><span data-i18n="studio.panels.border">Rahmenstil</span><select data-theme-setting="panelStyle"><option value="square" data-i18n="studio.panels.square">Eckig</option><option value="rounded" data-i18n="studio.panels.rounded">Abgerundet</option><option value="glass" data-i18n="studio.panels.glass">Glas</option><option value="chamfer" data-i18n="studio.panels.chamfer">Abgeschrägt</option><option value="double" data-i18n="studio.panels.double">Doppelrahmen</option><option value="brackets" data-i18n="studio.panels.brackets">Eckmarker</option><option value="minimal" data-i18n="studio.panels.minimal">Minimal-Linien</option><option value="glow" data-i18n="studio.panels.glow">Neon-Glow</option><option value="heavy" data-i18n="studio.panels.heavy">Terminal Heavy</option></select></label>
          <div class="studio-scrollbar-settings"><h3>Scrollbalken</h3><div class="studio-frame-controls"><label class="studio-setting"><span>Variante</span><select data-theme-setting="scrollbarVariant"><option value="neon">eDEX Neon</option><option value="square">Terminal eckig</option><option value="minimal">Minimal</option><option value="glass">Glass Glow</option></select></label><label class="studio-color"><span>Farbe</span><input data-color="scrollbar" type="color"><input data-hex="scrollbar" maxlength="7" spellcheck="false"></label></div><p class="studio-help">Der Scrollbalken wird in Panels, Menüs und langen Einstellungen sichtbar.</p></div>
          <h3 data-i18n="studio.frame.heading">Innenrahmen und HUD-Struktur</h3>
          <p class="studio-help" data-i18n="studio.frame.help">Innenlayout unabhängig vom Außenrahmen wählen; bestehende Themes bleiben unverändert.</p>
          <div class="studio-frame-controls">
            <label class="studio-setting"><span data-i18n="studio.frame.layout">Innenlayout</span><select data-theme-setting="frameLayout"><option value="standard" data-i18n="studio.frame.standard">Standard (keine Dekoration)</option><option value="hud-divider" data-i18n="studio.frame.hud">HUD Divider</option><option value="tactical-grid" data-i18n="studio.frame.tactical">Tactical Grid</option><option value="instrument" data-i18n="studio.frame.instrument">Instrument Panel</option><option value="terminal-divider" data-i18n="studio.frame.terminal">Terminal Divider</option><option value="scale-ruler" data-i18n="studio.frame.ruler">Scale / Ruler</option><option value="auto" data-i18n="studio.frame.auto">Automatisch nach Paneltyp</option></select></label>
            <label class="studio-setting"><span data-i18n="studio.frame.density">Markierungsdichte</span><select data-theme-setting="frameDensity"><option value="compact" data-i18n="studio.frame.compact">Dicht</option><option value="normal" data-i18n="studio.frame.normal">Normal</option><option value="wide" data-i18n="studio.frame.wide">Weit</option></select></label>
            <label class="studio-setting"><span data-i18n="studio.frame.divider">Trennlinien-Stil</span><select data-theme-setting="frameDividerStyle"><option value="ticks" data-i18n="studio.frame.ticks">Skalenstriche</option><option value="solid" data-i18n="studio.frame.solid">Durchgezogen</option><option value="dashed" data-i18n="studio.frame.dashed">Gestrichelt</option><option value="double" data-i18n="studio.frame.double">Doppelt</option></select></label>
            <label class="studio-setting"><span data-i18n="studio.frame.width">Linienstärke</span><select data-theme-setting="frameLineWidth"><option value="1">1 px</option><option value="2">2 px</option><option value="3">3 px</option></select></label>
          </div>
          <div class="studio-frame-switches">
            <label><input type="checkbox" data-frame-toggle="tickMarks"><span data-i18n="studio.frame.tickToggle">Skalenmarkierungen</span></label>
            <label><input type="checkbox" data-frame-toggle="gridDots"><span data-i18n="studio.frame.gridToggle">Rasterpunkte</span></label>
            <label><input type="checkbox" data-frame-toggle="sectionBorders"><span data-i18n="studio.frame.sectionToggle">Abschnittsrahmen</span></label>
          </div>
          <h3 data-i18n="studio.panels.terminalFont">Terminal-Schrift</h3>
          <label class="studio-setting"><span data-i18n="studio.panels.fontFamily">Schriftfamilie</span><select data-theme-setting="terminalFont"><option>Fira Mono</option><option>Fira Code</option><option>Share Tech Mono</option><option>JetBrains Mono</option><option>IBM Plex Mono</option><option>Source Code Pro</option><option>Space Mono</option><option>Cascadia Mono</option><option>Consolas</option></select></label>
          <label class="studio-setting"><span data-i18n="studio.panels.cursor">Cursor</span><select data-theme-setting="terminalCursor"><option value="block" data-i18n="studio.panels.block">Block</option><option value="underline" data-i18n="studio.panels.underline">Unterstrich</option><option value="bar" data-i18n="studio.panels.bar">Balken</option></select></label>
          <div class="studio-design-sample" data-id="design-sample" data-panel-style="square" aria-label="Panel-Darstellung">
            <div class="studio-design-sample-head">BOCKIS // SYSTEM <span>● ONLINE</span></div>
            <div class="studio-design-sample-body">CPU 18% · RAM 42% · 29.11.2026</div>
            <div class="studio-frame-metrics"><div><small>CPU / STATUS</small><b>18%</b></div><div><small>NETWORK</small><b>3.6 MB/s</b></div><div><small>MEMORY</small><b>42%</b></div></div>
            ${scrollPreviewMarkup()}<div class="studio-design-sample-terminal">&gt; echo READY_01 <i class="studio-demo-cursor" aria-hidden="true"></i></div>
          </div>
          <p class="studio-help" data-i18n="studio.panels.fontPackHelp">Weitere Schriften können optional mit npm run fonts:install installiert werden. Ohne Installation verwendet BOCKIS eine passende Ersatzschrift.</p>
        </section><section class="studio-right"><h3>HUD, Widgets und Hintergrund</h3><div class="studio-preview">
          <div class="studio-preview-top"><span>BOCKIS // SYSTEM</span><span>● ONLINE</span></div>
          <div class="studio-preview-grid"><div><b>CPU / STATUS</b><svg viewBox="0 0 160 40"><polyline points="0,30 20,28 30,5 45,32 60,12 80,24 95,10 110,18 130,6 160,20"/></svg></div><div><b>NETWORK</b><svg viewBox="0 0 160 40"><polyline points="0,30 25,22 45,27 70,10 95,22 120,6 145,14 160,8"/></svg></div></div>
          ${scrollPreviewMarkup()}<div class="studio-preview-color-types"><strong>Überschrift / Heading</strong><span>Nebeninformation / Secondary</span><button type="button" data-act="compare" data-i18n="studio.compare">Vorher / Nachher</button></div><div class="studio-preview-terminal">&gt; theme preview --live<br><span>Theme Engine online.</span><br><i class="studio-demo-cursor" aria-hidden="true"></i></div>
        </div><div class="studio-actions" data-studio-anchor="live-preview"><label class="studio-live-toggle"><input data-id="live-preview-toggle" type="checkbox"><span class="studio-switch" aria-hidden="true"></span><span data-i18n="studio.edexPreview.live">eDEX live auf Desktop anzeigen</span></label><button data-act="apply" class="studio-primary" data-i18n="studio.activate">Theme aktivieren</button></div>
        <p class="studio-preview-source" data-id="preview-source" role="status"></p>
        <button type="button" class="studio-use-desktop" data-act="use-desktop-theme" data-i18n="studio.preview.useDesktop" hidden>Aktuelle Desktop-Farben in den Entwurf übernehmen</button>
        <p class="studio-help" data-i18n="studio.edexPreview.help">Die Studio-Vorschau folgt Eingaben sofort. Die Desktop-Vorschau zeigt den aktuellen Stand einmalig; nach Änderungen erneut anwenden oder zurücksetzen.</p>
        <p class="studio-help">Farben, Terminal-Schrift und Rahmenstil werden in deinem Theme-Paket gespeichert.</p></section></div>
      </section>
      <section class="studio-section" data-section-panel="windows" hidden>
        <div class="studio-windows-role-intro">
          <div>
            <h3 data-i18n="studio.windows.roleHeading">Windows Style Editor</h3>
            <p data-i18n="studio.windows.roleHelp">Bearbeite Akzent, Hintergrund und Text getrennt für Taskleiste, Startmenü und Explorer. Die Vorschau ist sicher; Änderungen werden erst nach deiner Bestätigung angewendet.</p>
          </div>
          <span class="studio-capability-badge" data-i18n="studio.windows.roleBadge">Windhawk optional</span>
        </div>
        <details class="studio-windows-native">
          <summary data-i18n="studio.windows.nativeSummary">Windows-Grundfunktionen (Registry)</summary>
          <p class="studio-help" data-i18n="studio.windows.help">Diese Optionen ändern echte Windows-Registrywerte. Originalwerte werden gesichert und können wiederhergestellt werden.</p>
          <h3 data-studio-anchor="windows-manager" data-i18n="studio.windows.heading">Windows 11 synchronisieren</h3>
        <div class="studio-sync-features" data-id="windows-features"></div>
        <div class="studio-option-row">
          <label><span data-i18n="studio.windows.feature.taskbarAlignment">Taskleisten-Ausrichtung</span><select data-id="taskbar-alignment"><option value="center" data-i18n="studio.windows.center">Zentriert</option><option value="left" data-i18n="studio.windows.left">Links</option></select></label>
          <label><span data-i18n="studio.windows.feature.taskbarSize">Taskleisten-Größe</span><select data-id="taskbar-size"><option value="small" data-i18n="studio.windows.small">Klein</option><option value="medium" data-i18n="studio.windows.medium">Mittel</option><option value="large" data-i18n="studio.windows.large">Groß</option></select></label>
          <button data-act="save-windows-options" data-i18n="studio.windows.saveOptions">Optionen speichern / anwenden</button>
        </div>
        <div class="studio-actions"><button data-act="adopt-windows-theme" data-i18n="studio.windows.adopt">Windows-Systemtheme übernehmen</button></div>
        <div class="studio-actions"><button data-act="import-windows-theme" data-i18n="studio.windows.import">.theme-Datei nur einlesen</button></div>
        <div class="studio-windows-import" data-id="windows-import-preview" hidden></div>
        <p class="studio-help" data-i18n="studio.windows.limits">Ein erfolgreicher Registry-Abgleich bestätigt nicht die sichtbare Wirkung. Start/Taskleiste benötigen den dunklen Windows-Modus; Windows-Version und weitere Bedingungen können die Wirkung beeinflussen.</p>
        </details>
        <h3 data-studio-anchor="windhawk" data-i18n="studio.style3.heading">BOCKIS // WINDOWS STYLE MANAGER 3.0</h3>
        <section class="studio-style3" data-id="style3-main">
          <p class="studio-help" data-i18n="studio.style3.intro">Wähle ein Windows-Element und bearbeite seine Farbrollen wie im eDEX-Theme-Editor. Erst beim Anwenden prüfen wir die benötigten Erweiterungen.</p>
          <div class="studio-style3-tabs" data-id="style3-tabs" role="tablist" aria-label="Windows-Element auswählen"></div>
          <div class="studio-style3-demo" data-id="style3-demo" aria-label="Simulierte Windows-Style-Vorschau"></div>
          <div class="studio-windhawk-simple" data-id="windhawk-simple-editor"></div>
          <p class="studio-help" data-i18n="studio.style3.simulation">Illustrative Vorschau: Das echte Windows und die eDEX-Oberfläche bleiben unverändert.</p>
          <div class="studio-actions"><button data-act="windhawk-simple-save" class="studio-primary" data-i18n="studio.style3.apply">Dieses Windows-Element anwenden</button><button data-act="style3-discard" data-i18n="studio.style3.discard">Entwurf verwerfen</button></div>
          <p class="studio-style3-draft" data-id="style3-draft" role="status"></p>
        </section>
        <div class="studio-style3-gate" data-id="style3-gate" hidden role="dialog" aria-modal="true" aria-labelledby="style3-gate-heading">
          <div class="studio-style3-gate-card" role="document">
            <h3 id="style3-gate-heading" data-id="style3-gate-heading"></h3>
            <p data-id="style3-gate-description"></p>
            <ul data-id="style3-gate-checklist"></ul>
            <p class="studio-help" data-id="style3-gate-note"></p>
            <label class="studio-style3-consent" data-id="style3-gate-consent-wrap"><input type="checkbox" data-id="style3-gate-consent"><span data-id="style3-gate-consent-label"></span></label>
            <label class="studio-style3-consent" data-id="style3-gate-upgrade-wrap" hidden><input type="checkbox" data-id="style3-gate-upgrade"><span data-id="style3-gate-upgrade-label"></span></label>
            <p class="studio-style3-gate-feedback" data-id="style3-gate-feedback" role="status" aria-live="polite" hidden></p>
            <div class="studio-actions"><button data-act="style3-gate-action" class="studio-primary"></button><button data-act="style3-gate-refresh" data-i18n="studio.style3.refresh">Erneut prüfen</button><button data-act="style3-gate-cancel" data-i18n="studio.style3.cancel">Später / Abbrechen</button></div>
          </div>
        </div>
        <details class="studio-style3-advanced" data-id="style3-advanced"><summary data-i18n="studio.style3.advanced">Erweiterte Windhawk-Einstellungen und Mod-Status</summary>
        <p class="studio-help" data-i18n="studio.windhawk.beta.description">Windhawk und die benötigten Mods werden nicht automatisch installiert, aktualisiert oder aktiviert. Die optionale Farbsynchronisierung benötigt die Windhawk-2.0-Beta und für jedes Mod eine aktive eigene Benutzerkonfiguration.</p>
        <p class="studio-windhawk-status" data-id="windows-style-status" role="status">Windhawk-Status wird geprüft …</p>
        <div class="studio-windhawk-mods" data-id="windows-style-mods"></div>
        <section class="studio-windhawk-manager" aria-label="Windhawk Mod-Manager">
          <h4 data-i18n="studio.windhawk.manager.heading">Optionale Mods einrichten</h4>
          <p class="studio-help" data-i18n="studio.windhawk.manager.help">Wähle nur gewünschte Module. Fehlende Mods werden nach Bestätigung aus dem offiziellen Windhawk-Katalog installiert; bestehende Mods werden nicht neu installiert oder aktualisiert. Windhawk bleibt optional.</p>
          <div class="studio-windhawk-manager-list" data-id="windhawk-manager-list"></div>
          <div class="studio-actions"><button data-act="windhawk-manager-setup" class="studio-primary" data-i18n="studio.windhawk.manager.setup" disabled>Ausgewählte Mods einrichten</button><button data-act="windhawk-manager-refresh" data-i18n="studio.windhawk.manager.refresh">Status aktualisieren</button><button data-act="open-windhawk-cli-release" data-i18n="studio.windhawk.manager.runtime">Windhawk 2.0 Beta (offizielle Release-Seite)</button></div>
          <p class="studio-help" data-i18n="studio.windhawk.manager.notice">Für automatische Mod-Einrichtung wird die Windhawk-2.0-Beta mit Kommandozeile benötigt. Ein Wechsel von Windhawk 1.x erfolgt nie automatisch. Bereits bestehende Mod-Einstellungen werden nicht gelöscht.</p>
        </section>
        <h4 data-i18n="studio.windhawk.beta.heading">Experimentelle Farbsynchronisierung</h4>
        <p class="studio-help" data-i18n="studio.windhawk.beta.help">Das aktive eDEX-Theme färbt unterstützte Bereiche von Taskleiste, Startmenü und Explorer. Die Explorer-Dateiliste und Seitenleiste bleiben unverändert. Für lesbaren Text wird bei zu geringem Kontrast Schwarz oder Weiß als Hintergrund verwendet.</p>
        <p class="studio-help" data-i18n="studio.windhawk.beta.risk">Windhawk schreibt Mod-Einstellungen insgesamt zurück. Gleichzeitige Änderungen können trotz Prüfung verloren gehen; bearbeite Windhawk nicht während der Synchronisierung. eDEX sichert seine Änderungen und stellt sie beim Beenden nur nach Konfliktprüfung wieder her.</p>
        <p class="studio-windhawk-status" data-id="windhawk-beta-status" role="status"></p>
        <div class="studio-actions">
          <button data-act="windhawk-beta-enable" data-i18n="studio.windhawk.beta.enable" disabled>Farbsynchronisierung aktivieren</button>
          <button data-act="windhawk-beta-disable" data-i18n="studio.windhawk.beta.disable" disabled>Deaktivieren und wiederherstellen</button>
        </div>
        <div class="studio-actions"><button data-act="open-windhawk-install">Offizielle Windhawk-Seite öffnen</button></div>
        </details>
      </section>
      <section class="studio-section" data-section-panel="desktop" hidden>
        <h3 data-studio-anchor="desktop">Desktop pro Monitor</h3>
        <div class="studio-desktop-grid">
          <label>Monitor<select data-id="desktop-display"></select></label>
          <label>Wallpaper<select data-id="desktop-wallpaper"></select></label>
          <label>Rastergröße (px)<input data-id="desktop-grid" type="number" min="12" max="96" step="1"></label>
          <label>Icon-Paket<select data-id="desktop-icons"><option value="standard">Standard</option><option value="cyan">Tron Cyan</option><option value="mono">Monochrom</option><option value="contrast">Hoher Kontrast</option></select></label>
          <label>Cursor-Paket<select data-id="desktop-cursor"><option value="system">System</option><option value="precision">Präzision (Fadenkreuz)</option><option value="large">Greifen</option></select></label>
          <label>Panel-Deckkraft <span data-id="opacity-label"></span><input data-id="panel-opacity" type="range" min="50" max="100" step="5"></label>
          <label>Kontrast<select data-id="contrast-mode"><option value="standard">Standard</option><option value="high">Hoch</option></select></label>
        </div>
        <label class="studio-check"><input data-id="desktop-sync" type="checkbox"> Wallpaper auf allen Monitoren synchronisieren</label>
        <div class="studio-actions"><button data-act="save-desktop" class="studio-primary">Desktop-Einstellungen anwenden</button></div>
        <p class="studio-help">Raster und Farbverläufe verwenden die Farben des aktiven eDEX-Themes. Änderungen am Wallpaper können pro Monitor getrennt oder synchron erfolgen.</p>
      </section>
      <section class="studio-section" data-section-panel="profiles" hidden>
        <h3 data-studio-anchor="profiles">Theme-Pakete und Wiederherstellung</h3>
        <div class="studio-actions"><button data-act="import-package">Theme-Paket importieren</button><button data-act="export-package">Aktuelles Theme exportieren</button><button data-act="create-backup">Backup erstellen</button></div>
        <label class="studio-setting">Backup auswählen<select data-id="profile-backups"></select></label>
        <button data-act="restore-backup">Backup wiederherstellen</button>
        <h3>Windows-Registry-Notfallwiederherstellung</h3>
        <p class="studio-help" data-id="windows-recovery-status" role="status">Prüfung ausstehend.</p>
        <button data-act="windows-emergency-restore">Verwaltete Windows-Werte wiederherstellen</button>
        <div class="studio-compare" data-id="compare" hidden></div>
        <h3>Änderungsprotokoll</h3><ol class="studio-activity" data-id="activity"><li>Protokoll wird geladen …</li></ol>
        <p class="studio-help">Theme-Pakete enthalten validierte Theme-Daten und Desktop-Optionen. Backups bleiben lokal im Benutzerprofil gespeichert.</p>
      </section>
      <p class="studio-message" role="status" aria-live="polite" data-id="status">Studio bereit.</p>`;

    // Construct real pages by MOVING the existing controls, never cloning them.
    // This preserves every event handler, shared draft and preview reference.
    const legacyEdex = root.querySelector('[data-section-panel="edex"]');
    const legacyWindows = root.querySelector('[data-section-panel="windows"]');
    const createPage = (id, title, description) => {
      const page = document.createElement("section");
      page.className = "studio-section studio-subpage";
      page.dataset.studioPage = id;
      page.hidden = true;
      const heading = document.createElement("h3");
      heading.textContent = title;
      heading.dataset.i18n = `studio.page.${id}`;
      page.append(heading);
      if (description) {
        const help = document.createElement("p");
        help.className = "studio-help";
        const descriptionKey = `studio.page.${id}.description`;
        if (["library", "colors", "panels", "preview", "windows", "windhawk"].includes(id)) help.dataset.i18n = descriptionKey;
        help.textContent = description;
        page.append(help);
      }
      legacyEdex.before(page);
      return page;
    };
    const libraryPage = createPage("library", "Theme-Bibliothek", "Themes auswählen, erstellen und speichern. Alle Unterseiten bearbeiten denselben Theme-Entwurf.");
    const libraryDetail = document.createElement("p");
    libraryDetail.className = "studio-library-detail";
    libraryDetail.dataset.id = "library-detail";
    libraryPage.append(libraryDetail);
    const libraryList = document.createElement("div");
    libraryList.className = "studio-library-list";
    libraryList.dataset.id = "theme-library-list";
    libraryList.setAttribute?.("aria-live", "polite");
    libraryPage.append(libraryList);
    const colorsPage = createPage("colors", "eDEX-Farben", "Akzent-, Hintergrund- und Terminalfarben bearbeiten. Die Vorschau bleibt beim Seitenwechsel erhalten.");
    const panelsPage = createPage("panels", "Fenster & Panels", "Schriftarten, Panelrahmen und Terminal-Cursor des aktuellen Themes anpassen.");
    const previewPage = createPage("preview", "eDEX-Vorschau", "eDEX-Panels unverbindlich ansehen, vergleichen oder nach dem Speichern aktivieren.");
    previewPage.classList.add?.("studio-preview-drawer");
    const controls = legacyEdex.querySelector(".studio-controls");
    const colorHeading = controls.querySelector('[data-studio-anchor="edex-colors"]');
    const colorFields = controls.querySelector(".studio-colors");
    colorHeading.remove();
    colorsPage.append(colorFields);
    const panelHeading = controls.querySelector('[data-studio-anchor="panel-design"]');
    panelHeading.remove();
    while (controls.firstChild) panelsPage.append(controls.firstChild);
    const right = legacyEdex.querySelector(".studio-right");
    while (right.firstChild) previewPage.append(right.firstChild);
    const designHoverNote = document.createElement("p");
    designHoverNote.className = "studio-design-hover-note";
    designHoverNote.setAttribute("role", "status");
    designHoverNote.hidden = true;
    previewPage.prepend(designHoverNote);
    const windowsPage = createPage("windows", "Windows Style", "Vorschau, echte Windows-Anpassungen und optionale Windhawk-Erweiterungen an einem Ort.");
    const windowsPreviewPage = createPage("windowsPreview", "Windows-11-Vorschau", "Explorer, Einstellungen, Start und Taskleiste ohne Registry-Änderung simulieren.");
    const windowsPreviewHost = document.createElement("div");
    windowsPreviewHost.className = "windows-style-preview-host";
    windowsPreviewPage.append(windowsPreviewHost);
    const windowsOverview = document.createElement("section");
    windowsOverview.className = "studio-windows-overview";
    windowsOverview.dataset.studioAnchor = "windows-style-overview";
    windowsOverview.innerHTML = `
      <div>
        <h3 data-i18n="studio.windows.overview.heading">Windows Style</h3>
        <p data-i18n="studio.windows.overview.description">Gestalte dein Windows-Theme zuerst in der Vorschau. Erst mit „Windows anwenden“ werden ausgewählte Registry-Einstellungen übernommen.</p>
      </div>
      <div class="studio-windows-overview-actions">
        <button type="button" data-act="show-windows-preview" data-i18n="studio.winPreview.openPreview">Live-Vorschau öffnen</button>
        <button type="button" class="studio-primary" data-act="scroll-windows-apply" data-i18n="studio.windows.overview.apply">Windows anwenden</button>
      </div>`;
    windowsPage.append(windowsOverview);
    const windowsPreviewLink = document.createElement("button");
    windowsPreviewLink.type = "button";
    windowsPreviewLink.dataset.act = "show-windows-preview";
    windowsPreviewLink.dataset.i18n = "studio.winPreview.openPreview";
    windowsPreviewLink.textContent = "Windows-11-Vorschau öffnen (ohne Registry-Änderung)";
    windowsPage.append(windowsPreviewLink);
    const managerAccentControl = document.createElement("div");
    managerAccentControl.className = "studio-manager-accent";
    managerAccentControl.innerHTML = `<label><span data-i18n="studio.winPreview.managerAccent">Akzent für Windows-Farbmanager</span><input type="color" data-id="windows-manager-accent" aria-label="Windows-Akzent für Synchronisierung"></label><p class="studio-help" data-i18n="studio.winPreview.managerAccentHelp">Die Windows-Farbe wird erst bei einer Aktion im Farbmanager geändert.</p>`;
    windowsPage.append(managerAccentControl);
    const windowsTestHelp = document.createElement("p");
    windowsTestHelp.className = "studio-help";
    windowsTestHelp.dataset.i18n = "studio.windows.restoreExplanation";
    windowsTestHelp.textContent = "Testen stellt nach 15 Sekunden den Stand vor dem Test wieder her. Wiederherstellen während des Tests setzt nur den Test zurück; danach bedeutet es ursprüngliches Windows-Backup, das eine andere Farbe haben kann.";
    windowsPage.append(windowsTestHelp);
    legacyEdex.remove();
    for (const child of Array.from(legacyWindows.children)) {
      windowsPage.append(child);
    }
    legacyWindows.remove();
    // Comparison replaces the large preview graphic when activated.
    const comparison = root.querySelector('[data-id="compare"]');
    if (comparison) {
      const previewGraphic = previewPage.querySelector(".studio-preview");
      if (previewGraphic) previewPage.insertBefore(comparison, previewGraphic);
      else previewPage.append(comparison);
    }

    const pages = new Map([
      ["library", libraryPage], ["colors", colorsPage], ["panels", panelsPage],
      ["preview", previewPage], ["windows", windowsPage], ["windowsPreview", windowsPreviewPage],
      ["desktop", root.querySelector('[data-section-panel="desktop"]')],
      ["profiles", root.querySelector('[data-section-panel="profiles"]')]
    ]);
    const central = Boolean(embedded && previewSlots?.theme && previewSlots?.windows);
    // Bind controls before moving their original DOM nodes into the shared shell.
    const centralTheme = central ? previewSlots.theme : null;
    const centralWindows = central ? previewSlots.windows : null;
    const centralPages = new Set(["preview", "windowsPreview"]);
    const pageSections = { library: "edex", colors: "edex", panels: "edex", preview: "edex", windows: "windows", windowsPreview: "windows", desktop: "desktop", profiles: "profiles" };
    const pageAliases = { windhawk: "windows" };
    const showPage = (pageName) => {
      root.__bockisClearDesignHover?.();
      const requestedPage = pageAliases[pageName] || pageName;
      const page = central && requestedPage === "windowsPreview" ? "windows" : central && requestedPage === "preview" ? (root.dataset.activeStudioPage || "library") : pages.get(requestedPage) ? requestedPage : "library";
      root.dataset.activeStudioPage = page;
      pages.forEach((element, name) => {
        element.hidden = central && centralPages.has(name) ? false : name !== page;
        element.classList.toggle("is-active", name === page);
      });
      const section = pageSections[page];
      root.querySelectorAll(".studio-nav [data-section]").forEach((button) => {
        const active = button.dataset.section === section;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      if (page === "library"
        && typeof libraryList !== "undefined"
        && typeof renderThemeLibrary === "function"
        && typeof filteredThemeNames === "function") {
        void renderThemeLibrary(filteredThemeNames()).catch((error) => status(errorMessage(error), true));
      }
      // The toolbar remains shared across pages; no extra theme instance is mounted.
      return true;
    };
    root.__bockisShowPage = showPage;
    Promise.resolve().then(() => { if (!root.dataset.activeStudioPage) showPage("library"); });
    const get = (selector) => root.querySelector(selector) || centralTheme?.querySelector(selector) || centralWindows?.querySelector(selector);
    function translateStudio(){window.edexI18n?.translatePage?.(root);if(central){window.edexI18n?.translatePage?.(centralTheme);window.edexI18n?.translatePage?.(centralWindows);}}
    function updateSelectedThemeIndicator() {
      const indicator = get('[data-id="selected-theme"]');
      if (!indicator) return;
      indicator.textContent = selected
        ? `Ausgewählt: ${selected} · Dieses Theme wird bearbeitet`
        : "Kein gespeichertes Theme ausgewählt";
      indicator.dataset.selected = String(Boolean(selected));
    }
    function startStudioTour(kind) {
      if (root.__bockisStudioTourClose) root.__bockisStudioTourClose(false);
      const windows = kind === "windows";
      const steps = windows
        ? [
          {page:"windows", selector:'[data-id="windows-features"]', key:"windowsFeatures"},
          {page:"windhawk", selector:'[data-id="style3-main"]', key:"windowsStatus"},
          {page:"windhawk", selector:'[data-id="style3-tabs"]', key:"windowsMods"},
          {page:"profiles", selector:'[data-id="windows-recovery-status"]', key:"windowsRestore"}
        ]
        : [
          {page:"library", selector:'[data-id="themes"]', key:"themeLibrary"},
          {page:"colors", selector:'[data-color="accent"]', key:"themeColors"},
          {page:"panels", selector:'[data-studio-picker="panelStyle"]', key:"themePanels"},
        ];
      let index = 0;
      const previousFocus = document.activeElement;
      const overlay = document.createElement("div");
      overlay.className = "studio-tour";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-label", window.edexI18n?.t?.("studio.tour.title") || "Theme Studio tour");
      const spotlight = document.createElement("div");
      spotlight.className = "studio-tour-spotlight";
      const card = document.createElement("div");
      card.className = "studio-tour-card";
      overlay.append(spotlight, card);
      root.append(overlay);
      const local = (key) => window.edexI18n?.t?.(`studio.tour.${key}`) || key;
      const markComplete = async () => {
        const settings = studioBootstrap?.settings || {};
        const panelTours = settings.panelTours || {seen: {}, disabled: {}, commonSeen: false};
        const seen = {...panelTours.seen, [windows ? "windowsStyle" : "themeStudio"]: true};
        const result = await api().saveSettings({panelTours: {...panelTours, seen}});
        if (!result?.settings) throw new Error("Tour-Fortschritt konnte nicht gespeichert werden.");
        studioBootstrap = {...studioBootstrap, settings: result.settings};
      };
      const close = (completed = false) => {
        if (!overlay.isConnected) return;
        window.removeEventListener("resize", layout);
        window.removeEventListener("scroll", layout, true);
        window.removeEventListener("edex:locale-changed", render);
        document.removeEventListener("keydown", onKey, true);
        overlay.remove();
        root.__bockisStudioTourClose = null;
        if (previousFocus?.isConnected) previousFocus.focus?.();
        if (completed) markComplete().catch((error) => status(error.message || String(error), true));
      };
      const placeCard = (rect) => {
        const margin = 14, gap = 16;
        const width = card.offsetWidth || Math.min(390, innerWidth - 28);
        const height = card.offsetHeight || 220;
        const clampX = (value) => Math.max(margin, Math.min(innerWidth - width - margin, value));
        const clampY = (value) => Math.max(margin, Math.min(innerHeight - height - margin, value));
        const positions = [
          rect.bottom + gap + height <= innerHeight - margin && {left:clampX(rect.left), top:rect.bottom+gap},
          rect.top - gap - height >= margin && {left:clampX(rect.left), top:rect.top-gap-height},
          rect.right + gap + width <= innerWidth - margin && {left:rect.right+gap, top:clampY(rect.top)},
          rect.left - gap - width >= margin && {left:rect.left-gap-width, top:clampY(rect.top)}
        ].filter(Boolean);
        const position = positions[0] || {left:innerWidth-width-margin, top:innerHeight-height-margin};
        card.style.left = `${Math.max(margin, position.left)}px`;
        card.style.top = `${Math.max(margin, position.top)}px`;
      };
      function layout() {
        const target = root.querySelector(steps[index].selector);
        if (!target?.isConnected) {
          spotlight.hidden = true;
          card.style.left = "50%";
          card.style.top = "50%";
          card.style.transform = "translate(-50%, -50%)";
          return;
        }
        const rect = target.getBoundingClientRect();
        const x = Math.max(6, rect.left - 5), y = Math.max(6, rect.top - 5);
        Object.assign(spotlight.style, {
          left:`${x}px`, top:`${y}px`,
          width:`${Math.max(0, Math.min(innerWidth-x-6, rect.width+10))}px`,
          height:`${Math.max(0, Math.min(innerHeight-y-6, rect.height+10))}px`
        });
        spotlight.hidden = false;
        card.style.transform = "none";
        placeCard(rect);
      }
      function onKey(event) {
        if (event.key === "Escape") { event.preventDefault(); close(false); }
        if (event.key !== "Tab") return;
        const buttons = [...card.querySelectorAll("button:not([disabled])")];
        if (!buttons.length) return;
        if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
      }
      function render() {
        if (!overlay.isConnected) return;
        if(central&&navigate){const target={library:"theme-library",colors:"studio-colors",panels:"studio-panels",windows:"windows-style",windhawk:"windows-style",profiles:"profiles"}[steps[index].page];if(target)navigate(target);else showPage(steps[index].page);}else showPage(steps[index].page);
        const step = steps[index];
        card.innerHTML = `<div class="studio-tour-kicker">BOCKIS // ${escapeHtml(local(windows ? "windowsTitle" : "themeTitle"))}<span>${index+1} / ${steps.length}</span></div><h3>${escapeHtml(local(`${step.key}.title`))}</h3><p>${escapeHtml(local(`${step.key}.body`))}</p><div class="studio-tour-actions"><button type="button" data-skip>${escapeHtml(local("skip"))}</button><span>${index ? `<button type="button" data-back>${escapeHtml(local("back"))}</button>` : ""}<button type="button" data-next>${escapeHtml(local(index === steps.length-1 ? "done" : "next"))}</button></span></div>`;
        card.querySelector("[data-skip]").addEventListener("click", () => close(false));
        card.querySelector("[data-back]")?.addEventListener("click", () => {if (index > 0) {index--; render();}});
        card.querySelector("[data-next]").addEventListener("click", () => {
          if (index === steps.length - 1) close(true);
          else {index++; render();}
        });
        layout();
        card.querySelector("[data-next]")?.focus();
      }
      root.__bockisStudioTourClose = close;
      window.addEventListener("resize", layout);
      window.addEventListener("scroll", layout, true);
      window.addEventListener("edex:locale-changed", render);
      document.addEventListener("keydown", onKey, true);
      render();
      return true;
    }
    root.__bockisStartStudioTour = startStudioTour;
    let theme = defaultTheme();
    let selected = "tron";
    let favoriteThemes = new Set(Array.isArray(runtimeSettings?.favoriteThemes) ? runtimeSettings.favoriteThemes : []);
    let inProgress = false;
    root.__bockisIsBusy = () => inProgress;
    let originalTheme = JSON.parse(JSON.stringify(theme));
    let studioBootstrap = null;
    let desktopSettings = {};
    let importedDesktop = null;
    let livePreviewTimer = null;
    let livePreviewActive = false;
    let activeDesktopThemeName = "";
    let activeDesktopPreset = "";
    let currentRuntimeTheme = runtimeTheme && typeof runtimeTheme === "object"
      ? JSON.parse(JSON.stringify(runtimeTheme)) : null;
    let previewClosed = false;
    let designHover = null;
    const designPickers = [];
    const previewQueue = window.BockisThemePreviewQueue.create(
      (draft) => api().themeStudioPreview(draft),
      () => api().themeStudioResetPreview()
    );
    const previewText = (key, values = {}) => window.edexI18n?.t?.(`studio.${key}`, values) || key;
    function updatePreviewSource() {
      const source = get('[data-id="preview-source"]');
      if (!source) return;
      const draftName = selected || previewText("preview.unnamed");
      const color = toHex(theme.colors || {});
      const active = activeDesktopThemeName || previewText("preview.unknown");
      const actualAccent = currentRuntimeTheme?.colors ? toHex(currentRuntimeTheme.colors) : "";
      const paletteMismatch = Boolean(actualAccent && activeDesktopThemeName === selected && actualAccent !== color);
      const nameMismatch = Boolean(activeDesktopThemeName && activeDesktopThemeName !== selected);
      source.textContent = previewText("preview.source", { active, draft: draftName, color })
        + (paletteMismatch ? ` · ${previewText("preview.paletteMismatch", { actual: actualAccent })}` : "");
      if (designHover) source.textContent += ` · ${window.edexI18n?.t?.("studio.design.hover") || "Unverbindliche Vorschau"}: ${designHover.label}`;
      source.dataset.mismatch = String(paletteMismatch || nameMismatch);
      source.title = activeDesktopPreset
        ? previewText("preview.presetHint", { preset: activeDesktopPreset })
        : "";
      const useDesktop = get('[data-act="use-desktop-theme"]');
      if (useDesktop) useDesktop.hidden = !paletteMismatch;
    }
    let activeWindowsFeatures = {};
    let windowsStylePreview = null;
    const managerAccentInput = get('[data-id="windows-manager-accent"]');
    managerAccentInput?.addEventListener("input", () => {
      if (!windowsStylePreview) return;
      windowsStylePreview.model.set("accent", managerAccentInput.value);
      windowsStylePreview.update();
    });
    let windowsStyleIntegration = null;
    let windhawkDraft = null;
    let windhawkArea = "windows-11-taskbar-styler";
    let windhawkGatePlan = null;
    let windhawkGateBusy = false;
    let styleGateStageKey = "";
    const draftStorageKey = "bockis.windowsStyle.v3.draft";
    const styleIds = ["windows-11-taskbar-styler", "windows-11-start-menu-styler", "windows-11-file-explorer-styler"];
    const styleFallback = (key, fallback) => {
      const translated = window.edexI18n?.t?.(`studio.style3.${key}`);
      return translated && translated !== `studio.style3.${key}` ? translated : fallback;
    };
    function persistedStyleDraft() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(draftStorageKey));
        if (!parsed || typeof parsed !== "object") return null;
        for (const id of styleIds) {
          const row = parsed[id];
          if (!row || !["theme", "custom"].includes(row.mode) ||
              ["accent", "background", "text"].some((key) => !validHex(row[key]))) return null;
        }
        return parsed;
      } catch { return null; }
    }
    function storeStyleDraft() {
      try { window.localStorage.setItem(draftStorageKey, JSON.stringify(windhawkDraft)); } catch { /* storage can be blocked in file: context */ }
    }
    function clearStyleDraft() {
      try { window.localStorage.removeItem(draftStorageKey); } catch { /* optional */ }
    }
    function stylePreferencesFromStatus(integration) {
      const source = integration?.beta?.preferences || {};
      const result = {};
      for (const id of styleIds) {
        const value = source[id] || {};
        result[id] = {
          mode: value.mode === "custom" ? "custom" : "theme",
          accent: validHex(value.accent) ? value.accent : "#41d9ff",
          background: validHex(value.background) ? value.background : "#000000",
          text: validHex(value.text) ? value.text : "#ffffff"
        };
      }
      return result;
    }
    const themeDropdown = get('[data-id="themes"]');
    const themeFilter = get('[data-id="theme-filter"]');
    let themeCatalog = { all: [], builtin: [], custom: [] };
    const allThemeNames = () => [...new Set([
      ...(Array.isArray(themeCatalog.all) ? themeCatalog.all : []),
      ...(Array.isArray(themeCatalog.builtin) ? themeCatalog.builtin : []),
      ...(Array.isArray(themeCatalog.custom) ? themeCatalog.custom : [])
    ])].sort((a, b) => a.localeCompare(b));
    const filteredThemeNames = () => {
      const filter = themeFilter?.value || "all";
      const available = allThemeNames();
      if (filter === "favorites") return available.filter((name) => favoriteThemes.has(name));
      if (filter === "all" || !Array.isArray(themeCatalog[filter])) return available;
      // Theme update notifications may only contain the flat list. Do not
      // blank the visible library while category metadata is being refreshed.
      const category = themeCatalog[filter].filter((name) => available.includes(name));
      return category.length ? category : available;
    };
    const status = (message, error = false) => {
      const element = get('[data-id="status"]');
      element.textContent = message;
      element.classList.toggle("studio-error", error);
    };
    function applyPreviewTheme(panel, sample) {
      const colors = sample.colors;
      panel.style.setProperty("--studio-accent", toHex(colors));
      panel.style.setProperty("--studio-text", colors.text || toHex(colors));
      panel.style.setProperty("--studio-heading", colors.heading || colors.text || toHex(colors));
      panel.style.setProperty("--studio-secondary-text", colors.secondaryText || colors.text || toHex(colors));
      panel.style.setProperty("--studio-button-text", colors.buttonText || colors.text || toHex(colors));
      panel.style.setProperty("--studio-bg", colors.black);
      panel.style.setProperty("--studio-surface", colors.light_black);
      panel.style.setProperty("--studio-warning", colors.yellow);
      panel.style.setProperty("--studio-font", `"${sample.cssvars?.font_main || "United Sans Medium"}", "Rajdhani", "Segoe UI", sans-serif`);
      panel.dataset.panelStyle = sample.panelStyle || "square";
      panel.dataset.scrollbarStyle = ["neon", "square", "minimal", "glass"].includes(sample.scrollbar?.variant) ? sample.scrollbar.variant : "neon";
      panel.style.setProperty("--scrollbar-thumb", validHex(sample.scrollbar?.color) ? sample.scrollbar.color : toHex(colors));
      panel.style.setProperty("--scrollbar-track", colors.light_black || "#05080d");
      panel.style.setProperty("--studio-main-font", `"${sample.cssvars?.font_main || "United Sans Medium"}", "Rajdhani", "Segoe UI", sans-serif`);
      panel.style.setProperty("--studio-terminal-font", `"${sample.terminal?.fontFamily || "Fira Mono"}", "Share Tech Mono", Consolas, monospace`);
      panel.dataset.cursorStyle = ["block", "underline", "bar"].includes(sample.terminal?.cursorStyle) ? sample.terminal.cursorStyle : "block";
      panel.style.setProperty("--studio-cursor", sample.terminal?.cursor || sample.terminal?.foreground || toHex(colors));
      // The studio sample uses a CPU panel when the automatic profile is selected.
      window.edexFrameLayouts?.applyVariables?.(panel, sample);
      panel.dataset.frameLayout = window.edexFrameLayouts?.resolve?.(sample, "cpu") || "standard";
      const terminalPreview = panel.querySelector(".studio-preview-terminal, .studio-design-sample-terminal");
      if (terminalPreview) {
        terminalPreview.style.color = sample.terminal?.foreground || toHex(colors);
        terminalPreview.style.backgroundColor = sample.terminal?.background || colors.light_black;
      }
    }
    // A hover is a separate, ephemeral sample, never the editable draft or IPC payload.
    function designSampleTheme(key, value) {
      switch (key) {
        case "panelStyle": return { ...theme, panelStyle: value };
        case "frameLayout": return { ...theme, frameLayout: value };
        case "scrollbarVariant": return { ...theme, scrollbar: { ...theme.scrollbar, variant: value } };
        case "font_main": return { ...theme, cssvars: { ...theme.cssvars, font_main: value } };
        case "terminalFont": return { ...theme, terminal: { ...theme.terminal, fontFamily: value } };
        default: return theme;
      }
    }
    function updatePreview() {
      const visualTheme = designHover ? designSampleTheme(designHover.key, designHover.value) : theme;
      const panel = get(".studio-preview:not(.studio-compare-preview)");
      applyPreviewTheme(panel, visualTheme);
      root.style.setProperty("--studio-main-font", `"${theme.cssvars?.font_main || "United Sans Medium"}", "Rajdhani", "Segoe UI", sans-serif`);
      root.style.setProperty("--studio-terminal-font", `"${theme.terminal?.fontFamily || "Fira Mono"}", "Share Tech Mono", Consolas, monospace`);
      const designSample = get('[data-id="design-sample"]');
      if (designSample) applyPreviewTheme(designSample, visualTheme);
      const afterPreview = get(".studio-compare-preview-after");
      if (afterPreview) applyPreviewTheme(afterPreview, theme);
      designHoverNote.hidden = !designHover;
      designHoverNote.textContent = designHover ? `${window.edexI18n?.t?.("studio.design.hover") || "Unverbindliche Vorschau"}: ${designHover.label}` : "";
      updatePreviewSource();
    }
    function clearDesignHover() {
      designPickers.forEach(picker => picker.clear());
      if (designHover) { designHover = null; updatePreview(); }
    }
    root.__bockisClearDesignHover = () => { clearDesignHover(); designPickers.forEach(picker => picker.collapse()); };
    function refreshDesignPickers() { designPickers.forEach(picker => picker.refresh()); }
    function mountDesignPickers() {
      if (!window.edexDesignPicker) return;
      for (const key of ["panelStyle", "frameLayout", "scrollbarVariant", "font_main", "terminalFont"]) {
        const select = get(`[data-theme-setting="${key}"]`);
        if (!select) continue;
        const label = select.parentElement;
        // A disclosure contains buttons, so it must not be nested in a native label.
        const wrapper = document.createElement("div");
        wrapper.className = label.className;
        wrapper.classList.add("studio-visual-field");
        wrapper.dataset.studioPicker = key;
        label.replaceWith(wrapper);
        wrapper.append(...label.childNodes);
        const caption = wrapper.querySelector("span");
        if (caption) { caption.id = `studio-picker-label-${key}`; select.setAttribute("aria-labelledby", caption.id); }
        const isFont = key === "font_main" || key === "terminalFont";
        const picker = window.edexDesignPicker.attach({select,modal:root,mode:isFont?"fonts":"tiles",closeOnSelect:isFont,fontStack:value=>JSON.stringify(value)+(key==="terminalFont"?', "Share Tech Mono", Consolas, monospace':', "Rajdhani", "Segoe UI", sans-serif'),onOpen:()=>designPickers.forEach(other=>{if(other!==picker)other.collapse();}),
          translate:(k,f)=>{const t=window.edexI18n?.t?.(k);return t&&t!==k?t:f;},
          render:(node,value)=>{
            const sample=designSampleTheme(key,value);
            if(isFont){
              const text=document.createElement("span");text.className="studio-font-sample";text.textContent="Aa 0123";
              text.style.fontFamily=JSON.stringify(value)+(key==="terminalFont"?', "Share Tech Mono", Consolas, monospace':', "Rajdhani", "Segoe UI", sans-serif');
              node.append(text);return;
            }
            // Reuse the production Studio sample styles, not independent mock screenshots.
            const miniature=document.createElement("div");
            miniature.className="studio-design-sample studio-picker-mini";
            miniature.setAttribute("aria-hidden","true");
            miniature.innerHTML='<span class="studio-design-sample-head">SYSTEM <span>●</span></span><span class="studio-frame-metrics"><div><small>CPU</small><b>18%</b></div><div><small>RAM</small><b>42%</b></div></span>';
            if(key==="scrollbarVariant"){
              miniature.innerHTML='<span class="studio-design-sample-head">FILES</span><span class="studio-picker-scroll"><span></span><span></span><span></span><i></i></span>';
            }
            if(key==="panelStyle") sample.frameLayout="standard";
            if(key==="frameLayout") sample.panelStyle="square";
            applyPreviewTheme(miniature,sample);node.append(miniature);
          },
          onHover:value=>{
            if(value!==null && (!root.isConnected || inProgress || get('[data-id="compare"]')?.hidden===false))return;
            if(value===null && designHover?.key!==key)return;
            designHover=value===null?null:{key,value,label:[...select.options].find(o=>o.value===value)?.textContent||value};
            updatePreview();
          }});
        if(picker)designPickers.push(picker);
      }
    }
    function setStudioPreviewOpen(open) {
      if(central)return;
      root.dataset.previewOpen = String(open);
      const previewToggle = get('[data-act="toggle-studio-preview"]');
      previewToggle?.setAttribute("aria-expanded", String(open));
      if (previewToggle) {
        previewToggle.dataset.i18n = open ? "studio.preview.toggle.close" : "studio.preview.toggle.open";
        previewToggle.textContent = window.edexI18n?.t?.(previewToggle.dataset.i18n) || (open ? "Vorschau schließen" : "Vorschau öffnen");
      }
    }
    function scheduleDesktopPreview() {
      if (!livePreviewActive || previewClosed) return;
      clearTimeout(livePreviewTimer);
      livePreviewTimer = setTimeout(() => {
        livePreviewTimer = null;
        void previewQueue.preview(theme).catch((error) => status(errorMessage(error), true));
      }, 250);
    }
    function resetDesktopPreview() {
      clearTimeout(livePreviewTimer);
      livePreviewTimer = null;
      livePreviewActive = false;
      const livePreviewToggle = get('[data-id="live-preview-toggle"]');
      if (livePreviewToggle) livePreviewToggle.checked = false;
      return previewQueue.reset();
    }
    // Called before the settings modal detaches; also safe as a fallback after removal.
    root.__bockisStopDesktopPreview = () => {
      if (previewClosed) return Promise.resolve(false);
      previewClosed = true;
      root.__bockisClearDesignHover?.();
      designPickers.forEach(picker => picker.dispose());
      clearTimeout(livePreviewTimer);
      livePreviewTimer = null;
      livePreviewActive = false;
      return previewQueue.dispose();
    };
    function isDraftDirty() {
      const name = get('[data-id="name"]').value.trim();
      return JSON.stringify(theme) !== JSON.stringify(originalTheme) || name !== selected;
    }
    async function confirmDiscardDraft() {
      return !isDraftDirty() || Boolean(await (window.edexDialog || window).confirm(
        window.edexI18n?.t?.("studio.confirmDiscard") || "Ungespeicherte Theme-Änderungen verwerfen und fortfahren?"
      ));
    }
    root.__bockisConfirmDiscardDraft = confirmDiscardDraft;
    function updateDraftStatus() {
      const name = get('[data-id="name"]').value.trim();
      const dirty = isDraftDirty();
      root.dataset.themeDirty = String(dirty);
      const detail = get('[data-id="library-detail"]');
      if (detail) detail.textContent = `${name || "Neues Theme"} · ${dirty ? "Ungespeicherte Theme-Änderungen" : "Theme gespeichert / unverändert"}`;
      root.dispatchEvent(new CustomEvent("bockis-theme-dirty", { bubbles: true, detail: { dirty } }));
    }
    get('[data-id="name"]').addEventListener("input", updateDraftStatus);
    function refreshInputs() {
      const colors = theme.colors;
      for (const key of ["accent", "black", "light_black", "grey", "text", "heading", "secondaryText", "buttonText", "red", "yellow"]) {
        const value = key === "accent" ? toHex(colors) : (key === "text" ? (colors.text || toHex(colors)) : (["heading", "secondaryText", "buttonText"].includes(key) ? (colors[key] || colors.text || toHex(colors)) : (colors[key] || defaultTheme().colors[key])));
        get(`[data-color="${key}"]`).value = value;
        get(`[data-hex="${key}"]`).value = value;
      }
      for (const [key, value] of [
        ["terminalForeground", theme.terminal?.foreground || toHex(colors)],
        ["terminalBackground", theme.terminal?.background || colors.light_black],
        ["scrollbar", theme.scrollbar?.color || toHex(colors)]
      ]) {
        get(`[data-color="${key}"]`).value = value;
        get(`[data-hex="${key}"]`).value = value;
      }
      for (const [selector, value] of [
        ['[data-theme-setting="font_main"]', theme.cssvars?.font_main || "United Sans Medium"],
        ['[data-theme-setting="terminalFont"]', theme.terminal?.fontFamily || "Fira Mono"]
      ]) {
        const field = get(selector);
        if (![...field.options].some((option) => option.value === value)) {
          const item = document.createElement("option");
          item.value = value;
          item.textContent = `${value} (Theme)`;
          item.dataset.themeCustom = "1";
          field.append(item);
        }
        field.value = value;
      }
      get('[data-theme-setting="panelStyle"]').value = theme.panelStyle || "square";
      get('[data-theme-setting="scrollbarVariant"]').value = theme.scrollbar?.variant || "neon";
      get('[data-theme-setting="frameLayout"]').value = theme.frameLayout || "standard";
      get('[data-theme-setting="frameDensity"]').value = theme.frameDetails?.density || "normal";
      get('[data-theme-setting="frameDividerStyle"]').value = theme.frameDetails?.dividerStyle || "ticks";
      get('[data-theme-setting="frameLineWidth"]').value = String(theme.frameDetails?.lineWidth || 1);
      for (const key of ["tickMarks", "gridDots", "sectionBorders"]) {
        get(`[data-frame-toggle="${key}"]`).checked = theme.frameDetails?.[key] !== false;
      }
      get('[data-theme-setting="terminalCursor"]').value = theme.terminal?.cursorStyle || "block";
      clearDesignHover();
      refreshDesignPickers();
      updatePreview();
      updateDraftStatus();
    }
    function renderWindowsImport(imported) {
      const container = get('[data-id="windows-import-preview"]');
      container.replaceChildren();
      container.hidden = !imported;
      if (!imported) return;
      const cursorCount = Object.keys(imported.cursorScheme?.cursors || {}).length;
      const details = [
        `Importiert: ${imported.displayName || imported.sourceName}`,
        `Wallpaper: ${imported.wallpaper?.path || "nicht enthalten"}`,
        `Cursor-Schema: ${imported.cursorScheme?.name || "nicht enthalten"} (${cursorCount} Cursorpfade)`,
        `Sounds: ${(imported.sounds || []).length}`,
        `Visual-Style: ${imported.visualStyle?.path || "nicht enthalten"}`,
        `Farben: ${Object.values(imported.colors?.entries || {}).filter(Boolean).length} erkannt`
      ];
      for (const text of details) {
        const line = document.createElement("p");
        line.textContent = text;
        container.append(line);
      }
    }
    const windowsFeatures = [
      ["accentColor", "Windows-Akzentfarbe"],
      ["appsDarkMode", "Dunkler Modus für Apps"],
      ["systemDarkMode", "Dunkler Windows-Modus"],
      ["startTaskbarAccent", "Akzentfarbe auf Startmenü und Taskleiste"],
      ["windowTitleAccent", "Akzentfarbe auf Fenstertiteln"],
      ["transparencyEffects", "Windows-Transparenzeffekte"],
      ["taskbarAlignment", "Taskleisten-Ausrichtung"],
      ["taskbarSize", "Taskleisten-Größe (experimentell)"]
    ];
    const windowsText = (key, values) => window.edexI18n?.t?.(`studio.windows.${key}`, values) || key;
    async function setWindowsFeature(id, enabled) {
      const accent = windowsStylePreview?.model.draft().accent || toHex(theme.colors);
      const result = await api().applyWindowsTheme({
        action: "set-feature",
        feature: id,
        enabled,
        rgb: fromHex(accent)
      });
      if (!result.applied) throw new Error(result.error || `Anpassung „${id}“ konnte nicht angewendet werden.`);
      const warning = await refreshHistoryAfterCommit(result.warning);
      return warning ? { ...result, warning } : result;
    }
    function renderWindowsFeatures(features = {}) {
      activeWindowsFeatures = { ...features };
      const container = get('[data-id="windows-features"]');
      container.replaceChildren();
      for (const [id, fallbackLabel] of windowsFeatures) {
        const label = window.edexI18n?.t?.(`studio.windows.feature.${id}`) || fallbackLabel;
        const capability = studioBootstrap?.windowsThemeCapabilities?.features?.[id]?.status;
        const blocked = capability === "unsupported-platform" || capability === "requires-windows-11";
        const row = document.createElement("div");
        row.className = "studio-sync-feature";
        const featureDetails = document.createElement("span");
        featureDetails.className = "studio-sync-feature-label";
        const title = document.createElement("label");
        const toggle = document.createElement("input");
        toggle.type = "checkbox";
        toggle.checked = features[id] === true;
        toggle.disabled = capability === "unsupported-platform" || (blocked && !toggle.checked);
        toggle.addEventListener("change", busy(async () => {
          const enabled = toggle.checked;
          let result;
          try {
            result = await setWindowsFeature(id, enabled);
          } catch (error) {
            toggle.checked = !enabled;
            throw error;
          }
          renderWindowsFeatures(result.features);
          windowsStylePreview?.setAppliedFeatures(result.features);
          const message = windowsText(enabled ? "enabled" : "disabled", { feature: label });
          status(`${message}${result.warning ? ` ${result.warning}` : ""}`, Boolean(result.warning));
        }));
        title.append(toggle, document.createTextNode(label));
        featureDetails.append(title);
        const capabilityKey = {
          "unsupported-platform": "platform",
          "requires-windows-11": "requires11",
          "unknown-build": "unknownBuild",
          experimental: "experimental"
        }[capability];
        if (capabilityKey) {
          const note = document.createElement("small");
          note.textContent = windowsText(`capability.${capabilityKey}`);
          featureDetails.append(note);
        }
        const test = document.createElement("button");
        test.type = "button";
        test.textContent = windowsText("test");
        test.disabled = blocked;
        test.addEventListener("click", busy(async () => {
          const accent = windowsStylePreview?.model.draft().accent || toHex(theme.colors);
          const colorNote = id === "accentColor" ? `\n${window.edexI18n?.t?.("studio.windows.testColor") || "Testfarbe"}: ${accent.toUpperCase()}` : "";
          if (!await (window.edexDialog || window).confirm(`${windowsText("testConfirm", { feature: label })}${colorNote}`)) return;
          const result = await api().applyWindowsTheme({
            action: "test",
            feature: id,
            rgb: fromHex(accent)
          });
          if (!result.applied) throw new Error(result.error || `${label} konnte nicht getestet werden.`);
          const warning = await refreshHistoryAfterCommit(result.warning);
          status(`${windowsText("tested", { feature: label })}${warning ? ` ${warning}` : ""}`, Boolean(warning));
        }));
        const restore = document.createElement("button");
        restore.type = "button";
        restore.textContent = windowsText("restore");
        restore.disabled = capability === "unsupported-platform";
        restore.addEventListener("click", busy(async () => {
          const result = await api().applyWindowsTheme({ action: "restore", feature: id });
          if (!result.applied) throw new Error(result.error || `Kein Backup für „${label}“ vorhanden.`);
          renderWindowsFeatures(result.features);
          windowsStylePreview?.setAppliedFeatures(result.features);
          const warning = await refreshHistoryAfterCommit(result.warning);
          const message = result.previewRestored
            ? (window.edexI18n?.t?.("studio.windows.previewRestored") || "Zustand vor dem Windows-Test wiederhergestellt.")
            : windowsText(result.registryVerified ? "restored" : "disabled", { feature: label });
          status(`${message}${warning ? ` ${warning}` : ""}`, Boolean(warning));
        }));
        row.append(featureDetails, test, restore);
        container.append(row);
      }
    }
    function renderDesktopSettings(settings = desktopSettings) {
      desktopSettings = { ...settings };
      const displays = studioBootstrap?.displays || [];
      const displaySelect = get('[data-id="desktop-display"]');
      displaySelect.replaceChildren();
      for (const display of displays) {
        const option = document.createElement("option");
        option.value = String(display.id);
        option.textContent = `${display.primary ? "Primär" : "Monitor"} ${display.index + 1} · ${display.bounds.width}×${display.bounds.height}`;
        displaySelect.append(option);
      }
      displaySelect.value = String(studioBootstrap?.displayId ?? displays[0]?.id ?? "");
      const wallpaperSelect = get('[data-id="desktop-wallpaper"]');
      wallpaperSelect.replaceChildren();
      for (const wallpaper of studioBootstrap?.wallpapers || []) {
        const option = document.createElement("option");
        option.value = wallpaper.id;
        option.textContent = wallpaper.label;
        wallpaperSelect.append(option);
      }
      get('[data-id="desktop-sync"]').checked = desktopSettings.desktopSyncAcrossDisplays !== false;
      get('[data-id="desktop-grid"]').value = String(desktopSettings.gridSize || 32);
      get('[data-id="desktop-icons"]').value = desktopSettings.desktopIconPack || "standard";
      get('[data-id="desktop-cursor"]').value = desktopSettings.desktopCursorPack || "system";
      get('[data-id="panel-opacity"]').value = String(desktopSettings.panelOpacity || 100);
      get('[data-id="opacity-label"]').textContent = `${desktopSettings.panelOpacity || 100}%`;
      get('[data-id="contrast-mode"]').value = desktopSettings.contrastMode || "standard";
      updateSelectedWallpaper();
    }
    function updateSelectedWallpaper() {
      const displayId = get('[data-id="desktop-display"]').value;
      const sync = get('[data-id="desktop-sync"]').checked;
      const wallpaper = sync
        ? desktopSettings.wallpaper
        : desktopSettings.displayWallpapers?.[displayId] || desktopSettings.wallpaper;
      get('[data-id="desktop-wallpaper"]').value = wallpaper || "grid";
    }
    function renderProfileBackups(backups) {
      const select = get('[data-id="profile-backups"]');
      select.replaceChildren();
      for (const backup of backups) {
        const option = document.createElement("option");
        option.value = backup.id;
        option.textContent = `${backup.name} · ${new Date(backup.createdAt).toLocaleString()}`;
        select.append(option);
      }
      if (!backups.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Noch keine Backups";
        select.append(option);
      }
    }
    async function refreshProfileHistory() {
      const [backups, activity] = await Promise.all([
        api().themeStudioListBackups(),
        api().themeStudioActivity()
      ]);
      renderProfileBackups(backups);
      const list = get('[data-id="activity"]');
      list.replaceChildren();
      if (!activity.length) {
        const item = document.createElement("li");
        item.textContent = "Noch keine Änderungen protokolliert.";
        list.append(item);
      }
      for (const entry of activity) {
        const item = document.createElement("li");
        item.textContent = `${new Date(entry.at).toLocaleString()} · ${entry.action} · ${entry.name}`;
        list.append(item);
      }
    }
    async function refreshHistoryAfterCommit(warning) {
      if (warning) return warning;
      try {
        await refreshProfileHistory();
        return "";
      } catch (error) {
        const message = errorMessage(error);
        return window.edexI18n?.t?.("studio.historyUnavailable", { error: message })
          || `Verlauf und Backupliste konnten nicht aktualisiert werden: ${message}`;
      }
    }
    async function refreshWindowsRecovery() {
      const indicator = get('[data-id="windows-recovery-status"]');
      const button = get('[data-act="windows-emergency-restore"]');
      const recovery = await api().themeStudioWindowsRecoveryStatus();
      if (!recovery.available) {
        indicator.textContent = "Windows-Registry-Backup ist auf dieser Plattform nicht verfügbar.";
        button.disabled = true;
        return;
      }
      if (!recovery.backupValid) {
        indicator.textContent = `Windows-Backup ist ungültig: ${recovery.error || "Formatfehler"}`;
      } else if (recovery.pendingRecovery) {
        indicator.textContent = recovery.transactionValid
          ? "Eine unterbrochene Transaktion wartet auf Wiederherstellung."
          : `Transaktionsjournal ist beschädigt: ${recovery.error || "Formatfehler"}`;
      } else if (recovery.backupEntries) {
        indicator.textContent = `Backup geprüft: ${recovery.backupEntries} verwaltete Registry-Werte sind gesichert.`;
      } else {
        indicator.textContent = "Kein offenes Registry-Backup vorhanden.";
      }
      button.disabled = !recovery.pendingRecovery && recovery.backupEntries === 0;
    }
    function windhawkRuntimeMessage(integration) {
      const beta = integration?.beta || {};
      const messages = {
        "not-installed": ["runtimeMissing", "Windhawk ist nicht installiert. Der geprüfte Installer ist im Einrichtungsassistenten verfügbar."],
        "cli-missing": ["cliMissing", "Windhawk wurde gefunden. Die CLI fehlt. Prüfe die Installation oder richte die unterstützte Beta ein."],
        "cli-unavailable": ["cliUnavailable", "Die Windhawk-CLI konnte nicht abgefragt werden. Prüfe Windhawk und aktualisiere den Status."],
        "incompatible": ["cliIncompatible", "Windhawk-CLI {version} erkannt. Die automatische Integration unterstützt {requiredVersion}."],
        "discovery-failed": ["discoveryFailed", "Die Windhawk-Installation konnte nicht geprüft werden. Aktualisiere den Status."]
      };
      const [key, fallback] = messages[beta.cliState] || (beta.available
        ? ["runtime", "Windhawk 2.0.0-beta.1 mit CLI erkannt. Die Farbsynchronisierung ist optional."]
        : ["unavailable", "Für die Farbsynchronisierung wird Windhawk 2.0.0-beta.1 mit CLI benötigt."]);
      const vars = { version: beta.version || "", requiredVersion: beta.requiredVersion || "2.0.0-beta.1" };
      const message = (window.edexI18n?.t?.(`studio.windhawk.beta.${key}`, vars) || fallback)
        .replace("{version}", vars.version).replace("{requiredVersion}", vars.requiredVersion);
      return beta.cliDetail ? `${message} (${beta.cliDetail})` : message;
    }
    function renderWindowsStyleStatus(integration) {
      windowsStyleIntegration = integration;
      const statusElement = get('[data-id="windows-style-status"]');
      const betaStatus = get('[data-id="windhawk-beta-status"]');
      const enable = get('[data-act="windhawk-beta-enable"]');
      const disable = get('[data-act="windhawk-beta-disable"]');
      const container = get('[data-id="windows-style-mods"]');
      const managerList = get('[data-id="windhawk-manager-list"]');
      const managerApply = get('[data-act="windhawk-manager-setup"]');
      const beta = integration.beta || {};
      const managerText = (key, fallback, args) => {
        const id = `studio.windhawk.manager.${key}`;
        const value = window.edexI18n?.t?.(id, args);
        return value && value !== id && value !== `[missing:${id}]` ? value : fallback;
      };
      const local = (key) => window.edexI18n?.t?.(`studio.windhawk.beta.${key}`);
      container.replaceChildren();
      managerList.replaceChildren();
      if (!integration.supportedPlatform) {
        statusElement.textContent = "BOCKIS Windows Style Integration ist nur unter Windows verfügbar.";
      } else {
        statusElement.textContent = windhawkRuntimeMessage(integration);
      }
      for (const mod of integration.mods || []) {
        const row = document.createElement("div");
        row.className = "studio-windhawk-mod";
        const details = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = mod.name;
        const note = document.createElement("small");
        const check = (beta.modChecks || []).find((item) => item.id === mod.id);
        note.textContent = beta.available
          ? check?.ready ? (window.edexI18n?.t?.("studio.windhawk.simple.ready") || "Installiert und bereit")
            : check?.reason ? check.reason
              : typeof check?.installed !== "boolean" ? styleFallback("statusUnavailable", "Status nicht verfügbar")
              : !check.installed ? managerText("missing", "Nicht installiert")
                : !check.compatible ? managerText("outdated", "Mod-Version nicht kompatibel")
                  : !check.scopeActive ? managerText("scope", "Benutzerkonfiguration fehlt")
                    : !check.enabled ? managerText("disabled", "Deaktiviert") : local("modRequired")
          : mod.status === "manual-verification-required"
          ? "Installations- und Einstellungsstatus ist mit Windhawk 1.x nicht über eine unterstützte CLI prüfbar."
          : mod.status === "requires-windhawk"
            ? "Windhawk wird für dieses Mod benötigt."
            : mod.status === "blocked-by-runtime"
              ? "Runtime-Version nicht kompatibel oder nicht geprüft."
              : "Nur unter Windows verfügbar.";
        details.append(title, note);
        if (check?.installed === true) {
          const unknown = managerText("unknown", "unbekannt");
          const fields = {
            version: check.version || unknown,
            activation: check.nuked ? managerText("blocked", "Von Windhawk gesperrt")
              : check.enabled ? managerText("enabled", "Aktiviert") : managerText("disabled", "Deaktiviert"),
            scope: check.scopeActive === true ? managerText("scopeActive", "aktiv")
              : check.scopeActive === false ? managerText("scopeInactive", "inaktiv") : unknown
          };
          const facts = document.createElement("small");
          facts.textContent = managerText("modFacts",
            `Version ${fields.version} · ${fields.activation} · Benutzerkonfiguration ${fields.scope}`, fields);
          details.append(facts);
        }
        const open = document.createElement("button");
        open.type = "button";
        open.textContent = beta.available
          ? (window.edexI18n?.t?.("studio.windhawk.simple.openNative") || "In Windhawk öffnen")
          : (window.edexI18n?.t?.("studio.windhawk.simple.openWeb") || "Mod-Webseite öffnen");
        open.disabled = !integration.supportedPlatform;
        open.addEventListener("click", busy(async () => {
          const result = await api().themeStudioWindhawkOpenMod(mod.id);
          status(result.native ? `${mod.name} in Windhawk geöffnet.` : `${mod.name} auf der offiziellen Windhawk-Seite geöffnet.`);
        }));
        row.append(details, open);
        container.append(row);
        // All checkboxes default to unchecked. Nothing gets installed on page open.
        const selection = document.createElement("label");
        selection.className = "studio-windhawk-manager-item";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.dataset.windhawkProvisionId = mod.id;
        checkbox.disabled = !beta.available || typeof check?.installed !== "boolean" || check.ready ||
          Boolean(check.installed && (!check.compatible || check.nuked || check.scopeActive === null)) ||
          Boolean(beta.enabled) || Boolean(beta.pendingMods?.length);
        const text = document.createElement("span");
        const titleText = document.createElement("strong");
        titleText.textContent = mod.name;
        const explanation = document.createElement("small");
        explanation.textContent = check?.ready ? managerText("ready", "Bereits eingerichtet")
          : !beta.available ? managerText("needsCli", "Windhawk 2.0 Beta benötigt")
            : check?.reason ? check.reason
            : check?.installed && !check?.compatible ? managerText("outdated", "Mod-Version nicht kompatibel")
              : !check?.installed ? managerText("willInstall", "Aus offiziellem Katalog installieren")
                : managerText("willConfigure", "Für diesen Windows-Benutzer einrichten");
        text.append(titleText, explanation);
        selection.append(checkbox, text);
        checkbox.addEventListener("change", () => {
          managerApply.disabled = !managerList.querySelector('input[data-windhawk-provision-id]:checked');
        });
        managerList.append(selection);
      }
      managerApply.disabled = true;
      // Editing and previewing are always available, even before Windhawk is installed.
      // An unsaved draft survives status refresh, wizard cancellation and studio reopening.
      if (!windhawkDraft) windhawkDraft = persistedStyleDraft() || stylePreferencesFromStatus(integration);
      const editor = get('[data-id="windhawk-simple-editor"]');
      const tabs = get('[data-id="style3-tabs"]');
      const display = get('[data-id="style3-demo"]');
      const submit = get('[data-act="windhawk-simple-save"]');
      const idLabels = {
        "windows-11-taskbar-styler": ["taskbar", "Taskleiste"],
        "windows-11-start-menu-styler": ["start", "Startmenü"],
        "windows-11-file-explorer-styler": ["explorer", "Datei-Explorer"]
      };
      const translate = (key, fallback) => {
        const value = window.edexI18n?.t?.(`studio.windhawk.simple.${key}`);
        return value && value !== `studio.windhawk.simple.${key}` ? value : fallback;
      };
      function updateStyle3Demo() {
        const choice = windhawkDraft[windhawkArea];
        const custom = choice.mode === "custom";
        const bg = custom ? choice.background : (windhawkArea === styleIds[0] ? theme.colors.black : theme.colors.light_black);
        const fg = custom ? choice.text : theme.colors.text;
        const accent = custom ? choice.accent : toHex(theme.colors);
        display.style.setProperty("--style3-bg", validHex(bg) ? bg : "#101c2b");
        display.style.setProperty("--style3-fg", validHex(fg) ? fg : "#ecf8ff");
        display.style.setProperty("--style3-accent", validHex(accent) ? accent : "#41d9ff");
        const title = display.querySelector('[data-style3-preview-title]');
        if (title) title.textContent = styleFallback("previewTitle", "Vorschau") + " · " + translate(idLabels[windhawkArea][0], idLabels[windhawkArea][1]);
        display.dataset.styleArea = windhawkArea;
        get('[data-id="style3-draft"]').textContent = styleFallback("notApplied", "Entwurf: Noch keine Windows-Änderungen vorgenommen.");
        submit.textContent = styleFallback("apply", "Dieses Windows-Element anwenden") + " · " + translate(idLabels[windhawkArea][0], idLabels[windhawkArea][1]);
      }
      // Static illustrative Windows UI. Never accesses OS personalization APIs.
      display.innerHTML = '<div class="style3-demo-title" data-style3-preview-title></div><div class="style3-demo-desktop"><div class="style3-demo-file"><span>▣ <span data-style3-file-title></span></span><div class="style3-demo-file-body">▤　▣　▥</div></div><div class="style3-demo-start"><span>⊞ <span data-style3-start-title></span></span><div>▦　◈　▤</div></div><div class="style3-demo-taskbar">⊞　⌕　▣　▤　⚙</div></div>';
      display.querySelector('[data-style3-file-title]').textContent = translate("explorer", "Datei-Explorer");
      display.querySelector('[data-style3-start-title]').textContent = translate("start", "Startmenü");
      tabs.replaceChildren();
      editor.replaceChildren();
      for (const [modId, [localId, fallbackName]] of Object.entries(idLabels)) {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.setAttribute("role", "tab");
        tab.dataset.style3Area = modId;
        tab.textContent = translate(localId, fallbackName);
        tab.setAttribute("aria-selected", String(windhawkArea === modId));
        tab.addEventListener("click", () => {
          windhawkArea = modId;
          for (const item of tabs.querySelectorAll("button")) item.setAttribute("aria-selected", String(item.dataset.style3Area === modId));
          for (const item of editor.querySelectorAll("fieldset")) item.dataset.style3Selected = String(item.dataset.windhawkId === modId);
          updateStyle3Demo();
        });
        tabs.append(tab);
        const preference = windhawkDraft[modId];
        const card = document.createElement("fieldset");
        card.className = "studio-windhawk-simple-card";
        card.dataset.windhawkId = modId;
        card.dataset.style3Selected = String(modId === windhawkArea);
        const legend = document.createElement("legend");
        legend.textContent = translate(localId, fallbackName);
        card.append(legend);
        const modeLabel = document.createElement("label");
        modeLabel.textContent = translate("mode", "Farbquelle");
        const mode = document.createElement("select");
        mode.dataset.windhawkField = "mode";
        for (const [value, key, fallback] of [["theme", "theme", "eDEX-Theme"], ["custom", "custom", "Eigene Farben"]]) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = translate(key, fallback);
          mode.append(option);
        }
        mode.value = preference.mode;
        modeLabel.append(mode);
        card.append(modeLabel);
        const swatches = document.createElement("div");
        swatches.className = "studio-windhawk-simple-fields";
        for (const [field, fallback] of [["accent", "Akzent"], ["background", "Hintergrund"], ["text", "Text"]]) {
          const label = document.createElement("label");
          label.textContent = translate(field, fallback);
          const color = document.createElement("input");
          color.type = "color";
          color.dataset.windhawkField = field;
          color.value = validHex(preference[field]) ? preference[field] : "#000000";
          color.disabled = mode.value !== "custom";
          const hex = document.createElement("small");
          hex.textContent = color.value.toUpperCase();
          color.addEventListener("input", () => {
            windhawkDraft[modId][field] = color.value;
            hex.textContent = color.value.toUpperCase();
            storeStyleDraft();
            updateStyle3Demo();
          });
          label.append(color, hex);
          swatches.append(label);
        }
        mode.addEventListener("change", () => {
          windhawkDraft[modId].mode = mode.value;
          swatches.querySelectorAll('input[type="color"]').forEach((input) => { input.disabled = mode.value !== "custom"; });
          storeStyleDraft();
          updateStyle3Demo();
        });
        card.append(swatches);
        editor.append(card);
      }
      updateStyle3Demo();
      const pending = Array.isArray(beta.pendingMods) && beta.pendingMods.length > 0;
      betaStatus.textContent = beta.enabled
        ? local("active")
        : pending
          ? local("pending")
          : beta.available ? local("inactive") : local("unavailable");
      enable.disabled = !beta.available || beta.enabled || pending || !(beta.modChecks?.length === 3 && beta.modChecks.every((item) => item.ready));
      disable.disabled = !beta.enabled && !pending;
    }
    function styleElementName(id) {
      const names = {
        "windows-11-taskbar-styler": styleFallback("taskbar", "Taskleiste"),
        "windows-11-start-menu-styler": styleFallback("start", "Startmenü"),
        "windows-11-file-explorer-styler": styleFallback("explorer", "Datei-Explorer")
      };
      return names[id] || id;
    }
    let styleGatePreviousFocus = null;
    const gateElement = (id) => get(`[data-id="style3-gate-${id}"]`);
    function setGateFeedback(message = "", error = false) {
      const node = gateElement("feedback");
      node.textContent = message;
      node.hidden = !message;
      node.dataset.error = String(Boolean(error));
    }
    function setGateBusy(busyState) {
      windhawkGateBusy = busyState;
      const gate = get('[data-id="style3-gate"]');
      gate.setAttribute("aria-busy", String(busyState));
      const action = get('[data-act="style3-gate-action"]');
      const refresh = get('[data-act="style3-gate-refresh"]');
      const cancel = get('[data-act="style3-gate-cancel"]');
      refresh.disabled = busyState;
      cancel.disabled = busyState;
      if (busyState) action.disabled = true;
      else updateStyleGateConsent();
    }
    function updateStyleGateConsent() {
      const stage = windhawkGatePlan?.stage;
      if (!stage) return;
      const consent = gateElement("consent");
      const upgrade = gateElement("upgrade");
      get('[data-act="style3-gate-action"]').disabled = windhawkGateBusy ||
        stage === "unsupported" ||
        (["runtime", "mod", "apply"].includes(stage) && !consent.checked) ||
        (stage === "runtime" && Boolean(windhawkGatePlan?.existingVersion) && !upgrade.checked);
    }
    function closeStyleGate(force = false) {
      if (windhawkGateBusy && !force) return;
      const gate = get('[data-id="style3-gate"]');
      gate.hidden = true;
      windhawkGatePlan = null;
      styleGateStageKey = "";
      setGateFeedback();
      if (styleGatePreviousFocus?.isConnected) styleGatePreviousFocus.focus();
      styleGatePreviousFocus = null;
    }
    function renderStyleGate() {
      const gate = get('[data-id="style3-gate"]');
      if (gate.hidden) return;
      windhawkGatePlan = window.BockisWindowsStyleFlow.plan(windowsStyleIntegration, windhawkArea);
      const { stage, modId, existingVersion, cause } = windhawkGatePlan;
      const heading = gateElement("heading");
      const description = gateElement("description");
      const note = gateElement("note");
      const checklist = gateElement("checklist");
      const action = get('[data-act="style3-gate-action"]');
      const steps = {
        unsupported: ["Windows erforderlich", "Die Vorschau ist verfügbar, anwenden lässt sich das Styling nur auf Windows.", ""],
        runtime: ["Zusätzliche Komponente erforderlich", "Für die direkte Anpassung wird Windhawk 2.0 Beta benötigt.", "Windhawk-Installer öffnen"],
        diagnostic: ["Windhawk-Prüffehler", windhawkGatePlan.reason || windhawkRuntimeMessage(windowsStyleIntegration), "Erweiterte Einstellungen öffnen"],
        mod: ["Erweiterung erforderlich", `Der Styler für ${styleElementName(modId)} muss eingerichtet werden.`, "Erweiterung einrichten"],
        incompatible: ["Windhawk-Mod aktualisieren", `Der Styler für ${styleElementName(modId)} ist veraltet.`, "In Windhawk öffnen"],
        recovery: ["Wiederherstellung erforderlich", "Bitte zuerst die offene Windhawk-Wiederherstellung abschließen.", "Erweiterte Einstellungen öffnen"],
        apply: ["Windows-Stil übernehmen", `Die Erweiterung für ${styleElementName(modId)} ist einsatzbereit.`, "Jetzt anwenden"]
      };
      const [fallbackHeading, fallbackBody, fallbackAction] = steps[stage];
      heading.textContent = styleFallback(stage === "diagnostic" ? "statusError" : `${stage}Heading`, fallbackHeading);
      description.textContent = stage === "diagnostic" ? fallbackBody
        : styleFallback(`${stage}Description`, fallbackBody).replaceAll("{element}", styleElementName(modId));
      action.textContent = styleFallback(stage === "diagnostic" ? "recoveryAction" : `${stage}Action`, fallbackAction);
      const stageKey = `${stage}:${modId}:${existingVersion || ""}:${cause || ""}`;
      if (stageKey !== styleGateStageKey) {
        gateElement("consent").checked = false;
        gateElement("upgrade").checked = false;
        styleGateStageKey = stageKey;
        setGateFeedback();
      }
      const askConsent = ["runtime", "mod", "apply"].includes(stage);
      gateElement("consent-wrap").hidden = !askConsent;
      gateElement("consent-label").textContent = stage === "runtime"
        ? styleFallback("consentRuntime", "Ich stimme dem Download und dem Start des offiziellen Windhawk-Installers zu.")
        : stage === "mod"
          ? styleFallback("consentMod", "Ich stimme der Einrichtung dieses Windhawk-Mods für mein Benutzerkonto zu.")
          : styleFallback("consentApply", "Ich möchte diese Farben jetzt auf Windows anwenden.");
      gateElement("upgrade-wrap").hidden = stage !== "runtime" || !existingVersion;
      gateElement("upgrade-label").textContent = styleFallback("consentUpgrade", "Ich stimme dem Upgrade meiner vorhandenen Windhawk-Installation auf die Beta zu.");
      checklist.replaceChildren();
      const beta = windowsStyleIntegration?.beta || {};
      const check = (beta.modChecks || []).find((item) => item.id === modId);
      const modStatus = !check ? styleFallback("statusUnavailable", "Status nicht verfügbar")
        : check.reason ? `${styleFallback("statusError", "Prüffehler")}: ${check.reason}`
        : !check.installed ? styleFallback("statusNotInstalled", "nicht installiert")
        : check.compatible === false ? `${styleFallback("statusIncompatible", "Version nicht unterstützt")}: ${check.version || "?"}`
        : !check.scopeActive ? styleFallback("statusUser", "Benutzerkonfiguration fehlt oder ist inaktiv")
        : !check.enabled ? styleFallback("statusDisabled", "Mod deaktiviert")
        : styleFallback("ready", "bereit");
      for (const [label, ready, detail] of [
        ["Windhawk 2.0 Beta", Boolean(beta.available), beta.available ? styleFallback("ready", "bereit") : windhawkRuntimeMessage(windowsStyleIntegration)],
        [styleElementName(modId) + " / Styler", Boolean(check?.ready), modStatus]
      ]) {
        const row = document.createElement("li");
        row.textContent = `${ready ? "✓" : "○"} ${label}: ${detail}`;
        checklist.append(row);
      }
      note.textContent = stage === "runtime" && existingVersion
        ? styleFallback("upgradeWarning", "Ein Upgrade benötigt gesonderte Zustimmung.")
        : stage === "runtime" ? styleFallback("betaWarning", "Der Installer wird sichtbar geöffnet.")
        : stage === "apply" ? styleFallback("restoreNote", "Fremde Mod-Regeln bleiben erhalten.")
        : windhawkGatePlan.reason || "";
      updateStyleGateConsent();
    }
    function openStyleGate() {
      const gate = get('[data-id="style3-gate"]');
      if (!gate.hidden) return;
      styleGatePreviousFocus = document.activeElement;
      gate.hidden = false;
      renderStyleGate();
      get('[data-id="style3-gate-consent"]').focus();
    }
    gateElement("consent").addEventListener("change", updateStyleGateConsent);
    gateElement("upgrade").addEventListener("change", updateStyleGateConsent);
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !get('[data-id="style3-gate"]').hidden) {
        event.stopPropagation(); event.preventDefault();
        if (!windhawkGateBusy) closeStyleGate();
      }
    }, true);
    async function advanceStyleGate() {
      if (!windhawkGatePlan) return;
      const { stage, modId, existingVersion } = windhawkGatePlan;
      if (["runtime", "mod", "apply"].includes(stage) && !gateElement("consent").checked) return;
      if (stage === "runtime" && existingVersion && !gateElement("upgrade").checked) return;
      if (stage === "runtime") {
        const allowUpgrade = Boolean(existingVersion) && gateElement("upgrade").checked;
        const result = await api().themeStudioWindhawkRuntimeInstall(true, allowUpgrade);
        setGateFeedback(result.alreadyInstalled
          ? styleFallback("runtimeReady", "Windhawk ist bereits installiert. Erneut prüfen.")
          : styleFallback("runtimeLaunched", "Windhawk-Installer geöffnet. Installation abschließen und anschließend erneut prüfen."));
        return;
      }
      if (stage === "mod") {
        const result = await api().themeStudioWindhawkProvision([modId], true);
        // An unsuccessful provisioning operation must be shown before the next
        // status refresh; never hide its error in the main settings footer.
        if (!result?.ok) throw new Error((result?.failures || []).map((item) => `${item.id}: ${item.error}`).join("; ") || "Windhawk hat die Einrichtung nicht bestätigt.");
        await refreshWindowsStyleStatus();
        renderStyleGate();
        if (windhawkGatePlan?.stage !== "apply") {
          throw new Error(`Die Erweiterung wurde bearbeitet, ist aber noch nicht einsatzbereit: ${windhawkGatePlan?.reason || "Bitte den Windhawk-Status prüfen."}`);
        }
        setGateFeedback(styleFallback("modReady", "Erweiterung eingerichtet. Du kannst die Farben jetzt anwenden."));
        return;
      }
      if (stage === "incompatible") {
        await api().themeStudioWindhawkOpenMod(modId);
        setGateFeedback(styleFallback("openedMod", "Mod in Windhawk geöffnet. Nach der Aktualisierung erneut prüfen."));
        return;
      }
      if (stage === "recovery" || stage === "diagnostic") {
        closeStyleGate(true);
        get('[data-id="style3-advanced"]').open = true;
        get('[data-id="windhawk-beta-status"]').scrollIntoView?.({ behavior: "smooth", block: "center" });
        return;
      }
      if (stage === "apply") {
        const result = await api().themeStudioWindhawkApplySelected(modId, windhawkDraft, true);
        windhawkDraft[modId] = { ...result.preferences[modId] };
        storeStyleDraft();
        await refreshWindowsStyleStatus();
        closeStyleGate(true);
        status(styleFallback("applied", "Windhawk-Regeln gespeichert und geprüft. Die sichtbare Wirkung prüfst du direkt im Windows-Element."));
        return result;
      }
    }
    // Dedicated modal controls: errors and progress MUST stay inside the dialog.
    for (const actionName of ["style3-gate-action", "style3-gate-refresh", "style3-gate-cancel"]) {
      get(`[data-act="${actionName}"]`).addEventListener("click", async () => {
        if (windhawkGateBusy) return;
        if (actionName === "style3-gate-cancel") return closeStyleGate();
        setGateFeedback(actionName === "style3-gate-refresh"
          ? styleFallback("checking", "Windhawk-Status wird geprüft …")
          : styleFallback("working", "Windhawk-Aktion läuft …"));
        setGateBusy(true);
        try {
          if (actionName === "style3-gate-refresh") {
            await refreshWindowsStyleStatus();
            renderStyleGate();
            setGateFeedback(styleFallback("checked", "Status aktualisiert. Der Entwurf bleibt erhalten."));
          } else {
            await advanceStyleGate();
          }
        } catch (error) {
          setGateFeedback(`${styleFallback("actionFailed", "Aktion fehlgeschlagen")}: ${errorMessage(error)}`, true);
        } finally {
          setGateBusy(false);
        }
      });
    }
    async function refreshWindowsStyleStatus() {
      const statusElement = get('[data-id="windows-style-status"]');
      try {
        renderWindowsStyleStatus(await api().themeStudioWindowsStyleStatus());
      } catch (error) {
        statusElement.textContent = `Windhawk-Status konnte nicht geprüft werden: ${error.message || String(error)}`;
        throw error;
      }
    }
    async function setWindowsStyle(enabled) {
      let result;
      let failure;
      try {
        result = await api().themeStudioSetWindowsStyle(enabled, enabled);
      } catch (error) {
        failure = error;
      }
      try {
        await refreshWindowsStyleStatus();
      } catch (error) {
        if (failure) throw new Error(`${errorMessage(failure)}; ${errorMessage(error)}`);
        throw error;
      }
      if (failure) throw failure;
      const key = enabled
        ? result.contrastFallback ? "enabledContrast" : "enabled"
        : "disabled";
      return status(window.edexI18n?.t?.(`studio.windhawk.beta.${key}`), Boolean(result.contrastFallback));
    }
    function renderComparison() {
      clearDesignHover();
      const container = get('[data-id="compare"]');
      const sourcePreview = get(".studio-preview:not(.studio-compare-preview)");
      const sourceHeight = Math.max(360, Math.round(sourcePreview.getBoundingClientRect().height || sourcePreview.offsetHeight || 360));
      sourcePreview.hidden = true;
      container.replaceChildren();
      container.classList.add("studio-compare-slider");
      const viewport = document.createElement("div");
      viewport.className = "studio-compare-viewport";
      viewport.style.height = `${sourceHeight}px`;
      const beforeLayer = document.createElement("div");
      beforeLayer.className = "studio-compare-before";
      const divider = document.createElement("div");
      divider.className = "studio-compare-divider";
      divider.setAttribute("aria-hidden", "true");
      const beforeLabel = document.createElement("span");
      beforeLabel.className = "studio-compare-label studio-compare-label-before";
      beforeLabel.textContent = activeDesktopThemeName || "Aktiver Desktop";
      const afterLabel = document.createElement("span");
      afterLabel.className = "studio-compare-label studio-compare-label-after";
      afterLabel.textContent = selected || "Entwurf";
      const compareButton = document.createElement("button");
      compareButton.type = "button";
      compareButton.className = "studio-compare-toggle";
      compareButton.textContent = "↔";
      compareButton.title = "Vergleich schließen";
      compareButton.setAttribute("aria-label", "Vergleich schließen");
      compareButton.addEventListener("click", () => {
        container.hidden = true;
        sourcePreview.hidden = false;
      });
      const beforePreview = sourcePreview.cloneNode(true);
      const afterPreview = sourcePreview.cloneNode(true);
      beforePreview.hidden = false;
      afterPreview.hidden = false;
      beforePreview.className = "studio-preview studio-compare-preview studio-compare-preview-before";
      afterPreview.className = "studio-preview studio-compare-preview studio-compare-preview-after";
      applyPreviewTheme(beforePreview, currentRuntimeTheme || originalTheme);
      applyPreviewTheme(afterPreview, theme);
      viewport.append(afterPreview);
      beforeLayer.append(beforePreview);
      viewport.append(beforeLayer, divider);
      const range = document.createElement("input");
      range.type = "range";
      range.className = "studio-compare-range";
      range.min = "0";
      range.max = "100";
      range.value = "50";
      range.step = "1";
      range.setAttribute("aria-label", "Vorher-Nachher-Vergleich");
      const updateSlider = () => {
        const position = Number(range.value);
        beforePreview.style.width = `${viewport.getBoundingClientRect().width}px`;
        beforeLayer.style.width = `${position}%`;
        divider.style.left = `${position}%`;
      };
      range.addEventListener("input", updateSlider);
      viewport.append(beforeLabel, afterLabel, compareButton);
      container.append(viewport, range);
      container.hidden = false;
      updateSlider();
    }
    async function saveDesktopSettings() {
      const wallpaper = get('[data-id="desktop-wallpaper"]').value;
      const displayId = get('[data-id="desktop-display"]').value;
      const sync = get('[data-id="desktop-sync"]').checked;
      const displayWallpapers = { ...(desktopSettings.displayWallpapers || {}) };
      const displays = studioBootstrap?.displays || [];
      if (sync) {
        for (const display of displays) displayWallpapers[String(display.id)] = wallpaper;
      } else if (displayId) {
        displayWallpapers[displayId] = wallpaper;
      }
      const gridValue = Number(get('[data-id="desktop-grid"]').value);
      const patch = {
        wallpaper,
        displayWallpapers,
        desktopSyncAcrossDisplays: sync,
        gridSize: Number.isFinite(gridValue) ? Math.max(12, Math.min(96, Math.round(gridValue))) : 32,
        desktopIconPack: get('[data-id="desktop-icons"]').value,
        desktopCursorPack: get('[data-id="desktop-cursor"]').value,
        panelOpacity: Number(get('[data-id="panel-opacity"]').value),
        contrastMode: get('[data-id="contrast-mode"]').value
      };
      const result = await api().saveSettings(patch);
      desktopSettings = result.settings || { ...desktopSettings, ...patch };
      await refreshProfileHistory();
      status("Desktop-Optionen gespeichert und synchronisiert.");
    }
    function updateColor(key, value) {
      if (!validHex(value)) return false;
      if (key === "accent") Object.assign(theme.colors, fromHex(value));
      else if (key === "terminalForeground" || key === "terminalBackground") {
        theme.terminal = { ...(theme.terminal || {}), [key === "terminalForeground" ? "foreground" : "background"]: value.toLowerCase() };
      } else if (key === "scrollbar") {
        theme.scrollbar = { ...(theme.scrollbar || {}), color: value.toLowerCase() };
      } else theme.colors[key] = value.toLowerCase();
      refreshInputs();
      scheduleDesktopPreview();
      return true;
    }
    for (const input of root.querySelectorAll("[data-color]")) {
      input.addEventListener("input", () => updateColor(input.dataset.color, input.value));
    }
    for (const input of root.querySelectorAll("[data-hex]")) {
      input.addEventListener("change", () => {
        if (!updateColor(input.dataset.hex, input.value)) {
          refreshInputs();
          status("Ungültige Farbe – bitte #RRGGBB verwenden.", true);
        }
      });
    }
    function setThemeOptions(themes, name) {
      if (!Array.isArray(themes) || themes.some((item) => typeof item !== "string")) {
        throw new Error("Theme-Liste ist ungültig.");
      }
      themeDropdown.replaceChildren();
      for (const item of themes) {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        themeDropdown.append(option);
      }
      themeDropdown.value = themes.includes(name) ? name : "";
    }
    let libraryRenderToken = 0;
    function createThemeLibraryRow(name) {
      const row = document.createElement("article");
      row.className = "studio-library-row";
      row.dataset.themeName = name;
      if (name === selected) {
        row.classList.add("is-selected");
        row.setAttribute("aria-current", "true");
      }
      const identity = document.createElement("div");
      identity.className = "studio-library-identity";
      const title = document.createElement("strong");
      title.textContent = name;
      const meta = document.createElement("small");
      meta.textContent = themeCatalog.custom.includes(name) ? "Eigenes Theme" : "eDEX-Theme";
      identity.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "studio-library-actions";
      for (const [action, icon, label] of [
        ["load", "▶", "Theme laden"],
        ["edit", "✎", "Theme bearbeiten"],
        ["delete", "×", "Theme löschen"],
        ["favorite", "★", "Favorit markieren"]
      ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.libraryAction = action;
        button.textContent = icon;
        button.title = label;
        button.setAttribute("aria-label", label);
        if (action === "favorite" && favoriteThemes.has(name)) {
          button.classList.add("is-favorite");
          button.textContent = "★";
          button.title = "Favorit entfernen";
          button.setAttribute("aria-label", "Favorit entfernen");
          button.setAttribute("aria-pressed", "true");
        } else if (action === "favorite") {
          button.setAttribute("aria-pressed", "false");
        }
        actions.append(button);
      }
      row.append(identity, actions);
      return { row, identity, meta, actions };
    }
    async function renderThemeLibrary(themes) {
      updateSelectedThemeIndicator();
      const token = ++libraryRenderToken;
      libraryList.replaceChildren();
      if (!themes.length) {
        libraryList.textContent = "Keine Themes verfügbar.";
        return;
      }
      const entries = themes.map((name) => {
        const elements = createThemeLibraryRow(name);
        libraryList.append(elements.row);
        return { name, ...elements };
      });
      if (token !== libraryRenderToken) return;
      entries.forEach((entry) => {
        entry.actions.querySelectorAll("[data-library-action]").forEach((button) => {
          button.addEventListener("click", busy(async () => {
            const rowAction = button.dataset.libraryAction;
            if (rowAction === "favorite") {
              const wasFavorite = favoriteThemes.has(entry.name);
              if (wasFavorite) favoriteThemes.delete(entry.name);
              else favoriteThemes.add(entry.name);
              const isFavorite = favoriteThemes.has(entry.name);
              button.classList.toggle("is-favorite", isFavorite);
              button.setAttribute("aria-pressed", String(isFavorite));
              button.title = isFavorite ? "Favorit entfernen" : "Favorit markieren";
              button.setAttribute("aria-label", button.title);
              const favorites = [...favoriteThemes].sort((a, b) => a.localeCompare(b));
              try {
                await api().saveSettings({ favoriteThemes: favorites });
              } catch (error) {
                if (wasFavorite) favoriteThemes.add(entry.name);
                else favoriteThemes.delete(entry.name);
                button.classList.toggle("is-favorite", wasFavorite);
                button.setAttribute("aria-pressed", String(wasFavorite));
                button.title = wasFavorite ? "Favorit entfernen" : "Favorit markieren";
                button.setAttribute("aria-label", button.title);
                throw error;
              }
              if (runtimeSettings) runtimeSettings.favoriteThemes = favorites;
              await renderThemeLibrary(filteredThemeNames());
              return status(favoriteThemes.has(entry.name)
                ? `Theme „${entry.name}“ zu den Favoriten hinzugefügt.`
                : `Theme „${entry.name}“ aus den Favoriten entfernt.`);
            }
            if (rowAction === "load") {
              await loadSelection(entry.name, true);
              setStudioPreviewOpen(true);
              return;
            }
            if (rowAction === "edit") {
              await loadSelection(entry.name, true);
              if(central&&navigate)navigate("studio-colors");else showPage("colors");
              return;
            }
            if (rowAction === "delete") {
              if (!await (window.edexDialog || window).confirm(`Eigenes Theme „${entry.name}“ löschen? Es wird vorher gesichert.`)) return;
              await api().themeStudioDelete(entry.name);
              const result = await refreshList();
              await load(result.active === "tron" ? "tron" : result.active);
              return status("Theme gelöscht; Sicherung erstellt.");
            }
          }));
        });
      });
    }
    root.__bockisSetThemeList = (themes) => {
      try {
        setThemeOptions(themes, selected);
        const knownCustom = themeCatalog.custom.filter((name) => themes.includes(name));
        themeCatalog = {
          all: themes,
          builtin: themeCatalog.builtin.filter((name) => themes.includes(name)).length
            ? themeCatalog.builtin.filter((name) => themes.includes(name))
            : themes.filter((name) => !knownCustom.includes(name)),
          custom: knownCustom
        };
        void renderThemeLibrary(filteredThemeNames()).catch((error) => status(errorMessage(error), true));
      }
      catch (error) { status(error.message || String(error), true); }
    };
    async function refreshList(selectName) {
      const result = await api().themeStudioList();
      activeDesktopThemeName = (embedded && runtimeThemeName && result.themes.includes(runtimeThemeName))
        ? runtimeThemeName : (result.active || "tron");
      activeDesktopPreset = result.preset || "";
      setThemeOptions(result.themes, result.themes.includes(selectName) ? selectName : result.active);
      updateSelectedThemeIndicator();
      themeCatalog = {
        all: result.themes,
        builtin: Array.isArray(result.builtinThemes) ? result.builtinThemes : result.themes,
        custom: Array.isArray(result.customThemes) ? result.customThemes : []
      };
      const filterControl = root.querySelector('[data-id="theme-filter"]');
      if (filterControl && !filterControl.dataset.filterBound) {
        filterControl.dataset.filterBound = "1";
        filterControl.addEventListener("change", () => {
          void renderThemeLibrary(filteredThemeNames()).catch((error) => status(errorMessage(error), true));
        });
      }
      await renderThemeLibrary(filteredThemeNames());
      updatePreviewSource();
      return result;
    }
    async function load(name) {
      if (!name) throw new Error("Bitte Theme auswählen.");
      // An older draft must never remain on the desktop while another theme is selected.
      await resetDesktopPreview();
      theme = await api().themeStudioLoad(name);
      const comparison = get('[data-id="compare"]');
      if (comparison && !comparison.hidden) {
        comparison.hidden = true;
        get(".studio-preview:not(.studio-compare-preview)").hidden = false;
      }
      selected = name;
      importedDesktop = null;
      themeDropdown.value = name;
      originalTheme = JSON.parse(JSON.stringify(theme));
      get('[data-id="name"]').value = name;
      renderWindowsImport(theme.windowsThemeImport);
      refreshInputs();
      await renderThemeLibrary(filteredThemeNames());
      status(`Theme „${name}“ geladen. Änderungen am Theme bitte hier mit „Speichern“ sichern.`);
    }
    async function loadSelection(name, force = false) {
      if (!force && name === selected) return;
      if (!(await confirmDiscardDraft())) {
        themeDropdown.value = selected;
        return;
      }
      try { await load(name); }
      catch (error) {
        themeDropdown.value = selected;
        throw error;
      }
    }
    function busy(fn) {
      return async () => {
        try { return await lockThemeFields(fn); }
        catch (error) { status(errorMessage(error), true); }
      };
    }
    function requestThemeName(defaultName) {
      if (window.edexDialog?.prompt) {
        return window.edexDialog.prompt("Original-Themes sind schreibgeschützt. Bitte einen Namen vergeben.", defaultName, {
          title: "Eigenes Theme speichern",
          label: "Theme-Name",
          confirmLabel: "Speichern"
        }).then((value) => value || "");
      }
      return new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.innerHTML = `
          <form method="dialog">
            <h2>Eigenes Theme speichern</h2>
            <p>Original-Themes sind schreibgeschützt. Bitte einen Namen vergeben.</p>
            <input name="name" type="text" maxlength="80" value="${String(defaultName).replace(/"/g, "&quot;")}" autofocus>
            <div class="settings-footer">
              <button value="cancel" type="submit">Abbrechen</button>
              <button value="save" type="submit">Speichern</button>
            </div>
          </form>`;
        root.appendChild(dialog);
        const input = dialog.querySelector("input");
        const finish = () => {
          const value = dialog.returnValue === "save" ? input.value.trim() : "";
          dialog.remove();
          resolve(value);
        };
        dialog.addEventListener("close", finish, { once: true });
        dialog.showModal();
        input.select();
      });
    }
    function requestSaveAction() {
      return new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.className = "studio-save-dialog";
        dialog.setAttribute("aria-labelledby", "studio-save-dialog-title");
        dialog.setAttribute("aria-describedby", "studio-save-dialog-hint");
        dialog.innerHTML = `
          <form method="dialog">
            <div class="studio-save-kicker">BOCKIS // THEME STUDIO</div>
            <h2 id="studio-save-dialog-title" data-i18n="studio.saveMenu.title">Theme speichern</h2>
            <p id="studio-save-dialog-hint" data-i18n="studio.saveMenu.hint">Wie möchtest du mit diesem Theme fortfahren?</p>
            <div class="studio-save-options">
              <button value="apply" type="submit" class="studio-save-apply"><strong data-i18n="studio.saveMenu.apply">Speichern und übernehmen</strong><small data-i18n="studio.saveMenu.applyHint">Theme speichern und auf allen eDEX-Monitoren aktivieren.</small></button>
              <button value="save" type="submit"><strong data-i18n="studio.saveMenu.only">Nur speichern</strong><small data-i18n="studio.saveMenu.onlyHint">Theme-Datei sichern, ohne die Theme-Auswahl zu wechseln.</small></button>
              <button value="export" type="submit"><strong data-i18n="studio.saveMenu.export">Speichern und exportieren</strong><small data-i18n="studio.saveMenu.exportHint">Zusätzlich als Theme-Paket exportieren.</small></button>
            </div>
            <p data-i18n="studio.saveMenu.importHint" data-save-import-note hidden>Beim Übernehmen eines importierten Pakets werden auch dessen Desktop-Einstellungen angewendet.</p>
            <div class="settings-footer"><button value="cancel" type="submit" data-i18n="studio.saveMenu.cancel" autofocus>Abbrechen</button></div>
          </form>`;
        dialog.querySelector('[data-save-import-note]').hidden = !importedDesktop;
        root.appendChild(dialog);
        window.edexI18n?.translatePage?.(dialog);
        dialog.addEventListener("close", () => {
          const value = ["apply", "save", "export"].includes(dialog.returnValue) ? dialog.returnValue : "";
          dialog.remove();
          resolve(value);
        }, { once: true });
        dialog.showModal();
      });
    }

    // Both entry points activate the exact saved name, never an unsaved draft.
    async function activateSavedTheme(saveWarning = "") {
      if (importedDesktop) {
        const patch = {};
        for (const key of [
          "wallpaper", "displayWallpapers", "desktopSyncAcrossDisplays", "gridSize",
          "desktopIconPack", "desktopCursorPack", "panelOpacity", "contrastMode",
          "windowsThemeFeatures", "windowsTaskbarAlignment", "windowsTaskbarSize"
        ]) {
          if (importedDesktop[key] !== undefined) patch[key] = importedDesktop[key];
        }
        if (Object.keys(patch).length) await api().saveSettings(patch);
      }
      await resetDesktopPreview();
      const activation = await api().themeStudioActivate(selected);
      importedDesktop = null;
      activeDesktopThemeName = selected;
      activeDesktopPreset = "";
      currentRuntimeTheme = JSON.parse(JSON.stringify(theme));
      updatePreviewSource();
      const warning = await refreshHistoryAfterCommit([saveWarning, activation?.warning].filter(Boolean).join(" "));
      if (warning) {
        return status(window.edexI18n?.t?.("studio.activatedWithWarning", { name: selected, warning })
          || `Theme „${selected}“ aktiviert. ${warning}`, true);
      }
      return status(window.edexI18n?.t?.("studio.saveMenu.activated", { name: selected })
        || `Theme „${selected}“ aktiviert – alle eDEX-Monitore synchronisiert.`);
    }
    async function lockThemeFields(fn) {
      if (inProgress) return;
      inProgress = true;
      const controls = [...root.querySelectorAll('[data-id="themes"], [data-id="name"], [data-color], [data-hex], [data-theme-setting]')];
      const disabled = controls.map((control) => control.disabled);
      controls.forEach((control) => { control.disabled = true; });
      try { return await fn(); }
      finally {
        controls.forEach((control, index) => { control.disabled = disabled[index]; });
        inProgress = false;
      }
    }
    themeDropdown.addEventListener("change", () => {
      const name = themeDropdown.value;
      if (inProgress) {
        themeDropdown.value = selected;
        return;
      }
      void busy(() => loadSelection(name))();
    });
    root.querySelectorAll(".studio-nav [data-section]").forEach((button) => button.addEventListener("click", () => {
      const fallbackPage = { edex: "library", windows: "windows", desktop: "desktop", profiles: "profiles" };
      showPage(fallbackPage[button.dataset.section] || "library");
    }));
    root.querySelectorAll("[data-theme-setting]").forEach((input) => input.addEventListener("change", () => {
        const key = input.dataset.themeSetting;
        if (key === "font_main") theme.cssvars = { ...(theme.cssvars || {}), font_main: input.value, font_main_light: input.value };
        if (key === "panelStyle") theme.panelStyle = input.value;
        if (key === "scrollbarVariant") theme.scrollbar = { ...(theme.scrollbar || {}), variant: input.value };
        if (key === "frameLayout") theme.frameLayout = input.value;
        if (key === "frameDensity") theme.frameDetails = { ...(theme.frameDetails || {}), density: input.value };
        if (key === "frameDividerStyle") theme.frameDetails = { ...(theme.frameDetails || {}), dividerStyle: input.value };
        if (key === "frameLineWidth") theme.frameDetails = { ...(theme.frameDetails || {}), lineWidth: Number(input.value) };
        if (key === "terminalFont") theme.terminal = { ...(theme.terminal || {}), fontFamily: input.value };
        if (key === "terminalCursor") theme.terminal = { ...(theme.terminal || {}), cursorStyle: input.value };
        clearDesignHover();
        refreshDesignPickers();
        updatePreview();
        updateDraftStatus();
        scheduleDesktopPreview();
    }));
    root.querySelectorAll("[data-frame-toggle]").forEach((input) => input.addEventListener("change", () => {
      theme.frameDetails = { ...(theme.frameDetails || {}), [input.dataset.frameToggle]: input.checked };
      clearDesignHover();
      refreshDesignPickers();
      updatePreview();
      updateDraftStatus();
      scheduleDesktopPreview();
    }));
    get('[data-id="live-preview-toggle"]').addEventListener("change", (event) => {
      livePreviewActive = Boolean(event.target.checked);
      if (livePreviewActive) scheduleDesktopPreview();
      else void resetDesktopPreview().catch((error) => status(errorMessage(error), true));
    });
    if (typeof MutationObserver !== "undefined" && document.body) {
      const previewObserver = new MutationObserver(() => {
        if (!root.isConnected) {
          previewObserver.disconnect();
          void root.__bockisStopDesktopPreview().catch((error) => console.warn("Theme preview reset failed:", error));
        }
      });
      previewObserver.observe(document.body, { childList: true, subtree: true });
    }
    get('[data-id="desktop-display"]').addEventListener("change", updateSelectedWallpaper);
    get('[data-id="desktop-sync"]').addEventListener("change", updateSelectedWallpaper);
    get('[data-id="panel-opacity"]').addEventListener("input", () => {
        get('[data-id="opacity-label"]').textContent = `${get('[data-id="panel-opacity"]').value}%`;
    });
    // Optional Windows controls must not prevent the entire Settings UI from opening.
    const taskbarAlignmentInput = get('[data-id="taskbar-alignment"]');
    const taskbarSizeInput = get('[data-id="taskbar-size"]');
    if (taskbarAlignmentInput) taskbarAlignmentInput.value = "center";
    if (taskbarSizeInput) taskbarSizeInput.value = "medium";
    if (!taskbarAlignmentInput || !taskbarSizeInput) {
      console.warn("[Theme Studio] Windows taskbar controls missing; Windows options are unavailable in this view.");
    }
    root.querySelectorAll("[data-act]").forEach((button) => {
      if (["style3-gate-action", "style3-gate-refresh", "style3-gate-cancel"].includes(button.dataset.act)) return;
      button.addEventListener("click", busy(async () => {
      const action = button.dataset.act;
      if (action === "popout") return api().themeStudioOpen();
      if (action === "guide-theme") return startStudioTour("theme");
      if (action === "guide-windows") return startStudioTour("windows");
      if (action === "toggle-studio-preview") {
        const open = root.dataset.previewOpen !== "true";
        setStudioPreviewOpen(open);
        return;
      }
      if (action === "show-windows-preview") {if(central){centralWindows.scrollIntoView?.({block:"nearest"});return;}return showPage("windowsPreview");}
      if (action === "scroll-windows-apply") {
        const target = get('[data-studio-anchor="windows-manager"]');
        const native = target?.closest?.(".studio-windows-native");
        if (native) native.open = true;
        target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
        target?.querySelector?.("input, select, button")?.focus?.();
        return;
      }
      if (action === "load") return loadSelection(themeDropdown.value, true);
        if (action === "open-windhawk-cli-release") {
          await api().themeStudioOpenWindowsStyleLink("cli-release");
          return status("Offizielle Windhawk-2.0-Beta-Veröffentlichung geöffnet. Ein Upgrade erfordert deine Zustimmung.");
        }
        if (action === "windhawk-manager-refresh") {
          await refreshWindowsStyleStatus();
          return status("Windhawk-Komponentenstatus aktualisiert.");
        }
        if (action === "windhawk-manager-setup") {
          const selected = [...root.querySelectorAll('input[data-windhawk-provision-id]:checked')].map((item) => item.dataset.windhawkProvisionId);
          if (!selected.length) return;
          const names = selected.map((id) => windowsStyleIntegration?.mods?.find((mod) => mod.id === id)?.name || id);
          const question = window.edexI18n?.t?.("studio.windhawk.manager.confirm", { mods: names.join(", ") })
            || `Diese Mods installieren / für deinen Benutzer aktivieren?\n${names.join("\n")}\nNur die ausgewählten Mods werden geändert.`;
          if (!await (window.edexDialog || window).confirm(question)) return;
          const result = await api().themeStudioWindhawkProvision(selected, true);
          await refreshWindowsStyleStatus();
          if (!result.ok) return status(`Nicht alle Windhawk-Mods konnten eingerichtet werden: ${result.failures.map((item) => `${item.id}: ${item.error}`).join("; ")}`, true);
          return status(window.edexI18n?.t?.("studio.windhawk.manager.completed") || "Ausgewählte Windhawk-Mods sind eingerichtet.");
        }
        if (action === "open-windhawk-install") {
          await api().themeStudioOpenWindowsStyleLink("install");
          return status("Offizielle Windhawk-Seite geöffnet. Installation und Mod-Auswahl bleiben deine Entscheidung.");
        }
        if (action === "windhawk-simple-save") {
          return openStyleGate();
        }
        if (action === "style3-discard") {
          windhawkDraft = stylePreferencesFromStatus(windowsStyleIntegration);
          clearStyleDraft();
          renderWindowsStyleStatus(windowsStyleIntegration);
          return status(styleFallback("discarded", "Entwurf verworfen; bisher gespeicherte Farben geladen."));
        }
        if (action === "style3-gate-cancel") return closeStyleGate();
        if (action === "style3-gate-refresh") {
          await refreshWindowsStyleStatus();
          renderStyleGate();
          return status(styleFallback("checked", "Voraussetzungen aktualisiert; Entwurf bleibt erhalten."));
        }
        if (action === "style3-gate-action") return advanceStyleGate();
        if (action === "windhawk-beta-enable") {
          if (!await (window.edexDialog || window).confirm(window.edexI18n?.t?.("studio.windhawk.beta.confirm"))) return;
          return setWindowsStyle(true);
        }
        if (action === "windhawk-beta-disable") return setWindowsStyle(false);
        if (action === "save-desktop") return saveDesktopSettings();
        if (action === "save-windows-options") {
          if (!taskbarAlignmentInput || !taskbarSizeInput) {
            throw new Error("Windows-Taskleistenoptionen fehlen in dieser Ansicht. Bitte Theme Studio neu öffnen.");
          }
          const patch = {
            windowsTaskbarAlignment: taskbarAlignmentInput.value,
            windowsTaskbarSize: taskbarSizeInput.value
          };
          const settingsResult = await api().saveSettings(patch);
          desktopSettings = { ...desktopSettings, ...patch };
          if (!activeWindowsFeatures.taskbarAlignment && !activeWindowsFeatures.taskbarSize) {
            const warning = settingsResult?.warning;
            return status(`${windowsText("optionsSaved")}${warning ? ` ${warning}` : ""}`, Boolean(warning));
          }
          const colors = theme.colors;
          let result;
          try {
            result = await api().applyWindowsTheme({
              action: "sync",
              rgb: { r: colors.r, g: colors.g, b: colors.b }
            });
          } catch (error) {
            const message = windowsText("optionsSavedSyncFailed", { error: error?.message || String(error) });
            return status(`${message}${settingsResult?.warning ? ` ${settingsResult.warning}` : ""}`, true);
          }
          if (!result?.applied) {
            const key = result?.registryVerified ? "optionsRegistryWrittenSyncFailed" : "optionsSavedSyncFailed";
            const message = windowsText(key, { error: result?.error || windowsText("syncUnknownError") });
            return status(`${message}${settingsResult?.warning ? ` ${settingsResult.warning}` : ""}`, true);
          }
          const warning = await refreshHistoryAfterCommit(result.warning);
          const warnings = [settingsResult?.warning, warning].filter(Boolean).join(" ");
          const message = windowsText(result.registryVerified ? "optionsApplied" : "optionsSavedNoRegistryChange");
          return status(`${message}${warnings ? ` ${warnings}` : ""}`, Boolean(warnings));
        }
        if (action === "adopt-windows-theme") {
          const windows = await api().getWindowsColors();
          if (!windows || !validHex(windows.accent)) throw new Error("Windows-Farben konnten nicht gelesen werden.");
          Object.assign(theme.colors, fromHex(windows.accent));
          if (windows.dark) {
            theme.colors.black = "#000000";
            theme.colors.light_black = "#05080d";
          } else {
            theme.colors.black = "#f4f7fa";
            theme.colors.light_black = "#e7edf2";
          }
          theme.terminal = {
            ...(theme.terminal || {}),
            foreground: windows.dark ? windows.accent : "#17232d",
            background: theme.colors.light_black
          };
          refreshInputs();
          return status("Windows-Akzentfarbe und Hell-/Dunkelmodus in den Theme-Entwurf übernommen.");
        }
        if (action === "import-windows-theme") {
          if (!(await confirmDiscardDraft())) return;
          const result = await api().themeStudioImportWindowsTheme();
          if (result.canceled) return;
          await resetDesktopPreview();
          theme = result.theme;
          selected = "";
          updateSelectedThemeIndicator();
          importedDesktop = null;
          themeDropdown.value = "";
          originalTheme = JSON.parse(JSON.stringify(theme));
          get('[data-id="name"]').value = result.name;
          renderWindowsImport(result.imported);
          refreshInputs();
          await refreshProfileHistory();
          return status(`Windows-Theme „${result.imported.displayName}“ nur eingelesen. Windows wurde nicht verändert; zum Übernehmen als eDEX-Theme speichern.`);
        }
        if (action === "compare") {
          const comparison = get('[data-id="compare"]');
          if (!comparison.hidden) {
            comparison.hidden = true;
            get(".studio-preview:not(.studio-compare-preview)").hidden = false;
            return;
          }
          renderComparison();
          return;
        }
        if (action === "import-package") {
          if (!(await confirmDiscardDraft())) return;
          const imported = await api().themeStudioImport();
          if (imported.canceled) return;
          await resetDesktopPreview();
          theme = imported.theme;
          selected = imported.name;
          updateSelectedThemeIndicator();
          originalTheme = JSON.parse(JSON.stringify(theme));
          renderWindowsImport(theme.windowsThemeImport);
          importedDesktop = imported.desktop || null;
          if (importedDesktop) {
            desktopSettings = { ...desktopSettings, ...importedDesktop };
            renderDesktopSettings(desktopSettings);
          }
          get('[data-id="name"]').value = selected;
          await refreshList(selected);
          refreshInputs();
          await refreshProfileHistory();
          return status(`Theme-Paket „${selected}“ importiert. Zum Anwenden Theme aktivieren.`);
        }
        if (action === "export-package") {
          const name = get('[data-id="name"]').value.trim() || selected;
          if (!name || name !== selected || isDraftDirty()) throw new Error("Speichere das Theme vor dem Export unter dem ausgewählten Namen.");
          const result = await api().themeStudioExport(name);
          if (!result.canceled) {
            await refreshProfileHistory();
            status(`Theme-Paket „${result.name}“ exportiert.`);
          }
          return;
        }
        if (action === "create-backup") {
          const backup = await api().themeStudioCreateBackup();
          await refreshProfileHistory();
          return status(`Backup von „${backup.name}“ erstellt.`);
        }
        if (action === "restore-backup") {
          const id = get('[data-id="profile-backups"]').value;
          if (!id) throw new Error("Kein Backup ausgewählt.");
          if (!await (window.edexDialog || window).confirm("Theme und gespeicherte Desktop-/Windows-Optionen aus diesem Backup wiederherstellen?")) return;
          const result = await api().themeStudioRestoreBackup(id);
          await refreshList(result.name);
          await load(result.name);
          const bootstrap = await api().bootstrap();
          studioBootstrap = bootstrap;
          favoriteThemes = new Set(Array.isArray(bootstrap?.settings?.favoriteThemes) ? bootstrap.settings.favoriteThemes : []);
          desktopSettings = bootstrap.settings || {};
          renderDesktopSettings(desktopSettings);
          await renderThemeLibrary(filteredThemeNames());
          renderWindowsFeatures(desktopSettings.windowsThemeFeatures);
          const warning = await refreshHistoryAfterCommit(result.warning);
          return status(result.windowsApplied || bootstrap.platform !== "win32"
            ? `Backup als „${result.name}“ wiederhergestellt.${warning ? ` ${warning}` : ""}`
            : `Backup als „${result.name}“ wiederhergestellt; Windows-Anpassungen konnten nicht synchronisiert werden.${warning ? ` ${warning}` : ""}`,
          (!result.windowsApplied && bootstrap.platform === "win32") || Boolean(warning));
        }
        if (action === "windows-emergency-restore") {
          if (!await (window.edexDialog || window).confirm("Alle vom Theme Studio verwalteten Windows-Registry-Werte aus dem Backup wiederherstellen und die Windows-Anpassungen deaktivieren?")) return;
          const result = await api().themeStudioWindowsEmergencyRestore();
          if (result.restored) {
            renderWindowsFeatures(result.features);
            const warning = await refreshHistoryAfterCommit(result.warning);
            await refreshWindowsRecovery();
            return status(`Verwaltete Windows-Werte wurden aus dem Backup wiederhergestellt.${warning ? ` ${warning}` : ""}`, Boolean(warning));
          }
          await refreshWindowsRecovery();
          if (result.recovered) return status(result.error, true);
          throw new Error(result.error || "Windows-Notfallwiederherstellung fehlgeschlagen.");
        }
      if (action === "new") {
        if (!(await confirmDiscardDraft())) return;
        await resetDesktopPreview();
        theme = defaultTheme();
        selected = "";
        updateSelectedThemeIndicator();
        importedDesktop = null;
        themeDropdown.value = "";
        originalTheme = JSON.parse(JSON.stringify(theme));
        get('[data-id="name"]').value = "mein_theme";
        renderWindowsImport(null);
        refreshInputs();
        updateDraftStatus();
        return status("Neues Theme erstellt. Bitte benennen und speichern.");
      }
      if (action === "save") {
        const saveAction = await requestSaveAction();
        if (!saveAction) return;
        const shouldExport = saveAction === "export";
        let name = get('[data-id="name"]').value.trim() || selected;
        const isBuiltin = name === selected
          && typeof themeCatalog !== "undefined"
          && !themeCatalog.custom.includes(selected);
        if (isBuiltin && name === selected) {
          name = await requestThemeName(`${selected}-custom`);
          if (!name) return;
          get('[data-id="name"]').value = name;
        }
        if (name !== selected && [...themeDropdown.options].some((option) => option.value === name)) {
          const prompt = window.edexI18n?.t?.("studio.confirmOverwrite", { name })
            || `Das Theme „${name}“ existiert bereits. Soll der aktuelle Entwurf unter diesem Namen gespeichert werden? Eigene Themes werden vorher gesichert; Original-Themes bleiben schreibgeschützt.`;
          if (!await (window.edexDialog || window).confirm(prompt)) return;
        }
        const saved = await api().themeStudioSave(name, theme);
        theme = saved.theme;
        selected = saved.name;
        originalTheme = JSON.parse(JSON.stringify(theme));
        get('[data-id="name"]').value = selected;
        const selectedIndicator = typeof root !== "undefined"
          ? root.querySelector?.('[data-id="selected-theme"]')
          : null;
        if (selectedIndicator) {
          selectedIndicator.textContent = `Ausgewählt: ${selected} · Dieses Theme wird bearbeitet`;
          selectedIndicator.dataset.selected = "true";
        }
        setThemeOptions(saved.themes, selected);
        if (typeof themeCatalog !== "undefined") {
          const builtin = themeCatalog.builtin.filter((item) => saved.themes.includes(item) && item !== selected);
          themeCatalog = { all: saved.themes, builtin, custom: saved.themes.filter((item) => !builtin.includes(item)) };
        }
        refreshInputs();
        if (saveAction === "apply") {
          try { return await activateSavedTheme(saved.warning); }
          catch (error) {
            const message = errorMessage(error);
            return status(window.edexI18n?.t?.("studio.saveMenu.applyFailed", { name: selected, error: message })
              || `Theme „${selected}“ gespeichert, aber Übernahme fehlgeschlagen: ${message}`, true);
          }
        }
        const exportResult = shouldExport ? await api().themeStudioExport?.(selected) : null;
        const warning = await refreshHistoryAfterCommit(saved.warning);
        if (warning) {
          return status(window.edexI18n?.t?.("studio.savedWithWarning", { name: selected, warning })
            || `Theme „${selected}“ gespeichert. ${warning}`, true);
        }
        if (exportResult && !exportResult.canceled) {
          return status(`Theme „${selected}“ gespeichert und als Theme-Paket exportiert.`);
        }
        return status(window.edexI18n?.t?.("studio.saved", { name: selected })
          || `Theme „${selected}“ gespeichert.`);
      }
      if (action === "delete") {
        const name = get('[data-id="themes"]').value;
        if (!name) throw new Error("Bitte Theme auswählen.");
        if (!await (window.edexDialog || window).confirm(`Eigenes Theme „${name}“ löschen? Es wird vorher gesichert.`)) return;
        await api().themeStudioDelete(name);
        const result = await refreshList();
        await load(result.active === "tron" ? "tron" : result.active);
        await refreshProfileHistory();
        return status("Theme gelöscht; Sicherung erstellt.");
      }
      if (action === "use-desktop-theme") {
        if (!currentRuntimeTheme || !(await confirmDiscardDraft())) return;
        await resetDesktopPreview();
        theme = JSON.parse(JSON.stringify(currentRuntimeTheme));
        selected = activeDesktopThemeName;
        themeDropdown.value = selected;
        get('[data-id="name"]').value = selected;
        importedDesktop = null;
        refreshInputs();
        return status(previewText("preview.useDesktopApplied"));
      }
      if (action === "reset") {
        await resetDesktopPreview();
        return status(window.edexI18n?.t?.("studio.previewReset") || "Desktop-Vorschau zurückgesetzt.");
      }
      if (action === "apply") {
        const name = get('[data-id="name"]').value.trim();
        if (!name || name !== selected || isDraftDirty()) {
          return status(window.edexI18n?.t?.("studio.saveBeforeActivate") || "Bitte zuerst die Theme-Änderungen speichern.", true);
        }
        return activateSavedTheme();
      }
    }));
    });
    if(central){
      centralTheme.classList.add("bockis-studio","settings-central-studio");centralWindows.classList.add("bockis-studio","settings-central-studio");
      previewPage.classList.remove("studio-preview-drawer");
      centralTheme.append(previewPage);centralWindows.append(windowsPreviewPage);
      previewPage.hidden=false;windowsPreviewPage.hidden=false;
      const sample=get('[data-id="design-sample"]');if(sample)previewPage.append(sample);
      // A single Settings preview is always visible; the standalone editor retains its own controls.
      get('[data-act="toggle-studio-preview"]')?.remove();get('[data-act="popout"]')?.remove();
      for(const button of root.querySelectorAll('[data-act="show-windows-preview"]'))button.remove();
    }
    // The stand-alone editor receives shared settings changes from the main process.
    // Re-translate the existing elements without rebuilding its unsaved theme draft.
    if (!embedded) {
      api()?.onSettingsUpdated?.((payload) => {
        const next = payload?.settings?.locale;
        if (next) window.edexI18n?.setLocale?.(next);
        translateStudio();
      });
      api()?.onThemesUpdated?.((themes) => root.__bockisSetThemeList(themes));
    }
    // Localize once after the DOM is assembled; preserve the current theme draft.
    translateStudio();
    mountDesignPickers();
    if (typeof window.addEventListener === "function") {
      const localeChanged = () => {
        if (root.isConnected) {
          translateStudio();
          refreshDesignPickers();
          if (studioBootstrap) renderWindowsFeatures(activeWindowsFeatures);
          if (windowsStyleIntegration) renderWindowsStyleStatus(windowsStyleIntegration);
          windowsStylePreview?.refreshLocale();
        }
      };
      window.addEventListener("edex:locale-changed", localeChanged);
      root.__bockisDisposeLocale = () => window.removeEventListener("edex:locale-changed", localeChanged);
    }
    (async () => {
      try {
        await lockThemeFields(async () => {
          const result = await refreshList();
          await load(result.active || "tron");
        });
        const bootstrap = await api().bootstrap();
        if(!root.isConnected)return;
        studioBootstrap = bootstrap;
        desktopSettings = bootstrap?.settings || {};
        favoriteThemes = new Set(Array.isArray(desktopSettings.favoriteThemes) ? desktopSettings.favoriteThemes : []);
        await renderThemeLibrary(filteredThemeNames());
        window.edexI18n?.setLocale?.(desktopSettings.locale || "en");
        translateStudio();
        if (taskbarAlignmentInput) taskbarAlignmentInput.value = desktopSettings.windowsTaskbarAlignment || "center";
        if (taskbarSizeInput) taskbarSizeInput.value = desktopSettings.windowsTaskbarSize || "medium";
        renderDesktopSettings(desktopSettings);
        // Read the real Windows accent once for the baseline. All subsequent
        // simulation controls stay local; no IPC call can be triggered by them.
        let systemColors = null;
        try { systemColors = await api().getWindowsColors?.(); }
        catch (error) { console.warn("[Windows Style Preview] System color read unavailable:", error); }
        const managedFeatures = bootstrap?.settings?.windowsThemeFeatures || {};
        windowsStylePreview = window.BockisWindowsStylePreview?.mount(windowsPreviewHost, {
          initial: {
            accent: systemColors?.accent,
            appsDarkMode: managedFeatures.appsDarkMode ?? Boolean(systemColors?.dark),
            systemDarkMode: managedFeatures.systemDarkMode ?? Boolean(systemColors?.dark),
            startTaskbarAccent: managedFeatures.startTaskbarAccent === true,
            windowTitleAccent: managedFeatures.windowTitleAccent === true,
            transparencyEffects: managedFeatures.transparencyEffects !== false,
            taskbarAlignment: desktopSettings.windowsTaskbarAlignment,
            taskbarSize: desktopSettings.windowsTaskbarSize
          },
          t: (key) => window.edexI18n?.t?.(key) || key,
          getEdexAccent: () => toHex(theme.colors),
          onAccentChange: (accent) => { if (managerAccentInput) managerAccentInput.value = accent; },
          openManager: () => {
            showPage("windows");
            const target = get('[data-studio-anchor="windows-manager"]');
            const native = target?.closest?.(".studio-windows-native");
            if (native) native.open = true;
            target?.scrollIntoView?.({block:"start"});
          }
        });
        if (managerAccentInput) managerAccentInput.value = windowsStylePreview?.model.draft().accent || "#0078d4";
        translateStudio();
        renderWindowsFeatures(managedFeatures);
        await refreshProfileHistory();
        await refreshWindowsRecovery();
        await refreshWindowsStyleStatus();
      } catch (error) {
        status(`Initialisierung fehlgeschlagen: ${errorMessage(error)}`, true);
      }
    })();
  }
  function selectSection(root, section, anchor) {
    if (!root?.__bockisShowPage) return false;
    const pages = {
      "theme-library": "library", "edex-colors": "colors",
      "panel-design": "panels", "live-preview": "preview",
      "windows-style-overview": "windows", "windows-manager": "windows", "windows-preview": "windowsPreview", windhawk: "windhawk",
      desktop: "desktop", profiles: "profiles"
    };
    const defaultPage = { edex: "library", windows: "windows", desktop: "desktop", profiles: "profiles" };
    if (anchor === "windows-manager") {
      root.querySelector?.(".studio-windows-native")?.setAttribute("open", "");
    }
    return root.__bockisShowPage(pages[anchor] || defaultPage[section] || "library");
  }
  window.BockisThemeStudio = {
    mount,
    selectSection,
    startTour: (root, kind) => root?.__bockisStartStudioTour?.(kind) === true
  };
  document.addEventListener("DOMContentLoaded", () => {
    const standalone = document.querySelector("#theme-studio-root");
    if (standalone) mount(standalone);
  });
})();
