"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const os = require("node:os");
const { releases, releaseMetadataValid, isVerifiedInstaller, downloadRelease } = require("../scripts/prepare-windhawk");
const root = path.join(__dirname, "..");

test("pinned Windhawk stable and beta have different trusted digests and names", () => {
  assert.equal(releases.stable.tag, "v1.7.3");
  assert.equal(releases.beta.tag, "2.0.0-beta.1");
  assert.match(releases.beta.sha256, /^[a-f0-9]{64}$/);
  assert.notEqual(releases.beta.sha256, releases.stable.sha256);
  assert.notEqual(releases.beta.file, releases.stable.file);
  assert.equal(releases.beta.prerelease, true);
});

test("release metadata rejects replaced, renamed, rehosted, or unpublished beta binaries", () => {
  const target = releases.beta;
  const asset = { name: target.asset, size: 18638520, digest: `sha256:${target.sha256}`,
    browser_download_url: `https://github.com/ramensoftware/windhawk/releases/download/${target.tag}/${target.asset}` };
  const good = { tag_name: target.tag, draft: false, prerelease: true, assets: [asset] };
  assert.equal(releaseMetadataValid(good,target), true);
  for (const changed of [
    { ...good, prerelease: false }, { ...good, draft: true }, { ...good, tag_name: "latest" },
    { ...good, assets: [{ ...asset, digest: `sha256:${"0".repeat(64)}` }] },
    { ...good, assets: [{ ...asset, browser_download_url: "https://example.org/evil.exe" }] },
    { ...good, assets: [{ ...asset, size: 999999999 }] }
  ]) assert.equal(releaseMetadataValid(changed,target), false);
});

test("installer file verification rejects tampered and missing files", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-windhawk-pinned-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "setup.exe");
  assert.equal(isVerifiedInstaller(file), false);
  fs.writeFileSync(file, "official mock content");
  const hash = crypto.createHash("sha256").update("official mock content").digest("hex");
  assert.equal(isVerifiedInstaller(file, hash), true);
  fs.appendFileSync(file, "changed");
  assert.equal(isVerifiedInstaller(file, hash), false);
});

test("unknown installer release channel cannot reach network", async () => {
  let called = false;
  await assert.rejects(downloadRelease("nightly", { request() { called = true; } }), /Unsupported/);
  assert.equal(called, false);
});

test("inner installer uses selected channel and blocks unapproved existing installations", () => {
  const nsis = fs.readFileSync(path.join(root, "build/installer.nsh"), "utf8");
  assert.match(nsis, /EDEX_WINDHAWK_CHANNEL/);
  assert.match(nsis, /Windhawk-2-Beta-Setup\.exe/);
  assert.match(nsis, /EDEX_WINDHAWK_UPGRADE_APPROVED/);
  assert.match(nsis, /\$WindhawkInstalled != "1"/);
  assert.match(nsis, /\$3 == "1"/);
  assert.match(nsis, /\$5 == "beta"/);
  assert.match(nsis, /EDEX_INSTALL_WINDHAWK/);
});

test("bootstrapper is opt-in and requests separate beta upgrade consent", () => {
  const cpp = fs.readFileSync(path.join(root, "build/tron_bootstrap.cs"), "utf8");
  assert.match(cpp, /checkbox\(installed \? InstallerLanguage\.T\("installer\.windhawk\.existing"\).*false\)/);
  assert.match(cpp, /WindhawkBetaUpgradeApproved/);
  assert.match(cpp, /installer\.windhawk\.beta\.warning/);
  assert.match(cpp, /installer\.windhawk\.upgrade\.required/);
  assert.match(cpp, /installer\.windhawk\.differentCli/);
  assert.match(cpp, /HasCompatibleWindhawkCli/);
  assert.match(cpp, /choice\.Windhawk = false/);
  assert.match(cpp, /EDEX_WINDHAWK_CHANNEL/);
  assert.match(cpp, /EDEX_WINDHAWK_UPGRADE_APPROVED/);
});

test("installer choice and upgrade guidance have translations in three languages", () => {
  for (const lang of ["en", "de", "zh-Hant"]) {
    const dict = require(path.join(root, "src/locales", lang+".json"));
    for (const key of ["installer.windhawk.channel.title", "installer.windhawk.channel.beta", "installer.windhawk.upgrade",
      "installer.windhawk.beta.warning", "installer.windhawk.upgrade.required", "installer.windhawk.differentCli"]) {
      assert.ok(dict[key] && dict[key].length > 10, `${lang}: ${key}`);
    }
  }
});
