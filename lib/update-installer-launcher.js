"use strict";

const { spawn } = require("child_process");
const { installerIntegrity } = require("./update-installer");
const { versionParts } = require("./update-checker");
const { powershellCommand, powershellString, signerFingerprintScript } = require("./windows-authenticode");

function buildElevatedLaunchCommand({ file, installer, publisher, version }, installPath, windowsRoot) {
  const { size, algorithm, hash } = installerIntegrity(installer);
  if (!file || (publisher && !/^[A-F0-9]{64}$/.test(publisher))) {
    throw new Error("Ungültige Update-Herausgeberdaten");
  }
  const parts = versionParts(version);
  if (!parts || parts.some(part => part > 65535)) throw new Error("Ungültige Windows-Version des Update-Installers");
  const expectedVersion = [parts[0], parts[1], parts[2], parts[3] || 0].join(".");
  const destination = Buffer.from(String(installPath), "utf16le").toString("base64");
  return powershellCommand(`
    $ErrorActionPreference = 'Stop'
    ${signerFingerprintScript}
    $installer = ${powershellString(file)}
    $updateArgument = '/BOCKISUPDATE=${destination}'
    try {
      $directory = Split-Path -LiteralPath $installer
      foreach ($entry in @($directory, $installer)) {
        if ([IO.File]::GetAttributes($entry) -band [IO.FileAttributes]::ReparsePoint) {
          throw 'Der Installer-Pfad verweist auf eine Umleitung.'
        }
      }
      $stream = [IO.File]::Open($installer, 'Open', 'Read', 'Read')
      try {
        if ($stream.Length -ne ${size}) { throw 'Die Installer-Größe hat sich nach dem Download geändert.' }
        $hasher = [Security.Cryptography.${algorithm.toUpperCase()}]::Create()
        try { $actual = [BitConverter]::ToString($hasher.ComputeHash($stream)).Replace('-', '') }
        finally { $hasher.Dispose() }
        if ($actual -ne '${hash}') { throw '${algorithm.toUpperCase()}-Prüfsumme hat sich nach dem Download geändert.' }
        $signature = Get-AuthenticodeSignature -LiteralPath $installer
        if ('${publisher}') {
          if ((Get-SignerFingerprint $installer) -cne '${publisher}') { throw 'Installer-Signatur oder Herausgeber stimmt nicht.' }
        } elseif ($signature.Status -ne 'NotSigned') {
          throw 'Der unsignierte Update-Installer weist eine unerwartete Signatur auf.'
        }
        $metadata = [Diagnostics.FileVersionInfo]::GetVersionInfo($installer)
        $version = '{0}.{1}.{2}.{3}' -f $metadata.FileMajorPart, $metadata.FileMinorPart, $metadata.FileBuildPart, $metadata.FilePrivatePart
        if ($metadata.ProductName -cne 'Bockis-eDEX Desktop UI' -or $version -ne '${expectedVersion}') {
          throw 'Produkt oder Windows-Version des signierten Installers stimmt nicht.'
        }
        Start-Process -FilePath $installer -ArgumentList $updateArgument -WorkingDirectory ([Environment]::SystemDirectory) -Verb RunAs -ErrorAction Stop
      } finally { $stream.Dispose() }
      exit 0
    } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }
  `, windowsRoot);
}

async function launchElevatedUpdateInstaller(update, installPath, {
  spawnProcess = spawn,
  windowsRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows"
} = {}) {
  const command = buildElevatedLaunchCommand(update, installPath, windowsRoot);
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawnProcess(command.executable, command.args, {
        stdio: ["ignore", "ignore", "pipe"],
        windowsHide: true
      });
    } catch (error) {
      reject(error);
      return;
    }

    let stderr = "";
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk) => {
      if (stderr.length < 4096) stderr += String(chunk).slice(0, 4096 - stderr.length);
    });
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      const detail = stderr.trim() || (signal ? `Signal ${signal}` : `Exitcode ${code}`);
      reject(new Error(`Der Update-Installer konnte nicht mit Administratorrechten gestartet werden: ${detail}`));
    });
  });
}

module.exports = { buildElevatedLaunchCommand, launchElevatedUpdateInstaller };
