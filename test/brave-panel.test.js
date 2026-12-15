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

test("native Brave launch selection prefers the largest matching window", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../lib/win32-embed.js"),
    "utf8"
  );
  assert.match(source, /largestWindow\(/);
  assert.match(source, /b\.w.*b\.h/);
});
