// Central component versions. Update only the affected entry after a change.
const edexComponentVersions = Object.freeze({
  panels: Object.freeze({
    clock: "v1.0.2",
    coderain: "v1.0.2",
    cpu: "v1.0.2",
    gpu: "v1.0.0",
    ram: "v1.0.2",
    toplist: "v1.0.2",
    globe: "v2.0.4",
    conninfo: "v1.0.2",
    calendar: "v1.0.2",
    drives: "v1.0.2",
    filesearch: "v1.0.2",
    terminal: "v1.0.2",
    weather: "v1.0.2",
    hwinfo: "v1.0.2",
    cockpit: "v1.0.2",
    cassette: "v1.0.2",
    ddj: "v1.0.2",
    cpuRail: "v1.0.2",
    calculator: "v1.0.2",
    autostart: "v1.0.2",
    log: "v1.0.0",
    dock: "v1.2.2",
    taskdock: "v1.1.6",
    quicklaunch: "v1.0.0"
  }),
  plugins: Object.freeze({
    "hardware-monitor": "v1.1.2beta",
    rainmeter: "v1.0.2",
    windhawk: "v1.0.5"
  }),
  features: Object.freeze({
    "theme-studio": "v2.2.0",
    "panel-transfer": "v1.0.4",
    "task-dock": "v1.0.2",
    "window-embedding": "v1.0.3",
    "window-zones": "v1.0.2",
    "layout-profiles": "v1.0.0"
  })
});
if (typeof window !== "undefined") window.edexComponentVersions = edexComponentVersions;
if (typeof module !== "undefined") module.exports = edexComponentVersions;
