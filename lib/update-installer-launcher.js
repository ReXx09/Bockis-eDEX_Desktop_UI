"use strict";

const path = require("path");
const { spawn } = require("child_process");

function buildElevatedLaunchCommand(installerPath, installPath, windowsRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows") {
  const installer = Buffer.from(String(installerPath), "utf16le").toString("base64");
  const destination = Buffer.from(String(installPath), "utf16le").toString("base64");
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$installer = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${installer}'))`,
    `$updateArgument = '/BOCKISUPDATE=${destination}'`,
    "try { Start-Process -FilePath $installer -ArgumentList $updateArgument -Verb RunAs -ErrorAction Stop; exit 0 } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }"
  ].join("; ");
  return {
    executable: path.join(windowsRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
    args: ["-NoLogo", "-NoProfile", "-WindowStyle", "Hidden", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")]
  };
}

function launchElevatedUpdateInstaller(installerPath, installPath, {
  spawnProcess = spawn,
  windowsRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows"
} = {}) {
  const command = buildElevatedLaunchCommand(installerPath, installPath, windowsRoot);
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
