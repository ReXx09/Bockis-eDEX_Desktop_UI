"use strict";

const crypto = require("crypto");
const fs = require("fs");
const https = require("https");
const path = require("path");

const MAX_REDIRECTS = 5;

function isTrustedDownloadHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "github.com" || host.endsWith(".githubusercontent.com");
}

function downloadInstaller(installer, directory, {
  onProgress = () => {},
  idleTimeoutMs = 30000,
  totalTimeoutMs = 15 * 60 * 1000,
  get = https.get
} = {}) {
  const expectedSize = Number(installer?.size);
  const sha256 = String(installer?.sha256 || "").toLowerCase();
  const sha512 = String(installer?.sha512 || "");
  const hashAlgorithm = /^[0-9a-f]{64}$/.test(sha256) ? "sha256" : "sha512";
  const expectedHash = hashAlgorithm === "sha256" ? sha256 : sha512;
  const digest = hashAlgorithm === "sha256" ? expectedHash : Buffer.from(expectedHash, "base64");
  const name = String(installer?.name || "");
  if (!/^[\w.-]+\.exe$/.test(name) || !Number.isSafeInteger(expectedSize) || expectedSize <= 0
      || (hashAlgorithm === "sha256" && !/^[0-9a-f]{64}$/.test(expectedHash))
      || (hashAlgorithm === "sha512" && (digest.length !== 64 || digest.toString("base64") !== expectedHash))) {
    return Promise.reject(new Error("Ungültige Installer-Metadaten"));
  }
  fs.mkdirSync(directory, { recursive: true });
  const target = path.join(directory, name);
  const partial = `${target}.part`;

  return new Promise((resolve, reject) => {
    let settled = false;
    let request = null;
    let output = null;
    const deadline = setTimeout(() => fail(new Error("Zeitüberschreitung beim Update-Download")), totalTimeoutMs);
    function fail(error) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      try { request?.destroy(); } catch { /* ignore */ }
      const cleanup = () => fs.rm(partial, { force: true }, () => reject(error));
      if (output && !output.closed) {
        output.once("close", cleanup);
        output.destroy();
      } else cleanup();
    }

    function fetch(url, redirects) {
      let parsed;
      try { parsed = new URL(url); } catch { return fail(new Error("Ungültige Download-Adresse")); }
      if (parsed.protocol !== "https:" || !isTrustedDownloadHost(parsed.hostname)) {
        return fail(new Error(`Download-Host nicht erlaubt: ${parsed.hostname}`));
      }
      request = get(parsed, { headers: { "User-Agent": "Bockis-eDEX-Desktop-UI", Accept: "application/octet-stream" } }, (response) => {
        if (settled) return response.destroy();
        const status = response.statusCode;
        if ([301, 302, 303, 307, 308].includes(status)) {
          response.resume();
          if (redirects >= MAX_REDIRECTS || !response.headers.location) return fail(new Error("Zu viele Weiterleitungen beim Update-Download"));
          return fetch(new URL(response.headers.location, parsed).toString(), redirects + 1);
        }
        if (status < 200 || status >= 300) {
          response.resume();
          return fail(new Error(`Update-Download antwortete mit HTTP ${status}`));
        }
        const declared = Number(response.headers["content-length"]);
        if (Number.isFinite(declared) && declared !== expectedSize) {
          response.destroy();
          return fail(new Error("Installer-Größe stimmt nicht mit dem Release überein"));
        }
        const hash = crypto.createHash(hashAlgorithm);
        let received = 0;
        output = fs.createWriteStream(partial);
        output.on("error", fail);
        response.on("error", fail);
        response.on("aborted", () => fail(new Error("Update-Download wurde abgebrochen")));
        response.on("data", (chunk) => {
          if (settled) return;
          received += chunk.length;
          if (received > expectedSize) {
            response.destroy();
            return fail(new Error("Installer ist größer als angekündigt"));
          }
          hash.update(chunk);
          onProgress({ received, total: expectedSize });
        });
        response.on("end", () => {
          if (settled) return;
          output.end(() => {
            if (settled) return;
            if (received !== expectedSize) return fail(new Error("Installer wurde unvollständig übertragen"));
            const actualHash = hash.digest(hashAlgorithm === "sha256" ? "hex" : "base64");
            const hashLabel = hashAlgorithm === "sha256" ? "SHA-256" : "SHA-512";
            if (actualHash !== expectedHash) return fail(new Error(`${hashLabel}-Prüfsumme des Installers stimmt nicht`));
            try {
              fs.rmSync(target, { force: true });
              fs.renameSync(partial, target);
            } catch (error) {
              return fail(error);
            }
            settled = true;
            clearTimeout(deadline);
            resolve(target);
          });
        });
        response.pipe(output, { end: false });
      });
      request.setTimeout(idleTimeoutMs, () => fail(new Error("Update-Download reagiert nicht mehr")));
      request.on("error", fail);
    }

    fetch(installer.url, 0);
  });
}

module.exports = { downloadInstaller, isTrustedDownloadHost };
