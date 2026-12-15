const test = require("node:test");
const assert = require("node:assert/strict");
const panel = require("../src/panels/discord-panel");

test("Discord panel only accepts HTTPS Discord origins", () => {
  assert.equal(panel.isAllowedUrl("https://discord.com/app"), true);
  assert.equal(panel.isAllowedUrl("https://cdn.discordapp.com/assets/app.js"), true);
  assert.equal(panel.isAllowedUrl("https://discord.com.evil.example/app"), false);
  assert.equal(panel.isAllowedUrl("http://discord.com/app"), false);
  assert.equal(panel.isAllowedUrl("file:///C:/Windows/system32"), false);
});

test("Discord panel uses a native isolated web pane", () => {
  const previous = global.edexI18n;
  global.edexI18n = { t: key => key };
  try {
    const html = panel.bodyHtml();
    assert.match(html, /data-web-pane="discord"/);
    assert.doesNotMatch(html, /<webview/i);
    assert.match(html, /data-discord-reload/);
    assert.doesNotMatch(html, /data-discord-login/);
  } finally {
    global.edexI18n = previous;
  }
});
