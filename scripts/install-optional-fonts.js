"use strict";
// Explicit opt-in only: npm run fonts:install. Downloads are not run by npm install/dist.
const fs = require("node:fs");
const path = require("node:path");
const https = require("node:https");
const { FAMILY_FILES, sourceUrl } = require("./optional-theme-fonts");
const DEST = path.join(__dirname, "..", "assets", "fonts", "optional");
const LICENSES = path.join(DEST, "licenses");
function download(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 20000, headers: { "User-Agent": "BOCKIS-Font-Pack/1.0" } }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 3) {
        res.resume(); return resolve(download(new URL(res.headers.location, url).href, redirects + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode}: ${url}`)); }
      const parts = []; let size = 0;
      res.on("data", chunk => {
        size += chunk.length;
        if (size > 5_000_000) return req.destroy(new Error("Font download exceeds 5 MB"));
        parts.push(chunk);
      });
      res.on("end", () => resolve(Buffer.concat(parts)));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("Font download timed out")));
    req.on("error", reject);
  });
}
function validFont(buffer) {
  return buffer.length > 3000 && (["00010000", "4f54544f"].includes(buffer.subarray(0,4).toString("hex")));
}
async function main() {
  fs.mkdirSync(LICENSES, { recursive: true });
  let installed = 0;
  for (const [family, filename] of Object.entries(FAMILY_FILES)) {
    const output = path.join(DEST, `${family}.ttf`);
    const notice = path.join(LICENSES, `${family}-OFL.txt`);
    try {
      if (!fs.existsSync(output) || !fs.existsSync(notice)) {
        const [font, license] = await Promise.all([
          download(sourceUrl(family, filename)),
          download(sourceUrl(family, "OFL.txt"))
        ]);
        if (!validFont(font)) throw new Error(`${family}: invalid TrueType/OpenType file`);
        if (!license.toString("utf8").includes("SIL OPEN FONT LICENSE")) throw new Error(`${family}: missing SIL Open Font License`);
        fs.writeFileSync(output + ".part", font);
        fs.writeFileSync(notice + ".part", license);
        fs.renameSync(output + ".part", output);
        fs.renameSync(notice + ".part", notice);
      }
      installed++;
      console.log(`[fonts] ${family}: ready`);
    } catch (error) {
      for (const dest of [output + ".part", notice + ".part"]) {
        try { fs.rmSync(dest, { force: true }); } catch (_) {}
      }
      console.error(`[fonts] ${family}: ${error.message}`);
      process.exitCode = 1;
    }
  }
  console.log(`[fonts] ${installed}/${Object.keys(FAMILY_FILES).length} optional font families ready`);
}
if (require.main === module) main().catch((error) => { console.error(error); process.exitCode = 1; });
module.exports = { validFont, download };
