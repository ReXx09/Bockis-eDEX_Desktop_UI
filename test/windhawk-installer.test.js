"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const nsis = fs.readFileSync(path.join(root, "build", "installer.nsh"), "utf8");
const runner = fs.readFileSync(path.join(root, "build", "windhawk-runner.ps1"), "utf8");

test("Windhawk setup is bounded so it cannot block the BOCKIS installer indefinitely", () => {
  assert.match(nsis, /windhawk-runner\.ps1/);
  assert.match(nsis, /ExecutionPolicy Bypass/);
  assert.doesNotMatch(nsis, /ExecWait '\\"\$PLUGINSDIR\\\\Windhawk-Setup\.exe\\"/);
  assert.match(runner, /WaitForExit\(120000\)/);
  assert.match(runner, /exit 1460/);
});
