"use strict";

const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ELEVATED_ARGUMENT = "--edex-elevated-start";
const CHECK = "$p = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()); if ($p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { exit 0 }; exit 10";

function powershell(script, { spawnImpl = spawnSync, systemRoot = process.env.SystemRoot || "C:\\Windows", timeout = 15000 } = {}) {
  return spawnImpl(path.win32.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"), [
    "-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")
  ], { windowsHide: true, encoding: "utf8", timeout });
}

function startupDecision({ platform, isPackaged, recoveryOnly, argv = [], run = powershell }) {
  if (platform !== "win32" || !isPackaged || recoveryOnly) return "continue";
  const result = run(CHECK);
  if (result?.status === 0 && !result.error) return "continue";
  if (result?.status !== 10 || result.error) return "check-failed";
  return argv.includes(ELEVATED_ARGUMENT) ? "check-failed" : "elevate";
}

function requestElevation(executable, run = powershell) {
  if (!path.win32.isAbsolute(executable) || path.win32.extname(executable).toLowerCase() !== ".exe") return false;
  // Only the known running executable and a fixed argument are accepted; no shell input or forwarded CLI arguments.
  const encodedPath = Buffer.from(executable, "utf8").toString("base64");
  const script = `$ErrorActionPreference = 'Stop'; try { $exe = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encodedPath}')); Start-Process -FilePath $exe -WorkingDirectory (Split-Path -LiteralPath $exe) -ArgumentList '${ELEVATED_ARGUMENT}' -Verb RunAs -ErrorAction Stop; exit 0 } catch { exit 1 }`;
  const result = run(script, { timeout: 0 });
  return result?.status === 0 && !result.error;
}

module.exports = { ELEVATED_ARGUMENT, startupDecision, requestElevation };
