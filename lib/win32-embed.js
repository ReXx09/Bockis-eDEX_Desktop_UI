const fs = require("fs");
const path = require("path");
const { spawn, execFile } = require("child_process");
const { app, shell } = require("electron");
const { createTaskbarWindowSampler } = require("./taskbar-window-sampler");
const { largestWindow, parseWindowList } = require("./window-list-parser");

const embedded = new Map();
const appOwnedWindows = new Map();
const generatedScriptPaths = new Map();
const browserWindowWatchers = new Map();

function ensureGeneratedScript(name, source) {
  const file = path.join(app.getPath("userData"), name);
  const contents = `\uFEFF${String(source).replace(/^[ \t]+/gm, "").trim()}\r\n`;
  if (generatedScriptPaths.get(name) === file) return file;
  let current = "";
  try { current = fs.readFileSync(file, "utf8"); } catch {}
  if (current !== contents) fs.writeFileSync(file, contents, "utf8");
  generatedScriptPaths.set(name, file);
  return file;
}

async function resolveShortcut(filePath) {
  const value = path.resolve(String(filePath || ""));
  if (!fs.existsSync(value) || !/\.lnk$/i.test(value)) {
    return { ok: true, path: value, target: value, args: "" };
  }

  try {
    const info = shell.readShortcutLink(value);
    const target = String(info?.target || "").trim();
    return {
      ok: Boolean(target),
      path: target || value,
      target: target || value,
      args: String(info?.args || "")
    };
  } catch {
    return { ok: false, path: value, target: value, args: "" };
  }
}

async function listTopWindows(limit = 50, includeUntitled = false) {
  const output = await runNative({ command: "list" });
  return parseWindowList(output, limit, includeUntitled);
}

async function listTaskbarWindows(limit = 100) {
  return (await listTaskbarWindowsState(limit)).items;
}

function parseTaskbarWindows(output, limit) {
  return String(output || "").split(/\r?\n/).filter(Boolean).map((line) => {
    const [hwnd, pid, process, minimized, title64, processPath64] = line.split("\t");
    let title = "";
    let processPath = "";
    try { title = Buffer.from(title64 || "", "base64").toString("utf8"); } catch {}
    try { processPath = Buffer.from(processPath64 || "", "base64").toString("utf8"); } catch {}
    return { hwnd, pid: Number(pid) || 0, process, processPath, minimized: minimized === "1", title };
  }).filter((item) => item.hwnd && item.title).slice(0, limit);
}

async function listTaskbarWindowsState(limit = 100) {
  if (process.platform !== "win32") return { items: [], foreground: "" };
  const output = await taskbarSampler.read();
  const lines = output.split(/\r?\n/);
  const foreground = String(lines.shift() || "").trim();
  return { items: parseTaskbarWindows(lines.join("\n"), limit), foreground };
}

async function foregroundWindow() {
  const hwnd = await runNative({ command: "foreground" });
  return String(hwnd || "").trim();
}

async function activateWindow(hwnd) {
  return (await runNative({ command: "activate", hwnd: String(hwnd || "") })).toLowerCase() === "true";
}

async function minimizeWindow(hwnd) {
  return (await runNative({ command: "minimize", hwnd: String(hwnd || "") })).toLowerCase() === "true";
}

async function closeWindow(hwnd, pid = 0) {
  return (await runNative({ command: "close", hwnd: String(hwnd || ""), pid: Number(pid) || 0 })).toLowerCase() === "true";
}

async function setWindowVisible(hwnd, visible, pid = 0) {
  return (await runNative({
    command: "visible",
    hwnd: String(hwnd || ""),
    visible: Boolean(visible),
    pid: Number(pid) || 0
  })).toLowerCase() === "true";
}

function hwndFromBuffer(buffer) {
  if (!buffer || !buffer.length) return "";
  return (buffer.length >= 8 ? buffer.readBigUInt64LE(0) : BigInt(buffer.readUInt32LE(0))).toString();
}

