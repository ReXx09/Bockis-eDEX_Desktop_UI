"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const store = require("../lib/desktop-customization-store");

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-desktop-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("built-in desktop filters and category definitions retain only safe metadata", () => {
  const raw = store.normalize({ version: 1, categories: [
    { id: "c_games", name: "Games", color: "#41D9FF", icon: "🎮" },
    { id: "../../bad", name: "Bad" },
    { id: "c_games", name: "Duplicate" }
  ], items: {
    "C:\\Users\\Test\\Desktop\\Doom.lnk": { category: "c_games", color: "#F0AA00", icon: "🚀" },
    "x": { category: "nonexistent", color: "red", icon: "<script>" }
  }});
  assert.equal(raw.categories.length, 1);
  assert.equal(raw.categories[0].color, "#41d9ff");
  assert.deepEqual(raw.items["c:\\users\\test\\desktop\\doom.lnk"], { category: "c_games", color: "#f0aa00", icon: "🚀" });
  assert.equal(raw.items.x, undefined);
});
test("custom icons are portable but unsafe SVG/URLs and large pictures are rejected", () => {
  const good = "data:image/png;base64," + Buffer.from("icon").toString("base64");
  assert.equal(store.safeIcon(good), good);
  assert.equal(store.safeIcon("data:image/svg+xml;base64,PHN2Zz4="), "");
  assert.equal(store.safeIcon("file:///C:/Windows/system32/a.exe"), "");
  assert.equal(store.safeIcon("data:image/png;base64," + Buffer.alloc(store.ICON_BYTES + 1).toString("base64")), "");
});
test("save/read and user-selected storage directory preserve categories & icons", (t) => {
  const userData = temp(t);
  const dir = path.join(userData, "export-drive");
  const payload = { version: 1, categories: [{ id: "c_games", name: "Games", color: "#00aaff", icon: "🎮" }], items: {
    "desktop://doom.lnk": { category: "c_games", color: "", icon: "🎮" }
  }};
  store.save(userData, "", payload);
  const moved = store.changeDirectory(userData, "", dir);
  assert.equal(moved.reused, false);
  assert.deepEqual(store.readFile(moved.file), store.normalize(payload));
  assert.deepEqual(store.readFile(store.filePath(userData)), store.normalize(payload));
});
test("selecting a directory with existing desktop metadata loads it without overwriting", (t) => {
  const root = temp(t);
  const external = path.join(root, "external");
  store.save(root, external, { version: 1, categories: [{ id: "c_start", name: "Launchers" }], items: {} });
  const existing = store.changeDirectory(root, "", external);
  assert.equal(existing.reused, true);
  assert.equal(existing.data.categories[0].name, "Launchers");
});
test("corrupt JSON raises an error without silently discarding saved work", (t) => {
  const root = temp(t);
  const file = store.filePath(root);
  fs.writeFileSync(file, "{not-json");
  assert.throws(() => store.readFile(file), /kann nicht gelesen/);
  assert.equal(fs.readFileSync(file, "utf8"), "{not-json");
});
test("renderer, preload and Desktop context menu expose the metadata editor", () => {
  const root = path.join(__dirname, "..");
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  assert.match(read("src/renderer/folder-panel.js"), /edexDesktopCustomizations\.editItem\(item\)/);
  assert.match(read("src/renderer.js"), /refreshDesktopFilters\(\)/);
  assert.match(read("src/renderer.js"), /edexDesktopCustomizations\?\.decorate\(node, item\)/);
  assert.match(read("preload.js"), /desktopCustomPickIcon/);
  assert.match(read("main.js"), /desktop-custom-change-dir/);
  assert.match(read("src/index.html"), /renderer\/desktop-customizations\.js/);
});

test("custom categories use portable desktop-relative references after user migration", async () => {
  const vm = require("node:vm");
  const js = fs.readFileSync(path.join(__dirname, "../src/renderer/desktop-customizations.js"), "utf8");
  const context = { console, window: {
    edexRendererState: { bootstrap: { desktop: "C:\\Users\\OldUser\\Desktop" } },
    edex: { desktopCustomGet: async () => ({
      data: { version: 1, categories: [{ id: "c_games", name: "Games", color: "#bb2233", icon: "🎮" }], items: {
        "desktop://doom.lnk": { category: "c_games", color: "", icon: "🎮" }
      } }, file: "backup.json", external: false
    }) }
  }};
  vm.runInNewContext(js, vm.createContext(context));
  const api = context.window.edexDesktopCustomizations;
  await api.init();
  assert.equal(api.matches({ path: "C:\\Users\\OldUser\\Desktop\\Doom.lnk" }, "c_games"), true);
  context.window.edexRendererState.bootstrap.desktop = "C:\\Users\\NewUser\\Desktop";
  assert.equal(api.matches({ path: "C:\\Users\\NewUser\\Desktop\\Doom.lnk" }, "c_games"), true);
  const colors = {};
  const node = {
    classList: { add: (v) => { colors.klass = v; } },
    style: { setProperty: (key, value) => { colors[key] = value; } },
    querySelector: () => ({ innerHTML: "", querySelector: () => null })
  };
  api.decorate(node, { path: "C:\\Users\\NewUser\\Desktop\\Doom.lnk" });
  assert.equal(colors["--bockis-tile-color"], "#bb2233");
  assert.equal(colors.klass, "bockis-custom-tile");
});

test("portable desktop favorites survive export-style normalization", () => {
  const data = store.normalize({ version: 1, favorites: [
    "desktop://Doom.lnk", "desktop://Doom.lnk", "C:\\Users\\Test\\Desktop\\Launcher.lnk", ""
  ] });
  assert.deepEqual(data.favorites, ["desktop://Doom.lnk", "C:\\Users\\Test\\Desktop\\Launcher.lnk"]);
});
