(function () {
  "use strict";

  const dashboardOptions = typeof module !== "undefined" && module.exports
    ? require("./hardware-dashboard-options") : window.edexHardwareDashboardOptions;
  let options = dashboardOptions.normalize();
  const snapshots = new WeakMap();
  // Discover connected roots on demand; never retain detached DOM nodes.
  let availableNetworks = [];
  const t = (key, fallback) => typeof window !== "undefined"
    ? (window.edexI18n?.t?.(`hardwareDashboard.${key}`) || fallback) : fallback;
  const unavailable = "Nicht verf\u00fcgbar";
  const finite = (value) => typeof value === "number" && Number.isFinite(value);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const number = (value, digits = 0) => finite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: digits }) : unavailable;
  const valueText = (value, unit, digits = 0) => finite(value) ? `${number(value, digits)} ${unit}`.trim() : unavailable;
  const percent = (used, total) => finite(used) && finite(total) && total > 0 ? used / total * 100 : null;
  const clamp = (value) => Math.max(0, Math.min(100, value));

  const metricTypes = { load: ["Load"], temperature: ["Temperature"], clock: ["Clock"], power: ["Power"], fan: ["Fan"], used: ["Data", "SmallData"], total: ["Data", "SmallData"], upload: ["Throughput"], download: ["Throughput"] };
  const sectionMetrics = { cpu: ["load", "temperature", "clock", "power", "fan"], gpu: ["load", "temperature", "clock", "power", "fan"], ram: ["load", "clock", "used", "total"], vram: ["load", "clock", "used", "total"], network: ["upload", "download"], storage: ["temperature"] };
  const mappingKey = (section, metric, deviceId) => `${section}.${metric}${deviceId ? `:${deviceId}` : ""}`;
  const candidatesFor = (snapshot, section, metric, deviceId) => {
    const list = Array.isArray(snapshot.sensors) ? snapshot.sensors : [];
    return list.filter(sensor => {
      if (typeof sensor.id !== "string" || !sensor.id || !metricTypes[metric]?.includes(sensor.sensorType)) return false;
      const type = sensor.rootHardwareType || sensor.hardwareType || "";
      const id = sensor.rootHardwareId || sensor.hardwareId;
      if (section === "cpu" && metric === "temperature" && /distance|tjmax/i.test(sensor.sensorName || "")) return false;
      if (section === "cpu") return type === "Cpu" || (metric === "fan" && /^(Motherboard|SuperIO)$/.test(type));
      if (section === "ram") return type === "Memory" || (metric === "clock" && /^(Motherboard|SuperIO)$/.test(type));
      return Boolean(deviceId) && id === deviceId;
    });
  };
  function applyMapping(snapshot, mappings, section, data, deviceId) {
    for (const metric of sectionMetrics[section]) {
      const id = mappings[mappingKey(section, metric, deviceId)];
      if (!id) continue;
      const reading = candidatesFor(snapshot, section, metric, deviceId).find(sensor => sensor.id === id);
      data[metric] = snapshot.state === "ready" && finite(reading?.value)
        ? (reading.sensorType === "SmallData" ? reading.value / 1024 : reading.value) : null;
    }
    return data;
  }
  function buildModel(snapshot, selectedGpuId, mappings = {}) {
    // Hardware identifiers and types are authoritative; display names are not device identities.
    const detected = snapshot.state === "ready" && Array.isArray(snapshot.sensors) ? snapshot.sensors : [];
    const sensors = detected.filter((sensor) => finite(sensor.value));
    const typeOf = (sensor) => sensor.rootHardwareType || sensor.hardwareType || "";
    const idOf = (sensor) => sensor.rootHardwareId || sensor.hardwareId;
    const nameOf = (sensor) => sensor.rootHardwareName || sensor.hardwareName || unavailable;
    const sensorName = (sensor) => sensor.sensorName || "";
    const devices = (pattern) => [...new Map(detected.filter((sensor) => pattern.test(typeOf(sensor)) && idOf(sensor))
      .map((sensor) => [idOf(sensor), { id: idOf(sensor), name: nameOf(sensor) }])).values()];
    const group = (id) => id ? sensors.filter((sensor) => idOf(sensor) === id) : [];
    const pick = (list, type, patterns) => {
      const candidates = list.filter((sensor) => sensor.sensorType === type);
      for (const pattern of patterns) {
        const found = candidates.find((sensor) => pattern.test(sensorName(sensor)));
        if (found) return found.value;
      }
      return null;
    };
    const corePattern = /^(?:CPU )?(?:(?:P|E)[ -]?)?Core\s*#?\d+(?:\s*\((?:T\d+|P-Core|E-Core)\))?(?:\s*\(T\d+\))?$/i;
    const readings = (list, type, pattern) => list
      .filter(sensor => sensor.sensorType === type && pattern.test(sensorName(sensor)))
      .map(sensor => ({ label: sensorName(sensor), value: sensor.value }));
    const coreAggregate = (list, type, reducer) => {
      const values = readings(list, type, corePattern).map(sensor => sensor.value);
      return values.length ? reducer(values) : null;
    };
    const dataGb = (list, patterns) => {
      const gb = pick(list, "Data", patterns);
      const mb = pick(list, "SmallData", patterns);
      return gb ?? (mb === null ? null : mb / 1024);
    };
    const cpuDevice = devices(/^Cpu$/)[0];
    const gpus = devices(/^Gpu/);
    const gpuDevice = gpus.find((device) => device.id === selectedGpuId) || gpus[0];
    const cpuSensors = group(cpuDevice?.id);
    const gpuSensors = group(gpuDevice?.id);
    const boardSensors = sensors.filter((sensor) => /^(Motherboard|SuperIO)$/.test(typeOf(sensor)));
    const board = {
      temperature: pick(boardSensors, "Temperature", [/^Mainboard$/i, /^Motherboard$/i, /^System$/i, /^SYSTIN$/i, /^(?:Mainboard|Motherboard|System) Temperature$/i])
    };
    const cpuFan = pick(cpuSensors, "Fan", [/cpu|processor/i])
      ?? pick(boardSensors, "Fan", [/cpu|processor/i]);
    const gpuFan = pick(gpuSensors, "Fan", [/gpu|fan/i]);
    const cpu = {
      name: cpuDevice?.name || unavailable,
      load: pick(cpuSensors, "Load", [/^CPU Total$/i, /^Total$/i]),
      temperature: pick(cpuSensors, "Temperature", [/^CPU Package$/i, /^(?:CPU )?(?:Tctl\/Tdie|Tdie|Tctl)$/i, /^(?:CPU )?Core Max$/i])
        ?? coreAggregate(cpuSensors, "Temperature", values => Math.max(...values))
        ?? pick(cpuSensors, "Temperature", [/^(?:CPU )?Core Average$/i, /^CPU Die \(average\)$/i]),
      clock: pick(cpuSensors, "Clock", [/^Core Average$/i, /^CPU Core Average$/i])
        ?? coreAggregate(cpuSensors, "Clock", values => values.reduce((sum, value) => sum + value, 0) / values.length),
      power: pick(cpuSensors, "Power", [/^CPU Package$/i, /^Package$/i]),
      fan: cpuFan
    };
    const gpu = {
      name: gpuDevice?.name || unavailable,
      load: pick(gpuSensors, "Load", [/^GPU Core$/i, /^GPU Total$/i]),
      temperature: pick(gpuSensors, "Temperature", [/^GPU Core$/i, /^GPU Temperature$/i]),
      clock: pick(gpuSensors, "Clock", [/^GPU Core$/i]),
      power: pick(gpuSensors, "Power", [/^GPU Package$/i, /^GPU Power$/i, /^GPU Total$/i, /^GPU Board Power$/i, /^GPU Total Board Power$/i, /^GPU PPT$/i]),
      fan: gpuFan
    };
    const memorySensors = sensors.filter((sensor) => typeOf(sensor) === "Memory");
    const physicalMemorySensors = memorySensors.filter((sensor) => /(?:^| )(?:Total|Physical) Memory$/i.test(nameOf(sensor)));
    const selectedMemorySensors = physicalMemorySensors.length
      ? physicalMemorySensors
      : memorySensors.filter((sensor) => !/^Virtual Memory$/i.test(nameOf(sensor)));
    const used = dataGb(selectedMemorySensors, [/^Memory Used$/i]);
    const available = dataGb(selectedMemorySensors, [/^Memory Available$/i]);
    const total = dataGb(selectedMemorySensors, [/^Memory Total$/i]) ?? (used !== null && available !== null ? used + available : null);
    const ram = {
      used, total,
      load: pick(selectedMemorySensors, "Load", [/^Memory$/i]) ?? percent(used, total),
      clock: pick(selectedMemorySensors, "Clock", [/memory|dram/i])
        ?? pick(boardSensors, "Clock", [/^(?:Memory|DRAM) Clock$/i])
    };
    const vramUsed = dataGb(gpuSensors, [/^GPU Memory Used$/i, /^D3D Dedicated Memory Used$/i]);
    const vramFree = dataGb(gpuSensors, [/^GPU Memory Free$/i, /^GPU Memory Available$/i]);
    const nativeVramTotal = dataGb(gpuSensors, [/^GPU Memory Total$/i]);
    const nativeVramUsed = dataGb(gpuSensors, [/^GPU Memory Used$/i]);
    const vramTotal = nativeVramUsed !== null
      ? nativeVramTotal ?? (vramFree !== null ? nativeVramUsed + vramFree : null)
      : dataGb(gpuSensors, [/^D3D Dedicated Memory Total$/i]);
    const vram = {
      used: vramUsed, total: vramTotal,
      load: percent(vramUsed, vramTotal) ?? pick(gpuSensors, "Load", [/^GPU Memory$/i]),
      clock: pick(gpuSensors, "Clock", [/^GPU Memory$/i])
    };
    const networks = devices(/^Network$/).map((device) => {
      const list = group(device.id);
      return {
        id: device.id,
        name: device.name,
        upload: pick(list, "Throughput", [/upload|sent|send/i]),
        download: pick(list, "Throughput", [/download|received|receive/i])
      };
    });
    const storage = devices(/^Storage$/).map((device) => ({
      id: device.id, name: device.name,
      temperature: pick(group(device.id), "Temperature", [/^Composite Temperature$/i, /^Temperature$/i, /^Drive Temperature$/i, /^Temperature #?1$/i, /^Temperature #?\d+$/i])
    }));
    const hwinfo = snapshot.state === "ready" && snapshot.hwinfo?.status === "ready" ? snapshot.hwinfo : null;
    const hwtemp = reading => finite(reading?.value) && reading.value >= -50 && reading.value <= 150 ? reading.value : null;
    const hwRead = (key, automatic) => {
      const id = mappings[`hwinfo.${key}`];
      if (!id) return automatic;
      const matches = (Array.isArray(hwinfo?.readings) ? hwinfo.readings : []).filter(r => r.id === id);
      return matches.length === 1 ? matches[0] : null;
    };
    const drives = Array.isArray(snapshot.drives) ? snapshot.drives.map((drive) => {
      const letter = String(drive.name).replace(/[\\/]+$/, "").toUpperCase();
      const nativeId = mappings[`native.drive:${letter}`];
      const nativeMatches = sensors.filter(sensor => sensor.id === nativeId && typeOf(sensor) === "Storage" && sensor.sensorType === "Temperature");
      const native = nativeId && nativeMatches.length === 1 ? hwtemp(nativeMatches[0]) : null;
      const temperature = native ?? hwtemp(hwRead(`drive:${letter}`, hwinfo?.drives?.[letter]));
      const temperatureSource = native !== null ? "LibreHardwareMonitor" : "HWiNFO";
      return {name: drive.name,
        free: finite(drive.freeBytes) ? drive.freeBytes / 1024 ** 3 : null,
        total: finite(drive.totalBytes) ? drive.totalBytes / 1024 ** 3 : null,
        load: finite(drive.totalBytes) && finite(drive.freeBytes) ? percent(drive.totalBytes - drive.freeBytes, drive.totalBytes) : null,
        error: drive.error, ...(temperature !== null ? {temperature, temperatureSource} : {})};
    }) : [];
    if (cpu.temperature === null && !mappings["cpu.temperature"] && hwtemp(hwRead("cpu",hwinfo?.cpu)) !== null) { cpu.temperature=hwtemp(hwRead("cpu",hwinfo?.cpu)); cpu.temperatureSource="HWiNFO"; }
    if (board.temperature === null && hwtemp(hwRead("board",hwinfo?.board)) !== null) { board.temperature=hwtemp(hwRead("board",hwinfo?.board)); board.temperatureSource="HWiNFO"; }
    applyMapping(snapshot, mappings, "cpu", cpu);
    applyMapping(snapshot, mappings, "gpu", gpu, gpuDevice?.id);
    applyMapping(snapshot, mappings, "ram", ram);
    applyMapping(snapshot, mappings, "vram", vram, gpuDevice?.id);
    for (const [section, data, id] of [["ram", ram, undefined], ["vram", vram, gpuDevice?.id]]) {
      if (!mappings[mappingKey(section, "load", id)] && (mappings[mappingKey(section, "used", id)] || mappings[mappingKey(section, "total", id)])) data.load = percent(data.used, data.total);
    }
    for (const device of networks) applyMapping(snapshot, mappings, "network", device, device.id);
    for (const device of storage) applyMapping(snapshot, mappings, "storage", device, device.id);
    for(const drive of drives) if(finite(drive.temperature)&&drive.temperatureSource==="HWiNFO") storage.push({id:`hwinfo:${drive.name}`,name:`${drive.name} · HWiNFO`,temperature:drive.temperature,temperatureSource:"HWiNFO"});
    return { cpu, gpu, gpus, gpuId: gpuDevice?.id, ram, vram, board, networks, storage, drives,
      cpuTemperatures: readings(cpuSensors, "Temperature", corePattern),
      gpuTemperatures: readings(gpuSensors, "Temperature", /./),
      gpuLoads: readings(gpuSensors, "Load", /./) };
  }

  function gaugeTone(kind, value, max = 100) {
    if (!finite(value)) return 'unknown';
    const ratio = finite(max) && max > 0 ? (value / max) * 100 : value;
    if (kind === 'temperature') {
      if (value >= 85) return 'critical';
      if (value >= 70) return 'high';
      if (value >= 50) return 'medium';
      return 'low';
    }
    if (ratio >= 90) return 'critical';
    if (ratio >= 70) return 'high';
    if (ratio >= 40) return 'medium';
    return 'low';
  }

  function gauge(label, value, unit = "%", max = 100, kind = "load") {
    const known = finite(value);
    const description = `${label}: ${valueText(value, unit)}`;
    const tone = gaugeTone(kind, value, max);
    return `<div class="hardware-gauge tone-${tone}" data-gauge-kind="${escape(kind)}" role="meter" aria-label="${escape(description)}"
        aria-valuemin="0" aria-valuemax="${max}"${known ? ` aria-valuenow="${Math.max(0, Math.min(max, value))}"` : ""}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path class="hardware-gauge-track" d="M18.18 81.82 A45 45 0 1 1 81.82 81.82" pathLength="100"/>
        <path class="hardware-gauge-fill" d="M18.18 81.82 A45 45 0 1 1 81.82 81.82" pathLength="100"
          stroke-dasharray="${known ? clamp(value / max * 100) : 0} 100"/>
        <text x="50" y="55">${known ? escape(`${number(value)}${unit}`) : "N/V"}</text>
      </svg><span>${escape(label)}</span>${known ? "" : `<small>${unavailable}</small>`}
    </div>`;
  }

  function bar(label, value, unit, scale, digits = 0) {
    const known = finite(value);
    const text = valueText(value, unit, digits);
    const width = known && finite(scale) && scale > 0 ? clamp(value / scale * 100) : 0;
    return `<div class="hardware-metric"${scale ? ` title="Anzeigeskala: 0 bis ${scale} ${escape(unit)}"` : ""}>
      <div><span>${escape(label)}</span><strong>${escape(text)}</strong></div>
      <div class="hardware-bar" aria-hidden="true"><i style="width:${width}%"></i></div>
    </div>`;
  }

  function processor(title, device, selector = "", mode = "detailed") {
    return `<section class="hardware-tile hardware-${title.toLowerCase()}">
      <header><h2>${title}</h2>${selector || `<span title="${escape(device.name)}">${escape(device.name)}</span>`}</header>
      ${mode === "compact" ? `<div class="hardware-compact-metrics">
          ${bar(t("load", "Auslastung"), device.load, "%", 100)}
          ${bar(t("temperature", "Temperatur"), device.temperature, "°C", 110)}
          ${bar(t("clock", "Takt"), device.clock, "MHz", Math.max(6000, device.clock || 0))}
        </div>` : `<div class="hardware-processor">
        ${gauge(t("load", "Auslastung"), device.load, '%', 100, 'load')}
        <div class="hardware-metrics">
          ${bar(t("clock", "Takt"), device.clock, "MHz", Math.max(6000, device.clock || 0))}
          ${bar(t("power", "Leistung"), device.power, "W", Math.max(500, device.power || 0), 1)}
          ${bar(t("fan", "Lüfter"), device.fan, "RPM", Math.max(6000, device.fan || 0))}
        </div>
        ${gauge(t("temperature", "Temperatur"), device.temperature, "\u00b0C", 110, 'temperature')}
      </div>`}
    </section>`;
  }

  function memory(title, data, mode = "detailed") {
    return `<section class="hardware-tile hardware-${title.toLowerCase()}">
      <header><h2>${title}</h2></header>
      ${mode === "compact" ? `<div class="hardware-compact-metrics">
        ${bar(t("load", "Auslastung"), data.load, "%", 100)}
        <div class="hardware-compact-values">${t("used", "Belegt")}: ${escape(valueText(data.used, "GB", 1))} · ${t("total", "Gesamt")}: ${escape(valueText(data.total, "GB", 1))}</div>
      </div>` : `<div class="hardware-memory">
        <div><p>${t("clock", "Takt")} <strong>${escape(valueText(data.clock, "MHz"))}</strong></p>
        <p>${t("used", "Belegt")} <strong>${escape(valueText(data.used, "GB", 1))}</strong></p>
        <p>${t("total", "Gesamt")} <strong>${escape(valueText(data.total, "GB", 1))}</strong></p></div>
        ${gauge(t("load", "Auslastung"), data.load, '%', 100, 'load')}
      </div>`}
    </section>`;
  }

  function markup() {
    return `<div class="hwinfo-panel" data-hardware-panel>
      <span data-hardware-status hidden></span>
      <div data-hardware-overview hidden></div>
      <div class="hardware-dashboard" data-hardware-dashboard></div>
    </div>`;
  }

  function setupMarkup() {
    const sectionOptions = dashboardOptions.SECTIONS.map((section) => `<label class="hardware-setup-field"><span data-i18n="hardwareDashboard.${section}">${escape(section.toUpperCase())}</span>
      <select data-hardware-section="${section}">
        <option value="detailed" data-i18n="hardwareDashboard.detailed">Detailliert</option>
        <option value="compact" data-i18n="hardwareDashboard.compact">Kompakt</option>
        <option value="hidden" data-i18n="hardwareDashboard.hidden">Ausblenden</option>
      </select></label>`).join('');
    const networkOptions = [`<option value="auto" data-i18n="hardwareDashboard.autoNetwork">Automatisch (aktivste Verbindung)</option>`, ...availableNetworkAdapters().map(({id, name}) => `<option value="${escape(id)}">${escape(name)}</option>`)].join('');
    return `<div class="hardware-setup-content" data-hardware-setup>
      <div class="hardware-toolbar hardware-setup-toolbar">
        <strong data-i18n="hardwareDashboard.title">HARDWARE MONITOR</strong><time data-hardware-time>--:--:--</time>
        <button type="button" data-hardware-scan data-i18n="panel.hardware.scan">Prüfen</button>
      </div>
      <div class="hardware-setup-shell">
        <nav class="hardware-setup-sidebar" aria-label="Hardware-Monitor Setup">
          <button type="button" class="hardware-setup-nav active" data-hardware-setup-nav="general">Allgemein</button>
          <button type="button" class="hardware-setup-nav" data-hardware-setup-nav="views">Ansichten &amp; Module</button>
          <button type="button" class="hardware-setup-nav" data-hardware-setup-nav="mapping">Sensorzuordnung</button>
          <button type="button" class="hardware-setup-nav" data-hardware-setup-nav="hwinfo">HWiNFO</button>
          <button type="button" class="hardware-setup-nav" data-hardware-setup-nav="touch">Touch Portal</button>
          <button type="button" class="hardware-setup-nav" data-hardware-setup-nav="diagnostics">Diagnose &amp; Hilfe</button>
        </nav>
        <div class="hardware-setup-main">
          <section class="hardware-setup-page active" data-hardware-setup-page="general">
            <div class="hardware-setup-card">
              <div class="hardware-setup-card-title">Status &amp; Live-Scan</div>
              <p data-hardware-status data-state="checking" role="status" data-i18n="panel.hardware.checking">Voraussetzungen werden geprüft …</p>
              <p class="hwinfo-panel-hint">${escape(t("setupDraftHint","Changes are applied when Panel Setup is saved."))}</p>
            </div>
            <div class="hardware-setup-card">
              <div class="hardware-setup-card-title">Netzwerkverbindung</div>
              <label class="hardware-setup-field"><span data-i18n="hardwareDashboard.networkAdapter">Netzwerkverbindung</span>
                <select id="panel-hardware-network">${networkOptions}</select>
              </label>
              <small class="hwinfo-panel-hint" data-i18n="hardwareDashboard.networkHint">Es wird immer nur eine Netzwerkverbindung dargestellt.</small>
            </div>
          </section>
          <section class="hardware-setup-page" data-hardware-setup-page="views" hidden>
            <div class="hardware-setup-card">
              <div class="hardware-setup-card-title">Hardware-Monitor Ansichten anpassen</div>
              <div data-hardware-overview-controls></div>
            </div>
            <div class="hardware-setup-card">
              <div class="hardware-setup-card-title">Module ein-/ausblenden</div>
              <div class="hardware-setup-grid">${sectionOptions}</div>
            </div>
            <details class="hardware-diagnostics hardware-setup-card" data-hardware-setup-preview-details>
              <summary>${escape(t("setupPreview","Overview preview"))}</summary>
              <div data-hardware-setup-preview></div>
            </details>
          </section>
          <section class="hardware-setup-page" data-hardware-setup-page="mapping" hidden>
            <details class="hardware-diagnostics hardware-setup-card" open><summary>${escape(t('sensorMapping','Sensorzuordnung'))}</summary><div data-hardware-setup-mappings></div></details>
            <details class="hardware-diagnostics hardware-setup-card"><summary>LibreHardwareMonitor · ${escape(t("driveMapping","Drive temperature mapping"))}</summary><div data-native-drive-mappings></div></details>
          </section>
          <section class="hardware-setup-page" data-hardware-setup-page="hwinfo" hidden>
            <details class="hardware-diagnostics hardware-setup-card" open><summary>HWiNFO · ${escape(t("sensorMapping","Sensorzuordnung"))}</summary><div data-hwinfo-mappings></div></details>
          </section>
          <section class="hardware-setup-page" data-hardware-setup-page="touch" hidden>
            <details class="hardware-diagnostics hardware-setup-card" open><summary>Touch Portal · PNG</summary><button type="button" data-connect-preview-refresh>${escape(t("refreshPng","Refresh PNG"))}</button><small data-connect-preview-status role="status"></small><img data-connect-preview-image hidden alt="Touch Portal PNG" /></details>
            <details class="hardware-diagnostics hardware-setup-card"><summary data-i18n="hardwareDashboard.connectHelp">${escape(t('connectHelp','Touch Portal setup help'))}</summary><ol>${Array.from({length:6},(_,i)=>`<li data-i18n="hardwareDashboard.connectStep${i+1}">${escape(t('connectStep'+(i+1),''))}</li>`).join('')}</ol><p data-i18n="hardwareDashboard.connectTroubleshoot">${escape(t('connectTroubleshoot',''))}</p></details>
          </section>
          <section class="hardware-setup-page" data-hardware-setup-page="diagnostics" hidden>
            <details class="hardware-diagnostics hardware-setup-card" data-hardware-diagnostics open><summary data-hardware-diagnostics-summary></summary><pre data-hardware-diagnostics-values></pre></details>
            <div class="hardware-setup-card"><small class="hwinfo-panel-hint">LibreHardwareMonitor · PawnIO · HWiNFO Gadget · N/V = ${unavailable}</small></div>
          </section>
        </div>
      </div>
    </div>`;
  }


  function attachSetup(root, host, initial) {
    if (!root || !host) return;
    host.innerHTML = setupMarkup();
    const setup = host.querySelector('[data-hardware-setup]');
    root.hardwareSetup = setup;
    setup.overviewDraft = dashboardOptions.normalize(initial);
    setup.overviewInitial = dashboardOptions.normalize(initial);
    const switchPage = (pageId) => {
      for (const button of setup.querySelectorAll('[data-hardware-setup-nav]')) {
        const active = button.dataset.hardwareSetupNav === pageId;
        button.classList.toggle('active', active);
        button.setAttribute('aria-current', active ? 'page' : 'false');
      }
      for (const page of setup.querySelectorAll('[data-hardware-setup-page]')) {
        const active = page.dataset.hardwareSetupPage === pageId;
        page.hidden = !active;
        page.classList.toggle('active', active);
      }
    };
    for (const button of setup.querySelectorAll('[data-hardware-setup-nav]')) button.onclick = () => switchPage(button.dataset.hardwareSetupNav || 'general');
    switchPage('general');
    const status = root.querySelector('[data-hardware-status]');
    const setupStatus = setup.querySelector('[data-hardware-status]');
    setupStatus.textContent = status?.textContent || setupStatus.textContent;
    setup.querySelector('[data-hardware-scan]').onclick = async event => {
      const button = event.currentTarget; button.disabled = true;
      try { await window.edexEffects?.refreshHardwareSensors(true); } finally { button.disabled = false; }
    };
    const refreshPreview = async () => {
      const label = setup.querySelector('[data-connect-preview-status]');
      const image = setup.querySelector('[data-connect-preview-image]');
      try {
        const result = await window.edex.getConnectPreview();
        if (!setup.isConnected) return;
        image.hidden = !result?.dataUrl;
        if (result?.dataUrl) image.src = result.dataUrl; else image.removeAttribute('src');
        label.textContent = result?.dataUrl ? `${result.width} × ${result.height} · ${new Date(result.modified).toLocaleTimeString()} · PNG` : t("missingPng","No PNG file. Save local preview = on");
      } catch { image.hidden = true; image.removeAttribute('src'); label.textContent = t("missingPng","No PNG file. Save local preview = on"); }
    };
    const pngDetails = setup.querySelector('[data-connect-preview-image]').closest('details');
    let previewTimer, previewGeneration=0;
    const poll = async generation => {
      if (!setup.isConnected || !pngDetails.open || generation!==previewGeneration) return;
      await refreshPreview();
      if (setup.isConnected && pngDetails.open && generation===previewGeneration) previewTimer=setTimeout(()=>poll(generation), 2000);
    };
    setup.querySelector('[data-connect-preview-refresh]').onclick = refreshPreview;
    pngDetails.addEventListener('toggle', () => {clearTimeout(previewTimer); const generation=++previewGeneration; if (pngDetails.open) poll(generation);});
    for (const details of setup.querySelectorAll('details.hardware-diagnostics:not(:has([data-connect-preview-image]))')) details.addEventListener('toggle', () => {const snap=snapshots.get(root); if(snap && setup.isConnected)render(root,snap);});
    const snapshot = snapshots.get(root);
    if (snapshot) render(root, snapshot); else window.edexEffects?.refreshHardwareSensors();
    return setup;
  }

  function availableNetworkAdapters() {
    return availableNetworks.map(({ id, name }) => ({ id, name }));
  }

  function configure(value) {
    options = dashboardOptions.normalize(value);
    for (const root of (typeof document === "undefined" ? [] : document.querySelectorAll("[data-hardware-panel]"))) {
      const snapshot = snapshots.get(root);
      if (snapshot) render(root, snapshot);
    }
  }

  function updateEditor(root, tile, snapshot, groups) {
    let editor = tile.querySelector("[data-hardware-mapping]");
    if (!groups.length && !editor) return;
    if (!editor) {
      editor = root.ownerDocument.createElement("details");
      editor.className = "hardware-mapping";
      editor.dataset.hardwareMapping = "";
      tile.append(editor);
    }
    const rows = groups.filter(([section, deviceId]) => deviceId || section === "cpu" || section === "ram").flatMap(([section, deviceId, metrics, label]) => metrics.map(metric => {
      const key = mappingKey(section, metric, deviceId);
      const selected = (root.hardwareSetup?.overviewDraft || options).sensorMappings[key] || "";
      const candidates = candidatesFor(snapshot, section, metric, deviceId);
      return { key, selected, candidates, label: `${label ? label + " · " : ""}${t(metric, metric)}` };
    }));
    const html = `<summary>${escape(t("sensorMapping", "Sensorzuordnung"))}</summary><div class="hardware-mapping-fields">${rows.map(row => `<label><span>${escape(row.label)}</span><select data-mapping-key="${escape(row.key)}"><option value="">${escape(t("sensorAuto", "Automatisch"))}</option>${row.selected && !row.candidates.some(sensor => sensor.id === row.selected) ? `<option value="${escape(row.selected)}" selected>${escape(row.selected)} (${escape(t("notDetected", "nicht erkannt"))})</option>` : ""}${row.candidates.map(sensor => `<option value="${escape(sensor.id)}"${sensor.id === row.selected ? " selected" : ""}>${escape(sensor.name || sensor.sensorName || sensor.id)} [${escape(sensor.id)}]</option>`).join("")}</select></label>`).join("")}<button type="button" data-mapping-reset>${escape(t("sensorReset", "Automatik wiederherstellen"))}</button><small role="status" data-mapping-status></small></div>`;
    if (editor.dataset.mappingHtml === html || editor.contains(root.ownerDocument.activeElement)) return;
    editor.dataset.mappingHtml = html;
    editor.innerHTML = html;
    const save = (changes) => {
      const setup = root.hardwareSetup;
      if (!setup?.isConnected) return;
      setup.overviewDraft = dashboardOptions.patchMappings(setup.overviewDraft, changes);
      editor.dataset.mappingHtml = "";
      root.ownerDocument.activeElement?.blur?.();
      render(root, snapshots.get(root) || snapshot);
    };
    editor.onchange = event => { const key = event.target.dataset.mappingKey; if (key) save([[key, event.target.value]]); };
    editor.querySelector("[data-mapping-reset]").onclick = () => save(rows.map(row => [row.key, ""]));
  }

  function buildCurrentModel(snapshot) {
    return buildModel(snapshot, options.gpuId, options.sensorMappings);
  }

  function render(root, snapshot, currentModel) {
    if (!root || !snapshot) return;
    if (!root.isConnected) return;
    snapshots.set(root, snapshot);
    const setup = root.hardwareSetup?.isConnected ? root.hardwareSetup : null;
    if (!setup && root.hardwareSetup) root.hardwareSetup = null;
    const dashboard = root.querySelector("[data-hardware-dashboard]");
    if (!dashboard) return;
    const model = currentModel || buildCurrentModel(snapshot);
    const draft = setup?.overviewDraft;
    const setupModel = draft && setup.querySelector("details.hardware-diagnostics[open]") ? buildModel(snapshot,draft.gpuId,draft.sensorMappings) : model;
    availableNetworks = model.networks;
    const sectionMode = (id) => options.sections[id];
    const visible = (id) => sectionMode(id) !== "hidden";
    const gpuPreference = draft?.gpuId || '';
    const selector = setup?.querySelector("[data-hardware-setup-mappings]")?.closest("details")?.open && (setupModel.gpus.length || gpuPreference)
      ? `<label>${escape(t("gpuSelect","GPU"))}<select data-hardware-gpu aria-label="${escape(t("gpuSelect", "GPU"))}"><option value="">${escape(t('sensorAuto','Automatic'))}</option>${gpuPreference&&!setupModel.gpus.some(g=>g.id===gpuPreference)?`<option value="${escape(gpuPreference)}" selected>${escape(gpuPreference)} (N/V)</option>`:''}${setupModel.gpus.map(gpu=>`<option value="${escape(gpu.id)}"${gpu.id===gpuPreference?' selected':''}>${escape(gpu.name)}</option>`).join('')}</select></label>` : '';
    const network = dashboardOptions.selectNetwork(model.networks, options.networkAdapter);
    const setupNetwork = dashboardOptions.selectNetwork(setupModel.networks,draft?.networkAdapter || options.networkAdapter);
    if (typeof window !== "undefined" && window.edexOverviewView) {
      window.edexOverviewView.render(root, model, snapshot.state, network, options, async patch => {
        if (!setup?.isConnected) throw new Error("setup closed");
        setup.overviewDraft = dashboardOptions.normalize({...setup.overviewDraft, ...patch});
        render(root, snapshots.get(root) || snapshot);
      }, setup, setup?.overviewDraft, setupModel, setupNetwork);
    }
    if (options.view !== "overview") {
    const storageDrives = sectionMode("storage") === "compact" ? model.drives.slice(0, 3) : model.drives;
    const html = [
      visible("cpu") ? processor("CPU", model.cpu, "", sectionMode("cpu")) : "",
      visible("gpu") ? processor("GPU", model.gpu, "", sectionMode("gpu")) : "",
      visible("ram") ? memory("RAM", model.ram, sectionMode("ram")) : "",
      visible("storage") ? `<section class="hardware-tile hardware-storage" data-hardware-view="${sectionMode("storage")}"><header><h2>${escape(t("storage", "LAUFWERKE"))}</h2></header>
        ${storageDrives.length ? storageDrives.map((drive) =>
        `<div class="hardware-drive"><span>${escape(drive.name)}</span><div>
          ${bar(t("used", "Belegt"), drive.load, "%", 100)}
          <small>${escape(drive.error || `${valueText(drive.free, "GB", 1)} ${t("free", "frei")} / ${valueText(drive.total, "GB", 1)}`)}</small>
        </div></div>`).join("") : `<p>${escape(t("unavailable", unavailable))}</p>`}
        ${sectionMode("storage") === "detailed" ? `<h3>${escape(t("storageTemperature", "Datenträger-Temperaturen"))}</h3>
          ${model.storage.length ? model.storage.map((drive) =>
          `<p class="hardware-storage-temp"><span>${escape(drive.name)}</span><strong>${escape(valueText(drive.temperature, "°C"))}</strong></p>`).join("") : `<p>${escape(t("unavailable", unavailable))}</p>`}` : ""}
      </section>` : "",
      visible("vram") ? memory("VRAM", model.vram, sectionMode("vram")) : "",
      visible("network") ? `<section class="hardware-tile hardware-network" data-hardware-view="${sectionMode("network")}"><header><h2>${escape(t("network", "NETZWERK"))}</h2></header>
        ${network ? `<div class="hardware-network-device" title="${escape(network.name)}">
          <h3>${escape(network.name)}</h3>
          ${sectionMode("network") === "compact" ? `<div class="hardware-compact-values">
            ↑ ${escape(valueText(network.upload === null ? null : network.upload / 1024 ** 2, "MB/s", 2))}
            · ↓ ${escape(valueText(network.download === null ? null : network.download / 1024 ** 2, "MB/s", 2))}
          </div>` : `
          ${bar(t("upload", "Upload"), network.upload === null ? null : network.upload / 1024 ** 2, "MB/s", Math.max(10, (network.upload || 0) / 1024 ** 2), 2)}
          ${bar(t("download", "Download"), network.download === null ? null : network.download / 1024 ** 2, "MB/s", Math.max(10, (network.download || 0) / 1024 ** 2), 2)}`}
        </div>` : `<p>${escape(t("unavailable", unavailable))}</p>`}
      </section>` : "",
      visible("fans") ? `<section class="hardware-tile hardware-fans" data-hardware-view="${sectionMode("fans")}"><header><h2>${escape(t("fans", "GPU / CPU LÜFTER"))}</h2></header>
        ${sectionMode("fans") === "compact" ? `<div class="hardware-compact-values">GPU: ${escape(valueText(model.gpu.fan, "RPM"))} · CPU: ${escape(valueText(model.cpu.fan, "RPM"))}</div>` : `
        ${bar("GPU", model.gpu.fan, "RPM", Math.max(6000, model.gpu.fan || 0))}
        ${bar("CPU", model.cpu.fan, "RPM", Math.max(6000, model.cpu.fan || 0))}`}
      </section>` : ""
    ].filter(Boolean).join("");
    const template = root.ownerDocument.createElement("template");
    template.innerHTML = html || `<div class="hardware-empty">${escape(t("allHidden", "Alle Ansichten sind ausgeblendet. Aktiviere sie im Panel-Setup."))}</div>`;
    // Remove tiles hidden since the last refresh. All controls live in Setup.
    const incoming = [...template.content.children];
    const nextClasses = new Set(incoming.map((tile) => tile.classList[1]).filter(Boolean));
    for (const current of [...dashboard.children]) {
      if (!nextClasses.has(current.classList[1])) current.remove();
    }
    for (const tile of incoming) {
      const current = [...dashboard.children].find((el) => el.classList[1] === tile.classList[1]);
      if (!current) { dashboard.append(tile); continue; }
      if (current.dataset.hardwareView !== tile.dataset.hardwareView) {
        if (tile.dataset.hardwareView) current.dataset.hardwareView = tile.dataset.hardwareView;
        else delete current.dataset.hardwareView;
      }
      if (current.innerHTML !== tile.innerHTML) current.replaceChildren(...tile.childNodes);
    }
    } else if (dashboard.childElementCount) dashboard.replaceChildren();
    if (setup) {
      const mappingHost = setup.querySelector('[data-hardware-setup-mappings]');
      if (mappingHost.closest("details").open) {
      if (!mappingHost.querySelector('[data-gpu-choice]')) {
        const choice = root.ownerDocument.createElement('div'); choice.dataset.gpuChoice = '';
        mappingHost.append(choice);
      }
      const choice = mappingHost.querySelector('[data-gpu-choice]');
      if (!choice.contains(root.ownerDocument.activeElement) && choice.dataset.html !== selector) {
        choice.dataset.html = selector; choice.innerHTML = selector;
        const gpuSelect = choice.querySelector('[data-hardware-gpu]');
        if (gpuSelect) gpuSelect.onchange = () => { setup.overviewDraft = dashboardOptions.normalize({...setup.overviewDraft,gpuId:gpuSelect.value}); gpuSelect.blur(); render(root,snapshots.get(root)||snapshot); };
      }
      const groups = [["cpu",undefined,sectionMetrics.cpu,"CPU"],["ram",undefined,sectionMetrics.ram,"RAM"],
        ["gpu",setupModel.gpuId,sectionMetrics.gpu,"GPU"],["vram",setupModel.gpuId,sectionMetrics.vram,"VRAM"],
        ...setupModel.storage.filter(d=>d.temperatureSource!=="HWiNFO").map(d=>["storage",d.id,["temperature"],d.name]),
        ...(setupNetwork ? [["network",setupNetwork.id,sectionMetrics.network,setupNetwork.name]] : [])];
      updateEditor(root, mappingHost, snapshot, groups);
      }
      const nativeHost = setup.querySelector('[data-native-drive-mappings]');
      if(nativeHost?.closest("details").open){
        const nativeRows = (snapshot.sensors || []).filter(r=>r.sensorType==="Temperature"&&(r.rootHardwareType||r.hardwareType)==="Storage"&&r.id);
        const nativeHtml=`<p>${escape(t("driveMappingHint","Assign physical drive sensors to Windows drive letters. No automatic guesses."))}</p><div class="hardware-mapping-fields">${setupModel.drives.map(d=>String(d.name).replace(/[\\/]+$/,"").toUpperCase()).filter(d=>/^[A-Z]:$/.test(d)).map(letter=>{
          const key=`native.drive:${letter}`, selected=setup.overviewDraft.sensorMappings[key]||"";
          return `<label><span>${escape(letter)} · °C</span><select data-native-key="${escape(key)}"><option value="">${escape(t("sensorAuto","Automatisch"))}</option>${selected&&!nativeRows.some(r=>r.id===selected)?`<option value="${escape(selected)}" selected>${escape(t("notDetected","nicht erkannt"))}</option>`:""}${nativeRows.map(r=>`<option value="${escape(r.id)}"${r.id===selected?" selected":""}>${escape(r.name||r.sensorName||r.id)}</option>`).join("")}</select></label>`;
        }).join("")}</div>`;
        if(!nativeHost.contains(root.ownerDocument.activeElement)&&nativeHost.dataset.html!==nativeHtml){nativeHost.dataset.html=nativeHtml;nativeHost.innerHTML=nativeHtml;nativeHost.onchange=event=>{const key=event.target.dataset.nativeKey;if(!key)return;setup.overviewDraft=dashboardOptions.patchMappings(setup.overviewDraft,[[key,event.target.value]]);event.target.blur();render(root,snapshots.get(root)||snapshot);};}
      }
      const hwHost = setup.querySelector('[data-hwinfo-mappings]');
      if (hwHost?.closest("details").open) {
      const readings = snapshot.hwinfo?.status === "ready" && Array.isArray(snapshot.hwinfo.readings) ? snapshot.hwinfo.readings : [];
      const keys = [["cpu","CPU"],["board","Mainboard"],...setupModel.drives.map(d=>String(d.name).replace(/[\\/]+$/,"" ).toUpperCase()).filter(d=>/^[A-Z]:$/.test(d)).map(d=>[`drive:${d}`,d])];
      const hwHtml = `<p>HWiNFO Gadget: ${escape(snapshot.hwinfo?.status || "not-configured")} · ${readings.length}</p><div class="hardware-mapping-fields">${keys.map(([key,label])=>{
        const selected=setup.overviewDraft.sensorMappings[`hwinfo.${key}`] || "";
        return `<label><span>${escape(label)} · °C</span><select data-hwinfo-key="${escape(key)}"><option value="">${escape(t("sensorAuto","Automatisch"))}</option>${selected&&!readings.some(r=>r.id===selected)?`<option value="${escape(selected)}" selected>${escape(t("notDetected","nicht erkannt"))}</option>`:""}${readings.map(r=>`<option value="${escape(r.id)}"${r.id===selected?" selected":""}>${escape(r.sensor)} · ${escape(r.label)}</option>`).join("")}</select></label>`;
      }).join("")}</div>`;
      if (hwHost && !hwHost.contains(root.ownerDocument.activeElement) && hwHost.dataset.html!==hwHtml) {
        hwHost.dataset.html=hwHtml; hwHost.innerHTML=hwHtml;
        hwHost.onchange=event=>{const key=event.target.dataset.hwinfoKey;if(!key)return;setup.overviewDraft=dashboardOptions.patchMappings(setup.overviewDraft,[[`hwinfo.${key}`,event.target.value]]);event.target.blur();render(root,snapshots.get(root)||snapshot);};
      }
      }

    }
    const summary = (setup || root).querySelector("[data-hardware-diagnostics-summary]");
    const values = (setup || root).querySelector("[data-hardware-diagnostics-values]");
    if (summary && values) {
      const readings = Array.isArray(snapshot.sensors) ? snapshot.sensors : [];
      summary.textContent = `${t("sensorDetails", "Sensorübersicht")} (${readings.filter(sensor => finite(sensor.value)).length}/${readings.length})`;
      if (values.closest("details")?.open) {
      const counts = ["Cpu", "Storage", "Motherboard", "SuperIO"].map(type => {
        const list = readings.filter(sensor => (type === "SuperIO" ? sensor.hardwareType === type : (sensor.rootHardwareType || sensor.hardwareType) === type) && sensor.sensorType === "Temperature");
        return `${type} Temperature: ${list.filter(sensor => finite(sensor.value)).length}/${list.length}`;
      });
      values.textContent = [
        `State: ${snapshot.state || "?"} | PawnIO registry: ${snapshot.pawnIoInstalled === true ? "found" : snapshot.pawnIoInstalled === false ? "not found" : "unknown"} | PawnIO service: ${snapshot.pawnIoService || "unknown"} | Elevated: ${snapshot.elevated === true ? "yes" : snapshot.elevated === false ? "no" : "unknown"}`,
        ...counts, ...(snapshot.hwinfo ? [`HWiNFO Gadget: ${snapshot.hwinfo.status} (${snapshot.hwinfo.hive || "–"}) · ${snapshot.hwinfo.readings?.length || 0} temperature sensors`, `HWiNFO CPU: ${valueText(snapshot.hwinfo.cpu?.value,"°C")} | Board: ${valueText(snapshot.hwinfo.board?.value,"°C")} | Drives: ${Object.keys(snapshot.hwinfo.drives || {}).join(", ") || "–"}`] : []), ...(snapshot.error ? [snapshot.error] : []), "", ...readings.map(sensor => `${sensor.name || sensor.sensorName || "Sensor"} [${sensor.sensorType || "?"}] (${sensor.id || sensor.hardwareId || "?"}): ${valueText(sensor.value, sensor.unit || "", 2)}`)].join("\n");
      } else if (values.textContent) values.textContent = "";
    }
    const time = (setup || root).querySelector("[data-hardware-time]");
    const date = snapshot.sampleAt ? new Date(snapshot.sampleAt) : null;
    if (time) {
      time.textContent = date && Number.isFinite(date.getTime()) ? date.toLocaleTimeString() : "--:--:--";
      time.dateTime = date && Number.isFinite(date.getTime()) ? date.toISOString() : "";
    }
  }

  function refreshSetup(root) {const snap=snapshots.get(root);if(snap)render(root,snap);}
  const api = { refreshSetup, candidatesFor, mappingKey, buildModel, buildCurrentModel, gauge, markup, setupMarkup, attachSetup, render, configure, availableNetworkAdapters };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.edexHardwareDashboard = api;
})();
