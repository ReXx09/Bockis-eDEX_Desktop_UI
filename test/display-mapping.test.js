"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const mapping = require("../lib/display-mapping");
const presets = require("../src/renderer/preset-model");
const { presetOverview } = require("../src/renderer/settings-layout-preview");
const { loadSettings, saveSettings, backupPresetState } = require("../lib/settings-store");
const { releasePatch } = require("../lib/release-onboarding");

function directory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-monitors-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const screen = (id, index, x, width = 1920, scale = 1) => ({
  id, index, primary: x === 0, bounds: { x, y: 0, width, height: 1080 },
  physicalSize: { width: width * scale, height: 1080 * scale }
});
function layout(display, gx) {
  return {
    displayIndex: display.index, presetViewport: { ...display.physicalSize, grid: 24 },
    layout: { clock: { gx, gy: 2, gw: 6, gh: 4 } }
  };
}

test("capture includes only connected screens, their current profiles and the caller's fresh layout", () => {
  const a = screen(9, 0, 0), b = screen(5, 1, 1920, 1440, 1.5);
  const current = {
    displayLayouts: { 1: layout(a, 1), 9: layout(a, 3), 5: layout(b, 5) },
    displayLayoutSettings: { 1: { gridSize: 13 }, 9: { gridSize: 24 }, 5: { gridSize: 32 } },
    displayWallpapers: { 1: "obsolete", 5: "secondary" }
  };
  const saved = presets.capture(current, "Desk", 9, { ...layout(a, 8), layoutRevision: 7 }, [a, b]);
  assert.deepEqual(Object.keys(saved.displayLayouts), ["5", "9"]);
  assert.deepEqual(Object.keys(saved.settings.displayLayoutSettings), ["5", "9"]);
  assert.deepEqual(saved.settings.displayWallpapers, { 5: "secondary" });
  assert.equal(saved.displayLayouts[9].layout.clock.gx, 8);
  assert.equal(saved.layout.layoutRevision, undefined);
  assert.deepEqual(saved.displayLayouts[5].displayBounds, b.bounds);
  assert.equal(current.displayLayouts[9].layout.clock.gx, 3);
  assert.equal(current.displayLayouts[5].displayBounds, undefined);
});

test("reboot, update selection and preview agree after all IDs and monitor order change", t => {
  const dir = directory(t);
  const a = screen(10, 0, 0), b = screen(11, 1, -1920), c = screen(12, 2, 1920, 1440, 1.5);
  const displays = [screen(50, 0, -1920), screen(51, 1, 1920, 1440, 1.5), screen(52, 2, 0)];
  for (const display of [a, b, c]) {
    saveSettings(dir, { displayLayoutPatch: { displayId: display.id, display, layout: layout(display, display.id) } });
  }
  const current = saveSettings(dir, {
    presetLayoutRevision: 4, displayLayoutSettings: { 12: { gridSize: 32 } },
    firstRun: { completed: true }, releaseOnboarding: { version: "1.0.0" }
  });
  const saved = presets.capture(current, "Desk", 10, layout(a, 10), [a, b, c]);
  const stored = saveSettings(dir, { presets: [saved] });
  const original = structuredClone(stored.presets);
  const patch = mapping.workingPatch(stored, displays, dir);
  backupPresetState(dir, "displays");
  saveSettings(dir, patch, { replaceDisplayLayouts: true });
  const booted = loadSettings(dir);
  assert.deepEqual(booted.presets, original);
  assert.equal(booted.presetLayoutRevision, 4);
  assert.equal(mapping.workingPatch(booted, displays, dir), null);
  const reloaded = presets.apply(booted, saved, 52, displays, dir);
  const updated = releasePatch(booted, "1.0.1", { kind: "user", name: saved.name }, 52, displays, dir);
  for (const result of [booted, reloaded, updated]) {
    assert.deepEqual(Object.keys(result.displayLayouts), ["50", "51", "52"]);
    assert.deepEqual(displays.map(d => result.displayLayouts[d.id].layout.clock.gx), [11, 12, 10]);
    assert.deepEqual(displays.map(d => result.displayLayouts[d.id].displayIndex), [0, 1, 2]);
    assert.equal(result.displayLayoutSettings[51].gridSize, 32);
  }
  const state = { displayId: 52, displays, bootstrap: { presetDisplaySources: presets.previewSources([saved], displays, dir) } };
  const rows = presetOverview({ preset: saved, state, workspace: a.physicalSize, currentGrid: 24 });
  assert.deepEqual(rows.map(row => row.id), ["50", "51", "52"]);
  assert.ok(rows.every(row => row.hasSaved));
  assert.deepEqual(saved, original[0]);
});

