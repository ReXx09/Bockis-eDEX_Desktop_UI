"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {PANEL_META}=require("../src/renderer/panel-catalog");
const format=require("../lib/pack-format");
const {createStore,usedBy}=require("../lib/pack-store");
const {createSource,target}=require("../lib/pack-download");

const PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+xZMsAAAAASUVORK5CYII=";
const blob=Buffer.from(PNG,"base64");
const base=(type,id)=>({format:1,id,name:id+" package",version:"1.0.0",type,items:[]});
function prepare(raw) {
  const bytes=Buffer.from(JSON.stringify(raw));
  const unpacked=format.unpack(bytes);
  return {...unpacked,size:bytes.length,digest:format.sha(bytes)};
}
function wallpaper(id="scene") {
  const p=base("wallpapers",id);
  p.items=[{key:"aurora",label:"Aurora",image:PNG,motion:"jet-ice"}];
  return p;
}
function theme(id="palette") {
  const p=base("themes",id);
  p.items=[{key:"polar",label:"Polarlicht",palette:{accent:"#00d9ff",background:"#05080d",surface:"#10232b",border:"#1c9eb5",text:"#d6fbff",style:"brackets"}}];
  return p;
}
function icons(id="icons") {
  const p=base("icons",id);
  p.items=[{key:"frost",label:"Frost",icons:{ordner:PNG,datei_txt:PNG,desktop:PNG}}];
  return p;
}
function panels(id="layout") {
  const p=base("panels",id);
  p.items=[{key:"control",label:"Leitstand",boxes:{cpu:[0,.05,.35,.4],ram:[.65,.05,1,.4]}}];
  return p;
}
function writePack(dir,raw) {
  const out=path.join(dir,raw.id+".bockis-pack");
  fs.writeFileSync(out,Buffer.from(JSON.stringify(raw)));
  return out;
}

test("pack format accepts all four declarative package types",()=>{
  for(const raw of [wallpaper(),theme(),icons(),panels()]) {
    const result=format.unpack(Buffer.from(JSON.stringify(raw)));
    assert.equal(result.data.id,raw.id);
    assert.equal(result.data.items.length,1);
    assert.equal(result.blobs.size,raw.type==="themes"||raw.type==="panels"?0:1);
  }
});

test("pack format rejects executable-looking fields, unsafe layouts and invalid images",()=>{
  const raw=wallpaper();
  raw.script="alert(1)";
  assert.throws(()=>format.unpack(Buffer.from(JSON.stringify(raw))),/Datenfeld/);
  const overlap=panels();overlap.items[0].boxes.ram=[.2,.2,.9,.8];
  assert.throws(()=>format.unpack(Buffer.from(JSON.stringify(overlap))),/überlappen/);
  const bad=wallpaper();bad.items[0].image="data:image/png;base64,"+PNG;
  assert.throws(()=>format.unpack(Buffer.from(JSON.stringify(bad))),/PNG/);
  const motion=wallpaper();motion.items[0].motion="javascript";
  assert.throws(()=>format.unpack(Buffer.from(JSON.stringify(motion))),/Animation/);
});

