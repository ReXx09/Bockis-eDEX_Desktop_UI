"use strict";

const crypto = require("crypto");
const fs = require("fs");
const https = require("https");
const path = require("path");
const { powershellString, runPowerShell } = require("./windows-authenticode");

const MAX_REDIRECTS = 5;

function isTrustedDownloadHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "github.com" || host.endsWith(".githubusercontent.com");
}

function installerIntegrity(installer) {
  const size = Number(installer?.size);
  const sha256 = String(installer?.sha256 || "").toLowerCase();
  const sha512 = String(installer?.sha512 || "");
  if (!Number.isSafeInteger(size) || size <= 0) throw new Error("Ungültige Installergröße");
  if (/^[0-9a-f]{64}$/.test(sha256)) return { size, algorithm: "sha256", hash: sha256 };
  const bytes = Buffer.from(sha512, "base64");
  if (bytes.length !== 64 || bytes.toString("base64") !== sha512) throw new Error("Ungültige Installer-Prüfsumme");
  return { size, algorithm: "sha512", hash: bytes.toString("hex") };
}

const STAGING_PREFIX = "bockis-update-";
const STAGING_DIRECTORY = /^bockis-update-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

async function createUpdateDirectory(profileDirectory) {
  const profile = path.resolve(profileDirectory);
  await fs.promises.mkdir(profile, { recursive: true });
  const entries = await fs.promises.readdir(profile, { withFileTypes: true });
  await Promise.all(entries.filter(entry => entry.isDirectory() && STAGING_DIRECTORY.test(entry.name)).map(async entry => {
    const directory = path.join(profile, entry.name);
    try {
      const info = await fs.promises.lstat(directory);
      if (info.isDirectory() && Date.now() - info.mtimeMs > 24 * 60 * 60 * 1000) await removeUpdateDirectory(directory);
    } catch { /* Leave a busy or unavailable directory for a later attempt. */ }
  }));
  const directory = path.join(profile, STAGING_PREFIX + crypto.randomUUID());
  await runPowerShell(`
    $directory = ${powershellString(directory)}
    if ([IO.Directory]::Exists($directory) -or [IO.File]::Exists($directory)) { throw 'Staging directory already exists' }
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $system = New-Object Security.Principal.SecurityIdentifier('S-1-5-18')
    $admins = New-Object Security.Principal.SecurityIdentifier('S-1-5-32-544')
    $acl.SetOwner($owner)
    foreach ($identity in @($owner, $system)) {
      $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
        $identity, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
    }
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
      $admins, 'ReadAndExecute', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
    [void] [IO.Directory]::CreateDirectory($directory, $acl)
  `);
  return directory;
}

async function removeUpdateDirectory(directory) {
  if (!STAGING_DIRECTORY.test(path.basename(directory))) return;
  const stat = await fs.promises.lstat(directory);
  if (!stat.isDirectory()) return;
  const files = await fs.promises.readdir(directory, { withFileTypes: true });
  for (const file of files) {
    if (file.isFile() && /^Bockis-eDEX-Desktop-UI-Setup-[\w.-]+\.exe(?:\.part)?$/.test(file.name)) {
      await fs.promises.unlink(path.join(directory, file.name));
    }
  }
  await fs.promises.rmdir(directory);
}

async function downloadInstaller(installer, directory, {
  onProgress = () => {},
  idleTimeoutMs = 30000,
  totalTimeoutMs = 15 * 60 * 1000,
  get = https.get
} = {}) {
  const { size: expectedSize, algorithm: hashAlgorithm, hash: expectedHash } = installerIntegrity(installer);
  const name = String(installer?.name || "");
  if (!/^[\w.-]+\.exe$/.test(name)) throw new Error("Ungültige Installer-Metadaten");
  const target = path.join(directory, name);
  const partial = `${target}.part`;

  return new Promise((resolve, reject) => {
    let settled = false;
    let request = null;
    let output = null;
    let createdPartial = false;
    const deadline = setTimeout(() => fail(new Error("Zeitüberschreitung beim Update-Download")), totalTimeoutMs);
    function fail(error) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      try { request?.destroy(); } catch { /* ignore */ }
      const cleanup = () => {
        if (createdPartial) fs.rm(partial, { force: true }, () => reject(error));
        else reject(error);
      };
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
        output = fs.createWriteStream(partial, { flags: "wx", mode: 0o600 });
        output.once("open", () => { createdPartial = true; });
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
            const actualHash = hash.digest("hex");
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

module.exports = { downloadInstaller, isTrustedDownloadHost, installerIntegrity, createUpdateDirectory, removeUpdateDirectory };
