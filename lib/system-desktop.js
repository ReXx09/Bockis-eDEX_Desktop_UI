const fs = require("fs");
const { wallpaperSlot, writeGrid } = require("./storage-manager");
const path = require("path");
const { execFile } = require("child_process");
const { writeJsonAtomically } = require("./windows-theme-registry");
const { escapePsLiteral } = require("./powershell-literal");

function runPs(command, timeout = 8000) {
  return new Promise((resolve) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", command], {
      windowsHide: true,
      timeout,
      encoding: "utf8"
    }, (err, stdout) => {
      if (err) return resolve("");
      resolve(String(stdout || "").trim());
    });
  });
}

function runPsChecked(command, timeout = 8000) {
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `$ErrorActionPreference = 'Stop'\n${command}`], {
      windowsHide: true,
      timeout,
      encoding: "utf8"
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Windows-Desktop konnte nicht wiederhergestellt werden: ${String(stderr || error.message).trim()}`));
        return;
      }
      resolve(String(stdout || "").trim());
    });
  });
}

function hexRgb(hex, fallback) {
  const h = String(hex || "").replace("#", "");
  if (h.length < 6) return fallback;
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16)
  ];
}

function writeBmp(file, width, height, paint) {
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelBytes = rowSize * height;
  const buf = Buffer.alloc(54 + pixelBytes);
  buf.write("BM", 0);
  buf.writeUInt32LE(54 + pixelBytes, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelBytes, 34);

  const row = Buffer.alloc(rowSize);
  for (let y = 0; y < height; y += 1) {
    row.fill(0);
    const srcY = height - 1 - y;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, srcY, width, height);
      const o = x * 3;
      row[o] = b;
      row[o + 1] = g;
      row[o + 2] = r;
    }
    row.copy(buf, 54 + y * rowSize);
  }
  writeGrid(file, buf);
}

function gridTone(colors) {
  const bg = hexRgb(colors.light_black || colors.black, [5, 8, 13]);
  const grey = hexRgb(colors.grey, [38, 40, 40]);
  return {
    bg,
    line: [
      Math.round(bg[0] + (grey[0] - bg[0]) * 0.55),
      Math.round(bg[1] + (grey[1] - bg[1]) * 0.55),
      Math.round(bg[2] + (grey[2] - bg[2]) * 0.55)
    ]
  };
}

function allocBmp(width, height, bg) {
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelBytes = rowSize * height;
  const buf = Buffer.alloc(54 + pixelBytes);
  buf.write("BM", 0);
  buf.writeUInt32LE(54 + pixelBytes, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelBytes, 34);
  const row = Buffer.alloc(rowSize);
  for (let x = 0; x < width; x += 1) {
    const o = x * 3;
    row[o] = bg[2];
    row[o + 1] = bg[1];
    row[o + 2] = bg[0];
  }
  for (let y = 0; y < height; y += 1) row.copy(buf, 54 + y * rowSize);
  return { buf, rowSize, width, height };
}

function putPixel(buf, rowSize, width, height, x, y, rgb) {
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const o = 54 + (height - 1 - y) * rowSize + x * 3;
  buf[o] = rgb[2];
  buf[o + 1] = rgb[1];
  buf[o + 2] = rgb[0];
}

function strokeMonitorGrid(buf, rowSize, imgW, imgH, ox, oy, w, h, cell, line) {
  const c = roundCell(cell);
  for (let x = 0; x < w; x += 1) {
    if (x % c !== 0 && x !== w - 1) continue;
    for (let y = 0; y < h; y += 1) putPixel(buf, rowSize, imgW, imgH, ox + x, oy + y, line);
  }
  for (let y = 0; y < h; y += 1) {
    if (y % c !== 0 && y !== h - 1) continue;
    for (let x = 0; x < w; x += 1) putPixel(buf, rowSize, imgW, imgH, ox + x, oy + y, line);
  }
}

function writeSpanGridBmp(file, box, rects, baseCell, colors) {
  const { bg, line } = gridTone(colors);
  const { buf, rowSize, width, height } = allocBmp(box.w, box.h, bg);
  for (const r of rects) {
    strokeMonitorGrid(
      buf,
      rowSize,
      width,
      height,
      r.x - box.x,
      r.y - box.y,
      r.w,
      r.h,
      scaledGridCell(baseCell, r.w, r.h),
      line
    );
  }
  writeGrid(file, buf);
}

function writeMonitorGridBmp(file, w, h, cell, colors) {
  const { bg, line } = gridTone(colors);
  const { buf, rowSize, width, height } = allocBmp(w, h, bg);
  strokeMonitorGrid(buf, rowSize, width, height, 0, 0, w, h, cell, line);
  writeGrid(file, buf);
}

function runPsFile(script, args, timeout = 20000) {
  return new Promise((resolve) => {
    execFile("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "RemoteSigned",
      "-File",
      script,
      ...args
    ], {
      windowsHide: true,
      timeout,
      encoding: "utf8"
    }, (err, stdout) => {
      resolve(String(stdout || "").trim());
    });
  });
}

function ensureWallScript(userData) {
  const cs = path.join(userData, "edex-wall-apply.cs");
  const ps1 = path.join(userData, "edex-wall-apply.ps1");
  fs.writeFileSync(cs, WALL_COM.trim(), "utf8");
  fs.writeFileSync(ps1, [
    "param($Mode,$Arg)",
    "$code = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'edex-wall-apply.cs'))",
    "Add-Type -TypeDefinition $code",
    "if ($Mode -eq 'List') { [WallApply]::List(); return }",
    "if ($Mode -eq 'Span') { [WallApply]::Span($Arg); return }",
    "$pack = [IO.File]::ReadAllText($Arg)",
    "[WallApply]::Apply($pack.Trim())"
  ].join("\r\n"), "utf8");
  return ps1;
}

const { paintFor, sceneFor } = require("../src/renderer/background-designs");

function backupFile(userData) {
  return path.join(userData, "wallpaper-backup.json");
}

function isAppWallpaper(value) {
  return /(?:edex-desktop-wallpaper|edex-desktop-span-|edex-wall-)/i.test(String(value || ""));
}

function readWallpaperBackup(file) {
  let info;
  try {
    info = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error("Die Windows-Hintergrundsicherung ist ungültig und wurde beibehalten.", { cause: error });
  }
  if (!info || typeof info !== "object" || Array.isArray(info)
    || typeof (info.Wallpaper ?? info.WallPaper) !== "string") {
    throw new Error("Die Windows-Hintergrundsicherung ist ungültig und wurde beibehalten.");
  }
  return info;
}

async function backupWallpaper(userData) {
  const file = backupFile(userData);
  if (fs.existsSync(file)) {
    readWallpaperBackup(file);
    return;
  }
  const raw = await runPsChecked(
    "$desktop = Get-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop'; $history = Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers' -ErrorAction SilentlyContinue; [pscustomobject]@{ Wallpaper = $desktop.Wallpaper; WallpaperStyle = $desktop.WallpaperStyle; TileWallpaper = $desktop.TileWallpaper; History = @($history.BackgroundHistoryPath0,$history.BackgroundHistoryPath1,$history.BackgroundHistoryPath2,$history.BackgroundHistoryPath3,$history.BackgroundHistoryPath4) } | ConvertTo-Json -Compress"
  );
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error("Der Windows-Hintergrund konnte nicht gesichert werden.", { cause: error });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Der Windows-Hintergrund konnte nicht gesichert werden: ungültige Daten.");
  }
  let wallpaper = parsed.Wallpaper ?? parsed.WallPaper;
  if (typeof wallpaper !== "string") throw new Error("Der gesicherte Windows-Hintergrund ist ungültig.");
  if (isAppWallpaper(wallpaper)) {
    const history = Array.isArray(parsed.History) ? parsed.History : [parsed.History];
    wallpaper = history
      .map((entry) => String(entry || "").trim())
      .find((entry) => entry && !isAppWallpaper(entry) && fs.existsSync(entry)) || "";
    if (!wallpaper) throw new Error("Der ursprüngliche Windows-Hintergrund konnte nicht ermittelt werden.");
  }
  if (wallpaper && !fs.existsSync(wallpaper)) {
    throw new Error("Das aktuelle Windows-Hintergrundbild ist nicht verfügbar und kann nicht gesichert werden.");
  }
  writeJsonAtomically(file, {
    ...parsed,
    backupVersion: 2,
    Wallpaper: wallpaper,
    WallpaperStyle: parsed.WallpaperStyle ?? "10",
    TileWallpaper: parsed.TileWallpaper ?? "0"
  });
}

async function setWindowsWallpaper(imagePath, mode = "fill") {
  const abs = escapePsLiteral(path.resolve(imagePath));
  const style = mode === "tile" ? "0" : mode === "span" ? "22" : "10";
  const tile = mode === "tile" ? "1" : "0";
  await runPsChecked(`
    Add-Type @"
using System.Runtime.InteropServices;
public class NativeWall {
  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern int SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value ${style}
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value ${tile}
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name Wallpaper -Value '${abs}'
    if ([NativeWall]::SystemParametersInfo(20, 0, '${abs}', 3) -eq 0) { throw 'Windows-Hintergrund konnte nicht angewendet werden.' }
  `, 15000);
}

function displayPhysicals() {
  try {
    const { screen } = require("electron");
    return screen.getAllDisplays().map((d) => {
      const dip = d.bounds;
      const scale = d.scaleFactor || 1;
      const mapped = typeof screen.dipToScreenRect === "function"
        ? screen.dipToScreenRect(null, dip)
        : null;
      const w = Math.max(Math.round(dip.width * scale), Number(mapped?.width) || 0);
      const h = Math.max(Math.round(dip.height * scale), Number(mapped?.height) || 0);
      const x = Number.isFinite(mapped?.x) ? mapped.x : Math.round(dip.x * scale);
      const y = Number.isFinite(mapped?.y) ? mapped.y : Math.round(dip.y * scale);
      return { x, y, w, h };
    });
  } catch {
    return [{ x: 0, y: 0, w: 1920, h: 1080 }];
  }
}

async function enumMonitorRects() {
  const raw = await runPs(`
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class Mon {
  public delegate bool Cb(IntPtr h, IntPtr c, ref RECT r, IntPtr d);
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int L; public int T; public int R; public int B; }
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr a, IntPtr b, Cb cb, IntPtr d);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr dpiContext);
  public static string List() {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
    var s = new List<string>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr h, IntPtr c, ref RECT r, IntPtr d) => {
      s.Add((r.R-r.L).ToString() + "x" + (r.B-r.T).ToString() + "@" + r.L.ToString() + "," + r.T.ToString());
      return true;
    }, IntPtr.Zero);
    return string.Join(";", s.ToArray());
  }
}
"@
[Mon]::List()
  `);
  const parsed = String(raw || "").split(";").map((part) => {
    const m = part.trim().match(/^(\d+)x(\d+)@(-?\d+),(-?\d+)$/);
    if (!m) return null;
    return { w: Number(m[1]), h: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
  }).filter(Boolean);
  return parsed.length ? parsed : displayPhysicals();
}

function uniqueRects(list) {
  const seen = new Set();
  return (list || []).filter((r) => {
    const w = Number(r?.w);
    const h = Number(r?.h);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 8 || h < 8) return false;
    const k = `${Number(r.x)}|${Number(r.y)}|${w}|${h}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function roundCell(cell) {
  return Math.max(4, Math.min(96, Math.round(Number(cell) || 32)));
}

