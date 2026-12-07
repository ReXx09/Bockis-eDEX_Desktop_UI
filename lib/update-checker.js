"use strict";

const https = require("https");
const { isTrustedDownloadHost } = require("./update-installer");

function versionParts(value) {
  const match = String(value || "").trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?(?:\+[0-9A-Za-z.-]+)?$/);
  const parts = match ? match.slice(1, 5).filter((part) => part !== undefined).map(Number) : null;
  return parts && parts.every(Number.isSafeInteger) ? parts : null;
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  if (!a || !b) return null;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const leftPart = a[index] || 0;
    const rightPart = b[index] || 0;
    if (leftPart !== rightPart) return leftPart > rightPart ? 1 : -1;
  }
  return 0;
}

const MAX_INSTALLER_BYTES = 512 * 1024 * 1024;

// Only the exact NSIS setup of this release, with a GitHub-provided SHA-256, may be installed.
function selectInstallerAsset(release, owner, repo, version) {
  const name = `Bockis-eDEX-Desktop-UI-Setup-${version}.exe`;
  const asset = (Array.isArray(release?.assets) ? release.assets : []).find((item) => item?.name === name);
  if (!asset) return null;
  const prefix = `https://github.com/${owner}/${repo}/releases/download/`;
  const url = String(asset.browser_download_url || "");
  const digest = String(asset.digest || "").match(/^sha256:([0-9a-f]{64})$/i);
  const size = Number(asset.size);
  if (!url.startsWith(prefix) || !url.endsWith(`/${name}`) || !digest) return null;
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_INSTALLER_BYTES) return null;
  return { name, url, size, sha256: digest[1].toLowerCase() };
}

function fetchLatestReleaseFromApi(owner, repo, timeoutMs, onPhase) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let deadline;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      reject(error);
    };
    const succeed = (release) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      resolve(release);
    };
    const request = https.get({
      hostname: "api.github.com",
      path: `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`,
      headers: { "User-Agent": "Bockis-eDEX-Desktop-UI", Accept: "application/vnd.github+json" }
    }, (response) => {
      if (settled) return response.destroy();
      onPhase("connected");
      let body = "";
      let bodyBytes = 0;
      response.setEncoding("utf8");
      response.on("aborted", () => fail(new Error("GitHub-Updateantwort wurde vorzeitig abgebrochen")));
      response.on("error", fail);
      response.on("close", () => {
        if (!response.complete) fail(new Error("GitHub-Updateantwort wurde unvollständig übertragen"));
      });
      response.on("data", (chunk) => {
        if (settled) return;
        bodyBytes += Buffer.byteLength(chunk, "utf8");
        if (bodyBytes > 1024 * 1024) {
          fail(new Error("GitHub-Antwort ist zu groß"));
          response.destroy();
          return;
        }
        body += chunk;
      });
      response.on("end", () => {
        if (settled) return;
        if (response.statusCode < 200 || response.statusCode >= 300) {
          fail(new Error(`GitHub antwortete mit HTTP ${response.statusCode}`));
          return;
        }
        try {
          onPhase("verifying");
          const release = JSON.parse(body);
          if (release.draft || release.prerelease) throw new Error("Kein stabiles Release");
          const version = String(release.tag_name || "").replace(/^v/i, "");
          if (!versionParts(version)) throw new Error("Ungültige Release-Version");
          succeed({
            version,
            tag: release.tag_name,
            name: release.name || release.tag_name,
            // Never forward an arbitrary link from response metadata.
            url: `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/tag/${encodeURIComponent(release.tag_name)}`,
            publishedAt: release.published_at || "",
            installer: selectInstallerAsset(release, owner, repo, version)
          });
        } catch (error) {
          fail(new Error(`Ungültige GitHub-Release-Antwort: ${error.message}`));
        }
      });
    });
    const timeout = () => {
      const error = new Error("Zeitüberschreitung bei der Updateprüfung");
      fail(error);
      request.destroy(error);
    };
    request.setTimeout(timeoutMs, timeout);
    // Socket inactivity timeout alone can be bypassed by a slow byte stream.
    if (!settled) deadline = setTimeout(timeout, timeoutMs);
    request.on("error", fail);
  });
}

