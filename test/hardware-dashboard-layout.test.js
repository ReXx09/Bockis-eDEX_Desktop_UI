"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const options = require("../src/panels/hardware-dashboard-options");
const dashboard = require("../src/panels/hardware-dashboard");
const { saveSettings, loadSettings } = require("../lib/settings-store");

test("Hardware views are normalized and unknown modes never persist", () => {
  assert.deepEqual(options.normalize().sections, options.DEFAULTS.sections);
  const next = options.normalize({ sections: { cpu: "compact", network: "hidden", gpu: "broken", __proto__: "hidden" }, networkAdapter: "/nic/1" });
  assert.equal(next.sections.cpu, "compact");
  assert.equal(next.sections.network, "hidden");
  assert.equal(next.sections.gpu, "detailed");
  assert.deepEqual(Object.keys(next.sections), options.SECTIONS);
  assert.equal(next.networkAdapter, "/nic/1");
  assert.equal(options.normalize({ networkAdapter: "x".repeat(1000) }).networkAdapter, "auto");
});

test("One network is selected by ID or by live activity, with a safe fallback", () => {
  const networks = [
    { id: "virtual", name: "Virtual", download: null, upload: null },
    { id: "wifi", name: "Wi-Fi", download: 250000, upload: 1000 },
    { id: "ethernet", name: "Ethernet", download: 12000000, upload: 2000 }
  ];
  assert.equal(options.selectNetwork(networks).id, "ethernet");
  assert.equal(options.selectNetwork(networks, "wifi").id, "wifi");
  assert.equal(options.selectNetwork(networks, "not-present").id, "ethernet");
  assert.equal(options.selectNetwork([]), null);
});

test("Hardware preferences survive unrelated settings saves and are restored", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-hw-settings-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  saveSettings(dir, { hardwareDashboard: { sections: { gpu: "compact", storage: "hidden" }, networkAdapter: "/nic/en0" } });
  saveSettings(dir, { wallpaper: "grid" });
  const saved = loadSettings(dir).hardwareDashboard;
  assert.equal(saved.sections.gpu, "compact");
  assert.equal(saved.sections.storage, "hidden");
  assert.equal(saved.sections.cpu, "detailed");
  assert.equal(saved.networkAdapter, "/nic/en0");
});

function fakeRoot() {
  let html = "";
  const time = {};
  const host = { children: [], querySelector: () => null };
  const root = {
    isConnected: true, dataset: {},
    ownerDocument: { createElement: () => ({ content: { children: [] }, set innerHTML(value) { html = value; } }) },
    querySelector(selector) {
      if (selector === "[data-hardware-dashboard]") return host;
      if (selector === "[data-hardware-time]") return time;
      return null;
    }
  };
  return { root, html: () => html };
}

const sensor = (id, type, name, value) => ({ rootHardwareId: id, rootHardwareType: "Network", rootHardwareName: id, sensorType: type, sensorName: name, value });

test("Rendering limits network to one adapter and respects visible/compact sections", (t) => {
  const sample = { state: "ready", sensors: [
    sensor("/nic/wifi", "Throughput", "Upload Speed", 2048),
    sensor("/nic/wifi", "Throughput", "Download Speed", 8192),
    sensor("/nic/ethernet", "Throughput", "Upload Speed", 16384),
    sensor("/nic/ethernet", "Throughput", "Download Speed", 65536)
  ] };
  const view = fakeRoot();
  global.document = { querySelectorAll: () => view.root.isConnected ? [view.root] : [] };
  t.after(() => delete global.document);
  dashboard.configure({ sections: { cpu: "hidden", gpu: "compact", ram: "hidden", storage: "hidden", vram: "hidden", fans: "hidden" }, networkAdapter: "auto" });
  dashboard.render(view.root, sample);
  assert.equal((view.html().match(/class="hardware-network-device"/g) || []).length, 1);
  assert.match(view.html(), /\/nic\/ethernet/);
  assert.doesNotMatch(view.html(), /hardware-cpu/);
  assert.match(view.html(), /hardware-compact-metrics/);
  dashboard.configure({ sections: { network: "compact", gpu: "hidden", cpu: "hidden", ram: "hidden", storage: "hidden", vram: "hidden", fans: "hidden" }, networkAdapter: "/nic/wifi" });
  assert.match(view.html(), /\/nic\/wifi/);
  assert.doesNotMatch(view.html(), /\/nic\/ethernet/);
  assert.match(view.html(), /↑/);
  assert.equal((view.html().match(/class="hardware-network-device"/g) || []).length, 1);
  dashboard.configure({ sections: { network: "hidden", gpu: "hidden", cpu: "hidden", ram: "hidden", storage: "hidden", vram: "hidden", fans: "hidden" } });
  assert.match(view.html(), /Alle Ansichten sind ausgeblendet/);
  view.root.isConnected = false;
  dashboard.configure();
});

