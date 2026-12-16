"use strict";
const fs = require('node:fs');

// Read only a bounded tail, even if a failed rotation or external process grew the log.
function readLogTail(file, limit = 300, maxBytes = 5 * 1024 * 1024, includeLine) {
  const count = Math.max(1, Math.min(1000, Math.trunc(Number(limit) || 300)));
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) return [];
    const length = Math.min(stat.size, maxBytes);
    if (length <= 0) return [];
    const start = stat.size - length;
    const buffer = Buffer.alloc(length);
    let read = 0;
    while (read < length) {
      const n = fs.readSync(fd, buffer, read, length - read, start + read);
      if (!n) break;
      read += n;
    }
    let text = buffer.subarray(0, read).toString('utf8');
    // The first line may be truncated when starting in the middle of a file.
    if (start > 0) {
      const newline = text.indexOf('\n');
      if (newline < 0) return [];
      text = text.slice(newline + 1);
    }
    const result = [];
    for (const line of text.split(/\r?\n/).reverse()) {
      if (!line || (includeLine && !includeLine(line))) continue;
      try {
        const entry = JSON.parse(line);
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) result.push(entry);
      } catch { /* tolerate incomplete or damaged records */ }
      if (result.length >= count) break;
    }
    return result.reverse();
  } catch { return []; }
  finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}
module.exports = { readLogTail };
