"use strict";

// Explicit user action only. Pinned official beta installer, SHA-256 validated
// before Windows is asked to open it. Never silently execute or upgrade.
const fs = require("node:fs");
const path = require("node:path");
const https = require("node:https");
const crypto = require("node:crypto");
const { Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const RUNTIME = Object.freeze({
  version: "2.0.0-beta.1",
  sha256: "c1b437e0a4684966aafa19a61f74994d069f72d602df273d7ebf7b6bc0fce4f4",
  size: 18638520,
  maxBytes: 30 * 1024 * 1024,
  filename: "Windhawk-2.0.0-beta.1-verified.exe",
  url: "https://github.com/ramensoftware/windhawk/releases/download/2.0.0-beta.1/windhawk_setup.exe"
});
const ALLOWED_HOSTS = new Set(["github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"]);

function safeUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || !ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error("Windhawk-Download außerhalb der offiziellen GitHub-Release-Hosts blockiert.");
  }
  return url;
}

function requestInstaller(url, redirects = 0) {
  const target = safeUrl(url);
  if (redirects > 6) return Promise.reject(new Error("Zu viele Windhawk-Download-Umleitungen."));
  return new Promise((resolve, reject) => {
    https.get(target, { headers: { "User-Agent": "Bockis-eDEX-Installer" }, timeout: 30000 }, (response) => {
      if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
        response.resume();
        if (!response.headers.location) return reject(new Error("Windhawk-Download hat kein Umleitungsziel."));
        let redirected;
        try { redirected = new URL(response.headers.location, target).href; safeUrl(redirected); }
        catch (error) { return reject(error); }
        requestInstaller(redirected, redirects + 1).then(resolve, reject);
        return;
      }
      if (response.statusCode !== 200) {
        response.resume();
        return reject(new Error(`Windhawk-Download fehlgeschlagen: HTTP ${response.statusCode}.`));
      }
      resolve(response);
    }).on("timeout", function timeout() { this.destroy(new Error("Windhawk-Download-Zeitüberschreitung.")); })
      .on("error", reject);
  });
}

function verified(file, info = RUNTIME) {
  if (!fs.existsSync(file) || fs.statSync(file).size !== info.size) return false;
  const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  return hash === info.sha256;
}

async function prepareVerifiedRuntime({ directory, confirmed, allowUpgrade, existingVersion, fetchStream = requestInstaller, info = RUNTIME }) {
  if (confirmed !== true) throw new Error("Windhawk wird nur nach ausdrücklicher Zustimmung heruntergeladen.");
  if (existingVersion && existingVersion !== info.version && allowUpgrade !== true) {
    throw new Error("Eine vorhandene Windhawk-Installation darf nur nach separater Upgrade-Bestätigung geändert werden.");
  }
  if (typeof directory !== "string" || !directory) throw new Error("Ungültiger Downloadordner.");
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, info.filename);
  if (verified(file, info)) return file;
  const temporary = `${file}.download`;
  fs.rmSync(temporary, { force: true });
  try {
    const stream = await fetchStream(info.url);
    let count = 0;
    const limiter = new Transform({ transform(chunk, enc, callback) {
      count += chunk.length;
      if (count > info.maxBytes) callback(new Error("Windhawk-Installer überschreitet die Größenbegrenzung."));
      else callback(null, chunk);
    }});
    await pipeline(stream, limiter, fs.createWriteStream(temporary, { flags: "wx" }));
    if (count !== info.size || !verified(temporary, info)) {
      throw new Error("Windhawk-Installer hat eine unerwartete Größe oder SHA-256-Prüfsumme.");
    }
    // A tampered old copy must be replaceable on Windows (rename does not
    // overwrite an existing destination there). Never execute the old copy.
    fs.rmSync(file, { force: true });
    fs.renameSync(temporary, file);
    return file;
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
}

module.exports = { RUNTIME, safeUrl, verified, requestInstaller, prepareVerifiedRuntime };