test("Responsive CSS uses the same theme palette as normal eDEX panels", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "assets/css/mod_hardwareInspector.css"), "utf8");
  assert.match(css, /--hardware-surface: color-mix\([^;]+--panel-bg/);
  assert.match(css, /grid-auto-flow: row dense/);
  assert.match(css, /@container hardware-panel \(max-width: 42em\)/);
  assert.doesNotMatch(css, /grid-template-areas:/);
});

test("CPU two-gauge view overrides its legacy flex layout to match the GPU gauges", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "src/organizer.css"), "utf8");
  const cpuGaugeLayout = css.indexOf("#mod_cpuinfo .chip-gauges");
  assert.notEqual(cpuGaugeLayout, -1);
  assert.match(css.slice(cpuGaugeLayout, css.indexOf("}", cpuGaugeLayout)), /display:grid/);
  assert.match(css.slice(cpuGaugeLayout, css.indexOf("}", cpuGaugeLayout)), /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("CPU and GPU two-gauge cards center vertically with extra top breathing room", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "src/organizer.css"), "utf8");
  assert.match(css, /\[data-chip-detail\]\s*\{[^}]*display:flex;[^}]*flex-direction:column/);
  assert.match(css, /\[data-chip-detail\] > \.chip-gauges\s*\{margin-block:auto;\}/);
  assert.match(css, /\.chip-gauges \.hardware-gauge\s*\{[^}]*padding:\.7rem \.3rem \.55rem/);
});

