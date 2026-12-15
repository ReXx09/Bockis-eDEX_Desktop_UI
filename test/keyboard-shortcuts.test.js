"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const keys = require("../src/renderer/keyboard-shortcuts");
const store = require("../lib/settings-store");

test("custom shortcuts persist across unrelated changes and restart", t => {
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"bockis-keys-"));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const map = {F9:"settings","Ctrl+Shift+D":"panel:discord"};
  store.saveSettings(dir,{keyboardShortcuts:map});
  store.saveSettings(dir,{});
  assert.deepEqual(store.loadSettings(dir).keyboardShortcuts,map);
  const event = {key:"d",ctrlKey:true,shiftKey:true};
  assert.equal(keys.resolve(event,map),"panel:discord");
  assert.equal(keys.resolve({...event,target:{closest:()=>true}},map),undefined);
  assert.equal(keys.resolve({...event,altKey:true},map),undefined);
});
test("settings remain reachable and reserved keys are rejected", () => {
  assert.throws(()=>keys.validate({F9:"files"}));
  assert.throws(()=>keys.validate({...keys.defaults,"Alt+F4":"files"}));
  assert.deepEqual(keys.load(null),keys.defaults);
});