const nativeTypes = `
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Diagnostics;
public static class EdexEmbed {
  const int GWL_STYLE = -16;
  const int GWL_EXSTYLE = -20;
  const int GWLP_HWNDPARENT = -8;
  const long WS_CHILD = 0x40000000L;
  const long WS_POPUP = unchecked((long)0x80000000L);
  const long WS_CAPTION = 0x00C00000L;
  const long WS_THICKFRAME = 0x00040000L;
  const long WS_MINIMIZEBOX = 0x00020000L;
  const long WS_MAXIMIZEBOX = 0x00010000L;
  const long WS_SYSMENU = 0x00080000L;
  const uint SWP_NOZORDER = 0x0004;
  const uint SWP_NOACTIVATE = 0x0010;
  const uint SWP_FRAMECHANGED = 0x0020;
  const uint SWP_NOOWNERZORDER = 0x0200;
  const int SW_RESTORE = 9;
  const int SW_MINIMIZE = 6;
  const int SW_SHOWNA = 8;
  const uint GW_OWNER = 4;
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lp);
  public delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr lp);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hwnd, uint cmd);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int max);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
  [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hgt, uint flags);
  [StructLayout(LayoutKind.Sequential)] public struct Point { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h, ref Point p);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetActiveWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetFocus(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetFocus();
  [DllImport("user32.dll")] public static extern bool IsChild(IntPtr parent, IntPtr child);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint attach, uint attachTo, bool attachState);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  static long GetStyle(IntPtr h, int i) { return GetWindowLongPtr(h, i).ToInt64(); }
  static void PutStyle(IntPtr h, int i, long v) { SetWindowLongPtr(h, i, new IntPtr(v)); }
  public static string List() {
    var rows = new System.Collections.Generic.List<string>();
    EnumWindows((hwnd, lp) => {
      if (!IsWindowVisible(hwnd)) return true;
      var text = new StringBuilder(512); GetWindowText(hwnd, text, text.Capacity);
      var title = text.ToString().Trim();
      uint pid; GetWindowThreadProcessId(hwnd, out pid); string proc = "";
      try { proc = Process.GetProcessById((int)pid).ProcessName + ".exe"; } catch {}
      Rect rect;
      var geometry = GetWindowRect(hwnd, out rect) ? "\\t" + RectText(rect) : "";
      rows.Add(hwnd.ToInt64() + "\\t" + pid + "\\t" + proc + "\\t" + Convert.ToBase64String(Encoding.UTF8.GetBytes(title)) + geometry);
      return true;
    }, IntPtr.Zero); return string.Join("\\n", rows);
  }
  public static string Taskbar() {
    var rows = new System.Collections.Generic.List<string>();
    EnumWindows((hwnd, lp) => {
      if (!IsWindowVisible(hwnd) || GetWindow(hwnd, GW_OWNER) != IntPtr.Zero) return true;
      var text = new StringBuilder(512); GetWindowText(hwnd, text, text.Capacity);
      var title = text.ToString().Trim();
      if (title.Length == 0) return true;
      uint pid; GetWindowThreadProcessId(hwnd, out pid); string proc = "", procPath = "";
      try {
        var process = Process.GetProcessById((int)pid);
        proc = process.ProcessName + ".exe";
        procPath = process.MainModule.FileName;
      } catch {}
      rows.Add(hwnd.ToInt64() + "\\t" + pid + "\\t" + proc + "\\t" + (IsIconic(hwnd) ? "1" : "0") + "\\t" + Convert.ToBase64String(Encoding.UTF8.GetBytes(title)) + "\\t" + Convert.ToBase64String(Encoding.UTF8.GetBytes(procPath)));
      return true;
    }, IntPtr.Zero); return string.Join("\\n", rows);
  }
  public static string TaskbarState() { return GetForegroundWindow().ToInt64() + "\\n" + Taskbar(); }
  public static string Foreground() { return GetForegroundWindow().ToInt64().ToString(); }
  static bool Local(IntPtr host, ref int x, ref int y) { var p = new Point { X = x, Y = y }; if (!ScreenToClient(host, ref p)) return false; x = p.X; y = p.Y; return true; }
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hwnd);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  static string RectText(Rect r) { return r.Left + "|" + r.Top + "|" + (r.Right-r.Left) + "|" + (r.Bottom-r.Top); }
  static bool NormalWindow(IntPtr hwnd, uint expectedPid) {
    uint pid;
    GetWindowThreadProcessId(hwnd, out pid);
    return pid != 0 && pid == expectedPid && IsWindowVisible(hwnd) && !IsIconic(hwnd) && !IsZoomed(hwnd)
      && GetWindow(hwnd, GW_OWNER) == IntPtr.Zero && (GetStyle(hwnd, GWL_STYLE) & WS_CHILD) == 0;
  }
  public static string GridWindows() {
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
      var rows = new System.Collections.Generic.List<string>();
      EnumWindows((hwnd, lp) => {
        if (!IsWindowVisible(hwnd) || IsIconic(hwnd) || GetWindow(hwnd, GW_OWNER) != IntPtr.Zero) return true;
        var title = new StringBuilder(2);
        if (GetWindowText(hwnd, title, title.Capacity) == 0) return true;
        uint pid;
        GetWindowThreadProcessId(hwnd, out pid);
        Rect rect;
        if (GetWindowRect(hwnd, out rect)) rows.Add(hwnd.ToInt64() + "|" + pid + "|" + (NormalWindow(hwnd, pid) ? "1" : "0") + "|" + RectText(rect));
        return true;
      }, IntPtr.Zero);
      return string.Join("\\n", rows);
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static string GridMove(IntPtr hwnd, uint pid, int x, int y, int w, int h, string expected) {
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
      Rect before, after;
      if (!NormalWindow(hwnd, pid) || !GetWindowRect(hwnd, out before)) return "";
      if (expected.Length > 0 && RectText(before) != expected) return "";
      if (!SetWindowPos(hwnd, IntPtr.Zero, x, y, w, h, SWP_NOZORDER | SWP_NOACTIVATE) ||
          !GetWindowRect(hwnd, out after)) return "";
      return RectText(before) + "|" + RectText(after);
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static string Dock(IntPtr child, IntPtr host, uint expectedPid, int x, int y, int w, int h) {
    if (!IsWindow(child) || !IsWindow(host)) return "false";
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
    if (!Local(host, ref x, ref y)) return "false";
    Rect originalBounds;
    if (!GetWindowRect(child, out originalBounds)) return "false";
    uint windowPid; GetWindowThreadProcessId(child, out windowPid);
    if (expectedPid == 0 || windowPid != expectedPid || (GetStyle(child, GWL_STYLE) & WS_CHILD) != 0) return "false";
    bool wasVisible = IsWindowVisible(child), wasMinimized = IsIconic(child);
    long style = GetStyle(child, GWL_STYLE), ex = GetStyle(child, GWL_EXSTYLE);
    IntPtr owner = GetWindow(child, GW_OWNER);
    PutStyle(child, GWL_STYLE, (style & ~(WS_POPUP | WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU)) | WS_CHILD);
    SetParent(child, host);
    ShowWindow(child, SW_RESTORE);
    bool ok = GetParent(child) == host && SetWindowPos(child, IntPtr.Zero, x, y, w, h, SWP_NOACTIVATE | SWP_FRAMECHANGED);
    if (!ok) {
      SetParent(child, IntPtr.Zero);
      PutStyle(child, GWL_STYLE, style);
      PutStyle(child, GWL_EXSTYLE, ex);
      SetWindowLongPtr(child, GWLP_HWNDPARENT, owner);
      SetWindowPos(child, IntPtr.Zero, originalBounds.Left, originalBounds.Top,
        originalBounds.Right - originalBounds.Left, originalBounds.Bottom - originalBounds.Top,
        SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_NOOWNERZORDER);
      ShowWindow(child, wasMinimized ? SW_MINIMIZE : (wasVisible ? SW_SHOWNA : 0));
      return "false";
    }
    return "true|" + owner.ToInt64() + "|" + style + "|" + ex + "|"
      + originalBounds.Left + "|" + originalBounds.Top + "|"
      + (originalBounds.Right - originalBounds.Left) + "|" + (originalBounds.Bottom - originalBounds.Top)
      + "|" + windowPid + "|" + (wasVisible ? "1" : "0") + "|" + (wasMinimized ? "1" : "0");
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static string DockOwned(IntPtr child, IntPtr owner, uint expectedPid, int x, int y, int w, int h) {
    if (!IsWindow(child) || !IsWindow(owner) || (GetStyle(child, GWL_STYLE) & WS_CHILD) != 0) return "false";
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
      Rect originalBounds;
      if (!GetWindowRect(child, out originalBounds)) return "false";
      uint windowPid; GetWindowThreadProcessId(child, out windowPid);
      if (expectedPid == 0 || windowPid != expectedPid) return "false";
      bool wasVisible = IsWindowVisible(child), wasMinimized = IsIconic(child);
      long style = GetStyle(child, GWL_STYLE), ex = GetStyle(child, GWL_EXSTYLE);
      IntPtr originalOwner = GetWindow(child, GW_OWNER);
      PutStyle(child, GWL_STYLE, (style & ~(WS_CHILD | WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU)) | WS_POPUP);
      SetWindowLongPtr(child, GWLP_HWNDPARENT, owner);
      ShowWindow(child, SW_RESTORE);
      bool ok = GetWindow(child, GW_OWNER) == owner
        && SetWindowPos(child, IntPtr.Zero, x, y, w, h, SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_NOOWNERZORDER);
      if (!ok) {
        SetWindowLongPtr(child, GWLP_HWNDPARENT, originalOwner);
        PutStyle(child, GWL_STYLE, style);
        PutStyle(child, GWL_EXSTYLE, ex);
        SetWindowPos(child, IntPtr.Zero, originalBounds.Left, originalBounds.Top,
          originalBounds.Right - originalBounds.Left, originalBounds.Bottom - originalBounds.Top,
          SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_NOOWNERZORDER);
        ShowWindow(child, wasMinimized ? SW_MINIMIZE : (wasVisible ? SW_SHOWNA : 0));
        return "false";
      }
      return "true|" + originalOwner.ToInt64() + "|" + style + "|" + ex + "|"
        + originalBounds.Left + "|" + originalBounds.Top + "|"
        + (originalBounds.Right - originalBounds.Left) + "|" + (originalBounds.Bottom - originalBounds.Top)
        + "|" + windowPid + "|" + (wasVisible ? "1" : "0") + "|" + (wasMinimized ? "1" : "0");
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static string Parent(IntPtr child) {
    return IsWindow(child) ? GetParent(child).ToInt64().ToString() : "0";
  }
  public static string Owner(IntPtr child) {
    return IsWindow(child) ? GetWindow(child, GW_OWNER).ToInt64().ToString() : "0";
  }
  public static string WindowPid(IntPtr child) {
    if (!IsWindow(child)) return "0";
    uint pid; GetWindowThreadProcessId(child, out pid); return pid.ToString();
  }
  public static bool OwnedAlive(IntPtr child, IntPtr owner, uint expectedPid) {
    if (!IsWindow(child) || owner == IntPtr.Zero || GetWindow(child, GW_OWNER) != owner) return false;
    uint actualPid; GetWindowThreadProcessId(child, out actualPid);
    return expectedPid != 0 && actualPid == expectedPid;
  }
  public static bool Bounds(IntPtr child, IntPtr host, uint expectedPid, int x, int y, int w, int h, int mode) {
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
      if (!IsWindow(child) || !IsWindow(host) || GetParent(child) != host) return false;
      uint actualPid; GetWindowThreadProcessId(child, out actualPid);
      if (expectedPid == 0 || actualPid != expectedPid) return false;
      // Park hidden browser children outside the host even if Chromium shows them again.
      const uint HIDE = 0x80, SHOW = 0x40, NOSIZE = 1;
      if (mode < 0) return SetWindowPos(child, IntPtr.Zero, -32000, -32000, 0, 0,
        SWP_NOACTIVATE | SWP_NOZORDER | HIDE | NOSIZE) && !IsWindowVisible(child);
      return Local(host, ref x, ref y) && SetWindowPos(child, IntPtr.Zero, x, y, w, h,
        SWP_NOACTIVATE | (mode > 0 ? SHOW : 0));
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static bool OwnedBounds(IntPtr child, IntPtr owner, uint expectedPid, int x, int y, int w, int h, int mode) {
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
      if (!IsWindow(child) || !IsWindow(owner) || GetWindow(child, GW_OWNER) != owner) return false;
      uint actualPid; GetWindowThreadProcessId(child, out actualPid);
      if (expectedPid == 0 || actualPid != expectedPid) return false;
      const uint HIDE = 0x0080, SHOW = 0x0040, NOSIZE = 0x0001;
      if (mode < 0) return SetWindowPos(child, IntPtr.Zero, -32000, -32000, 0, 0,
        SWP_NOACTIVATE | SWP_NOZORDER | SWP_NOOWNERZORDER | HIDE | NOSIZE) && !IsWindowVisible(child);
      return SetWindowPos(child, IntPtr.Zero, x, y, w, h,
        SWP_NOACTIVATE | SWP_NOOWNERZORDER | (mode > 0 ? SHOW : 0));
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static bool Release(IntPtr child, IntPtr host, IntPtr originalOwner, uint expectedPid, long style, long ex, int x, int y, int w, int h, bool wasVisible, bool wasMinimized, bool ownedTopLevel) {
    if (!IsWindow(child)) return false;
    uint actualPid; GetWindowThreadProcessId(child, out actualPid);
    if (expectedPid == 0 || actualPid != expectedPid) return false;
    var previous = SetThreadDpiAwarenessContext(new IntPtr(-4));
    try {
    long dockedStyle = GetStyle(child, GWL_STYLE), dockedEx = GetStyle(child, GWL_EXSTYLE);
    if (ownedTopLevel) {
      if (host == IntPtr.Zero || GetWindow(child, GW_OWNER) != host) return false;
      SetWindowLongPtr(child, GWLP_HWNDPARENT, originalOwner);
      if (GetWindow(child, GW_OWNER) != originalOwner) {
        SetWindowLongPtr(child, GWLP_HWNDPARENT, host);
        return false;
      }
    } else {
      if (host == IntPtr.Zero || GetParent(child) != host) return false;
      PutStyle(child, GWL_STYLE, style);
      PutStyle(child, GWL_EXSTYLE, ex);
      SetParent(child, IntPtr.Zero);
      if (GetParent(child) == host) {
        PutStyle(child, GWL_STYLE, dockedStyle);
        PutStyle(child, GWL_EXSTYLE, dockedEx);
        return false;
      }
      SetWindowLongPtr(child, GWLP_HWNDPARENT, originalOwner);
      if (GetWindow(child, GW_OWNER) != originalOwner) {
        PutStyle(child, GWL_STYLE, dockedStyle);
        PutStyle(child, GWL_EXSTYLE, dockedEx);
        SetParent(child, host);
        return false;
      }
    }
    PutStyle(child, GWL_STYLE, style);
    PutStyle(child, GWL_EXSTYLE, ex);
    bool positioned = SetWindowPos(child, IntPtr.Zero, x, y, w, h,
      SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_NOOWNERZORDER);
    ShowWindow(child, wasMinimized ? SW_MINIMIZE : (wasVisible ? SW_SHOWNA : 0));
    Rect restored;
    bool geometry = wasMinimized || (GetWindowRect(child, out restored)
      && restored.Left == x && restored.Top == y
      && restored.Right - restored.Left == w && restored.Bottom - restored.Top == h);
    return positioned && geometry
      && IsWindowVisible(child) == wasVisible && IsIconic(child) == wasMinimized
      && (ownedTopLevel ? GetWindow(child, GW_OWNER) == originalOwner
        : GetParent(child) != host && GetWindow(child, GW_OWNER) == originalOwner);
    } finally { if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous); }
  }
  public static bool Focus(IntPtr child, IntPtr host, uint expectedPid) {
    if (!IsWindowVisible(child) || GetParent(child) != host || host == IntPtr.Zero) return false;
    uint childPid, hostPid, foregroundPid;
    uint childThread = GetWindowThreadProcessId(child, out childPid);
    if (expectedPid == 0 || childPid != expectedPid) return false;
    uint hostThread = GetWindowThreadProcessId(host, out hostPid);
    uint foregroundThread = GetWindowThreadProcessId(GetForegroundWindow(), out foregroundPid);
    uint current = GetCurrentThreadId();
    var attached = new System.Collections.Generic.List<uint>();
    foreach (uint thread in new uint[] { foregroundThread, hostThread, childThread }) {
      if (thread == 0 || thread == current || attached.Contains(thread)) continue;
      if (AttachThreadInput(current, thread, true)) attached.Add(thread);
    }
    try {
      // The eDEX host must own the foreground queue before its child window
      // can receive keyboard focus. The explicit panel action authorizes this.
      AllowSetForegroundWindow(-1);
      ShowWindow(host, SW_RESTORE);
      BringWindowToTop(host);
      SetForegroundWindow(host);
      SetActiveWindow(host);
      SetFocus(child);
      IntPtr focused = GetFocus();
      return (focused == child || IsChild(child, focused)) && GetForegroundWindow() == host;
    } finally {
      for (int i = attached.Count - 1; i >= 0; i--) AttachThreadInput(current, attached[i], false);
    }
  }
  public static bool FocusOwned(IntPtr child, IntPtr owner, uint expectedPid) {
    if (!IsWindowVisible(child) || GetWindow(child, GW_OWNER) != owner || owner == IntPtr.Zero) return false;
    uint childPid, foregroundPid;
    uint childThread = GetWindowThreadProcessId(child, out childPid);
    if (expectedPid == 0 || childPid != expectedPid) return false;
    uint foregroundThread = GetWindowThreadProcessId(GetForegroundWindow(), out foregroundPid);
    uint current = GetCurrentThreadId();
    var attached = new System.Collections.Generic.List<uint>();
    foreach (uint thread in new uint[] { foregroundThread, childThread }) {
      if (thread == 0 || thread == current || attached.Contains(thread)) continue;
      if (AttachThreadInput(current, thread, true)) attached.Add(thread);
    }
    try {
      AllowSetForegroundWindow(-1);
      ShowWindow(child, SW_RESTORE);
      BringWindowToTop(child);
      SetForegroundWindow(child);
      SetActiveWindow(child);
      SetFocus(child);
      IntPtr focused = GetFocus();
      return GetForegroundWindow() == child && (focused == child || IsChild(child, focused));
    } finally {
      for (int i = attached.Count - 1; i >= 0; i--) AttachThreadInput(current, attached[i], false);
    }
  }
  public static bool Activate(IntPtr hwnd) { return IsWindow(hwnd) && ShowWindow(hwnd, SW_RESTORE) && SetForegroundWindow(hwnd); }
  public static bool Minimize(IntPtr hwnd) { return IsWindow(hwnd) && ShowWindow(hwnd, 6); }
  public static bool Close(IntPtr hwnd, uint expectedPid) {
    if (!IsWindow(hwnd)) return false;
    uint actualPid; GetWindowThreadProcessId(hwnd, out actualPid);
    if (expectedPid == 0 || actualPid != expectedPid) return false;
    if (!PostMessage(hwnd, 0x0010, IntPtr.Zero, IntPtr.Zero)) return false;
    var deadline = DateTime.UtcNow.AddSeconds(2);
    while (IsWindow(hwnd) && DateTime.UtcNow < deadline) System.Threading.Thread.Sleep(50);
    return !IsWindow(hwnd);
  }
  public static bool Visible(IntPtr hwnd, bool visible, uint expectedPid) {
    if (!IsWindow(hwnd)) return false;
    uint actualPid; GetWindowThreadProcessId(hwnd, out actualPid);
    if (expectedPid == 0 || actualPid != expectedPid) return false;
    ShowWindow(hwnd, visible ? 8 : 0);
    return true;
  }
}
"@
`;

