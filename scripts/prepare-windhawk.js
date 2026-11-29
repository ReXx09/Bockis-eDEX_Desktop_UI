"use strict";

const fs = require("fs");
const crypto = require("crypto");
const https = require("https");
const path = require("path");
const { Transform } = require("stream");
const { pipeline } = require("stream/promises");

// Pin both official GitHub release assets; a changing or replaced asset fails the build.
// Users choose the channel in the *interactive* bootstrapper. Neither channel is mandatory.
const releases = Object.freeze({
  stable: Object.freeze({
    tag: "v1.7.3",
    asset: "windhawk_setup.exe",
    file: "Windhawk-Setup.exe",
    sha256: "5116cc1703384aac88b8d7a3b57f172aea5da32b6df7355fb2f8247d23813c8f",
    size: 25 * 1024 * 1024,
    prerelease: false
  }),
  beta: Object.freeze({
    tag: "2.0.0-beta.1",
    asset: "windhawk_setup.exe",
    file: "Windhawk-2-Beta-Setup.exe",
    sha256: "c1b437e0a4684966aafa19a61f74994d069f72d602df273d7ebf7b6bc0fce4f4",
    size: 30 * 1024 * 1024,
    prerelease: true
  })
});
const output = path.join(__dirname, "..", "build", releases.stable.file);
const releaseTag = releases.stable.tag;
const assetName = releases.stable.asset;
const expectedSha256 = releases.stable.sha256;


function githubHeaders(url) {
  const headers = { "User-Agent": "Bockis-eDEX-Desktop-UI-build" };
  // Authenticated API calls avoid the shared-IP rate limit on CI runners; never forward the token to download hosts.
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token && url.hostname === "api.github.com") headers.Authorization = `Bearer ${token}`;
  return headers;
}

function request(url, redirects = 0) {
  if (redirects > 5) return Promise.reject(new Error("Too many redirects while downloading Windhawk."));
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") return Promise.reject(new Error("Windhawk download must use HTTPS."));
  return new Promise((resolve, reject) => {
    https.get(parsed, {
      headers: githubHeaders(parsed),
      timeout: 30000
    }, (response) => {
      if ([301, 302, 307, 308].includes(response.statusCode)) {
        response.resume();
        if (!response.headers.location) {
          reject(new Error("Windhawk download redirect had no location."));
          return;
        }
        request(new URL(response.headers.location, parsed).toString(), redirects + 1).then(resolve, reject);
        return;
      }
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Windhawk download failed with HTTP ${response.statusCode}.`));
        return;
      }
      resolve(response);
    }).on("timeout", function onTimeout() {
      this.destroy(new Error("Windhawk download timed out."));
    }).on("error", reject);
  });
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function isVerifiedInstaller(file, expected = expectedSha256) {
  try {
    return fs.existsSync(file) && sha256(file) === expected;
  } catch {
    return false;
  }
}

function releaseMetadataValid(release, target) {
  if (!release || release.tag_name !== target.tag || Boolean(release.draft)
    || Boolean(release.prerelease) !== target.prerelease) return false;
  const asset = (release.assets || []).find((item) => item.name === target.asset);
  if (!asset || asset.digest !== `sha256:${target.sha256}` || !Number.isSafeInteger(asset.size)
    || asset.size < 1024 * 1024 || asset.size > target.size) return false;
  const expectedUrl = `https://github.com/ramensoftware/windhawk/releases/download/${target.tag}/${target.asset}`;
  return asset.browser_download_url === expectedUrl;
}

async function downloadRelease(channel, dependencies = {}) {
  if (!Object.hasOwn(releases, channel)) throw new Error("Unsupported Windhawk release channel.");
  const target = releases[channel];
  const file = path.join(__dirname, "..", "build", target.file);
  const fetchResponse = dependencies.request || request;
  if (isVerifiedInstaller(file, target.sha256)) {
    console.log(`[prepare-windhawk] using verified ${target.tag} installer`);
    return file;
  }
  const releaseResponse = await fetchResponse(`https://api.github.com/repos/ramensoftware/windhawk/releases/tags/${target.tag}`);
  let releaseText = "";
  for await (const chunk of releaseResponse) {
    releaseText += chunk;
    if (releaseText.length > 1024 * 1024) throw new Error("Windhawk release metadata is unexpectedly large.");
  }
  const release = JSON.parse(releaseText);
  if (!releaseMetadataValid(release, target)) {
    throw new Error(`Pinned Windhawk ${target.tag} release metadata did not match.`);
  }
  const assetUrl = `https://github.com/ramensoftware/windhawk/releases/download/${target.tag}/${target.asset}`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.download`;
  fs.rmSync(temporary, { force: true });
  console.log(`[prepare-windhawk] fetching pinned official ${target.tag} installer`);
  try {
    const installerResponse = await fetchResponse(assetUrl);
    let count = 0;
    const limiter = new Transform({
      transform(chunk, encoding, callback) {
        count += chunk.length;
        if (count > target.size) callback(new Error("Installer exceeds pinned size limit."));
        else callback(null, chunk);
      }
    });
    // pipeline closes and destroys both streams on failure, including on Windows.
    await pipeline(installerResponse, limiter, fs.createWriteStream(temporary, { flags: "wx" }));
    if (count !== release.assets.find((entry) => entry.name === target.asset).size || sha256(temporary) !== target.sha256) {
      throw new Error(`Windhawk ${target.tag} file size or SHA-256 mismatch.`);
    }
    fs.renameSync(temporary, file);
    return file;
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
}

async function download() {
  await downloadRelease("stable");
  await downloadRelease("beta");
}

if (require.main === module) {
  download().catch((error) => {
    console.error(`[prepare-windhawk] ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { download, downloadRelease, isVerifiedInstaller, releaseMetadataValid, releases, expectedSha256, releaseTag, assetName, output };
