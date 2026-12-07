const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("startup update results remain available after the renderer boot sequence", () => {
  const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
  const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
  const renderer = fs.readFileSync(path.join(root, "src", "renderer.js"), "utf8");

  assert.match(main, /ipcMain\.handle\("get-update-result",/);
  assert.match(main, /return lastUpdateResult;/);
  assert.match(preload, /getUpdateResult: \(\) => ipcRenderer\.invoke\("get-update-result"\)/);
  assert.match(renderer, /window\.edex\.getUpdateResult\?\.\(\)/);
  assert.match(renderer, /if \(result\.updateAvailable\) handleUpdateAvailable\(result\)/);
  assert.match(renderer, /data-boot-update/);
  assert.match(renderer, /window\.edex\?\.checkForUpdates\?\.\(\)/);
  assert.match(main, /broadcast\("update-check-progress", \{ phase: "connecting", percent: 10/);
  assert.match(main, /phase: "verifying", percent: 75/);
  assert.match(preload, /onUpdateCheckProgress: \(fn\) =>/);
  assert.match(renderer, /data-boot-update-fill/);
  assert.match(renderer, /setUpdateProgress/);
  assert.match(renderer, /data-boot-update-install/);
  assert.match(renderer, /data-boot-update-later/);
  assert.match(renderer, /UPDATE DOWNLOAD/);
  assert.match(renderer, /INSTALLER STARTING \/\/ BOCKIS WILL RESTART/);
  assert.match(renderer, /Keep the live update controls above the final screen/);
  assert.match(renderer, /30 \* 1000/);
  assert.match(renderer, /event\.key !== "Escape"/);
  assert.match(renderer, /if \(fast\) \{\s*bootScreen\.remove\(\);\s*return;/);
  assert.match(renderer, /bootText\("install",/);
});
