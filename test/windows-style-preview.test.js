"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { normalize, createModel } = require("../src/windows-style-preview");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Windows preview normalizes untrusted accent / mode inputs and never evaluates CSS code", () => {
  const state = normalize({ accent: "red; background:url(bad)", taskbarAlignment: "right", taskbarSize: "giant", appsDarkMode: "false" });
  assert.equal(state.accent, "#0078d4");
  assert.equal(state.taskbarAlignment, "center");
  assert.equal(state.taskbarSize, "medium");
  assert.equal(state.appsDarkMode, true);
  assert.equal(normalize({ accent: "#ABCDEF", systemDarkMode: false }).accent, "#abcdef");
});

test("Windows simulation has independent, reversible draft / before-after without touching eDEX", () => {
  const input = { accent: "#ff0011", appsDarkMode: true, startTaskbarAccent: false };
  const model = createModel(input);
  assert.deepEqual(model.baseline(), model.draft());
  assert.equal(model.set("accent", "#00fe11"), true);
  assert.equal(model.set("startTaskbarAccent", true), true);
  assert.equal(model.isDirty(), true);
  assert.equal(model.displayed().accent, "#00fe11");
  assert.equal(model.toggleCompare(), true);
  assert.equal(model.displayed().accent, "#ff0011");
  assert.equal(model.draft().accent, "#00fe11", "compare must never discard edits");
  model.toggleCompare();
  assert.equal(model.displayed().startTaskbarAccent, true);
  model.reset();
  assert.equal(model.isDirty(), false);
  assert.equal(model.displayed().accent, "#ff0011");
});

test("Windows color manager updates unchanged preview fields but retains intentionally modified draft", () => {
  const model = createModel({ appsDarkMode: false, windowTitleAccent: false, transparencyEffects: false });
  assert.equal(model.set("appsDarkMode", true), true);
  model.updateApplied({ appsDarkMode: false, windowTitleAccent: true, transparencyEffects: true });
  assert.equal(model.baseline().appsDarkMode, false);
  assert.equal(model.draft().appsDarkMode, true, "independent draft must survive manager update");
  assert.equal(model.draft().windowTitleAccent, true, "untouched draft follows manager state");
  assert.equal(model.draft().transparencyEffects, true);
});

test("Preview model rejects invalid hex and returns defensive copies", () => {
  const model = createModel({ accent: "#123456" });
  assert.equal(model.set("accent", "#fffffff"), false);
  assert.equal(model.set("accent", "var(--oops)"), false);
  assert.equal(model.set("random", true), false);
  assert.equal(model.draft().accent, "#123456");
  model.draft().accent = "#999999";
  assert.equal(model.draft().accent, "#123456");
  model.setBaseline({ accent: "#112233", appsDarkMode: true }, { preserveDraft: true });
  assert.equal(model.draft().accent, "#112233");
});

test("Both embedded and standalone Windows preview scripts load before theme-studio", () => {
  for (const page of ["src/index.html", "src/theme-studio.html"]) {
    assert.match(read(page), /<script src="windows-style-preview\.js"><\/script>[\s\S]*<script src="theme-studio\.js"><\/script>/);
  }
  const studio = read("src/theme-studio.js");
  assert.match(studio, /createPage\("windowsPreview"/);
  assert.match(studio, /BockisWindowsStylePreview\?\.mount\(windowsPreviewHost/);
  assert.match(studio, /"windows-preview": "windowsPreview"/);
  assert.match(read("src/renderer.js"), /id: "windows-style"[\s\S]*anchor: "windows-style-overview"/);
});

test("The Windows simulation is separate from native Windows theme actions", () => {
  const source = read("src/windows-style-preview.js");
  assert.doesNotMatch(source, /applyWindowsTheme|themeStudioPreview|\.saveSettings\(|ipcRenderer|reg\.exe|powershell/i);
  assert.match(source, /data-win-board/);
  assert.match(source, /data-win-feature="startTaskbarAccent"/);
  assert.match(source, /data-win-feature="windowTitleAccent"/);
  assert.match(source, /data-win-feature="taskbarAlignment"/);
  assert.match(source, /win-preview-explorer/);
  assert.match(source, /win-preview-settings/);
  assert.match(source, /win-preview-taskbar/);
});

test("English, German and Traditional Chinese expose all Windows preview labels", () => {
  const langs = ["en", "de", "zh-Hant"].map((locale) => JSON.parse(read(`src/locales/${locale}.json`)));
  const keys = Object.keys(langs[0]).filter((key) => key.startsWith("studio.winPreview.") || ["settings.nav.windowsPreview", "studio.page.windowsPreview", "studio.edexPreview.preview", "studio.edexPreview.live"].includes(key));
  assert.ok(keys.length >= 38, "expected full Win11 preview localized controls");
  for (const lang of langs) for (const key of keys) assert.ok(lang[key]?.trim(), key);
});
