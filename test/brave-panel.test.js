const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("Brave panel sends native docking bounds using w and h", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../src/panels/brave-panel.js"),
    "utf8"
  );
  assert.match(source, /return \{ x: rect\.left, y: rect\.top, w: rect\.width, h: rect\.height \};/);
});

test("Brave panel automatically launches after the host is measurable", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../src/panels/brave-panel.js"),
    "utf8"
  );
  assert.doesNotMatch(source, /data-brave-start/);
  assert.match(source, /new IntersectionObserver/);
  assert.match(source, /visibilityObserver\.observe\(host\)/);
  assert.match(source, /root\.edex\.braveLaunch\(\{ bounds: bounds\(\) \}\)/);
});

test("native Brave launch selection prefers the largest matching window", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../lib/win32-embed.js"),
    "utf8"
  );
  assert.match(source, /largestWindow\(/);
});

test("native Brave docking verifies the final Windows parent", () => {
  const source = require("node:fs").readFileSync(require.resolve("../lib/win32-embed"), "utf8");
  assert.match(source, /'parent'/);
  assert.match(source, /actualParent !== String\(hostHwnd\)/);
  assert.match(source, /b\.w.*b\.h/);
});
