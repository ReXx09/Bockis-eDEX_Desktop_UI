"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const format = require("../lib/feature-bundle-format");
const { createStore } = require("../lib/feature-bundle-store");
const { build } = require("../scripts/build-feature-bundle");

const sha = value => crypto.createHash("sha256").update(value).digest("hex");

function bundle(integration) {
  return {
    format: 1,
    id: "discord",
    name: "Discord Integration",
    version: "1.0.0",
    feature: "discord",
    description: "Discord panel and optional Touch Portal actions.",
    contentPacks: [{
      id: "discord-theme",
      type: "themes",
      version: "1.0.0",
      sha256: "a".repeat(64),
      file: "discord-theme.bockis-pack"
    }],
    integrations: integration ? [integration] : []
  };
}

test("feature bundle format accepts declarative feature references", () => {
  const raw = bundle();
  const parsed = format.decode(Buffer.from(JSON.stringify(raw)));
  assert.equal(parsed.data.feature, "discord");
  assert.equal(parsed.data.contentPacks[0].file, "discord-theme.bockis-pack");
});

test("feature bundle format rejects executable fields and automatic integrations", () => {
  const raw = bundle();
  raw.script = "require('child_process')";
  assert.throws(() => format.decode(Buffer.from(JSON.stringify(raw))), /Datenfeld/);
  const invalidIntegration = bundle();
  const bytes = Buffer.from("safe touch portal");
  invalidIntegration.integrations = [{
    id: "discord-actions",
    type: "touchportal",
    name: "Discord Actions",
    file: "actions.tpp",
    sha256: sha(bytes),
    size: bytes.length,
    manualImport: false
  }];
  assert.throws(() => format.decode(Buffer.from(JSON.stringify(invalidIntegration))), /manuell/);
});

test("feature bundle source verifies the manual Touch Portal attachment", () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), ".bockis-bundle-"));
  try {
    const attachment = Buffer.from("safe touch portal");
    const raw = bundle({
      id: "discord-actions",
      type: "touchportal",
      name: "Discord Actions",
      file: "actions.tpp",
      sha256: sha(attachment),
      size: attachment.length,
      manualImport: true
    });
    fs.writeFileSync(path.join(dir, "actions.tpp"), attachment);
    const file = path.join(dir, "discord.bockis-bundle");
    fs.writeFileSync(file, JSON.stringify(raw));
    assert.equal(format.readBundle(file).data.integrations[0].manualImport, true);
    fs.writeFileSync(path.join(dir, "actions.tpp"), "tampered");
    assert.throws(() => format.readBundle(file), /beschädigt/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("feature bundle store requires referenced content packs and supports newer updates", () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), ".bockis-bundle-"));
  try {
    const packs = { installed: [{
      id: "discord-theme", type: "themes", version: "1.0.0"
    }] };
    const store = createStore(dir, { contentPacks: () => packs });
    const first = { data: bundle() };
    assert.deepEqual(store.install(first), { id: "discord" });
    assert.equal(store.snapshot().installed[0].feature, "discord");
    assert.throws(() => store.install(first), /neuere Bundle-Version/);
    const next = { data: { ...bundle(), version: "1.1.0" } };
    store.install(next);
    assert.equal(store.snapshot().installed[0].version, "1.1.0");
    assert.throws(() => store.remove("discord", "1.0.0"), /geändert/);
    store.remove("discord", "1.1.0");
    assert.equal(store.snapshot().installed.length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("feature bundle builder copies and verifies manual integration attachments", () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), ".bockis-bundle-"));
  const output = path.join(dir, "out");
  try {
    const attachment = Buffer.from("safe touch portal");
    const raw = bundle({
      id: "discord-actions",
      type: "touchportal",
      name: "Discord Actions",
      file: "integrations/actions.tpp",
      sha256: sha(attachment),
      size: attachment.length,
      manualImport: true
    });
    fs.mkdirSync(path.join(dir, "integrations"));
    fs.writeFileSync(path.join(dir, "integrations", "actions.tpp"), attachment);
    const manifest = path.join(dir, "manifest.json");
    fs.writeFileSync(manifest, JSON.stringify(raw));
    const built = build(manifest, output);
    assert.equal(fs.existsSync(path.join(output, "integrations", "actions.tpp")), true);
    assert.equal(format.readBundle(built).data.id, "discord");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