function primaryPhysical() {
  try {
    const { screen } = require("electron");
    const p = screen.getPrimaryDisplay();
    const dip = p.bounds;
    const scale = p.scaleFactor || 1;
    const phys = typeof screen.dipToScreenRect === "function"
      ? screen.dipToScreenRect(null, dip)
      : null;
    const w = Math.max(
      Math.round(dip.width * scale),
      Number(phys?.width) || 0
    );
    const h = Math.max(
      Math.round(dip.height * scale),
      Number(phys?.height) || 0
    );
    if (w > 4 && h > 4) return { w, h };
  } catch {
    // fall through
  }
  return { w: 3840, h: 2160 };
}

function scaledGridCell(baseCell, width, height) {
  const d = primaryPhysical();
  const w = Number(width);
  const h = Number(height);
  if (!(w > 4 && h > 4 && d.w > 4 && d.h > 4)) return roundCell(baseCell);
  const short = Math.min(w, h) / Math.min(d.w, d.h);
  const long = Math.max(w, h) / Math.max(d.w, d.h);
  const fit = Math.min(short, long, 1);
  const n = (Number(baseCell) || 32) * (Number.isFinite(fit) && fit > 0 ? fit : 1);
  return roundCell(n);
}

async function virtualScreenRect() {
  const raw = await runPs(`
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Virt {
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int n);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  public static string Run() {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
    return GetSystemMetrics(76).ToString() + "," + GetSystemMetrics(77).ToString() + "," + GetSystemMetrics(78).ToString() + "," + GetSystemMetrics(79).ToString();
  }
}
"@
[Virt]::Run()
  `);
  const m = String(raw || "").trim().match(/^(-?\d+),(-?\d+),(\d+),(\d+)$/);
  if (!m) return null;
  return { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) };
}

