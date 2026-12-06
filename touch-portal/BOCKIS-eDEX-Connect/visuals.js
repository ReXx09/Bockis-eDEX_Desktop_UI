"use strict";
const zlib = require("node:zlib");
const SIZE = 256;
const OVERVIEW_WIDTH = 800;
const OVERVIEW_HEIGHT = 450;
const glyphs={A:'0E11111F111111',B:'1E11111E11111E',C:'0F10101010100F',D:'1E11111111111E',E:'1F10101E10101F',F:'1F10101E101010',G:'0F10101711110F',H:'1111111F111111',I:'1F04040404041F',J:'0702020212120C',K:'11121418141211',L:'1010101010101F',M:'111B1515111111',N:'11191513111111',O:'0E11111111110E',P:'1E11111E101010',Q:'0E11111115120D',R:'1E11111E141211',S:'0F10100E01011E',T:'1F040404040404',U:'1111111111110E',V:'11111111110A04',W:'11111115151B11',X:'11110A040A1111',Y:'11110A04040404',Z:'1F01020408101F','0':'0E11131519110E','1':'040C040404040E','2':'0E11010204081F','3':'1E01010601011E','4':'02060A121F0202','5':'1F101E0101110E','6':'0608101E11110E','7':'1F010204080808','8':'0E11110E11110E','9':'0E11110F01020C','%':'19190204081313','/':'01020404081010','.':'00000000000C0C','-':'0000001F000000',':':'000C0C000C0C00',' ':'00000000000000'};
const crcTable=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function chunk(type,data){const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const b of body)crc=crcTable[(crc^b)&255]^(crc>>>8);const out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);body.copy(out,4);out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);return out;}
function palette(accent='cyan'){
  const accents={cyan:[53,214,232],amber:[255,185,72],green:[82,224,145],violet:[190,150,255]};
  const ink=/^#[0-9a-f]{6}$/i.test(accent)?[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16)):Object.hasOwn(accents,accent)?accents[accent]:accents.cyan;
  return { ink, inkSoft: ink.map(v=>Math.min(255,Math.round(v*0.75))), dim:[95,120,130], white:[242,247,250], steel:[185,190,196], steelDark:[34,44,56], bg:[18,22,34], panel:[29,33,46], panelSoft:[40,53,67], lines:[70,92,110], black:[0,0,0] };
}
function canvas(width,height,bg){const pixels=Buffer.alloc(height*(width*3+1));if(bg)for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*(width*3+1)+1+x*3;pixels[p]=bg[0];pixels[p+1]=bg[1];pixels[p+2]=bg[2];}return {width,height,pixels};}
function pixel(c,x,y,col){if(x<0||y<0||x>=c.width||y>=c.height)return;const p=y*(c.width*3+1)+1+x*3;c.pixels[p]=col[0];c.pixels[p+1]=col[1];c.pixels[p+2]=col[2];}
function rect(c,x,y,w,h,col){for(let j=Math.max(0,y);j<Math.min(c.height,y+h);j++)for(let i=Math.max(0,x);i<Math.min(c.width,x+w);i++)pixel(c,i,j,col);}
function line(c,x1,y1,x2,y2,col){let dx=Math.abs(x2-x1), sx=x1<x2?1:-1; let dy=-Math.abs(y2-y1), sy=y1<y2?1:-1; let err=dx+dy; while(true){pixel(c,x1,y1,col); if(x1===x2&&y1===y2)break; const e2=2*err; if(e2>=dy){err+=dy;x1+=sx;} if(e2<=dx){err+=dx;y1+=sy;}}}
function frame(c,x,y,w,h,col){line(c,x,y,x+w,y,col);line(c,x,y+h,x+w,y+h,col);line(c,x,y,x,y+h,col);line(c,x+w,y,x+w,y+h,col);}
function ring(c,cx,cy,r1,r2,col,from=0,to=360){for(let y=Math.floor(cy-r2);y<=Math.ceil(cy+r2);y++)for(let x=Math.floor(cx-r2);x<=Math.ceil(cx+r2);x++){const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy);if(r<r1||r>r2)continue;let angle=(Math.atan2(dy,dx)*180/Math.PI+360)%360; if(from<=to){if(angle<from||angle>to)continue;} else if(angle<from&&angle>to) continue; pixel(c,x,y,col);}}
function text(c,s,x,y,scale,col,center=false){s=String(s).toUpperCase(); const width=s.length*6*scale; let cursor=center?Math.round(x-width/2):x; for(const ch of s){const g=glyphs[ch]||glyphs[' ']; for(let j=0;j<7;j++){const row=parseInt(g.slice(j*2,j*2+2),16); for(let i=0;i<5;i++) if(row&(16>>i)) rect(c,cursor+i*scale,y+j*scale,scale,scale,col);} cursor+=6*scale;}}
function makePng(c){const header=Buffer.alloc(13);header.writeUInt32BE(c.width,0);header.writeUInt32BE(c.height,4);header[8]=8;header[9]=2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(c.pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64');}
function num(v,d=0){return Number.isFinite(Number(v))?String(Math.round(Number(v)*10**d)/10**d):'N/V';}
function clampPct(v){return Number.isFinite(Number(v))?Math.max(0,Math.min(100,Number(v))):null;}
function driveName(v){return String(v||'').replace(/\\/g,'').replace(/\/$/,'');}
function findDrive(drives, pattern, index=0){if(!Array.isArray(drives))return null; return drives.find(d=>pattern.test(d.name||'')) || drives[index] || null;}
function freeGb(drive){return Number.isFinite(drive?.freeBytes)?drive.freeBytes/1024**3:Number.isFinite(drive?.free)?drive.free:null;}
function usedLoad(drive){if(Number.isFinite(drive?.load))return drive.load; if(Number.isFinite(drive?.freeBytes)&&Number.isFinite(drive?.totalBytes)&&drive.totalBytes>0)return (drive.totalBytes-drive.freeBytes)/drive.totalBytes*100; return null;}
function tempText(v){return Number.isFinite(Number(v))?`${Math.round(Number(v))}`:'N/V';}
function drawSmallWidget(c,x,y,w,h,leftText,label1,label2,rightText,colors){
  rect(c,x,y,w,h,colors.panel);
  frame(c,x+2,y+2,w-4,h-4,colors.lines);
  rect(c,x+8,y+8,Math.max(34,Math.floor(w*0.24)),h-16,colors.panelSoft);
  rect(c,x+w-Math.max(34,Math.floor(w*0.24))-8,y+8,Math.max(34,Math.floor(w*0.24)),h-16,colors.panelSoft);
  ring(c,x+Math.floor(w/2),y+Math.floor(h/2),Math.floor(h*0.24),Math.floor(h*0.36),colors.dim);
  ring(c,x+Math.floor(w/2),y+Math.floor(h/2),Math.floor(h*0.27),Math.floor(h*0.31),colors.ink);
  text(c,leftText, x+26, y+Math.floor(h/2)-18, 5, colors.white, true);
  text(c,label1, x+Math.floor(w/2), y+Math.floor(h/2)-18, 2, colors.white, true);
  text(c,label2, x+Math.floor(w/2), y+Math.floor(h/2)+2, 2, colors.white, true);
  text(c,rightText, x+w-26, y+Math.floor(h/2)-18, 5, colors.white, true);
}
function drawBarWidget(c,x,y,w,h,title,valueText,pct,colors){
  rect(c,x,y,w,h,colors.panel);
  frame(c,x+2,y+2,w-4,h-4,colors.lines);
  text(c,title,x+10,y+6,2,colors.white,false);
  const barX=x+10, barY=y+24, barW=w-20, barH=18; rect(c,barX,barY,barW,barH,colors.steelDark); frame(c,barX,barY,barW,barH,colors.inkSoft);
  const segments=16, gap=2, segW=Math.floor((barW-(segments+1)*gap)/segments), filled=Math.max(0,Math.min(segments,Math.round((pct||0)/100*segments)));
  for(let i=0;i<segments;i++){const sx=barX+gap+i*(segW+gap); rect(c,sx,barY+gap,segW,barH-gap*2,i<filled?colors.ink:[86,106,124]);}
  text(c,valueText,x+w-10 - Math.max(0, String(valueText).length*12), y+5, 2, colors.white, false);
}
function drawOverview(values, accent='cyan', slots={}, template='hud',square=false,layout,mode='mirror',dimensions,contentDimensions){
  const {resolve}=require('./overview'); const colors=palette(accent), c=canvas(800,450,colors.bg);
  const get=slot=>resolve(values,slot,slots);
  // Preserve custom geometry; reflow the standard templates for tall/square exports.
  if((!contentDimensions || (dimensions?.[0]===contentDimensions[0]&&dimensions?.[1]===contentDimensions[1]&&Math.max(...contentDimensions)===800)) && mode==='adaptive' && ['square','portrait'].includes(square) && template!=='custom'){
    const w=square==='portrait'?450:800,h=800,out=canvas(w,h,colors.bg),portrait=w===450;
    const all=Object.keys(require('./overview').defaults), center=template!=='grid';
    const keys=center?all.filter(k=>k!=='Center'):all, cols=center?2:portrait?2:3;
    const top=center?295:50,gap=8,rows=Math.ceil(keys.length/cols),cw=Math.floor((w-20-gap*(cols-1))/cols),ch=Math.floor((h-top-12-gap*(rows-1))/rows);
    function fit(str,x,y,width,maxScale,col){text(out,str,x,y,Math.max(1,Math.min(maxScale,Math.floor(width/(6*Math.max(1,String(str).length))))),col,true);}
    frame(out,4,4,w-9,h-9,colors.inkSoft);fit('BOCKIS EDEX'+(center?'':' / GRID'),Math.floor(w/2),17,w-40,2,colors.ink);
    if(center){const cx=Math.floor(w/2),cy=160,r=110,m=get('Center');ring(out,cx,cy,r-4,r,colors.steel);ring(out,cx,cy,r-13,r-8,colors.inkSoft);ring(out,cx,cy,r-26,r-19,colors.dim,135,45);if(m.pct!==null&&m.pct>0)ring(out,cx,cy,r-26,r-19,colors.ink,135,(135+m.pct*2.7)%360);fit(m.text,cx,cy-19,155,4,colors.white);fit(m.label,cx,cy+22,155,2,colors.ink);}
    keys.forEach((key,i)=>{const x=10+i%cols*(cw+gap),y=top+Math.floor(i/cols)*(ch+gap),m=get(key),cx=x+Math.floor(cw/2);rect(out,x,y,cw,ch,colors.panel);frame(out,x,y,cw-1,ch-1,colors.lines);fit(m.label,cx,y+12,cw-12,2,colors.ink);fit(m.text,cx,y+Math.floor(ch*.40),cw-12,3,colors.white);const seg=Math.floor((cw-16)/16);for(let j=0;j<16;j++)rect(out,x+8+j*seg,y+Math.floor(ch*.78),seg-2,Math.max(4,Math.floor(ch*.1)),m.pct!==null&&j<Math.round(m.pct*16/100)?colors.ink:colors.dim);});
    return makePng(out);
  }
  const finish=()=>{if(!dimensions&&(!square||square==='landscape'))return makePng(c);const [w,h]=dimensions||({portrait:[450,800],tablet:[800,600],square:[800,800]}[square]||[800,800]);const out=canvas(w,h,colors.bg),scale=Math.min((contentDimensions?.[0]||w)/800,(contentDimensions?.[1]||h)/450),dw=Math.max(1,Math.floor(800*scale)),dh=Math.max(1,Math.floor(450*scale)),left=Math.floor((w-dw)/2),top=Math.floor((h-dh)/2);for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const src=Math.min(449,Math.floor(y*450/dh))*(800*3+1)+1+Math.min(799,Math.floor(x*800/dw))*3;pixel(out,x+left,y+top,c.pixels.subarray(src,src+3));}return makePng(out);};
  function centered(str,x,y,maxWidth,maxScale,col){const scale=Math.max(1,Math.min(maxScale,Math.floor(maxWidth/(6*String(str).length))));text(c,str,x,y,scale,col,true);}
  if(template==='custom'){
    const api=require('./overview');for(const m of api.normalizeLayout(layout)){
      const x=m.x*200+5,y=m.y*150+5,w=m.w*200-10,h=m.h*150-10,cx=x+w/2,cy=y+Math.floor(h/2)+8,r=api.customReading(values,m);
      rect(c,x,y,w,h,colors.panel);frame(c,x,y,w-1,h-1,colors.lines);centered(r.label,cx,y+8,w-12,2,colors.ink);
      if(m.type==='dial'){const rad=Math.floor(Math.min(w,h)*.26);ring(c,cx,cy,rad-5,rad,colors.dim);if(r.pct!==null&&r.pct>0)ring(c,cx,cy,rad-5,rad,colors.ink,270,(270+r.pct*3.6)%360);}
      centered(r.text,cx,cy-7,w-12,m.type==='dial'?1:3,colors.white);
      if(m.type==='bar')for(let i=0;i<20;i++){const sw=Math.floor((w-20)/20);rect(c,x+10+i*sw,y+h-25,sw-2,12,r.pct!==null&&i<Math.round(r.pct/5)?colors.ink:colors.dim);}
    }return finish();
  }
  if(template==='grid'){
    frame(c,4,4,791,441,colors.inkSoft);centered('BOCKIS EDEX / GRID',400,15,700,2,colors.ink);
    Object.keys(require('./overview').defaults).forEach((slot,i)=>{const m=get(slot),x=15+i%3*260,y=40+Math.floor(i/3)*130;rect(c,x,y,250,120,colors.panel);frame(c,x,y,249,119,colors.lines);centered(m.label,x+125,y+12,220,2,colors.ink);centered(m.text,x+125,y+48,220,4,colors.white);for(let j=0;j<20;j++)rect(c,x+15+j*11,y+91,8,10,m.pct!==null&&j<Math.round(m.pct/5)?colors.ink:colors.dim);});return finish();
  }
  function dial(x,y,r,m,big=false){
    ring(c,x,y,r-4,r,colors.steel);ring(c,x,y,r-12,r-8,colors.inkSoft);ring(c,x,y,r-22,r-15,colors.dim,135,45);
    if(m.pct!==null&&m.pct>0)ring(c,x,y,r-22,r-15,colors.ink,135,(135+m.pct*2.7)%360);
    centered(m.text,x,y-(big?22:9),r*1.5,big?5:2,colors.white);
    centered(m.label,x,y+(big?26:10),r*1.55,big?2:1,colors.ink);
  }
  frame(c,4,4,791,441,colors.inkSoft);frame(c,12,12,775,425,colors.lines);
  rect(c,285,15,230,28,colors.panelSoft);centered('BOCKIS EDEX',400,21,210,2,colors.ink);
  dial(400,224,124,get('Center'),true);
  for(const [slot,x,y] of [['Top Left',135,81],['Top Right',665,81],['Bottom Left',135,369],['Bottom Right',665,369]]){
    rect(c,x-110,y-60,220,120,colors.panel);frame(c,x-110,y-60,219,119,colors.lines);dial(x,y,55,get(slot));
  }
  for(const [slot,x,y] of [['Left Bar 1',25,151],['Left Bar 2',25,229],['Right Bar 1',555,151],['Right Bar 2',555,229]]){
    const m=get(slot);rect(c,x,y,220,68,colors.panel);frame(c,x,y,219,67,colors.lines);
    centered(m.label,x+110,y+7,200,2,colors.white);centered(m.text,x+110,y+25,200,2,colors.ink);
    for(let i=0;i<16;i++)rect(c,x+12+i*12,y+46,9,13,m.pct!==null&&i<Math.round(m.pct*16/100)?colors.ink:colors.dim);
  }
  centered(values.status==='ready'?'LIVE':'OFFLINE',400,410,200,2,colors.ink);return finish();
}
function render(group, values, accent='cyan'){
 const colors=palette(accent); const c=canvas(SIZE,SIZE,colors.bg);
 rect(c,5,5,246,2,colors.dim);rect(c,5,249,246,2,colors.dim);rect(c,5,5,2,246,colors.dim);rect(c,249,5,2,246,colors.dim);rect(c,5,5,42,3,colors.ink);rect(c,209,248,42,3,colors.ink);
 text(c,group+' MONITOR',128,17,2,colors.ink,true);rect(c,20,38,216,1,colors.dim);
 const get=k=>values[`${group}.${k}`]??'N/V';const fmt=(k,u)=>get(k)==='N/V'?'N/V':`${get(k)} ${u}`;
 if(group==='network'){text(c,'DOWNLOAD',128,65,2,colors.ink,true);text(c,fmt('download','MIB/S'),128,90,2,colors.white,true);text(c,'UPLOAD',128,147,2,colors.ink,true);text(c,fmt('upload','MIB/S'),128,172,2,colors.white,true);}
 else {const raw=get('load'), n=raw==='N/V'?NaN:Number(raw), pct=Number.isFinite(n)?Math.max(0,Math.min(100,n)):0;for(let y=45;y<180;y++)for(let x=55;x<201;x++){const dx=x-128,dy=y-112,r=Math.hypot(dx,dy);if(r>=54&&r<=62){const angle=(Math.atan2(dy,dx)*180/Math.PI+225+360)%360;if(angle<=270)pixel(c,x,y,angle<=270*pct/100&&Number.isFinite(n)?colors.ink:colors.dim);}}text(c,Number.isFinite(n)?`${Math.round(n)}%`:'N/V',128,96,4,colors.white,true);text(c,'LOAD',128,139,2,colors.ink,true);if(group==='cpu'||group==='gpu'){text(c,fmt('temperature','C')+' / '+fmt('power','W'),128,185,2,colors.white,true);text(c,fmt('clock','MHZ'),128,208,2,colors.white,true);}else{text(c,fmt('used','GB')+' / '+fmt('total','GB'),128,185,2,colors.white,true);text(c,fmt('clock','MHZ'),128,208,2,colors.white,true);}}
 text(c,values.status==='ready'?'LIVE':'OFFLINE',128,233,1,values.status==='ready'?colors.ink:colors.dim,true);
 return makePng(c);
}
const {defaults,metrics,resolve}=require('./overview');
const {keys:historyKeys,windowMs}=require('./history');
const groups=['cpu','gpu','ram','vram','network'];
const gaugeMetrics=require('./metrics').fields.filter(metric=>metric.unit);
const slotId=slot=>slot.toLowerCase().replaceAll(' ','_');
function drawModule(m,accent,bar){
 const colors=palette(accent),c=canvas(256,256,colors.bg);
 frame(c,5,5,245,245,colors.inkSoft);frame(c,12,12,231,231,colors.lines);
 const fit=(str,y,max)=>text(c,str,128,y,Math.max(1,Math.min(max,Math.floor(220/(6*str.length)))),colors.white,true);
 fit(m.label,25,2);
 if(bar){for(let i=0;i<20;i++)rect(c,23+i*10,155,7,28,m.pct!==null&&i<Math.round(m.pct/5)?colors.ink:colors.dim);fit(m.text,92,4);}
 else {ring(c,128,132,83,88,colors.steel);ring(c,128,132,67,76,colors.dim,135,45);if(m.pct!==null&&m.pct>0)ring(c,128,132,67,76,colors.ink,135,(135+m.pct*2.7)%360);fit(m.text,120,3);}
 fit('BOCKIS EDEX',225,1);return makePng(c);
}
function drawHistory(key,rows,accent,now=rows.at(-1)?.time||0){
 const colors=palette(accent),c=canvas(256,256,colors.bg),meta=metrics[key];
 frame(c,5,5,245,245,colors.inkSoft);text(c,meta.label,128,18,2,colors.ink,true);
 const visible=rows.filter(r=>r.time>=now-windowMs&&r.time<=now), latest=visible.at(-1)?.readings[key];
 const samples=visible.map(r=>r.readings[key]).filter(Number.isFinite);
 const max=key.startsWith('network.')?Math.max(1,...samples):Math.max(meta.max||1,...samples), min=Math.min(0,...samples);
 const left=22,right=237,top=83,bottom=204;
 for(let i=0;i<=4;i++){const y=Math.round(top+(bottom-top)*i/4);line(c,left,y,right,y,colors.lines);}
 let last=null;
 for(const row of visible){const v=row.readings[key];if(!Number.isFinite(v)){last=null;continue;}const x=Math.round(right-(now-row.time)/windowMs*(right-left)),y=Math.round(bottom-(v-min)/(max-min)*(bottom-top));if(last&&row.time-last.time<=15000)line(c,last.x,last.y,x,y,colors.ink);rect(c,x-1,y-1,3,3,colors.ink);last={x,y,time:row.time};}
 const label=Number.isFinite(latest)?`${Math.round(latest*10)/10} ${meta.unit}`:'N/V';text(c,label,128,45,Math.min(3,Math.max(1,Math.floor(220/(6*label.length)))),colors.white,true);
 text(c,`${Math.round(max*10)/10}`,22,71,1,colors.dim);text(c,`${Math.round(min*10)/10}`,22,208,1,colors.dim);text(c,'-120 S',22,228,1,colors.dim);text(c,'NOW',214,228,1,colors.ink);return makePng(c);
}
function niceMaximum(value,minimum){
 const current=Math.max(Number.isFinite(value)?value:0,minimum),magnitude=10**Math.floor(Math.log10(current)),step=current/magnitude;
 return magnitude*(step<=1?1:step<=2?2:step<=5?5:10);
}
function gaugeMaximum(metric,value,values){
 if(metric.key==='load')return 100;
 if(metric.key==='temperature')return 120;
 if(metric.key==='used'){
  const total=Number(values[`${metric.group}.total`]);
  return Number.isFinite(total)&&total>0?total:niceMaximum(value,16);
 }
 const minimum={MHz:1000,W:100,RPM:1000,GB:16,'MiB/s':10}[metric.unit]||1;
 return niceMaximum(value,minimum);
}
function drawGauge(metric,values,accent='cyan'){
 const colors=palette(accent),c=canvas(SIZE,SIZE,colors.bg),raw=Number(values[metric.id]),online=values.status==='ready',ready=online&&Number.isFinite(raw),maximum=gaugeMaximum(metric,ready?raw:NaN,values),ratio=ready?clampPct(raw/maximum*100):null;
 const label=`${metric.group} ${metric.key}`.toUpperCase(),unit=metric.unit==='°C'?'C':metric.unit;
 const number=ready?String(Math.round(raw*10)/10):'N/V',reading=ready?`${number} ${unit}`:'N/V',scale=`0-${Math.round(maximum*10)/10} ${unit}`;
 const fit=(value,width,max=3)=>Math.max(1,Math.min(max,Math.floor(width/(6*String(value).length))));
 frame(c,5,5,245,245,colors.inkSoft);frame(c,12,12,231,231,colors.lines);text(c,label,128,19,fit(label,220,2),colors.ink,true);
 ring(c,128,128,91,97,colors.steel);ring(c,128,128,75,83,colors.dim,135,45);
 if(ratio!==null&&ratio>0)ring(c,128,128,75,83,colors.ink,135,(135+ratio*2.7)%360);
 text(c,reading,128,115,fit(reading,210,4),colors.white,true);text(c,scale,128,195,fit(scale,220,2),colors.dim,true);
 text(c,online?'LIVE':'OFFLINE',128,225,2,online?colors.ink:colors.dim,true);
 return makePng(c);
}
function visualStates(values,accent,slots,template,history=[],now=history.at(-1)?.time||0,layout,format=true,mode='mirror',dimensions,overviewPng,contentDimensions){return Object.fromEntries([...groups.map(g=>[`visual.${g}`,render(g,values,accent)]), ['visual.overview', overviewPng||drawOverview(values, accent, slots, template,format,layout,mode,dimensions,contentDimensions)],...Object.keys(defaults).map(slot=>[`visual.slot.${slotId(slot)}`,drawModule(resolve(values,slot,slots),accent,slot.includes('Bar'))]),...historyKeys.map(key=>[`visual.history.${key}`,drawHistory(key,history,accent,now)]),...gaugeMetrics.map(metric=>[`visual.gauge.${metric.id}`,drawGauge(metric,values,accent)])]);}
module.exports={render,visualStates,groups,gaugeMetrics,drawGauge,drawOverview,drawModule,drawHistory,slotId};