test("CPU core load and temperature readings use readable responsive cards", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "src/organizer.css"), "utf8");
  assert.match(css, /#mod_cpuinfo \.chip-pointmap\[data-chip-kind="cpu"\]\s*\{[^}]*grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,5\.4rem\),1fr\)\)/);
  assert.match(css, /#mod_cpuinfo \.chip-reading-name\s*\{[^}]*white-space:nowrap/);
  assert.match(css, /#mod_cpuinfo \.chip-reading-value\s*\{[^}]*text-shadow/);
  const effects = fs.readFileSync(path.join(__dirname, "..", "src/edex-effects.js"), "utf8");
  assert.match(effects, /title\.title = title\.textContent/);
});

test("CPU total load omits the clipped visible label but keeps an accessible name", () => {
  const panels = fs.readFileSync(path.join(__dirname, "..", "src/panels/panel-registry.js"), "utf8");
  assert.match(panels, /class="cpu-total-load" data-cpu-level="ok" role="group" data-i18n-aria-label="hardwareDashboard\.load"/);
  assert.doesNotMatch(panels, /<span class="cpu-total-label">TOTAL LOAD<\/span>/);
});

test("CPU and GPU overview stacks the load percentage before the matrix and adapts metrics to narrow panels", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "src/organizer.css"), "utf8");
  assert.match(css, /#mod_cpuinfo \.cpu-total-row,\s*#mod_gpuinfo \.cpu-total-row\s*\{[^}]*flex-direction:column/);
  assert.match(css, /#mod_cpuinfo \.cpu-meta-row,\s*#mod_gpuinfo \.cpu-meta-row\s*\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css, /@container \(max-width:24rem\)[\s\S]*?#mod_cpuinfo \.cpu-meta-row,\s*#mod_gpuinfo \.cpu-meta-row\s*\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("Sensor diagnostics expose unassigned sensors, zero and unavailable values as plain text", () => {
  const view = fakeRoot();
  const summary = {}, details = { open: true }, values = { closest: () => details };
  const original = view.root.querySelector.bind(view.root);
  view.root.querySelector = selector => selector === "[data-hardware-diagnostics-summary]" ? summary
    : selector === "[data-hardware-diagnostics-values]" ? values : original(selector);
  dashboard.render(view.root, {state: "ready", sensors: [
    {name: "<Fan #1>", sensorType: "Fan", value: 0, unit: "RPM", id: "/fan/1"},
    {name: "DIMM", sensorType: "Temperature", value: null, unit: "°C"}
  ]});
  assert.match(summary.textContent, /1\/2/);
  assert.match(values.textContent, /<Fan #1>.*0 RPM/);
  assert.match(values.textContent, /DIMM.*Nicht verfügbar/);
  details.open = false;
  dashboard.render(view.root, {state:"ready", sensors:[{value:0}]});
  assert.equal(values.textContent, "");
  assert.match(summary.textContent, /1\/1/);
  assert.doesNotMatch(dashboard.markup(), /data-hardware-diagnostics/);
  assert.match(dashboard.setupMarkup(), /data-hardware-diagnostics/);
  view.root.isConnected = false;
  dashboard.configure();
});

test("Manual sensor mappings override automatic readings, preserve zero and reject incompatible types", () => {
  const reading = (id, type, name, value, device = "/cpu/0", kind = "Cpu") => ({ id, sensorType: type, sensorName: name, value, rootHardwareId: device, rootHardwareType: kind });
  const snapshot = { state: "ready", sensors: [
    reading("package", "Temperature", "CPU Package", 56), reading("core", "Temperature", "Core #1", 42),
    reading("wrong", "Power", "CPU Power", 100), reading("fan", "Fan", "Fan #1", 0, "/board", "Motherboard"),
    reading("gpu0", "Temperature", "GPU Core", 60, "/gpu/0", "GpuNvidia"),
    reading("gpu1", "Temperature", "GPU Core", 80, "/gpu/1", "GpuNvidia"),
    reading("vram", "SmallData", "GPU Memory Used", 2048, "/gpu/0", "GpuNvidia")
  ] };
  assert.equal(dashboard.buildModel(snapshot).cpu.temperature, 56);
  const model = dashboard.buildModel(snapshot, "/gpu/0", { "cpu.temperature": "core", "cpu.fan": "fan", "gpu.temperature:/gpu/0": "gpu1", "vram.used:/gpu/0": "vram" });
  assert.equal(model.cpu.temperature, 42);
  assert.equal(model.cpu.fan, 0);
  assert.equal(model.gpu.temperature, null);
  assert.equal(model.vram.used, 2);
  assert.equal(dashboard.buildModel(snapshot, undefined, { "cpu.temperature": "wrong" }).cpu.temperature, null);
  assert.equal(dashboard.buildModel(snapshot, undefined, { "cpu.temperature": "missing" }).cpu.temperature, null);
  assert.deepEqual(dashboard.candidatesFor(snapshot, "cpu", "temperature").map(s => s.id), ["package", "core"]);
  assert.equal(dashboard.buildModel({ state: "ready", sensors: [reading("gpu0", "Temperature", "GPU Core", null, "/gpu/0", "GpuNvidia")] }).gpuId, "/gpu/0");
});

test("Manual sensor IDs survive settings round trip and unrelated settings changes", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-hw-mapping-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  saveSettings(dir, { hardwareDashboard: { sensorMappings: { "cpu.fan": "/board/fan/1", "gpu.temperature:/gpu/0": "/gpu/0/temp/1", "invalid.key": "bad", "ram.clock": 123 } } });
  saveSettings(dir, { wallpaper: "grid" });
  assert.deepEqual(loadSettings(dir).hardwareDashboard.sensorMappings, { "cpu.fan": "/board/fan/1", "gpu.temperature:/gpu/0": "/gpu/0/temp/1" });
});

test("Mapping patches retain other monitor choices and reject unsupported keys", () => {
  const existing = { sections: { cpu: "compact" }, networkAdapter: "/nic/0", sensorMappings: { "cpu.fan": "old", "gpu.clock:/gpu/0": "clock" } };
  const updated = options.patchMappings(existing, [["cpu.fan", ""], ["gpu.clock:/gpu/1", "other"]]);
  assert.deepEqual(updated.sensorMappings, { "gpu.clock:/gpu/0": "clock", "gpu.clock:/gpu/1": "other" });
  assert.equal(updated.sections.cpu, "compact");
  assert.equal(updated.networkAdapter, "/nic/0");
  assert.throws(() => options.patchMappings(existing, [["__proto__", "x"]]));
  assert.throws(() => options.patchMappings(existing, [["gpu.clock", "x"]]));
});