function boundsOf(rects) {
  const minX = Math.min(...rects.map((r) => r.x));
  const minY = Math.min(...rects.map((r) => r.y));
  return {
    x: minX,
    y: minY,
    w: Math.max(...rects.map((r) => r.x + r.w)) - minX,
    h: Math.max(...rects.map((r) => r.y + r.h)) - minY
  };
}

async function applySpanGrid(userData, colors, cell) {
  const virt = await virtualScreenRect();
  const electron = uniqueRects(displayPhysicals());
  const com = uniqueRects(await enumMonitorRects());
  const lists = [electron, com].filter((list) => list.length);
  let used = lists[0] || [];
  if (virt && virt.w > 8 && virt.h > 8) {
    const matched = lists.find((list) => {
      const b = boundsOf(list);
      return Math.abs(b.w - virt.w) < 8 && Math.abs(b.h - virt.h) < 8;
    });
    if (matched) used = matched;
  }
  if (!used.length) return false;
  const box = virt && virt.w > 8 && virt.h > 8 ? virt : boundsOf(used);
  if (box.w < 8 || box.h < 8 || box.w * box.h > 32000000) return false;
  const out = wallpaperSlot(userData, "span");
  writeSpanGridBmp(out, box, used, cell, colors);
  const ps1 = ensureWallScript(userData);
  const comOk = String(await runPsFile(ps1, ["Span", out], 20000) || "").includes("ok:");
  if (!comOk) await setWindowsWallpaper(out, "span");
  return true;
}

