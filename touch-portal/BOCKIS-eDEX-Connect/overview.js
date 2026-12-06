(function(root,factory){const api=factory();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.edexOverviewModel=api;})(typeof window!=="undefined"?window:null,function(){
'use strict';
const defaults={Center:'cpu.temperature','Top Left':'gpu.temperature','Top Right':'board.temperature','Bottom Left':'gpu.load','Bottom Right':'cpu.load','Left Bar 1':'ram.free','Left Bar 2':'drive:C:','Right Bar 1':'vram.used','Right Bar 2':'drive:D:'};
const metrics={};
for(const group of ['cpu','gpu','board','ram','vram','network']){
 const keys=group==='board'?['temperature']:group==='network'?['upload','download']:['cpu','gpu'].includes(group)?['temperature','load','clock','power','fan']:['load','clock','used','total','free'];
 for(const key of keys){const [label,unit,max]=({temperature:['TEMP','C',110],load:['LOAD','%',100],clock:['CLOCK','MHZ',6000],power:['POWER','W',500],fan:['FAN','RPM',6000],used:['USED','GB',null],total:['TOTAL','GB',null],free:['FREE','GB',null],upload:['UPLOAD','MIB/S',100],download:['DOWNLOAD','MIB/S',100]})[key];metrics[`${group}.${key}`]={label:`${group.toUpperCase()} ${label}`,unit,max};}
}
const numeric=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
const valid=v=>typeof v==='string'&&(Object.hasOwn(metrics,v)||/^drive(?:-temp)?:[A-Z]:$/i.test(v)||v==='none');
function updateSlots(previous,items){const next={...previous};for(const item of Array.isArray(items)?items:[]){for(const slot of Object.keys(defaults)){const v=item?.[`Overview ${slot}`];if(typeof v!=='string')continue;const key=v.trim();if(!key||key.toLowerCase()==='auto')delete next[slot];else if(valid(key))next[slot]=key;}}return next;}
function resolveReading(values,slot,config={}){
 const selected=config[slot];const key=valid(selected)?selected:defaults[slot];
 if(key==='none')return {label:'OFF',text:'--',pct:null};
 let value=null,max=null,label,unit;
 if(key.startsWith('drive-temp:')){const name=key.slice(11).toUpperCase();const d=Array.isArray(values.drives)?values.drives.find(d=>String(d.name).replace(/[\\/]+$/,'').toUpperCase()===name):null;label=`TEMP ${name}`;unit='C';value=numeric(d?.temperature);max=110;}
 else if(key.startsWith('drive:')){const name=key.slice(6).toUpperCase();const d=Array.isArray(values.drives)?values.drives.find(d=>String(d.name).replace(/[\\/]+$/,'').toUpperCase()===name):null;label=`FREE ${name}`;unit='GB';value=numeric(d?.free)??(numeric(d?.freeBytes)===null?null:d.freeBytes/1024**3);max=numeric(d?.total)??(numeric(d?.totalBytes)===null?null:d.totalBytes/1024**3);if(d?.error)value=null;}
 else {({label,unit,max}=metrics[key]);const [group,metric]=key.split('.');value=numeric(values[key]);if(['free','used','total'].includes(metric)){const total=numeric(values[`${group}.total`]),used=numeric(values[`${group}.used`]);max=total;if(metric==='free')value=total!==null&&used!==null?Math.max(0,total-used):null;}}
 if(values.status!=='ready')value=null;
 const pct = value!==null&&max>0?Math.max(0,Math.min(100,value/max*100)):null;
 const kind = unit==='C' ? 'temperature' : (unit==='%' ? 'load' : 'value');
 return {key,label,text:value===null?'N/V':`${Math.round(value*(unit==='GB'||unit==='MIB/S'?10:1))/(unit==='GB'||unit==='MIB/S'?10:1)} ${unit}`,pct,value,unit,max,kind};
}
function resolve(values,slot,config={}){const {label,text,pct}=resolveReading(values,slot,config);return {label,text,pct};}
function normalizeSlots(source){const result={};for(const slot of Object.keys(defaults)){if(valid(source?.[slot]))result[slot]=source[slot];}return result;}
function fromModel(model,state,network){const values={status:state,drives:model.drives};for(const group of ['cpu','gpu','board','ram','vram','network'])for(const [key,value] of Object.entries((group==='network'?network:model[group])||{}))values[`${group}.${key}`]=group==='network'&&['upload','download'].includes(key)&&Number.isFinite(value)?value/1024**2:value;return values;}
const normalizeTemplate = value => ['grid','custom'].includes(value) ? value : 'hud';
const customDefaults = [{x:0,y:0,w:2,h:2,type:'dial',metric:'cpu.temperature'},{x:2,y:0,w:1,h:1,type:'number',metric:'gpu.temperature'},{x:3,y:0,w:1,h:1,type:'number',metric:'board.temperature'},{x:2,y:1,w:2,h:1,type:'bar',metric:'ram.load'},{x:0,y:2,w:2,h:1,type:'bar',metric:'cpu.load'},{x:2,y:2,w:2,h:1,type:'bar',metric:'vram.load'}];
function validateLayout(raw){
 if(!Array.isArray(raw)||raw.length<1||raw.length>12)throw Error('Invalid layout size');
 const occupied=new Set();return raw.map(m=>{
 if(!m||![m.x,m.y,m.w,m.h].every(Number.isInteger)||m.x<0||m.y<0||m.w<1||m.h<1||m.x+m.w>4||m.y+m.h>3||!['dial','bar','number'].includes(m.type)||!valid(m.metric)||m.metric==='none')throw Error('Invalid module');
 for(let y=m.y;y<m.y+m.h;y++)for(let x=m.x;x<m.x+m.w;x++){const k=y*4+x;if(occupied.has(k))throw Error('Overlapping modules');occupied.add(k);}
 return {x:m.x,y:m.y,w:m.w,h:m.h,type:m.type,metric:m.metric};});
}
function normalizeLayout(raw){try{return validateLayout(raw);}catch{return customDefaults.map(m=>({...m}));}}
function customReading(values,m){return resolve(values,'Center',{Center:m.metric});}
function customReadingDetailed(values,m){return resolveReading(values,'Center',{Center:m.metric});}
function themeAccent(theme){const c=theme?.colors;return c&&[c.r,c.g,c.b].every(v=>Number.isInteger(v)&&v>=0&&v<=255)?'#'+[c.r,c.g,c.b].map(v=>v.toString(16).padStart(2,'0')).join(''):null;}
function selectAccent(preference,theme){return preference==='auto' ? (/^#[0-9a-f]{6}$/i.test(theme||'')?theme:'cyan') : /^(cyan|amber|green|violet|#[0-9a-f]{6})$/i.test(preference||'')?preference.toLowerCase():'cyan';}
return {defaults,metrics,updateSlots,resolve,resolveReading,normalizeSlots,fromModel,normalizeTemplate,themeAccent,selectAccent,validateLayout,normalizeLayout,customReading,customReadingDetailed};
});
