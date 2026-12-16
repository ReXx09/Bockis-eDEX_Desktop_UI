"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isAllowedUrl, YOUTUBE_AD_COSMETIC_FILTER, YOUTUBE_AD_SCRIPTLET } = require("../lib/web-pane-manager");

test("YouTube allows Google authentication while Discord does not", () => {
  assert.equal(isAllowedUrl("https://accounts.google.com/signin", "youtube"), true);
  assert.equal(isAllowedUrl("https://accounts.google.com/signin", "discord"), false);
  assert.equal(isAllowedUrl("https://accounts.google.com.evil.example/signin", "youtube"), false);
  assert.equal(isAllowedUrl("https://example.com/", "youtube"), false);
});

test("YouTube cosmetic filtering hides known ad containers without affecting Discord", () => {
  assert.match(YOUTUBE_AD_COSMETIC_FILTER, /ytd-display-ad-renderer/);
  assert.doesNotMatch(YOUTUBE_AD_COSMETIC_FILTER, /ytp-ad|#ad-container|skip-button/);
  assert.match(YOUTUBE_AD_COSMETIC_FILTER, /display:\s*none\s*!important/);
});

test("YouTube ad scriptlet only targets skip controls", () => {
  assert.match(YOUTUBE_AD_SCRIPTLET, /\.ytp-ad-skip-button/);
  assert.match(YOUTUBE_AD_SCRIPTLET, /MutationObserver/);
  assert.doesNotMatch(YOUTUBE_AD_SCRIPTLET, /playbackRate|currentTime|googlevideo/i);
});

test("Discord and YouTube map renderer CSS coordinates to Electron view bounds at 150% scaling", () => {
  const {assertBounds} = require("../lib/web-pane-manager");
  assert.deepEqual(assertBounds({x:150,y:90,width:900,height:600}, 1/1.5),
    {x:100,y:60,width:600,height:400});
});

test("embedded web pane downloads use Electron's normal save dialog instead of being silently cancelled", () => {
  const source = require("node:fs").readFileSync(require.resolve("../lib/web-pane-manager"), "utf8");
  assert.doesNotMatch(source, /will-download[\s\S]{0,100}?item\.cancel\(\)/);
});

test("editable web pane context menus enable clipboard paste and retain focus on their target", () => {
  const source = require("node:fs").readFileSync(require.resolve("../lib/web-pane-manager"), "utf8");
  assert.match(source, /params\.editFlags\?\.canPaste \|\| clipboard\.readText\(\)/);
  assert.match(source, /if \(editable\) view\.webContents\.focus\(\)/);
});

test("Discord device permission requires explicit grants, a matching frame and known devices", () => {
  const {allowsDiscordMedia} = require("../lib/web-pane-manager");
  const url = "https://discord.com/channels/@me";
  const details = {isMainFrame:true,requestingUrl:url};
  const access = {audio:true,video:false};
  const check = (types, frame = details, top = url, permission = "media") =>
    allowsDiscordMedia(access,top,permission,frame,types);
  assert.equal(allowsDiscordMedia(undefined,url,"media",details,["audio"]),false);
  assert.equal(check(["audio"]),true);
  assert.equal(check(["audio","video"]),false);
  assert.equal(check(["video"]),false);
  assert.equal(check([]),false);
  assert.equal(check(["unknown"]),false);
  assert.equal(check(["audio"],{...details,isMainFrame:false}),false);
  assert.equal(check(["audio"],{...details,requestingUrl:"https://discord.com.other/"}),false);
  assert.equal(check(["audio"],details,"https://www.youtube.com/"),false);
  assert.equal(check(["audio"],details,url,"display-capture"),false);
  assert.equal(allowsDiscordMedia({video:true},url,"media",details,["video"]),true);
});

test("a foreign or detached native window cannot be captured", async () => {
  const {hideBraveWithPreview} = require("../lib/win32-embed");
  assert.deepEqual(await hideBraveWithPreview("unknown", "123", 640, 480), {ok:false});
});
