'use strict';
const model=require('../src/panels/hardware-overview-model');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const pct=v=>Number.isFinite(v)?Math.max(0,Math.min(100,v)):null;
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
function render(template,data,values,color,bg,rows=[],options={}){
 const orange='#ffae57',muted='#52616d',white='#eaf4f8';
 const read=key=>model.resolve(values,'Center',{Center:key});
 const text=(x,y,s,size=16,ink=white,anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${ink}" text-anchor="${anchor}">${esc(s)}</text>`;
 const rect=(x,y,w,h,fill='none',stroke='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}"/>`;
 const line=(x,y,x2,y2,c)=>`<path d="M${x} ${y} L${x2} ${y2}" stroke="${c}" fill="none"/>`;
 function dial(x,y,r,key,ink){const m=read(key),p=pct(m.pct),t=num(values[key]);if(key.endsWith('.temperature')&&values.status==='ready'&&t!==null)ink=t>=85?'#ff5252':t>=75?orange:ink;const circumference=2*Math.PI*r;return `<circle cx="${x}" cy="${y}" r="${r+10}" fill="none" stroke="${ink}" stroke-width="3" stroke-dasharray="2 6" opacity=".8"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${muted}" stroke-width="9" opacity=".6"/>${p===null?'':`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${ink}" stroke-width="9" stroke-dasharray="${circumference*p/100} ${circumference}" transform="rotate(-90 ${x} ${y})"/>`}${text(x,y+5,m.text,Math.min(27,r*.45),white,'middle')}${text(x,y+r+29,m.label,13,ink,'middle')}`;}
 function bar(x,y,w,key,ink){const m=read(key);return text(x,y,m.label.replace('NETWORK ','').replace('CPU ','').replace('GPU ',''),12,ink)+text(x+w,y,m.text,13,white,'end')+Array.from({length:24},(_,i)=>rect(x+i*w/24,y+8,w/24-2,8,m.pct!==null&&i<Math.round(m.pct*24/100)?ink:muted)).join('');}
 function graph(x,y,w,h,key,ink){let d='',active=false;const end=rows.at(-1)?.time||0;for(const row of rows){const v=pct(row.readings?.[key]);if(v===null){active=false;continue;}const px=x+w*Math.max(0,Math.min(1,(row.time-(end-120000))/120000)),py=y+h-h*v/100;d+=`${active?'L':'M'}${px.toFixed(2)} ${py.toFixed(2)} `;active=true;}return text(x,y-8,read(key).label+' · '+read(key).text,13,ink)+rect(x,y,w,h,'none',muted)+[.25,.5,.75].map(p=>line(x,y+h*p,x+w,y+h*p,muted)).join('')+(options.history!==false&&d?`<path d="${d}" stroke="${ink}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`:text(x+w/2,y+h/2+5,options.history===false?'HISTORY OFF':'NO HISTORY',12,muted,'middle'));}
 let body=rect(1,1,798,448,bg,color);
 if(template==='tron'){
  body+=Array.from({length:20},(_,i)=>line(i*40,0,i*40,450,'#17313c')).join('')+Array.from({length:12},(_,i)=>line(0,i*40,800,i*40,'#17313c')).join('');
  body+=`<path d="M10 28 L28 10 H772 L790 28 V422 L772 440 H28 L10 422 Z" fill="none" stroke="${color}" stroke-width="2"/>`+text(26,38,'BOCKIS SYSTEM MONITOR',18,color)+text(774,38,'TRON',16,color,'end');
  body+=dial(115,224,77,'cpu.temperature',color)+dial(685,224,77,'gpu.temperature',orange)+graph(245,90,310,78,'cpu.load',color)+graph(245,203,310,78,'gpu.load',orange)+bar(245,327,310,'ram.load',color)+bar(245,382,310,'cpu.fan',color);
 }else{
  body+=text(18,30,'BOCKIS ADVANCED SENSOR PANEL',18,color);
  for(const [x,g,ink] of [[10,'cpu',color],[405,'gpu',orange]]){body+=rect(x,43,385,176,'#141c24',color)+text(x+12,63,g.toUpperCase(),15,ink)+text(x+372,63,String(data[g]?.name||'').slice(0,40),11,white,'end')+dial(x+64,130,38,g+'.load',ink)+dial(x+320,130,38,g+'.temperature',ink)+bar(x+123,100,138,g+'.clock',ink)+bar(x+123,140,138,g+'.power',ink)+bar(x+123,180,138,g+'.fan',ink);}
  for(const [x,y,key] of [[10,230,'ram.load'],[10,340,'network.download'],[580,230,'vram.load'],[580,340,'network.upload']]){body+=rect(x,y,210,100,'#141c24',color)+text(x+12,y+23,read(key).label,14,color)+bar(x+12,y+56,186,key,color);}
  body+=rect(230,230,340,210,'#141c24',color)+text(242,252,'STORAGE',15,color)+text(410,252,'FREE',10,muted,'end')+text(558,252,'TEMP',10,muted,'end');
  const drives=Array.isArray(data.drives)?data.drives.filter(d=>/^[A-Z]:[\\/]?$/i.test(String(d.name))).slice(0,8):[];
  drives.forEach((d,i)=>{const name=String(d.name).slice(0,2).toUpperCase(),y=272+i*20,free=read('drive:'+name),temp=read('drive-temp:'+name);body+=text(242,y,name,12)+text(410,y,free.text,12,white,'end')+rect(420,y-12,65,15,muted)+rect(420,y-12,65*(free.pct??0)/100,15,color)+text(558,y,temp.text,12,temp.pct===null?muted:color,'end');});
  if(!drives.length)body+=text(400,337,'N/V',18,muted,'middle');
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" font-family="Arial,sans-serif">${body}</svg>`;
}
module.exports={render};
