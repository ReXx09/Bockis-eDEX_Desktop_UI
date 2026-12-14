'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const bytes = fs.readFileSync(path.join(root, 'Build-BOCKIS.bat'));
const script = bytes.toString('ascii');

test('Windows build helper is a standalone CRLF batch file in the project root', () => {
  assert.match(script, /^@echo off\r\n/);
  assert.match(script, /cd \/d "%~dp0"/);
  assert.match(script, /setlocal EnableExtensions DisableDelayedExpansion/);
  assert.ok(!script.replace(/\r\n/g, '').includes('\n'), 'must not mix LF and CRLF');
});

test('Windows build helper validates prerequisites and performs verified local packaging', () => {
  for (const command of [
    'where node', 'where npm', 'where dotnet',
    'csc.exe', 'npm run release:preflight', 'npm ci', 'npm test',
    'node scripts/build-windows-local.js', 'npm run release:verify',
    'npm run release:checksums'
  ]) {
    assert.ok(script.includes(command), `${command} missing from batch script`);
  }
  assert.match(script, /if errorlevel 1 goto :failed/g);
  assert.match(script, /dist\\Bockis-eDEX-Desktop-UI-Setup-\*\.exe/);
  assert.ok(!/\bgh\s+release\b/i.test(script), 'local build must not publish on GitHub');
});

test('Windows batch build is documented for non-developers', () => {
  const guide = fs.readFileSync(path.join(root, 'BUILD-WINDOWS-ANLEITUNG.md'), 'utf8');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.match(guide, /Build-BOCKIS\.bat/);
  assert.match(guide, /Windhawk/);
  assert.match(readme, /Build-BOCKIS\.bat/);
  assert.match(readme, /BUILD-WINDOWS-ANLEITUNG\.md/);
});

test('batch captures both output streams and stops on a failed test before packaging', () => {
  const block = script.slice(script.indexOf('call npm test'), script.indexOf('node scripts/build-windows-local.js'));
  assert.match(block, /^call npm test >"BOCKIS-Tests\.log" 2>&1\r\nif errorlevel 1 \(/);
  assert.match(block, /type "BOCKIS-Tests\.log"[\s\S]+goto :failed/);
});
