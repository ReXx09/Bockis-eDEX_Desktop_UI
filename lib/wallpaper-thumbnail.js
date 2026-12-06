'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const MAX_BYTES=16*1024*1024;
// Only the saved wallpaper or the last file chosen through this window's native picker.
function allowedWallpaper(requested,saved,chosen){return typeof requested==='string'&&requested.length>0&&path.isAbsolute(requested)&&[saved,chosen].includes(requested)&&/\.(png|jpe?g|bmp)$/i.test(requested);}
async function wallpaperThumbnail(file,nativeImage){
  const handle=await fs.open(file,'r');let data;
  try{const stat=await handle.stat();if(!stat.isFile()||stat.size<1||stat.size>MAX_BYTES)throw new Error('Unsupported wallpaper size');data=Buffer.alloc(stat.size);let offset=0;while(offset<data.length){const {bytesRead}=await handle.read(data,offset,data.length-offset,offset);if(!bytesRead)throw new Error('Incomplete image');offset+=bytesRead;}}finally{await handle.close();}
  const image=nativeImage.createFromBuffer(data);if(image.isEmpty())throw new Error('Unsupported wallpaper image');
  const {width,height}=image.getSize();if(width<1||height<1||width*height>40000000)throw new Error('Unsupported wallpaper dimensions');
  const ratio=Math.min(1,640/width,360/height);const resized=ratio<1?image.resize({width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio))}):image;
  return {dataUrl:'data:image/png;base64,'+resized.toPNG().toString('base64'),width,height};
}
module.exports={allowedWallpaper,wallpaperThumbnail,MAX_BYTES};
