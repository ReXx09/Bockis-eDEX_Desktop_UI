"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { verifySource, verifyArtifacts, writeChecksums, baseName, version, sha256 } = require("../scripts/release-tools");
const { githubHeaders, request } = require("../scripts/prepare-rainmeter");
const https = require("node:https");
const { EventEmitter } = require("node:events");

test("release:preflight refuses missing bundled fonts", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-release-src-"));
  try { assert.throws(() => verifySource(dir), /Schriftdateien fehlen/); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("release:preflight refuses missing graphical installer build sources", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-release-sources-"));
  try {
    const srcFonts = path.join(__dirname, "../assets/fonts");
    const requiredFonts = ["press-start-2p.ttf", "rajdhani-500.ttf", "rajdhani-600.ttf", "rajdhani-700.ttf", "share-tech-mono.ttf"];
    const dest = path.join(dir,"assets/fonts");
    fs.mkdirSync(dest, {recursive:true});
    for (const f of requiredFonts) fs.writeFileSync(path.join(dest,f), Buffer.concat([Buffer.from("00010000", "hex"), Buffer.alloc(3500)]));
    assert.throws(() => verifySource(dir), /Installer-Quelldateien fehlen/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("Rainmeter release requests never send the GitHub token to download hosts", () => {
  const previous = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = "test-token";
  try {
    assert.equal(githubHeaders(new URL("https://api.github.com/repos/rainmeter/rainmeter")).Authorization, "Bearer test-token");
    assert.equal(githubHeaders(new URL("https://downloads.example.invalid/installer.exe")).Authorization, undefined);
  } finally {
    if (previous === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = previous;
  }
});

test("Rainmeter redirects recompute authorization and reject insecure destinations", async () => {
  const previousToken = process.env.GITHUB_TOKEN;
  const originalGet = https.get;
  const calls = [];
  process.env.GITHUB_TOKEN = "test-token";
  https.get = (url, options, callback) => {
    calls.push({ url: String(url), headers: options.headers });
    const request = new EventEmitter();
    queueMicrotask(() => callback(calls.length === 1
      ? { statusCode: 302, headers: { location: "https://downloads.example.invalid/installer.exe" }, resume() {} }
      : { statusCode: 200 }));
    return request;
  };
  try {
    await request("https://api.github.com/repos/rainmeter/rainmeter/releases/latest");
    assert.equal(calls[0].headers.Authorization, "Bearer test-token");
    assert.equal(calls[1].headers.Authorization, undefined);
    await assert.rejects(request("http://downloads.example.invalid/installer.exe"), /must use HTTPS/);
  } finally {
    https.get = originalGet;
    if (previousToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = previousToken;
  }
});

test("release assets verify final binary, metadata and checksums", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-release-"));
  try {
    const exe = path.join(dir, baseName);
    const content = Buffer.alloc(1024 * 1024 + 100, 0);
    content.write("MZ", 0, "ascii");
    fs.writeFileSync(exe, content);
    const digest = crypto.createHash("sha512").update(content).digest("base64");
    fs.writeFileSync(path.join(dir, "latest.yml"), `version: ${version}\nfiles:\n  - url: ${baseName}\n    sha512: ${digest}\n    size: ${content.length}\npath: ${baseName}\nsha512: ${digest}\n`);
    assert.equal(verifyArtifacts(dir).size, content.length);
    const sums = writeChecksums(dir);
    const text = fs.readFileSync(sums, "utf8");
    assert.ok(text.includes(`${sha256(exe)}  ${baseName}`));
    assert.ok(text.includes("latest.yml"));
    fs.writeFileSync(path.join(dir, "latest.yml"), "sha512: bogus\n");
    assert.throws(() => verifyArtifacts(dir), /latest.yml passt/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
