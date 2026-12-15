"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { check } = require("../lib/pack-format");
const { MAX_BUNDLE, decode } = require("../lib/feature-bundle-format");

function build(manifest, output) {
  const stat = fs.lstatSync(manifest);
  check(stat.isFile() && stat.size <= MAX_BUNDLE, "Ungültige Bundle-Manifestdatei");
  const data = JSON.parse(fs.readFileSync(manifest, "utf8"));
  decode(Buffer.from(JSON.stringify(data)));
  fs.mkdirSync(output, { recursive: true });
  const sourceRoot = path.dirname(manifest);
  for (const integration of data.integrations) {
    const source = path.resolve(sourceRoot, integration.file);
    check(source.startsWith(sourceRoot + path.sep), "Ungültiger Integrationspfad");
    const attachment = fs.lstatSync(source);
    check(attachment.isFile() && attachment.size === integration.size, "Touch-Portal-Datei fehlt oder ist falsch groß");
    const bytes = fs.readFileSync(source);
    check(crypto.createHash("sha256").update(bytes).digest("hex") === integration.sha256,
      "Touch-Portal-Datei stimmt nicht mit der Prüfsumme überein");
    const target = path.resolve(output, integration.file);
    check(target.startsWith(path.resolve(output) + path.sep), "Ungültiges Bundle-Ziel");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  const file = path.join(output, data.id + ".bockis-bundle");
  fs.writeFileSync(file, JSON.stringify(data));
  return file;
}

if (require.main === module) {
  const [, , manifest, output] = process.argv;
  check(manifest && output, "node scripts/build-feature-bundle.js <manifest.json> <Zielordner>");
  console.log(build(manifest, output));
}

module.exports = { build };
