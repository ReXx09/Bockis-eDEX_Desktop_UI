window.edexRendererPanels = (() => {
function chipViewButtons(kind) {
  const views = [
    ["overview", "overview", "Übersicht"],
    ["load", kind === "cpu" ? "cores" : "engines", kind === "cpu" ? "Kernlast" : "GPU-Einheiten"],
    ["temperature", "temperatures", "Temperaturen"],
    ["gauges", "gauges", "Anzeigen"]
  ];
  return `<div class="ram-gauge-filters chip-view-buttons" role="group" data-i18n-aria-label="chipViews.label">
    ${views.map(([mode, key, label]) => `<button type="button" class="ram-gauge-filter" data-chip-view="${mode}"
      aria-pressed="${mode === "overview"}" data-i18n="chipViews.${key}">${label}</button>`).join("")}</div>`;
}

function panelBody(id) {
  switch (id) {
    case "clock":
      return `
        <div id="mod_clock">
          <div id="mod_clock_led" class="led-matrix" aria-label="點陣時鐘" data-i18n-aria-label="panel.clock.digital"></div>
          <div id="mod_clock_segment" class="clock-segment" aria-label="7-Segment-Uhr" hidden></div>
          <div id="mod_clock_text" class="clock-text-view" aria-label="Terminal-Uhr" hidden></div>
          <div id="mod_clock_analog" class="analog-clock" aria-label="Analoge Uhr" data-i18n-aria-label="panel.clock.analog" hidden>
            <span class="analog-clock-number number-12">12</span>
            <span class="analog-clock-number number-3">3</span>
            <span class="analog-clock-number number-6">6</span>
            <span class="analog-clock-number number-9">9</span>
            <span class="analog-clock-hand analog-clock-hour"></span>
            <span class="analog-clock-hand analog-clock-minute"></span>
            <span class="analog-clock-hand analog-clock-second"></span>
            <span class="analog-clock-center"></span>
          </div>
          <div id="mod_clock_analog_date" class="analog-clock-date" hidden></div>
        </div>`;
    case "coderain":
      return `
        <div id="mod_coderain">
          <div id="mod_coderain_inner">
            <h1>CODE RAIN<i id="mod_coderain_meta">BOOT LOG / CMATRIX</i></h1>
            <section id="mod_coderain_stream">
              <canvas id="mod_coderain_canvas"></canvas>
            </section>
          </div>
        </div>`;
    case "weather":
      return `
        <div class="weather-root">
          <div class="weather-toolbar">
            <input type="search" data-weather-location value="Berlin" placeholder="Ort suchen …" data-i18n-placeholder="panel.weather.search" spellcheck="false" />
            <button type="button" data-weather-refresh title="Wetter aktualisieren" data-i18n-title="panel.weather.refresh">↻</button>
          </div>
          <div class="weather-status" data-weather-status data-i18n="panel.weather.loading">Wetter wird geladen …</div>
          <div class="weather-current" data-weather-current></div>
          <div class="weather-days" data-weather-days></div>
        </div>`;
    case "sysinfo":
      return `
        <div id="mod_sysinfo">
          <div data-edex-sys>
            <h1 id="sys_year">—</h1>
            <h2 id="sys_month">—</h2>
          </div>
          <div data-edex-sys>
            <h1>UPTIME</h1>
            <h2 id="sys_uptime">0:0:0</h2>
          </div>
          <div data-edex-sys>
            <h1>TYPE</h1>
            <h2 id="sys_type">—</h2>
          </div>
          <div data-edex-sys>
            <h1>POWER</h1>
            <h2 id="sys_power">AC</h2>
          </div>
        </div>`;
    case "hw":
      return `
        <div id="mod_hardwareInspector">
          <div id="mod_hardwareInspector_inner">
            <div>
              <h1>MANUFACTURER</h1>
              <h2 id="mod_hardwareInspector_manufacturer">NONE</h2>
            </div>
            <div>
              <h1>MODEL</h1>
              <h2 id="mod_hardwareInspector_model">NONE</h2>
            </div>
            <div>
              <h1>CHASSIS</h1>
              <h2 id="mod_hardwareInspector_chassis">NONE</h2>
            </div>
            <section class="hwinfo-prereq">
              <div>
                <h1>HARDWARE SENSOR CONNECTOR</h1>
                <p id="mod_hardwareInspector_hwinfo" data-hardware-status data-state="checking" role="status" data-i18n="panel.hardware.checking">Voraussetzungen werden geprüft …</p>
                <small data-i18n="panel.hardware.sensorNote">Livewerte über LibreHardwareMonitor und den PawnIO-Treiber.</small>
              </div>
              <div class="hwinfo-prereq-actions">
                <button type="button" data-hardware-scan data-i18n="panel.hardware.scan">Prüfen</button>
              </div>
            </section>
            <section class="hwinfo-log">
              <div id="mod_hardwareInspector_sensors" data-hardware-sensors aria-live="polite"></div>
            </section>
          </div>
        </div>`;
    case "hwinfo":
      return window.edexHardwareDashboard.markup();
    case "toplist":
      return `
        <div id="mod_toplist">
          <div class="toplist-filters" role="group" aria-label="Prozessfilter" data-i18n-aria-label="panel.process.filters">
            <button type="button" class="toplist-filter on" data-top-sort="cpu">CPU</button>
            <button type="button" class="toplist-filter" data-top-sort="mem">MEM</button>
            <button type="button" class="toplist-filter" data-top-sort="energy">ENERGY</button>
            <button type="button" class="toplist-filter" data-top-sort="conn">CONN</button>
          </div>
          <div class="toplist-columns"><span>PID</span><span>NAME</span><span>VALUE</span></div>
          <table id="mod_toplist_table"></table>
        </div>`;
    case "ram":
      return `
        <div id="mod_ramwatcher">
          <div id="mod_ramwatcher_inner">
            <div class="ram-gauge-filters" role="group" aria-label="RAM-Anzeige" data-i18n-aria-label="panel.ram.display">
              ${[["used", "USED"], ["free", "FREE"], ["cached", "CACHED"], ["available", "AVAIL"], ["total", "TOTAL"]].map(([value, label]) => `<button type="button" class="ram-gauge-filter${ramGaugeMode() === value ? " on" : ""}" data-ram-gauge="${value}">${label}</button>`).join("")}
            </div>
            <div class="ramwatcher-meta"><i id="mod_ramwatcher_info"></i></div>
            <div id="mod_ramwatcher_visual">
              <canvas id="mod_ramwatcher_gauge"></canvas>
              <div id="mod_ramwatcher_stack">
                <div class="ram-stack-track">
                  <i id="mod_ramwatcher_used_seg" class="ram-seg used"></i>
                  <i id="mod_ramwatcher_avail_seg" class="ram-seg avail"></i>
                  <i id="mod_ramwatcher_free_seg" class="ram-seg free"></i>
                </div>
                <div class="ram-stack-legend">
                  <span><em class="used"></em>USED <b id="mod_ramwatcher_used_pct">—</b></span>
                  <span><em class="avail"></em>AVAIL <b id="mod_ramwatcher_avail_pct">—</b></span>
                  <span><em class="free"></em>FREE <b id="mod_ramwatcher_free_pct">—</b></span>
                  <span><em class="cached"></em>CACHED <b id="mod_ramwatcher_cached_pct">—</b></span>
                  <span><em class="total"></em>TOTAL <b id="mod_ramwatcher_total_value">—</b></span>
                </div>
              </div>
            </div>
            <canvas id="mod_ramwatcher_wave"></canvas>
            <div id="mod_ramwatcher_swapcontainer">
              <h1>SWAP</h1>
              <progress id="mod_ramwatcher_swapbar" max="100" value="0"></progress>
              <h3 id="mod_ramwatcher_swaptext">0.0 GiB</h3>
            </div>
          </div>
        </div>`;
    case "cpu":
      return `
        <div id="mod_cpuinfo" data-chip-panel="cpu">
          ${chipViewButtons("cpu")}
          <div id="mod_cpuinfo_innercontainer" data-chip-overview>
            <div class="cpuinfo-meta"><i id="mod_cpuinfo_name">—</i></div>
            <div class="cpu-total-row">
              <div class="cpu-total-load" data-cpu-level="ok">
                <span class="cpu-total-label">TOTAL LOAD</span>
                <strong id="mod_cpuinfo_total">—%</strong>
              </div>
              <div id="mod_cpuinfo_pointmap" class="edex-pointmap" data-cols="48" data-rows="12" aria-hidden="true"></div>
            </div>
            <div class="cpu-meta-row">
              <div>
                <h1>CORES<br><i id="mod_cpuinfo_temp">—</i></h1>
              </div>
              <div>
                <h1>SPD<br><i id="mod_cpuinfo_speed_min">--GHz</i></h1>
              </div>
              <div>
                <h1>MAX<br><i id="mod_cpuinfo_speed_max">--GHz</i></h1>
              </div>
              <div>
                <h1>TASKS<br><i id="mod_cpuinfo_tasks">—</i></h1>
              </div>
            </div>
          </div>
          <div data-chip-detail hidden></div>
        </div>`;
    case "gpu":
      return `
        <div id="mod_gpuinfo" data-chip-panel="gpu">
          ${chipViewButtons("gpu")}
          <div data-chip-overview>
          <div class="cpuinfo-meta"><i data-gpu-value="name">—</i></div>
          <div class="cpu-total-row">
            <div class="cpu-total-load" data-cpu-level="ok">
              <span class="cpu-total-label" data-i18n="hardwareDashboard.load">Auslastung</span>
              <strong data-gpu-value="load">—</strong>
            </div>
            <div id="mod_gpuinfo_pointmap" class="edex-pointmap" data-cols="48" data-rows="12" aria-hidden="true"></div>
          </div>
          <div class="cpu-meta-row">
            <div><h1><span data-i18n="hardwareDashboard.temperature">Temperatur</span><br><i data-gpu-value="temperature">—</i></h1></div>
            <div><h1><span data-i18n="hardwareDashboard.clock">Takt</span><br><i data-gpu-value="clock">—</i></h1></div>
            <div><h1>VRAM<br><i data-gpu-value="vram">—</i></h1></div>
            <div><h1><span data-i18n="hardwareDashboard.power">Leistung</span><br><i data-gpu-value="power">—</i></h1></div>
          </div>
          </div>
          <div data-chip-detail hidden></div>
        </div>`;
    case "netstat":
      return `
        <div id="mod_netstat">
          <div id="mod_netstat_inner">
            <h1>NETWORK STATUS<i id="mod_netstat_iname">Interface: —</i></h1>
            <div id="mod_netstat_innercontainer">
              <div><h1>STATE</h1><h2 id="mod_netstat_state">UNKNOWN</h2></div>
              <div><h1>IPv4</h1><h2 id="mod_netstat_ip">--.--.--.--</h2></div>
              <div><h1>PING</h1><h2 id="mod_netstat_ping">--ms</h2></div>
            </div>
          </div>
        </div>`;
    case "globe":
      return `
        <div id="mod_globe">
          <div id="mod_globe_innercontainer">
            <div class="globe-meta"><i class="mod_globe_headerInfo">0.0000, 0.0000</i></div>
            <div class="globe-view-switch" role="group" aria-label="Ansicht" data-i18n-aria-label="panel.globe.view">
              <button type="button" class="globe-filter on" data-globe-view="globe">GLOBE</button>
              <button type="button" class="globe-filter" data-globe-view="list">LISTE</button>
            </div>
            <div class="globe-filters" role="group" aria-label="Verbindungsfilter" data-i18n-aria-label="panel.globe.connectionFilters">
              <button type="button" class="globe-filter on" data-globe-filter="world">WORLD</button>
              <button type="button" class="globe-filter" data-globe-filter="outgoing">OUT</button>
              <button type="button" class="globe-filter" data-globe-filter="incoming">IN</button>
              <button type="button" class="globe-filter" data-globe-filter="local">LOCAL</button>
            </div>
            <div id="mod_globe_canvas_placeholder" class="globe-stage"><h3>OFFLINE</h3></div>
            <div class="globe-connections-list" hidden></div>
          </div>
        </div>`;
    case "conninfo":
      return `
        <div id="mod_conninfo" data-conn-mode="live">
          <div id="mod_conninfo_innercontainer">
            <div class="conninfo-filters" role="group" aria-label="Netzwerkansicht" data-i18n-aria-label="panel.network.view">
              <button type="button" class="conninfo-filter on" data-conn-view="live">LIVE</button>
              <button type="button" class="conninfo-filter" data-conn-view="total">TOTAL</button>
              <button type="button" class="conninfo-filter" data-conn-view="up">UP</button>
              <button type="button" class="conninfo-filter" data-conn-view="down">DOWN</button>
            </div>
            <div class="conninfo-meta">AKTUELL</div>
            <div class="conninfo-current">
              <div><span>UP</span><strong id="mod_conninfo_up">—/S</strong></div>
              <div><span>DOWN</span><strong id="mod_conninfo_down">—/S</strong></div>
            </div>
            <div class="conninfo-total-label">GESAMT</div>
            <div class="conninfo-totals">
              <div class="conninfo-total out"><span>TOTAL OUT</span><strong id="mod_conninfo_total_out">—</strong></div>
              <div class="conninfo-total in"><span>TOTAL IN</span><strong id="mod_conninfo_total_in">—</strong></div>
            </div>
            <div class="conn-pointmap-block up">
              <div class="conn-pointmap-label"><span>UP</span><strong id="mod_conninfo_up_chart_rate">—/S</strong></div>
              <div id="mod_conninfo_pointmap_up" class="edex-pointmap edex-pointmap-up" data-cols="48" data-rows="10" aria-hidden="true"></div>
            </div>
            <div class="conn-pointmap-block down">
              <div class="conn-pointmap-label"><span>DOWN</span><strong id="mod_conninfo_down_chart_rate">—/S</strong></div>
              <div id="mod_conninfo_pointmap_down" class="edex-pointmap edex-pointmap-down" data-cols="48" data-rows="10" aria-hidden="true"></div>
            </div>
            <h3>OFFLINE</h3>
          </div>
        </div>`;
    case "calendar":
      return `
        <div class="cal-root">
          <div class="cal-toolbar">
            <button type="button" id="cal_prev">‹</button>
            <h1 id="cal_title">—</h1>
            <button type="button" id="cal_next">›</button>
          </div>
          <div class="cal-weekdays"><span>Mo</span><span>Di</span><span>Mi</span><span>Do</span><span>Fr</span><span>Sa</span><span class="sun">So</span></div>
          <div id="cal_grid" class="cal-grid"></div>
        </div>`;
    case "drives":
      return `<div id="drives-stage" class="drives-stage"></div>`;
    case "filesearch":
      return `
        <div class="fs-root">
          <div class="fs-toolbar">
            <input id="fs_query" type="search" spellcheck="false" placeholder="Lokale/LAN-Dateien suchen …" data-i18n-placeholder="panel.files.search" />
            <button type="button" id="fs_go">Suchen</button>
          </div>
          <div class="fs-status" id="fs_status">Suchbegriff eingeben</div>
          <div class="fs-results" id="fs_results"></div>
        </div>`;
    case "quicklaunch":
      return `
        <div id="mod_quicklaunch" class="quick-launch">
          <details class="quick-launch-editor">
            <summary data-i18n="quickLaunch.manage">Einträge verwalten</summary>
            <label><span data-i18n="quickLaunch.name">Name (optional)</span><input data-quick-name maxlength="80"></label>
            <label><span data-i18n="quickLaunch.group">Gruppe (optional)</span><input data-quick-group maxlength="40"></label>
            <div class="action-row" data-quick-edit-controls hidden>
              <button type="button" data-quick-action="save-edit" data-i18n="quickLaunch.applyEdit">Änderung übernehmen</button>
              <button type="button" data-quick-action="cancel-edit" data-i18n="quickLaunch.cancelEdit">Abbrechen</button>
            </div>
            <div data-quick-add-controls>
              <div class="action-row">
                <button type="button" data-quick-action="file" data-i18n="quickLaunch.file">Datei oder Programm</button>
                <button type="button" data-quick-action="folder" data-i18n="quickLaunch.folder">Ordner</button>
              </div>
              <div class="quick-launch-field">
                <input type="url" data-quick-url maxlength="2048" placeholder="https://" aria-label="Webadresse" data-i18n-aria-label="quickLaunch.url">
                <button type="button" data-quick-action="url" data-i18n="quickLaunch.addUrl">Weblink hinzufügen</button>
              </div>
              <div class="action-row">
                <button type="button" data-quick-action="pins" data-i18n="quickLaunch.pins">Windows-Taskleiste</button>
                <button type="button" data-quick-action="favorites" data-i18n="quickLaunch.favorites">Desktop-Favoriten</button>
              </div>
              <div class="quick-launch-field" data-quick-import hidden>
                <select data-quick-source aria-label="Verknüpfung" data-i18n-aria-label="quickLaunch.source"></select>
                <button type="button" data-quick-action="import" data-i18n="quickLaunch.add">Hinzufügen</button>
              </div>
            </div>
          </details>
          <div class="quick-launch-list" data-quick-launch-list></div>
        </div>`;
    case "terminal":
      return `
        <div class="terminal-root">
          <div class="terminal-toolbar">
            <span class="terminal-status" data-terminal-status>PowerShell-Konsole bereit</span>
            <div class="terminal-grid-tools">
              <label>GRID <select class="terminal-select" data-terminal-layout aria-label="Terminal-Grid-Größe" data-i18n-aria-label="panel.terminal.grid"><option value="1x1">1×1</option><option value="2x2">2×2</option></select></label>
              <button type="button" data-terminal-add title="Terminal-Grid hinzufügen" data-i18n-title="panel.terminal.add">+</button>
            </div>
          </div>
          <div class="terminal-grid" data-terminal-grid></div>
        </div>`;
    case "cockpit":
      return window.cockpitPanel?.bodyHtml?.() || `<div class="path-empty">駕駛室模組未載入</div>`;
    case "media":
      return window.mediaPanel.bodyHtml();
    case "discord":
      return window.discordPanel?.bodyHtml?.() || `<div class="path-empty">Discord-Modul nicht geladen</div>`;
    case "brave":
      return window.bravePanel?.bodyHtml?.() || `<div class="path-empty">Brave-Modul nicht geladen</div>`;
    case "mediaMixer":
      return window.mediaMixerPanel?.bodyHtml?.() || `<div class="path-empty">Media-Mixer-Modul nicht geladen</div>`;
    case "awake":
      return window.awakePanel?.bodyHtml?.() || `<div class="path-empty">AWAKE-Modul nicht geladen</div>`;
    case "networkProcess":
      return window.networkProcessPanel?.bodyHtml?.() || `<div class="path-empty">Netzwerk-Modul nicht geladen</div>`;
    case "cassette":
      return window.cassettePanel?.bodyHtml?.() || `<div class="path-empty">磁帶模組未載入</div>`;
    case "ddj":
      return window.ddjPanel?.bodyHtml?.() || `<div class="path-empty">DDJ 模組未載入</div>`;
    case "cpuRail":
      return window.cpuRailPanel?.bodyHtml?.() || `<div class="path-empty">CPU 供電路徑模組未載入</div>`;
    case "calculator":
      return window.calculatorPanel?.bodyHtml?.() || `<div class="path-empty">計算器模組未載入</div>`;
    case "log":
      return `
        <div id="mod_log" class="log-panel">
          <div class="log-toolbar">
            <span data-log-file>Log wird geladen …</span>
            <select data-log-level aria-label="Log-Level" data-i18n-aria-label="panel.log.level">
              <option value="all">ALLE</option>
              <option value="error">ERROR</option>
              <option value="warn">WARN</option>
              <option value="info">INFO</option>
            </select>
            <button type="button" data-log-refresh title="Log aktualisieren" data-i18n-title="panel.log.refresh">↻</button>
          </div>
          <div class="log-list" data-log-list></div>
        </div>`;
    case "autostart":
      return `
        <div id="mod_autostart" class="autostart-panel">
          <div class="autostart-toolbar">
            <span data-autostart-count>Autostart-Einträge werden geladen …</span>
            <button type="button" data-autostart-refresh title="Autostart aktualisieren" data-i18n-title="panel.autostart.refresh">↻</button>
          </div>
          <div class="autostart-list" data-autostart-list></div>
        </div>`;
    case "dock":
      return window.dockPanel?.bodyHtml?.() || `<div class="path-empty">Dock-Modul nicht geladen</div>`;
    case "taskdock":
      return `<div id="task-dock-panel" class="task-dock-panel"><div class="dock-items task-dock-items" data-task-dock-items aria-label="Windows-Taskleistenverknüpfungen" data-i18n-aria-label="panel.dock.windows"></div></div>`;
    default:
      return "";
  }
}

function panelDisplayTitle(id) {
  return state.layout[id]?.title || PANEL_META[id]?.title || id;
}

function cardToolsHtml({ allowMinimize = true } = {}) {
  return `
    <span class="card-tools">
      ${allowMinimize ? '<button type="button" class="card-tool minimize-btn" data-card-act="minimize" title="In den Dock minimieren" data-i18n-title="panel.actions.minimize">−</button>' : ""}
      <button type="button" class="card-tool snap-btn" data-card-act="snap" title="1/4-Snap-Grid öffnen" data-i18n-title="panel.actions.snap" aria-label="1/4-Snap-Grid öffnen" data-i18n-aria-label="panel.actions.snap">▦</button>
      <button type="button" class="card-tool settings-btn" data-card-act="settings" title="Panel-Setup öffnen" data-i18n-title="panel.actions.settings" aria-label="Panel-Setup öffnen" data-i18n-aria-label="panel.actions.settings">⚙</button>
      <button type="button" class="card-tool more-btn" data-card-act="more" aria-haspopup="menu" aria-expanded="false" title="Weitere Aktionen" data-i18n-title="panel.actions.more" aria-label="Weitere Aktionen" data-i18n-aria-label="panel.actions.more">⋯</button>
    </span>`;
}

let activeCardMenu = null;

function closeCardMenus(options) {
  activeCardMenu?.close(options);
}

function openMenuPopup(menu, anchor, { point, label, focusTarget = anchor } = {}) {
  const trigger = point ? null : anchor;
  const toggled = Boolean(trigger && activeCardMenu?.trigger === trigger);
  closeCardMenus({ restoreFocus: toggled });
  if (toggled) return null;

  const controller = new AbortController();
  const options = { signal: controller.signal };
  const close = ({ restoreFocus = false } = {}) => {
    if (activeCardMenu?.close !== close) return;
    activeCardMenu = null;
    controller.abort();
    menu.remove();
    trigger?.setAttribute("aria-expanded", "false");
    if (restoreFocus && focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
  };
  activeCardMenu = { trigger, close };
  menu.setAttribute("role", "menu");
  if (label) menu.setAttribute("aria-label", label);
  menu.tabIndex = -1;
  trigger?.setAttribute("aria-expanded", "true");
  document.body.appendChild(menu);

  const position = () => {
    const margin = 8;
    const gap = 4;
    const rect = trigger?.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const left = point?.x ?? rect.right - width;
    const below = point?.y ?? rect.bottom + gap;
    const above = (point?.y ?? rect.top) - height - gap;
    const top = below + height <= window.innerHeight - margin ? below : above;
    menu.style.left = `${Math.max(margin, Math.min(left, window.innerWidth - width - margin))}px`;
    menu.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - height - margin))}px`;
  };
  const visibleItems = () => [...menu.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"]')]
    .filter((item) => !item.disabled && item.getClientRects().length > 0);

  document.addEventListener("pointerdown", (event) => {
    if (!menu.contains(event.target) && !trigger?.contains(event.target)) close();
  }, { ...options, capture: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
      close({ restoreFocus: true });
      return;
    }
    if (!menu.contains(event.target) || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = visibleItems();
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    let next = 0;
    if (event.key === "End") next = items.length - 1;
    if (event.key === "ArrowUp") next = (Math.max(0, current) - 1 + items.length) % items.length;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    items[next].focus();
  }, { ...options, capture: true });
  menu.addEventListener("toggle", (event) => {
    const group = event.target;
    group.querySelector("summary")?.setAttribute("aria-expanded", String(group.open));
    position();
  }, { ...options, capture: true });
  window.addEventListener("resize", position, options);
  window.addEventListener("blur", () => close(), options);
  position();
  (visibleItems()[0] || menu).focus({ preventScroll: true });
  return close;
}

function openCardMenu(anchorBtn, items, { point, label, title, focusTarget } = {}) {
  const menu = document.createElement("div");
  menu.className = "card-menu panel-menu";
  const menuSettings = window.edexRendererState?.settings || {};
  const menuWidth = Math.max(240, Math.min(640, Math.round(Number(menuSettings.panelMenuWidth) || 360)));
  const menuHeight = Math.max(240, Math.min(900, Math.round(Number(menuSettings.panelMenuHeight) || 520)));
  if (menu.style?.setProperty) {
    menu.style.setProperty("--card-menu-width", `${menuWidth}px`);
    menu.style.setProperty("--card-menu-height", `${menuHeight}px`);
  } else {
    menu.style.width = `${menuWidth}px`;
    menu.style.maxHeight = `${menuHeight}px`;
  }
  const translate = (key, fallback) => window.edexI18n?.t?.(key) || fallback;
  const menuLabel = label || translate("panel.menuTitle", "Panel-Menü");
  const panelTitle = title ?? anchorBtn?.closest(".hud-card, .path-card, .desktop-card, .program-card")
    ?.querySelector('.card-title-text, [aria-selected="true"] .path-tab-label')?.textContent?.trim();
  const menuHeader = `<div class="card-menu-header" aria-hidden="true"><span>${escapeHtml(menuLabel)}</span>${panelTitle ? `<strong>${escapeHtml(panelTitle)}</strong>` : ""}</div>`;
  const renderItem = (item, i) => {
    const separator = item.sep ? `<div class="card-menu-sep" role="separator"></div>` : "";
    if (item.kind === "tags") {
      const selected = new Set(item.tags || []);
      const dots = MACOS_TAGS.map((tag) => `
        <button type="button" class="macos-tag${selected.has(tag.id) ? " on" : ""}" data-tag="${tag.id}" role="menuitemcheckbox" tabindex="-1" aria-checked="${selected.has(tag.id)}" aria-label="${escapeHtml(tag.label)}" title="${escapeHtml(tag.label)}" style="--tag:${tag.color}"></button>
      `).join("");
      return `${separator}<div class="macos-tags" data-tags-idx="${i}">
        <div class="macos-tags-label">${escapeHtml(translate("menu.tags", "Markierung"))}</div>
        <div class="macos-tags-row">${dots}<button type="button" class="macos-tag none" data-tag="" role="menuitem" tabindex="-1" aria-label="${escapeHtml(translate("menu.clearTags", "Markierungen entfernen"))}">×</button></div>
      </div>`;
    }
    if (item.sep) return separator;
    return `<button type="button" data-menu-idx="${i}" role="menuitem" tabindex="-1">${escapeHtml(item.label)}</button>`;
  };
  const menuParts = [];
  for (let i = 0; i < items.length;) {
    const item = items[i];
    if (!item.group) {
      menuParts.push(renderItem(item, i));
      i += 1;
      continue;
    }
    const group = item.group;
    const groupItems = [];
    while (i < items.length && items[i].group === group) {
      groupItems.push(renderItem(items[i], i));
      i += 1;
    }
    menuParts.push(`<details class="card-menu-group"><summary role="menuitem" tabindex="-1" aria-expanded="false">${escapeHtml(group)}</summary><div class="card-menu-group-items" role="group">${groupItems.join("")}</div></details>`);
  }
  menu.innerHTML = `${menuHeader}${menuParts.join("")}`;
  window.edexI18n?.translatePage?.(menu);
  const close = openMenuPopup(menu, anchorBtn, {
    point, focusTarget,
    label: [menuLabel, panelTitle].filter(Boolean).join(" · ")
  });
  if (!close) return;
  menu.querySelectorAll("[data-menu-idx]").forEach((btn) => {
    btn.onclick = async (event) => {
      event.stopPropagation();
      const item = items[Number(btn.dataset.menuIdx)];
      close({ restoreFocus: true });
      try {
        await item?.action?.();
      } catch (error) {
        toast(error?.message || translate("menu.actionFailed", "Aktion fehlgeschlagen"));
      }
    };
  });
  menu.querySelectorAll("[data-tags-idx]").forEach((box) => {
    const item = items[Number(box.dataset.tagsIdx)];
    let current = [...(item.tags || [])];
    box.addEventListener("pointerdown", (event) => event.stopPropagation());
    box.querySelectorAll("[data-tag]").forEach((btn) => {
      btn.onclick = async (event) => {
        event.stopPropagation();
        const id = btn.dataset.tag;
        if (!id) current = [];
        else if (current.includes(id)) current = current.filter((t) => t !== id);
        else current = [...current, id];
        box.querySelectorAll("[data-tag]").forEach((dot) => {
          if (!dot.dataset.tag) return;
          const checked = current.includes(dot.dataset.tag);
          dot.classList.toggle("on", checked);
          dot.setAttribute("aria-checked", String(checked));
        });
        try {
          await item.onChange?.(current);
          item.tags = current;
        } catch (err) {
          toast(err.message || "Markierung konnte nicht aktualisiert werden");
        }
      };
    });
  });
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Fullscreen tutorials must capture hits even outside their highlighted panel.
// Otherwise the transparent Electron desktop drops clicks on Next/Skip to Windows.
const HUD_HIT_SEL = ".hud-card, .path-card, .program-card, .desktop-card, .card-menu, .task-dock-context-menu, .color-palette, .snap-layout-picker, #fab-bar, .modal_popup, .round-fab, .toast, .bockis-panel-tour, .bockis-first-run, .bockis-desktop-tour, dialog[open]";

function hasUiHold() {
  if (document.body.classList.contains("is-ui-hold")
      || document.body.classList.contains("is-ui-hold-temporary")) return true;
  return [
    ".card-menu", ".task-dock-context-menu", ".color-palette", ".snap-layout-picker",
    ".live-grid-overlay", "#edge-panel-focus-shade", ".bockis-panel-tour",
    ".bockis-first-run", ".bockis-desktop-tour", "dialog[open]"
  ].some(selector => Boolean(document.querySelector(selector)));
}

function pointHitsHud(x, y) {
  if (hasUiHold()) return true;
  for (const node of document.querySelectorAll("[data-web-pane], [data-media-browser], [data-brave-host]")) {
    if (node.hidden) continue;
    const r = node.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
  }
  try {
    const stack = document.elementsFromPoint(x, y) || [];
    for (const el of stack) {
      if (el?.closest?.(HUD_HIT_SEL)) return true;
    }
  } catch {
    // ignore
  }
  for (const node of document.querySelectorAll(HUD_HIT_SEL)) {
    // Dock backdrop is decorative / click-through (under transparent taskbar).
    if (node.classList?.contains("dock-bare") || node.id === "card_dock") continue;
    const r = node.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
  }
  return false;
}

function deskIconAt(x, y) {
  try {
    const stack = document.elementsFromPoint(x, y) || [];
    for (const el of stack) {
      const icon = el?.closest?.(".desk-icon[data-path]");
      if (icon) return icon;
    }
  } catch {
    // ignore
  }
  for (const icon of document.querySelectorAll(".desk-icon[data-path]")) {
    const r = icon.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return icon;
  }
  return null;
}

function setupDesktopClickThrough(mode = "desktop") {
  if (!window.edex?.setMouseIgnore) return;
  mode = mode === "overlay" ? "overlay" : "desktop";
  if (setupDesktopClickThrough._mode === mode) return;
  setupDesktopClickThrough._cleanup?.();
  setupDesktopClickThrough._mode = mode;
  // Native desktop: main process owns temporary external drag exceptions.
  // No cursor polling or hover hit-testing is needed for an interactive surface.
  if (mode === "desktop") {
    window.edex.setMouseIgnore(false);
    setupDesktopClickThrough._cleanup = null;
    return;
  }
  const subscriptions = [];
  const listen = (target, type, listener, options) => {
    target.addEventListener(type, listener, options);
    subscriptions.push(() => target.removeEventListener?.(type, listener, options));
  };
  let ignoring = true;
  window.edex.setMouseIgnore(true);
  const forceCapture = () => {
    if (ignoring) {
      ignoring = false;
      window.edex.setMouseIgnore(false);
    }
  };
  const applyAt = (x, y) => {
    if (hasUiHold()) {
      forceCapture();
      return;
    }
    if (document.body.classList.contains("is-file-dragging")) return;
    const overHud = pointHitsHud(x, y);
    if (document.body.classList.contains("is-file-drag-armed") && overHud) {
      forceCapture();
      return;
    }
    const blocking = document.querySelector(
      ".dragging, .is-file-dragging, .card-menu, .modal_popup, .drop-target, .color-palette, .bockis-panel-tour, .bockis-first-run, .bockis-desktop-tour"
    );
    const nextIgnore = !overHud && !blocking;
    if (nextIgnore === ignoring) return;
    ignoring = nextIgnore;
    window.edex.setMouseIgnore(nextIgnore);
  };
  // Poll OS cursor even while click-through — forwarded mousemove alone is unreliable
  // for the first click on desktop icons (ignore still true → click falls to wallpaper).
  const poll = () => {
    if (document.visibilityState === "hidden") return;
    if (fileDragBlocksHitPoll()) return;
    const pt = window.edex.getCursorClientPoint?.();
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
    applyAt(pt.x, pt.y);
  };
  // ~12Hz is enough for hit-testing; 32ms (~31Hz) burned CPU for little gain.
  setupDesktopClickThrough._timer = setInterval(poll, 80);
  // Native modal dialogs occupy the top layer; capture immediately, including
  // nested confirmations, rather than waiting for the next cursor poll.
  listen(document, "edex:dialog-change", () => {
    if (hasUiHold()) forceCapture();
    else poll();
  });
  listen(document, "pointermove", (event) => {
    applyAt(event.clientX, event.clientY);
  }, { capture: true, passive: true });
  listen(document, "pointerdown", (event) => {
    applyAt(event.clientX, event.clientY);
  }, true);
  listen(window, "edex:file-drag-ended", () => {
    // The main process restores click-through at drag end; resync its state with the hit-test.
    ignoring = true;
    const pt = window.edex.getCursorClientPoint?.();
    if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) applyAt(pt.x, pt.y);
  });
  listen(window, "dragover", (event) => {
    if (![...event.dataTransfer.types].includes("Files")) return;
    if (pointHitsHud(event.clientX, event.clientY)) forceCapture();
  }, true);
  setupDesktopClickThrough._cleanup = () => {
    clearInterval(setupDesktopClickThrough._timer);
    setupDesktopClickThrough._timer = null;
    subscriptions.forEach(unsubscribe => unsubscribe());
  };
}

function fileDragBlocksHitPoll() {
  return document.body.classList.contains("is-file-dragging");
}

function itemFromDeskNode(icon) {
  if (!icon) return null;
  try {
    if (icon.dataset.itemJson) return JSON.parse(icon.dataset.itemJson);
  } catch {
    // fall through
  }
  return itemFromIcon(icon);
}

  return {
    panelBody,
    cardToolsHtml,
    closeCardMenus,
    openMenuPopup,
    openCardMenu,
    pointHitsHud,
    deskIconAt,
    setupDesktopClickThrough,
    fileDragBlocksHitPoll,
    itemFromDeskNode
  };
})();