const nativeScript = `
param([string]$Payload)
${nativeTypes}
$p = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Payload)) | ConvertFrom-Json
switch ([string]$p.command) {
  'list' { [EdexEmbed]::List() }
  'grid-windows' { [EdexEmbed]::GridWindows() }
  'grid-move' { [EdexEmbed]::GridMove([IntPtr][Int64]$p.hwnd, [uint32]$p.pid, [int]$p.x, [int]$p.y, [int]$p.w, [int]$p.h, [string]$p.expected) }
  'foreground' { [EdexEmbed]::Foreground() }
  'activate' { [EdexEmbed]::Activate([IntPtr][Int64]$p.hwnd) }
  'minimize' { [EdexEmbed]::Minimize([IntPtr][Int64]$p.hwnd) }
  'close' { [EdexEmbed]::Close([IntPtr][Int64]$p.hwnd, [uint32]$p.pid) }
  'visible' { [EdexEmbed]::Visible([IntPtr][Int64]$p.hwnd, [bool]$p.visible, [uint32]$p.pid) }
  'dock' { [EdexEmbed]::Dock([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid, [int]$p.x, [int]$p.y, [int]$p.w, [int]$p.h) }
  'dock-owned' { [EdexEmbed]::DockOwned([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid, [int]$p.x, [int]$p.y, [int]$p.w, [int]$p.h) }
  'parent' { [EdexEmbed]::Parent([IntPtr][Int64]$p.hwnd) }
  'owner' { [EdexEmbed]::Owner([IntPtr][Int64]$p.hwnd) }
  'pid' { [EdexEmbed]::WindowPid([IntPtr][Int64]$p.hwnd) }
  'owned-alive' { [EdexEmbed]::OwnedAlive([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid) }
  'bounds' { [EdexEmbed]::Bounds([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid, [int]$p.x, [int]$p.y, [int]$p.w, [int]$p.h, [int]$p.mode) }
  'owned-bounds' { [EdexEmbed]::OwnedBounds([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid, [int]$p.x, [int]$p.y, [int]$p.w, [int]$p.h, [int]$p.mode) }
  'release' { [EdexEmbed]::Release([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [IntPtr][Int64]$p.originalOwner, [uint32]$p.pid, [Int64]$p.style, [Int64]$p.exStyle, [int]$p.x, [int]$p.y, [int]$p.w, [int]$p.h, [bool]$p.wasVisible, [bool]$p.wasMinimized, [bool]$p.ownedTopLevel) }
  'focus' { [EdexEmbed]::Focus([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid) }
  'focus-owned' { [EdexEmbed]::FocusOwned([IntPtr][Int64]$p.hwnd, [IntPtr][Int64]$p.host, [uint32]$p.pid) }
}
`;

