"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {wallpaperSlot, writeGrid, analyze, clean} = require("../lib/storage-manager");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"bockis-storage-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const past = Date.now()-30*86400000;
  function grid(n,monitor="span") {
    const prefix = monitor==="span" ? "desktop-span-"+(past+n) : "wall-"+(past+n)+"-"+monitor;
    const file = path.join(root,"edex-"+prefix+"-32x32.bmp");
    const buf = Buffer.alloc(54+32*32*3);
    buf.write("BM");
    for (const [offset,value] of [[2,buf.length],[10,54],[14,40],[18,32],[22,32],[34,buf.length-54]]) {
      buf.writeUInt32LE(value,offset);
    }
    buf.writeUInt16LE(1,26);
    buf.writeUInt16LE(24,28);
    fs.writeFileSync(file,buf);
    fs.utimesSync(file,new Date(past),new Date(past));
    return file;
  }
  return {root,grid};
}

test("repeated grid renders reuse at most two files per monitor and two span files",t=>{
  const {root}=fixture(t);
  for (let i=0;i<20;i++) for(const monitor of ["span",0,1,2]) {
    const slot = wallpaperSlot(root,monitor);
    writeGrid(slot,Buffer.from(String(i)));
    assert.equal(fs.readFileSync(slot,"utf8"),String(i));
  }
  assert.equal(fs.readdirSync(path.join(root,"wallpaper-cache")).length,8);
  assert.throws(()=>wallpaperSlot(root,"../bad"));
});

test("cleanup rescans references and removes only previously approved, unchanged, unused BMPs",async t=>{
  const {root,grid}=fixture(t);
  const old=grid(1),active=grid(2),backup=grid(3),latest=grid(7),changed=grid(4),later=grid(5),custom=grid(6);
  const monitor=grid(1,0),lastMonitor=grid(2,0),recent=grid(0,0);
  fs.utimesSync(recent,new Date(),new Date());
  fs.writeFileSync(path.join(root,"wallpaper-backup.json"),JSON.stringify({Wallpaper:backup}));
  fs.writeFileSync(path.join(root,"organizer-settings.json"),JSON.stringify({windowsWallpaper:custom}));
  const bogus=path.join(root,"edex-wall-1700000000000-1-32x32.bmp");
  fs.writeFileSync(bogus,Buffer.alloc(54+32*32*3));
  const other=path.join(root,"edex-wall-1700000000000-photo.bmp");
  fs.copyFileSync(old,other);
  const scan=await analyze(root,async()=>[active]);
  assert.equal(scan.summary.eligible,4);
  const extra=grid(0);
  fs.utimesSync(changed,new Date(),new Date());
  const result=await clean(root,async()=>[active,later],scan.candidates);
  assert.deepEqual(result,{removed:2,skipped:2,bytes:2*(54+32*32*3)});
  for(const file of [active,backup,latest,custom,changed,later,lastMonitor,recent,extra,bogus,other])assert.ok(fs.existsSync(file));
  for(const file of [old,monitor])assert.ok(!fs.existsSync(file));
});

test("unavailable monitor state blocks cleanup even after a successful scan",async t=>{
  const {root,grid}=fixture(t);
  const first=grid(1);grid(2);
  const scan=await analyze(root,async()=>[""]);
  assert.equal(scan.summary.eligible,1);
  const failed=async()=>{throw Error("unavailable")};
  assert.equal((await analyze(root,failed)).summary.blocked,true);
  assert.equal((await clean(root,failed,scan.candidates)).removed,0);
  assert.ok(fs.existsSync(first));
});
