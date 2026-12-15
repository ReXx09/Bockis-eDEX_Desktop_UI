const test = require("node:test");
const assert = require("node:assert/strict");
const { parseRules, createMatcher, MEDIA_CORE_HOSTS } = require("../lib/media-blocklist");

test("parses supported EasyList host rules and ignores cosmetic rules", () => {
  const parsed = parseRules([
    "! comment",
    "||ads.example.test^",
    "||tracking.example.test/script.js$script",
    "@@||trusted.example.test^",
    "example.test##.advert",
    "/unsupported-regex/"
  ].join("\n"));
  assert.deepEqual(parsed.rules, ["ads.example.test", "tracking.example.test"]);
  assert.deepEqual(parsed.exceptions, ["trusted.example.test"]);
});

test("matches blocked hosts while honoring supported host exceptions", () => {
  const matches = createMatcher({
    rules: ["ads.example.test"],
    exceptions: ["safe.ads.example.test"]
  });

  test("protects YouTube media and authentication hosts from host-only blocking", () => {
    const matches = createMatcher({
      rules: ["googlevideo.com", "youtube-nocookie.com", "accounts.google.com", "ads.example.test"],
      exceptions: []
    }, MEDIA_CORE_HOSTS);
    assert.equal(matches("https://r1---sn.googlevideo.com/videoplayback"), false);
    assert.equal(matches("https://www.youtube-nocookie.com/embed/video"), false);
    assert.equal(matches("https://accounts.google.com/signin"), false);
    assert.equal(matches("https://ads.example.test/banner.js"), true);
  });
  assert.equal(matches("https://ads.example.test/banner.js"), true);
  assert.equal(matches("https://cdn.ads.example.test/banner.js"), true);
  assert.equal(matches("https://safe.ads.example.test/banner.js"), false);
  assert.equal(matches("https://www.example.test/page"), false);
  assert.equal(matches("file:///C:/page.html"), false);
});
