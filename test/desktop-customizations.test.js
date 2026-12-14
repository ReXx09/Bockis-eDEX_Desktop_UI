"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const store = require("../lib/desktop-customization-store");
const { loadSettings, saveSettings } = require("../lib/settings-store");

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
  const { revision } = store.load(root);
  fs.writeFileSync(file, "{not-json");
  assert.throws(() => store.readFile(file), /kann nicht gelesen/);
  assert.throws(() => store.save(root, "", {}, { expectedRevision: revision }), /kann nicht gelesen/);
  assert.equal(fs.readFileSync(file, "utf8"), "{not-json");
});
test("an editor can only save against the desktop data it loaded", (t) => {
  const root = temp(t);
  const original = store.load(root);
  const newer = store.save(root, "", { categories: [{ id: "c_games", name: "Games" }] });
  assert.throws(() => store.save(root, "", {}, { expectedRevision: original.revision }), /wurde geändert/);
  assert.deepEqual(store.load(root), newer);

  const withFavorite = store.save(root, "", { ...newer.data, favorites: ["desktop://game.lnk"] });
  assert.equal(withFavorite.revision, newer.revision);
  const saved = store.save(root, "", { ...withFavorite.data, categories: [] }, { expectedRevision: newer.revision });
  assert.deepEqual(saved.data.favorites, ["desktop://game.lnk"]);
  assert.notEqual(saved.revision, newer.revision);
});
test("saving desktop styling cannot recreate an offline storage directory", (t) => {
  const root = temp(t);
  const storage = path.join(root, "external");
  const { data, revision } = store.save(root, storage, { categories: [{ id: "c_games", name: "Games" }] });
  const offline = path.join(root, "offline");
  fs.renameSync(storage, offline);
  assert.throws(() => store.save(root, storage, {}, { expectedRevision: revision }), /nicht verfügbar/);
  assert.equal(fs.existsSync(storage), false);
  assert.deepEqual(store.load(root, offline).data, data);
});
test("an empty saved favorites list wins over a stale portable backup", (t) => {
  const userData = temp(t);
  const directory = path.join(userData, "storage");
  const original = store.save(userData, directory, { favorites: ["desktop://game.lnk"] });
  let settings = saveSettings(userData, { desktopCustomizationDirectory: directory });
  const main = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  const handlers = new Map();
  const context = vm.createContext({
    settings, saveSettings, fs, path,
    app: { getPath: () => userData },
    resolveDesktop: () => path.join(userData, "Desktop"),
    desktopCustomStore: store,
    ipcMain: { handle: (name, callback) => handlers.set(name, callback) },
    requireTrustedWindow() {}
  });
  vm.runInContext(main.slice(main.indexOf("function customDataDirectory()"), main.indexOf('ipcMain.handle("desktop-custom-pick-icon"')), context);
  const get = () => handlers.get("desktop-custom-get")({});
  assert.throws(() => handlers.get("desktop-custom-save")({}, {}), /vor dem Speichern geladen/);
  assert.deepEqual(Array.from(get().favorites), [path.join(userData, "Desktop", "game.lnk")]);

  handlers.get("desktop-custom-save-favorites")({}, []);
  assert.deepEqual(loadSettings(userData).desktopFavorites, []);
  assert.deepEqual(store.load(userData, directory).data.favorites, []);

  store.save(userData, directory, original.data);
  context.settings = loadSettings(userData);
  assert.deepEqual(Array.from(get().favorites), []);
  assert.deepEqual(loadSettings(userData).desktopFavorites, []);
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

test('category drop stores only the tile assignment and preserves its custom appearance', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const data = {
    version: 1, categories: [{ id: 'c_games', name: 'Games' }], favorites: [],
    items: { 'desktop://example.txt': { category: '', color: '#123456', icon: '⭐' } }
  };
  let saved;
  const window = {
    edexRendererState: { bootstrap: { desktop: 'C:\\Desktop' } },
    edex: {
      desktopCustomGet: async () => ({ data, revision: 'original' }),
      desktopCustomSave: async (next, revision) => {
        assert.equal(revision, 'original');
        saved = next;
        return { data: next, revision: 'updated' };
      }
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/renderer/desktop-customizations'), 'utf8'), { window });
  const item = { path: 'C:\\Desktop\\Example.txt' };
  const editor = window.edexDesktopCustomizations;
  assert.equal(await editor.assignCategory(item, 'c_games'), true);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.items)), {
    'desktop://example.txt': { category: 'c_games', color: '#123456', icon: '⭐' }
  });
  assert.equal(await editor.assignCategory(item, 'c_games'), false);
  await assert.rejects(editor.assignCategory(item, 'all'), /nicht mehr verfügbar/);
});