test("GPU point matrix uses the selected device and resets history when it changes", () => {
  const vm = require("node:vm");
  const source = fs.readFileSync(require.resolve("../src/edex-effects.js"), "utf8");
  const start = source.indexOf("  function renderGpuPointmap(");
  const end = source.indexOf("\n  async function refreshHardwareSensors", start);
  let columns;
  const nodes = new Map();
  const root = { querySelector(selector) {
    if (!nodes.has(selector)) nodes.set(selector, { dataset: {}, style: { setProperty() {} } });
    return nodes.get(selector);
  } };
  const ctx = {
    gpuHistories: new WeakMap(),
    chipReadings: new WeakMap(), chipModes: { gpu: "overview" }, renderChipView() {},
    cpuLoadColor: () => ({ level: "ok", stroke: "blue" }),
    paintSeriesPointmap: (_, values) => { columns = Array.from(values); }
  };
  vm.runInNewContext(source.slice(start, end), ctx);
  const makeModel = (id, load) => ({ gpuId: id, gpu: { name: id, load, clock: null, temperature: 51, power: 52 }, vram: { used: 2, total: 8 } });
  ctx.renderGpuPointmap(root, { sampleAt: "first" }, makeModel("first GPU", 37));
  ctx.renderGpuPointmap(root, { sampleAt: "first" }, makeModel("first GPU", 37));
  assert.deepEqual(columns, [37]);
  assert.equal(nodes.get('[data-gpu-value="clock"]').textContent, "—");
  assert.equal(nodes.get('[data-gpu-value="vram"]').textContent, "2.0 / 8.0 GB");
  ctx.renderGpuPointmap(root, { sampleAt: "second" }, makeModel("second GPU", 58));
  assert.deepEqual(columns, [58]);
  assert.equal(nodes.get('[data-gpu-value="name"]').textContent, "second GPU");
});

test("chip detail uses actual CPU core temperatures and only the selected GPU readings", () => {
  const reading = (id, hardwareType, sensorType, sensorName, value) => ({ hardwareId: id, hardwareType, sensorType, sensorName, value });
  const result = dashboard.buildModel({ state: "ready", sensors: [
    reading("cpu", "Cpu", "Temperature", "CPU Package", 60),
    reading("cpu", "Cpu", "Temperature", "Core #1", 49),
    reading("gpu1", "GpuNvidia", "Load", "GPU Core", 25),
    reading("gpu2", "GpuAmd", "Load", "GPU D3D 3D", 83),
    reading("gpu2", "GpuAmd", "Temperature", "GPU Hot Spot", 72)
  ] }, "gpu2");
  assert.deepEqual(result.cpuTemperatures, [{ label: "Core #1", value: 49 }]);
  assert.deepEqual(result.gpuLoads, [{ label: "GPU D3D 3D", value: 83 }]);
  assert.deepEqual(result.gpuTemperatures, [{ label: "GPU Hot Spot", value: 72 }]);
  assert.match(dashboard.gauge("Temperatur", null, "°C", 100, "temperature"), /tone-unknown/);
});

test("chip point tiles make small positive loads visible without inventing unavailable readings", () => {
  const vm = require("node:vm");
  const source = fs.readFileSync(require.resolve("../src/edex-effects.js"), "utf8");
  const start = source.indexOf("  function chipDotCount(");
  const end = source.indexOf("\n  function renderChipView", start);
  const context = { cpuLoadColor: () => ({ stroke: "#5b8cff" }) };
  vm.runInNewContext(source.slice(start, end), context);
  assert.deepEqual([null, NaN, 0, 1, 45, 99, 120].map(context.chipDotCount), [0, 0, 0, 1, 5, 10, 10]);
  assert.deepEqual([40, 50, 70, 85].map(value => context.chipReadingColor(value, true)),
    ["#7ee7ff", "#8bff7a", "#ffb040", "#ff4d4d"]);
  assert.equal(context.chipReadingColor(50, false), "#5b8cff");
});
