"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isAllowedUrl } = require("../lib/web-pane-manager");

test("YouTube allows Google authentication while Discord does not", () => {
  assert.equal(isAllowedUrl("https://accounts.google.com/signin", "youtube"), true);
  assert.equal(isAllowedUrl("https://accounts.google.com/signin", "discord"), false);
  assert.equal(isAllowedUrl("https://accounts.google.com.evil.example/signin", "youtube"), false);
});
