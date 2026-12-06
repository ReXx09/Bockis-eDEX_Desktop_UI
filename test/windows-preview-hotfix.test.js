'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { samePreviewFile, readFilePreview, MAX_BYTES } = require('../lib/file-preview');

function info(fields = {}) {
  return { dev: 0n, ino: 912345n, birthtimeNs: 123456789n, isFile: () => true, ...fields };
}
test('Windows path stat with missing volume matches same open file', () => {
  assert.equal(samePreviewFile(info(), info({ dev: 1979842126n }), 'win32'), true);
  assert.equal(samePreviewFile(info({ dev: 1979842126n }), info(), 'win32'), true);
  assert.equal(samePreviewFile(info(), info(), 'win32'), true);
});
test('Windows missing volume does not accept a changed or unknown file ID', () => {
  assert.equal(samePreviewFile(info(), info({ dev: 123n, ino: 77n }), 'win32'), false);
  assert.equal(samePreviewFile(info({ ino: 0n }), info({ dev: 123n, ino: 0n }), 'win32'), false);
  assert.equal(samePreviewFile(info(), info({ dev: 123n, birthtimeNs: 9n }), 'win32'), false);
  assert.equal(samePreviewFile(info({ birthtimeNs: 0n }), info({ dev: 123n, birthtimeNs: 0n }), 'win32'), false);
  assert.equal(samePreviewFile(info(), info({ dev: 123n, isFile: () => false }), 'win32'), false);
});
test('known different volumes and POSIX device mismatch are still rejected', () => {
  assert.equal(samePreviewFile(info({ dev: 1n }), info({ dev: 2n }), 'win32'), false);
  assert.equal(samePreviewFile(info(), info({ dev: 2n }), 'linux'), false);
  assert.equal(samePreviewFile(info({ dev: 2n }), info({ dev: 2n }), 'linux'), true);
});
// Exercise the real preview reader with Windows metadata on any OS. No
// change to fs contents, permissions or production security flags is needed.
function simulateWindows(t, afterStat) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bock-win-preview-'));
  const file = path.join(dir, 'preview.txt');
  fs.writeFileSync(file, 'hello');
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const originalLstat = fsp.lstat, originalOpen = fsp.open;
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  fsp.lstat = async (...args) => {
    const result = await originalLstat(...args);
    if (args[0] === file) result.dev = 0n;
    return result;
  };
  fsp.open = async (...args) => {
    const handle = await originalOpen(...args);
    const originalStat = handle.stat.bind(handle);
    if (args[0] === file) handle.stat = async (...statArgs) => {
      const result = await originalStat(...statArgs);
      result.dev = 1979842126n;
      if (afterStat) afterStat(file, result);
      return result;
    };
    return handle;
  };
  t.after(() => {
    fsp.lstat = originalLstat; fsp.open = originalOpen;
    Object.defineProperty(process, 'platform', platform);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return file;
}
test('Windows volume discrepancy does not block actual text preview', async t => {
  const file = simulateWindows(t);
  assert.deepEqual(await readFilePreview(file), { kind: 'text', text: 'hello' });
  fs.truncateSync(file, MAX_BYTES + 1);
  await assert.rejects(readFilePreview(file), /zu groß/);
});
test('Windows volume discrepancy preserves bounded read for growing file', async t => {
  const file = simulateWindows(t, file => fs.truncateSync(file, MAX_BYTES + 1));
  await assert.rejects(readFilePreview(file), /zu groß/);
});
test('Windows volume discrepancy still rejects a changed handle identity', async t => {
  const file = simulateWindows(t, (_file, stat) => { stat.ino += 1n; });
  await assert.rejects(readFilePreview(file), /ersetzt/);
});
test('Windows missing volume rejects a replaced path after handle open', async t => {
  const file = simulateWindows(t, file => {
    fs.renameSync(file, file + '.old');
    fs.writeFileSync(file, 'replacement');
  });
  await assert.rejects(readFilePreview(file), /ersetzt/);
});
