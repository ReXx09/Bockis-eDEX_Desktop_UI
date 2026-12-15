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
  assert.deepEqual(parsed.rules, [
    { host: "ads.example.test" },
    { host: "tracking.example.test", path: "/script.js", types: ["script"] }
  ]);
  assert.deepEqual(parsed.exceptions, [{ host: "trusted.example.test" }]);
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

test("honors EasyList resource-type options instead of blocking the whole host", () => {
  const matches = createMatcher({
    rules: [{ host: "tracking.example.test", types: ["script"] }]
  });
  assert.equal(matches("https://tracking.example.test/app.js", { resourceType: "script" }), true);
  assert.equal(matches("https://tracking.example.test/pixel.gif", { resourceType: "image" }), false);
});

test("honors path, first-party context, domain scope, and important rules", () => {
  const matches = createMatcher({
    rules: [
      { host: "ads.example.test", path: "/slot/*", thirdParty: true },
      { host: "cdn.example.test", domains: ["news.example"], types: ["script"] },
      { host: "critical.example.test", important: true }
    ],
    exceptions: [
      { host: "critical.example.test" },
      { host: "ads.example.test", path: "/slot/allowed" }
    ]
  });
  assert.equal(matches("https://ads.example.test/slot/ad.js", {
    resourceType: "script", initiator: "https://news.example"
  }), true);
  assert.equal(matches("https://ads.example.test/other/ad.js", {
    resourceType: "script", initiator: "https://news.example"
  }), false);
  assert.equal(matches("https://ads.example.test/slot/allowed", {
    resourceType: "script", initiator: "https://news.example"
  }), false);
  assert.equal(matches("https://cdn.example.test/app.js", {
    resourceType: "script", initiator: "https://news.example"
  }), true);
  assert.equal(matches("https://cdn.example.test/app.js", {
    resourceType: "script", initiator: "https://shop.example"
  }), false);
  assert.equal(matches("https://critical.example.test/ad.js"), true);
});
