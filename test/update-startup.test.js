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
});
