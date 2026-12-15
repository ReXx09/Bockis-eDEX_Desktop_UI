"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { check, compare } = require("./pack-format");
const { decode, readBundle } = require("./feature-bundle-format");
const digest = value => crypto.createHash("sha256").update(value).digest("hex");

function write(file, value) {
  const temp = file + "." + crypto.randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp, value, { flag: "wx", mode: 0o600 });
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

function createStore(userData, { contentPacks = () => ({ installed: [] }) } = {}) {
  const dir = path.join(userData, "feature-bundles");
  const entries = new Map();
  const warnings = [];
  fs.mkdirSync(dir, { recursive: true });

  for (const name of fs.readdirSync(dir).sort()) {
    if (!/^bundle-[a-z][a-z0-9-]{0,31}\.json$/.test(name)) continue;
    try {
      const file = path.join(dir, name);
      const record = JSON.parse(fs.readFileSync(file, "utf8"));
      const parsed = decode(Buffer.from(JSON.stringify(record.data)));
      check(file === path.join(dir, "bundle-" + parsed.data.id + ".json"));
      check(record.digest === digest(Buffer.from(JSON.stringify(parsed.data))));
      entries.set(parsed.data.id, { data: parsed.data, digest: record.digest });
    } catch {
      warnings.push(name);
    }
  }

  function installedPacks() {
    return new Map(contentPacks().installed.map(pack => [pack.id, pack]));
  }

  function validateReferences(data) {
    const packs = installedPacks();
    for (const reference of data.contentPacks) {
      const installed = packs.get(reference.id);
      check(installed, "Content-Pack fehlt: " + reference.id);
      check(installed.type === reference.type && installed.version === reference.version,
        "Content-Pack-Version weicht ab: " + reference.id);
    }
  }

  function snapshot() {
    return {
      installed: [...entries.values()].map(({ data }) => ({
        ...data,
        integrations: data.integrations.map(({ id, type, name, manualImport }) => ({ id, type, name, manualImport }))
      })),
      warnings: [...warnings]
    };
  }

  function install(bundle) {
    const data = bundle.data;
    validateReferences(data);
    const old = entries.get(data.id);
    if (old) check(compare(data.version, old.data.version) > 0, "Nur eine neuere Bundle-Version kann installiert werden");
    const file = path.join(dir, "bundle-" + data.id + ".json");
    const bundleDigest = digest(Buffer.from(JSON.stringify(data)));
    write(file, JSON.stringify({ data, digest: bundleDigest }));
    entries.set(data.id, { data, digest: bundleDigest });
    const warning = warnings.indexOf(path.basename(file));
    if (warning >= 0) warnings.splice(warning, 1);
    return { id: data.id };
  }

  function remove(id, version) {
    const entry = entries.get(id);
    check(entry && entry.data.version === version, "Bundle-Liste wurde geändert");
    fs.unlinkSync(path.join(dir, "bundle-" + id + ".json"));
    entries.delete(id);
    return { id };
  }

  return { install, remove, read: readBundle, snapshot };
}

module.exports = { createStore };
