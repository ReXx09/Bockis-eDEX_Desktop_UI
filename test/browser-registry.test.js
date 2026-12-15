const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const registry = require("../lib/browser-registry");

test("browser registry exposes fixed Chromium profiles and official installers", () => {
  const browsers = registry.listBrowsers({
    LOCALAPPDATA: "C:\\Users\\Test\\AppData\\Local",
    PROGRAMFILES: "C:\\Program Files",
    "PROGRAMFILES(X86)": "C:\\Program Files (x86)"
  });
  assert.deepEqual(browsers.map(browser => browser.id), ["brave", "edge", "chrome", "vivaldi", "opera"]);
  for (const browser of browsers) {
    assert.match(browser.installUrl, /^https:\/\/[a-z0-9.-]+\/.*$/i);
    assert.match(browser.processName, /\.exe$/i);
    assert.equal(registry.profilePath("C:\\Users\\Test\\AppData\\Roaming\\Bockis", browser.id),
      path.join("C:\\Users\\Test\\AppData\\Roaming\\Bockis", `${browser.id}-panel-profile`));
  }
});

test("browser selection never accepts arbitrary executable paths", () => {
  assert.throws(() => registry.resolveBrowser("C:\\Windows\\System32\\cmd.exe"), /Unbekannter Browser/);
  const source = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  assert.match(source, /browserRegistry\.resolveBrowser\(payload\.id\)/);
  assert.match(source, /Browser darf nur eine freigegebene YouTube-Adresse öffnen/);
});
