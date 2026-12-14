"use strict";
// Version 1 accepts declarative data only. No package-supplied paths, CSS, JS or URLs.
const { createHash } = require("node:crypto");
const { PANEL_META } = require("../src/renderer/panel-catalog");
const { normalizeTheme } = require("./theme-studio-store");
const MAX_PACK = 24 * 1024 * 1024, MAX_CATALOG = 2 * 1024 * 1024;
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const types = ["themes", "icons", "wallpapers", "panels"];
const slots = new Set(("ordner unterordner bilder desktop downloads dokumente papierkorb dieser_pc musik video netzwerk windows programme favoriten home cloud einstellungen benutzer " +
  "datei_exe datei_pdf datei_txt datei_zip datei_7z datei_rar datei_png datei_jpg datei_webp datei_gif datei_mp3 datei_mp4 datei_md datei_html datei_docx datei_xlsx datei_json datei_js").split(" "));
function check(ok, message = "Ungültiges Paketformat") {
  if (!ok) throw new Error(message);
}
function fields(obj, allowed) {
  check(obj && typeof obj === "object" && !Array.isArray(obj) &&
    Object.keys(obj).every(k => allowed.includes(k)), "Unbekanntes oder ungültiges Datenfeld");
}
function key(text) {
  check(typeof text === "string" && /^[a-z][a-z0-9-]{0,17}$/.test(text), "Ungültige Kennung");
  return text;
}
function label(text) {
  check(typeof text === "string" && text.trim() && text.length <= 60 &&
    !/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(text), "Ungültiger Titel");
  return text.trim();
}
function version(text) {
  check(typeof text === "string" && /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(text), "Ungültige Version");
  return text;
}
function compare(a,b) {
  const x = version(a).split("."), y = version(b).split(".");
  return x[0]-y[0] || x[1]-y[1] || x[2]-y[2];
}
function header(p) {
  check(types.includes(p.type), "Pakettyp nicht unterstützt");
  return {id:key(p.id), name:label(p.name), type:p.type, version:version(p.version)};
}
function positive(n, max) { check(Number.isSafeInteger(n) && n > 0 && n <= max, "Größenlimit überschritten"); return n; }
function hash(text) { check(typeof text === "string" && /^[a-f0-9]{64}$/.test(text), "Ungültiger SHA-256-Wert"); return text; }
function parse(bytes, max) {
  positive(bytes.length, max);
  try { return JSON.parse(bytes.toString("utf8")); } catch { throw new Error("Unlesbare Paketdatei"); }
}
function png(value, maxSide, maxSize, decode) {
  check(typeof value === "string" && value.length <= Math.ceil(maxSize/3)*4, "Bild zu groß");
  const b = Buffer.from(value,"base64");
  check(b.length >= 45 && b.length <= maxSize && b.toString("base64") === value &&
    b.subarray(0,16).toString("hex")==="89504e470d0a1a0a0000000d49484452" &&
    b.subarray(-12).toString("hex")==="0000000049454e44ae426082", "Ungültiges PNG-Bild");
  const width = positive(b.readUInt32BE(16), maxSide);
  const height = positive(b.readUInt32BE(20), maxSide);
  check(width*height <= 16777216, "Zu viele Bildpunkte");
  for (let i=8; i<b.length;) {
    check(i+12<=b.length,"PNG beschädigt");
    const length=b.readUInt32BE(i), type=b.toString("latin1",i+4,i+8);
    check(length<=b.length-i-12 && (type!=="IHDR" || i===8) && type!=="acTL" &&
      (type!=="IEND" || i+12===b.length),"PNG beschädigt oder animiert");
    i+=length+12;
  }
  if (decode) {
    const decoded=decode(b);
    check(decoded?.width===width && decoded?.height===height, "PNG kann nicht geladen werden");
  }
  return {bytes:b, hash:sha(b), width, height, size:b.length};
}
function catalog(bytes,decode) {
  const c=parse(bytes,MAX_CATALOG);
  fields(c,["format","release","packs"]);
  check(c.format===1 && Array.isArray(c.packs) && c.packs.length<=80,"Katalog nicht unterstützt");
  check(typeof c.release==="string" && /^v[\d.]+$/.test(c.release));
  version(c.release.slice(1));
  const seen=new Set();
  return {release:c.release, packs:c.packs.map(p=>{
    fields(p,["id","name","version","type","size","sha256","cover","labels"]);
    const h=header(p);
    check(!seen.has(h.id),"Doppeltes Paket");seen.add(h.id);
    check(Array.isArray(p.labels) && p.labels.length>0 && p.labels.length<=16);
    if(p.cover) png(p.cover,480,160*1024,decode);
    return {...h, labels:p.labels.map(label), size:positive(p.size,MAX_PACK), sha256:hash(p.sha256), cover:p.cover||""};
  })};
}
function layout(boxes) {
  fields(boxes,["desktop",...Object.keys(PANEL_META).filter(k=>!["dock","taskdock"].includes(k))]);
  const list=Object.values(boxes);
  check(list.length>0 && list.length<=12 && Object.keys(boxes).some(k=>k!=="desktop"),"Ungültige Panelanzahl");
  list.forEach((rect,i)=>{
    check(Array.isArray(rect) && rect.length===4 && rect.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
    const [l,t,r,b]=rect;
    check(r-l>=.08 && b-t>=.08,"Panel zu klein");
    check(list.slice(0,i).every(([x,y,u,v])=>l>=u||r<=x||t>=v||b<=y),"Panels überlappen sich");
  });
  return boxes;
}
function palette(p) {
  const names=["accent","background","surface","border","text"];
  fields(p,[...names,"style"]);
  check(names.every(k=>typeof p[k]==="string" && /^#[\da-f]{6}$/i.test(p[k])) &&
    ["square","brackets","chamfer","rounded","glass","glow"].includes(p.style),"Ungültige Theme-Farben");
  return p;
}
function toTheme(p) {
  const [r,g,b]=p.accent.slice(1).match(/../g).map(x=>parseInt(x,16));
  return normalizeTheme({colors:{r,g,b,black:p.background,light_black:p.surface,grey:p.border,
    text:p.text,heading:p.accent,secondaryText:p.text,buttonText:p.text},panelStyle:p.style,
    terminal:{foreground:p.text,background:p.background,cursor:p.accent},
    globe:{base:p.background,marker:p.accent,pin:p.text,satellite:p.accent}});
}
function decodePack(raw,{stored=false,decode}={}) {
  fields(raw,["format","id","name","version","type","items"]);
  check(raw.format===1 && Array.isArray(raw.items) && raw.items.length && raw.items.length<=16,"Paketversion oder Inhalt ungültig");
  const info=header(raw), blobs=new Map(), seen=new Set();
  function image(value,small) {
    const side=small?256:8192, limit=small?128*1024:12*1024*1024;
    if(stored) {
      fields(value,["hash","size","width","height"]);
      hash(value.hash);positive(value.width,side);positive(value.height,side);positive(value.size,limit);
      return value;
    }
    const {bytes,...meta}=png(value,side,limit,decode);
    blobs.set(meta.hash,bytes);
    return meta;
  }
  const items=raw.items.map(item=>{
    const allowed={themes:["palette"],icons:["icons"],panels:["boxes"],wallpapers:["image","motion"]};
    fields(item,["key","label",...allowed[info.type]]);
    const out={key:key(item.key),label:label(item.label)};
    check(!seen.has(out.key),"Doppelter Paketinhalt");seen.add(out.key);
    if(info.type==="themes") out.palette=palette(item.palette);
    if(info.type==="panels") out.boxes=layout(item.boxes);
    if(info.type==="wallpapers") {
      out.image=image(item.image,false);
      out.motion=item.motion??"still";
      check(["still","jet-fire","jet-ice"].includes(out.motion),"Unbekannte Animation");
    }
    if(info.type==="icons") {
      fields(item.icons,[...slots]);check(Object.keys(item.icons).length>0);
      out.icons=Object.fromEntries(Object.entries(item.icons).map(([k,v])=>[k,image(v,true)]));
    }
    return out;
  });
  return {data:{format:1,...info,items},blobs};
}
function unpack(bytes,decode) { return decodePack(parse(bytes,MAX_PACK),{decode}); }
const entryId=(p,item)=>"pack_"+p.id+"_"+item.key;
module.exports={sha,check,MAX_PACK,MAX_CATALOG,unpack,decodePack,header,catalog,compare,entryId,toTheme,positive,hash};

