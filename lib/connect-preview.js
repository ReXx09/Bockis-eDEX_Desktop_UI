"use strict";
const fs=require('node:fs/promises');
const path=require('node:path');
async function readConnectPreview(appData){
 const filename=path.join(appData,'TouchPortal','plugins','BOCKIS-eDEX-Connect','overview-preview.png');
 let file;
 try {
  file=await fs.open(filename,'r');const stat=await file.stat();
  if(!stat.isFile()||stat.size<33||stat.size>2*1024*1024)return null;
  const png=Buffer.alloc(stat.size);const {bytesRead}=await file.read(png,0,png.length,0);
  if(bytesRead!==png.length||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.toString('ascii',12,16)!=='IHDR')return null;
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);if(!width||!height||width>2048||height>2048)return null;
  return {dataUrl:'data:image/png;base64,'+png.toString('base64'),width,height,modified:stat.mtimeMs};
 }catch{return null;}finally{await file?.close().catch(()=>{});}
}
module.exports={readConnectPreview};