test("pack store installs, snapshots, persists and restores all package types",()=>{
  const dir=fs.mkdtempSync(path.join(process.cwd(),".bockis-packs-"));
  try {
    const settings={};
    const store=createStore(dir,{getSettings:()=>settings});
    for(const raw of [wallpaper(),theme(),icons(),panels()]) store.install(prepare(raw));
    const snapshot=store.snapshot();
    assert.equal(snapshot.installed.length,4);
    assert.match(snapshot.wallpapers.pack_scene_aurora.url,/file:/);
    assert.equal(snapshot.themes.pack_palette_polar.colors.black,"#05080d");
    assert.equal(snapshot.icons.pack_icons_frost.files.ordner.startsWith("file:"),true);
    assert.deepEqual(snapshot.panels.pack_layout_control.boxes.cpu,[0,.05,.35,.4]);
    const restored=createStore(dir,{getSettings:()=>settings}).snapshot();
    assert.equal(restored.installed.length,4);
    assert.equal(restored.warnings.length,0);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test("pack store protects active references and accepts only newer updates",()=>{
  const dir=fs.mkdtempSync(path.join(process.cwd(),".bockis-packs-"));
  try {
    const settings={wallpaper:"pack_scene_aurora"};
    const store=createStore(dir,{getSettings:()=>settings});
    const first=prepare(wallpaper());store.install(first);
    assert.throws(()=>store.remove("scene",first.digest),/verwendet/);
    settings.wallpaper="grid";
    assert.throws(()=>store.install(first),/neuere Version/);
    const next=wallpaper();next.version="1.1.0";next.items[0].label="Aurora Update";
    const prepared=prepare(next);store.install(prepared);
    assert.equal(store.snapshot().installed[0].version,"1.1.0");
    assert.throws(()=>store.remove("scene","0".repeat(64)),/geändert/);
    store.remove("scene",prepared.digest);
    assert.equal(store.snapshot().installed.length,0);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test("local catalog source verifies digest, metadata and never follows arbitrary URLs",async()=>{
  const dir=fs.mkdtempSync(path.join(process.cwd(),".bockis-catalog-"));
  try {
    const raw=wallpaper("catalog-wall");
    const file=writePack(dir,raw), bytes=fs.readFileSync(file);
    const catalog={format:1,release:"v1.0.0",packs:[{id:raw.id,name:raw.name,version:raw.version,type:raw.type,size:bytes.length,sha256:format.sha(bytes),labels:["Aurora"]}]};
    const catalogFile=path.join(dir,"catalog.json");fs.writeFileSync(catalogFile,JSON.stringify(catalog));
    const source=createSource();const loaded=await source.load(catalogFile);
    assert.equal(loaded.packs[0].id,raw.id);
    const prepared=await source.prepare(raw.id,catalog.packs[0].sha256);
    assert.equal(prepared.data.items[0].label,"Aurora");
    await assert.rejects(()=>source.prepare(raw.id,"0".repeat(64)),/Katalog/);
    const changed=Buffer.from(JSON.stringify({...raw,name:"spoof"}));fs.writeFileSync(file,changed);
    await source.load(catalogFile);
    await assert.rejects(()=>source.prepare(raw.id,catalog.packs[0].sha256),/Prüfsumme/);
    assert.throws(()=>target("http://example.invalid/x"),/Downloadziel/);
    assert.throws(()=>target("https://example.invalid/x"),/Downloadziel/);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test("usedBy catches monitor and preset references",()=>{
  const settings={displayWallpapers:{"2":"pack_wallpaper_aurora"},presets:[{name:"Aurora",settings:{wallpaper:"pack_wallpaper_aurora"}}]};
  assert.match(usedBy(settings,new Set(["pack_wallpaper_aurora"])),/Desktop oder einem Monitor/);
  assert.match(usedBy({presets:settings.presets},new Set(["pack_wallpaper_aurora"])),/Preset/);
  assert.equal(usedBy({},new Set(["pack_wallpaper_aurora"])),"");
});

test("package source allows only catalog and package files on the configured branch", () => {
  const {target} = require("../lib/pack-download");
  const base = "https://raw.githubusercontent.com/ReXx09/Bockis-Package-Source/main/packages/";
  for (const file of ["catalog.json", "jet-duo.bockis-pack"]) assert.equal(target(base+file).href,base+file);
  for (const url of [base+"../catalog.json",base+"other/file.bockis-pack",base+"catalog.json?x",
    base.replace("/main/", "/dev/")+"catalog.json", "https://github.com/ReXx09/Bockis-eDEX-Packs/releases/latest/download/catalog.json"]) {
    assert.throws(()=>target(url));
  }
});
