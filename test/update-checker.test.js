const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const https = require("node:https");
const { compareVersions, versionParts } = require("../lib/update-checker");

test("Compare semantic application versions", () => {
  assert.deepEqual(versionParts("v1.2.7"), [1, 2, 7]);
  assert.deepEqual(versionParts("v1.2.7.1"), [1, 2, 7, 1]);
  assert.equal(compareVersions("1.2.8", "1.2.7"), 1);
  assert.equal(compareVersions("1.2.7.1", "1.2.7"), 1);
  assert.equal(compareVersions("1.2.8", "1.2.7.1"), 1);
  assert.equal(compareVersions("1.2.7.1", "1.2.7.1"), 0);
  assert.equal(compareVersions("1.2.7", "1.2.7"), 0);
  assert.equal(compareVersions("1.2.6", "1.2.7"), -1);
  assert.equal(compareVersions("invalid", "1.2.7"), null);
});

test("Rejects an HTTP response that closes before its body is complete", async () => {
  const { fetchLatestRelease } = require("../lib/update-checker");
  const originalGet = https.get;
  https.get = (_options, callback) => {
    const request = new EventEmitter();
    request.setTimeout = () => {};
    request.destroy = (error) => request.emit("error", error);
    const response = new EventEmitter();
    response.complete = false;
    response.setEncoding = () => {};
    setImmediate(() => {
      callback(response);
      response.emit("data", "{\"tag_name\":");
      response.emit("aborted");
      response.emit("close");
    });
    return request;
  };
  try {
    const phases = [];
    await assert.rejects(fetchLatestRelease("owner", "repo", undefined, { onPhase: (phase) => phases.push(phase) }),
      /abgebrochen|unvollständig/);
    assert.deepEqual(phases, ["connected"]);
  } finally {
    https.get = originalGet;
  }
});

test("Selects only the exact GitHub setup asset of the release", () => {
  const { selectInstallerAsset } = require("../lib/update-checker");
  const sha = "a".repeat(64);
  const asset = (overrides = {}) => ({
    name: "Bockis-eDEX-Desktop-UI-Setup-1.2.9.0.exe",
    browser_download_url: "https://github.com/o/r/releases/download/v1.2.9.0/Bockis-eDEX-Desktop-UI-Setup-1.2.9.0.exe",
    size: 1000,
    digest: `sha256:${sha}`,
    ...overrides
  });
  const pick = (item) => selectInstallerAsset({ assets: [item] }, "o", "r", "1.2.9.0");
  assert.deepEqual(pick(asset()), { name: "Bockis-eDEX-Desktop-UI-Setup-1.2.9.0.exe", url: asset().browser_download_url, size: 1000, sha256: sha });
  assert.equal(pick(asset({ browser_download_url: "https://evil.example/Bockis-eDEX-Desktop-UI-Setup-1.2.9.0.exe" })), null);
  assert.equal(pick(asset({ digest: undefined })), null);
  assert.equal(pick(asset({ name: "Bockis-eDEX-Desktop-UI-Setup-1.2.8.0.exe" })), null);
  assert.equal(pick(asset({ size: 0 })), null);
});

