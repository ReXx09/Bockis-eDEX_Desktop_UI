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

test("Rendering limits network to one adapter and respects visible/compact sections", () => {
  const sample = { state: "ready", sensors: [
    sensor("/nic/wifi", "Throughput", "Upload Speed", 2048),
    sensor("/nic/wifi", "Throughput", "Download Speed", 8192),
    sensor("/nic/ethernet", "Throughput", "Upload Speed", 16384),
    sensor("/nic/ethernet", "Throughput", "Download Speed", 65536)
  ] };
  const view = fakeRoot();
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