const taskbarSampler = createTaskbarWindowSampler(() => {
  const script = `
    $ErrorActionPreference = 'Stop'
    ${nativeTypes}
    while (($command = [Console]::ReadLine()) -ne $null) {
      if ($command -ne 'state') { continue }
      try {
        $bytes = [Text.Encoding]::UTF8.GetBytes([EdexEmbed]::TaskbarState())
        [Console]::WriteLine('ok ' + [Convert]::ToBase64String($bytes))
      } catch {
        [Console]::WriteLine('err')
      }
    }
  `;
  const scriptPath = ensureGeneratedScript("edex-taskbar-window-sampler.ps1", script);
  return spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", scriptPath], {
    windowsHide: true, stdio: ["pipe", "pipe", "ignore"]
  });
});

function runNative(command) {
  if (process.platform !== "win32") return Promise.resolve("");
  const payload = Buffer.from(JSON.stringify(command), "utf8").toString("base64");
  const scriptPath = ensureGeneratedScript("edex-win32-embed.ps1", nativeScript);
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", scriptPath, payload], {
        windowsHide: true, stdio: ["ignore", "pipe", "ignore"]
      });
    } catch {
      resolve("");
      return;
    }
    let output = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.on("error", () => resolve(""));
    child.on("close", () => resolve(output.trim()));
  });
}

