"use strict";
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const MAX_BYTES = 2 * 1024 * 1024;
const images = new Map(Object.entries({'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.bmp':'image/bmp'}));
const texts = new Set(['.txt','.md','.json','.js','.ts','.tsx','.jsx','.css','.html','.htm','.xml','.yml','.yaml','.csv','.ini','.log','.bat','.cmd','.ps1']);
// On Windows libuv may omit the volume serial (dev=0) from path-based
// lstat while fstat on the open handle reports the actual serial.
// A missing device ID is not a mismatch, but only on Windows and only
// when a nonzero file ID agrees. Known differing devices still fail closed.
function samePreviewFile(before, opened, platform = process.platform) {
  if (!before.isFile() || !opened.isFile() || before.ino !== opened.ino) return false;
  if (platform !== 'win32') return before.dev === opened.dev;
  if (before.ino === 0n) return false;
  if (before.dev === opened.dev && before.dev !== 0n) return true;
  if (before.dev !== 0n && opened.dev !== 0n) return false;
  // Extra identity evidence for the missing-volume case. Creation time
  // is stable when content grows, unlike size or modification time.
  return before.birthtimeNs > 0n && before.birthtimeNs === opened.birthtimeNs;
}
async function readFilePreview(target) {
  const ext = path.extname(target).toLowerCase();
  if (!images.has(ext) && !texts.has(ext)) throw new Error('Für diesen Dateityp ist keine Vorschau verfügbar');
  const before = await fsp.lstat(target, { bigint: true });
  if (!before.isFile()) throw new Error('Nur reguläre Dateien haben eine Vorschau');
  const flags = fs.constants.O_RDONLY | (process.platform === 'win32' ? 0 : (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  const handle = await fsp.open(target, flags);
  try {
    const stat = await handle.stat({ bigint: true });
    if (!samePreviewFile(before, stat)) throw new Error('Datei wurde ersetzt');
    if (process.platform === 'win32' && (before.dev === 0n || stat.dev === 0n)) {
      // Recheck the path itself after open: reject a new file or a reparse
      // point even though the original handle may still be readable.
      const current = await fsp.lstat(target, { bigint: true });
      if (!current.isFile() || current.dev !== before.dev || current.ino !== before.ino ||
          current.birthtimeNs !== before.birthtimeNs || !samePreviewFile(current, stat)) {
        throw new Error('Datei wurde ersetzt');
      }
    }
    if (stat.size > BigInt(MAX_BYTES)) throw new Error('Die Datei ist für eine Vorschau zu groß');
    // Never use unbounded readFile after a size check: the file may grow.
    const data = Buffer.alloc(MAX_BYTES + 1);
    let offset = 0;
    while (offset < data.length) {
      const { bytesRead } = await handle.read(data, offset, data.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset > MAX_BYTES) throw new Error('Die Datei ist für eine Vorschau zu groß');
    const result = data.subarray(0, offset);
    return images.has(ext) ? {kind:'image', mime:images.get(ext), data:result.toString('base64')} : {kind:'text', text:result.toString('utf8')};
  } finally { await handle.close(); }
}
module.exports = { readFilePreview, MAX_BYTES, samePreviewFile };
