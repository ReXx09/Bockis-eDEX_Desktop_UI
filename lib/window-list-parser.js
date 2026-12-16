"use strict";

function parseWindowList(output, limit = 50, includeUntitled = false) {
  return String(output || "").split(/\r?\n/).filter(Boolean).map(line => {
    const [hwnd, pid, process, title64, geometry = ""] = line.split("\t");
    let title = "";
    try { title = Buffer.from(title64 || "", "base64").toString("utf8"); } catch {}
    const [x, y, w, h] = geometry.split("|").map(value => Number(value));
    return { hwnd, pid: Number(pid) || 0, process, title, x, y, w, h };
  }).filter(item => item.hwnd && (includeUntitled || item.title)).slice(0, limit);
}

function largestWindow(windows) {
  return windows.sort((a, b) => ((b.w > 0 ? b.w : 0) * (b.h > 0 ? b.h : 0))
    - ((a.w > 0 ? a.w : 0) * (a.h > 0 ? a.h : 0)))[0] || null;
}

module.exports = { largestWindow, parseWindowList };
