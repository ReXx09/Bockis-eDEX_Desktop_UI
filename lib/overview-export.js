'use strict';
const fs=require('node:fs');
const path=require('node:path');
const model=require('../src/panels/hardware-overview-model');
const view=require('../src/panels/hardware-overview-view');
const formats={landscape:[800,450],tablet:[800,600],square:[800,800],portrait:[450,800]};
function normalizeRequest(raw={}){
 raw=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const n=(v,d)=>Number.isInteger(v)&&v>=200&&v<=1600?v:d;
 return {mode:['mirror','adaptive','independent'].includes(raw.mode)?raw.mode:'mirror',format:Object.hasOwn(formats,raw.format)?raw.format:raw.format==='custom'?'custom':'square',width:n(raw.width,800),height:n(raw.height,450),template:['auto','hud','grid','custom','tron','advanced'].includes(raw.template)?raw.template:'auto',quality:['standard','hd','fullhd'].includes(raw.quality)?raw.quality:'standard',canvas:raw.canvas==='square'?'square':'native',history:raw.history!==false,slots:model.normalizeSlots(raw.slots),accent:typeof raw.accent==='string'?raw.accent:'auto',gpuId:typeof raw.gpuId==='string'&&raw.gpuId.length<=256?raw.gpuId:''};
}
const css=fs.readFileSync(path.join(__dirname,'../assets/css/mod_hardwareInspector.css'),'utf8').split(/\r?\n/).filter(line=>line.startsWith('.hardware-overview-svg .ov-')||line.startsWith('.hardware-overview-svg { --ov-')).join('\n');
const hex=(value,fallback)=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value:fallback;
const accentHex={cyan:'#35d6e8',amber:'#ffb948',green:'#52e091',violet:'#be96ff'};
function makeExport(data,raw,theme,history=[]){
 const config=normalizeRequest(raw),base=config.format==='custom'?[config.width,config.height]:formats[config.format];
 const scale=config.format==='custom'||config.quality==='standard'?1:(config.quality==='hd'?1280:1920)/Math.max(...base);
 const [contentWidth,contentHeight]=base.map(v=>Math.round(v*scale));
 const [width,height]=config.canvas==='square'?[Math.max(contentWidth,contentHeight),Math.max(contentWidth,contentHeight)]:[contentWidth,contentHeight];
 const selected=config.gpuId&&data.gpus?.find(g=>g.id===config.gpuId);
 const source=config.gpuId?{...data,gpu:selected?.gpu,vram:selected?.vram}:data;
 const values=model.fromModel(source,data.state,data.network);
 const independent=config.mode==='independent';
 const chosen=independent&&config.template!=='auto'?config.template:data.overviewTemplate;
 const template=['tron','advanced'].includes(chosen)?chosen:model.normalizeTemplate(chosen);
 const slots={...model.normalizeSlots(data.overviewSlots),...(independent?config.slots:{})};
 const accent=model.selectAccent(independent?config.accent:'auto',data.themeAccent),color=hex(accent,accentHex[accent]||'#35d6e8');
 const bg=hex(theme?.colors?.black,'#080d12');
 const textColor=independent&&config.accent!=='auto'?color:hex(theme?.colors?.text,color);
 const style=`.hardware-overview-svg{color:${textColor};text-anchor:middle;font-family:Arial,sans-serif;--panel-bg:${bg};--hardware-surface:${hex(theme?.colors?.light_black,bg)}}\n${css}`;
 const aspect=config.mode==='adaptive'?view.aspect(contentWidth,contentHeight):'wide';
 const special=['tron','advanced'].includes(template);
 const inner=special?require('./sensor-panel-templates').render(template,source,values,color,bg,history,{history:config.history}).replace('<svg ',`<svg width="${contentWidth}" height="${contentHeight}" `):view.svg(values,slots,template,data.customLayout,aspect).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ preserveAspectRatio="[^"]*"/,'').replace('role="img"',`width="${contentWidth}" height="${contentHeight}" preserveAspectRatio="xMidYMid meet" role="img"`);
 // The renderer's SVG uses escaped data and bounded layout values. No external images or fonts.
 const svg=inner.replace(/(<svg[^>]*>)/,`$1<style>${style}</style>`);
 return {svg,width,height,contentWidth,contentHeight,background:bg,template,mode:config.mode};
}
function createRasterizer(BrowserWindow,{idleMs=30000}={}){
 let win,initializing,pending=false,closed=false,idleTimer,last;
 function release(){if(win&&!win.isDestroyed())win.destroy();win=null;initializing=null;}
 function scheduleIdle(){clearTimeout(idleTimer);if(!closed){idleTimer=setTimeout(()=>{if(!pending)release();},idleMs);idleTimer.unref?.();}}

 async function ready(){
  if(closed)throw Error('Rasterizer closed');
  if(win&&!win.isDestroyed()&&initializing){await initializing;return win;}
  win=new BrowserWindow({show:false,skipTaskbar:true,width:240,height:240,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  win.__bockisUtilityWindow=true;
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  initializing=win.loadFile(path.join(__dirname,'../src/connect-rasterizer.html'));
  await initializing;return win;
 }
 async function render(image){
  if(closed)throw Error('Rasterizer closed');
  const key=JSON.stringify(image);
  if(last?.key===key)return last.png;
  if(pending)throw Error('Rasterizer busy or closed');
  clearTimeout(idleTimer);pending=true;let timer;
  try{
   const job=(async()=>{const window=await ready();return window.webContents.executeJavaScript(`(async()=>{const spec=${JSON.stringify(image)};const img=new Image();const url=URL.createObjectURL(new Blob([spec.svg],{type:'image/svg+xml'}));try{img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=spec.width;canvas.height=spec.height;const ctx=canvas.getContext('2d');ctx.fillStyle=spec.background;ctx.fillRect(0,0,spec.width,spec.height);const w=spec.contentWidth||spec.width,h=spec.contentHeight||spec.height;ctx.drawImage(img,(spec.width-w)/2,(spec.height-h)/2,w,h);return canvas.toDataURL('image/png').split(',')[1];}finally{URL.revokeObjectURL(url);}})()`);})();
   const png=await Promise.race([job,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Rasterizer timeout')),5000);})]);
   if(typeof png!=='string'||png.length>2800000||!png.startsWith('iVBORw0KGgo'))throw Error('Invalid PNG');if(!closed)last={key,png};return png;
  }catch(e){if(win&&!win.isDestroyed())win.destroy();win=null;initializing=null;throw e;}finally{clearTimeout(timer);pending=false;scheduleIdle();}
 }
 return {render,close(){closed=true;clearTimeout(idleTimer);last=null;release();}};
}
module.exports={normalizeRequest,makeExport,createRasterizer};
