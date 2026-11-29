"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { ALLOWED_IDS, validateSelection, provisionSelected } = require("../lib/windhawk-mod-manager");
const { createWindhawkBetaCli } = require("../lib/windhawk-color-sync");

const known = ALLOWED_IDS[0];
const other = ALLOWED_IDS[1];

function adapterFactory(initial = {}) {
  const states = new Map(Object.entries(initial));
  const called = [];
  const adapter = {
    async inspect(id) { called.push(["inspect", id]); return states.get(id) || { id, installed: false, enabled: false, scopeActive: false, compatible: false }; },
    async install(id) { called.push(["install", id]); states.set(id, { id, installed: true, enabled: false, scopeActive: false, compatible: true, version: "1.11.2", ready: false }); },
    async enableUserScope(id) { called.push(["scope", id]); const s = states.get(id); states.set(id, { ...s, scopeActive: true, ready: s.enabled }); },
    async enableMod(id) { called.push(["enable", id]); const s = states.get(id); states.set(id, { ...s, enabled: true, ready: s.scopeActive }); }
  };
  return { states, called, adapter };
}

test("provision requires explicit consent and exact allowlisted IDs", async () => {
  const { adapter, called } = adapterFactory();
  assert.throws(() => validateSelection([known, known]), /gültiges/);
  assert.throws(() => validateSelection(["unknown"]), /gültiges/);
  assert.throws(() => validateSelection([]), /gültiges/);
  assert.deepEqual(validateSelection([known]), [known]);
  await assert.rejects(provisionSelected({ ids: [known], confirmed: false, adapter }), /Zustimmung/);
  assert.deepEqual(called, []);
});

test("only selected missing mod is installed through verified facade", async () => {
  const { adapter, called } = adapterFactory();
  const result = await provisionSelected({ ids: [known], confirmed: true, adapter });
  assert.equal(result.ok, true);
  assert.deepEqual(called.filter(([action]) => action !== "inspect"), [["install", known], ["scope", known], ["enable", known]]);
  assert.equal(called.some((entry) => entry.includes(other)), false);
});

test("already ready mod is left unchanged; disabled existing mod is not reinstalled", async () => {
  const ready = { id: known, installed: true, enabled: true, scopeActive: true, compatible: true, ready: true };
  const disabled = { id: other, installed: true, enabled: false, scopeActive: true, compatible: true, ready: false };
  const { adapter, called } = adapterFactory({ [known]: ready, [other]: disabled });
  const result = await provisionSelected({ ids: [known, other], confirmed: true, adapter });
  assert.equal(result.ok, true);
  assert.deepEqual(called.filter(([action]) => action !== "inspect"), [["enable", other]]);
});

test("unsupported installed mod is not overwritten or upgraded", async () => {
  const outdated = { id: known, installed: true, enabled: true, scopeActive: true, compatible: false, version: "1.0.0", ready: false };
  const { adapter, called } = adapterFactory({ [known]: outdated });
  const result = await provisionSelected({ ids: [known], confirmed: true, adapter });
  assert.equal(result.ok, false);
  assert.match(result.failures[0].error, /nicht unterstützt/);
  assert.deepEqual(called.filter(([action]) => action !== "inspect"), []);
});

test("official beta adapter inspects absent mods without throwing on CLI exit code 4", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-windhawk-manager-"));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  fs.writeFileSync(path.join(dir, "windhawk-cli.exe"), "mock");
  fs.writeFileSync(path.join(dir, "windhawk.ini"), "[Windhawk]");
  const calls = [];
  const run = async (exe, args) => {
    calls.push(args);
    if (args.includes("--version")) return "windhawk-cli 2.0.0-beta.1";
    if (args.includes("show")) { const err = new Error("mod not installed"); err.exitCode = 4; throw err; }
    throw new Error("unexpected command");
  };
  const adapter = await createWindhawkBetaCli({ executableExists: true, installLocation: dir }, { run });
  assert.equal((await adapter.inspect(known)).installed, false);
  assert.ok(calls.some((args) => args.includes("show")));
});

test("installer no longer blocks when Windhawk is unselected", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "build", "tron_bootstrap.cs"), "utf8");
  assert.doesNotMatch(source, /Windhawk is required; silent setup/);
  assert.doesNotMatch(source, /Bitte bestätige die Komponente oder brich das Setup ab/);
  assert.match(source, /choice.Windhawk = false;/);
  const nsis = fs.readFileSync(path.join(__dirname, "..", "build", "installer.nsh"), "utf8");
  assert.doesNotMatch(nsis, /Abort "Windhawk is required/);
  assert.match(nsis, /Explicit opt-out/);
});

test("renderer exposes a selectable manager and uses confirmed IPC", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "src", "theme-studio.js"), "utf8");
  const preload = fs.readFileSync(path.join(__dirname, "..", "preload.js"), "utf8");
  assert.match(src, /data-id="windhawk-manager-list"/);
  assert.match(src, /data-act="windhawk-manager-setup"/);
  assert.match(src, /themeStudioWindhawkProvision\(selected, true\)/);
  assert.match(preload, /theme-studio-windhawk-provision/);
});


test("CLI installs repository modules disabled before activating private user scope", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-windhawk-cli-safety-"));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  fs.writeFileSync(path.join(dir, "windhawk-cli.exe"), "mock");
  fs.writeFileSync(path.join(dir, "windhawk.ini"), "[Windhawk]");
  const calls = [];
  const run = async (exe, args) => {
    calls.push(args);
    if (args.includes("--version")) return "windhawk-cli 2.0.0-beta.1";
    return JSON.stringify({ schemaVersion: 1, success: true, data: { id: known } });
  };
  const adapter = await createWindhawkBetaCli({ executableExists: true, installLocation: dir }, { run });
  await adapter.install(known);
  await adapter.enableUserScope(known);
  await adapter.enableMod(known);
  const invocations = calls.filter((args) => !args.includes("--version"));
  assert.deepEqual(invocations.map((args) => args.slice(args.indexOf("mod") - (args.includes("--yes") ? 1 : 0))), [
    ["mod", "install", known, "--disabled"],
    ["--yes", "mod", "user-config", "enable", known],
    ["mod", "enable", known]
  ]);
});
