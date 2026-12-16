"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const embed = fs.readFileSync(path.join(root, "lib", "win32-embed.js"), "utf8");
const search = fs.readFileSync(path.join(root, "lib", "file-search.js"), "utf8");
const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

test("duration-audit remediation reuses a native worker for taskbar state", () => {
  assert.match(embed, /TaskbarState\(\)/);
  assert.match(embed, /await taskbarSampler\.read\(\)/);
  assert.match(renderer, /setInterval\(refresh, 2000\)/);
});

test("failed foreign-window docking restores the original native window state", () => {
  const dockStart = embed.indexOf("public static string Dock(");
  const dockEnd = embed.indexOf("public static string DockOwned(", dockStart);
  const dock = embed.slice(dockStart, dockEnd);
  const rollback = dock.slice(dock.indexOf("if (!ok)"));
  assert.match(rollback, /SetParent\(child, IntPtr\.Zero\)/);
  assert.match(rollback, /PutStyle\(child, GWL_STYLE, style\)/);
  assert.match(rollback, /SetWindowLongPtr\(child, GWLP_HWNDPARENT, owner\)/);
  assert.match(rollback, /originalBounds\.Left[\s\S]*originalBounds\.Top/);
  assert.match(embed, /windowPid != expectedPid/);
  assert.match(embed, /expectedPid: targetWindow\.pid/);
});

test("Everything-backed search avoids duplicating the local-drive index", () => {
  assert.match(search, /if \(includeLocal && !findEverythingCli\(\)\)/);
  assert.match(search, /String\(entry\.nameLower \|\| entry\.name\)\.toLowerCase\(\)/);
  assert.match(search, /String\(entry\.pathLower \|\| entry\.path\)\.toLowerCase\(\)/);
});

test("enabling live taskbar integration restores a visible primary Task Dock", () => {
  assert.match(renderer, /function ensureLiveTaskDockVisible\(\)/);
  assert.match(renderer, /if \(enabled\) ensureLiveTaskDockVisible\(\)/);
  assert.match(renderer, /if \(taskbarIntegrationEnabled && state\.primary\) ensureLiveTaskDockVisible\(\)/);
});