test("legacy duplicate IDs use the last documented fit before capture across log rotation", t => {
  const dir = directory(t);
  const display = screen(50, 0, 0);
  const fit = (id, day) => JSON.stringify({
    event: "console.log", time: "2025-01-0" + day + "T01:00:00Z",
    message: "[edex] fit display=" + id + " 0,0 1920x1080"
  });
  fs.mkdirSync(path.join(dir, "logs"));
  const file = path.join(dir, "logs", "edex-ui.log");
  fs.writeFileSync(file + ".1", [fit(1, 1), fit(90, 2), fit(99, 1)].join("\n"));
  fs.writeFileSync(file, "bad record\n" + fit(1, 4));
  const saved = {
    name: "Old", createdAt: "2025-01-03T02:00:00Z", layout: layout(display, 7),
    settings: { displayLayoutSettings: { 90: { gridSize: 45 } }, displayWallpapers: { 90: "sky" } },
    displayLayouts: { 1: layout(display, 0), 90: layout(display, 7), 99: layout(display, 3) }
  };
  const result = presets.apply({}, saved, 50, [display], dir);
  assert.equal(result.displayLayouts[50].layout.clock.gx, 7);
  assert.equal(result.displayLayoutSettings[50].gridSize, 45);
  assert.equal(result.displayWallpapers[50], "sky");
  assert.equal(saved.displayLayouts[50], undefined);
});

test("unambiguous legacy viewport recovers a revision without logs, unrelated IDs stay untouched", () => {
  const a = screen(2, 0, 0), b = screen(4, 1, 1920, 1280, 1.5);
  const current = { presetLayoutRevision: 2, displayLayouts: { 2: layout(a, 1), 9: layout(b, 3) },
    displayPerformanceProfiles: { 9: { mode: "eco" } }, displayWallpapers: { 9: "blue" } };
  const patch = mapping.workingPatch(current, [a, b]);
  assert.equal(patch.displayLayouts[4].layout.clock.gx, 3);
  assert.equal(patch.displayLayouts[2].layout.clock.gx, 1);
  assert.equal(patch.displayPerformanceProfiles[4].mode, "eco");
  assert.equal(patch.displayWallpapers[4], "blue");
  assert.equal(current.displayWallpapers[9], "blue");
});

test("duplicate legacy entries and identical unassigned screens never select by key order or reuse one layout", () => {
  const a = screen(20, 0, 0), b = screen(21, 1, -1920);
  const old = { 1: layout(a, 1), 2: layout(a, 2) };
  assert.deepEqual(mapping.displaySources(old, [a]), {});
  assert.deepEqual(mapping.displaySources({ 1: old[1] }, [a, b]), {});
  assert.deepEqual(mapping.displaySources({ 20: old[1] }, [a, b]), {});
  assert.throws(() => presets.apply({}, { name: "Ambiguous", settings: {}, layout: old[1], displayLayouts: old },
    20, [a]), /nicht eindeutig/);
  const legacy = { displayLayouts: { 1: { displayIndex: 0, layout: {} } } };
  assert.ok(mapping.workingPatch(legacy, [a]).displayLayouts[20]);
  assert.equal(mapping.workingPatch({ ...legacy, presetLayoutRevision: 1 }, [a]), null);
});

test("partial matches fail closed on competing layouts, and preserve a genuinely additional screen", () => {
  const a = screen(5, 0, 0), b = screen(6, 1, -1920), c = screen(7, 2, 1920, 1280);
  const old = layout(b, 10);
  const preset = { name: "Old", layout: layout(a, 2), settings: { displayWallpapers: { 5: "blue" } },
    displayLayouts: { 5: layout(a, 2), 8: old, 9: layout(b, 6) } };
  const current = { displayLayouts: { 6: layout(b, 7), 7: layout(c, 9) }, displayWallpapers: { 7: "green" } };
  assert.throws(() => presets.apply(current, preset, 5, [a, b]), /nicht eindeutig/);
  const patch = presets.apply(current, preset, 5, [a, c]);
  assert.deepEqual(patch.displayLayouts[7], current.displayLayouts[7]);
  assert.equal(patch.displayWallpapers[7], "green");
  assert.equal(patch.displayLayouts[5].layout.clock.gx, 2);
});

test("an old ID for an already matched screen is not reassigned to a new one of the same size", () => {
  const a = screen(5, 0, 0), b = screen(6, 1, -1920);
  const layouts = { 5: layout(a, 3), 9: mapping.forDisplay(layout(a, 7), a) };
  assert.deepEqual(mapping.displaySources(layouts, [a, b]), {});
});

test("fractional DPI tolerates a one-pixel viewport rounding difference without masking resolution changes", () => {
  const d = { ...screen(61, 0, 0, 2561, 1.5), scaleFactor: 1.5 };
  d.physicalSize.width = Math.round(d.physicalSize.width);
  const old = layout(d, 1);
  old.presetViewport.width++;
  const saved = { name: "DPI", layout: old, settings: {}, displayLayouts: { 3: old } };
  const state = { displayId: 61, displays: [d], bootstrap: { presetDisplaySources: presets.previewSources([saved], [d]) } };
  assert.deepEqual(state.bootstrap.presetDisplaySources[0].sources, { 61: "3" });
  const preview = () => presetOverview({ preset: saved, state, workspace: d.physicalSize, currentGrid: 24 })[0];
  assert.equal(preview().sizeChanged, false);
  assert.deepEqual(mapping.displaySources(saved.displayLayouts, [{ ...d, scaleFactor: 1 }]), {});
  old.presetViewport.width++;
  assert.equal(preview().sizeChanged, true);
  assert.deepEqual(mapping.displaySources(saved.displayLayouts, [d]), {});
});
