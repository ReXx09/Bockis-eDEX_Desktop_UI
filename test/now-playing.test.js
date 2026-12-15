"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeReading, powershellArgs } = require("../lib/now-playing");

test("normalizes a Windows media-session reading", () => {
  const reading = normalizeReading({
    session: {
      app: "YouTube",
      title: "Track",
      artist: "Artist",
      album: "Album",
      status: "Playing",
      position: 12,
      end: 180,
      playPause: true,
      next: true,
      previous: false,
      seek: true,
      others: 2
    }
  });
  assert.equal(reading.session.title, "Track");
  assert.equal(reading.session.playPause, true);
  assert.equal(reading.session.next, true);
  assert.equal(reading.session.previous, false);
  assert.equal(reading.session.others, 2);
});

test("normalizes an empty media-session result", () => {
  assert.deepEqual(normalizeReading({ session: null }), { session: null });
  assert.throws(() => normalizeReading({ error: "reader failed" }), /reader failed/);
});

test("encodes the PowerShell reader as UTF-16LE", () => {
  const args = powershellArgs("Write-Output 'ok'");
  assert.equal(args[0], "-NoLogo");
  assert.equal(args.at(-2), "-EncodedCommand");
  assert.equal(Buffer.from(args.at(-1), "base64").toString("utf16le"), "Write-Output 'ok'");
});

test("PowerShell reader contains the bounded seek operation", () => {
  const source = require("node:fs").readFileSync(require.resolve("../lib/now-playing"), "utf8");
  assert.match(source, /TryChangePlaybackPositionAsync/);
  assert.match(source, /TimeSpan\]\:\:FromSeconds\(\$seconds\)\.Ticks/);
  assert.match(source, /seek:\(\?:\\d\+/);
});
