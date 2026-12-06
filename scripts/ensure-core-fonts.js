"use strict";
// Node-only, explicit build helper: downloads required OFL fonts into the
// project, never into Windows system font directories. No npm dependencies.
const fs = require("node:fs");
const path = require("node:path");
const https = require("node:https");
const crypto = require("node:crypto");
const { CORE_FONTS, LICENSE_BLOBS, upstreamUrl } = require("./core-fonts");

const PROJECT_ROOT = path.resolve(__dirname, "..");
const MAX_BYTES = 5_000_000;
const VALID_HOST = "raw.githubusercontent.com";

function isFont(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length > 3000 &&
    ["00010000", "4f54544f"].includes(buffer.subarray(0, 4).toString("hex"));
}
function isValidFile(filename, expectedGitBlob) {
  try {
    const stat = fs.statSync(filename);
    if (!stat.isFile() || stat.size > MAX_BYTES || stat.size < 3001) return false;
    const bytes = fs.readFileSync(filename);
    return isFont(bytes) && (!expectedGitBlob || gitBlobHash(bytes) === expectedGitBlob);
  } catch (_) { return false; }
}
function gitBlobHash(bytes) {
  return crypto.createHash("sha1")
    .update(Buffer.from(`blob ${bytes.length}\0`))
    .update(bytes).digest("hex");
}
function download(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const uri = new URL(url);
    if (uri.protocol !== "https:" || uri.hostname !== VALID_HOST) {
      reject(new Error(`Untrusted font download destination: ${uri.hostname}`));
      return;
    }
    const req = https.get(uri, { timeout: 20000, headers: { "User-Agent": "BOCKIS-Core-Fonts/1.0" } }, res => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 3) {
        res.resume();
        resolve(download(new URL(res.headers.location, uri).href, redirects + 1));
        return;
      }
      if (res.statusCode !== 200) {
        res.resume(); reject(new Error(`HTTP ${res.statusCode}: ${uri.pathname}`)); return;
      }
      const pieces = []; let length = 0;
      res.on("data", chunk => {
        length += chunk.length;
        if (length > MAX_BYTES) req.destroy(new Error("Font download exceeds 5 MB"));
        else pieces.push(chunk);
      });
      res.on("end", () => resolve(Buffer.concat(pieces)));
      res.on("aborted", () => reject(new Error("Font download was interrupted")));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("Font download timed out")));
    req.on("error", reject);
  });
}
function missingFonts(root = PROJECT_ROOT, fonts = CORE_FONTS) {
  return fonts.filter(item => !isValidFile(path.join(root, "assets", "fonts", item.name), item.gitBlob));
}
function missingLicenses(root = PROJECT_ROOT, licenses = LICENSE_BLOBS) {
  return Object.entries(licenses).filter(([family, hash]) => {
    try {
      const bytes = fs.readFileSync(path.join(root, "assets", "fonts", "licenses", `${family}-OFL.txt`));
      return gitBlobHash(bytes) !== hash || !bytes.toString("utf8").includes("SIL OPEN FONT LICENSE");
    } catch (_) { return true; }
  }).map(([family]) => family);
}
function atomicWrite(destination, bytes) {
  const temp = `${destination}.download-${process.pid}`;
  const backup = `${destination}.original-${process.pid}`;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  let backedUp = false;
  try {
    fs.writeFileSync(temp, bytes, { flag: "wx" });
    if (fs.existsSync(destination)) {
      fs.renameSync(destination, backup);
      backedUp = true;
    }
    try { fs.renameSync(temp, destination); }
    catch (error) {
      if (backedUp) fs.renameSync(backup, destination);
      backedUp = false;
      throw error;
    }
  } finally {
    try { fs.rmSync(temp, { force: true }); } catch (_) {}
    if (backedUp) try { fs.rmSync(backup, { force: true }); } catch (_) {}
  }
}
async function installCoreFonts(root = PROJECT_ROOT, fetchFile = download, manifest = {
  fonts: CORE_FONTS, licenses: LICENSE_BLOBS, url: upstreamUrl
}) {
  const directory = path.join(root, "assets", "fonts");
  const missing = missingFonts(root, manifest.fonts);
  const families = missingLicenses(root, manifest.licenses);
  if (!missing.length && !families.length) {
    console.log("[fonts] All required BOCKIS fonts are already present.");
    return { installed: 0, required: manifest.fonts.length };
  }
  // Require a valid license before writing a new font family to disk.
  // Other existing font families are never modified.
  for (const family of families) {
    const licenseFile = path.join(directory, "licenses", `${family}-OFL.txt`);
    let licenseValid = false;
    try {
      const existing = fs.readFileSync(licenseFile);
      licenseValid = gitBlobHash(existing) === manifest.licenses[family] &&
        existing.toString("utf8").includes("SIL OPEN FONT LICENSE");
    } catch (_) {}
    if (!licenseValid) {
      const licenseBytes = await fetchFile(manifest.url(family, "OFL.txt"));
      if (gitBlobHash(licenseBytes) !== manifest.licenses[family] ||
          !licenseBytes.toString("utf8").includes("SIL OPEN FONT LICENSE")) {
        throw new Error(`License verification failed for ${family}; no font installed`);
      }
      atomicWrite(licenseFile, licenseBytes);
    }
  }
  let installed = 0;
  for (const item of missing) {
    const output = path.join(directory, item.name);
    const bytes = await fetchFile(manifest.url(item.family, item.upstream));
    if (!isFont(bytes) || gitBlobHash(bytes) !== item.gitBlob) {
      throw new Error(`Integrity check failed for ${item.name}; refusing to use the download`);
    }
    atomicWrite(output, bytes);
    installed++;
    console.log(`[fonts] ${item.name}: verified and installed`);
  }
  if (missingFonts(root, manifest.fonts).length || missingLicenses(root, manifest.licenses).length) throw new Error("Fonts or licenses are still missing after download");
  return { installed, required: manifest.fonts.length };
}
async function main(command = "check") {
  if (command === "check") {
    const missing = missingFonts();
    const licenses = missingLicenses();
    if (missing.length || licenses.length) {
      console.error(`[fonts] ${missing.length} required font(s) missing or invalid:`);
      missing.forEach(x => console.error(`  - assets/fonts/${x.name}`));
      licenses.forEach(family => console.error(`  - assets/fonts/licenses/${family}-OFL.txt`));
      console.error("[fonts] Use Build-BOCKIS.bat, or run: npm run fonts:core");
      process.exitCode = 1;
    } else console.log("[fonts] Five required fonts present.");
  } else if (command === "install") {
    await installCoreFonts();
  } else {
    throw new Error("Usage: node scripts/ensure-core-fonts.js check|install");
  }
}
if (require.main === module) main(process.argv[2] || "check").catch(error => {
  console.error(`[fonts] ${error.message}`);
  process.exitCode = 1;
});
module.exports = { isFont, isValidFile, gitBlobHash, missingFonts, missingLicenses, installCoreFonts, download };
