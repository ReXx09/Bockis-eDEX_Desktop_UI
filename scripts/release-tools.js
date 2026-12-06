"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const meta = require(path.join(root, "package.json"));
const { missingFonts, missingLicenses } = require("./ensure-core-fonts");
const version = meta.displayVersion || meta.build?.buildVersion;
const baseName = `Bockis-eDEX-Desktop-UI-Setup-${version}.exe`;
// Source files are needed to compile the BOCKIS graphical installer, and must
// not be accidentally removed together with generated build artifacts.
const REQUIRED_INSTALLER_SOURCES = [
  "build/tron_bootstrap.cs",
  "build/tron_bootstrap.manifest",
  "build/installer.nsh",
  "build/installer-language.generated.cs"
];

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function sha512base64(file) {
  return crypto.createHash("sha512").update(fs.readFileSync(file)).digest("base64");
}
function verifyVersionMetadata(sourceMeta, lock, tag = "") {
  const display = sourceMeta.displayVersion;
  if (typeof display !== "string" || !/^\d+\.\d+\.\d+\.\d+$/.test(display) || display.split(".").some(part => Number(part) > 65535)) throw new Error(`Ungueltige Windows-Versionsnummer: ${display}`);
  if (sourceMeta.build?.buildVersion !== display || sourceMeta.shortVersionWindows !== display) throw new Error("displayVersion, build.buildVersion und shortVersionWindows muessen identisch sein.");
  const [major, minor, patch, build] = display.split(".");
  const npmVersion = `${major}.${minor}.${patch}${build === "0" ? "" : `+${build}`}`;
  if (sourceMeta.version !== npmVersion) throw new Error("Release-Versionen sind nicht konsistent (npm/Windows).");
  if (lock.version !== sourceMeta.version || lock.packages?.[""].version !== sourceMeta.version) throw new Error("package-lock.json Versionskonflikt");
  if (tag && tag !== `v${display}`) throw new Error(`Tag ${tag} stimmt nicht mit v${display} ueberein.`);
  return display;
}
function verifySource(directory = root) {
  const missing = missingFonts(directory).map(item => `assets/fonts/${item.name}`);
  const licenses = missingLicenses(directory).map(family => `assets/fonts/licenses/${family}-OFL.txt`);
  const missingSources = REQUIRED_INSTALLER_SOURCES.filter(name => !fs.existsSync(path.join(directory, name)));
  const problems = [];
  if (missing.length) problems.push(`Schriftdateien fehlen oder sind ungültig:\n- ${missing.join("\n- ")}`);
  if (licenses.length) problems.push(`Font-Lizenzen fehlen oder sind ungültig:\n- ${licenses.join("\n- ")}`);
  if (missing.length || licenses.length) problems.push("Build-BOCKIS.bat starten oder mit npm run fonts:core die offiziell lizenzierten Schriftdateien laden.");
  if (missingSources.length) problems.push(`Installer-Quelldateien fehlen:\n- ${missingSources.join("\n- ")}\nBitte die vollstaendigen build/ Quelldateien aus dem Projekt wiederherstellen.`);
  if (problems.length) throw new Error(`Release abgebrochen: ${problems.join("\n")}`);
  const sourceMeta = JSON.parse(fs.readFileSync(path.join(directory, "package.json"), "utf8"));
  const lock = JSON.parse(fs.readFileSync(path.join(directory, "package-lock.json"), "utf8"));
  const tag = process.env.GITHUB_REF_TYPE === "tag" ? process.env.GITHUB_REF_NAME : "";
  return { version: verifyVersionMetadata(sourceMeta, lock, tag), fonts: require("./core-fonts").CORE_FONTS.length };
}
function verifyArtifacts(dist = path.join(root, "dist")) {
  const exe = path.join(dist, baseName);
  const manifest = path.join(dist, "latest.yml");
  if (!fs.existsSync(exe) || !fs.existsSync(manifest)) throw new Error("Fertiger BOCKIS-Installer oder latest.yml fehlt.");
  const stat = fs.statSync(exe);
  if (stat.size < 1024 * 1024) throw new Error("Installer ungewoehnlich klein (unter 1 MiB).");
  const header = Buffer.alloc(2);
  const fd = fs.openSync(exe, "r");
  try { fs.readSync(fd, header, 0, 2, 0); } finally { fs.closeSync(fd); }
  if (header.toString("ascii") !== "MZ") throw new Error("Installer ist keine Windows-PE-Datei.");
  const text = fs.readFileSync(manifest, "utf8");
  const digest = sha512base64(exe);
  // The bootstrapper writes this exact, single-file YAML shape. Reject
  // duplicate fields, comments masquerading as fields and additional assets.
  const lines = text.replace(/\r\n/g, "\n").trimEnd().split("\n");
  const expected = [
    `version: ${version}`, "files:", `  - url: ${baseName}`,
    `    sha512: ${digest}`, `    size: ${stat.size}`,
    `path: ${baseName}`, `sha512: ${digest}`
  ];
  const releaseDate = lines[expected.length];
  const validDate = releaseDate === undefined || /^releaseDate: '\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z'$/.test(releaseDate);
  if (!expected.every((line, i) => lines[i] === line) || !validDate || lines.length > expected.length + 1) {
    throw new Error("latest.yml passt nicht zum fertigen Bootstrapper. Release gestoppt.");
  }
  const unexpected = fs.readdirSync(dist).filter(x => x.endsWith(".payload.exe"));
  if (unexpected.length) throw new Error(`Unverpackte Installer-Payload gefunden: ${unexpected.join(", ")}`);
  return { exe, manifest, size: stat.size, sha256: sha256(exe) };
}
function writeChecksums(dist = path.join(root, "dist")) {
  const { exe, manifest } = verifyArtifacts(dist);
  const files = [exe, manifest];
  const output = path.join(dist, "SHA256SUMS.txt");
  fs.writeFileSync(output, files.map(file => `${sha256(file)}  ${path.basename(file)}`).join("\n") + "\n", "utf8");
  return output;
}
function main(command) {
  if (command === "preflight") {
    console.log("[release] source OK", verifySource());
  } else if (command === "verify") {
    console.log("[release] installer verified", verifyArtifacts());
  } else if (command === "checksums") {
    console.log("[release] checksum file", writeChecksums());
  } else throw new Error("Usage: node scripts/release-tools.js preflight|verify|checksums");
}
if (require.main === module) {
  try { main(process.argv[2]); } catch (error) { console.error(`[release] ${error.message}`); process.exitCode = 1; }
}
module.exports = { verifyVersionMetadata, verifySource, verifyArtifacts, writeChecksums, sha256, baseName, version };
