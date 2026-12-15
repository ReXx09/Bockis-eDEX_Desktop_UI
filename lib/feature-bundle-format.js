"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { check, hash } = require("./pack-format");

const MAX_BUNDLE = 256 * 1024;
const FEATURE_IDS = new Set(["discord", "youtube-media"]);
const INTEGRATION_TYPES = new Set(["touchportal"]);

function text(value, max) {
  check(typeof value === "string" && value.trim() && value.length <= max &&
    !/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value), "Ungültiger Bundle-Text");
  return value.trim();
}

function id(value) {
  check(typeof value === "string" && /^[a-z][a-z0-9-]{0,31}$/.test(value), "Ungültige Bundle-Kennung");
  return value;
}

function fields(object, allowed) {
  check(object && typeof object === "object" && !Array.isArray(object) &&
    Object.keys(object).every(key => allowed.includes(key)), "Unbekanntes Bundle-Datenfeld");
}

function digest(value) {
  return hash(value);
}

function semver(value) {
  check(typeof value === "string" && /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(value),
    "Ungültige Bundle-Version");
  return value;
}

function parse(bytes) {
  check(Buffer.isBuffer(bytes) && bytes.length > 0 && bytes.length <= MAX_BUNDLE, "Bundle zu groß oder leer");
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new Error("Unlesbares Bundle");
  }
}

function decode(bytes, { directory = null } = {}) {
  const raw = parse(bytes);
  fields(raw, ["format", "id", "name", "version", "feature", "description", "contentPacks", "integrations"]);
  check(raw.format === 1, "Bundle-Version nicht unterstützt");
  const result = {
    format: 1,
    id: id(raw.id),
    name: text(raw.name, 80),
    version: semver(raw.version),
    feature: id(raw.feature),
    description: text(raw.description, 300),
    contentPacks: [],
    integrations: []
  };
  check(FEATURE_IDS.has(result.feature), "Core-Feature nicht unterstützt");
  check(Array.isArray(raw.contentPacks) && raw.contentPacks.length > 0 && raw.contentPacks.length <= 8,
    "Ungültige Content-Packs");
  const packIds = new Set();
  for (const item of raw.contentPacks) {
    fields(item, ["id", "type", "version", "sha256", "file"]);
    const pack = {
      id: id(item.id),
      type: text(item.type, 20),
      version: semver(item.version),
      sha256: digest(item.sha256),
      file: text(item.file, 100)
    };
    check(/^[a-z][a-z0-9-]{0,31}\.bockis-pack$/.test(pack.file), "Ungültige Content-Pack-Datei");
    check(!packIds.has(pack.id), "Doppeltes Content-Pack");
    packIds.add(pack.id);
    result.contentPacks.push(pack);
  }
  check(Array.isArray(raw.integrations) && raw.integrations.length <= 4, "Ungültige Integrationen");
  const integrationIds = new Set();
  for (const item of raw.integrations) {
    fields(item, ["id", "type", "name", "file", "sha256", "size", "manualImport"]);
    const integration = {
      id: id(item.id),
      type: text(item.type, 20),
      name: text(item.name, 80),
      file: text(item.file, 120),
      sha256: digest(item.sha256),
      size: item.size,
      manualImport: item.manualImport
    };
    check(INTEGRATION_TYPES.has(integration.type), "Integrationstyp nicht unterstützt");
    check(/^[a-z][a-z0-9/_-]{0,95}\.tpp$/i.test(integration.file), "Ungültige Integrationsdatei");
    check(Number.isSafeInteger(integration.size) && integration.size > 0 && integration.size <= 16 * 1024 * 1024,
      "Ungültige Integrationsgröße");
    check(integration.manualImport === true, "Integrationen müssen manuell importiert werden");
    check(!integrationIds.has(integration.id), "Doppelte Integration");
    integrationIds.add(integration.id);
    result.integrations.push(integration);
  }
  return { data: result, directory };
}

function readBundle(file) {
  const stat = fs.lstatSync(file);
  check(stat.isFile() && stat.size <= MAX_BUNDLE, "Keine gültige Bundle-Datei");
  const parsed = decode(fs.readFileSync(file), { directory: path.dirname(file) });
  for (const integration of parsed.data.integrations) {
    const root = path.dirname(file);
    const attachment = path.resolve(root, integration.file);
    check(attachment.startsWith(root + path.sep) && fs.lstatSync(attachment).isFile(),
      "Touch-Portal-Datei fehlt: " + integration.file);
    const bytes = fs.readFileSync(attachment);
    check(bytes.length === integration.size && require("node:crypto").createHash("sha256").update(bytes).digest("hex") === integration.sha256,
      "Touch-Portal-Datei ist beschädigt: " + integration.file);
  }
  return parsed;
}

module.exports = { MAX_BUNDLE, decode, readBundle };
