const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PathPolicy } = require('../lib/path-policy');
const { createStore } = require('../lib/theme-studio-store');
test('path policy rejects an outside alias into an approved directory', (t) => {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bockis-policy-')));
  try {
    const allowed = path.join(root, 'allowed'); fs.mkdirSync(allowed);
    fs.writeFileSync(path.join(allowed, 'file'), 'x');
    const alias = path.join(root, 'alias');
    try { fs.symlinkSync(allowed, alias, 'junction'); } catch (error) { if (error.code === 'EPERM') return t.skip('symlink permission'); throw error; }
    const policy = new PathPolicy(); policy.add(allowed);
    assert.equal(policy.allows(path.join(allowed, 'file')), true);
    assert.equal(policy.allows(path.join(alias, 'file')), false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('damaged theme backup does not hide intact backups', () => {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bockis-theme-backup-')));
  try {
    const builtin = path.join(root, 'builtin'); fs.mkdirSync(builtin);
    const store = createStore(root, builtin);
    const good = store.createProfileBackup('example', {});
    fs.writeFileSync(path.join(root, 'theme-studio-backups', '1234567890123-deadbeef.json'), '{');
    assert.deepEqual(store.listProfileBackups().map(x => x.id), [good.id]);
    assert.throws(() => store.loadProfileBackup('1234567890123-deadbeef'));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
