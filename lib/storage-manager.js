"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const fsp = fs.promises;
const CACHE = "wallpaper-cache";
const legacy = /^edex-(?:desktop-span-(\d{13})|wall-(\d{13})-(\d{1,3}))-(\d{1,5})x(\d{1,5})\.bmp$/;
const age = 7 * 86400000;

function wallpaperSlot(root, monitor) {
  if (monitor !== "span" && (!Number.isInteger(monitor) || monitor < 0)) throw Error("Invalid monitor");
  const dir = path.join(root, CACHE);
  fs.mkdirSync(dir,{recursive:true});
  if (!fs.lstatSync(dir).isDirectory()) throw Error("Invalid wallpaper cache");
  const slots = [0,1].map(n => path.join(dir, "edex-wall-"+monitor+"-"+n+".bmp"));
  const times = slots.map(file => {
    const stat = fs.lstatSync(file,{throwIfNoEntry:false});
    if (stat && (!stat.isFile() || stat.nlink !== 1)) throw Error("Invalid wallpaper slot");
    return stat?.mtimeMs ?? -1;
  });
  return slots[times[0] <= times[1] ? 0 : 1];
}

function writeGrid(file, data) {
  const temp = file + "." + crypto.randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp,data,{flag:"wx"});
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
}

async function folderBytes(dir) {
  let total = 0;
  let entries;
  try {
    if (!(await fsp.lstat(dir)).isDirectory()) return 0;
    entries = await fsp.readdir(dir,{withFileTypes:true});
  } catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
  for (const entry of entries) {
    const file = path.join(dir,entry.name);
    if (entry.isDirectory()) total += await folderBytes(file);
    else if (entry.isFile()) {
      try { total += (await fsp.lstat(file)).size; }
      catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }
  return total;
}

async function inspect(file, match) {
  const stat = await fsp.lstat(file);
  const w = +match[4], h = +match[5];
  const bytes = Math.ceil(w*3/4)*4*h;
  if (!stat.isFile() || stat.nlink !== 1 || !w || !h || stat.size !== bytes+54) return;
  const handle = await fsp.open(file,"r");
  try {
    const header = Buffer.alloc(54);
    const read = await handle.read(header,0,54,0);
    if (read.bytesRead !== 54 || header.toString("ascii",0,2) !== "BM" ||
        header.readUInt32LE(2) !== stat.size || header.readUInt32LE(10) !== 54 ||
        header.readUInt32LE(14) !== 40 || header.readInt32LE(18) !== w ||
        header.readInt32LE(22) !== h || header.readUInt16LE(26) !== 1 ||
        header.readUInt16LE(28) !== 24 || header.readUInt32LE(30) !== 0 ||
        header.readUInt32LE(34) !== bytes) return;
    return {size:stat.size,mtime:stat.mtimeMs,ino:stat.ino,ctime:stat.ctimeMs};
  } finally { await handle.close(); }
}

function same(a,b) {
  return b && a.size === b.size && a.ino === b.ino && a.mtime === b.mtime && a.ctime === b.ctime;
}

async function analyze(root, current, now=Date.now()) {
  if (!(await fsp.lstat(root)).isDirectory()) throw Error("Invalid profile directory");
  const files = await fsp.readdir(root);
  const recent = new Map(), records = [], keep = new Set();
  let blocked = false;
  function protect(text) {
    for (const name of text.match(/edex-(?:desktop-span|wall)-[\d-]+\d+x\d+\.bmp/gi) || []) keep.add(name.toLowerCase());
  }
  try {
    const active = await current();
    if (!Array.isArray(active) || !active.length) throw Error("No display information");
    active.forEach(protect);
  } catch { blocked = true; }
  for (const name of files) {
    const file = path.join(root,name);
    if (/^(?:.*\.json|edex-wall-pack\.txt)$/i.test(name)) {
      try {
        const stat = await fsp.lstat(file);
        if (!stat.isFile() || stat.size > 32*1024*1024) throw Error("Unreadable reference");
        protect(await fsp.readFile(file,"utf8"));
      } catch { blocked = true; }
    }
    const match = legacy.exec(name);
    if (!match) continue;
    const stat = await inspect(file,match).catch(()=>null);
    if (!stat) continue;
    const stamp = Number(match[1] || match[2]);
    const key = match[3] || "span";
    if (!recent.has(key) || stamp > recent.get(key).stamp) recent.set(key,{name,stamp});
    records.push({name,stamp,...stat});
  }
  for (const {name} of recent.values()) keep.add(name);
  const candidates = blocked ? [] : records.filter(r=>!keep.has(r.name) && Math.max(r.mtime,r.stamp) < now-age);
  const sum = rows => rows.reduce((total,row)=>total+row.size,0);
  const sizes = {};
  for (const [key,dir] of Object.entries({packages:"content-packs",wallpapers:CACHE,cache:"Cache",gpu:"GPUCache"})) {
    sizes[key] = await folderBytes(path.join(root,dir));
  }
  return {candidates,summary:{...sizes,legacy:sum(records),count:records.length,eligible:candidates.length,bytes:sum(candidates),blocked}};
}

async function clean(root, current, approved) {
  const fresh = await analyze(root,current);
  const allowed = new Map(approved.map(r=>[r.name,r]));
  let removed = 0, bytes = 0;
  for (const row of fresh.candidates) {
    if (!same(row,allowed.get(row.name))) continue;
    const file = path.join(root,row.name);
    try {
      if (!same(row,await inspect(file,legacy.exec(row.name)))) continue;
      await fsp.unlink(file);
      removed++;
      bytes += row.size;
    } catch { /* Skip locked or changed files. */ }
  }
  return {removed,bytes,skipped:approved.length-removed};
}

module.exports = { wallpaperSlot, writeGrid, analyze, clean };
