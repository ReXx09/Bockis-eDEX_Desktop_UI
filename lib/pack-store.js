"use strict";
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {pathToFileURL}=require("node:url");
const {check,sha,decodePack,header,entryId,compare,toTheme,MAX_PACK,positive,hash}=require("./pack-format");

const refs=data=>data.items.flatMap(item=>item.image?[item.image]:Object.values(item.icons||{}));
function usedBy(settings,ids) {
  function used(s) {
    return [s?.theme,s?.desktopIconPack,s?.wallpaper,...Object.values(s?.displayWallpapers||{})].some(k=>ids.has(k));
  }
  if(used(settings))return "Eine Auswahl auf dem Desktop oder einem Monitor verwendet dieses Paket. Bitte zuerst wechseln.";
  const preset=settings?.presets?.find(p=>used(p.settings));
  return preset?"Dieses Paket wird im Preset „"+preset.name+"“ verwendet.":"";
}
function write(file,bytes) {
  const temp=file+"."+crypto.randomUUID()+".tmp";
  try {
    fs.writeFileSync(temp,bytes,{flag:"wx",mode:0o600});
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
}
function createStore(userData,{getSettings=()=>({}),reservedThemes=()=>[]}={}) {
  const dir=path.join(userData,"content-packs"),objects=path.join(dir,"objects");
  const file=id=>path.join(dir,"pack-"+id+".json");
  const image=meta=>path.join(objects,meta.hash+".png");
  const entries=new Map(),warnings=[];
  const reserved=data=>{
    if(data.type!=="themes")return;
    const names=new Set(reservedThemes().map(s=>s.toLowerCase()));
    check(!data.items.some(it=>names.has(entryId(data,it))),"Name kollidiert mit einem eigenen Theme");
  };
  // Only small manifests and file sizes are needed at startup. No automatic network checks.
  if(fs.existsSync(dir)) for(const name of fs.readdirSync(dir).sort()) {
    if(!/^pack-[a-z][a-z0-9-]{0,17}\.json$/.test(name))continue;
    try {
      const manifest=path.join(dir,name),stat=fs.lstatSync(manifest);
      check(stat.isFile() && stat.size<=256*1024);
      const record=JSON.parse(fs.readFileSync(manifest,"utf8"));
      const {data}=decodePack(record.data,{stored:true});
      check(manifest===file(data.id));
      reserved(data);
      for(const meta of refs(data)) {
        const s=fs.lstatSync(image(meta));check(s.isFile() && s.size===meta.size);
      }
      entries.set(data.id,{data,digest:hash(record.digest),size:positive(record.size,MAX_PACK)});
    } catch {warnings.push(name);}
  }

  function snapshot() {
    const out={installed:[],wallpapers:{},themes:{},icons:{},panels:{},warnings:[...warnings]};
    for(const {data,size,digest} of entries.values()) {
      const items=data.items.map(item=>{
        const id=entryId(data,item),label=item.label;
        if(data.type==="wallpapers") {
          const {width,height}=item.image;
          out.wallpapers[id]={id,label,width,height,pack:true,motion:item.motion,image:id+".png",
            url:pathToFileURL(image(item.image)).href};
        } else if(data.type==="themes") out.themes[id]=toTheme(item.palette);
        else if(data.type==="panels") out.panels[id]={label,boxes:item.boxes};
        else if(data.type==="icons") out.icons[id]={label,files:Object.fromEntries(
          Object.entries(item.icons).map(([slot,meta])=>[slot,pathToFileURL(image(meta)).href]))};
        return {id,label};
      });
      out.installed.push({...header(data),size,digest,items});
    }
    return out;
  }
  function release(unused) {
    if(warnings.length)return; // avoid deleting files belonging to an unreadable manifest
    const keep=new Set([...entries.values()].flatMap(r=>refs(r.data).map(m=>m.hash)));
    for(const meta of unused) if(!keep.has(meta.hash)) {
      try {fs.rmSync(image(meta),{force:true});} catch { /* a Windows image viewer may still hold the old file */ }
    }
  }
  function install({data,blobs,size,digest}) {
    const old=entries.get(data.id);
    positive(size,MAX_PACK);hash(digest);
    if(old) {
      check(old.data.type===data.type && compare(data.version,old.data.version)>0,"Nur eine neuere Version desselben Pakettyps kann installiert werden");
      const next=new Set(data.items.map(i=>i.key));
      const removed=old.data.items.filter(i=>!next.has(i.key));
      const reason=usedBy(getSettings(),new Set(removed.map(i=>entryId(old.data,i))));
      check(!reason,reason);
    }
    reserved(data);
    const record={data,size,digest};
    fs.mkdirSync(objects,{recursive:true});
    check(!fs.lstatSync(objects).isSymbolicLink(),"Ungültiger Paketordner");
    try {
      for(const meta of refs(data)) {
        const bytes=blobs.get(meta.hash);
        check(bytes?.length===meta.size && sha(bytes)===meta.hash,"Bilddaten beschädigt");
        const dest=image(meta);
        if(fs.existsSync(dest)) {
          const s=fs.lstatSync(dest);
          check(s.isFile());
          if(s.size===bytes.length && fs.readFileSync(dest).equals(bytes))continue;
        }
        write(dest,bytes);
      }
      // Publishing the single manifest is the commit point.
      write(file(data.id),JSON.stringify(record));
    } catch(err) {release(refs(data));throw err;}
    entries.set(data.id,record);
    const warn=warnings.indexOf(path.basename(file(data.id)));
    if(warn>=0)warnings.splice(warn,1);
    if(old)release(refs(old.data));
  }
  function remove(id,digest) {
    const record=entries.get(id);
    check(record && record.digest===digest,"Paketliste wurde geändert");
    const reason=usedBy(getSettings(),new Set(record.data.items.map(i=>entryId(record.data,i))));
    check(!reason,reason);
    fs.unlinkSync(file(id));
    entries.delete(id);
    release(refs(record.data));
  }
  return {install,remove,snapshot};
}
module.exports={createStore,usedBy};