function parseLatestYml(body, owner, repo) {
  const versionMatch = body.match(/^version:\s*(\S+)\s*$/m);
  const fileMatch = body.match(/^\s+- url:\s*(\S+)\s*$/m);
  const pathMatch = body.match(/^path:\s*(\S+)\s*$/m);
  const hashMatch = body.match(/^\s+sha512:\s*(\S+)\s*$/m);
  const sizeMatch = body.match(/^\s+size:\s*(\d+)\s*$/m);
  const version = versionMatch?.[1] || "";
  if (!versionParts(version)) throw new Error("Ungültige Version in latest.yml");
  const name = `Bockis-eDEX-Desktop-UI-Setup-${version}.exe`;
  if (fileMatch?.[1] !== name || pathMatch?.[1] !== name) throw new Error("Ungültiger Installername in latest.yml");
  const sha512 = hashMatch?.[1] || "";
  const hashBytes = Buffer.from(sha512, "base64");
  if (hashBytes.length !== 64 || hashBytes.toString("base64") !== sha512) throw new Error("Ungültige SHA-512-Prüfsumme in latest.yml");
  const size = Number(sizeMatch?.[1]);
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_INSTALLER_BYTES) throw new Error("Ungültige Installergröße in latest.yml");
  const prefix = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest/download/`;
  return {
    version,
    tag: `v${version}`,
    name: `BOCKIS-eDEX ${version}`,
    url: `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`,
    publishedAt: "",
    installer: { name, url: `${prefix}${encodeURIComponent(name)}`, size, sha512 }
  };
}

function fetchLatestReleaseFromYml(owner, repo, timeoutMs, onPhase) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let deadline;
    let request = null;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      reject(error);
    };
    const succeed = (release) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      resolve(release);
    };
    const timeout = () => {
      const error = new Error("Zeitüberschreitung beim Abruf von latest.yml");
      fail(error);
      request?.destroy(error);
    };
    const fetch = (url, redirects) => {
      let parsed;
      try {
        parsed = new URL(url);
      } catch {
        return fail(new Error("Ungültige Adresse für latest.yml"));
      }
      if (parsed.protocol !== "https:" || !isTrustedDownloadHost(parsed.hostname)) {
        return fail(new Error(`Nicht vertrauenswürdiger Host für latest.yml: ${parsed.hostname}`));
      }
      request = https.get(parsed, {
        headers: { "User-Agent": "Bockis-eDEX-Desktop-UI", Accept: "text/plain" }
      }, (response) => {
        if (settled) return response.destroy();
        onPhase("connected");
        if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
          response.resume();
          if (redirects >= 5 || !response.headers.location) return fail(new Error("Zu viele Weiterleitungen für latest.yml"));
          return fetch(new URL(response.headers.location, parsed).toString(), redirects + 1);
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
          response.resume();
          return fail(new Error(`latest.yml antwortete mit HTTP ${response.statusCode}`));
        }
        let body = "";
        let bodyBytes = 0;
        response.setEncoding("utf8");
        response.on("aborted", () => fail(new Error("latest.yml wurde vorzeitig abgebrochen")));
        response.on("error", fail);
        response.on("close", () => {
          if (response.complete === false) fail(new Error("latest.yml wurde unvollständig übertragen"));
        });
        response.on("data", (chunk) => {
          if (settled) return;
          bodyBytes += Buffer.byteLength(chunk, "utf8");
          if (bodyBytes > 64 * 1024) {
            fail(new Error("latest.yml ist zu groß"));
            response.destroy();
            return;
          }
          body += chunk;
        });
        response.on("end", () => {
          if (settled) return;
          try {
            onPhase("verifying");
            succeed(parseLatestYml(body, owner, repo));
          } catch (error) {
            fail(new Error(`Ungültige latest.yml-Antwort: ${error.message}`));
          }
        });
      });
      request.setTimeout(timeoutMs, timeout);
      request.on("error", fail);
    };
    deadline = setTimeout(timeout, timeoutMs);
    fetch(`https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest/download/latest.yml`, 0);
  });
}

function fetchLatestRelease(owner, repo, timeoutMs = 8000, { onPhase = () => {} } = {}) {
  return fetchLatestReleaseFromApi(owner, repo, timeoutMs, onPhase).catch((apiError) => {
    if (!/HTTP (?:403|429)\b/.test(apiError.message)) throw apiError;
    return fetchLatestReleaseFromYml(owner, repo, timeoutMs, onPhase).catch((fallbackError) => {
      throw new Error(`${apiError.message}; Fallback über latest.yml fehlgeschlagen: ${fallbackError.message}`);
    });
  });
}

module.exports = { MAX_INSTALLER_BYTES, compareVersions, fetchLatestRelease, selectInstallerAsset, versionParts };
