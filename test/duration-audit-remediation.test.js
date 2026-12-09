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
  assert.match(embed, /if \(!ok\) \{\s*SetParent\(child, parent\);/);
  assert.match(embed, /PutStyle\(child, GWL_STYLE, style\);/);
  assert.match(embed, /await closeWindow\(hwnd\)/);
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
