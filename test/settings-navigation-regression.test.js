'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { loadSettings, refreshPresetForSave, saveSettings } = require('../lib/settings-store');
const { createStore } = require('../lib/theme-studio-store');
const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'src/organizer.css'), 'utf8');
const renderer = fs.readFileSync(path.join(root, 'src/renderer.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const bootstrap = fs.readFileSync(path.join(root, 'build/tron_bootstrap.cs'), 'utf8');
const nsis = fs.readFileSync(path.join(root, 'build/installer.nsh'), 'utf8');
test('collapsed settings children stay hidden even with display:flex', () => {
  assert.match(css, /\.settings-navigation-children\[hidden\][\s\S]*?\{\s*display:\s*none\s*!important/);
});
test('settings tile can be dragged without persisting its position', () => {
  assert.match(renderer, /settings-drag-handle/);
  assert.match(renderer, /setPointerCapture/);
  assert.match(renderer, /modal\.style\.setProperty\("left", `\$\{left\}px`, "important"\)/);
  assert.match(renderer, /modal\.dispatchEvent\(new CustomEvent\("settings-modal-moved"\)\)/);
  assert.match(css, /\.settings-modal \.settings-drag-handle[\s\S]*?cursor:\s*move/);
});
test('bootstrap consent controls silent Windhawk setup and background launch', () => {
  assert.match(bootstrap, /selection\.WindhawkSilent = selection\.Windhawk && windhawkSilent\.Checked/);
  assert.match(bootstrap, /selection\.WindhawkTray = windhawk\.Checked && windhawkTray\.Checked/);
  assert.match(bootstrap, /Arguments = "-tray-only"/);
  assert.match(nsis, /ReadEnvStr \$1 EDEX_WINDHAWK_SILENT/);
  assert.match(nsis, /\/S \/STANDARD/);
});

function openSettingsFixture(saveSettings) {
  class Element {
    constructor() {
      this.dataset = {};
      this.className = '';
      this.children = [];
      this.attributes = {};
      this.listeners = {};
      const classes = () => new Set(this.className.split(/\s+/).filter(Boolean));
      const updateClasses = (tokens) => { this.className = [...tokens].join(' '); };
      this.classList = {
        add: (...names) => {
          const tokens = classes();
          names.forEach((name) => tokens.add(name));
          updateClasses(tokens);
        },
        remove: (...names) => {
          const tokens = classes();
          names.forEach((name) => tokens.delete(name));
          updateClasses(tokens);
        },
        contains: (name) => classes().has(name),
        toggle: (name, force) => {
          const tokens = classes();
          const enabled = force === undefined ? !tokens.has(name) : Boolean(force);
          if (enabled) tokens.add(name);
          else tokens.delete(name);
          updateClasses(tokens);
          return enabled;
        }
      };
      this.value = '';
      this.hidden = false;
      this.disabled = false;
      this.inert = false;
    }
    addEventListener(type, handler) {
      (this.listeners[type] ||= []).push(handler);
    }
    dispatchEvent(event) {
      event.target = this;
      event.currentTarget = this;
      (this.listeners[event.type] || []).forEach((handler) => handler(event));
    }
    click() { this.dispatchEvent({ type: 'click' }); }
    append(...children) {
      children.forEach((child) => {
        child.remove();
        child.parentElement = this;
        this.children.push(child);
      });
    }
    appendChild(child) { this.append(child); return child; }
    insertAdjacentElement() {}
    insertBefore() {}
    set innerHTML(value) {
      this._innerHTML = value;
      if (this.className !== 'settings-tour-manager') return;
      this.children.forEach((child) => { child.parentElement = null; });
      this.children = [];
      for (const match of value.matchAll(/<button[^>]*data-tour-action="([^"]+)"[^>]*>/g)) {
        const button = new Element();
        button.dataset.tourAction = match[1];
        this.append(button);
      }
    }
    get innerHTML() { return this._innerHTML || ''; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    toggleAttribute() {}
    removeAttribute() {}
    matches(selector) {
      if (/^\.[\w-]+(?:\.[\w-]+)*$/.test(selector)) {
        return selector.slice(1).split('.').every((name) => this.classList.contains(name));
      }
      const attribute = selector.match(/^\[data-([\w-]+)(?:="([^"]+)")?\]$/);
      if (!attribute) return false;
      const key = attribute[1].replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      return attribute[2] === undefined ? this.dataset[key] !== undefined : this.dataset[key] === attribute[2];
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    querySelectorAll(selector) {
      return this.children.flatMap((child) => [
        ...(child.matches(selector) ? [child] : []),
        ...child.querySelectorAll(selector)
      ]);
    }
    remove() {
      if (!this.parentElement) return;
      const siblings = this.parentElement.children;
      const index = siblings.indexOf(this);
      if (index !== -1) siblings.splice(index, 1);
      this.parentElement = null;
    }
    after() {}
  }
  const controls = new Map(Object.entries({
    '#settingsEditor': {},
    '.settings-workspace': {},
    '#settings-save-status': {},
    '#set-save': {},
    '#set-cancel': {},
    '#set-quit': {},
    '#set-icon-view': { value: 'grid' },
    '#set-theme': { value: 'blade-rexx' },
    '#set-keep-theme-wallpaper': { checked: true },
    '#set-rainmeter': { checked: false },
    '#set-wall': { value: 'grid' },
    '#set-windows-wallpaper': { value: '' },
    '#set-ui-scale': { value: '1' },
    '#set-layout-mode': { value: '2k' },
    '#set-grid': { value: '32' },
    '#set-clock-panel': { checked: false },
    '#set-rain-font': { value: '14' },
    '#set-rain-speed': { value: '1' },
    '#set-search-font': { value: '12' },
    '#set-dock': { checked: true },
    '#set-taskbar-integration': { checked: false },
    '#set-dock-frame': { value: 'rounded' },
    '#set-dock-label-color-mode': { value: 'theme' },
    '#set-dock-label-color': { value: '#00eaff' },
    '#set-start-with-windows': { checked: false },
    '#set-window-zone-enabled': { checked: true },
    '#set-zone-left': { value: '18' },
    '#set-zone-top': { value: '8' },
    '#set-zone-right': { value: '18' },
    '#set-zone-bottom': { value: '8' },
    '#set-locale': { value: 'de' },
    '#set-snap': { checked: true }
  }).map(([selector, properties]) => [selector, Object.assign(new Element(), properties)]));
  controls.set('.settings-navigation, .settings-sidebar, .settings-nav', new Element());
  controls.get('#set-save').parentElement = new Element();
  const modal = new Element();
  modal.querySelector = (selector) => controls.get(selector) || null;
  const created = [];
  let firstElement = true;
  const document = {
    getElementById: () => null,
    body: { appendChild() {} },
    createElement() {
      if (firstElement) {
        firstElement = false;
        return modal;
      }
      const element = new Element();
      created.push(element);
      return element;
    }
  };
  const closed = [];
  const messages = [];
  const errors = [];
  const noop = () => {};
  const context = {
    document,
    window: {
      innerWidth: 1920,
      edex: { saveSettings },
      edexI18n: { normalize: (value) => value, setLocale: noop }
    },
    state: {
      themes: ['blade', 'blade-rexx'], themeName: 'blade',
      wallpapers: [{ id: 'grid', label: 'Grid' }], displays: [{ id: 1 }],
      settings: { locale: 'de', wallpaper: 'grid', presets: [] },
      displayIndex: 0, primary: true, iconView: 'grid', layout: {}
    },
    PANEL_META: {},
    taskbarWindowTimer: null,
    escapeHtml: (value) => String(value),
    pageSize: () => ({ width: 1920, height: 1080 }),
    settingsGridSize: () => 32, dockEnabled: () => true,
    searchFontSize: () => 12, rainFontSize: () => 14, rainSpeed: () => 1,
    layoutMode: () => '2k', displayUiScale: () => 1,
    placeCentered: noop, showWindowZonePreview: noop,
    confirmStudioDraftClose: () => true,
    closeSettings: (confirmed) => closed.push(confirmed),
    syncDockLayout: noop, snapAllLayoutToGrid: noop,
    currentDisplayLayout: () => ({ layout: {} }),
    applyTheme: noop, applyUiMetrics: noop, applyClockMetrics: noop,
    applyRainMetrics: noop, rebuildWorkspace: noop,
    toast: (message) => messages.push(message),
    console: { error: (...args) => errors.push(args) }
  };
  const start = renderer.indexOf('function openSettings(focusPanel = "") {');
  const end = renderer.indexOf('\nfunction rebuildWorkspace()', start);
  const helperStart = renderer.indexOf('function createNavigationAccordion(');
  const helperEnd = renderer.indexOf('\nfunction setupAddPickerNavigation(', helperStart);
  assert.ok(start !== -1 && end > start && helperStart !== -1 && helperEnd > helperStart);
  vm.runInNewContext(`${renderer.slice(helperStart, helperEnd)}\n${renderer.slice(start, end)}`, context);
  return { context, controls, created, closed, messages, errors };
}

function navigationFixture(focusPanel = '') {
  const fixture = openSettingsFixture(() => {});
  fixture.context.openSettings(focusPanel);
  const navigation = fixture.created.find((element) => element.className === 'settings-navigation');
  const search = fixture.created.find((element) => element.type === 'search');
  const group = (id) => navigation.querySelector(`[data-category="${id}"]`);
  const submenu = (id) => navigation.querySelector(`[data-submenu="${id}"]`);
  const assertExpanded = (expected) => {
    const groups = navigation.querySelectorAll('.settings-navigation-group');
    assert.deepEqual(groups.filter((element) =>
      element.querySelector('.settings-category').getAttribute('aria-expanded') === 'true'
    ).map((element) => element.dataset.category), expected);
    groups.forEach((element) => {
      const category = element.querySelector('.settings-category');
      const children = element.querySelector('.settings-navigation-children');
      assert.equal(children.hidden, category.getAttribute('aria-expanded') !== 'true');
    });
  };
  return { ...fixture, navigation, search, group, submenu, assertExpanded };
}

test('settings categories form a single-open accordion without changing the selected page', () => {
  const fixture = navigationFixture('background');
  const { group, submenu, assertExpanded } = fixture;
  const title = fixture.created.find((element) => element.className === 'settings-view-title');
  const background = fixture.created.find((element) => element.dataset.settingsPanel === 'background');
  const categoryButton = (id) => group(id).querySelector('.settings-category');
  fixture.controls.get('#set-theme').value = 'pending-theme';

  assertExpanded(['display']);
  assert.equal(title.textContent, 'Theme & Hintergrund');
  categoryButton('modules').click();
  assertExpanded(['modules']);
  assert.equal(title.textContent, 'Theme & Hintergrund');
  assert.equal(background.hidden, false);
  assert.equal(fixture.controls.get('#set-theme').value, 'pending-theme');
  assert.equal(submenu('background').getAttribute('aria-current'), 'true');

  categoryButton('studio').click();
  assertExpanded(['studio']);
  assert.equal(title.textContent, 'Theme & Hintergrund');
  categoryButton('studio').click();
  assertExpanded([]);
  assert.equal(title.textContent, 'Theme & Hintergrund');

  categoryButton('modules').click();
  submenu('panels').click();
  assertExpanded(['modules']);
  assert.equal(title.textContent, 'Panels & Dock');
  assert.equal(background.hidden, true);
  assert.equal(submenu('panels').getAttribute('aria-current'), 'true');
  assert.equal(submenu('background').getAttribute('aria-current'), 'false');
  const children = group('modules').querySelector('.settings-navigation-children');
  assert.ok(children.id);
  assert.equal(categoryButton('modules').getAttribute('aria-controls'), children.id);
});

test('search keeps one matching category open and restores the selected category when cleared', () => {
  const { group, submenu, search, assertExpanded } = navigationFixture();
  const input = (value) => {
    search.value = value;
    search.dispatchEvent({ type: 'input' });
  };

  input('Windows');
  assert.equal(group('studio').hidden, false);
  assert.equal(group('system').hidden, false);
  assertExpanded(['studio']);
  assert.equal(submenu('windows-style').getAttribute('aria-current'), 'true');

  group('system').querySelector('.settings-category').click();
  assertExpanded(['system']);
  assert.equal(submenu('windows-style').getAttribute('aria-current'), 'true');
  input('Style');
  assertExpanded(['studio']);
  input('Windows');
  group('system').querySelector('.settings-category').click();
  assertExpanded(['system']);
  input('Windows-');
  assertExpanded(['system']);
  submenu('windows-sync').click();
  assertExpanded(['system']);
  assert.equal(submenu('windows-sync').getAttribute('aria-current'), 'true');

  input('Fenster');
  assertExpanded(['studio']);
  assert.equal(submenu('studio-panels').getAttribute('aria-current'), 'true');
  input('kein treffer 123');
  assertExpanded([]);
  input('Windows');
  assertExpanded(['studio']);
  input('');
  assertExpanded(['studio']);
  assert.equal(group('general').hidden, false);
  assert.equal(submenu('windows-style').getAttribute('aria-current'), 'true');
});

test('a tour reveals its studio page when the active search had filtered it out', () => {
  const fixture = navigationFixture();
  const { group, submenu, search, assertExpanded } = fixture;
  let startedTour;
  fixture.context.window.BockisThemeStudio = {
    selectSection() {},
    startTour: (_host, kind) => { startedTour = kind; return true; }
  };
  search.value = 'Touren';
  search.dispatchEvent({ type: 'input' });
  assertExpanded(['general']);
  assert.equal(group('studio').hidden, true);

  const tourManager = fixture.created.find((element) => element.className === 'settings-tour-manager');
  tourManager.querySelector('[data-tour-action="theme"]').click();
  assert.equal(startedTour, 'theme');
  assert.equal(search.value, '');
  assert.equal(group('studio').hidden, false);
  assert.equal(submenu('studio-colors').hidden, false);
  assert.equal(submenu('studio-colors').getAttribute('aria-current'), 'true');
  assertExpanded(['studio']);
});

test('opening settings binds the footer and saves the selected custom theme', async () => {
  const patches = [];
  let finishSave;
  const pendingSave = new Promise((resolve) => { finishSave = resolve; });
  const fixture = openSettingsFixture(async (patch) => {
    patches.push(patch);
    await pendingSave;
    return { settings: patch, themeName: patch.theme, theme: {}, displays: [] };
  });
  fixture.context.openSettings('background');

  assert.equal(fixture.created.find((element) => element.className === 'settings-view-title').textContent, 'Theme & Hintergrund');
  assert.equal(typeof fixture.controls.get('#set-cancel').onclick, 'function');
  assert.equal(typeof fixture.controls.get('#set-quit').onclick, 'function');
  const button = fixture.controls.get('#set-save');
  fixture.controls.get('#set-quit').disabled = true;
  const saving = button.onclick();
  assert.equal(button.disabled, true);
  assert.equal(fixture.controls.get('#set-cancel').disabled, true);
  assert.equal(fixture.controls.get('.settings-workspace').inert, true);
  assert.match(fixture.controls.get('#settings-save-status').textContent, /werden gespeichert/);
  finishSave();
  await saving;
  assert.equal(button.disabled, false);
  assert.equal(fixture.controls.get('#set-cancel').disabled, false);
  assert.equal(fixture.controls.get('#set-quit').disabled, true);
  assert.equal(fixture.controls.get('.settings-workspace').inert, false);
  assert.equal(patches.length, 1);
  assert.equal(patches[0].theme, 'blade-rexx');
  assert.equal(patches[0].keepThemeWallpaper, true);
  assert.deepEqual(fixture.closed, [true]);
});

test('failed settings saves remain open, report the error and can be retried', async () => {
  let shouldFail = true;
  const fixture = openSettingsFixture(async (patch) => {
    if (shouldFail) throw new Error("Error invoking remote method 'save-settings': Error: Zugriff verweigert");
    return { settings: patch, themeName: patch.theme, theme: {}, displays: [] };
  });
  fixture.context.openSettings();
  const button = fixture.controls.get('#set-save');

  await button.onclick();
  assert.equal(button.disabled, false);
  assert.equal(fixture.controls.get('.settings-workspace').inert, false);
  assert.deepEqual(fixture.closed, []);
  assert.match(fixture.controls.get('#settings-save-status').textContent, /Zugriff verweigert/);
  assert.doesNotMatch(fixture.controls.get('#settings-save-status').textContent, /Error invoking remote method/);
  assert.match(fixture.messages.at(-1), /Zugriff verweigert/);
  assert.equal(fixture.errors.length, 1);

  shouldFail = false;
  await button.onclick();
  assert.deepEqual(fixture.closed, [true]);
});

test('settings IPC persists and broadcasts a selected custom theme', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bockis-settings-theme-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createStore(dir, path.join(root, 'assets', 'themes'));
  store.save('blade-rexx', store.load('blade'));
  const broadcasts = [];
  const writes = [];
  let handler;
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, getSenderWindow: () => ({}), getWindowDisplayId: () => 42,
    app: { getPath: () => dir }, process: { platform: 'linux' },
    settings: loadSettings(dir),
    saveSettings: (...args) => { writes.push(args[1]); return saveSettings(...args); },
    loadSettings, refreshPresetForSave,
    themeStudioStore: store,
    resolveThemeName: (name) => store.list().includes(name) ? name : 'tron',
    loadTheme: (name) => store.load(name), listDisplays: () => [{ id: 42 }],
    appLog: { info() {}, error() {} },
    broadcast: (channel, payload) => broadcasts.push({ channel, payload }),
    rezoomAllWindows() {}, scheduleWallpaper() {}
  };
  const start = main.indexOf('ipcMain.handle("save-settings", (event, patch) => {');
  const end = main.indexOf('\nipcMain.handle("save-display-layout"', start);
  assert.ok(start !== -1 && end > start);
  vm.runInNewContext(main.slice(start, end), context);

  const payload = handler({}, {
    theme: 'blade-rexx', keepThemeWallpaper: true, gridSize: 32,
    displayLayout: { layout: {}, uiScale: 1 }
  });
  const saved = loadSettings(dir);
  assert.equal(saved.theme, 'blade-rexx');
  assert.equal(saved.keepThemeWallpaper, true);
  assert.equal(saved.displayLayouts['42'].uiScale, 1);
  assert.equal(writes.length, 1, 'settings and display layout must be stored together');
  assert.equal(payload.themeName, 'blade-rexx');
  assert.equal(broadcasts[0].channel, 'settings-updated');
  assert.equal(broadcasts[0].payload.themeName, 'blade-rexx');
});

test('a failed combined settings save does not leave a partially saved display layout', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bockis-panel-atomic-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  saveSettings(dir, {
    clockDisplayMode: 'digital',
    displayLayoutPatch: { displayId: 42, layout: { layout: { clock: { fontScale: 1 } } } }
  });
  let handler;
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, getSenderWindow: () => ({}), getWindowDisplayId: () => 42,
    app: { getPath: () => dir }, process: { platform: 'linux' },
    settings: loadSettings(dir), loadSettings, refreshPresetForSave,
    resolveThemeName: (name) => name || 'tron',
    loadTheme: () => ({}), listDisplays: () => [{ id: 42 }],
    saveSettings: (directory, patch) => {
      if (Object.hasOwn(patch, 'clockDisplayMode')) throw new Error('disk full');
      return saveSettings(directory, patch);
    }
  };
  const start = main.indexOf('ipcMain.handle("save-settings", (event, patch) => {');
  const end = main.indexOf('\nipcMain.handle("save-display-layout"', start);
  vm.runInNewContext(main.slice(start, end), context);
  assert.throws(() => handler({}, {
    clockDisplayMode: 'analog',
    displayLayout: { layout: { clock: { fontScale: 1.5 } } }
  }), /disk full/);
  const saved = loadSettings(dir);
  assert.equal(saved.clockDisplayMode, 'digital');
  assert.equal(saved.displayLayouts['42'].layout.clock.fontScale, 1);
});

test('a post-save notification failure reports a warning without pretending the settings were rolled back', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bockis-panel-notify-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let handler;
  const logged = [];
  const context = {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, getSenderWindow: () => ({}), getWindowDisplayId: () => 42,
    app: { getPath: () => dir }, process: { platform: 'linux' },
    settings: loadSettings(dir), loadSettings, saveSettings, refreshPresetForSave,
    resolveThemeName: (name) => name || 'tron',
    loadTheme: () => ({}), listDisplays: () => [{ id: 42 }],
    themeStudioStore: null,
    appLog: { info() {}, error: (...args) => logged.push(args) },
    broadcast: () => { throw new Error('display closed'); }
  };
  const start = main.indexOf('ipcMain.handle("save-settings", (event, patch) => {');
  const end = main.indexOf('\nipcMain.handle("save-display-layout"', start);
  vm.runInNewContext(main.slice(start, end), context);
  const result = handler({}, {
    clockDisplayMode: 'analog',
    displayLayout: { layout: { clock: { fontScale: 1.5 } } }
  });
  assert.equal(result.settings.clockDisplayMode, 'analog');
  assert.match(result.warning, /gespeichert.*display closed/);
  assert.equal(loadSettings(dir).displayLayouts['42'].layout.clock.fontScale, 1.5);
  assert.equal(logged.length, 1);
});
