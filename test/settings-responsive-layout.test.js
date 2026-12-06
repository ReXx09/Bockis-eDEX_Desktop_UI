'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const renderer = fs.readFileSync(path.join(root, 'src/renderer.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/organizer.css'), 'utf8');
const studio = fs.readFileSync(path.join(root, 'src/theme-studio.js'), 'utf8');
test('settings navigation keeps the embedded preview behind the header and library actions', () => {
  assert.doesNotMatch(renderer, /id: "studio-preview"/);
  assert.match(studio, /data-act="toggle-studio-preview"/);
  const start = studio.indexOf('if (action === "toggle-studio-preview") {');
  const end = studio.indexOf('if (action === "show-windows-preview")', start);
  assert.ok(start >= 0 && end > start);
  const root = { dataset: { previewOpen: "false" } };
  const toggle = new Function('action', 'root', 'setStudioPreviewOpen', studio.slice(start, end));
  const setOpen = (open) => { root.dataset.previewOpen = String(open); };
  toggle("toggle-studio-preview", root, setOpen);
  assert.equal(root.dataset.previewOpen, "true");
  toggle("toggle-studio-preview", root, setOpen);
  assert.equal(root.dataset.previewOpen, "false");
});
test('settings window overrides 760px default modal width for large studio', () => {
  assert.match(renderer, /placeCentered\(modal, \{ width: Math\.min\(1420, window\.innerWidth \* 0\.94\) \}\);/);
});
test('settings view constrains embedded studio based on actual content width', () => {
  assert.match(css, /container-name: settings-detail;/);
  assert.match(css, /@container settings-detail \(max-width: 760px\)/);
  assert.match(css, /\.theme-studio-in-settings \.studio-layout\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
});
test('settings window leaves room for the Windows taskbar', () => {
  assert.match(css, /\.modal_popup\.settings-modal \{[\s\S]*?height: min\(46rem, calc\(100vh - 4rem\)\);[\s\S]*?max-height: calc\(100vh - 4rem\) !important;/);
  assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*?height: calc\(100vh - 3rem\);[\s\S]*?max-height: calc\(100vh - 3rem\) !important;/);
});
test('settings window keeps a fixed size and disables manual resizing', () => {
  assert.match(css, /\.modal_popup\.settings-modal \{[\s\S]*?min-height: min\(46rem, calc\(100vh - 4rem\)\);[\s\S]*?resize: none;/);
  assert.match(css, /\.modal_popup\.settings-modal \{[\s\S]*?width: min\(88\.75rem, 96vw\);/);
});
test('settings window exposes persistent width and height controls', () => {
  assert.match(renderer, /id="set-settings-width"[^>]+min="760"[^>]+max="1600"/);
  assert.match(renderer, /id="set-settings-height"[^>]+min="480"[^>]+max="900"/);
  assert.match(renderer, /settingsModalWidth/);
  assert.match(renderer, /id="set-preview-width"[^>]+min="360"[^>]+max="900"/);
  assert.match(renderer, /id="set-preview-height"[^>]+min="360"[^>]+max="1000"/);
  assert.match(renderer, /previewModalWidth/);
  assert.match(renderer, /previewModalHeight/);
});

test('standalone drawer remains separate from the size-controlled central Settings preview', () => {
  const previewCss = fs.readFileSync(path.join(root, 'src', 'theme-studio.css'), 'utf8');
  assert.match(previewCss, /\.studio-preview-drawer\{[\s\S]*?width:520px;height:720px;[\s\S]*?max-height:calc\(100vh - 32px\)/);
  assert.doesNotMatch(studio, /syncExternalPreviewPosition/);
  assert.match(css, /--settings-preview-width/);
  assert.match(css, /--settings-preview-height/);
  assert.match(renderer, /settingsModalHeight/);
});
test('panel design submenu actually opens panel design instead of desktop tab', () => {
  assert.match(renderer, /id: "studio-panels"[^\n]*section: "edex", anchor: "panel-design"/);
  assert.match(studio, /data-studio-anchor="panel-design"/);
});
test('general settings save explicitly distinguishes theme-studio save', () => {
  assert.match(renderer, /id="set-save"[^>]*>Einstellungen speichern<\/button>/);
});
