"use strict";
const {defaults,metrics}=require('./overview');
const formats={landscape:[800,450],tablet:[800,600],square:[800,800],portrait:[450,800]};
const choices={
 'Overview quality':{'Standard (800 px)':'standard','HD (1280 px)':'hd','Full HD (1920 px)':'fullhd'},
 'Overview canvas':{'Native display format':'native','Square compatibility canvas':'square'},
 'Overview template':{'Automatic (BOCKIS)':'auto','HUD':'hud','GRID':'grid','CUSTOM':'custom','TRON':'tron','ADVANCED':'advanced'},
 'Overview image format':{'16:9 Landscape':'landscape','4:3 Tablet':'tablet','1:1 Square':'square','9:16 Portrait':'portrait','Custom resolution':'custom'},
 'Overview rendering':{'Mirror BOCKIS design':'mirror','Adapt layout to screen':'adaptive','Independent layout':'independent'},
 'Visual accent':{'Automatic (BOCKIS)':'auto','Cyan':'cyan','Amber':'amber','Green':'green','Violet':'violet','Red':'#ff4545','White':'#ffffff'},
};
const slotChoices={'Automatic (BOCKIS)':'auto','Disabled':'none'};
for(const [id,m] of Object.entries(metrics))slotChoices[`${m.label} (${m.unit})`]=id;
for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){slotChoices[`Free space ${letter}:`]=`drive:${letter}:`;slotChoices[`Temperature ${letter}:`]=`drive-temp:${letter}:`;}
for(const slot of Object.keys(defaults))choices['Overview '+slot]=slotChoices;
function choice(name,value,fallback){const map=choices[name];if(typeof value!=='string')return fallback;const s=value.trim();if(Object.hasOwn(map,s))return map[s];const lower=s.toLowerCase();return Object.values(map).find(v=>v.toLowerCase()===lower)||fallback;}
function dimension(v,fallback){const n=Number(v);return Number.isInteger(n)&&n>=200&&n<=1600?n:fallback;}
function normalize(previous={},items=[]){const next={token:'',gpuId:'',interval:2000,accent:'auto',template:'auto',slots:{},savePreview:true,format:'square',mode:'mirror',width:800,height:450,quality:'standard',canvas:'native',history:true,...previous,slots:{...previous.slots}};
 for(const item of Array.isArray(items)?items:[]){if(!item||typeof item!=='object')continue;
  if(typeof item.Token==='string')next.token=item.Token.trim();if(typeof item['GPU ID']==='string')next.gpuId=item['GPU ID'].trim();
  if(Object.hasOwn(item,'Interval (ms)')){const n=Number(item['Interval (ms)']);next.interval=Number.isFinite(n)&&n>=1000&&n<=10000?Math.round(n):2000;}
  if(Object.hasOwn(item,'Save local preview'))next.savePreview=/^(true|on|1)$/i.test(String(item['Save local preview']));
  if(Object.hasOwn(item,'Overview quality'))next.quality=choice('Overview quality',item['Overview quality'],'standard');
  if(Object.hasOwn(item,'Overview canvas'))next.canvas=choice('Overview canvas',item['Overview canvas'],'native');
  if(Object.hasOwn(item,'Overview history'))next.history=/^(true|on|1)$/i.test(String(item['Overview history']));
  if(Object.hasOwn(item,'Overview image format'))next.format=choice('Overview image format',item['Overview image format'],'square');
  if(Object.hasOwn(item,'Overview rendering'))next.mode=choice('Overview rendering',item['Overview rendering'],'mirror');
  if(Object.hasOwn(item,'Overview template'))next.template=choice('Overview template',item['Overview template'],'auto');
  if(Object.hasOwn(item,'Visual accent')){const raw=String(item['Visual accent']);next.accent=/^#[0-9a-f]{6}$/i.test(raw)?raw:choice('Visual accent',raw,'auto');}
  if(Object.hasOwn(item,'Custom image width'))next.width=dimension(item['Custom image width'],800);
  if(Object.hasOwn(item,'Custom image height'))next.height=dimension(item['Custom image height'],450);
  for(const slot of Object.keys(defaults)){const name='Overview '+slot;if(!Object.hasOwn(item,name))continue;const key=choice(name,item[name],'auto');if(key==='auto')delete next.slots[slot];else next.slots[slot]=key;}
 }
 return next;
}
function contentSize(config){const base=config.format==='custom'?[dimension(config.width,800),dimension(config.height,450)]:formats[config.format]||formats.square;const scale=config.format==='custom'||!['hd','fullhd'].includes(config.quality)?1:(config.quality==='hd'?1280:1920)/Math.max(...base);return base.map(v=>Math.round(v*scale));}
function size(config){const d=contentSize(config);return config.canvas==='square'?[Math.max(...d),Math.max(...d)]:d;}
module.exports={choices,normalize,size,contentSize,formats};
