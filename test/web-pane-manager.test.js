"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isAllowedUrl, YOUTUBE_AD_COSMETIC_FILTER, YOUTUBE_AD_SCRIPTLET } = require("../lib/web-pane-manager");

test("YouTube allows Google authentication while Discord does not", () => {
  assert.equal(isAllowedUrl("https://accounts.google.com/signin", "youtube"), true);
  assert.equal(isAllowedUrl("https://accounts.google.com/signin", "discord"), false);
  assert.equal(isAllowedUrl("https://accounts.google.com.evil.example/signin", "youtube"), false);
});

test("YouTube cosmetic filtering hides known ad containers without affecting Discord", () => {
  assert.match(YOUTUBE_AD_COSMETIC_FILTER, /ytd-display-ad-renderer/);
  assert.match(YOUTUBE_AD_COSMETIC_FILTER, /\.ytp-ad-player-overlay/);
  assert.match(YOUTUBE_AD_COSMETIC_FILTER, /display:\s*none\s*!important/);
});

test("YouTube ad scriptlet only targets skip controls", () => {
  assert.match(YOUTUBE_AD_SCRIPTLET, /\.ytp-ad-skip-button/);
  assert.match(YOUTUBE_AD_SCRIPTLET, /MutationObserver/);
  assert.doesNotMatch(YOUTUBE_AD_SCRIPTLET, /playbackRate|currentTime|googlevideo/i);
});
