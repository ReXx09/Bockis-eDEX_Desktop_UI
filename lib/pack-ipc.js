"use strict";
const path=require("node:path");
const {createSource, REPO}=require("./pack-download");
const {check}=require("./pack-format");

// Only trusted BOCKIS windows have access. URLs and file paths never come from the renderer.
function register({ipcMain,dialog,nativeImage,requireTrustedWindow,store,changed}) {
  const sources=new WeakMap();
  const busy=new WeakSet();
  const decode=bytes=>{
    const image=nativeImage.createFromBuffer(bytes);
    return image.isEmpty()?null:image.getSize();
  };
  ipcMain.handle("content-packs",async(event,command={})=>{
    const win=requireTrustedWindow(event);
    const sender=event.sender;
    check(!busy.has(sender),"Paketaktion läuft bereits");
    busy.add(sender);
    try {
      if(!sources.has(sender))sources.set(sender,createSource({decode}));
      const source=sources.get(sender);
      const {action,id,digest}=command;
      let prepared;
      if(action==="online"){
        return {catalog:await source.load(),source:REPO};
      } else if(action==="open"){
        const pick=await dialog.showOpenDialog(win,{properties:["openFile"],
          filters:[{name:"BOCKIS · catalog.json / .bockis-pack",extensions:["json","bockis-pack"]}]});
        if(pick.canceled || !pick.filePaths.length)return {canceled:true};
        const file=pick.filePaths[0];
        if(path.extname(file).toLowerCase()===".json")return {catalog:await source.load(file),source:path.basename(file)};
        prepared=await source.single(file);
      } else if(action==="install"){
        prepared=await source.prepare(id,digest);
      } else check(action==="remove","Unbekannte Paketaktion");

      const current=store().snapshot().installed.find(p=>p.id===(prepared?.data.id || id));
      if(!prepared)check(current && current.digest===digest,"Paketliste wurde geändert");
      const info=prepared?.data || current;
      const verb=!prepared?"Entfernen":current?"Aktualisieren":"Installieren";
      const choice=await dialog.showMessageBox(win,{type:"question",title:"BOCKIS · Pakete",
        message:info.name+"  ·  "+(current && prepared?current.version+" → ":"")+info.version,
        detail:info.items.map(i=>i.label).join("\n")+"\n\n"+Math.ceil((prepared?.size||current.size)/1024)+" KiB",
        buttons:[verb,"Abbrechen"],cancelId:1,defaultId:0,noLink:true});
      if(choice.response!==0)return {canceled:true};
      requireTrustedWindow(event);
      const latest=store().snapshot().installed.find(p=>p.id===info.id);
      check(latest?.digest===current?.digest,"Paket wurde auf einem anderen Monitor geändert");
      if(prepared)store().install(prepared);
      else store().remove(id,digest);
      changed(info);
      return {id:info.id};
    } finally {busy.delete(sender);}
  });
}
module.exports={register};
