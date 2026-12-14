"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const core = require("../scripts/core-fonts");
const ensure = require("../scripts/ensure-core-fonts");

function tempRoot() { return fs.mkdtempSync(path.join(os.tmpdir(), "bockis-font-build-")); }
function validBytes() { return Buffer.concat([Buffer.from("00010000", "hex"), Buffer.alloc(3500, 0x61)]); }

test("core font manifest contains five pinned original fonts and three OFL licenses", () => {
  assert.deepEqual(core.CORE_FONTS.map(x => x.name), [
    "press-start-2p.ttf", "rajdhani-500.ttf", "rajdhani-600.ttf", "rajdhani-700.ttf", "share-tech-mono.ttf"
  ]);
  assert.equal(new Set(core.CORE_FONTS.map(x => x.name)).size, 5);
  assert.equal(Object.keys(core.LICENSE_BLOBS).length, 3);
  assert.match(core.REVISION, /^[0-9a-f]{40}$/);
  for (const item of core.CORE_FONTS) {
    assert.match(item.gitBlob, /^[0-9a-f]{40}$/);
    assert.match(core.upstreamUrl(item.family, item.upstream), /^https:\/\/raw\.githubusercontent\.com\/google\/fonts\/[0-9a-f]{40}\/ofl\//);
  }
});

test("font check distinguishes valid originals from missing and corrupt files", () => {
  const root = tempRoot();
  try {
    assert.equal(ensure.missingFonts(root).length, 5);
    const file = path.join(root, "assets/fonts", core.CORE_FONTS[0].name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from("not a font"));
    assert.equal(ensure.missingFonts(root).length, 5);
    fs.writeFileSync(file, validBytes());
    assert.equal(ensure.missingFonts(root).length, 5, "correct header alone is not the pinned original");
    const manifest = [{...core.CORE_FONTS[0], gitBlob: ensure.gitBlobHash(validBytes())}];
    assert.equal(ensure.missingFonts(root, manifest).length, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("Git-object hash validates exact bytes including the blob size prefix", () => {
  const bytes = Buffer.from("test font bytes");
  const expected = crypto.createHash("sha1").update(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes])).digest("hex");
  assert.equal(ensure.gitBlobHash(bytes), expected);
  assert.equal(ensure.isFont(validBytes()), true);
  assert.equal(ensure.isFont(Buffer.from("garbage")), false);
});

test("core font installer writes a validated download and repairs damaged fonts", async () => {
  const root = tempRoot();
  const font = validBytes();
  const license = Buffer.from("SIL OPEN FONT LICENSE Version 1.1\n");
  const fontFile = "example-500.ttf";
  const manifest = {
    fonts: [{name: fontFile, family: "example", upstream: "Example.ttf", gitBlob: ensure.gitBlobHash(font)}],
    licenses: {example: ensure.gitBlobHash(license)},
    url: (family, name) => `https://raw.githubusercontent.com/test/${family}/${name}`
  };
  const fakeDownloader = async url => url.endsWith("OFL.txt") ? license : font;
  try {
    const target = path.join(root, "assets", "fonts", fontFile);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.writeFileSync(target, Buffer.from("DAMAGED FONT"));
    const result = await ensure.installCoreFonts(root, fakeDownloader, manifest);
    assert.deepEqual(result, {installed:1,required:1});
    assert.deepEqual(fs.readFileSync(target), font);
    assert.equal(ensure.missingFonts(root, manifest.fonts).length, 0);
    assert.ok(fs.readFileSync(path.join(root,"assets/fonts/licenses/example-OFL.txt"),"utf8").includes("SIL OPEN FONT LICENSE"));
    const second = await ensure.installCoreFonts(root, async () => {throw new Error("unexpected download");}, manifest);
    assert.equal(second.installed, 0);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
});

test("corrupted or unlicensed download is never installed", async () => {
  const root = tempRoot();
  const font = validBytes();
  const license = Buffer.from("SIL OPEN FONT LICENSE Version 1.1\n");
  const target = path.join(root,"assets/fonts/example.ttf");
  const manifest = {
    fonts:[{name:"example.ttf", family:"example", upstream:"Example.ttf", gitBlob:ensure.gitBlobHash(font)}],
    licenses:{example:ensure.gitBlobHash(license)},
    url:(family,name)=>`https://raw.githubusercontent.com/test/${family}/${name}`
  };
  try {
    const badLicense = async url => url.endsWith("OFL.txt") ? Buffer.from("NOT LICENSED") : font;
    await assert.rejects(ensure.installCoreFonts(root,badLicense,manifest), /License verification failed/);
    assert.equal(fs.existsSync(target), false);
    const badFont = async url => url.endsWith("OFL.txt") ? license : Buffer.from("NOT A FONT");
    await assert.rejects(ensure.installCoreFonts(root,badFont,manifest), /Integrity check failed/);
    assert.equal(fs.existsSync(target), false);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
});

test("font installer is a no-op if all five valid fonts already exist", async () => {
  const root = tempRoot();
  try {
    const fonts = path.join(root, "assets", "fonts");
    fs.mkdirSync(fonts, { recursive: true });
    for (const item of core.CORE_FONTS) fs.writeFileSync(path.join(fonts, item.name), validBytes());
    const license = Buffer.from("SIL OPEN FONT LICENSE Version 1.1\n");
    fs.mkdirSync(path.join(fonts,"licenses"));
    const manifest = { fonts:core.CORE_FONTS.map(item=>({...item,gitBlob:ensure.gitBlobHash(validBytes())})), licenses:Object.fromEntries(Object.keys(core.LICENSE_BLOBS).map(family=>[family,ensure.gitBlobHash(license)])), url:core.upstreamUrl };
    for (const family of Object.keys(manifest.licenses)) fs.writeFileSync(path.join(fonts,"licenses",`${family}-OFL.txt`),license);
    const result = await ensure.installCoreFonts(root, async () => { throw new Error("No network should be needed"); },manifest);
    assert.deepEqual(result, { installed: 0, required: 5 });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("batch build offers font restoration before release preflight, CI restores fonts too", () => {
  const root = path.resolve(__dirname, "..");
  const batch = fs.readFileSync(path.join(root, "Build-BOCKIS.bat"), "utf8");
  assert.ok(batch.indexOf("ensure-core-fonts.js check") < batch.indexOf("npm run release:preflight"));
  assert.match(batch, /choice \/C JN/);
  assert.match(batch, /ensure-core-fonts\.js install/);
  const workflow = fs.readFileSync(path.join(root, ".github", "workflows", "windows-release.yml"), "utf8");
  assert.ok(workflow.indexOf("npm run fonts:core") < workflow.indexOf("npm run release:preflight"));
});

 test("verified existing fonts still require their matching OFL licenses", async () => {
  const root=tempRoot(),font=validBytes(),license=Buffer.from("SIL OPEN FONT LICENSE Version 1.1\n");
  const manifest={fonts:[{name:"example.ttf",family:"example",upstream:"Example.ttf",gitBlob:ensure.gitBlobHash(font)}],licenses:{example:ensure.gitBlobHash(license)},url:(family,name)=>name};
  try {
    const dir=path.join(root,"assets/fonts");fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"example.ttf"),font);
    assert.deepEqual(ensure.missingLicenses(root,manifest.licenses),["example"]);
    const calls=[];const result=await ensure.installCoreFonts(root,async name=>{calls.push(name);return license;},manifest);
    assert.deepEqual(calls,["OFL.txt"]);assert.equal(result.installed,0);assert.deepEqual(ensure.missingLicenses(root,manifest.licenses),[]);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
 });

test("the source checkout contains the verified base fonts and licenses for offline builds", async () => {
  const root = path.resolve(__dirname, "..");
  assert.deepEqual(ensure.missingFonts(root), []);
  assert.deepEqual(ensure.missingLicenses(root), []);
  const result = await ensure.installCoreFonts(root, async () => assert.fail("unexpected font download"));
  assert.deepEqual(result, { installed: 0, required: 5 });
});
