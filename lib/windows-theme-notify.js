"use strict";

const { spawn } = require("child_process");

// Explorer, Start, the taskbar and already running apps cache immersive colors.
// They only reload accent/dark-mode values after a WM_SETTINGCHANGE broadcast;
// UpdatePerUserSystemParameters alone does not send "ImmersiveColorSet".
const BROADCAST_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "Add-Type -Namespace BockisShell -Name Notify -MemberDefinition '[DllImport(\"user32.dll\", CharSet = CharSet.Unicode)] public static extern System.IntPtr SendMessageTimeout(System.IntPtr hWnd, uint msg, System.UIntPtr wParam, string lParam, uint flags, uint timeout, out System.UIntPtr result);'",
  "$result = [UIntPtr]::Zero",
  "foreach ($area in @('ImmersiveColorSet', 'WindowsThemeElement', 'TraySettings')) { [void][BockisShell.Notify]::SendMessageTimeout([IntPtr]0xffff, 0x1A, [UIntPtr]::Zero, $area, 2, 3000, [ref]$result) }"
].join("\n");

function encodedBroadcastScript() {
  return Buffer.from(BROADCAST_SCRIPT, "utf16le").toString("base64");
}

function createWindowsThemeNotifier({
  spawnProcess = spawn,
  platform = process.platform,
  delay = 250,
  schedule = setTimeout,
  cancel = clearTimeout
} = {}) {
  let timer = null;
  function run() {
    timer = null;
    const options = { windowsHide: true, stdio: "ignore" };
    const children = [
      spawnProcess("rundll32.exe", ["user32.dll,UpdatePerUserSystemParameters"], options),
      spawnProcess("powershell.exe", [
        "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
        "-EncodedCommand", encodedBroadcastScript()
      ], options)
    ];
    for (const child of children) {
      if (child && typeof child.on === "function") child.on("error", () => {});
    }
  }
  // Theme syncs often arrive in bursts; one broadcast per burst is enough.
  return function notifyWindowsThemeChange() {
    if (platform !== "win32") return false;
    if (timer) cancel(timer);
    timer = schedule(run, delay);
    return true;
  };
}

module.exports = { BROADCAST_SCRIPT, createWindowsThemeNotifier, encodedBroadcastScript };
