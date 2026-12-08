"use strict";

const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);

function powershellString(value) {
  const encoded = Buffer.from(String(value), "utf16le").toString("base64");
  return `[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encoded}'))`;
}

function powershellCommand(script, windowsRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows") {
  const command = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; $ProgressPreference = 'SilentlyContinue'; " + script;
  return {
    executable: path.join(windowsRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
    args: ["-NoLogo", "-NoProfile", "-WindowStyle", "Hidden", "-EncodedCommand", Buffer.from(command, "utf16le").toString("base64")]
  };
}

async function runPowerShell(script) {
  const command = powershellCommand("$ErrorActionPreference = 'Stop'; " + script);
  const { stdout } = await execFileAsync(command.executable, command.args, {
    windowsHide: true,
    timeout: 15000,
    maxBuffer: 64 * 1024
  });
  return stdout.trim();
}

const signerFingerprintScript = `
function Get-SignerFingerprint([string] $file) {
  $signature = Get-AuthenticodeSignature -LiteralPath $file
  if ($signature.Status -ne 'Valid' -or !$signature.SignerCertificate) { return }
  $hash = [Security.Cryptography.SHA256]::Create()
  try { [BitConverter]::ToString($hash.ComputeHash($signature.SignerCertificate.RawData)).Replace('-', '') }
  finally { $hash.Dispose() }
}
`;

async function readAuthenticodeFingerprint(file) {
  const fingerprint = await runPowerShell(`${signerFingerprintScript} Get-SignerFingerprint (${powershellString(file)})`);
  return /^[A-F0-9]{64}$/.test(fingerprint) ? fingerprint : "";
}

module.exports = { powershellCommand, powershellString, runPowerShell, signerFingerprintScript, readAuthenticodeFingerprint };
