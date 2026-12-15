"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const { PassThrough } = require("node:stream");
const path = require("node:path");
const { buildElevatedLaunchCommand, launchElevatedUpdateInstaller } = require("../lib/update-installer-launcher");

function updateFixture(file) {
  return { file, installer: { size: 15, sha256: "1".repeat(64) }, publisher: "A".repeat(64), version: "1.2.11.0" };
}

test("the bootstrapper can start from an older non-elevating updater and request UAC itself", () => {
  const root = path.join(__dirname, "..");
  const manifest = fs.readFileSync(path.join(root, "build", "tron_bootstrap.manifest"), "utf8");
  const bootstrapper = fs.readFileSync(path.join(root, "build", "tron_bootstrap.cs"), "utf8");
  assert.match(manifest, /requestedExecutionLevel level="asInvoker"/);
  assert.match(bootstrapper, /TryGetParentInstallPath/);
  assert.match(bootstrapper, /Verb = "runas"/);
  assert.match(bootstrapper, /private static extern bool AllocConsole\(\)/);
  assert.match(bootstrapper, /consoleAvailable = EnsureConsole\(\)/);
});

test("update installer launch requests elevation and preserves the current install directory", async () => {
  const installerPath = "C:\\Users\\User\\AppData\\Local\\Temp\\Bockis Setup.exe";
  const installPath = "C:\\Users\\User\\AppData\\Local\\Programs\\Bockis-eDEX Desktop UI";
  const windowsRoot = "C:\\Windows";
  const update = updateFixture(installerPath);
  const command = buildElevatedLaunchCommand(update, installPath, windowsRoot);
  const script = Buffer.from(command.args[command.args.length - 1], "base64").toString("utf16le");
  assert.equal(command.executable, path.join(windowsRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"));
  assert.match(script, /-Verb RunAs/);
  assert.match(script, /-ArgumentList \$updateArgument/);
  const open = script.indexOf("[IO.File]::Open($installer, 'Open', 'Read', 'Read')");
  const hash = script.indexOf("ComputeHash($stream)");
  const publisher = script.indexOf("(Get-SignerFingerprint $installer)");
  const metadata = script.indexOf("[Diagnostics.FileVersionInfo]::GetVersionInfo($installer)");
  const elevate = script.indexOf("Start-Process -FilePath $installer");
  assert.ok(open >= 0 && open < hash && hash < publisher && publisher < metadata && metadata < elevate);
  assert.match(script, /\$version -ne '1\.2\.11\.0'/);
  assert.ok(elevate < script.indexOf("$stream.Dispose()"));
  assert.ok(script.includes(Buffer.from(installerPath, "utf16le").toString("base64")));
  assert.ok(script.includes(Buffer.from(installPath, "utf16le").toString("base64")));

  const child = new EventEmitter();
  child.stderr = new PassThrough();
  let spawnArgs;
  const started = launchElevatedUpdateInstaller(update, installPath, {
    windowsRoot,
    spawnProcess: (...args) => {
      spawnArgs = args;
      setImmediate(() => child.emit("close", 0, null));
      return child;
    }
  });
  await started;
  assert.equal(spawnArgs[0], command.executable);
  assert.deepEqual(spawnArgs[1], command.args);
  assert.equal(spawnArgs[2].windowsHide, true);
});

test("update installer launch rejects when elevation fails", async () => {
  const child = new EventEmitter();
  child.stderr = new PassThrough();
  const started = launchElevatedUpdateInstaller(updateFixture("C:\\Temp\\Setup.exe"), "C:\\Apps\\BOCKIS", {
    spawnProcess: () => {
      setImmediate(() => {
        child.stderr.write("The operation was canceled by the user.");
        child.emit("close", 1, null);
      });
      return child;
    }
  });
  await assert.rejects(started, /Administratorrechten gestartet werden.*canceled by the user/);
});

test("launch is refused before spawning when expected integrity data is missing", async () => {
  const good = updateFixture("C:\\Temp\\Setup.exe");
  const spawnProcess = () => assert.fail("The launcher must not spawn");
  await assert.rejects(launchElevatedUpdateInstaller({ ...good, installer: { size: 15 } }, "C:\\Apps\\BOCKIS", { spawnProcess }), /Prüfsumme/);
});

test("unsigned launch verifies that the installer is actually unsigned", () => {
  const command = buildElevatedLaunchCommand({ ...updateFixture("C:\\Temp\\Setup.exe"), publisher: "" }, "C:\\Apps\\BOCKIS", "C:\\Windows");
  const script = Buffer.from(command.args[command.args.length - 1], "base64").toString("utf16le");
  assert.match(script, /\$signature\.Status -ne 'NotSigned'/);
});
