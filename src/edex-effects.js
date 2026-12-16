/* Original eDEX-style globe / network / CPU / RAM / hardware helpers. */
(function () {
  let globeInstance = null;
  let globeGen = 0;
  let globeGrid = null;
  let globeObserver = null;
  let globeEvents = null;
  let globeResize = null;
  let animateTimer = null;
  let globeInitTimer = null;
  let globeConnectionsTimer = null;
  let globeConnections = [];
  let globeFilter = "world";
  let globeView = "globe";
  let netTimer = null;
  let trafficTimer = null;
  let cpuTimer = null;
  let memTimer = null;
  let sysTimer = null;
  let hwTimer = null;
  let hardwareSensorTimer = null;
  let sensorReadPending = false;
  let topTimer = null;
  const performancePolicy = window.edexPerformanceProfile;
  let profile = performancePolicy.normalize();
  let timings = performancePolicy.intervals(profile);
  let running = false;
  let topSort = "cpu";
  let trafficHistory = { up: [], down: [] };
  let cpuHistory = [];
  const gpuHistories = new WeakMap();
  const chipModes = { cpu: "overview", gpu: "overview" };
  const chipReadings = new WeakMap();
  let memHistory = [];
  let memAnim = 0;
  let rainRaf = null;
  let rainObs = null;
  let rainState = null;
  let rainOpts = { fontSize: 14, speed: 1 };
  let bootGlyphs = "0123456789ABCDEFabcdefxyznul";
  let bootLogLoaded = false;

  let themeCache = null;
  let themeCacheAt = 0;
  function themeRgb() {
    const now = performance.now();
    if (themeCache && now - themeCacheAt < 1000) return themeCache;
    const r = getComputedStyle(document.documentElement).getPropertyValue("--color_r").trim() || "170";
    const g = getComputedStyle(document.documentElement).getPropertyValue("--color_g").trim() || "207";
    const b = getComputedStyle(document.documentElement).getPropertyValue("--color_b").trim() || "209";
    themeCache = { r, g, b, css: `rgb(${r},${g},${b})` };
    themeCacheAt = now;
    return themeCache;
  }

  function pageActive() {
    return document.visibilityState !== "hidden";
  }

  function isPanelVisible(element) {
    return Boolean(element?.isConnected && !element.closest("[hidden], .minimized")
      && element.getClientRects().length && getComputedStyle(element).visibility === "visible");
  }

  function stopGlobe() {
    globeGen += 1;
    if (animateTimer) clearTimeout(animateTimer);
    if (globeInitTimer) clearTimeout(globeInitTimer);
    animateTimer = globeInitTimer = null;
    if (globeConnectionsTimer) clearTimeout(globeConnectionsTimer);
    globeConnectionsTimer = null;
    globeConnections = [];
    globeObserver?.disconnect();
    globeObserver = null;
    globeEvents?.abort();
    globeEvents = null;
    globeResize = null;
    const old = globeInstance;
    globeInstance = null;
    if (old) {
      old.active = false;
      try { old.renderer?.getContext?.()?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* optional extension */ }
      old.domElement?.remove();
    }
  }

  function escapeGlobeText(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;");
  }

  function connectionEndpoint(address, port) {
    const value = String(address || "-");
    return value.includes(":") && !value.startsWith("[") ? `[${value}]:${port || "-"}` : `${value}:${port || "-"}`;
  }

  function renderConnectionList(host, connections) {
    const list = host.querySelector(".globe-connections-list");
    if (!list) return;
    const filtered = globeFilter === "world"
      ? connections
      : connections.filter((item) => item.direction === globeFilter);
    if (!filtered.length) {
      list.innerHTML = `<div class="globe-list-empty">Keine aktiven Verbindungen</div>`;
      return;
    }
    list.innerHTML = `<div class="globe-list-head"><span>NAME</span><span>IP</span><span>ADRESSE</span></div>${filtered.map((item) => `
      <div class="globe-list-row ${escapeGlobeText(item.direction || "")}" title="${escapeGlobeText(item.process || "Unbekannt")}">
        <strong>${escapeGlobeText(item.process || "UNKNOWN")}</strong>
        <span>${escapeGlobeText(item.address || "-")}</span>
        <span>${escapeGlobeText(connectionEndpoint(item.localAddress, item.localPort))} → ${escapeGlobeText(connectionEndpoint(item.address, item.port))}</span>
      </div>`).join("")}`;
  }

  function applyGlobeView(host) {
    const canvas = host.querySelector("canvas");
    const placeholder = host.querySelector("#mod_globe_canvas_placeholder");
    const list = host.querySelector(".globe-connections-list");
    const listMode = globeView === "list";
    if (canvas) canvas.hidden = listMode;
    if (placeholder) placeholder.hidden = listMode;
    if (list) list.hidden = !listMode;
    if (!listMode) globeResize?.();
    host.querySelectorAll("[data-globe-view]").forEach((button) => {
      button.classList.toggle("on", button.dataset.globeView === globeView);
      button.setAttribute("aria-pressed", String(button.dataset.globeView === globeView));
    });
  }

  async function initGlobe() {
    const host = document.getElementById("mod_globe_innercontainer");
    const stage = document.getElementById("mod_globe_canvas_placeholder");
    if (!host || !stage) return;
    stopGlobe();
    stage.classList.remove("globe-error");
    const gen = globeGen;
    const alive = () => gen === globeGen && host.isConnected;
    const api = window.edexGlobeOptions;
    let raw = {};
    try { raw = JSON.parse(host.closest('[data-globe-options]')?.dataset.globeOptions || '{}'); } catch { /* defaults */ }
    const opts = api.normalize(raw);
    globeView = opts.view;
    globeFilter = opts.filter;
    globeEvents = new AbortController();
    const signal = globeEvents.signal;
    const filterButtons = host.querySelectorAll('[data-globe-filter]');
    const viewButtons = host.querySelectorAll('[data-globe-view]');
    host.querySelector('.globe-filters').hidden = !opts.controls;
    host.querySelector('.globe-view-switch').hidden = !opts.controls;
    const updateFilter = () => filterButtons.forEach(button => {
      const selected = button.dataset.globeFilter === globeFilter;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const colors = { outgoing: '#00f6ff', incoming: '#00ff75', local: '#ffd23c' };
    function drawConnections() {
      renderConnectionList(host, globeConnections);
      const filtered = globeFilter === 'world' ? globeConnections : globeConnections.filter(item => item.direction === globeFilter);
      const visible = filtered.filter(item => item.geo && Number.isFinite(item.geo.lat) && Number.isFinite(item.geo.lon));
      const counts = globeConnections.reduce((result, item) => {
        if (Object.hasOwn(result, item.direction)) result[item.direction] += 1;
        return result;
      }, { outgoing: 0, incoming: 0, local: 0 });
      const info = host.querySelector('.mod_globe_headerInfo');
      if (info) info.textContent = `${globeFilter.toUpperCase()} · OUT ${counts.outgoing} · IN ${counts.incoming} · LOCAL ${counts.local}`;
      if (!globeInstance?.scene) return;
      for (const marker of globeInstance.markers || []) marker.remove?.();
      globeInstance.markers.length = 0;
      for (const item of visible.slice(0, 100)) {
        const direction = Object.hasOwn(colors, item.direction) ? item.direction : 'outgoing';
        const marker = globeInstance.addMarker(item.geo.lat, item.geo.lon, opts.labels ? `${item.process}:${item.port}` : ' ', false, 1.18, colors[direction]);
        if (!opts.labels && marker?.labelSprite) marker.labelSprite.visible = false;
      }
    }
    for (const button of viewButtons) button.addEventListener('click', () => {
      globeView = button.dataset.globeView === 'list' ? 'list' : 'globe';
      applyGlobeView(host);
    }, { signal });
    for (const button of filterButtons) button.addEventListener('click', () => {
      globeFilter = button.dataset.globeFilter || 'world';
      updateFilter();
      drawConnections();
    }, { signal });
    updateFilter();
    applyGlobeView(host);
    // The list remains usable even if WebGL or the tile grid is unavailable.
    const refreshConnections = async () => {
      if (!alive()) return;
      try {
        const connections = await window.edex?.getLiveConnections?.();
        if (!alive()) return;
        globeConnections = Array.isArray(connections) ? connections : [];
        drawConnections();
      } catch (err) { console.warn('globe connections failed', err); }
      if (alive()) globeConnectionsTimer = setTimeout(refreshConnections, opts.refreshSeconds * 1000);
    };
    refreshConnections();
    try {
      if (!window.ENCOM || !window.edex?.getGlobeGrid) throw new Error('missing globe engine');
      if (!globeGrid?.tiles?.length) globeGrid = await window.edex.getGlobeGrid();
      if (!alive()) return;
      if (!globeGrid?.tiles?.length) throw new Error('missing globe tiles');
      const size = api.viewport(stage.clientWidth, stage.clientHeight) || { width: 1, height: 1 };
      const color = themeRgb().css;
      const globeTheme = window.__edexTheme?.globe || {};
      const instance = new window.ENCOM.Globe(size.width, size.height, {
        font: 'Rajdhani', data: [], tiles: globeGrid.tiles,
        baseColor: globeTheme.base || color, markerColor: globeTheme.marker || color,
        pinColor: globeTheme.pin || color, satelliteColor: globeTheme.satellite || color,
        scale: 1.05, viewAngle: 0.63,
        dayLength: opts.rotation ? opts.rotationSeconds * 1000 : Infinity,
        introLinesDuration: 2000, introLinesColor: globeTheme.marker || color,
        introLinesPersistent: true, maxPins: 300, maxMarkers: 100
      });
      globeInstance = instance;
      const canvas = instance.domElement;
      stage.appendChild(canvas);
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--color_light_black').trim() || '#05080d';
      instance.init(bg, () => {
        if (!alive() || globeInstance !== instance) return;
        globeResize = () => {
          if (!alive() || globeView !== 'globe') return;
          if (api.resize(instance, stage.clientWidth, stage.clientHeight, opts.zoom) && pageActive()) instance.tick();
        };
        globeObserver = new ResizeObserver(globeResize);
        globeObserver.observe(stage);
        applyGlobeView(host);
        drawConnections();
        const tick = () => {
          if (!alive() || globeInstance !== instance) return;
          if (pageActive() && globeView === 'globe' && stage.clientWidth && stage.clientHeight) instance.tick();
          animateTimer = setTimeout(() => requestAnimationFrame(tick), timings.globe);
        };
        tick();
        if (opts.satellites) setTimeout(() => {
          if (!alive() || globeInstance !== instance) return;
          const constellation = [];
          for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) constellation.push({
            lat: 50 * i - 30 + 15 * Math.random(), lon: 120 * j - 120 + 30 * i,
            altitude: Math.random() * 0.4 + 1.3
          });
          try { instance.addConstellation(constellation); } catch { /* optional animation */ }
        }, 2000);
      });
    } catch (err) {
      if (!alive()) return;
      console.warn('globe init failed', err);
      stage.classList.add('globe-error');
      stage.querySelector('h3').textContent = 'GLOBE OFFLINE';
      host.querySelector('.globe-view-switch').hidden = false;
      globeView = 'list';
      applyGlobeView(host);
    }
  }

  async function refreshNetstat() {
    const root = document.getElementById("mod_netstat");
    if (!root || !window.edex?.getNetStatus) return;
    const info = await window.edex.getNetStatus();
    const iname = document.getElementById("mod_netstat_iname");
    const stateEl = document.getElementById("mod_netstat_state")
      || document.querySelector("#mod_netstat_innercontainer > div:nth-child(1) > h2");
    const ipEl = document.getElementById("mod_netstat_ip")
      || document.querySelector("#mod_netstat_innercontainer > div:nth-child(2) > h2");
    const pingEl = document.getElementById("mod_netstat_ping")
      || document.querySelector("#mod_netstat_innercontainer > div:nth-child(3) > h2");
    if (iname) iname.textContent = info.iface ? `INTERFACE: ${info.iface}` : "INTERFACE: (OFFLINE)";
    if (stateEl) stateEl.textContent = info.state || (info.offline ? "OFFLINE" : "ONLINE");
    if (ipEl) ipEl.textContent = info.ip4 || info.externalIp || "--.--.--.--";
    if (pingEl) pingEl.textContent = info.ping != null ? `${info.ping}ms` : "--ms";
    root.classList.toggle("offline", Boolean(info.offline));
    const globe = document.getElementById("mod_globe");
    if (globe) globe.classList.toggle("offline", Boolean(info.offline));
    const header = document.querySelector(".mod_globe_headerInfo");
    if (header) header.textContent = info.externalIp || info.ip4 || "0.0000, 0.0000";
  }

  function strokeArcSpline(ctx, pts) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  }

  function cpuLoadColor(pct) {
    if (pct >= 90) return { stroke: "#ff4d4d", glow: "rgba(255,77,77,0.55)", fill0: "rgba(255,77,77,0.35)", fill1: "rgba(255,77,77,0.05)", level: "crit" };
    if (pct >= 70) return { stroke: "#ffb040", glow: "rgba(255,176,64,0.5)", fill0: "rgba(255,176,64,0.3)", fill1: "rgba(255,176,64,0.04)", level: "warn" };
    if (pct >= 45) return { stroke: "#5b8cff", glow: "rgba(91,140,255,0.45)", fill0: "rgba(91,140,255,0.28)", fill1: "rgba(91,140,255,0.04)", level: "mid" };
    return { stroke: "#2ee6c7", glow: "rgba(46,230,199,0.45)", fill0: "rgba(46,230,199,0.28)", fill1: "rgba(46,230,199,0.04)", level: "ok" };
  }

  /** Build a fine column-flow point grid once (cols × rows). */
  function ensurePointmap(host, cols, rows) {
    if (!host) return null;
    const c = Math.max(1, cols | 0);
    const r = Math.max(4, rows | 0);
    const need = c * r;
    if (host.dataset.pmCols === String(c) && host.dataset.pmRows === String(r) && host.childElementCount === need) {
      return host;
    }
    host.dataset.pmCols = String(c);
    host.dataset.pmRows = String(r);
    host.style.setProperty("--pm-cols", String(c));
    host.style.setProperty("--pm-rows", String(r));
    const frag = document.createDocumentFragment();
    for (let i = 0; i < need; i += 1) {
      const d = document.createElement("div");
      d.className = "edex-pt free";
      frag.appendChild(d);
    }
    host.replaceChildren(frag);
    return host;
  }

  /**
   * Paint a time-series as a fine vertical-bar point matrix.
   * grid-auto-flow: column → each column is one sample; dots light from bottom.
   * series values are 0..100 (or pass normalize=true with absolute units).
   */
  function paintSeriesPointmap(host, series, opts = {}) {
    const cols = Number(host?.dataset?.cols || opts.cols || 48);
    const rows = Number(host?.dataset?.rows || opts.rows || 12);
    const map = ensurePointmap(host, cols, rows);
    if (!map) return;
    const pts = map.children;
    const list = Array.isArray(series) ? series : [];
    let max = opts.max;
    if (!(max > 0)) {
      max = 0;
      for (const v of list) max = Math.max(max, Number(v) || 0);
      if (!(max > 0)) max = 1;
    }
    const useCpuTone = Boolean(opts.cpuTone);
    for (let col = 0; col < cols; col += 1) {
      const idx = list.length - cols + col;
      const raw = idx >= 0 ? Number(list[idx]) || 0 : 0;
      const pct = opts.asPercent ? Math.max(0, Math.min(100, raw)) : Math.max(0, Math.min(100, (raw / max) * 100));
      const lit = Math.round((pct / 100) * rows);
      const tone = useCpuTone ? cpuLoadColor(pct).level : "";
      for (let row = 0; row < rows; row += 1) {
        // column-major: index = col * rows + row; row 0 is top
        const el = pts[col * rows + row];
        if (!el) continue;
        const fromBottom = rows - 1 - row;
        if (fromBottom < lit) {
          el.className = tone ? `edex-pt on ${tone}` : "edex-pt on";
        } else {
          el.className = "edex-pt free";
        }
      }
    }
  }

  const CHART_COLORS = {
    up: { stroke: "#2ee6c7", glow: "rgba(46,230,199,0.55)", fill0: "rgba(46,230,199,0.22)", fill1: "rgba(46,230,199,0.02)" },
    down: { stroke: "#ffb347", glow: "rgba(255,179,71,0.5)", fill0: "rgba(255,179,71,0.22)", fill1: "rgba(255,179,71,0.02)" },
    cpuA: { stroke: "#5b8cff", glow: "rgba(91,140,255,0.35)", fill0: "rgba(91,140,255,0.1)", fill1: "rgba(91,140,255,0.01)" },
    cpuB: { stroke: "#e45cff", glow: "rgba(228,92,255,0.35)", fill0: "rgba(228,92,255,0.1)", fill1: "rgba(228,92,255,0.01)" },
    mem: { stroke: "#2ee6c7", glow: "rgba(46,230,199,0.45)", fill0: "rgba(46,230,199,0.28)", fill1: "rgba(46,230,199,0.02)" }
  };

  function coreStroke(i, total, base) {
    const t = total <= 1 ? 0 : i / (total - 1);
    const mix = (a, b) => Math.round(a + (b - a) * t);
    if (base === "a") {
      return `rgb(${mix(70, 150)}, ${mix(140, 200)}, ${mix(255, 180)})`;
    }
    return `rgb(${mix(180, 255)}, ${mix(70, 120)}, ${mix(255, 200)})`;
  }

  function toPointsFixed(series, w, h, maxValue) {
    const max = Math.max(1, maxValue || 100);
    return series.map((v, i) => {
      const x = (i / Math.max(1, series.length - 1)) * w;
      const ratio = Math.max(0, Math.min(1, v / max));
      const y = h - ratio * (h - 5) - 2.4;
      return { x, y };
    });
  }

  function drawMemGauge(canvas, usedPct, availPct, valueText = `${Math.round(usedPct)}%`, valueLabel = "USED") {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const size = Math.max(72, Math.min(canvas.clientWidth || 120, canvas.clientHeight || 120));
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.38;
    const rgb = themeRgb();
    const start = -Math.PI * 0.75;
    const span = Math.PI * 1.5;

    ctx.lineWidth = size * 0.08;
    ctx.lineCap = "round";
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.14)`;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + span);
    ctx.stroke();

    const used = Math.max(0, Math.min(1, usedPct / 100));
    ctx.strokeStyle = `rgb(${rgb.r},${rgb.g},${rgb.b})`;
    ctx.shadowColor = `rgba(${rgb.r},${rgb.g},${rgb.b},0.55)`;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + span * used);
    ctx.stroke();
    ctx.shadowBlur = 0;

    const avail = Math.max(0, Math.min(1 - used, availPct / 100));
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.35)`;
    ctx.lineWidth = size * 0.05;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, start + span * used, start + span * (used + avail));
    ctx.stroke();

    ctx.fillStyle = `rgb(${rgb.r},${rgb.g},${rgb.b})`;
    ctx.font = `600 ${Math.round(size * (String(valueText).length > 6 ? 0.16 : 0.22))}px Rajdhani, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(valueText), cx, cy - size * 0.02);
    ctx.globalAlpha = 0.55;
    ctx.font = `500 ${Math.round(size * 0.1)}px Rajdhani, sans-serif`;
    ctx.fillText(String(valueLabel), cx, cy + size * 0.16);
    ctx.globalAlpha = 1;
  }

  function prettyBytes(n) {
    if (!Number.isFinite(n)) return "0 B";
    const u = ["B", "KB", "MB", "GB"];
    let i = 0;
    let v = n;
    while (v >= 1024 && i < u.length - 1) {
      v /= 1024;
      i += 1;
    }
    return `${v.toFixed(i ? 1 : 0)} ${u[i]}`;
  }

  async function refreshTraffic() {
    const box = document.getElementById("mod_conninfo");
    if (!box || !window.edex?.getNetTraffic) return;
    const sample = await window.edex.getNetTraffic();
    trafficHistory.up.push(sample.upBps || 0);
    trafficHistory.down.push(sample.downBps || 0);
    if (trafficHistory.up.length > 72) trafficHistory.up.shift();
    if (trafficHistory.down.length > 72) trafficHistory.down.shift();
    // Shared scale so up/down are comparable on the fine point grid.
    let peak = 1;
    for (const v of trafficHistory.up) peak = Math.max(peak, Number(v) || 0);
    for (const v of trafficHistory.down) peak = Math.max(peak, Number(v) || 0);
    paintSeriesPointmap(document.getElementById("mod_conninfo_pointmap_up"), trafficHistory.up, {
      cols: 48, rows: 10, max: peak
    });
    paintSeriesPointmap(document.getElementById("mod_conninfo_pointmap_down"), trafficHistory.down, {
      cols: 48, rows: 10, max: peak
    });
    const up = document.getElementById("mod_conninfo_up");
    const down = document.getElementById("mod_conninfo_down");
    const upChartRate = document.getElementById("mod_conninfo_up_chart_rate");
    const downChartRate = document.getElementById("mod_conninfo_down_chart_rate");
    const totalOut = document.getElementById("mod_conninfo_total_out");
    const totalIn = document.getElementById("mod_conninfo_total_in");
    const upRate = `${prettyBytes(sample.upBps || 0)}/S`;
    const downRate = `${prettyBytes(sample.downBps || 0)}/S`;
    if (up) up.textContent = upRate;
    if (down) down.textContent = downRate;
    if (upChartRate) upChartRate.textContent = upRate;
    if (downChartRate) downChartRate.textContent = downRate;
    if (totalOut) totalOut.textContent = prettyBytes(sample.totalUp || 0);
    if (totalIn) totalIn.textContent = prettyBytes(sample.totalDown || 0);
  }

  async function refreshCpu() {
    if (!document.getElementById("mod_cpuinfo") || !window.edex?.getCpuMetrics) return;
    const cpu = await window.edex.getCpuMetrics();
    const root = document.getElementById("mod_cpuinfo");
    if (!root || !cpu) return;
    const metrics = chipReadings.get(root) || {};
    metrics.load = Number.isFinite(cpu.avg) ? cpu.avg : null;
    metrics.loads = (cpu.percents || []).map((value, index) => ({ label: `#${index + 1}`, value }));
    metrics.cpuFallbackTemperature = Number.isFinite(cpu.temperature) ? cpu.temperature : null;
    chipReadings.set(root, metrics);
    renderChipView(root);
    const cores = Math.max(1, cpu.cores || cpu.percents?.length || 1);
    const totalPct = Math.max(0, Math.min(100, Number(cpu.avg) || 0));

    if (!Array.isArray(cpuHistory) || cpuHistory.length !== 1 || !Array.isArray(cpuHistory[0])) {
      cpuHistory = [[]];
    }
    cpuHistory[0].push(totalPct);
    if (cpuHistory[0].length > 72) cpuHistory[0].shift();

    const name = document.getElementById("mod_cpuinfo_name")
      || document.querySelector("#mod_cpuinfo_innercontainer > h1 > i");
    if (name) name.textContent = cpu.name || "CPU";

    const totalEl = document.getElementById("mod_cpuinfo_total");
    const loadBox = document.querySelector("#mod_cpuinfo .cpu-total-load");
    const pal = cpuLoadColor(totalPct);
    if (totalEl) totalEl.textContent = `${totalPct.toFixed(0)}%`;
    if (loadBox) {
      loadBox.dataset.cpuLevel = pal.level;
      loadBox.style.setProperty("--cpu-load-color", pal.stroke);
    }

    if (chipModes.cpu === "overview") paintSeriesPointmap(document.getElementById("mod_cpuinfo_pointmap"), cpuHistory[0], {
      cols: 48, rows: 12, asPercent: true, cpuTone: true
    });

    const temp = document.getElementById("mod_cpuinfo_temp");
    if (temp) temp.textContent = String(cores);
    const mn = document.getElementById("mod_cpuinfo_speed_min");
    const mx = document.getElementById("mod_cpuinfo_speed_max");
    if (mn) mn.textContent = `${Number(cpu.speedMin || 0).toFixed(2)}GHz`;
    if (mx) mx.textContent = `${Number(cpu.speedMax || 0).toFixed(2)}GHz`;
  }

  async function refreshMem() {
    const root = document.getElementById("mod_ramwatcher");
    if (!root || !window.edex?.getMemMetrics) return;
    const mem = await window.edex.getMemMetrics();
    const total = Math.max(1, mem.total || 1);
    const used = Math.max(0, mem.used || 0);
    const free = Math.max(0, mem.free || 0);
    const available = Math.max(0, Math.min(total, mem.available != null ? mem.available : free));
    const cached = Math.max(0, Math.min(total, mem.cached || 0));
    const usedPct = (used / total) * 100;
    const freePct = (free / total) * 100;
    const availablePct = Math.max(0, Math.min(100, (available / total) * 100));
    const cachedPct = Math.max(0, Math.min(100, (cached / total) * 100));
    const availPct = Math.max(0, Math.min(freePct, availablePct * 0.35));
    const freeRemain = Math.max(0, freePct - availPct);

    const bytes = (value) => `${(value / 1073741824).toFixed(1)} GiB`;
    const gaugeMode = document.documentElement.dataset.ramGaugeMode || "used";
    const gaugeValues = {
      used: { pct: usedPct, text: `${Math.round(usedPct)}%`, label: "USED" },
      free: { pct: freePct, text: `${Math.round(freePct)}%`, label: "FREE" },
      cached: { pct: cachedPct, text: `${Math.round(cachedPct)}%`, label: "CACHED" },
      available: { pct: availablePct, text: `${Math.round(availablePct)}%`, label: "AVAIL" },
      total: { pct: 100, text: bytes(total), label: "TOTAL" }
    };
    const gauge = gaugeValues[gaugeMode] || gaugeValues.used;

    memAnim += (usedPct - memAnim) * 0.28;
    drawMemGauge(document.getElementById("mod_ramwatcher_gauge"), gauge.pct, availPct, gauge.text, gauge.label);

    const usedSeg = document.getElementById("mod_ramwatcher_used_seg");
    const availSeg = document.getElementById("mod_ramwatcher_avail_seg");
    const freeSeg = document.getElementById("mod_ramwatcher_free_seg");
    if (usedSeg) usedSeg.style.width = `${usedPct}%`;
    if (availSeg) availSeg.style.width = `${availPct}%`;
    if (freeSeg) freeSeg.style.width = `${freeRemain}%`;
    const setTxt = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = `${Math.round(v)}%`;
    };
    setTxt("mod_ramwatcher_used_pct", usedPct);
    setTxt("mod_ramwatcher_avail_pct", availPct);
    setTxt("mod_ramwatcher_free_pct", freeRemain);
    setTxt("mod_ramwatcher_cached_pct", cachedPct);
    const totalValue = document.getElementById("mod_ramwatcher_total_value");
    if (totalValue) totalValue.textContent = bytes(total);

    memHistory.push(usedPct);
    if (memHistory.length > 48) memHistory.shift();
    const wave = document.getElementById("mod_ramwatcher_wave");
    if (wave && memHistory.length >= 2) {
      const ctx = wave.getContext("2d");
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.max(40, wave.clientWidth || 200);
      const h = Math.max(24, wave.clientHeight || 40);
      const bw = Math.floor(w * dpr);
      const bh = Math.floor(h * dpr);
      // Avoid reallocating canvas buffer every poll (major GC / GPU cost)
      if (wave.width !== bw || wave.height !== bh) {
        wave.width = bw;
        wave.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const pts = toPointsFixed(memHistory, w, h, 100);
      const palette = CHART_COLORS.mem;
      ctx.save();
      strokeArcSpline(ctx, pts);
      ctx.lineTo(pts[pts.length - 1].x, h);
      ctx.lineTo(pts[0].x, h);
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, 0, 0, h);
      fill.addColorStop(0, palette.fill0);
      fill.addColorStop(1, palette.fill1);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = palette.stroke;
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = 5;
      strokeArcSpline(ctx, pts);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const info = document.getElementById("mod_ramwatcher_info");
    if (info) info.textContent = `USING ${bytes(used)} / ${bytes(total)}`;
    const swapBar = document.getElementById("mod_ramwatcher_swapbar");
    const swapText = document.getElementById("mod_ramwatcher_swaptext");
    if (swapBar) swapBar.value = Math.min(100, usedPct);
    if (swapText) swapText.textContent = `${bytes(free)} free`;
  }

  async function refreshSys() {
    if (!document.getElementById("sys_uptime") || !window.edex?.getSysMetrics) return;
    const s = await window.edex.getSysMetrics();
    const year = document.getElementById("sys_year");
    const month = document.getElementById("sys_month");
    const uptime = document.getElementById("sys_uptime");
    const type = document.getElementById("sys_type");
    const power = document.getElementById("sys_power");
    if (year) year.textContent = s.year;
    if (month) month.textContent = s.monthDay;
    if (uptime) uptime.textContent = s.uptime;
    if (type) type.textContent = s.type;
    if (power) power.textContent = s.power;
  }

  async function refreshHardware() {
    if (!document.getElementById("mod_hardwareInspector") || !window.edex?.getHardwareInfo) return;
    const info = await window.edex.getHardwareInfo();
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v || "NONE";
    };
    set("mod_hardwareInspector_manufacturer", info.manufacturer);
    set("mod_hardwareInspector_model", info.model);
    set("mod_hardwareInspector_chassis", info.chassis);
  }

  function chipDotCount(value) {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.max(1, Math.min(10, Math.round(value / 10)));
  }

  function chipReadingColor(value, temperature) {
    if (!Number.isFinite(value)) return "#2ee6c7";
    if (!temperature) return cpuLoadColor(Math.max(0, value)).stroke;
    if (value >= 85) return "#ff4d4d";
    if (value >= 70) return "#ffb040";
    if (value >= 50) return "#8bff7a";
    return "#7ee7ff";
  }

  function renderChipView(root) {
    const kind = root.dataset.chipPanel;
    const mode = chipModes[kind];
    const overview = root.querySelector("[data-chip-overview]");
    const detail = root.querySelector("[data-chip-detail]");
    if (!detail || !overview) return;
    overview.hidden = mode !== "overview";
    detail.hidden = mode === "overview";
    for (const button of root.querySelectorAll("[data-chip-view]")) {
      const active = button.dataset.chipView === mode;
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("on", active);
    }
    if (detail.hidden) return;
    const values = chipReadings.get(root) || {};
    const t = (key, fallback) => window.edexI18n?.t?.(key) || fallback;
    if (mode === "gauges") {
      const gauge = window.edexHardwareDashboard.gauge;
      const temperature = values.temperature ?? values.cpuFallbackTemperature;
      const markup = `<div class="chip-gauges">
        ${gauge(t("hardwareDashboard.load", "Auslastung"), values.load)}
        ${gauge(t("hardwareDashboard.temperature", "Temperatur"), temperature, "°C", 100, "temperature")}</div>`;
      if (detail.dataset.gauges !== markup || !detail.querySelector(".chip-gauges")) {
        detail.innerHTML = markup;
        detail.dataset.gauges = markup;
      }
      return;
    }
    const temperatures = mode === "temperature";
    const readings = (temperatures ? values.temperatures : values.loads) || [];
    if (!readings.some(reading => Number.isFinite(reading.value))) {
      detail.textContent = t("chipViews.unavailable", "Keine Einzelwerte verfügbar.");
      return;
    }
    const unit = temperatures ? "°C" : "%";
    const structure = JSON.stringify([mode, readings.map(reading => reading.label)]);
    let chart = detail.querySelector(".chip-pointmap");
    if (!chart || chart.dataset.structure !== structure) {
      chart = document.createElement("div");
      chart.className = "chip-pointmap";
      chart.dataset.structure = structure;
      chart.dataset.chipKind = kind;
      const totals = new Map();
      const occurrences = new Map();
      for (const { label } of readings) totals.set(label, (totals.get(label) || 0) + 1);
      for (const { label } of readings) {
        const card = document.createElement("div");
        card.className = "chip-reading";
        const title = document.createElement("span");
        title.className = "chip-reading-name";
        const count = (occurrences.get(label) || 0) + 1;
        occurrences.set(label, count);
        title.textContent = totals.get(label) > 1 ? `${label} (${count})` : label;
        title.title = title.textContent;
        const value = document.createElement("strong");
        value.className = "chip-reading-value";
        const dots = document.createElement("div");
        dots.className = "chip-reading-dots";
        dots.setAttribute("aria-hidden", "true");
        for (let dot = 0; dot < 10; dot++) dots.append(document.createElement("i"));
        card.append(title, value, dots);
        chart.append(card);
      }
      detail.replaceChildren(chart);
    }
    [...chart.children].forEach((card, index) => {
      const reading = readings[index];
      const count = chipDotCount(reading.value);
      card.style.setProperty("--chip-reading-tone", chipReadingColor(reading.value, temperatures));
      const value = card.querySelector(".chip-reading-value");
      const text = Number.isFinite(reading.value) ? `${Math.round(reading.value)} ${unit}` : "—";
      if (value.textContent !== text) value.textContent = text;
      [...card.lastElementChild.children].forEach((dot, i) => dot.classList.toggle("on", i < count));
    });
  }

  function renderGpuPointmap(root, snapshot, model) {
    const { gpu, vram, gpuId } = model;
    const availableLoad = Number.isFinite(gpu.load);
    const load = availableLoad ? Math.max(0, Math.min(100, gpu.load)) : null;
    let history = gpuHistories.get(root);
    if (!history || history.device !== gpuId) {
      history = { device: gpuId, sampleAt: null, samples: [] };
      gpuHistories.set(root, history);
    }
    if (!snapshot.sampleAt || snapshot.sampleAt !== history.sampleAt) {
      history.samples.push(load);
      if (history.samples.length > 48) history.samples.shift();
      history.sampleAt = snapshot.sampleAt;
    }
    const format = (value, units, digits = 0) => Number.isFinite(value) ? `${value.toFixed(digits)} ${units}` : "—";
    const values = {
      name: gpuId ? gpu.name : "—", load: format(load, "%"),
      temperature: format(gpu.temperature, "°C"), clock: format(Number.isFinite(gpu.clock) ? gpu.clock / 1000 : null, "GHz", 2),
      power: format(gpu.power, "W"), vram: format(vram.used, "GB", 1)
    };
    if (Number.isFinite(vram.used) && Number.isFinite(vram.total)) values.vram = `${vram.used.toFixed(1)} / ${vram.total.toFixed(1)} GB`;
    for (const [field, value] of Object.entries(values)) {
      const node = root.querySelector(`[data-gpu-value="${field}"]`);
      if (node) node.textContent = value;
    }
    const loadBox = root.querySelector(".cpu-total-load");
    if (loadBox) {
      const tone = cpuLoadColor(load ?? 0);
      loadBox.dataset.cpuLevel = tone.level;
      loadBox.style.setProperty("--cpu-load-color", tone.stroke);
    }
    chipReadings.set(root, { load, temperature: gpu.temperature, loads: model.gpuLoads, temperatures: model.gpuTemperatures });
    renderChipView(root);
    if (chipModes.gpu === "overview") paintSeriesPointmap(root.querySelector("#mod_gpuinfo_pointmap"), history.samples, {
      cols: 48, rows: 12, asPercent: true, cpuTone: true
    });
  }

  async function refreshHardwareSensors(scanPrerequisites = false) {
    if (!scanPrerequisites && (!pageActive() || sensorReadPending)) return;
    const visible = element => scanPrerequisites || isPanelVisible(element.closest("[data-hardware-panel]") || element);
    const statuses = [...document.querySelectorAll("[data-hardware-status]")].filter(visible);
    const lists = [...document.querySelectorAll("[data-hardware-sensors]")].filter(visible);
    const dashboards = [...document.querySelectorAll("[data-hardware-panel]")].filter(visible);
    const gpu = document.getElementById("mod_gpuinfo");
    const cpu = document.getElementById("mod_cpuinfo");
    const needsCpuSensors = () => isPanelVisible(cpu) && ["temperature", "gauges"].includes(chipModes.cpu);
    if (!statuses.length && !isPanelVisible(gpu) && !needsCpuSensors()) return;
    const setStatus = (state, text) => statuses.forEach((status) => {
      status.dataset.state = state;
      status.textContent = text;
    });
    const renderDashboards = snapshot => {
      const model = (isPanelVisible(gpu) || needsCpuSensors()) && window.edexHardwareDashboard?.buildCurrentModel(snapshot);
      dashboards.filter(visible).forEach(root => window.edexHardwareDashboard.render(root, snapshot, model || undefined));
      if (model && needsCpuSensors()) {
        chipReadings.set(cpu, { ...chipReadings.get(cpu), temperature: model.cpu.temperature, temperatures: model.cpuTemperatures });
        renderChipView(cpu);
      }
      if (model && isPanelVisible(gpu)) renderGpuPointmap(gpu, snapshot, model);
    };
    const clearLists = () => {
      lists.forEach((list) => list.replaceChildren());
      renderDashboards({ state: "error", sensors: [] });
    };
    const readSensors = scanPrerequisites
      ? window.edex?.scanHardwarePrerequisites
      : window.edex?.getHardwareSensorData;
    if (!readSensors) {
      setStatus("error", "Hardware-Monitor nicht verfügbar");
      clearLists();
      return;
    }

    if (scanPrerequisites) setStatus("checking", "Hardware-Sensoren werden geprüft …");
    if (!scanPrerequisites) sensorReadPending = true;
    try {
      const result = await readSensors();
      const version = result.pawnIoVersion ? ` v${result.pawnIoVersion}` : "";
      const messages = {
        ready: result.pawnIoInstalled
          ? `Live-Sensoren verfügbar · PawnIO${version} (Registry)`
          : "Live-Sensoren verfügbar · PawnIO fehlt, Werte ggf. unvollständig",
        "missing-driver": "PawnIO nicht gefunden · Treiber installieren",
        waiting: "Keine Sensorwerte gemeldet",
        unsupported: "LibreHardwareMonitor mit PawnIO benötigt Windows",
        error: `Sensorzugriff fehlgeschlagen: ${result.error || "unbekannter Fehler"}`
      };
      let statusText = messages[result.state] || "Unbekannter Hardware-Monitor-Status";
      if (result.state === "waiting" && result.error) statusText += ` · ${result.error}`;
      if (result.state === "missing-driver" && result.error) statusText += ` · ${result.error}`;
      if (result.pawnIoService) statusText += ` · PawnIO service: ${result.pawnIoService}`;
      if (result.elevated === false) statusText += " · Ohne Administratorrechte (Teilzugriff möglich)";
      if (result.state === "ready" && result.error) statusText += ` · Teilzugriff: ${result.error}`;
      setStatus(result.state || "error", statusText);
      lists.forEach((list) => list.replaceChildren());
      renderDashboards(result);
      if (result.state !== "ready" || !lists.length) return;
      const sensors = selectHardwareSensors((result.sensors || []).filter(sensor => typeof sensor.value === "number" && Number.isFinite(sensor.value)), 6);
      lists.forEach((list) => sensors.forEach((sensor) => {
        const row = document.createElement("div");
        row.className = "hwinfo-sensor-reading";
        const label = document.createElement("span");
        label.textContent = sensor.name || "Sensor";
        const value = document.createElement("span");
        const number = Number(sensor.value);
        const displayValue = Number.isFinite(number)
          ? number.toLocaleString(undefined, { maximumFractionDigits: 2 })
          : String(sensor.value ?? "");
        value.textContent = `${displayValue}${sensor.unit ? ` ${sensor.unit}` : ""}`;
        row.append(label, value);
        list.append(row);
      }));
    } catch (error) {
      setStatus("error", `Sensorzugriff fehlgeschlagen: ${error.message || String(error)}`);
      clearLists();
    } finally {
      if (!scanPrerequisites) sensorReadPending = false;
    }
  }

  function selectHardwareSensors(sensors, limit) {
    const categories = [
      ["temperature", /temp|temperatur|tctl|tdie|°c/i],
      ["power", /power|leistung|watt|\[w\]/i],
      ["load", /usage|utilization|auslastung|load|last|%/i],
      ["fan", /fan|lüfter|luefter|rpm|drehzahl/i],
      ["clock", /clock|takt|frequency|frequenz|mhz|ghz/i],
      ["other", /.*/]
    ];
    const grouped = categories.map(() => []);
    for (const sensor of sensors) {
      const name = String(sensor.name || "");
      const categoryIndex = categories.findIndex(([, pattern]) => pattern.test(name));
      grouped[Math.max(categoryIndex, 0)].push(sensor);
    }
    const selected = [];
    for (let index = 0; selected.length < limit; index += 1) {
      let found = false;
      for (const category of grouped) {
        if (category[index]) {
          selected.push(category[index]);
          found = true;
          if (selected.length >= limit) break;
        }
      }
      if (!found) break;
    }
    return selected;
  }

  async function refreshToplist() {
    const table = document.getElementById("mod_toplist_table");
    if (!table || !window.edex?.getTopProcesses) return;
    const data = await window.edex.getTopProcesses();
    const rows = [...(data.list || [])].sort((a, b) => Number(b[topSort] || 0) - Number(a[topSort] || 0));
    table.replaceChildren(...rows.map((p) => {
      const row = document.createElement("tr");
      const pid = document.createElement("td");
      const name = document.createElement("td");
      const value = document.createElement("td");
      const nameStrong = document.createElement("strong");
      pid.textContent = String(p.pid ?? "");
      nameStrong.textContent = String(p.name ?? "");
      const rawValue = Number(p[topSort]) || 0;
      if (topSort === "energy") {
        const units = ["B/s", "KB/s", "MB/s", "GB/s"];
        let amount = rawValue;
        let unit = 0;
        while (amount >= 1024 && unit < units.length - 1) {
          amount /= 1024;
          unit += 1;
        }
        value.textContent = `${amount >= 100 ? amount.toFixed(0) : amount.toFixed(1)} ${units[unit]}`;
      } else if (topSort === "conn") {
        value.textContent = `${rawValue} CONN`;
      } else {
        value.textContent = `${rawValue}%`;
      }
      name.appendChild(nameStrong);
      row.append(pid, name, value);
      return row;
    }));
    const tasks = document.getElementById("mod_cpuinfo_tasks");
    if (tasks && data.tasks != null) tasks.textContent = String(data.tasks);
  }

  function start() {
    stop();
    running = true;
    document.querySelectorAll("[data-top-sort]").forEach((button) => {
      button.addEventListener("click", () => {
        topSort = button.dataset.topSort || "cpu";
        document.querySelectorAll("[data-top-sort]").forEach((item) => item.classList.toggle("on", item === button));
        refreshToplist();
      });
    });
    document.querySelectorAll("[data-conn-view]").forEach((button) => {
      button.addEventListener("click", () => {
        const root = document.getElementById("mod_conninfo");
        if (!root) return;
        const mode = button.dataset.connView || "live";
        root.dataset.connMode = mode;
        document.querySelectorAll("[data-conn-view]").forEach((item) => item.classList.toggle("on", item === button));
      });
    });
    document.querySelectorAll("[data-chip-panel]").forEach(root => {
      root.querySelectorAll("[data-chip-view]").forEach(button => {
        button.onclick = () => {
          chipModes[root.dataset.chipPanel] = button.dataset.chipView;
          renderChipView(root);
          if (root.dataset.chipPanel === "cpu" && ["temperature", "gauges"].includes(button.dataset.chipView)) refreshHardwareSensors();
        };
      });
      renderChipView(root);
    });
    document.querySelectorAll("[data-ram-gauge]").forEach((button) => {
      button.addEventListener("click", async () => {
        const mode = button.dataset.ramGauge || "used";
        if (typeof window.setRamGaugeMode === "function") {
          await window.setRamGaugeMode(mode);
        } else {
          document.documentElement.dataset.ramGaugeMode = mode;
          await window.edex.saveSettings({ ramGaugeMode: mode });
        }
        document.querySelectorAll("[data-ram-gauge]").forEach((item) => item.classList.toggle("on", item === button));
        refreshMem();
      });
    });
    document.querySelectorAll("[data-hardware-scan]").forEach((button) => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          await refreshHardwareSensors(true);
        } finally {
          button.disabled = false;
        }
      });
    });
    if (document.getElementById("mod_globe")) {
      globeInitTimer = setTimeout(() => initGlobe(), 400);
    }
    startPolling(true);
    if (document.getElementById("mod_coderain_canvas")) startRain();
  }

  function startPolling(immediate) {
    if (document.getElementById("mod_netstat")) {
      if (immediate) refreshNetstat();
      netTimer = setInterval(() => { if (pageActive()) refreshNetstat(); }, timings.net);
    }
    if (document.getElementById("mod_conninfo")) {
      if (immediate) refreshTraffic();
      trafficTimer = setInterval(() => { if (pageActive()) refreshTraffic(); }, timings.traffic);
    }
    if (document.getElementById("mod_cpuinfo")) {
      if (immediate) refreshCpu();
      cpuTimer = setInterval(() => { if (pageActive()) refreshCpu(); }, timings.cpu);
    }
    if (document.getElementById("mod_ramwatcher")) {
      if (immediate) refreshMem();
      memTimer = setInterval(() => { if (pageActive()) refreshMem(); }, timings.mem);
    }
    if (document.getElementById("sys_uptime")) {
      if (immediate) refreshSys();
      sysTimer = setInterval(() => { if (pageActive()) refreshSys(); }, timings.sys);
    }
    const workspace = document.getElementById("workspace") || document;
    const hasHardwareInfo = Boolean(workspace.querySelector("#mod_hardwareInspector"));
    const hasHardwarePanel = Boolean(workspace.querySelector("[data-hardware-status], [data-hardware-sensors], #mod_gpuinfo, #mod_cpuinfo"));
    if (hasHardwareInfo) {
      const refreshVisibleHardware = () => {
        if (pageActive() && isPanelVisible(document.getElementById("mod_hardwareInspector"))) refreshHardware();
      };
      if (immediate) refreshVisibleHardware();
      hwTimer = setInterval(refreshVisibleHardware, timings.hw);
    }
    if (hasHardwarePanel) {
      if (immediate) refreshHardwareSensors();
      hardwareSensorTimer = setInterval(() => {
        if (pageActive()) refreshHardwareSensors();
      }, timings.sensor);
    }
    if (document.getElementById("mod_toplist_table")) {
      if (immediate) refreshToplist();
      topTimer = setInterval(() => { if (pageActive()) refreshToplist(); }, timings.top);
    }
  }
  function setPerformanceProfile(value) {
    const next = performancePolicy.normalize(value);
    if (JSON.stringify(next) === JSON.stringify(profile)) return;
    profile = next; timings = performancePolicy.intervals(profile);
    if (running) { stopPolling(); startPolling(false); }
  }
  function performanceStatus() {
    return { profile: {...profile}, intervals: {...timings}, active: { net:netTimer!==null, traffic:trafficTimer!==null, cpu:cpuTimer!==null, mem:memTimer!==null, sys:sysTimer!==null, hw:hwTimer!==null, sensor:hardwareSensorTimer!==null, top:topTimer!==null, globe:Boolean(globeInstance), rain:rainRaf!==null } };
  }

  function stopRain() {
    if (rainRaf) cancelAnimationFrame(rainRaf);
    rainRaf = null;
    rainObs?.disconnect();
    rainObs = null;
    rainState = null;
  }

  function decodeBootLog(text) {
    return String(text || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&amp;/g, "&");
  }

  async function loadBootLog() {
    if (bootLogLoaded) return;
    bootLogLoaded = true;
    try {
      const res = await fetch("../assets/misc/boot_log.txt");
      const text = decodeBootLog(await res.text());
      const set = new Set(bootGlyphs.split(""));
      for (const ch of text) {
        if (ch.trim() && ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) < 127) set.add(ch);
      }
      bootGlyphs = [...set].join("") || bootGlyphs;
    } catch {
      bootLogLoaded = false;
    }
  }

  function setRainOptions(opts = {}) {
    if (Number.isFinite(Number(opts.fontSize))) {
      rainOpts.fontSize = Math.max(8, Math.min(72, Math.round(Number(opts.fontSize))));
    }
    if (Number.isFinite(Number(opts.speed))) {
      rainOpts.speed = Math.max(0.1, Math.min(8, Number(opts.speed)));
    }
    const canvas = document.getElementById("mod_coderain_canvas");
    if (canvas && rainState) layoutRain(canvas);
    else if (canvas && !rainRaf) startRain();
  }

  function layoutRain(canvas) {
    const host = document.getElementById("mod_coderain_stream") || canvas?.parentElement;
    if (!canvas || !host) return;
    const dpr = 1;
    const w = Math.max(48, canvas.clientWidth || host.clientWidth || 200);
    const h = Math.max(48, canvas.clientHeight || host.clientHeight || 120);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.transform = "translateZ(0)";
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true }) || canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const font = rainOpts.fontSize;
    const cols = Math.max(4, Math.floor(w / Math.max(6, font * 0.85)));
    const oldDrops = rainState?.drops || [];
    rainState = {
      ctx,
      w,
      h,
      cols,
      drops: Array.from({ length: cols }, (_, i) => oldDrops[i] ?? Math.random() * (h / font)),
      baseSpeed: Array.from({ length: cols }, () => 0.18 + Math.random() * 0.55)
    };
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--color_light_black").trim() || "#05080d";
    ctx.fillRect(0, 0, w, h);
  }

  function startRain() {
    stopRain();
    const canvas = document.getElementById("mod_coderain_canvas");
    const host = document.getElementById("mod_coderain_stream") || canvas?.parentElement;
    if (!canvas || !host) return;
    loadBootLog();
    layoutRain(canvas);
    rainObs = new ResizeObserver(() => {
      if (document.getElementById("mod_coderain_canvas")) layoutRain(canvas);
    });
    rainObs.observe(host);

    let rainLast = 0;
    const tick = (ts) => {
      rainRaf = requestAnimationFrame(tick);
      if (!document.getElementById("mod_coderain_canvas") || !rainState) {
        rainRaf = null;
        return;
      }
      if (!pageActive()) return;
      if (rainLast && ts - rainLast < timings.rain) return; // capped canvas text rendering
      rainLast = ts;
      const { ctx, w, h, cols, drops, baseSpeed } = rainState;
      const font = rainOpts.fontSize;
      const rgb = themeRgb();
      ctx.fillStyle = "rgba(5, 8, 13, 0.18)";
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${font}px "Share Tech Mono", ui-monospace, monospace`;
      ctx.textBaseline = "top";
      const colW = Math.max(6, font * 0.85);
      const glyphs = bootGlyphs;
      for (let i = 0; i < cols; i += 1) {
        const x = i * colW;
        const y = drops[i] * font;
        const head = glyphs.charAt(Math.floor(Math.random() * glyphs.length)) || "0";
        const trail = glyphs.charAt(Math.floor(Math.random() * glyphs.length)) || "1";
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.28)`;
        ctx.fillText(trail, x, y - font);
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.9)`;
        ctx.fillText(head, x, y);
        drops[i] += (baseSpeed[i] || 0.4) * rainOpts.speed;
        if (y > h && Math.random() > 0.96) drops[i] = -Math.random() * 12;
      }
    };
    rainRaf = requestAnimationFrame(tick);
  }

  function stopPolling() {
    if (netTimer) clearInterval(netTimer);
    if (trafficTimer) clearInterval(trafficTimer);
    if (cpuTimer) clearInterval(cpuTimer);
    if (memTimer) clearInterval(memTimer);
    if (sysTimer) clearInterval(sysTimer);
    if (hwTimer) clearInterval(hwTimer);
    if (hardwareSensorTimer) clearInterval(hardwareSensorTimer);
    if (topTimer) clearInterval(topTimer);
    netTimer = trafficTimer = cpuTimer = memTimer = sysTimer = hwTimer = hardwareSensorTimer = topTimer = null;
  }
  function stop() {
    running = false;
    stopPolling();
    stopRain();
    stopGlobe();
  }

  window.edexEffects = { start, stop, isPanelVisible, setPerformanceProfile, performanceStatus, initGlobe, refreshNetstat, refreshMem, setRainOptions, refreshHardwareSensors };
})();
