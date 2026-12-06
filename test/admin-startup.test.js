const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startupDecision, requestElevation, ELEVATED_ARGUMENT } = require('../lib/admin-startup');
const opts = { platform: 'win32', isPackaged: true, recoveryOnly: false };
test('installed Windows app requires verified elevated token, without relaunch loop', () => {
  assert.equal(startupDecision({...opts, run: () => ({status: 0})}), 'continue');
  assert.equal(startupDecision({...opts, run: () => ({status: 10})}), 'elevate');
  assert.equal(startupDecision({...opts, argv: [ELEVATED_ARGUMENT], run: () => ({status: 10})}), 'check-failed');
  assert.equal(startupDecision({...opts, run: () => ({status: null, error: Error('timeout')})}), 'check-failed');
});
test('desktop recovery, dev and non-Windows startup remain independent of UAC', () => {
  const run = () => { throw Error('unexpected check'); };
  for (const override of [{recoveryOnly:true},{isPackaged:false},{platform:'linux'}]) assert.equal(startupDecision({...opts,...override,run}), 'continue');
});
test('UAC relaunch quotes executable and passes only fixed marker, failure never retries', () => {
  const exe = "C:\\Program Files\\O'Brien\\BOCKIS.exe";
  assert.equal(requestElevation(exe, (script, options) => {
    assert.ok(script.includes(Buffer.from(exe, "utf8").toString("base64"))); assert.match(script, /-Verb RunAs/); assert.ok(script.includes(ELEVATED_ARGUMENT)); assert.equal(options.timeout, 0); return {status:0};
  }), true);
  assert.equal(requestElevation(exe, () => ({status:1})), false);
  assert.equal(requestElevation('relative.exe', () => { throw Error('unexpected'); }), false);
});