function stopBrowserWindowWatcher(hwnd) {
  const key = String(hwnd || "");
  const watcher = browserWindowWatchers.get(key);
  if (!watcher) return;
  browserWindowWatchers.delete(key);
  try { watcher.kill(); } catch { /* The watcher may already have exited. */ }
}

function watchBrowserWindow(hwnd, host, pid, onClosed) {
  if (process.platform !== "win32" || typeof onClosed !== "function") return;
  const key = String(hwnd);
  const script = `
param([Int64]$childHwnd, [Int64]$ownerHwnd, [UInt32]$windowPid)
$ErrorActionPreference = 'Stop'
${nativeTypes}
while ([EdexEmbed]::OwnedAlive([IntPtr]$childHwnd, [IntPtr]$ownerHwnd, $windowPid)) {
  Start-Sleep -Milliseconds 750
}
[Console]::WriteLine('closed')
`;
  let child;
  try {
    const scriptPath = ensureGeneratedScript("edex-browser-window-watch.ps1", script);
    child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", scriptPath,
      key, String(host), String(pid)], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  } catch { return; }
  let output = "";
  child.stdout?.setEncoding("utf8");
  child.stdout?.on("data", chunk => { output += chunk; });
  browserWindowWatchers.set(key, child);
  child.once("error", () => {
    if (browserWindowWatchers.get(key) === child) browserWindowWatchers.delete(key);
  });
  child.once("close", () => {
    if (browserWindowWatchers.get(key) === child) browserWindowWatchers.delete(key);
    if (!output.includes("closed") || !embedded.has(key) || !appOwnedWindows.get(key)?.browser) return;
    try { onClosed({ hwnd: key, pid: Number(pid) }); } catch { /* The renderer may have closed. */ }
  });
}

