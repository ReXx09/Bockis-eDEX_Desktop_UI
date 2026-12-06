"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { normalizeTheme } = require("../lib/theme-studio-store");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const STYLES = ["square", "rounded", "glass", "chamfer", "double", "brackets", "minimal", "glow", "heavy"];

test("All frame styles survive theme validation and unknown styles fall back safely", () => {
  for (const panelStyle of STYLES) {
    assert.equal(normalizeTheme({panelStyle, colors:{r:13,g:45,b:67}}).panelStyle, panelStyle);
  }
  assert.equal(normalizeTheme({panelStyle:"broken-theme-selector"}).panelStyle,"square");
  assert.equal(normalizeTheme({}).panelStyle,"square");
});

test("New frame styles are rendered in both real desktop and studio previews", () => {
  const css = read("src/organizer.css");
  const preview = read("src/theme-studio.css");
  const studio = read("src/theme-studio.js");
  for (const style of STYLES.filter(s => !["square","rounded","glass"].includes(s))) {
    assert.ok(css.includes(`panel-style-${style}`), `desktop ${style}`);
    assert.ok(preview.includes(`data-panel-style="${style}"`), `preview ${style}`);
    assert.ok(studio.includes(`value="${style}"`), `option ${style}`);
  }
  assert.match(studio,/data-id="design-sample"/);
  assert.match(studio,/applyPreviewTheme\(designSample, visualTheme\)/);
  assert.match(css,/pointer-events:none/);
});

test("New typography keeps independent panel and terminal fonts, with fallback", () => {
  const theme=normalizeTheme({cssvars:{font_main:"Chakra Petch",font_main_light:"Chakra Petch"},terminal:{fontFamily:"JetBrains Mono"}});
  assert.equal(theme.cssvars.font_main,"Chakra Petch");
  assert.equal(theme.cssvars.font_main_light,"Chakra Petch");
  assert.equal(theme.terminal.fontFamily,"JetBrains Mono");
  const studio=read("src/theme-studio.js");
  assert.match(studio,/font_main_light: input\.value/);
  assert.match(studio,/data-theme-setting="terminalFont"/);
  assert.match(studio,/item\.textContent = `\$\{value\} \(Theme\)`/);
  const layout=read("src/renderer/desktop-layout.js");
  assert.match(layout,/setProperty\("--font_main_light"/);
  assert.match(studio,/"Share Tech Mono", Consolas, monospace/); // studio fallback
});

test("Font pack is opt-in, sourced from pinned official Google Fonts revision", () => {
  const { REVISION, FAMILY_FILES, sourceUrl } = require("../scripts/optional-theme-fonts");
  assert.match(REVISION,/^[a-f0-9]{40}$/);
  assert.equal(Object.keys(FAMILY_FILES).length,11);
  for (const [family, file] of Object.entries(FAMILY_FILES)) {
    assert.match(sourceUrl(family,file), /^https:\/\/raw\.githubusercontent\.com\/google\/fonts\/[a-f0-9]{40}\/ofl\//);
    assert.ok(sourceUrl(family,file).includes(encodeURIComponent(file)));
  }
  assert.throws(()=>sourceUrl("../../invalid","a.ttf"),/Unknown/);
  const pkg=JSON.parse(read("package.json"));
  assert.match(pkg.scripts["fonts:install"],/install-optional-fonts/);
  for(const cmd of ["predist","prestart","prepare-assets"]){
    assert.ok(!String(pkg.scripts[cmd]||"").includes("fonts:install"));
  }
  assert.ok(read(".gitignore").includes("assets/fonts/optional/"));
});

test("Font downloader rejects non-font data and both studio documents load font definitions", () => {
  const { validFont } = require("../scripts/install-optional-fonts");
  assert.equal(validFont(Buffer.from("<html>not a font</html>")), false);
  assert.equal(validFont(Buffer.concat([Buffer.from("00010000","hex"),Buffer.alloc(4000)])),true);
  assert.equal(validFont(Buffer.concat([Buffer.from("4f54544f","hex"),Buffer.alloc(4000)])),true);
  assert.equal(validFont(Buffer.concat([Buffer.from("00010000","hex"),Buffer.alloc(2)])),false);
  assert.match(read("src/index.html"),/assets\/css\/fonts\.css/);
  assert.match(read("src/theme-studio.html"),/assets\/css\/fonts\.css/);
});
