"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createAwakeManager } = require("../lib/awake-manager");

function fakeBlocker() {
  const active = new Set();
  let next = 1;
  return {
    start(type) { const id = next++; active.add(id); this.types.set(id, type); return id; },
    stop(id) { active.delete(id); },
    isStarted(id) { return active.has(id); },
    types: new Map()
  };
}

test("AWAKE starts and stops the requested power mode", () => {
  const blocker = fakeBlocker();
  const manager = createAwakeManager({ powerSaveBlocker: blocker });
  assert.equal(manager.set("system", 0).active, true);
  assert.equal(blocker.types.get(1), "prevent-app-suspension");
  assert.equal(manager.set("display", 0).mode, "display");
  assert.equal(blocker.types.get(2), "prevent-display-sleep");
  assert.equal(manager.set("off", 0).active, false);
  manager.close();
});

test("AWAKE rejects unsupported modes and durations", () => {
  const blocker = fakeBlocker();
  const manager = createAwakeManager({ powerSaveBlocker: blocker });
  assert.throws(() => manager.set("invalid", 0), /Unbekannter/);
  assert.throws(() => manager.set("system", 123), /Ungültige/);
  manager.close();
});