test('dragging over a desktop category highlights it and releases without starting an OS file move', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../src/renderer/folder-panel'), 'utf8');
  const start = source.indexOf('  function bindNativeFileDrag(');
  const end = source.indexOf('\n  function promptTextInput(', start);
  const classList = () => {
    const classes = new Set();
    return { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) };
  };
  const node = {
    classList: classList(), style: {}, setAttribute() {}, querySelectorAll: () => [],
    addEventListener: (_, listener) => { node.down = listener; }
  };
  const category = { classList: classList(), dataset: { deskFilter: 'c_games' } };
  const hover = { closest: () => category };
  const desktop = { contains: target => target === hover, querySelector: () => category };
  const stage = { closest: () => desktop };
  const listeners = new Map();
  const window = {
    addEventListener: (key, fn) => listeners.set(key, fn),
    removeEventListener: key => listeners.delete(key),
    dispatchEvent() {},
    edex: { startFileDrag: () => assert.fail('category drops must not start an OS file move') }
  };
  const sandbox = {
    window, Event, Date: { now: () => elapsed }, canNativeFileItem: () => true,
    fileStageRoot: x => x, clearStageSelection() {}, showFileDragGhost() {}, moveFileDragGhost() {}, hideFileDragGhost() {},
    document: { elementFromPoint: () => hover, body: { classList: classList() } }
  };
  let elapsed = 0;
  let assigned;
  vm.runInNewContext(source.slice(start, end), sandbox);
  const item = { path: 'C:\\Desktop\\Example.txt' };
  sandbox.bindNativeFileDrag(node, item, stage, (entry, id) => { assigned = { entry, id }; });
  node.down({ button: 0, clientX: 0, clientY: 0 });
  elapsed = 400;
  listeners.get('pointermove')({ clientX: 40, clientY: 0 });
  assert.equal(category.classList.contains('category-drop-target'), true);
  listeners.get('pointerup')({ clientX: 40, clientY: 0, preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(category.classList.contains('category-drop-target'), false);
  assert.equal(assigned.entry, item);
  assert.equal(assigned.id, 'c_games');
});

test('cancelled category drop leaves the assignment and filter untouched', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../src/renderer.js'), 'utf8');
  const start = source.indexOf('let desktopCategoryDropPending = false;');
  const end = source.indexOf('\nfunction bindDeskFilters(', start);
  let accepted = false;
  let saves = 0;
  let filterClicks = 0;
  const sandbox = {
    window: { edexDesktopCustomizations: {
      categories: () => [{ id: 'c_games', name: 'Games' }],
      matches: () => false,
      assignCategory: async () => { saves++; return true; }
    } },
    showThemedConfirmDialog: async ({ message }) => { assert.match(message, /Example\.txt.*Games/); return accepted; },
    document: { querySelectorAll: () => [{ dataset: { deskFilter: 'c_games' }, click: () => filterClicks++, focus() {} }] }
  };
  vm.runInNewContext(source.slice(start, end), sandbox);
  const item = { name: 'Example.txt' };
  await sandbox.confirmDesktopCategoryDrop(item, 'c_games');
  assert.equal(saves, 0);
  assert.equal(filterClicks, 0);
  accepted = true;
  await sandbox.confirmDesktopCategoryDrop(item, 'c_games');
  assert.equal(saves, 1);
  assert.equal(filterClicks, 1);
});

test('tile context action opens the manager with the selected item', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../src/renderer/desktop-customizations'), 'utf8');
  const start = source.indexOf('  function editItem(item)');
  const end = source.indexOf('\n  function renderTileEditor', start);
  const selected = { path: 'C:\\Desktop\\Example.txt' };
  const sandbox = { manager: item => item };
  vm.runInNewContext(source.slice(start, end), sandbox);
  assert.equal(sandbox.editItem(selected), selected);
  assert.equal(sandbox.editItem({}), undefined);
});
