"use strict";
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const {check,sha,positive,MAX_CATALOG,MAX_PACK,catalog,unpack} = require("./pack-format");

const REPO="ReXx09/Bockis-eDEX-Packs";
const base="https://github.com/"+REPO+"/releases/";
const allowed=new Set(["github.com","release-assets.githubusercontent.com","objects.githubusercontent.com"]);
function target(input) {
  const url = new URL(input);
  check(url.protocol==="https:" && !url.port && !url.username && !url.password && allowed.has(url.hostname) &&
    (url.hostname!=="github.com" || url.pathname.startsWith("/"+REPO+"/releases/")),"Unzulässiges Downloadziel");
  return url;
}
async function download(input,max) {
  let url=target(input);
  const signal=AbortSignal.timeout(60000);
  for(let i=0;i<6;i++) {
    const response=await new Promise((resolve,reject)=>{
      https.get(url,{headers:{"User-Agent":"Bockis-eDEX-Packs/1"},signal},resolve).on("error",reject);
    });
    try {
      if([301,302,303,307,308].includes(response.statusCode) && response.headers.location) {
        url=target(new URL(response.headers.location,url));
        continue;
      }
      check(response.statusCode===200,"GitHub · HTTP "+response.statusCode);
      if(response.headers["content-length"]) positive(Number(response.headers["content-length"]),max);
      const chunks=[];let total=0;
      for await(const chunk of response) {
        total+=chunk.length;
        check(total<=max,"Download zu groß");
        chunks.push(chunk);
      }
      check(response.complete,"Download abgebrochen");
      return Buffer.concat(chunks,total);
    } finally { response.destroy(); }
  }
  throw new Error("Zu viele Weiterleitungen");
}
async function readFile(file,max) {
  const stat=await fs.promises.lstat(file);
  check(stat.isFile(),"Keine reguläre Paketdatei");
  positive(stat.size,max);
  const chunks=[];let total=0;
  for await (const chunk of fs.createReadStream(file)) {
    total+=chunk.length;
    check(total<=max,"Datei zu groß");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks,total);
}
// A catalog is scoped to one window. The renderer never chooses a URL or path.
function createSource({fetch=download,decode}={}) {
  let current=null;
  async function load(file) {
    const bytes=file?await readFile(file,MAX_CATALOG):await fetch(base+"latest/download/catalog.json",MAX_CATALOG);
    const parsed=catalog(bytes,decode);
    current={...parsed,dir:file?path.dirname(file):null};
    return parsed;
  }
  async function prepare(id,digest) {
    const row=current?.packs.find(p=>p.id===id && p.sha256===digest);
    check(row,"Katalog bitte neu laden");
    const filename=row.id+".bockis-pack";
    const bytes=current.dir?await readFile(path.join(current.dir,filename),row.size)
      :await fetch(base+"download/"+current.release+"/"+filename,row.size);
    check(bytes.length===row.size && sha(bytes)===row.sha256,"Paketgröße oder Prüfsumme falsch");
    const pack=unpack(bytes,decode);
    check(["type","id","version","name"].every(k=>pack.data[k]===row[k]) &&
      JSON.stringify(row.labels)===JSON.stringify(pack.data.items.map(i=>i.label)),"Inhalt weicht vom Katalog ab");
    return {...pack,size:bytes.length,digest:row.sha256};
  }
  async function single(file) {
    const bytes=await readFile(file,MAX_PACK);
    return {...unpack(bytes,decode),size:bytes.length,digest:sha(bytes)};
  }
  return {load,prepare,single};
}
module.exports={target,download,createSource,REPO};