function parseWindowsArgs(value) {
  const args = [];
  const pattern = /"([^"\\]*(?:\\.[^"\\]*)*)"|(\S+)/g;
  let match;
  while ((match = pattern.exec(String(value || "")))) args.push(match[1] ?? match[2]);
  return args;
}

async function waitForProcessWindow(pid, timeoutMs) {
  const deadline = Date.now() + Math.max(1000, Math.min(30000, Number(timeoutMs) || 15000));
  while (Date.now() < deadline) {
    const match = largestWindow((await listTopWindows(50, true)).filter((item) => item.pid === pid));
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return "";
}

async function waitForWindowProcess(processName, timeoutMs) {
  const deadline = Date.now() + Math.max(1000, Math.min(30000, Number(timeoutMs) || 15000));
  const wanted = String(processName || "").toLowerCase();
  while (Date.now() < deadline) {
    const match = largestWindow((await listTopWindows(50, true)).filter((item) => String(item.process || "").toLowerCase() === wanted));
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return "";
}

async function waitForNewWindowProcess(processName, existingWindows, timeoutMs) {
  const deadline = Date.now() + Math.max(1000, Math.min(30000, Number(timeoutMs) || 15000));
  const wanted = String(processName || "").toLowerCase();
  const existing = new Set((existingWindows || []).map(item => String(item.hwnd)));
  while (Date.now() < deadline) {
    const match = largestWindow((await listTopWindows(100, true)).filter(item =>
      String(item.process || "").toLowerCase() === wanted && !existing.has(String(item.hwnd))
    ));
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return "";
}

function waitForChildSpawn(child) {
  return new Promise(resolve => {
    const cleanup = () => {
      child.removeListener("spawn", onSpawn);
      child.removeListener("error", onError);
    };
    const onSpawn = () => { cleanup(); resolve({ ok: true }); };
    const onError = error => { cleanup(); resolve({ ok: false, error }); };
    child.once("spawn", onSpawn);
    child.once("error", onError);
  });
}

async function launchAndDock(filePath, bounds, options = {}) {
  const shortcut = await resolveShortcut(filePath);
  if (!shortcut.ok || !shortcut.target || !fs.existsSync(shortcut.target)) return { ok: false, message: "Programm oder Verknüpfungsziel nicht gefunden." };
  const launchArgs = Array.isArray(options.args) ? options.args.map((arg) => String(arg)) : parseWindowsArgs(shortcut.args);
  const existingWindows = await listTopWindows(100, true);
  let child;
  try {
    child = spawn(shortcut.target, launchArgs, { windowsHide: false });
  } catch (error) {
    const spawnCode = String(error?.code || "UNKNOWN");
    return {
      ok: false, stage: "spawn", spawnCode,
      message: `Browserstart fehlgeschlagen (${spawnCode}).`
    };
  }
  const spawned = await waitForChildSpawn(child);
  if (!spawned.ok) {
    const spawnCode = String(spawned.error?.code || "UNKNOWN");
    return {
      ok: false, stage: "spawn", spawnCode, pid: Number(child.pid) || 0,
      message: `Browserstart fehlgeschlagen (${spawnCode}).`
    };
  }
  // Chromium may hand the request to an already running Brave process. In
  // that case the launcher PID has no window, so prefer the new HWND first.
  let targetWindow = await waitForNewWindowProcess(options.processName, existingWindows, options.timeoutMs);
  if (!targetWindow && !options.requireNewWindow) {
    targetWindow = await waitForProcessWindow(child.pid, options.timeoutMs)
      || await waitForWindowProcess(options.processName, options.timeoutMs);
  }
  if (!targetWindow?.hwnd || !targetWindow.pid) {
    try { child.kill(); } catch {}
    return {
      ok: false, stage: "window-not-found", pid: child.pid,
      message: "Browser wurde gestartet, aber es wurde kein sichtbares Fenster gefunden."
    };
  }
  const hwnd = String(targetWindow.hwnd);
  const ok = await dockWindow(hwnd, options.hostHwnd, bounds.x, bounds.y, bounds.w, bounds.h, {
    expectedPid: targetWindow.pid,
    ownedTopLevel: options.ownedTopLevel === true
  });
  if (!ok) {
    const closed = await closeWindow(hwnd, targetWindow.pid);
    if (!closed) await setWindowVisible(hwnd, false, targetWindow.pid);
    return {
      ok: false, stage: "dock", hwnd, pid: child.pid, windowPid: targetWindow.pid,
      message: "Browserfenster wurde gefunden, konnte aber nicht an das Panel gebunden werden."
    };
  }
  const state = embedded.get(String(hwnd));
  if (options.closeOnQuit) appOwnedWindows.set(String(hwnd), {
    ...state, browser: true, mediaBrowser: options.mediaBrowser === true
  });
  if (options.closeOnQuit && typeof options.onWindowClosed === "function") {
    let notified = false;
    const notifyClosed = () => {
      if (notified) return;
      const current = appOwnedWindows.get(String(hwnd));
      if (!embedded.has(String(hwnd)) || !current?.browser) return;
      notified = true;
      stopBrowserWindowWatcher(hwnd);
      try { options.onWindowClosed({ hwnd, pid: Number(state?.windowPid || targetWindow.pid) }); }
      catch { /* The renderer may have closed. */ }
    };
    watchBrowserWindow(hwnd, state?.host, state?.windowPid || targetWindow.pid, notifyClosed);
    if (Number(state?.windowPid || targetWindow.pid) === Number(child.pid)) {
      if (child.exitCode !== null || child.signalCode !== null) notifyClosed();
      else child.once("close", notifyClosed);
    }
  }
  return { ok: true, hwnd, pid: child.pid, windowPid: state?.windowPid || targetWindow.pid };
}

async function dockWindow(hwnd, hostHwnd, x, y, w, h, options = {}) {
  if (!hwnd || !hostHwnd) return false;
  const expectedPid = Number(options.expectedPid);
  if (!Number.isInteger(expectedPid) || expectedPid <= 0 || expectedPid > 0xffffffff) return false;
  const ownedTopLevel = options.ownedTopLevel === true;
  const result = await runNative({ command: ownedTopLevel ? "dock-owned" : "dock", hwnd, host: hostHwnd, pid: expectedPid, x, y, w, h });
  const [ok, originalOwner, style, exStyle, left, top, width, height, windowPid, wasVisible, wasMinimized] = result.split("|");
  if (ok !== "true") return false;
  const state = {
    host: String(hostHwnd), originalOwner: originalOwner || "0",
    style: Number(style) || 0, exStyle: Number(exStyle) || 0,
    x: Number(left) || 0, y: Number(top) || 0,
    w: Number(width) || 0, h: Number(height) || 0,
    windowPid: Number(windowPid) || 0,
    wasVisible: wasVisible === "1", wasMinimized: wasMinimized === "1",
    ownedTopLevel
  };
  await new Promise((resolve) => setTimeout(resolve, 100));
  const actualParent = await runNative({ command: ownedTopLevel ? "owner" : "parent", hwnd });
  const actualPid = await runNative({ command: "pid", hwnd });
  if (actualParent !== String(hostHwnd) || actualPid !== String(expectedPid)) {
    await runNative({ command: "release", hwnd, ...state, pid: state.windowPid });
    return false;
  }
  embedded.set(String(hwnd), state);
  return true;
}

async function setDockBounds(hwnd, hostHwnd, x, y, w, h, mode = 0) {
  const state = embedded.get(String(hwnd));
  if (!state || state.host !== String(hostHwnd)) return false;
  return /^true$/i.test(await runNative({
    command: state.ownedTopLevel ? "owned-bounds" : "bounds",
    hwnd, host: hostHwnd, pid: state.windowPid, x, y, w, h, mode
  }));
}

async function setMediaBrowserBounds(hwnd, host, bounds) {
  const state = appOwnedWindows.get(String(hwnd));
  if (!state?.mediaBrowser || state.host !== String(host) || !embedded.has(String(hwnd))) return false;
  const { x, y, w, h } = bounds || {};
  const output = await runNative({
    command: state.ownedTopLevel ? "owned-bounds" : "bounds",
    hwnd, host, pid: state.windowPid, x, y, w, h, mode: bounds ? 1 : -1
  });
  return /^true$/i.test(output);
}

async function releaseEmbed(hwnd) {
  const key = String(hwnd);
  stopBrowserWindowWatcher(key);
  const state = embedded.get(key);
  if (!state) return false;
  const output = await runNative({ command: "release", hwnd: key, ...state, pid: state.windowPid });
  if (/^true$/i.test(output)) {
    embedded.delete(key);
    appOwnedWindows.delete(key);
    return true;
  }
  const [relation, actualPid] = await Promise.all([
    runNative({ command: state.ownedTopLevel ? "owner" : "parent", hwnd: key }),
    runNative({ command: "pid", hwnd: key })
  ]);
  if (actualPid === "0" || (/^\d+$/.test(actualPid) && actualPid !== String(state.windowPid))
      || (actualPid === String(state.windowPid) && relation !== state.host)) {
    embedded.delete(key);
    appOwnedWindows.delete(key);
  }
  return false;
}

async function closeEmbed(hwnd, hostHwnd) {
  const key = String(hwnd || "");
  stopBrowserWindowWatcher(key);
  const state = embedded.get(key) || appOwnedWindows.get(key);
  if (!state || (hostHwnd && state.host !== String(hostHwnd))) return false;
  // Hide the media child before requesting WM_CLOSE. Chromium may take
  // several seconds to exit, or leave a pending close confirmation.
  if (state.mediaBrowser && embedded.has(key)) await setMediaBrowserBounds(key, state.host, null);
  const closed = await closeWindow(key, state.windowPid);
  if (closed) {
    embedded.delete(key);
    appOwnedWindows.delete(key);
    return true;
  }
  const actualPid = await runNative({ command: "pid", hwnd: key });
  if (actualPid === "0" || (/^\d+$/.test(actualPid) && actualPid !== String(state.windowPid))) {
    embedded.delete(key);
    appOwnedWindows.delete(key);
    return true;
  }
  await setWindowVisible(key, false, state.windowPid);
  return false;
}

function browserChildren(host) {
  return [...embedded.keys()].filter(hwnd => {
    const state = appOwnedWindows.get(hwnd);
    return state?.browser && state.host === String(host);
  });
}

async function focusDock(hwnd, host) {
  const state = embedded.get(String(hwnd));
  if (!host || state?.host !== String(host)) return false;
  return /^true$/i.test(await runNative({
    command: state.ownedTopLevel ? "focus-owned" : "focus", hwnd, host, pid: state.windowPid
  }));
}

async function ownedWindowAlive(hwnd, host) {
  const key = String(hwnd || "");
  const state = embedded.get(key);
  if (!state?.ownedTopLevel || !host || state.host !== String(host)) return false;
  return /^true$/i.test(await runNative({
    command: "owned-alive", hwnd: key, host: String(host), pid: state.windowPid
  }));
}

// Print only the owned child window. No desktop enumeration or temporary image files.
const printChildScript = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class PanelImage {
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr child);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr child, int command);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr child, IntPtr dc, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr child, out System.Drawing.Rectangle rect);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
}
"@ -ReferencedAssemblies System.Drawing
[void][PanelImage]::SetThreadDpiAwarenessContext([IntPtr](-4))
$child = [IntPtr][Int64]$env:BOCKIS_CHILD
if ([PanelImage]::GetParent($child) -ne [IntPtr][Int64]$env:BOCKIS_HOST) { exit 1 }
$r = New-Object System.Drawing.Rectangle
if (![PanelImage]::GetWindowRect($child, [ref]$r)) { exit 1 }
# RECT contains right and bottom, not width and height.
$w = $r.Width - $r.X
$h = $r.Height - $r.Y
if ($w -lt 1 -or $h -lt 1 -or $w * $h -gt 10000000) { exit 1 }
$bmp = [Drawing.Bitmap]::new($w, $h, [Drawing.Imaging.PixelFormat]::Format32bppRgb)
$graphics = [Drawing.Graphics]::FromImage($bmp)
$dc = $graphics.GetHdc()
try { $ok = [PanelImage]::PrintWindow($child, $dc, 2) }
finally { $graphics.ReleaseHdc($dc); $graphics.Dispose() }
if (!$ok -or [PanelImage]::GetParent($child) -ne [IntPtr][Int64]$env:BOCKIS_HOST) { exit 1 }
[void][PanelImage]::ShowWindow($child, 0)
$factor = [Math]::Min(1.0, [Math]::Min([int]$env:BOCKIS_WIDTH / $w, [int]$env:BOCKIS_HEIGHT / $h))
$size = New-Object Drawing.Size([Math]::Max(1,[int]($w*$factor)), [Math]::Max(1,[int]($h*$factor)))
$preview = New-Object Drawing.Bitmap($bmp, $size)
$stream = New-Object IO.MemoryStream
$preview.Save($stream, [Drawing.Imaging.ImageFormat]::Jpeg)
[Console]::Write([Convert]::ToBase64String($stream.ToArray()))
$stream.Dispose()
$preview.Dispose()
$bmp.Dispose()
`;

async function hideEmbedWithPreview(hwnd, host, width, height, expectedPid) {
  const state = embedded.get(String(hwnd));
  if (process.platform !== "win32" || !state || !host || state.host !== String(host)
      || Number(expectedPid) !== state.windowPid || state.capturing) return {ok:false};
  state.capturing = true;
  try {
    const encoded = Buffer.from(printChildScript, "utf16le").toString("base64");
    const env = {...process.env, BOCKIS_CHILD:String(hwnd), BOCKIS_HOST:String(host),
      BOCKIS_WIDTH:String(Math.max(80, Math.min(1200, Math.round(Number(width) || 640)))),
      BOCKIS_HEIGHT:String(Math.max(60, Math.min(800, Math.round(Number(height) || 420))))};
    const image = await new Promise(resolve => {
      execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
        {env, windowsHide:true, timeout:2200, maxBuffer:2*1024*1024},
        (error, stdout) => resolve(error ? "" : stdout.trim()));
    });
    if (embedded.get(String(hwnd)) !== state) return {ok:false};
    if (image.startsWith("/9j/")) return {ok:true, dataUrl:"data:image/jpeg;base64," + image};
    // An unavailable or timed-out image must not leave the window over the menu.
    const parent = await runNative({command:"parent", hwnd});
    return {ok:parent === state.host && await setWindowVisible(hwnd, false, state.windowPid)};
  } finally { state.capturing = false; }
}

async function releaseAllEmbeds() {
  const results = await mapConcurrent([...embedded.keys()], 4, hwnd => releaseEmbed(hwnd));
  return results.every(Boolean);
}

async function closeAllEmbeds() {
  const results = await mapConcurrent([...embedded.keys()], 4, async hwnd => {
    if (appOwnedWindows.has(hwnd)) return closeEmbed(hwnd);
    const released = await releaseEmbed(hwnd);
    if (!released) {
      const state = embedded.get(hwnd);
      await setWindowVisible(hwnd, false, state?.windowPid);
    }
    return released;
  });
  return results.every(Boolean);
}

async function releaseEmbedsForHost(host) {
  const hostKey = String(host || "");
  if (!hostKey) return false;
  const handles = [...embedded.entries()]
    .filter(([, state]) => state.host === hostKey)
    .map(([hwnd]) => hwnd);
  const results = await mapConcurrent(handles, 4, async hwnd => {
    if (appOwnedWindows.has(hwnd)) return closeEmbed(hwnd, hostKey);
    const released = await releaseEmbed(hwnd);
    if (!released) {
      const state = embedded.get(hwnd);
      await setWindowVisible(hwnd, false, state?.windowPid);
    }
    return released;
  });
  return results.every(Boolean);
}

async function mapConcurrent(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(items.length, Math.max(1, limit)) }, async () => {
    while (next < items.length) {
      const index = next++;
      try { results[index] = await worker(items[index]); }
      catch { results[index] = false; }
    }
  }));
  return results;
}

function stopEmbedDaemon() {
  for (const hwnd of browserWindowWatchers.keys()) stopBrowserWindowWatcher(hwnd);
  taskbarSampler.stop();
}

function readGridRect(values) {
  const [x, y, w, h] = values.map(Number);
  return values.length === 4 && [x,y,w,h].every(Number.isSafeInteger) && w > 0 && h > 0 ? { x,y,w,h } : null;
}

async function listGridWindows() {
  const result = await runNative({ command: "grid-windows" });
  return result.split(/\r?\n/).flatMap(line => {
    const [hwnd, pid, normal, ...values] = line.split("|");
    const rect = readGridRect(values);
    return rect && /^-?\d+$/.test(hwnd) ? [{ hwnd, pid: Number(pid), normal: normal === "1", ...rect }] : [];
  });
}

async function moveGridWindow(hwnd, pid, bounds, expected) {
  if (embedded.has(hwnd)) return null;
  const output = await runNative({ command: "grid-move", hwnd, pid, ...bounds,
    expected: expected ? [expected.x, expected.y, expected.w, expected.h].join("|") : "" });
  const values = output.split("|");
  const before = readGridRect(values.slice(0, 4));
  const after = readGridRect(values.slice(4));
  return before && after ? { before, after } : null;
}

module.exports = {
  listGridWindows,
  moveGridWindow,
  resolveShortcut,
  listTopWindows,
  listTaskbarWindows,
  listTaskbarWindowsState,
  foregroundWindow,
  activateWindow,
  minimizeWindow,
  closeWindow,
  setWindowVisible,
  hwndFromBuffer,
  launchAndDock,
  dockWindow,
  setDockBounds,
  setMediaBrowserBounds,
  releaseEmbed,
  closeEmbed,
  browserChildren,
  focusDock,
  ownedWindowAlive,
  hideEmbedWithPreview,
  releaseAllEmbeds,
  closeAllEmbeds,
  releaseEmbedsForHost,
  stopEmbedDaemon
};
