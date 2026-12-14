"use strict";
// Usage: node scripts/build-pack-catalog.js <directory> v1.0.0
// Local helper only. It never uploads files or edits the application release.
const fs=require("node:fs");
const path=require("node:path");
const {check,sha,header,unpack,catalog,MAX_PACK,positive}=require("../lib/pack-format");

function build(dir,release) {
  const files=fs.readdirSync(dir).filter(name=>name.endsWith(".bockis-pack")).sort();
  check(files.length>0,"Keine .bockis-pack-Dateien gefunden");
  const packs=files.map(name=>{
    const file=path.join(dir,name);
    positive(fs.statSync(file).size,MAX_PACK);
    const bytes=fs.readFileSync(file);
    const {data}=unpack(bytes);
    check(name===data.id+".bockis-pack","Dateiname und ID müssen übereinstimmen");
    const cover=path.join(dir,data.id+".cover.png");
    return {...header(data),size:bytes.length,sha256:sha(bytes),labels:data.items.map(i=>i.label),
      ...(fs.existsSync(cover)?{cover:fs.readFileSync(cover).toString("base64")}:{})};
  });
  const result=Buffer.from(JSON.stringify({format:1,release,packs},null,2)+"\n");
  catalog(result);
  fs.writeFileSync(path.join(dir,"catalog.json"),result);
  return packs.length;
}
if(require.main===module) {
  const [, ,dir,release]=process.argv;
  check(dir && release,"node scripts/build-pack-catalog.js <Ordner> v1.0.0");
  console.log(build(dir,release)+" Pakete in catalog.json");
}
module.exports={build};
