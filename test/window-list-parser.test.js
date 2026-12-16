"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { largestWindow, parseWindowList } = require("../lib/window-list-parser");

test("window list parser reads pipe-delimited native geometry and selects the largest window", () => {
  const title = Buffer.from("Brave Browser", "utf8").toString("base64");
  const output = [
    `41\t1234\tbrave.exe\t${title}\t0|0|320|180`,
    `42\t1234\tbrave.exe\t${title}\t50|60|1920|1080`
  ].join("\n");

  const windows = parseWindowList(output, 100, true);
  assert.deepEqual(windows.map(({ x, y, w, h }) => [x, y, w, h]), [
    [0, 0, 320, 180],
    [50, 60, 1920, 1080]
  ]);
  assert.equal(largestWindow(windows).hwnd, "42");
});

test("window list parser respects the title filter, missing geometry, and result limit", () => {
  const titled = Buffer.from("Browser", "utf8").toString("base64");
  const output = [
    "51\t9\tbrave.exe\t\t10|20|30|40",
    `52\t10\tbrave.exe\t${titled}\t`
  ].join("\n");

  assert.equal(parseWindowList(output, 10).length, 1);
  assert.equal(parseWindowList(output, 1, true).length, 1);
  assert.deepEqual(
    (({ x, y, w, h }) => [x, y, w, h])(parseWindowList(output, 1, true)[0]),
    [10, 20, 30, 40]
  );
});
