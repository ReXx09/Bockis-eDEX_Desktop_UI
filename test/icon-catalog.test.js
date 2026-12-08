const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const dockCss = fs.readFileSync(path.join(root, "assets", "css", "mod_dock.css"), "utf8");
const assetDir = path.join(root, "assets", "icons", "dock");

const assets = {
  desktop: "desktop.png", calendar: "kalender.png", calculator: "taschenrechner.png",
  clock: "uhr.png", cpu: "cpu.png", ram: "ram.png", network: "network.png",
  world: "world-view.png", drive: "lokale-laufwerke.png", directories: "verzeichnisse.png",
  folders: "ordner.png", search: "suche.png", browser: "browser.png", cloud: "cloud.png",
  terminal: "terminal.png", log: "log.png", weather: "wetter.png", processes: "prozesse.png",
  sound: "sound.png", editor: "editor.png", "folder-clipboard": "folder-clipboard.png",
  archive: "archive.png", computer: "computer.png", settings: "settings.png",
  power: "power.png", email: "email.png", "code-rain": "code-rain.png",
  cockpit: "cockpit.png", cassette: "cassette.png", ddj: "ddj.png",
  "cpu-rail": "cpu-rail.png", dock: "dock.png", "task-panel": "task-panel.png"
};

const newIcons = ["code-rain", "cockpit", "cassette", "ddj", "cpu-rail", "dock", "task-panel"];

function iconCatalog(layout = {}) {
  const metadata = renderer.slice(renderer.indexOf("const PANEL_META = {"), renderer.indexOf("Object.entries(PANEL_META)"));
  const catalog = renderer.slice(renderer.indexOf("const PANEL_ICON_CHOICES"), renderer.indexOf("function renderDockItems"));
  return vm.runInNewContext(`${metadata}\n${catalog}\n({ PANEL_META, PANEL_ICON_CHOICES, dockIcon })`, { state: { layout } });
}

test("the complete Tron catalog is selectable and backed by matching dock assets", () => {
  const { PANEL_ICON_CHOICES } = iconCatalog();
  assert.deepEqual(Array.from(PANEL_ICON_CHOICES, ({ id }) => id).sort(), Object.keys(assets).sort());
  const bindings = Object.fromEntries([...dockCss.matchAll(/\.dock-item-icon-([\w-]+)\s*\{[^}]*url\("\.\.\/icons\/dock\/([^"]+)"\)/g)]
    .map(([, id, file]) => [id, file]));
  for (const [id, file] of Object.entries(assets)) {
    assert.equal(bindings[id], file);
    assert.ok(fs.existsSync(path.join(assetDir, file)), file);
  }
});

test("new panel icons use a uniform 256 px canvas with an alpha channel", () => {
  for (const id of newIcons) {
    const png = fs.readFileSync(path.join(assetDir, assets[id]));
    assert.equal(png.toString("ascii", 12, 16), "IHDR", id);
    assert.equal(png.readUInt32BE(16), 256, id);
    assert.equal(png.readUInt32BE(20), 256, id);
    assert.equal(png[25], 6, id);
  }
});

test("each panel has a distinct default and a saved user choice takes precedence", () => {
  const { PANEL_META, dockIcon } = iconCatalog({ coderain: { icon: "terminal" }, hwinfo: { icon: "missing-icon" } });
  const defaults = Object.values(PANEL_META).map(({ icon }) => icon);
  assert.equal(new Set(defaults).size, defaults.length);
  assert.ok(defaults.every((icon) => Object.hasOwn(assets, icon)));
  assert.deepEqual(
    ["coderain", "cockpit", "cassette", "ddj", "cpuRail", "dock", "taskdock"].map((id) => PANEL_META[id].icon),
    newIcons
  );
  assert.equal(dockIcon("panel", "coderain"), "terminal");
  assert.equal(dockIcon("panel", "hwinfo"), "computer");
  assert.equal(dockIcon("panel", "autostart"), "power");
  assert.equal(dockIcon("desktop", "desktop"), "desktop");
  assert.equal(dockIcon("path", "some-folder"), "folder-clipboard");
});
