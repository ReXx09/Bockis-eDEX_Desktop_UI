const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");
const catalog = require(path.join(root, "src", "renderer", "panel-catalog.js"));
const index = fs.readFileSync(path.join(root, "src", "index.html"), "utf8");
const dockCss = fs.readFileSync(path.join(root, "assets", "css", "mod_dock.css"), "utf8");
const assetDir = path.join(root, "assets", "icons", "dock");
const previewDir = path.join(root, "assets", "panel-previews");

const assets = {
  desktop: "desktop.png", calendar: "kalender.png", calculator: "taschenrechner.png",
  clock: "uhr.png", cpu: "cpu.png", gpu: "gpu.png", ram: "ram.png", network: "network.png",
  world: "world-view.png", drive: "lokale-laufwerke.png", directories: "verzeichnisse.png",
  folders: "ordner.png", search: "suche.png", browser: "browser.png", cloud: "cloud.png",
  terminal: "terminal.png", log: "log.png", weather: "wetter.png", processes: "prozesse.png",
  sound: "sound.png", editor: "editor.png", "folder-clipboard": "folder-clipboard.png",
  archive: "archive.png", computer: "computer.png", settings: "settings.png",
  power: "power.png", email: "email.png", brave: "brave.png", "media-mixer": "media-mixer.png", "code-rain": "code-rain.png",
  cockpit: "cockpit.png", cassette: "cassette.png", ddj: "ddj.png",
  "cpu-rail": "cpu-rail.png", dock: "dock.png", "task-panel": "task-panel.png"
};

const newIcons = ["code-rain", "cockpit", "cassette", "ddj", "cpu-rail", "dock", "task-panel"];

function iconCatalog(layout = {}) {
  const dockStart = renderer.indexOf("function dockIcon(");
  const dockEnd = renderer.indexOf("\nfunction renderDockItems", dockStart);
  const context = {
    state: { layout },
    PANEL_META: catalog.PANEL_META,
    PANEL_ICON_IDS: catalog.PANEL_ICON_IDS
  };
  vm.runInNewContext(`${renderer.slice(dockStart, dockEnd)}\nthis.dockIcon = dockIcon;`, context);
  return { PANEL_META: catalog.PANEL_META, PANEL_ICON_CHOICES: catalog.PANEL_ICON_CHOICES, dockIcon: context.dockIcon };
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

test("the panel catalog loads before the renderer", () => {
  assert.ok(index.indexOf('src="renderer/panel-catalog.js"') < index.indexOf('src="renderer.js"'));
});

test("the Task Panel title and its preview use the shared icon size at every tile size", () => {
  const organizer = fs.readFileSync(path.join(root, "src", "organizer.css"), "utf8");
  const titleRule = organizer.match(/\.dock-item-icon\.panel-title-icon[^}]+}/)?.[0] || "";
  const programRule = dockCss.match(/\.task-dock-panel \.dock-item > \.dock-item-icon\s*\{[^}]+}/)?.[0] || "";
  assert.ok(titleRule.includes(".panel-setup-preview-title .dock-item-icon"));
  for (const dimension of ["width", "height"]) {
    assert.ok(titleRule.includes(`${dimension}: var(--ui-card-title-icon-size)`));
    assert.ok(programRule.includes(`${dimension}: var(--task-icon-size)`));
  }
  for (const size of ["compact", "large"]) {
    const tile = `#card_taskdock[data-taskdock-tile-size="${size}"]`;
    const tileRule = dockCss.split(`${tile} .dock-item {`)[1]?.split("}")[0];
    assert.ok(tileRule?.includes("--task-icon-size:"));
    assert.ok(!dockCss.includes(`${tile} .dock-item-icon`), `The ${size} rule would resize the title icon`);
  }
});

test("supplied static panel previews map to known panels and stay compact", () => {
  const expected = ["hwinfo", "clock", "ram", "toplist", "calendar", "globe", "drives", "cpu", "terminal", "calculator", "weather", "autostart", "conninfo", "log", "filesearch", "ddj", "coderain", "cockpit", "cpuRail", "cassette", "quicklaunch", "desktop", "taskdock"];
  assert.deepEqual(Object.keys(catalog.PANEL_PREVIEW_ASSETS).sort(), expected.sort());
  for (const file of Object.values(catalog.PANEL_PREVIEW_ASSETS)) {
    const pathName = path.join(previewDir, file);
    assert.ok(fs.existsSync(pathName), file);
    assert.ok(fs.statSync(pathName).size < 256 * 1024, file);
  }
});
