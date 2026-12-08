const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const dockCss = fs.readFileSync(path.join(root, "assets", "css", "mod_dock.css"), "utf8");
const assetDir = path.join(root, "assets", "icons", "dock");

const iconIds = [
  "cpu", "processes", "clock", "world", "ram", "network", "drive", "directories",
  "weather", "folders", "desktop", "search", "terminal", "sound", "calendar", "editor",
  "folder-clipboard", "archive", "browser", "calculator", "computer", "cloud", "log",
  "settings", "power", "email"
];

const assets = {
  desktop: "desktop.png", calendar: "kalender.png", calculator: "taschenrechner.png",
  clock: "uhr.png", cpu: "cpu.png", ram: "ram.png", network: "network.png",
  world: "world-view.png", drive: "lokale-laufwerke.png", directories: "verzeichnisse.png",
  folders: "ordner.png", search: "suche.png", browser: "browser.png", cloud: "cloud.png",
  terminal: "terminal.png", log: "log.png", weather: "wetter.png", processes: "prozesse.png",
  sound: "sound.png", editor: "editor.png", "folder-clipboard": "folder-clipboard.png",
  archive: "archive.png", computer: "computer.png", settings: "settings.png",
  power: "power.png", email: "email.png"
};

test("the complete 26-icon Tron catalog is selectable and backed by dock assets", () => {
  const choiceSource = renderer.slice(renderer.indexOf("const PANEL_ICON_CHOICES"), renderer.indexOf("];", renderer.indexOf("const PANEL_ICON_CHOICES")));
  assert.deepEqual([...choiceSource.matchAll(/id: "([^"]+)"/g)].map((match) => match[1]), iconIds);
  for (const id of iconIds) {
    assert.match(renderer, new RegExp(`id: "${id}"`));
    assert.match(dockCss, new RegExp(`dock-item-icon-${id.replace("-", "\\-")}\\s*\\{`));
    assert.ok(fs.existsSync(path.join(assetDir, assets[id])), assets[id]);
  }
});

test("default panel icons use the matching Tron semantics", () => {
  assert.match(renderer, /calendar: "calendar"/);
  assert.match(renderer, /cassette: "sound"/);
  assert.match(renderer, /calculator: "calculator"/);
  assert.match(renderer, /autostart: "power"/);
});