test("Update check falls back to the published latest.yml metadata on GitHub API rate limits", async () => {
  const crypto = require("node:crypto");
  const { fetchLatestRelease } = require("../lib/update-checker");
  const originalGet = https.get;
  const body = Buffer.from("installer bytes");
  const sha512 = crypto.createHash("sha512").update(body).digest("base64");
  const name = "Bockis-eDEX-Desktop-UI-Setup-1.2.10.0.exe";
  const latestYml = [
    "version: 1.2.10.0",
    "files:",
    `  - url: ${name}`,
    `    sha512: ${sha512}`,
    `    size: ${body.length}`,
    `path: ${name}`,
    `sha512: ${sha512}`,
    "releaseDate: '2026-12-06T00:00:00.000Z'",
    ""
  ].join("\n");
  const calls = [];
  https.get = (options, requestOptions, callback) => {
    const responseCallback = typeof requestOptions === "function" ? requestOptions : callback;
    const url = options instanceof URL ? options : new URL(`https://${options.hostname}${options.path}`);
    calls.push(url.hostname);
    const request = new EventEmitter();
    request.setTimeout = () => {};
    request.destroy = () => {};
    setImmediate(() => {
      const { PassThrough } = require("node:stream");
      const response = new PassThrough();
      response.complete = true;
      if (url.hostname === "api.github.com") {
        response.statusCode = 403;
        response.headers = {};
        responseCallback(response);
        response.end('{"message":"API rate limit exceeded"}');
        return;
      }
      if (url.hostname === "github.com") {
        response.statusCode = 302;
        response.headers = { location: "https://release-assets.githubusercontent.com/latest.yml" };
        responseCallback(response);
        response.end();
        return;
      }
      response.statusCode = 200;
      response.headers = {};
      responseCallback(response);
      response.end(latestYml);
    });
    return request;
  };
  try {
    const release = await fetchLatestRelease("o", "r", 1000, { onPhase: (phase) => calls.push(phase) });
    assert.deepEqual(calls, [
      "api.github.com", "connected", "github.com", "connected",
      "release-assets.githubusercontent.com", "connected", "verifying"
    ]);
    assert.equal(release.version, "1.2.10.0");
    assert.equal(release.url, "https://github.com/o/r/releases/latest");
    assert.deepEqual(release.installer, {
      name,
      url: `https://github.com/o/r/releases/latest/download/${name}`,
      size: body.length,
      sha512
    });
  } finally {
    https.get = originalGet;
  }
});

function fakeDownload(t, routes) {
  const { PassThrough } = require("node:stream");
  return (url, _options, callback) => {
    const request = new EventEmitter();
    request.setTimeout = () => {};
    request.destroy = () => {};
    setImmediate(() => {
      const route = routes[url.toString()];
      const response = new PassThrough();
      response.statusCode = route.status || 200;
      response.headers = route.headers || {};
      callback(response);
      response.end(route.body || "");
    });
    return request;
  };
}

test("Update installer download verifies host, size and SHA-256", async (t) => {
  const crypto = require("node:crypto");
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const { downloadInstaller } = require("../lib/update-installer");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-update-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const body = Buffer.from("installer-bytes");
  const sha256 = crypto.createHash("sha256").update(body).digest("hex");
  const start = "https://github.com/o/r/releases/download/v1/Setup.exe";
  const cdn = "https://release-assets.githubusercontent.com/x";
  const installer = { name: "Setup.exe", url: start, size: body.length, sha256 };

  const ok = fakeDownload(t, { [start]: { status: 302, headers: { location: cdn } }, [cdn]: { body } });
  const file = await downloadInstaller(installer, dir, { get: ok });
  assert.deepEqual(fs.readFileSync(file), body);

  const sha512 = crypto.createHash("sha512").update(body).digest("base64");
  const sha512File = await downloadInstaller({
    name: "Setup-512.exe",
    url: start,
    size: body.length,
    sha512
  }, dir, { get: ok });
  assert.deepEqual(fs.readFileSync(sha512File), body);

  const tampered = fakeDownload(t, { [start]: { body: Buffer.from("installer-bytez") } });
  await assert.rejects(downloadInstaller({ ...installer, name: "Bad.exe" }, dir, { get: tampered }), /SHA-256/);
  assert.equal(fs.existsSync(path.join(dir, "Bad.exe")), false);
  assert.equal(fs.existsSync(path.join(dir, "Bad.exe.part")), false);

  const foreign = fakeDownload(t, { [start]: { status: 302, headers: { location: "https://evil.example/x" } } });
  await assert.rejects(downloadInstaller(installer, dir, { get: foreign }), /nicht erlaubt/);
});