const WALL_COM = String.raw`
using System;
using System.Runtime.InteropServices;
using System.Text;
[StructLayout(LayoutKind.Sequential)]
public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
public enum DWPOS { Center=0, Tile=1, Stretch=2, Fit=3, Fill=4, Span=5 }
[ComImport, Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDesktopWallpaper {
  void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string monitorID, [MarshalAs(UnmanagedType.LPWStr)] string wallpaper);
  void GetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string monitorID, out IntPtr wallpaper);
  void GetMonitorDevicePathAt(uint monitorIndex, out IntPtr monitorID);
  void GetMonitorDevicePathCount(out uint count);
  void GetMonitorRECT([MarshalAs(UnmanagedType.LPWStr)] string monitorID, out RECT displayRect);
  void SetBackgroundColor(uint color);
  void GetBackgroundColor(out uint color);
  void SetPosition(DWPOS position);
  void GetPosition(out DWPOS position);
  void SetSlideshow(IntPtr items);
  void GetSlideshow(out IntPtr items);
  void SetSlideshowOptions(int options, uint slideshowTick);
  void GetSlideshowOptions(out int options, out uint slideshowTick);
  void AdvanceSlideshow([MarshalAs(UnmanagedType.LPWStr)] string monitorID, int direction);
  void GetStatus(out int state);
  void Enable([MarshalAs(UnmanagedType.Bool)] bool enable);
}
[ComImport, Guid("C2CF3110-460E-4FC1-B9D0-8A1C0C9CC4BD")]
public class DesktopWallpaperC {}
public static class WallApply {
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr dpiContext);
  public static string[] Current() {
    var wp = (IDesktopWallpaper)new DesktopWallpaperC();
    uint n;
    wp.GetMonitorDevicePathCount(out n);
    if (n == 0) throw new InvalidOperationException("No desktop monitors");
    var files = new string[n];
    for (uint i = 0; i < n; i++) {
      IntPtr id = IntPtr.Zero, file = IntPtr.Zero;
      try {
        wp.GetMonitorDevicePathAt(i, out id);
        wp.GetWallpaper(Marshal.PtrToStringUni(id), out file);
        files[i] = Marshal.PtrToStringUni(file) ?? "";
      } finally {
        Marshal.FreeCoTaskMem(file);
        Marshal.FreeCoTaskMem(id);
      }
    }
    return files;
  }
  public static string List() {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
    var wp = (IDesktopWallpaper)new DesktopWallpaperC();
    uint n;
    wp.GetMonitorDevicePathCount(out n);
    var sb = new StringBuilder();
    for (uint i = 0; i < n; i++) {
      IntPtr pid;
      wp.GetMonitorDevicePathAt(i, out pid);
      string id = Marshal.PtrToStringUni(pid) ?? "";
      Marshal.FreeCoTaskMem(pid);
      RECT rc;
      wp.GetMonitorRECT(id, out rc);
      if (sb.Length > 0) sb.Append('|');
      sb.Append(rc.Left).Append(';').Append(rc.Top).Append(';')
        .Append(rc.Right - rc.Left).Append(';').Append(rc.Bottom - rc.Top).Append(';')
        .Append(id.Replace("\\", "/"));
    }
    return sb.ToString();
  }
  public static string Apply(string json) {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
    var wp = (IDesktopWallpaper)new DesktopWallpaperC();
    uint n;
    wp.GetMonitorDevicePathCount(out n);
    var maps = json.Split(new char[] {'\r','\n'}, StringSplitOptions.RemoveEmptyEntries);
    int applied = 0;
    for (uint i = 0; i < n; i++) {
      IntPtr pid;
      wp.GetMonitorDevicePathAt(i, out pid);
      string id = Marshal.PtrToStringUni(pid) ?? "";
      Marshal.FreeCoTaskMem(pid);
      if (i < maps.Length && maps[i].Length > 0) {
        wp.SetWallpaper(id, maps[i]);
        applied++;
      }
    }
    wp.SetPosition(DWPOS.Stretch);
    return applied > 0 ? "ok:" + applied.ToString() + "/" + n.ToString() : "fail";
  }
  public static string Span(string path) {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
    var wp = (IDesktopWallpaper)new DesktopWallpaperC();
    wp.SetPosition(DWPOS.Span);
    wp.SetWallpaper(null, path);
    return "ok:span";
  }
}
`;

