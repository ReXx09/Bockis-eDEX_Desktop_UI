'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { loadSettings, saveSettings } = require('../lib/settings-store');
const { createStore } = require('../lib/theme-studio-store');
const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'src/organizer.css'), 'utf8');
const panelCss = fs.readFileSync(path.join(root, 'src/renderer/panel-management.css'), 'utf8');
const renderer = fs.readFileSync(path.join(root, 'src/renderer.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const bootstrap = fs.readFileSync(path.join(root, 'build/tron_bootstrap.cs'), 'utf8');
const nsis = fs.readFileSync(path.join(root, 'build/installer.nsh'), 'utf8');
test('collapsed settings children stay hidden even with display:flex', () => {
  assert.match(css, /\.settings-navigation-children\[hidden\][\s\S]*?\{\s*display:\s*none\s*!important/);
});
test('add picker shows examples for enabled choices from the active page', () => {
  assert.match(renderer, /data-add-preview/);
  assert.match(renderer, /data-add-preview-panel/);
  assert.match(renderer, /data-add-preview-kind/);
  assert.match(renderer, /add-picker-panel-icon/);
  assert.match(renderer, /add-picker-preview-card-title-main/);
  assert.match(renderer, /add-picker-preview-empty/);
  assert.match(renderer, /dockIcon\("panel", id\)/);
  assert.match(css, /\[data-picker-page="regular"\] \.action-row/);
  assert.match(css, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /add-picker-preview-panel-body/);
  assert.match(css, /\.add-picker-live-preview/);
  assert.match(css, /\.log-toolbar select[\s\S]*?color-scheme:\s*dark/);
  assert.match(panelCss, /\.quick-launch-editor input[\s\S]*?background:/);
  assert.match(panelCss, /\.quick-launch-field button[\s\S]*?cursor:\s*pointer/);
  assert.match(panelCss, /\.quick-launch-list[\s\S]*?grid-template-columns/);
  assert.match(renderer, /data-quick-kind/);
  assert.match(renderer, /quick-launch-target-path/);
  assert.match(renderer, /setupAddPickerNavigation\(modal, focusPage, \(page\) => \{/);
  assert.match(renderer, /addPicker\.embedStep1/);
  assert.match(renderer, /embed-preview-flow/);
  assert.match(renderer, /dock-item-icon-\$\{escapeHtml\(icon\)\}/);
});
test('settings tile can be dragged without persisting its position', () => {
  assert.match(renderer, /settings-drag-handle/);
  assert.match(renderer, /setPointerCapture/);
  assert.match(renderer, /modal\.style\.setProperty\("left", `\$\{left\}px`, "important"\)/);
  assert.match(renderer, /modal\.dispatchEvent\(new CustomEvent\("settings-modal-moved"\)\)/);
  assert.match(css, /\.settings-modal \.settings-drag-handle[\s\S]*?cursor:\s*move/);
});
test('settings wheel input scrolls from the header and preview with local scrolling taking priority', () => {
  const start = renderer.indexOf('function attachSettingsWheelScroll(');
  const end = renderer.indexOf('\nfunction setupAddPickerNavigation(', start);
  const attach = vm.runInNewContext(`${renderer.slice(start, end)}\nattachSettingsWheelScroll`, {
    getComputedStyle: (element) => ({ overflowY: element.overflowY, lineHeight: '20px' })
  });
  const makeElement = (className, clientHeight, scrollHeight, overflowY = 'visible') => ({
    classList: { contains: (name) => name === className },
    clientHeight, scrollHeight, scrollTop: 0, overflowY,
    addEventListener(type, handler) { this[type] = handler; },
    scrollBy({ top }) { this.scrollTop += top; }
  });
  const header = makeElement('settings-view-header', 40, 40);
  const body = makeElement('settings-view-body', 250, 900, 'auto');
  const preview = makeElement('settings-layout-preview', 250, 250, 'auto');
  const viewport = makeElement('settings-preview-viewport', 150, 150, 'auto');
  viewport.parentElement = preview;
  attach({ children: [header, body, preview] });

  const wheel = (surface, target, settings = {}) => {
    const event = {
      target, currentTarget: surface, cancelable: true, deltaX: 0, deltaY: 40, deltaMode: 0,
      preventDefault() { this.defaultPrevented = true; },
      ...settings
    };
    surface.wheel(event);
    return Boolean(event.defaultPrevented);
  };
  assert.equal(wheel(header, header), true);
  assert.equal(wheel(preview, viewport, { deltaMode: 1, deltaY: 3 }), true);
  assert.equal(body.scrollTop, 100);

  viewport.scrollHeight = 350;
  assert.equal(wheel(preview, viewport), false);
  assert.equal(body.scrollTop, 100);
  viewport.scrollTop = 200;
  assert.equal(wheel(preview, viewport), true);
  assert.equal(body.scrollTop, 140);
  assert.equal(wheel(preview, viewport, { ctrlKey: true }), false);
  assert.equal(wheel(preview, viewport, { deltaX: 65 }), false);

  body.clientHeight = 0;
  preview.scrollHeight = 500;
  assert.equal(wheel(header, header), true);
  assert.equal(preview.scrollTop, 40);
  assert.equal(body.scrollTop, 140);
});
test('bootstrap consent controls silent Windhawk setup and background launch', () => {
  assert.match(bootstrap, /selection\.WindhawkSilent = selection\.Windhawk && windhawkSilent\.Checked/);
  assert.match(bootstrap, /selection\.WindhawkTray = windhawk\.Checked && windhawkTray\.Checked/);
  assert.match(bootstrap, /Arguments = "-tray-only"/);
  assert.match(nsis, /ReadEnvStr \$1 EDEX_WINDHAWK_SILENT/);
  assert.match(nsis, /windhawk-runner\.ps1/);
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
    focus() { this.focused = true; }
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
    '#set-panel-menu-width': { value: '360' },
    '#set-panel-menu-height': { value: '520' },
    '#set-desktop-mouse-mode': { value: 'desktop' },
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
  const mouseModes = [];
  const messages = [];
  const errors = [];
  const counters = { snaps: 0, rebuilds: 0 };
  const noop = () => {};
  const context = {
    document,
    window: {
      edexMonitorLayout: require("../src/renderer/monitor-layout-settings"),
      innerWidth: 1920,
      edex: { saveSettings },
      confirm: () => true,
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
    workspaceRect: () => ({ width: 1920, height: 1080 }), layoutFitScale: () => 1,
    settingsGridSize: () => 32, dockEnabled: () => true,
    searchFontSize: () => 12, rainFontSize: () => 14, rainSpeed: () => 1,
    layoutMode: () => '2k', displayUiScale: () => 1,
    placeCentered: noop, showWindowZonePreview: noop,
    confirmStudioDraftClose: () => true,
    closeSettings: (confirmed) => closed.push(confirmed),
    syncDockLayout: noop, snapAllLayoutToGrid: () => counters.snaps++,
    currentDisplayLayout: () => ({ layout: {} }),
    applyTheme: noop, applyUiMetrics: noop, applyClockMetrics: noop,
    applyRainMetrics: noop, rebuildWorkspace: () => counters.rebuilds++,
    setupDesktopClickThrough: mode => mouseModes.push(mode),
    toast: (message) => messages.push(message),
    console: { error: (...args) => errors.push(args) }
  };
  const start = renderer.indexOf("const panelLayoutTemplates =");
  const end = renderer.indexOf('\nfunction rebuildWorkspace()', start);
  const helperStart = renderer.indexOf('function createNavigationAccordion(');
  const helperEnd = renderer.indexOf('\nfunction setupAddPickerNavigation(', helperStart);
  const panelSettingsStart = renderer.indexOf('function createPanelTypeSettings()');
  const panelSettingsEnd = renderer.indexOf('\nfunction applyPanelPreferences(', panelSettingsStart);
  assert.ok(start !== -1 && end > start && helperStart !== -1 && helperEnd > helperStart);
  vm.runInNewContext(`${renderer.slice(helperStart, helperEnd)}\n${renderer.slice(panelSettingsStart, panelSettingsEnd)}\n${renderer.slice(start, end)}`, context);
  return { context, controls, created, closed, mouseModes, messages, errors, modal, counters };
}

function navigationFixture(focusPanel = '') {
  const fixture = openSettingsFixture(() => {});
  fixture.context.openSettings(focusPanel);
  const mode=fixture.created.find(element=>element.className==='settings-clean-mode').children[0];mode.checked=true;mode.dispatchEvent({type:'change'});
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

  assertExpanded(['studio']);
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
  assert.equal(title.textContent, 'Panel-Einstellungen');
  assert.equal(background.hidden, true);
  assert.equal(submenu('panels').getAttribute('aria-current'), 'true');
  assert.equal(submenu('panels').getAttribute('aria-controls'), 'settings-page-panels');
  assert.equal(fixture.created.find(element => element.dataset.settingsPanel === 'panels').id, 'settings-page-panels');
  assert.equal(fixture.modal.getAttribute('aria-labelledby'), 'settings-dialog-title');
  assert.equal(submenu('background').getAttribute('aria-current'), 'false');
  const children = group('modules').querySelector('.settings-navigation-children');
  assert.ok(children.id);
  assert.equal(categoryButton('modules').getAttribute('aria-controls'), children.id);
});

test('settings use Enter and Escape to focus a search result and clear the query', () => {
  const fixture = navigationFixture();
  const { search, submenu } = fixture;
  const feedback = fixture.created.find(element => element.className === 'settings-search-feedback');
  search.value = 'Synchronisierung';
  search.dispatchEvent({ type: 'input' });
  assert.equal(feedback.hidden, false);
  assert.match(feedback.textContent, /Treffer:/);
  const press = (key) => {
    let prevented = false;
    search.dispatchEvent({
      type: 'keydown', key, preventDefault: () => { prevented = true; }, stopPropagation: () => {}
    });
    return prevented;
  };
  assert.equal(press('Enter'), true);
  assert.equal(submenu('windows-sync').focused, true);
  assert.equal(press('Escape'), true);
  assert.equal(search.value, '');
  assert.equal(feedback.hidden, true);
});

test('search keeps one matching category open and restores the selected category when cleared', () => {
  const { group, submenu, search, assertExpanded } = navigationFixture();
  const input = (value) => {
    search.value = value;
    search.dispatchEvent({ type: 'input' });
  };

  input('Windows');
  assert.equal(group('system').hidden, false);
  assertExpanded(['system']);
  assert.equal(submenu('windows-style').getAttribute('aria-current'), 'true');
  assert.ok(group('system').querySelector('[data-submenu="windows-sync"]'));
  group('system').querySelector('.settings-category').click();
  assertExpanded([]);
  assert.equal(submenu('windows-style').getAttribute('aria-current'), 'true');
  input('Style');
  assertExpanded(['system']);
  input('Synchronisierung');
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
  assertExpanded(['system']);
  input('');
  assertExpanded(['system']);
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
  assertExpanded(['presets']);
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
  fixture.controls.get('#set-rain-font').value = '18';
  fixture.controls.get('#set-panel-menu-width').value = '420';
  fixture.controls.get('#set-panel-menu-height').value = '630';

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
  assert.equal(patches[0].panelMenuWidth, 420);
  assert.equal(patches[0].panelMenuHeight, 630);
  assert.equal(patches[0].keepThemeWallpaper, true);
  assert.equal(patches[0].desktopMouseMode, 'desktop');
  assert.deepEqual(fixture.mouseModes, ['desktop']);
  assert.deepEqual(fixture.closed, [true]);
});

test('failed settings saves remain open, report the error and can be retried', async () => {
  let shouldFail = true;
  const fixture = openSettingsFixture(async (patch) => {
    if (shouldFail) throw new Error("Error invoking remote method 'save-settings': Error: Zugriff verweigert");
    return { settings: patch, themeName: patch.theme, theme: {}, displays: [] };
  });
  fixture.context.openSettings();
  fixture.controls.get('#set-rain-font').value = '18';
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
    monitorLayout: require("../src/renderer/monitor-layout-settings"),
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, getSenderWindow: () => ({}), getWindowDisplayId: () => 42,
    app: { getPath: () => dir }, process: { platform: 'linux' },
    settings: loadSettings(dir),
    saveSettings: (...args) => { writes.push(args[1]); return saveSettings(...args); },
    loadSettings,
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
    monitorLayout: require("../src/renderer/monitor-layout-settings"),
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, getSenderWindow: () => ({}), getWindowDisplayId: () => 42,
    app: { getPath: () => dir }, process: { platform: 'linux' },
    settings: loadSettings(dir), loadSettings,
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
    monitorLayout: require("../src/renderer/monitor-layout-settings"),
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    requireTrustedWindow() {}, getSenderWindow: () => ({}), getWindowDisplayId: () => 42,
    app: { getPath: () => dir }, process: { platform: 'linux' },
    settings: loadSettings(dir), loadSettings, saveSettings,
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

test('zones and live grid have independent searchable pages and presets have a dedicated group', () => {
  const {group,submenu,search,assertExpanded}=navigationFixture();
  assertExpanded(['general']);
  assert.equal(submenu('overview').getAttribute('aria-current'),'true');
  for(const id of ['scale-zone','edge-zone','grid','live-grid']) assert.ok(group('zones').querySelector(`[data-submenu="${id}"]`));
  assert.ok(group('presets').querySelector('[data-submenu="presets"]'));
  search.value='Randzone';search.dispatchEvent({type:'input'});
  assertExpanded(['zones']);assert.equal(submenu('edge-zone').getAttribute('aria-current'),'true');
});
test('opening settings or a zone page does not initialize Theme Studio', () => {
  const fixture=openSettingsFixture(()=>{});let mounts=0;
  fixture.context.window.BockisThemeStudio={mount(host){mounts++;host.dataset.mounted='1';},selectSection(){}};
  fixture.context.openSettings('edge-zone');assert.equal(mounts,0);
  const navigation=fixture.created.find(e=>e.className==='settings-navigation');
  navigation.querySelector('[data-submenu="studio-colors"]').click();
  navigation.querySelector('[data-submenu="studio-panels"]').click();assert.equal(mounts,1);
});


test('general draft status tracks actual changes and returning to original value', () => {
  const f = openSettingsFixture(()=>{}); f.context.openSettings();
  const grid=f.controls.get('#set-grid'),status=f.controls.get('#settings-save-status');
  assert.equal(status.dataset.state,'saved'); grid.value='48';grid.dispatchEvent({type:'input'});
  assert.equal(status.dataset.state,'dirty');grid.value='32';grid.dispatchEvent({type:'input'});assert.equal(status.dataset.state,'saved');
  f.modal.__syncGeneralTheme('blade',true);assert.equal(status.dataset.state,'saved');
});
test('closing rejects unsaved changes and never rolls back newer runtime metrics', async () => {
  const f=openSettingsFixture(()=>{});f.context.openSettings();
  const grid=f.controls.get('#set-grid');grid.value='48';grid.dispatchEvent({type:'input'});
  f.context.state.settings.layoutMode='4k';f.context.state.displayUiScale=1.25;
  f.context.window.confirm=()=>false;await f.controls.get('#set-cancel').onclick();assert.deepEqual(f.closed,[]);
  f.context.window.confirm=()=>true;await f.controls.get('#set-cancel').onclick();assert.deepEqual(f.closed,[true]);
  assert.equal(f.context.state.settings.layoutMode,'4k');assert.equal(f.context.state.displayUiScale,1.25);
});
test('a stale open general form cannot overwrite newer monitor settings', async () => {
  let writes=0;const f=openSettingsFixture(async()=>{writes++;});f.context.openSettings();
  f.controls.get('#set-rain-font').value='18';f.context.state.settings.gridSize=48;
  await f.controls.get('#set-save').onclick();assert.equal(writes,0);assert.deepEqual(f.closed,[]);
  assert.match(f.controls.get('#settings-save-status').textContent,/anderer Stelle geändert/);
});
test('late autostart status does not overwrite a user edit or mark a clean status dirty', async () => {
  for(const edited of [true,false]){
    const f=openSettingsFixture(()=>{});let resolve;f.context.window.edex.getStartWithWindows=()=>new Promise(r=>resolve=r);f.context.openSettings();
    const c=f.controls.get('#set-start-with-windows');if(edited){c.checked=true;c.dispatchEvent({type:'change'});}
    resolve(!edited);await Promise.resolve();await Promise.resolve();assert.equal(c.checked,true);
    assert.equal(f.controls.get('#settings-save-status').dataset.state,edited?'dirty':'saved');
  }
});
test('enabling dock also re-enables its color mode, and custom color remains gated by dock',()=>{
  const f=openSettingsFixture(()=>{});f.context.openSettings();const dock=f.controls.get('#set-dock'),mode=f.controls.get('#set-dock-label-color-mode'),color=f.controls.get('#set-dock-label-color');
  dock.checked=false;dock.dispatchEvent({type:'change'});assert.equal(mode.disabled,true);assert.equal(color.disabled,true);
  dock.checked=true;dock.dispatchEvent({type:'change'});assert.equal(mode.disabled,false);assert.equal(color.disabled,true);
  mode.value='custom';mode.dispatchEvent({type:'change'});assert.equal(color.disabled,false);
});
test('new impossible zone is refused before runtime or disk state changes',async()=>{
  let writes=0;const f=openSettingsFixture(async()=>{writes++;});f.context.openSettings();
  const before=JSON.stringify(f.context.state);f.controls.get('#set-zone-left').value='45';f.controls.get('#set-zone-right').value='45';
  await f.controls.get('#set-save').onclick();assert.equal(writes,0);assert.equal(JSON.stringify(f.context.state),before);
  assert.match(f.controls.get('#settings-save-status').textContent,/mindestens zwei Rasterzellen/);
});
test('unrelated save does not resnap existing panel geometry',async()=>{
  const f=openSettingsFixture(async patch=>({settings:patch,themeName:patch.theme,theme:{},displays:[]}));
  Object.assign(f.context.state.settings,{gridSize:32,windowZoneEnabled:true,edgeZoneEnabled:false,windowZoneMargins:{left:18,right:18,top:8,bottom:8}});
  f.context.state.themeName='blade-rexx';f.context.openSettings();f.controls.get('#set-rain-font').value='18';await f.controls.get('#set-save').onclick();assert.equal(f.counters.snaps,0);assert.equal(f.counters.rebuilds,0);
});


test('global save preserves a theme draft and opens explicit theme save choice',async()=>{
 let writes=0,opened=0;
 const f=openSettingsFixture(async()=>{writes++;});f.context.openSettings();
 f.controls.get('#settings-save-status').dataset.themeDirty='true';
 f.controls.set('.theme-studio-in-settings [data-act="save"]',{click:()=>opened++});
 f.controls.get('#set-rain-font').value='18';
 await f.controls.get('#set-save').onclick();
 assert.equal(writes,0);assert.equal(opened,1);assert.deepEqual(f.closed,[]);
 assert.equal(f.controls.get('#set-rain-font').value,'18');
});
test('general and performance drafts use one write and both survive a failed attempt',async()=>{
 const policy=require('../src/renderer/performance-profile');const writes=[];let fail=true;
 const f=openSettingsFixture(async patch=>{writes.push(patch);if(fail)throw Error('disk full');return {settings:{...patch,displayPerformanceProfiles:{1:patch.performanceCommit.draft}},themeName:patch.theme,theme:{},displays:[]};});
 f.context.window.edexPerformanceProfile=policy;f.context.state.displayId=1;f.context.openSettings();let dirty=true;
 f.modal.__performanceManager={isDirty:()=>dirty,isSaving:()=>false,pendingCommit:()=>({draft:policy.modes.eco,expected:policy.defaults}),acceptCommitted:profile=>{assert.deepEqual(profile,policy.modes.eco);dirty=false;},commit:async()=>{throw Error('unexpected second write');}};
 f.controls.get('#set-rain-font').value='18';
 await f.controls.get('#set-save').onclick();assert.equal(writes.length,1);assert.equal(dirty,true);assert.deepEqual(f.closed,[]);
 assert.match(f.controls.get('#settings-save-status').textContent,/disk full/);assert.equal(f.controls.get('#set-rain-font').value,'18');
 fail=false;await f.controls.get('#set-save').onclick();assert.equal(writes.length,2);assert.equal(writes[1].rainFontSize,18);assert.deepEqual(writes[1].performanceCommit.draft,policy.modes.eco);assert.equal(dirty,false);assert.deepEqual(f.closed,[true]);
});
test('profile-only global save avoids unrelated general settings write',async()=>{
 let writes=0;const f=openSettingsFixture(async()=>{writes++;});f.context.openSettings();let dirty=true;
 f.modal.__performanceManager={isDirty:()=>dirty,commit:async()=>{dirty=false;return true;}};
 await f.controls.get('#set-save').onclick();assert.equal(writes,0);assert.deepEqual(f.closed,[true]);
});
test('German decimal rain speed is saved and malformed input is refused',async()=>{
 const writes=[];const f=openSettingsFixture(async patch=>{writes.push(patch);return {settings:patch,themeName:patch.theme,theme:{},displays:[]};});
 f.context.openSettings();f.controls.get('#set-rain-speed').value='1,5,4';await f.controls.get('#set-save').onclick();assert.equal(writes.length,0);assert.match(f.controls.get('#settings-save-status').textContent,/Geschwindigkeit/);
 f.controls.get('#set-rain-speed').value='1,5';await f.controls.get('#set-save').onclick();assert.equal(writes[0].rainSpeed,1.5);
});

test('Clean48 starts with six groups and one combined zones entry, expert mode retains all routes',()=>{
 const f=openSettingsFixture(()=>{});f.context.openSettings('edge-zone');
 const nav=f.created.find(e=>e.className==='settings-navigation');const mode=f.created.find(e=>e.className==='settings-clean-mode').children[0];
 const groupIds=nav.querySelectorAll('.settings-navigation-group').map(e=>e.dataset.category);
 assert.deepEqual(groupIds,['general','zones','modules','studio','system','presets']);
 const scale=nav.querySelector('[data-submenu="scale-zone"]'),edge=nav.querySelector('[data-submenu="edge-zone"]');
 assert.equal(f.modal.dataset.settingsMode,'standard');assert.equal(edge.hidden,true);assert.equal(scale.getAttribute('aria-current'),'true');
 mode.checked=true;mode.dispatchEvent({type:'change'});assert.equal(edge.hidden,false);edge.click();assert.equal(edge.getAttribute('aria-current'),'true');
 mode.checked=false;mode.dispatchEvent({type:'change'});assert.equal(edge.hidden,true);assert.equal(scale.getAttribute('aria-current'),'true');
});

 test('unchanged settings close without disk write or desktop rebuild', async () => {
  let writes = 0;
  const f = openSettingsFixture(async () => { writes++; throw new Error('must not save'); });
  f.context.openSettings();
  await f.controls.get('#set-save').onclick();
  assert.equal(writes, 0); assert.equal(f.counters.rebuilds, 0); assert.deepEqual(f.closed, [true]);
});

test('pre-commit layout preparation failure restores runtime and leaves the draft open',async()=>{
 let writes=0;const f=openSettingsFixture(async()=>{writes++;});f.context.openSettings();
 const before=JSON.stringify(f.context.state.settings);f.controls.get('#set-grid').value='48';f.context.syncDockLayout=()=>{throw Error('layout preparation failed');};
 await f.controls.get('#set-save').onclick();assert.equal(writes,0);assert.equal(JSON.stringify(f.context.state.settings),before);assert.deepEqual(f.closed,[]);assert.match(f.controls.get('#settings-save-status').textContent,/layout preparation failed/);
});
test('post-commit renderer failure is reported as an apply warning, not a failed save',async()=>{
 let writes=0;const f=openSettingsFixture(async patch=>{writes++;return {settings:patch,themeName:patch.theme,theme:{},displays:[]};});f.context.openSettings();f.controls.get('#set-rain-font').value='18';f.context.applyTheme=()=>{throw Error('renderer apply failed');};
 await f.controls.get('#set-save').onclick();assert.equal(writes,1);assert.deepEqual(f.closed,[true]);assert.match(f.messages.at(-1),/gespeichert.*Anzeigeaktualisierung fehlgeschlagen.*renderer apply failed/);
});
test('renderer dialogs use the HUD dialog instead of native browser boxes',()=>{
 const dir=path.join(root,'src');const offenders=[];
 const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){if(e.name!=='locales')walk(p);}else if(p.endsWith('.js')){fs.readFileSync(p,'utf8').split('\n').forEach((line,i)=>{if(/(^|[^\w.)])(window\.|root\.)?(confirm|alert|prompt)\(/.test(line))offenders.push(`${path.relative(root,p)}:${i+1}`);});}}};
 walk(dir);assert.deepEqual(offenders,[]);
 assert.match(renderer,/window\.edexDialog = \{[\s\S]*?confirm:[\s\S]*?alert:[\s\S]*?cancelLabel: null/);
});

test("action search ranks titles ahead of keywords and handles accents and multiple words", () => {
  const source = require("node:fs").readFileSync(require.resolve("../src/renderer.js"), "utf8");
  const start = source.indexOf("function actionPaletteRank(");
  const end = source.indexOf("\nfunction openActionPalette(", start);
  const context = {};
  require("node:vm").runInNewContext(source.slice(start, end), context);
  const rows = [
    { title: "Windows-Styling", keywords: "Startmenü" },
    { title: "Startmenü Vorschau" },
    { title: "Systemdiagnose" }
  ];
  assert.deepEqual(Array.from(context.actionPaletteRank(rows, "startmenu"), row => row.title),
    ["Startmenü Vorschau", "Windows-Styling"]);
  assert.deepEqual(Array.from(context.actionPaletteRank(rows, "startmenu vorschau"), row => row.title),
    ["Startmenü Vorschau"]);
});
