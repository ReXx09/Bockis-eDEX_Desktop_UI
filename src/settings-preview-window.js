'use strict';
const svg=document.getElementById('screen');
function draw(m){
  document.getElementById('title').textContent=m.title;document.getElementById('note').textContent=m.note;document.getElementById('status').textContent=m.status;
  const focusLabel=document.getElementById('focus');focusLabel.textContent=m.focusNote||'';focusLabel.hidden=!m.focusNote;
  const {focusPlan,drawFocus,edgePath,FOCUS_COLOR}=window.edexSettingsPreview;
  const geometry={...m,enabled:m.showZones,edgeEnabled:m.edge,zone:{x:m.zone.x,y:m.zone.y,width:m.zone.w,height:m.zone.h}};
  const focus=focusPlan(m.focus,geometry,{showGrid:m.showGrid,showZones:m.showZones});
  document.body.style.color=m.accent;document.body.style.backgroundColor=m.background;
  const node=(tag,attrs,text)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n;};
  svg.setAttribute('viewBox',`0 0 ${m.width} ${m.height}`);svg.replaceChildren(node('rect',{width:m.width,height:m.height,fill:m.background,stroke:m.accent}));
  if(m.showZones){if(m.edge)svg.append(node('path',{d:edgePath(geometry),'fill-rule':'evenodd',fill:'#bfa052','fill-opacity':focus.edge ? .48 : .18}));svg.append(node('rect',{x:m.zone.x,y:m.zone.y,width:m.zone.w,height:m.zone.h,fill:'#45b780','fill-opacity':focus.scale ? .42 : .15,stroke:'#45b780'}));}
  if(m.showGrid){const defs=node('defs',{}),pattern=node('pattern',{id:'grid',width:m.grid,height:m.grid,patternUnits:'userSpaceOnUse'});pattern.append(node('path',{d:`M${m.grid} 0H0V${m.grid}`,fill:'none',stroke:focus.grid?FOCUS_COLOR:m.accent,'stroke-width':focus.grid?2:1,opacity:focus.grid ? .85 : .32}));defs.append(pattern);svg.append(defs,node('rect',{width:m.width,height:m.height,fill:'url(#grid)'}));}
  const font=Math.max(11,m.width/70),line=Math.max(1,m.width/900);
  for(const p of m.panels){const g=node('g',{});g.append(node('title',{},p.label),node('rect',{x:p.x,y:p.y,width:p.w,height:p.h,fill:m.background,stroke:p.valid?m.accent:'#ff7777','stroke-width':line}));if(p.w>font*3&&p.h>font*2)g.append(node('text',{x:p.x+font*.4,y:p.y+font*1.25,fill:m.accent,'font-size':font},p.label.slice(0,Math.max(1,Math.floor(p.w/(font*.65))-1))));svg.append(g);}
  if(m.dock){const w=Math.min(m.width*.45,m.grid*18),h=Math.min(m.grid*2,m.height*.15),y=m.dock==='top'?0:m.height-h;svg.append(node('rect',{x:(m.width-w)/2,y,width:w,height:h,fill:m.background,stroke:m.accent}),node('text',{x:m.width/2,y:y+h*.65,'text-anchor':'middle','font-size':font,fill:m.accent},'DOCK'));}
  drawFocus(svg,node,geometry,focus);
}
window.settingsPreviewWindow.onData(draw);