function nearestRect(target, list) {
  let best = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const r of list || []) {
    const d = Math.abs(Number(r.x) - Number(target.x)) + Math.abs(Number(r.y) - Number(target.y));
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

async function listWallpaperMonitors(userData) {
  const ps1 = ensureWallScript(userData);
  const raw = await runPsFile(ps1, ["List"], 12000);
  const line = String(raw || "")
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter((row) => row.includes(";"))
    .pop() || "";
  return line.split("|").map((row) => {
    const p = row.split(";");
    if (p.length < 4) return null;
    const x = Number(p[0]);
    const y = Number(p[1]);
    const w = Number(p[2]);
    const h = Number(p[3]);
    if (!(w > 8 && h > 8)) return null;
    return { x, y, w, h };
  }).filter(Boolean);
}

async function protectedWallpapers() {
  const output = await runPsChecked(`
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
${WALL_COM}
'@
$files = @([WallApply]::Current())
$files += (Get-ItemProperty -LiteralPath 'HKCU:\\Control Panel\\Desktop').Wallpaper
$key = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers'
if (Test-Path -LiteralPath $key) {
  $files += (Get-ItemProperty -LiteralPath $key).PSObject.Properties.Where({$_.Name -like 'BackgroundHistoryPath*'}).Value
}
ConvertTo-Json -Compress -InputObject @($files | Where-Object { $_ -is [string] })
`, 15000);
  const files = JSON.parse(output);
  if (!Array.isArray(files) || !files.length || !files.every(f => typeof f === "string")) {
    throw Error("Wallpaper inspection failed");
  }
  return files;
}

async function applyPerMonitorGrid(userData, colors, cell) {
  const comMons = await listWallpaperMonitors(userData);
  const electron = uniqueRects(displayPhysicals());
  const mons = comMons.length ? comMons : electron;
  if (!mons.length) return false;
  const files = mons.map((mon, i) => {
    const el = nearestRect(mon, electron);
    const w = Math.max(Number(mon.w) || 0, Number(el?.w) || 0);
    const h = Math.max(Number(mon.h) || 0, Number(el?.h) || 0);
    const pitch = scaledGridCell(cell, w, h);
    const file = wallpaperSlot(userData, i);
    writeMonitorGridBmp(file, w, h, pitch, colors);
    return file;
  });
  const packFile = path.join(userData, "edex-wall-pack.txt");
  fs.writeFileSync(packFile, files.join("\n"), "utf8");
  const ps1 = ensureWallScript(userData);
  const ok = await runPsFile(ps1, ["Apply", packFile], 20000);
  const hit = String(ok || "").match(/ok:(\d+)\/(\d+)/);
  const applied = hit ? Number(hit[1]) : 0;
  const total = hit ? Number(hit[2]) : 0;
  const all = applied > 0 && applied === total;
  return all;
}

let appliedWallpaperKey;

async function applyAppWallpaper(userData, theme, wallpaperId, gridCell = 32, layoutMode = "2k", custom = "") {
  await backupWallpaper(userData);
  const colors = theme?.colors || {};
  const style = wallpaperId || "grid";
  const scene = sceneFor(style);
  const override = custom && fs.existsSync(custom) ? custom : "";
  const source = override || (scene && (scene.pack ? require("node:url").fileURLToPath(scene.url) : path.join(__dirname, "..", "assets", "wallpapers", scene.image)));
  const stat = source && await fs.promises.stat(source);
  const key = JSON.stringify([userData, override || style, source, stat?.mtimeMs, stat?.size,
    source ? null : [colors, gridCell], displayPhysicals()]);
  const targetFile = override || path.join(userData, scene ? "edex-desktop-wallpaper-" + scene.image : "edex-desktop-wallpaper.bmp");
  if (key === appliedWallpaperKey) return targetFile;
  appliedWallpaperKey = undefined;
  if (override) await setWindowsWallpaper(override, "fill");
  else if (!await renderWallpaper(userData, colors, style, scene, source, gridCell)) return targetFile;
  appliedWallpaperKey = key;
  return targetFile;
}

async function renderWallpaper(userData, colors, style, scene, source, gridCell) {
  if (scene) {
    // Windows needs a physical file, even when the PNG is packaged inside app.asar.
    const target = path.join(userData, "edex-desktop-wallpaper-" + scene.image);
    const data = await fs.promises.readFile(source);
    const previous = await fs.promises.readFile(target).catch(error => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (!previous || !data.equals(previous)) {
      const temp = target + ".tmp";
      try {
        await fs.promises.writeFile(temp, data);
        await fs.promises.rename(temp, target);
      } finally {
        await fs.promises.rm(temp, {force:true});
      }
    }
    await setWindowsWallpaper(target, "fill");
    return target;
  }
  const cell = Math.max(12, Math.min(96, Math.round(Number(gridCell) || 32)));
  const out = path.join(userData, "edex-desktop-wallpaper.bmp");
  if (style === "grid") {
    try {
      if (await applyPerMonitorGrid(userData, colors, cell)) return out;
    } catch (err) {
      console.error("per-monitor wallpaper", err);
    }
    try {
      if (await applySpanGrid(userData, colors, cell)) return out;
    } catch (err) {
      console.error("span wallpaper", err);
    }
    if (uniqueRects(displayPhysicals()).length > 1) return null;
    const pitch = scaledGridCell(cell, primaryPhysical().w, primaryPhysical().h);
    writeMonitorGridBmp(out, pitch, pitch, pitch, colors);
    await setWindowsWallpaper(out, "tile");
    return out;
  }
  const paint = paintFor(style, colors, cell);
  writeBmp(out, 2560, 1440, paint);
  await setWindowsWallpaper(out, "fill");
  return out;
}

async function restoreWallpaper(userData) {
  appliedWallpaperKey = undefined;
  let file = backupFile(userData);
  if (!fs.existsSync(file)) {
    const current = await runPsChecked(
      "(Get-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop').Wallpaper"
    );
    if (!isAppWallpaper(current)) return;
    const legacy = path.join(path.dirname(userData), "eDEX Desktop Organizer", "wallpaper-backup.json");
    if (fs.existsSync(legacy)) {
      file = legacy;
    } else {
      try {
        // The app may have been closed before an earlier backup was written.
        // Rebuild it from Windows' wallpaper history when that still contains
        // the previous, non-BOCKIS image.
        await backupWallpaper(userData);
        file = backupFile(userData);
      } catch (cause) {
        const error = new Error("Für den aktiven eDEX-Hintergrund konnte keine Windows-Hintergrundsicherung wiederhergestellt werden.", { cause });
        error.code = "MISSING_WALLPAPER_BACKUP";
        throw error;
      }
    }
  }
  let info = readWallpaperBackup(file);
  const blankWallpaper = info.backupVersion === 2 && info.Wallpaper === "";
  let previousPath = info.Wallpaper || info.WallPaper || "";
  if ((!previousPath && !blankWallpaper) || isAppWallpaper(previousPath)) {
    const rawHistory = await runPs(
      "$history = Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers' -ErrorAction SilentlyContinue; @($history.BackgroundHistoryPath0,$history.BackgroundHistoryPath1,$history.BackgroundHistoryPath2,$history.BackgroundHistoryPath3,$history.BackgroundHistoryPath4) | ConvertTo-Json -Compress"
    );
    try {
      const history = JSON.parse(rawHistory || "[]");
      const candidates = Array.isArray(history) ? history : [history];
      previousPath = candidates
        .map((entry) => String(entry || "").trim())
        .find((entry) => entry && !isAppWallpaper(entry) && fs.existsSync(entry)) || previousPath;
    } catch {
      // Keep the stored backup when Windows history is unavailable.
    }
  }
  if ((!previousPath && !blankWallpaper) || isAppWallpaper(previousPath)) {
    const legacy = path.join(path.dirname(userData), "eDEX Desktop Organizer", "wallpaper-backup.json");
    if (legacy !== file && fs.existsSync(legacy)) {
      try {
        const legacyInfo = JSON.parse(fs.readFileSync(legacy, "utf8"));
        previousPath = legacyInfo.Wallpaper || legacyInfo.WallPaper || previousPath;
        if (previousPath) info = { ...info, ...legacyInfo, Wallpaper: previousPath };
      } catch {
        // Keep the current backup when the legacy file is invalid.
      }
    }
  }
  const prev = escapePsLiteral(previousPath);
  if ((!prev && !blankWallpaper) || isAppWallpaper(prev)) {
    throw new Error("Der ursprüngliche Windows-Hintergrund konnte nicht ermittelt werden; die Sicherung bleibt erhalten.");
  }
  if (previousPath && !fs.existsSync(previousPath)) {
    throw new Error("Das gesicherte Windows-Hintergrundbild ist nicht mehr verfügbar; die Sicherung bleibt erhalten.");
  }
  const style = String(info.WallpaperStyle ?? "10").replace(/[^\d]/g, "") || "10";
  const tile = String(info.TileWallpaper ?? "0").replace(/[^\d]/g, "") || "0";
  await runPsChecked(`
    Add-Type @"
using System.Runtime.InteropServices;
public class NativeWall {
  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern int SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value '${style}'
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value '${tile}'
    Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name Wallpaper -Value '${prev}'
    if ([NativeWall]::SystemParametersInfo(20, 0, '${prev}', 3) -eq 0) { throw 'Windows-Hintergrund konnte nicht wiederhergestellt werden.' }
  `, 10000);
  fs.unlinkSync(file);
}

async function setDesktopIconVisibility(hideIcons) {
  await runPsChecked(`
    Add-Type @"
using System;
using System.Runtime.InteropServices;
public class DeskIcons {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr c, string cn, string wn);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, int w, int l);
}
"@
    $view = [IntPtr]::Zero
    $list = [IntPtr]::Zero
    for ($attempt = 0; $attempt -lt 120 -and $list -eq [IntPtr]::Zero; $attempt++) {
      $prog = [DeskIcons]::FindWindow('Progman', 'Program Manager')
      $view = [DeskIcons]::FindWindowEx($prog, [IntPtr]::Zero, 'SHELLDLL_DefView', $null)
      if ($view -eq [IntPtr]::Zero) {
        $worker = [IntPtr]::Zero
        do {
          $worker = [DeskIcons]::FindWindowEx([IntPtr]::Zero, $worker, 'WorkerW', $null)
          $view = [DeskIcons]::FindWindowEx($worker, [IntPtr]::Zero, 'SHELLDLL_DefView', $null)
        } while ($view -eq [IntPtr]::Zero -and $worker -ne [IntPtr]::Zero)
      }
      if ($view -ne [IntPtr]::Zero) {
        $list = [DeskIcons]::FindWindowEx($view, [IntPtr]::Zero, 'SysListView32', 'FolderView')
      }
      if ($list -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 250 }
    }
    if ($list -eq [IntPtr]::Zero) { throw 'Die Windows-Desktopansicht ist nicht verfügbar.' }
    $expectedVisible = $${hideIcons === 0 ? "true" : "false"}
    if ([DeskIcons]::IsWindowVisible($list) -ne $expectedVisible) {
      if (-not [DeskIcons]::PostMessage($view, 0x111, 0x7402, 0)) { throw 'Die Windows-Desktopsymbole konnten nicht umgeschaltet werden.' }
      for ($attempt = 0; $attempt -lt 20 -and [DeskIcons]::IsWindowVisible($list) -ne $expectedVisible; $attempt++) {
        Start-Sleep -Milliseconds 100
      }
      if ([DeskIcons]::IsWindowVisible($list) -ne $expectedVisible) { throw 'Die Windows-Desktopsymbole haben ihren Zustand nicht geändert.' }
    }
    Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name HideIcons -Value ${hideIcons}
  `, 40000);
}

function iconsBackupFile(userData) {
  return path.join(userData, "desktop-icons-backup.json");
}

async function hideDesktopIcons(userData) {
  const file = iconsBackupFile(userData);
  const raw = await runPsChecked("(Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -ErrorAction SilentlyContinue).HideIcons");
  if (!["", "0", "1"].includes(raw)) throw new Error("Die Windows-Desktopsymbolsichtbarkeit ist ungültig.");
  const currentlyHidden = Number(raw) === 1;
  if (!fs.existsSync(file)) {
    writeJsonAtomically(file, { HideIcons: Number(raw) || 0, wasHidden: currentlyHidden });
  }
  await setDesktopIconVisibility(1);
}

async function restoreDesktopIcons(userData) {
  const file = iconsBackupFile(userData);
  if (!fs.existsSync(file)) return;
  let info;
  try {
    info = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error("Desktop-Symbolsicherung ist ungültig und wurde zur Sicherheit beibehalten.", { cause: error });
  }
  if (!info || typeof info !== "object" || Array.isArray(info)
    || ![0, 1].includes(info.HideIcons) || typeof info.wasHidden !== "boolean"
    || info.wasHidden !== (info.HideIcons === 1)) {
    throw new Error("Desktop-Symbolsicherung ist ungültig und wurde zur Sicherheit beibehalten.");
  }
  await setDesktopIconVisibility(info.HideIcons);
  await refreshDesktopIconView();
  const restored = await runPsChecked("(Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -ErrorAction SilentlyContinue).HideIcons");
  if (!["", "0", "1"].includes(restored) || (restored === "1") !== info.wasHidden) {
    throw new Error("Die Windows-Desktopsymbole konnten nicht wiederhergestellt werden; die Sicherung bleibt erhalten.");
  }
  fs.unlinkSync(file);
}

async function refreshDesktopIconView() {
  await runPsChecked(`
    Add-Type @"
using System;
using System.Runtime.InteropServices;
public class DeskShellRefresh {
  [DllImport("shell32.dll")] public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
"@
    [DeskShellRefresh]::SHChangeNotify(0x08000000, 0x00001000, [IntPtr]::Zero, [IntPtr]::Zero)
    rundll32.exe user32.dll,UpdatePerUserSystemParameters
  `, 8000);
}

module.exports = {
  protectedWallpapers,
  applyAppWallpaper,
  restoreWallpaper,
  setWindowsWallpaper,
  hideDesktopIcons,
  restoreDesktopIcons
};
