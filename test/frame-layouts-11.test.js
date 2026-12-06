"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { normalizeTheme } = require("../lib/theme-studio-store");
const layouts = require("../src/frame-layouts");
const root = path.join(__dirname, "..");
const source = name => fs.readFileSync(path.join(root,name),"utf8");

const LAYOUTS = ["standard", "hud-divider", "tactical-grid", "instrument", "terminal-divider", "scale-ruler", "auto"];

test("Every frame layout survives normalized theme round-trip; legacy themes remain standard", () => {
  for (const frameLayout of LAYOUTS) assert.equal(normalizeTheme({frameLayout}).frameLayout,frameLayout);
  assert.equal(normalizeTheme({}).frameLayout,"standard");
  assert.equal(normalizeTheme({frameLayout:"bogus"}).frameLayout,"standard");
  const known=normalizeTheme({panelStyle:"chamfer",frameLayout:"tactical-grid"});
  assert.equal(known.panelStyle,"chamfer");
  assert.equal(known.frameLayout,"tactical-grid");
});

test("Frame detail parameters allowlisted and cannot inject CSS", () => {
  const clean=normalizeTheme({frameLayout:"instrument",frameDetails:{density:"compact",dividerStyle:"dashed",lineWidth:3,tickMarks:false,gridDots:false,sectionBorders:false}});
  assert.equal(clean.frameDetails.density,"compact");
  assert.equal(clean.frameDetails.dividerStyle,"dashed");
  assert.equal(clean.frameDetails.lineWidth,3);
  for (const key of ["tickMarks","gridDots","sectionBorders"]) assert.equal(clean.frameDetails[key],false);
  const bad=normalizeTheme({frameDetails:{density:"url(file:///x)",dividerStyle:"red;!important",lineWidth:999,gridDots:"false",sectionBorders:12}});
  assert.deepEqual(bad.frameDetails,{density:"normal",dividerStyle:"ticks",lineWidth:1,tickMarks:true,gridDots:true,sectionBorders:true});
  assert.doesNotMatch(JSON.stringify(layouts.variables(bad)),/url\(|!important/);
});

test("Automatic profiles are specific by panel and work in a pure module", () => {
  assert.equal(layouts.resolve({frameLayout:"auto"},"cpu"),"hud-divider");
  assert.equal(layouts.resolve({frameLayout:"auto"},"weather"),"instrument");
  assert.equal(layouts.resolve({frameLayout:"auto"},"terminal"),"terminal-divider");
  assert.equal(layouts.resolve({frameLayout:"auto"},"clock"),"scale-ruler");
  assert.equal(layouts.resolve({frameLayout:"auto"},"world"),"tactical-grid");
  assert.equal(layouts.resolve({frameLayout:"standard"},"cpu"),"standard");
  assert.equal(layouts.resolve({frameLayout:"auto"},"unknown"),"hud-divider");
});

test("Applying frame variables updates scoped attributes without touching user content", () => {
  const attrs={}; const data={};
  const el={style:{setProperty:(name,value)=>{attrs[name]=value}},dataset:data};
  const theme=normalizeTheme({colors:{r:65,g:217,b:255},frameLayout:"scale-ruler",frameDetails:{density:"wide",lineWidth:2,dividerStyle:"double",tickMarks:false}});
  layouts.applyVariables(el,theme);
  assert.equal(attrs["--frame-ruler-step"],"22px");
  assert.equal(attrs["--frame-line-width"],"2px");
  assert.equal(attrs["--frame-ticks-visible"],"0");
  assert.equal(attrs["--frame-accent"],"rgba(65, 217, 255, .72)");
  assert.equal(data.frameDivider,"double");
  const card={dataset:{panelId:"ram"},classList:{contains:()=>false}};
  layouts.decorate({querySelectorAll:()=>[card]}, {frameLayout:"auto"});
  assert.equal(card.dataset.frameLayout,"hud-divider");
});

test("Layout classes exist for actual desktop cards, studio sample and preview", () => {
  const css=source("src/frame-layouts.css");
  for (const l of LAYOUTS.filter(x=>x!=="auto" && x!=="standard")) assert.ok(css.includes(`data-frame-layout="${l}"`),l);
  assert.match(css,/pointer-events:none/);
  assert.match(css,/\.card-title::after/);
  assert.match(css,/\.card-body::before/);
  assert.match(css,/\.studio-frame-metrics/);
  const studio=source("src/theme-studio.js");
  assert.match(studio,/data-theme-setting="frameLayout"/);
  assert.match(studio,/data-frame-toggle="tickMarks"/);
  assert.match(studio,/applyPreviewTheme\(designSample, visualTheme\)/);
  assert.match(studio,/window\.edexFrameLayouts\?\.applyVariables/);
  assert.match(source("src/renderer/desktop-layout.js"),/edexFrameLayouts\?\.decorate/);
  assert.match(source("src/renderer.js"),/el\.dataset\.frameLayout/);
  assert.match(source("src/index.html"),/src="frame-layouts\.js"/);
  assert.match(source("src/theme-studio.html"),/src="frame-layouts\.js"/);
});

test("Each language supplies the frame strings for the new controls", () => {
  const languages=["en","de","zh-Hant"].map(k=>JSON.parse(source(`src/locales/${k}.json`)));
  const keys=Object.keys(languages[0]).filter(k=>k.startsWith("studio.frame."));
  assert.equal(keys.length,23);
  for(const dict of languages) for(const key of keys) assert.ok(dict[key],key);
});
