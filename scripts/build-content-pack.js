"use strict";
// Local authoring format: pack.json, plus sibling PNGs. Never interpret paths in downloaded packs.
const fs=require("node:fs");
const path=require("node:path");
const {check,positive,MAX_PACK,unpack}=require("../lib/pack-format");
function build(manifest,output) {
  positive(fs.statSync(manifest).size,256*1024);
  const data=JSON.parse(fs.readFileSync(manifest,"utf8"));
  let total=0;
  function encode(name) {
    check(typeof name==="string" && /^[A-Za-z0-9_-]+\.png$/.test(name),"Nur PNGs im Quellordner");
    const file=path.join(path.dirname(manifest),name),stat=fs.lstatSync(file);
    total+=stat.size;
    check(stat.isFile() && total<=MAX_PACK,"Ungültige Bilddatei oder Paket zu groß");
    return fs.readFileSync(file).toString("base64");
  }
  for(const item of data.items) {
    if(data.type==="wallpapers")item.image=encode(item.image);
    if(data.type==="icons")item.icons=Object.fromEntries(Object.entries(item.icons).map(([k,v])=>[k,encode(v)]));
  }
  const bytes=Buffer.from(JSON.stringify(data));
  unpack(bytes);
  fs.mkdirSync(output,{recursive:true});
  const file=path.join(output,data.id+".bockis-pack");
  fs.writeFileSync(file,bytes);
  return file;
}
if(require.main===module) {
  const [, ,manifest,output]=process.argv;
  check(manifest && output,"node scripts/build-content-pack.js <pack.json> <Zielordner>");
  console.log(build(manifest,output));
}
module.exports={build};
