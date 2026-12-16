/* Lightweight settings preview: geometry and schematic background samples, no panel instances. Timed projection is opt-in. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.edexSettingsPreview = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const numeric = (value, fallback) => value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : fallback;
  const monitor=typeof module==='object'&&module.exports?require('./monitor-layout-settings'):window.edexMonitorLayout;
  const designs=typeof module==='object'&&module.exports?require('./background-designs'):window.edexBackgroundDesigns;
  const WALLPAPER_KINDS=designs?.WALLPAPERS.map(w=>w.id)||['grid','solid','scanlines','radial','hex','gradient'];
  function backgroundModel(settings, draft={}, displayId, compare=false){
    const pick=(key,fallback)=>compare?fallback:draft[key]??fallback;
    const override=settings.desktopSyncAcrossDisplays===false?settings.displayWallpapers?.[String(displayId)]:null;
    const requested=pick('wallpaper',settings.wallpaper||'grid'), actual=override||requested;
    const raw=String(pick('rainSpeed',settings.rainSpeed??1)).trim();
    return {wallpaper:(WALLPAPER_KINDS.includes(actual)||designs?.sceneFor(actual))?actual:'grid',override:Boolean(override),font:clamp(Math.round(numeric(pick('rainFont',settings.rainFontSize),14)),8,72),speed:clamp(/^\d+(?:[.,]\d+)?$/.test(raw)?Number(raw.replace(',','.')):1,.1,8),windowsPath:String(pick('windowsPath',settings.windowsWallpaper)||'')};
  }
  function drawWallpaper(svg,node,m,kind,theme,motion=true){
    const colors=theme?.colors||{};const hex=(s,fallback)=>/^#[0-9a-f]{6}$/i.test(String(s))?s:fallback;
    const base=hex(colors.light_black,'var(--color_light_black, #080d12)'),accent=[colors.r,colors.g,colors.b].every(v=>typeof v==='number'&&Number.isFinite(v))?`rgb(${[colors.r,colors.g,colors.b].map(v=>clamp(Math.round(v),0,255)).join(',')})`:'currentColor';
    if(designs?.sceneFor(kind) && typeof window!=='undefined' && window.edexScenes){
      svg.append(window.edexScenes.create(kind,motion));
      return accent;
    }
    if(designs&&kind!=='grid'&&WALLPAPER_KINDS.includes(kind)&&typeof document!=='undefined'){
      const url=designs.sampleImage(kind,colors,m.grid,480,Math.min(320,Math.round(480*m.height/m.width)));
      svg.append(node('image',{width:m.width,height:m.height,href:url,preserveAspectRatio:'none','data-wallpaper-kind':kind}));return accent;
    }
    const defs=node('defs',{});let fill=base;
    if(['grid','scanlines','hex'].includes(kind)){
      const pitch=kind==='grid'?m.grid:kind==='scanlines'?3:Math.max(24,m.grid*2);
      const h=kind==='hex'?pitch*1.73:pitch;
      const pattern=node('pattern',{id:'settings-wallpaper-pattern',width:pitch,height:h,patternUnits:'userSpaceOnUse'});
      pattern.append(node('rect',{width:pitch,height:h,fill:base}));
      const d=kind==='grid'?`M${pitch} 0H0V${h}`:kind==='scanlines'?`M0 0H${pitch}`:`M0 ${h/4}L${pitch/2} 0L${pitch} ${h/4}V${h*3/4}L${pitch/2} ${h}L0 ${h*3/4}Z`;
      pattern.append(node('path',{d,fill:'none',stroke:accent,'stroke-width':kind==='hex'?2:1,opacity:kind==='scanlines'?.16:.26}));defs.append(pattern);fill='url(#settings-wallpaper-pattern)';
    }else if(kind==='radial'||kind==='gradient'){
      const grad=node(kind==='radial'?'radialGradient':'linearGradient',{id:'settings-wallpaper-gradient',...(kind==='gradient'?{x1:'0%',y1:'0%',x2:'100%',y2:'100%'}:{})});
      grad.append(node('stop',{offset:'0%','stop-color':accent,'stop-opacity':.38}),node('stop',{offset:'100%','stop-color':base,'stop-opacity':0}));defs.append(grad);svg.append(node('rect',{width:m.width,height:m.height,fill:base}));fill='url(#settings-wallpaper-gradient)';
    }
    svg.append(defs,node('rect',{width:m.width,height:m.height,fill,'data-wallpaper-kind':kind}));
    return accent;
  }
  const ZONE_SIDES=['top','left','right','bottom'];
  const OPPOSITE={top:'bottom',bottom:'top',left:'right',right:'left'};
  const marginCell=value=>clamp(Math.round(numeric(value,0)),0,45);
  function zoneMax(m,side){
    const span=side==='left'||side==='right'?m.width:m.height;
    return Math.max(0,Math.min(45,Math.floor(span/m.grid)-marginCell(m.margins[OPPOSITE[side]])-2));
  }
  function zonePixels(m,side,value){
    if(!ZONE_SIDES.includes(side)||!m.enabled||String(value).trim()===''||!Number.isFinite(Number(value)))return null;
    return clamp(Math.round(Number(value)/m.grid),0,zoneMax(m,side));
  }
  function zoneStep(m,side,mode,step){
    if(!ZONE_SIDES.includes(side)||!['grow','shrink'].includes(mode)||!m.enabled)return null;
    const current=marginCell(m.margins[side]),max=zoneMax(m,side);
    const n=[1,2,5].includes(Number(step))?Number(step):1;
    // Growing removes margin; even an already invalid draft can be repaired
    // incrementally. Shrinking never increases an already excessive margin.
    return mode==='grow'?Math.max(0,current-n):Math.max(current,Math.min(max,current+n));
  }
  function attachZonePad({t,onStep,onSet=()=>{}}){
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
    const host=el('section','settings-zone-pad');host.hidden=true;
    const heading=el('h4','',t('padTitle','Skalierzone · Steuerkreuz'));
    const options=el('div','settings-zone-pad-options');
    function select(label,entries){const wrap=el('label');wrap.append(el('span','',label));const field=el('select');for(const [v,name] of entries){const option=el('option','',name);option.value=v;field.append(option);}wrap.append(field);options.append(wrap);return field;}
    const mode=select(t('padMode','Fläche'),[['grow',t('padGrow','Vergrößern')],['shrink',t('padShrink','Verkleinern')]]);
    const step=select(t('padStep','Schrittweite (Rasterzellen)'),[1,2,5].map(n=>[String(n),String(n)]));
    const help=el('p','settings-zone-pad-help');
    const cross=el('div','settings-zone-pad-cross');
    const buttons={},values={},directions={},names={top:t('padTop','Oben'),left:t('padLeft','Links'),right:t('padRight','Rechts'),bottom:t('padBottom','Unten')};
    const arrows={top:'↑',left:'←',right:'→',bottom:'↓'};
    for(const side of ZONE_SIDES){
      const button=el('button','settings-zone-pad-side');button.type='button';button.dataset.padSide=side;
      const arrow=el('span','settings-zone-pad-arrow',arrows[side]);arrow.setAttribute('aria-hidden','true');
      const label=el('span','settings-zone-pad-name',names[side]);const value=el('span','settings-zone-pad-value');
      button.append(arrow,label,value);cross.append(button);buttons[side]=button;values[side]=value;directions[side]=arrow;
      button.addEventListener('click',()=>{if(!button.disabled)onStep(side,mode.value,Number(step.value));});
    }
    const center=el('div','settings-zone-pad-center');const size=el('strong');center.append(el('span','',t('padSize','Nutzfläche')),size);cross.append(center);
    const note=el('p','settings-zone-pad-note');note.setAttribute('role','status');
    const direct=el('details','settings-zone-direct');direct.open=true;direct.append(el('summary','',t('padDirect','Randabstände direkt eingeben (px)')));
    direct.append(el('p','settings-zone-pad-help',t('padDirectHelp','Plus vergrößert den Rand, Minus verkleinert ihn. Pixelwerte werden auf das Raster gerundet.')));
    const directFields={};
    for(const side of ZONE_SIDES){
      const row=el('div','settings-zone-direct-row'),label=el('label','',names[side]+' (px)');
      const field=el('input');field.type='number';field.min='0';field.inputMode='numeric';field.dataset.zonePixels=side;label.append(field);
      const minus=el('button','','−'),plus=el('button','','+');minus.type=plus.type='button';
      minus.dataset.zoneMinus=side;plus.dataset.zonePlus=side;
      minus.setAttribute('aria-label',`${names[side]}: ${t('padMarginMinus','Rand verkleinern')}`);plus.setAttribute('aria-label',`${names[side]}: ${t('padMarginPlus','Rand vergrößern')}`);
      field.setAttribute('aria-label',`${names[side]} (px)`);
      // Do not refresh/rewrite an unfinished numeric entry on each keystroke.
      field.addEventListener('input',event=>event.stopPropagation());
      field.addEventListener('change',event=>{event.stopPropagation();if(last?.editable){const cells=zonePixels(last.m,side,field.value);if(cells!==null)onSet(side,cells);}if(last)update(last.m,last);});
      field.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();field.blur();}});
      minus.addEventListener('click',()=>onStep(side,'grow',Number(step.value)));
      plus.addEventListener('click',()=>onStep(side,'shrink',Number(step.value)));
      row.append(label,minus,plus);direct.append(row);directFields[side]={field,minus,plus};
    }
    host.append(heading,options,help,cross,note,direct);
    let last=null;
    function update(m,{visible,editable,reason=''}){
      last={m,visible,editable,reason};host.hidden=!visible;if(!visible)return;
      mode.disabled=step.disabled=!editable;
      const action=mode.value==='grow'?t('padGrow','Vergrößern'):t('padShrink','Verkleinern');
      help.textContent=t('padHelp','Richtung wählen: Die entsprechende Zonengrenze wird verschoben.')+' · '+Number(step.value)*m.grid+' px';
      for(const side of ZONE_SIDES){directions[side].textContent=arrows[mode.value==='grow'?side:OPPOSITE[side]];const cells=marginCell(m.margins[side]);values[side].textContent=`${cells*m.grid} px · ${cells} ${t('padCells','Zellen')}`;
        const next=zoneStep(m,side,mode.value,Number(step.value));buttons[side].disabled=!editable||next===null||next===cells;
        buttons[side].setAttribute('aria-label',`${names[side]}: ${action} · ${values[side].textContent}`);
        const {field,minus,plus}=directFields[side];field.value=String(cells*m.grid);field.step=String(m.grid);field.max=String(zoneMax(m,side)*m.grid);field.disabled=!editable;
        minus.disabled=!editable||zoneStep(m,side,'grow',Number(step.value))===cells;plus.disabled=!editable||zoneStep(m,side,'shrink',Number(step.value))===cells;}

      size.textContent=m.enabled&&!m.invalidZone?`${m.zone.width} × ${m.zone.height} px`:'—';
      note.textContent=reason||(m.invalidZone?t('padInvalid','Ungültiger Entwurf: Fläche vergrößern, bis die Grenzen wieder passen.'):t('padNote','Randabstände im Raster · Änderungen bleiben im Entwurf.'));
    }
    for(const field of [mode,step])field.addEventListener('change',()=>{if(last)update(last.m,last);});
    return {host,update,resetStep(){step.value="1";if(last)update(last.m,last);}};
  }
  function model({ workspace, baseGrid, fit, currentGrid, margins, enabled, edgeEnabled, layout, boxRect, zoneRect, dock, uiScale }) {
    const width = Math.max(1, workspace.width), height = Math.max(1, workspace.height);
    const grid = Math.max(4, Math.round(clamp(Math.round(numeric(baseGrid, 32)), 12, 96) * fit));
    const zone = enabled ? zoneRect(margins, { workspace: {width,height}, grid }) : {x:0,y:0,width,height};
    const epsilon=1e-6; // suppress floating-point artifacts at touching grid edges
    const inside = (a,b) => a.x >= b.x-epsilon && a.y >= b.y-epsilon && a.x+a.w <= b.x+b.width+epsilon && a.y+a.h <= b.y+b.height+epsilon;
    const overlap = (a,b) => a.x < b.x+b.width-epsilon && a.x+a.w > b.x+epsilon && a.y < b.y+b.height-epsilon && a.y+a.h > b.y+epsilon;
    const panels = Object.entries(layout || {}).filter(([id,b]) => id !== 'dock' && b && !b.minimized).map(([id,b]) => {
      const p=boxRect(b), ratio=grid/currentGrid;
      const rect = {x:p.x*ratio,y:p.y*ratio,w:p.w*ratio,h:p.h*ratio};
      const edge=enabled && edgeEnabled && b.zone==='edge';
      const valid=inside(rect,{x:0,y:0,width,height}) && (!enabled || (edge ? !overlap(rect,zone) : inside(rect,zone)));
      return {id,...rect,zoneValid:valid,valid,collidesWith:[]};
    });
    // Strict intersection: touching edges are allowed. The dock is symbolic and
    // deliberately excluded. This reports conflicts, never relocates panels.
    const collisions=[];
    for(let i=0;i<panels.length;i++)for(let j=i+1;j<panels.length;j++){
      const a=panels[i],b=panels[j];
      if(a.w<=0||a.h<=0||b.w<=0||b.h<=0||!overlap(a,{x:b.x,y:b.y,width:b.w,height:b.h}))continue;
      a.collidesWith.push(b.id);b.collidesWith.push(a.id);a.valid=b.valid=false;
      collisions.push([a.id,b.id]);
    }
    const marginCells=k=>clamp(Math.round(numeric(margins?.[k],0)),0,45);
    const impossible=enabled&&(marginCells('left')+marginCells('right')+2>Math.floor(width/grid)||marginCells('top')+marginCells('bottom')+2>Math.floor(height/grid));
    return {width,height,grid,zone,margins:Object.fromEntries(ZONE_SIDES.map(k=>[k,marginCells(k)])),enabled,edgeEnabled,panels,collisions,dock,uiScale,invalidZone:impossible||zone.x<0||zone.y<0||zone.x+zone.width>width||zone.y+zone.height>height};
  }
  function comparisonRows(saved,draft){
    const dimensions=m=>`${Math.round(m.zone.width)} × ${Math.round(m.zone.height)} px`;
    const offsets=m=>['top','right','bottom','left'].map(k=>Math.round(m.margins[k]*m.grid)).join(' / ')+' px';
    const items=[['zoneSize',dimensions(saved),dimensions(draft)],['zoneMargins',offsets(saved),offsets(draft)],['gridSize',`${saved.grid} px`,`${draft.grid} px`],['dockPosition',saved.dock||'off',draft.dock||'off'],['dockFrame',saved.dockFrame||'',draft.dockFrame||''],['zoneEnabled',String(saved.enabled),String(draft.enabled)],['edgeEnabled',String(saved.edgeEnabled),String(draft.edgeEnabled)],['uiScale',`${Math.round(saved.uiScale*100)}%`,`${Math.round(draft.uiScale*100)}%`]];
    return items.filter(([,a,b])=>a!==b);
  }
  function objectTarget(id){return id==='dock'?'dock':id==='zone'?'scale-zone':id==='edge'?'edge-zone':'panels';}
  // One bounded session; elapsed time, not interval count, determines expiry.
  // The only effect of ending is removing the projection. No settings are written.
  function timedSession({duration=15000,now=Date.now,schedule=setInterval,unschedule=clearInterval,onTick,onFinish}) {
    const deadline=now()+duration;
    let active=true, timer=null, last=null;
    function finish(reason='cancel') {
      if(!active)return false;
      active=false;
      if(timer!==null)unschedule(timer);
      onFinish(reason);
      return true;
    }
    function tick(){
      if(!active)return;
      const remaining=Math.max(0,Math.ceil((deadline-now())/1000));
      if(remaining===0){finish('timeout');return;}
      if(remaining!==last){last=remaining;onTick(remaining);}
    }
    timer=schedule(tick,250);
    tick();
    return {finish,get active(){return active;}};
  }
  // CSS-only visual transforms on the existing cards. Layout dimensions and
  // inline geometry stay untouched; removing the stylesheet restores the view.
  function visualTransform(rect, actual) {
    if (![rect.x,rect.y,rect.w,rect.h,actual.x,actual.y,actual.w,actual.h].every(Number.isFinite) || Math.min(rect.w,rect.h,actual.w,actual.h)<=0) return null;
    return {dx:rect.x-actual.x,dy:rect.y-actual.y,sx:rect.w/actual.w,sy:rect.h/actual.h};
  }
  const RESPONSIVE_PANELS=new Set(['clock','cpu','gpu','ram','hwinfo']);
  function responsiveRule(rect, token) {
    if(![rect.x,rect.y,rect.w,rect.h].every(Number.isFinite)||rect.w<=0||rect.h<=0)return null;
    return `[data-settings-live-panel="${token}"]{left:${rect.x}px!important;top:${rect.y}px!important;width:${rect.w}px!important;height:${rect.h}px!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;transition:none!important;}`;
  }
  function temporaryPanels(panels, resolveElement, {responsive=false,onResize=()=>{}}={}) {
    const style=document.createElement('style'); const targets=[]; const rules=[];
    let stopped=false;
    function restore(){if(stopped)return;stopped=true;style.remove();for(const {el,previous} of targets){if(previous===null)el.removeAttribute('data-settings-live-panel');else el.setAttribute('data-settings-live-panel',previous);}if(responsive){try{onResize();}catch(error){console.error("[Settings] preview resize:",error);}}}
    try {
      for(const rect of panels){
        if(responsive&&!RESPONSIVE_PANELS.has(rect.id))continue;
        const el=resolveElement(rect.id);if(!el?.isConnected)continue;
        const transform=visualTransform(rect,{x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight});if(!transform)continue;
        const token=String(targets.length);const rule=responsive?responsiveRule(rect,token):null;if(responsive&&!rule)continue;targets.push({el,previous:el.getAttribute('data-settings-live-panel')});
        el.setAttribute('data-settings-live-panel',token);
        rules.push(responsive?rule:`[data-settings-live-panel="${token}"]{transform-origin:0 0!important;translate:${transform.dx}px ${transform.dy}px!important;scale:${transform.sx} ${transform.sy}!important;transition:none!important;}`);
      }
      if(!targets.length)throw new Error('No visible panels to preview');
      style.textContent=rules.join('\n');document.head.append(style);if(responsive)onResize();
    } catch(error){restore();throw error;}
    return {restore,valid:()=>targets.every(({el})=>el.isConnected),count:targets.length};
  }
  // A top-layer projection on the current renderer, not a second desktop. The
  // existing desktop stays visible behind proposed outlines. Optional CSS-only
  // transforms are removed on exit; no settings, work-area or IPC writes.
  function projectDesktop({modal,source,opener,t,onFinish=()=>{},duration=15000,temporary=null,responsive=false}) {
    const dialog=document.createElement('dialog');
    dialog.className='settings-desktop-projection';
    dialog.setAttribute('aria-label',t('desktopTitle','Desktop-Vorschau'));
    const image=source.cloneNode(true);
    image.removeAttribute('role');image.setAttribute('aria-hidden','true');
    image.querySelectorAll('[data-zone-handle],[data-margin-focus]').forEach(n=>n.remove());
    image.querySelectorAll('[data-preview-object]').forEach(n=>n.removeAttribute('data-preview-object'));
    // Avoid duplicate SVG pattern IDs while the in-menu preview remains mounted.
    const pattern=image.querySelector('#settings-draft-grid');
    if(pattern){pattern.id='settings-desktop-projection-grid';image.querySelectorAll('[fill="url(#settings-draft-grid)"]').forEach(n=>n.setAttribute('fill','url(#settings-desktop-projection-grid)'));}
    image.firstElementChild?.setAttribute('fill-opacity','.42');
    image.querySelectorAll('g > rect').forEach(n=>n.setAttribute('fill-opacity','.18'));
    image.querySelectorAll('g > text').forEach(n=>n.setAttribute('paint-order','stroke'));
    image.classList.add('settings-desktop-projection-image');
    const bar=document.createElement('section');bar.className='settings-desktop-projection-bar';
    const title=document.createElement('h2');title.textContent=t('desktopTitle','Desktop-Vorschau');
    const note=document.createElement('p');note.textContent=responsive?t('responsiveNote','Uhr, CPU, RAM und Hardware-Monitor erhalten vorübergehend echte Panelgrößen. Andere Panels, Dock und Windows-Arbeitsfläche bleiben unverändert.'):temporary?t('liveNote','Echte Panels werden optisch skaliert. Inhalte, Dock und Windows-Arbeitsfläche bleiben unverändert.'):t('desktopNote','Geometrie-Entwurf über dem aktuellen Desktop. Keine Einstellungen werden angewendet.');
    if(temporary){image.classList.add('settings-real-panel-image');image.firstElementChild?.setAttribute('fill-opacity','0');image.querySelectorAll('g > rect').forEach(n=>n.setAttribute('fill-opacity','0'));}
    const counter=document.createElement('strong');counter.className='settings-projection-countdown';counter.setAttribute('role','timer');counter.setAttribute('aria-live','off');
    const actions=document.createElement('div');actions.className='settings-projection-actions';
    const back=document.createElement('button');back.type='button';back.textContent=t('desktopBack','Vorschau beenden');back.autofocus=true;
    const keep=document.createElement('button');keep.type='button';keep.textContent=t('desktopKeep','Entwurf bestätigen');
    actions.append(back,keep);bar.append(title,note,counter,actions);dialog.append(image,bar);
    let session=null, observer=null, ended=false, live=null;
    const cleanup=[];
    const listen=(target,type,fn)=>{target.addEventListener(type,fn);cleanup.push(()=>target.removeEventListener(type,fn));};
    function end(reason){
      if(ended)return;ended=true;
      observer?.disconnect();cleanup.forEach(fn=>fn());live?.restore();
      modal.classList.remove('settings-projection-hidden');
      if(dialog.open)dialog.close();dialog.remove();
      document.dispatchEvent(new Event('edex:dialog-change'));
      if(modal.isConnected&&opener?.isConnected&&reason!=='pagehide')opener.focus({preventScroll:true});
      onFinish(reason);
    }
    const stop=reason=>session?session.finish(reason):end(reason);
    listen(back,'click',()=>stop('cancel'));
    listen(keep,'click',()=>stop('keep'));
    listen(dialog,'cancel',event=>{event.preventDefault();stop('cancel');});
    listen(dialog,'close',()=>stop('cancel'));
    listen(window,'resize',()=>stop('changed'));
    listen(window,'pagehide',()=>stop('pagehide'));
    listen(document,'visibilitychange',()=>{if(document.hidden)stop('changed');});
    // Also cover external settings-window removal and direct dialog removal.
    observer=new MutationObserver(()=>{if(!modal.isConnected||!dialog.isConnected||live&&!live.valid())stop('closed');});
    document.body.append(dialog);
    try{dialog.showModal();if(temporary)live=temporary();}catch(error){end('failed');throw error;}
    modal.classList.add('settings-projection-hidden');
    observer.observe(document.body,{childList:true,subtree:true});
    document.dispatchEvent(new Event('edex:dialog-change'));
    session=timedSession({duration,onTick:seconds=>{counter.textContent=`${seconds} s · ${t('desktopAuto','Automatische Rückkehr')}`;},onFinish:end});
    return {stop,get active(){return !ended;}};
  }
  // Navigation focus is display-only, never a setting. Cyan dashed outlines
  // distinguish the selected area from the green/gold zones and red conflicts.
  const FOCUS_COLOR='#72eaff';
  const FOCUS_BY_PAGE=Object.freeze({'layout':'screen','display-info':'screen','scale-zone':'scale','edge-zone':'edge','grid':'grid','live-grid':'position','panels':'panels','dock':'dock'});
  function focusKind(page){return Object.hasOwn(FOCUS_BY_PAGE,page)?FOCUS_BY_PAGE[page]:null;}
  function focusPlan(kind,m,{showGrid=true,showZones=true}={}){
    const zoneVisible=showZones&&m.enabled;
    return {screen:kind==='screen'||(kind==='grid'&&showGrid),scale:kind==='scale'&&zoneVisible,edge:kind==='edge'&&zoneVisible&&m.edgeEnabled,
      grid:(kind==='grid'||kind==='position')&&showGrid,panels:kind==='panels'||kind==='position',dock:kind==='dock'&&Boolean(m.dock)};
  }
  function edgePath(m){const z=m.zone;return `M0 0H${m.width}V${m.height}H0Z M${z.x} ${z.y}h${z.width}v${z.height}h${-z.width}Z`;}
  function drawFocus(svg,node,m,focus){
    const line=3,common={fill:'none',stroke:FOCUS_COLOR,'stroke-width':line,'stroke-dasharray':'7 4','vector-effect':'non-scaling-stroke','pointer-events':'none','aria-hidden':'true'};
    const g=node('g',{'data-preview-focus':'true','pointer-events':'none','aria-hidden':'true'});
    // Keep an inset so the monitor outline is not clipped by the SVG viewport.
    const rect=(x,y,w,h)=>{if(w>0&&h>0)g.append(node('rect',{...common,x,y,width:w,height:h}));};
    const inset=Math.min(m.width,m.height)*.006;
    if(focus.screen||focus.edge)rect(inset,inset,m.width-2*inset,m.height-2*inset);
    if(focus.scale||focus.edge)rect(m.zone.x,m.zone.y,m.zone.width,m.zone.height);
    if(focus.panels)for(const p of m.panels){if(p.valid)rect(p.x,p.y,p.w,p.h);}
    if(focus.dock){const w=Math.min(m.width*.45,m.grid*18),h=Math.min(m.grid*2,m.height*.15);rect((m.width-w)/2,m.dock==='top'?inset:m.height-h,w,h-inset);}
    if(g.childElementCount)svg.append(g);
  }
  const GEOMETRY_PAGES=new Set(['overview','layout','scale-zone','edge-zone','grid','live-grid','display-info','dock','panels','background']);
  function previewMode(page){
    if(GEOMETRY_PAGES.has(page))return 'geometry';
    if(['theme-library','studio-colors','studio-panels'].includes(page))return 'theme';
    if(page==='windows-style')return 'windows';
    if(['presets','connect','performance','packs'].includes(page))return page;
    return 'status';
  }
  function attach({modal,main,state,gridSize,layoutFitScale,workspaceRect,pxFromBox,panelDisplayTitle,isPanelVisible=()=>true,centralZoneRect,translate,onPanelResize=()=>{},zonePadHosts={},onEdit=()=>{},navigate=()=>{}}) {
    const t=(key,fallback)=>translate(`settings.live.${key}`,fallback);
    const host=document.createElement('aside'); host.className='settings-layout-preview'; host.hidden=true;
    const title=document.createElement('h3'); title.textContent=t('title','Zentrale Live-Vorschau');
    const hint=document.createElement('p'); hint.className='settings-preview-hint'; hint.textContent=t('hint','Entwurf · tatsächliche Panelpositionen, keine zusätzlichen Live-Sensoren.');
    const controls=document.createElement('div'); controls.className='settings-preview-options';
    function checkbox(label) { const wrap=document.createElement('label'), input=document.createElement('input'); input.type='checkbox'; input.checked=true; wrap.append(input,document.createTextNode(label)); controls.append(wrap); input.addEventListener('change',refresh); return input; }
    const showGrid=checkbox(t('grid','Raster')),showZones=checkbox(t('zones','Zonen'));
    const compare=checkbox(t('compare','Gespeicherten Zustand anzeigen')); compare.checked=false;
    const expand=document.createElement('button');expand.type='button';expand.className='settings-preview-expand';controls.append(expand);
    let expanded=false;
    function setExpanded(value){
      expanded=Boolean(value);main.classList.toggle('settings-preview-expanded',expanded);
      expand.textContent=expanded?t('shrink','Kompakte Ansicht'):t('expand','Großansicht');
      expand.setAttribute('aria-expanded',String(expanded));
    }
    setExpanded(false);expand.addEventListener('click',()=>{setExpanded(!expanded);refresh();});
    let activePage='', activeLabel='', drag=null, projection=null, draftModel=null, selectedObject='', zoom=100;
    let normalOverlay=null, backgroundOverlay={grid:false,zones:false};
    const tests=document.createElement('details');tests.className='settings-preview-tests';const testsTitle=document.createElement('summary');testsTitle.textContent=t('testActions','Erweiterte Monitortests');tests.append(testsTitle);const testButtons=document.createElement('div');testButtons.className='settings-preview-test-buttons';tests.append(testButtons);
    const project=document.createElement('button');project.type='button';project.className='settings-preview-project';project.textContent=t('desktopOpen','Auf Monitor testen');testButtons.append(project);
    const liveProject=document.createElement('button');liveProject.type='button';liveProject.textContent=t('liveOpen','Echte Panels testen');testButtons.append(liveProject);
    const responsiveProject=document.createElement('button');responsiveProject.type='button';responsiveProject.textContent=t('responsiveOpen','Responsive Panels testen');testButtons.append(responsiveProject);
    let disposed=false;
    const projectionStatus=document.createElement('p');projectionStatus.className='settings-projection-status';projectionStatus.setAttribute('role','status');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('role','img'); svg.setAttribute('aria-label',title.textContent);
    const status=document.createElement('p'); status.className='settings-preview-status'; status.setAttribute('role','status');
    const viewport=document.createElement('div');viewport.className='settings-preview-viewport';viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-label',title.textContent);viewport.append(svg);
    const zoomLabel=document.createElement('label');zoomLabel.textContent=t('zoom','Zoom');const zoomSelect=document.createElement('select');zoomSelect.setAttribute('aria-label',zoomLabel.textContent);
    for(const n of [100,125,150,200])zoomSelect.add(new Option(n===100?t('fit','Einpassen'):n+'%',String(n)));zoomLabel.append(zoomSelect);
    zoomSelect.addEventListener('input',event=>event.stopPropagation());
    zoomSelect.addEventListener('change',event=>{event.stopPropagation();zoom=Number(zoomSelect.value);viewport.dataset.zoom=String(zoom);svg.style.setProperty('--preview-zoom',zoom+'%');if(zoom===100){viewport.scrollLeft=0;viewport.scrollTop=0;}});
    controls.append(zoomLabel);
    const inspector=document.createElement('section');inspector.className='settings-object-inspector';
    const objectLabel=document.createElement('label');objectLabel.textContent=t('object','Vorschau-Objekt');const objectSelect=document.createElement('select');objectSelect.setAttribute('aria-label',objectLabel.textContent);objectLabel.append(objectSelect);
    const openObject=document.createElement('button');openObject.type='button';openObject.textContent=t('openObject','Einstellungen öffnen');
    const details=document.createElement('p');details.className='settings-object-details';details.setAttribute('aria-live','polite');
    const objectHelp=document.createElement('p');objectHelp.className='settings-view-help';objectHelp.textContent=t('objectHelp','Objekt im Monitor anklicken oder in der Liste auswählen. Die Auswahl verändert keine Einstellungen.');
    inspector.append(objectLabel,openObject,details,objectHelp);
    objectSelect.addEventListener('input',event=>event.stopPropagation());
    objectSelect.addEventListener('change',event=>{event.stopPropagation();selectedObject=objectSelect.value;refresh();});
    function openSelected(){if(!selectedObject)return;setExpanded(false);navigate(objectTarget(selectedObject));onEdit();}
    openObject.addEventListener('click',openSelected);
    svg.addEventListener('click',event=>{const target=event.target.closest?.('[data-preview-object]');if(!target||drag)return;selectedObject=target.dataset.previewObject;openSelected();refresh();});
    function highlightMargin(target){
      svg.querySelector('[data-margin-focus]')?.remove();
      if(!draftModel||compare.checked||!showZones.checked||!draftModel.enabled||!['scale-zone','edge-zone'].includes(activePage))return;
      const side=target?.dataset?.padSide||target?.dataset?.zonePixels||target?.dataset?.zoneMinus||target?.dataset?.zonePlus||(/^set-zone-(left|right|top|bottom)$/.exec(target?.id||'')||[])[1];
      if(!ZONE_SIDES.includes(side))return;
      const z=draftModel.zone,x2=z.x+z.width,y2=z.y+z.height;
      const coords={left:[z.x,z.y,z.x,y2],right:[x2,z.y,x2,y2],top:[z.x,z.y,x2,z.y],bottom:[z.x,y2,x2,y2]}[side];
      svg.append(node('line',{x1:coords[0],y1:coords[1],x2:coords[2],y2:coords[3],stroke:'#b7f5ff','stroke-width':4,'vector-effect':'non-scaling-stroke','pointer-events':'none','data-margin-focus':side}));
    }
    function clearMargin(){svg.querySelector('[data-margin-focus]')?.remove();}
    function marginFocus(event){highlightMargin(event.target);}
    modal.addEventListener('focusin',marginFocus);modal.addEventListener('focusout',clearMargin);
    const delta=document.createElement('details');delta.className='settings-preview-delta';const deltaTitle=document.createElement('summary');const deltaRows=document.createElement('div');delta.append(deltaTitle,deltaRows);

    const conflictList=document.createElement('ul');conflictList.className='settings-preview-conflicts';conflictList.hidden=true;
    const focusHint=document.createElement('p');focusHint.className='settings-preview-focus-hint';focusHint.hidden=true;
    const legend=document.createElement('div');legend.setAttribute('role','list');const legendLabels=t('legend','Grün: Skalierzone · Gold: Randzone · Rot: Position prüfen').split(' · ');for(const [i,label] of legendLabels.entries()){const item=document.createElement('span');item.setAttribute('role','listitem');const marker=document.createElement('i');marker.setAttribute('aria-hidden','true');marker.dataset.legendColor=['green','gold','red'][i]||'neutral';item.append(marker,document.createTextNode(label));legend.append(item);}
    function setZoneSide(side,next){
      if(!draftModel||compare.checked||!draftModel.enabled||!['scale-zone','edge-zone'].includes(activePage)||!ZONE_SIDES.includes(side))return;
      const input=modal.querySelector('#set-zone-'+side);
      if(input&&next!==null&&Number(input.value)!==next){input.value=String(next);input.dispatchEvent(new Event('input',{bubbles:true}));}
    }
    const pad=attachZonePad({t,onSet:setZoneSide,onStep:(side,mode,step)=>{if(draftModel)setZoneSide(side,zoneStep(draftModel,side,mode,step));}});
    const geometry=document.createElement('div');geometry.className='settings-preview-geometry';
    const effects=document.createElement('section');effects.className='settings-background-effects';effects.hidden=true;
    const effectHeading=document.createElement('h4');effectHeading.textContent=t('rainSample','Code-Regen · Effektmuster');
    const effectMeta=document.createElement('p');effectMeta.className='settings-view-help';
    const sample=document.createElement('div');sample.className='settings-rain-sample';sample.setAttribute('aria-hidden','true');
    for(let i=0;i<12;i++){const col=document.createElement('span');col.textContent=['01アイ1010','10カ01101','11サ10010','00ナ11001'][i%4];col.style.setProperty('--rain-offset',String(-i*.37)+'s');sample.append(col);}
    const wallpaperNote=document.createElement('p');wallpaperNote.className='settings-view-help';
    const photo=document.createElement('figure');photo.className='settings-wallpaper-photo';photo.hidden=true;
    const photoTitle=document.createElement('figcaption');photoTitle.textContent=t('windowsPhoto','Windows-Hintergrundbild · separate Bildvorschau');
    const photoImage=document.createElement('img');photoImage.alt=t('windowsPhoto','Windows-Hintergrundbild');photoImage.hidden=true;
    const photoStatus=document.createElement('p');photoStatus.setAttribute('role','status');photo.append(photoTitle,photoImage,photoStatus);
    effects.append(effectHeading,effectMeta,sample,wallpaperNote,photo);
    let photoPath='',photoTicket=0;
    function updatePhoto(file){
      photo.hidden=!file;if(file===photoPath)return;photoPath=file;const ticket=++photoTicket;photoImage.hidden=true;photoImage.removeAttribute('src');photoStatus.textContent='';if(!file)return;
      photoStatus.textContent=t('photoLoading','Bild wird geladen …');
      Promise.resolve().then(()=>window.edex?.settingsWallpaperThumbnail?.(file)).then(result=>{
        if(disposed||ticket!==photoTicket)return;
        if(typeof result?.dataUrl==='string'&&result.dataUrl.length<3000000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(result.dataUrl)){photoImage.src=result.dataUrl;photoImage.hidden=false;photoStatus.textContent=`${result.width} × ${result.height} px`;}
        else photoStatus.textContent=t('photoUnavailable','Bild nicht verfügbar oder zu groß. Die Einstellung bleibt unverändert.');
      },()=>{if(!disposed&&ticket===photoTicket)photoStatus.textContent=t('photoUnavailable','Bild nicht verfügbar oder zu groß. Die Einstellung bleibt unverändert.');});
    }
    let themeRequest=0, loadingTheme='', selectedTheme=null, themeError=false;
    function updateBackgroundTheme(name){
      if(!name||name===state.themeName){if(loadingTheme){themeRequest++;loadingTheme='';selectedTheme=null;themeError=false;}return state.theme;}
      if(loadingTheme!==name){const ticket=++themeRequest;loadingTheme=name;selectedTheme=null;themeError=false;
        Promise.resolve().then(()=>window.edex?.themeStudioLoad?.(name)).then(theme=>{if(ticket!==themeRequest||disposed)return;selectedTheme=theme?.colors?theme:null;themeError=!selectedTheme;refresh();},()=>{if(ticket!==themeRequest||disposed)return;themeError=true;refresh();});}
      return selectedTheme||state.theme;
    }
    legend.className='settings-preview-legend';geometry.append(hint,controls,viewport,inspector,status,delta,effects,legend,conflictList,pad.host,tests,projectionStatus);
    // The expand control belongs to the single shared shell, not a content provider.
    const toolbar=document.createElement('div');toolbar.className='settings-preview-toolbar';toolbar.append(title,expand);const modeLabel=document.createElement('span');modeLabel.className='settings-preview-mode';const context=document.createElement('div');context.className='settings-preview-context';const activeName=document.createElement('strong');context.append(modeLabel,activeName);toolbar.append(context);
    const contextHelp=document.createElement('p');contextHelp.className='settings-smart-preview-help';
    const edit=document.createElement('button');edit.type='button';edit.className='settings-smart-edit';edit.textContent=translate('settings.smart.edit','Entwurf bearbeiten');edit.addEventListener('click',()=>{if(mode==='geometry')compare.checked=false;setExpanded(false);refresh();onEdit();});
    context.append(edit);toolbar.append(contextHelp);
    const empty=document.createElement('p');empty.className='settings-preview-empty';
    const slots={};for(const key of ['theme','windows','presets','connect','performance','packs']){const slot=document.createElement('div');slot.className='settings-preview-slot';slot.dataset.previewSlot=key;slot.hidden=true;slots[key]=slot;}
    host.append(toolbar,focusHint,geometry,...Object.values(slots),empty);main.append(host);
    let mode='status';
    function updateMode(){
      host.hidden = false;
      mode=previewMode(activePage);if(mode==='status')setExpanded(false);expand.hidden=mode==='status';const modes={packs:t('modePacks','Paketinhalt'),geometry:t('modeGeometry','Layout · Geometrie'),theme:t('modeTheme','Theme · Simulation'),windows:t('modeWindows','Windows · Simulation'),presets:t('modePresets','Preset · Vergleich'),connect:t('modeConnect','Connect · Export'),performance:t('modePerformance','Leistung · Status'),status:t('modeStatus','Information')};modeLabel.textContent=modes[mode];activeName.textContent=activeLabel;host.dataset.previewMode=mode;host.dataset.previewPage=activePage;host.scrollTop=0;geometry.hidden=mode!=='geometry';empty.hidden=mode!=='status';
      for(const [key,slot] of Object.entries(slots))slot.hidden=key!==mode;
      contextHelp.textContent=translate('settings.smart.help.'+activePage,translate('settings.smart.help.default','Änderungen und Aktionen findest du im Einstellungsbereich.'));
      edit.hidden=activePage==='overview';
      if(mode!=='geometry'){
        pad.host.hidden=true;drag=null;focusHint.hidden=false;focusHint.textContent=t('focusLabel','Aktiver Bereich')+': '+activeLabel;
        empty.textContent=t('centralNoVisual','Für diesen Einstellungsbereich gibt es keine grafische Vorschau. Status und Aktionen stehen im Einstellungsbereich.');
      }
    }
    function resize(){
      main.style.setProperty('--settings-preview-width',clamp(numeric(modal.querySelector('#set-preview-width')?.value,state.settings.previewModalWidth||520),360,900)+'px');
      host.style.setProperty('--settings-preview-height',clamp(numeric(modal.querySelector('#set-preview-height')?.value,state.settings.previewModalHeight||720),360,1000)+'px');
    }
    function node(tag,attrs,content) {const n=document.createElementNS(svg.namespaceURI,tag); for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v)); if(content!=null)n.textContent=content; return n;}
    const val=(id,fallback)=>compare.checked ? fallback : ((activePage==='background'&&id==='set-wall'||activePage==='dock'&&id==='set-dock-frame')&&modal.__designHover?.id===id?modal.__designHover.value:modal.querySelector('#'+id)?.value ?? fallback);
    const checked=(id,fallback)=>compare.checked ? fallback : modal.querySelector('#'+id)?.checked ?? fallback;
    function refresh() {
      if(projection?.active)projection.stop('changed');
      if(disposed||host.hidden)return;
      resize();if(mode!=='geometry')return;modeLabel.textContent=(activePage==='background'?t('modeBackground','Hintergrund · Simulation'):t('modeGeometry','Layout · Geometrie'))+' / '+(compare.checked?t('savedState','Gespeichert'):t('draftState','Entwurf'));
      project.disabled=compare.checked;liveProject.disabled=compare.checked;
      project.title=compare.checked?t('desktopDraftOnly','Nur für den aktuellen Entwurf verfügbar.'):'';
      const ws=workspaceRect(); const currentGrid=gridSize();
      const layout = Object.fromEntries(Object.entries(state.layout || {}).filter(([id])=>isPanelVisible(id)));
      if (state.desktopEnabled !== false && state.desktopStage && !state.desktopStage.minimized) layout['desktop-preview'] = state.desktopStage;
      for(const card of state.pathCards || []) if(!card.minimized) layout['path-preview:'+card.id] = card;
      const labelFor = id => id==='desktop-preview' ? t('desktop','Systemdesktop') : id.startsWith('path-preview:') ? (layout[id]?.name || t('file','Dateicontainer')) : panelDisplayTitle(id);
      const makeModel=(saved)=>{const val=(id,fallback)=>saved?fallback:modal.querySelector('#'+id)?.value??fallback;const checked=(id,fallback)=>saved?fallback:modal.querySelector('#'+id)?.checked??fallback;const result=model({workspace:ws,baseGrid:val('set-grid',state.settings.gridSize),fit:layoutFitScale(),currentGrid,
        margins:Object.fromEntries(['left','right','top','bottom'].map(k=>[k,numeric(val('set-zone-'+k,state.settings.windowZoneMargins?.[k]),0)])),
        enabled:checked('set-window-zone-enabled',state.settings.windowZoneEnabled!==false),edgeEnabled:checked('set-edge-zone-enabled',state.settings.edgeZoneEnabled!==false),
        layout,boxRect:pxFromBox,zoneRect:centralZoneRect,dock:checked('set-dock',state.displayDockEnabled ?? state.settings.dockEnabled ?? false)?val('set-dock-position',state.displayDockSettings?.position || 'bottom'):null,uiScale:clamp(numeric(val('set-ui-scale',state.displayUiScale ?? 1),1),.4,1.5)}); result.dockFrame=result.dock?val('set-dock-frame',state.displayDockSettings?.frameStyle||state.settings.dockFrameStyle||'rounded'):'';return result;};
      const savedModel=makeModel(true),workingModel=makeModel(false),m=compare.checked?savedModel:workingModel;
      const differences=comparisonRows(savedModel,workingModel);
      if(activePage==='dock'&&!compare.checked&&modal.__designHover?.id==='set-dock-frame')modeLabel.textContent=t('modeGeometry','Layout · Geometrie')+' / '+translate('settings.design.hover','Unverbindliche Vorschau');
      deltaTitle.textContent=t('differences','Geometrie-Vergleich')+' · '+differences.length;
      const localValue=v=>({'':'—',top:t('top','Oben'),bottom:t('bottom','Unten'),off:t('off','Aus'),true:t('on','Ein'),false:t('off','Aus'),rounded:t('frameRounded','Rund'),rect:t('frameRect','Eckig'),trapezoid:t('frameTrapezoid','Trapez')})[v]??v;
      deltaRows.replaceChildren();const columns=document.createElement('p');columns.textContent=t('deltaOrder','Gespeichert → Entwurf');deltaRows.append(columns);
      for(const [key,a,b] of differences){const row=document.createElement('div');const name=document.createElement('strong');name.textContent=t('delta.'+key,key);const values=document.createElement('span');values.textContent=localValue(a)+' → '+localValue(b);row.append(name,values);deltaRows.append(row);}
      if(!differences.length){const none=document.createElement('p');none.textContent=t('noGeometryChanges','Keine Änderungen an diesen Geometriewerten.');deltaRows.append(none);}
      const objects=[...m.panels.map(p=>({id:p.id,label:labelFor(p.id),rect:p,valid:p.valid})),...(m.dock?[{id:'dock',label:'Dock',rect:{x:(m.width-Math.min(m.width*.45,m.grid*18))/2,y:m.dock==='top'?0:m.height-Math.min(m.grid*2,m.height*.15),w:Math.min(m.width*.45,m.grid*18),h:Math.min(m.grid*2,m.height*.15)},valid:true}]:[]),...(m.enabled?[{id:'zone',label:t('scaleObject','Skalierzone'),rect:{x:m.zone.x,y:m.zone.y,w:m.zone.width,h:m.zone.height},valid:!m.invalidZone},...(m.edgeEnabled?[{id:'edge',label:t('edgeObject','Randzone'),rect:null,valid:!m.invalidZone}]:[])]:[])];
      if(!objects.some(o=>o.id===selectedObject))selectedObject='';
      const options=[['',t('chooseObject','Objekt auswählen …')],...objects.map(o=>[o.id,o.label])];
      if(JSON.stringify(options)!==objectSelect.dataset.options){objectSelect.replaceChildren(...options.map(([id,label])=>new Option(label,id)));objectSelect.dataset.options=JSON.stringify(options);}
      objectSelect.value=selectedObject;const selected=objects.find(o=>o.id===selectedObject);inspector.dataset.hasSelection=String(Boolean(selected));openObject.disabled=!selected;objectHelp.hidden=Boolean(selected);details.hidden=!selected;
      const px=n=>Math.round(n);details.textContent=selected?selected.label+' · '+(selected.rect?`X: ${px(selected.rect.x)} px · Y: ${px(selected.rect.y)} px · ${px(selected.rect.w)} × ${px(selected.rect.h)} px`:t('edgeDimensions','Randabstände (O/R/U/L)')+': '+['top','right','bottom','left'].map(k=>m.margins[k]*m.grid).join(' / ')+' px')+(selected.id==='dock'?' · '+t('dockApprox','Symbolische Maße'):'')+(selected.valid?'':' · '+t('conflicts','Position prüfen')):t('chooseObject','Objekt auswählen …');
      const zonePage=activePage==='scale-zone'||activePage==='edge-zone';
      // In normal view keep the controls next to the monitor preview, in the
      // settings column. Move the same node into the enlarged preview if needed.
      const padHost=!expanded&&zonePage?zonePadHosts[activePage]:null;
      if(padHost&&pad.host.parentNode!==padHost)padHost.append(pad.host);
      else if(!padHost&&pad.host.parentNode!==geometry)viewport.after(pad.host);
      pad.update(m,{visible:zonePage,editable:zonePage&&m.enabled&&!compare.checked,
        reason:compare.checked?t('focusSaved','Gespeicherter Zustand (nur Ansicht).'):!m.enabled?t('focusZoneOff','Skalierzone deaktiviert. Zum Anzeigen aktivieren.'):!showZones.checked?t('padHiddenEditable','Zonen ausgeblendet – Werte bleiben bearbeitbar.'):''});
      draftModel=m;liveProject.disabled=compare.checked||m.invalidZone||!m.panels.length;responsiveProject.disabled=compare.checked||m.invalidZone||!m.panels.some(p=>RESPONSIVE_PANELS.has(p.id));
      const kind=focusKind(activePage), focus=focusPlan(kind,m,{showGrid:showGrid.checked,showZones:showZones.checked});
      let focusNote='', dragHint='';
      if(kind){
        focusNote=t('focusLabel','Aktiver Bereich')+': '+activeLabel+' · '+t('focusDashed','Cyan gestrichelt: ausgewählter Bereich');
        if(kind==='scale'||kind==='edge'){
          if(!m.enabled)focusNote=t('focusLabel','Aktiver Bereich')+': '+activeLabel+' · '+t('focusZoneOff','Skalierzone deaktiviert. Zum Anzeigen aktivieren.');
          else if(!showZones.checked)focusNote=t('focusLabel','Aktiver Bereich')+': '+activeLabel+' · '+t('focusZonesHidden','Zonen ausgeblendet. In der Vorschau einblenden.');
          else if(kind==='edge'&&!m.edgeEnabled)focusNote=t('focusLabel','Aktiver Bereich')+': '+activeLabel+' · '+t('focusEdgeOff','Randzone deaktiviert. Gemeinsame Grenzen bleiben bearbeitbar.');
          else if(!compare.checked)dragHint=' · '+t('focusDrag','Steuerkreuz nutzen oder Grenzen an den Griffen ziehen.');
        }else if(kind==='dock'&&!m.dock)focusNote=t('focusLabel','Aktiver Bereich')+': '+activeLabel+' · '+t('focusDockOff','Dock deaktiviert. Zum Anzeigen aktivieren.');
        else if(kind==='grid'&&!showGrid.checked)focusNote=t('focusLabel','Aktiver Bereich')+': '+activeLabel+' · '+t('focusGridHidden','Raster ausgeblendet. In der Vorschau einblenden.');
        else if((kind==='panels'||kind==='position')&&!m.panels.length)focusNote+=' · '+t('focusNoPanels','Keine sichtbaren Panels.');
        if(compare.checked)focusNote+=' · '+t('focusSaved','Gespeicherter Zustand (nur Ansicht).');
      }
      focusNote+=dragHint;
      focusHint.hidden=false;focusHint.textContent=focusNote||t('focusLabel','Aktiver Bereich')+': '+activeLabel;
      if(activePage==='background')focusHint.textContent+=' · '+t('backgroundPreview','eDEX-Hintergrund und Code-Regen sind schematisch; Windows-Bild separat als Miniatur.');
      svg.setAttribute('aria-label',focusNote?title.textContent+' · '+focusNote:title.textContent);
      svg.setAttribute('viewBox',`0 0 ${m.width} ${m.height}`); svg.style.setProperty('--preview-ratio',String(m.width/m.height)); svg.replaceChildren();
      const font=Math.max(11,m.width/70)*m.uiScale;
      effects.hidden=activePage!=='background';tests.hidden=activePage==='background';legend.hidden=activePage==='background'&&!showZones.checked;
      if(activePage==='background'){
        const bg=backgroundModel(state.settings,{wallpaper:val('set-wall',state.settings.wallpaper),rainFont:val('set-rain-font',state.settings.rainFontSize),rainSpeed:val('set-rain-speed',state.settings.rainSpeed),windowsPath:val('set-windows-wallpaper',state.settings.windowsWallpaper)},state.displayId,compare.checked);
        const name=val('set-theme',state.themeName),theme=compare.checked?state.theme:updateBackgroundTheme(name);
        if(!compare.checked&&modal.__designHover?.id==='set-wall'&&!bg.override)modeLabel.textContent=t('modeBackground','Hintergrund · Simulation')+' / '+translate('settings.design.hover','Unverbindliche Vorschau');
        const motion=checked('set-wallpaper-motion',state.settings.wallpaperMotion!==false);
        updatePhoto(bg.windowsPath);const accent=drawWallpaper(svg,node,m,bg.wallpaper,theme,motion);sample.style.setProperty('--rain-color',accent);sample.style.setProperty('--rain-font',bg.font+'px');sample.style.setProperty('--rain-duration',Math.max(.5,8/bg.speed)+'s');
        effectMeta.textContent=`${bg.font} px · ${bg.speed.toLocaleString()} × · `+t('rainApprox','Simulierte Geschwindigkeit (nicht gemessene FPS)');
        const scene=designs?.sceneFor(bg.wallpaper);
        const overlayConflict=bg.override && val('set-desktop-mouse-mode',state.settings.desktopMouseMode)==='overlay'
          && bg.wallpaper!==val('set-wall',state.settings.wallpaper);
        const notes=[];
        if(scene && bg.windowsPath) notes.push(t('sceneCustom','Das eigene Windows-Bild hat Vorrang. Entferne die Bildauswahl, um die Szene anzuzeigen.'));
        else if(scene && overlayConflict) notes.push(t('sceneOverlay','Im Windows-Overlay gilt das gemeinsame Hintergrundbild. Wähle den eigenständigen Desktop für getrennte Szenen.'));
        else if(bg.override) notes.push(t('wallpaperOverride','Monitor-Hintergrund hat Vorrang vor der globalen Auswahl.'));
        if(!scene && !compare.checked && name!==state.themeName && !selectedTheme)
          notes.push(themeError?t('wallpaperThemeError','Theme konnte nicht geladen werden – aktuelle Farben.'):t('wallpaperThemeLoading','Theme-Farben werden geladen …'));
        wallpaperNote.textContent=notes.join(' · ');
      }else svg.append(node('rect',{width:m.width,height:m.height,fill:'var(--color_light_black, #080d12)'}));
      if(showZones.checked&&m.enabled){if(m.edgeEnabled)svg.append(node('path',{d:edgePath(m),'fill-rule':'evenodd',fill:'#bfa052','fill-opacity':focus.edge ? .48 : .20,'data-preview-edge':'true','data-preview-object':'edge'}));svg.append(node('rect',{x:m.zone.x,y:m.zone.y,width:m.zone.width,height:m.zone.height,fill:'#45b780','fill-opacity':focus.scale ? .42 : .16,stroke:'#45b780','stroke-width':1,'data-preview-object':'zone'}));}
      if(showGrid.checked){const defs=node('defs',{}),pattern=node('pattern',{id:'settings-draft-grid',width:m.grid,height:m.grid,patternUnits:'userSpaceOnUse'});pattern.append(node('path',{d:`M${m.grid} 0H0V${m.grid}`,fill:'none',stroke:focus.grid?FOCUS_COLOR:'currentColor','stroke-width':focus.grid?2:1,opacity:activePage==='live-grid'?clamp(numeric(val('set-live-grid-opacity',state.settings.liveGridOpacity),35),15,80)/100:focus.grid ? .85 : .32}));defs.append(pattern);svg.append(defs,node('rect',{width:m.width,height:m.height,fill:'url(#settings-draft-grid)','pointer-events':'none'}));}
      for(const p of m.panels){const g=node('g',{'data-preview-object':p.id});g.append(node('title',{},labelFor(p.id)+(p.collidesWith.length?' · '+t('overlap','Überschneidung')+': '+p.collidesWith.map(labelFor).join(', '):'')),node('rect',{x:p.x,y:p.y,width:Math.max(0,p.w),height:Math.max(0,p.h),fill:'var(--panel-bg, #15222a)',stroke:p.valid?'currentColor':'#ff7777','stroke-width':Math.max(1,m.width/900)}));if(p.w>font*3&&p.h>font*2){const label=labelFor(p.id);g.append(node('text',{x:p.x+font*.4,y:p.y+font*1.25,fill:'currentColor','font-size':font,'font-family':'inherit'},label.length>Math.floor(p.w/(font*.65))?label.slice(0,Math.max(1,Math.floor(p.w/(font*.65))-1))+'…':label));}svg.append(g);}
      if(m.dock){const w=Math.min(m.width*.45,m.grid*18),h=Math.min(m.grid*2,m.height*.15);const x=(m.width-w)/2,y=m.dock==='top'?0:m.height-h,frame=val('set-dock-frame',state.displayDockSettings?.frameStyle||state.settings.dockFrameStyle||'rounded'),shape={fill:'var(--panel-bg, #15222a)',stroke:'currentColor','data-dock-frame':frame,'data-preview-object':'dock'};svg.append(frame==='trapezoid'?node('path',{...shape,d:m.dock==='top'?`M${x} ${y}H${x+w}L${x+w-h*.35} ${y+h}H${x+h*.35}Z`:`M${x+h*.35} ${y}H${x+w-h*.35}L${x+w} ${y+h}H${x}Z`}):node('rect',{...shape,x,y,width:w,height:h,rx:frame==='rounded'?h*.28:0}),node('text',{x:m.width/2,y:(m.dock==='top'?0:m.height-h)+h*.65,'text-anchor':'middle','pointer-events':'none','font-size':font,fill:val('set-dock-label-color-mode',state.settings.dockLabelColor&&state.settings.dockLabelColor!=='theme'?'custom':'theme')==='custom'&&/^#[0-9a-f]{6}$/i.test(val('set-dock-label-color',state.settings.dockLabelColor))?val('set-dock-label-color',state.settings.dockLabelColor):'currentColor'},'DOCK'));}
      drawFocus(svg,node,m,focus);
      if(selected?.rect&&(selected.id!=='zone'||showZones.checked)){const r=selected.rect;svg.append(node('rect',{x:r.x,y:r.y,width:Math.max(0,r.w),height:Math.max(0,r.h),fill:'none',stroke:selected.valid?FOCUS_COLOR:'#ff7777','stroke-width':3,'vector-effect':'non-scaling-stroke','stroke-dasharray':'2 2','pointer-events':'none','data-selected-object':selected.id}));}
      else if(selected?.id==='edge'&&showZones.checked)svg.append(node('path',{d:edgePath(m),'fill-rule':'evenodd',fill:FOCUS_COLOR,'fill-opacity':.14,stroke:FOCUS_COLOR,'stroke-width':2,'pointer-events':'none','data-selected-object':'edge'}));
      // Dragging updates the existing number inputs; no separate settings store.
      if(!compare.checked && showZones.checked && m.enabled && (activePage==='edge-zone'||activePage==='scale-zone')){
        const z=m.zone, r=Math.max(9,Math.min(m.width,m.height)*.018);
        for(const [side,x,y] of [['left',z.x,z.y+z.height/2],['right',z.x+z.width,z.y+z.height/2],['top',z.x+z.width/2,z.y],['bottom',z.x+z.width/2,z.y+z.height]]){
          const handle=node('rect',{x:Math.max(0,Math.min(m.width-r,x-r/2)),y:Math.max(0,Math.min(m.height-r,y-r/2)),width:r,height:r,fill:FOCUS_COLOR,stroke:'#080d12','stroke-width':1,'data-zone-handle':side});
          handle.style.cursor=side==='left'||side==='right'?'ew-resize':'ns-resize';handle.append(node('title',{},t('drag','Zonengrenze ziehen')));svg.append(handle);
        }
      }
      highlightMargin(document.activeElement);
      const count=m.panels.filter(p=>!p.valid).length;
      conflictList.replaceChildren();
      for(const p of m.panels.filter(p=>!p.zoneValid)){
        const item=document.createElement('li');item.textContent=labelFor(p.id)+' · '+t('outside','Außerhalb der zulässigen Zone');conflictList.append(item);
      }
      for(const [a,b] of m.collisions){const item=document.createElement('li');item.textContent=t('overlap','Überschneidung')+': '+labelFor(a)+' / '+labelFor(b);conflictList.append(item);}
      conflictList.hidden=!conflictList.childElementCount;
      status.textContent=`${m.width} × ${m.height} · ${t('cell','Rasterzelle')}: ${m.grid} px · ${m.panels.length} ${t('panels','Panels')}${zonePage&&m.enabled&&!m.invalidZone?' · '+t('padSize','Nutzfläche')+': '+m.zone.width+' × '+m.zone.height+' px':''}${count?' · '+count+' '+t('conflicts','Positionen prüfen'):''}${m.collisions.length?' · '+m.collisions.length+' '+t('overlaps','Überschneidungen'):''}${m.invalidZone?' · '+t('invalid','Zonengrenzen überschreiten den Bildschirm'):''}`;
    }
    function startProjection(real=false,responsive=false){
      if(projection?.active||compare.checked||host.hidden||mode!=='geometry')return;
      refresh();if((real&&liveProject.disabled)||(responsive&&responsiveProject.disabled))return;projectionStatus.textContent='';
      try{
        projection=projectDesktop({modal,source:svg,opener:responsive?responsiveProject:real?liveProject:project,t,responsive,temporary:real?()=>temporaryPanels(draftModel.panels,id=>document.getElementById(id==='desktop-preview'?'card_desktop':id.startsWith('path-preview:')?'path_'+id.slice(13):'card_'+id),{responsive,onResize:onPanelResize}):null,onFinish:reason=>{
          projection=null;
          projectionStatus.textContent=reason==='keep'?t('desktopConfirmed','Entwurf bestätigt. Zum Anwenden bitte Einstellungen speichern.'):
            reason==='timeout'?t('desktopExpired','Vorschau beendet (Zeitablauf). Desktop unverändert; Entwurf weiterhin verfügbar.'):
            reason==='failed'?t('desktopFailed','Desktop-Vorschau konnte nicht geöffnet werden.'):
            t('desktopReturned','Desktop unverändert. Entwurf weiterhin verfügbar.');
        }});
      }catch(error){projectionStatus.textContent=t('desktopFailed','Desktop-Vorschau konnte nicht geöffnet werden.');console.error('[Settings] desktop preview:',error);}
    }
    project.addEventListener('click',()=>startProjection(false));
    liveProject.addEventListener('click',()=>startProjection(true));
    responsiveProject.addEventListener('click',()=>startProjection(true,true));
    svg.addEventListener('pointerdown',event=>{
      const side=event.target.dataset?.zoneHandle;if(!side||event.button!==0)return;
      drag={side,pointerId:event.pointerId};svg.setPointerCapture(event.pointerId);event.preventDefault();
    });
    svg.addEventListener('pointermove',event=>{
      if(!drag||drag.pointerId!==event.pointerId)return;
      const matrix=svg.getScreenCTM();if(!matrix)return;
      const pt=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      const ws=workspaceRect(),g=Math.max(4,Math.round(clamp(Math.round(numeric(val('set-grid',32),32)),12,96)*layoutFitScale()));
      const side=drag.side,horizontal=side==='left'||side==='right',span=horizontal?ws.width:ws.height,coord=horizontal?pt.x:pt.y;
      const opposite={left:'right',right:'left',top:'bottom',bottom:'top'}[side];
      const cells=Math.floor(span/g),other=clamp(Math.round(numeric(val('set-zone-'+opposite,0),0)),0,45);
      const next=clamp(Math.round((side==='right'||side==='bottom'?cells*g-coord:coord)/g),0,Math.max(0,Math.min(45,cells-other-2)));
      const input=modal.querySelector('#set-zone-'+side);if(input&&Number(input.value)!==next){input.value=String(next);input.dispatchEvent(new Event('input',{bubbles:true}));}
    });
    const stop=()=>{drag=null;};svg.addEventListener('pointerup',stop);svg.addEventListener('pointercancel',stop);svg.addEventListener('lostpointercapture',stop);
    modal.addEventListener('input',refresh);modal.addEventListener('change',refresh);
    return {refresh,slots,resetView(){pad.resetStep();zoomSelect.value='100';zoomSelect.dispatchEvent(new Event('change'));if(activePage==='background'){normalOverlay={grid:true,zones:true};showGrid.checked=false;showZones.checked=false;}else{showGrid.checked=true;showZones.checked=true;}backgroundOverlay={grid:false,zones:false};refresh();},collapse(){setExpanded(false);refresh();},stopProjection(){projection?.stop('changed');},dispose(){disposed=true;projection?.stop('closed');modal.removeEventListener('input',refresh);modal.removeEventListener('change',refresh);modal.removeEventListener('focusin',marginFocus);modal.removeEventListener('focusout',clearMargin);},show(page,label=page){if(activePage!==page){modal.__clearDesignHover?.();projection?.stop('changed');drag=null;if(selectedObject&&objectTarget(selectedObject)!==page)selectedObject='';if(page==='background'){normalOverlay={grid:showGrid.checked,zones:showZones.checked};showGrid.checked=backgroundOverlay.grid;showZones.checked=backgroundOverlay.zones;}else if(activePage==='background'&&normalOverlay){backgroundOverlay={grid:showGrid.checked,zones:showZones.checked};showGrid.checked=normalOverlay.grid;showZones.checked=normalOverlay.zones;}}activePage=page;activeLabel=label;host.hidden=false;updateMode();refresh();}};
  }
  // Read only: overview uses the local renderer state, never polls hardware.
  function overviewData({state,workspace,grid,visibleCount}){
    const settings=state.settings||{};
    return {monitor:(Number(state.displayIndex)||0)+1,displays:state.displays?.length||1,
      resolution:`${workspace.width} × ${workspace.height}`,
      grid,visibleCount,theme:state.themeName||settings.theme||'—',preset:settings.activePresetName||'',
      dock: (state.displayDockEnabled ?? settings.dockEnabled ?? false)?(state.displayDockSettings?.position||settings.dockPosition||'bottom'):null,
      zones:settings.windowZoneEnabled!==false,edge:settings.windowZoneEnabled!==false&&settings.edgeZoneEnabled!==false};
  }
  const SHARED_ZONE_FIELDS=['window-zone-enabled','edge-zone-enabled','zone-left','zone-top','zone-right','zone-bottom','layout-all-displays'];
  const SHARED_ZONE_PAGES=['layout','scale-zone','edge-zone'];
  function resetFields(page,fieldPages){
    if(SHARED_ZONE_PAGES.includes(page))return SHARED_ZONE_FIELDS.filter(id=>fieldPages.has(id));
    return [...fieldPages].filter(([,owner])=>owner===page).map(([id])=>id);
  }
  function changedPages(fieldPages,changed){
    const counts=new Map();for(const [id,page] of fieldPages)if(changed(id))counts.set(page,(counts.get(page)||0)+1);return counts;
  }
  function attachOverview({host,state,workspaceRect,gridSize,isPanelVisible,translate,navigate}){
    const t=(key,fallback)=>translate(`settings.overview.${key}`,fallback);
    const metrics=document.createElement('div');metrics.className='settings-overview-metrics';
    const heading=document.createElement('h4');heading.textContent=t('quick','Schnellzugriff');
    const smart=(key,fallback)=>translate(`settings.smart.${key}`,fallback);
    const changes=document.createElement('section');changes.className='settings-smart-changes';
    const changesTitle=document.createElement('h4');changesTitle.textContent=smart('pending','Offene Änderungen');
    const changesSummary=document.createElement('p');changesSummary.setAttribute('role','status');
    const changesLinks=document.createElement('div');changesLinks.className='settings-smart-links';changes.append(changesTitle,changesSummary,changesLinks);
    let changesSignature=null;
    function updateChanges(entries){
      const signature=JSON.stringify(entries);if(signature===changesSignature)return;changesSignature=signature;
      changesSummary.textContent=entries.length?smart('pendingCount','{count} Bereiche mit offenen Änderungen.').replace('{count}',String(entries.length)):smart('clean','Alles auf dem gespeicherten Stand.');
      changesLinks.replaceChildren();for(const entry of entries){const button=document.createElement('button');button.type='button';button.dataset.changeTarget=entry.page;button.textContent=entry.label+(entry.count?` · ${entry.count}`:'');button.addEventListener('click',()=>navigate(entry.page));changesLinks.append(button);}
    }
    updateChanges([]);
    const links=document.createElement('div');links.className='settings-overview-links';
    for(const [id,key,label,desc] of [
      ['scale-zone','zones','Rand- und Skalierzonen','Zonengrenzen und Arbeitsfläche einstellen'],
      ['grid','grid','Raster','Rastergröße und Hintergrund prüfen'],
      ['display-info','display','Anzeige & Monitore','Auflösung und UI-Skalierung'],
      ['dock','dock','Dock','Position und Darstellung'],
      ['presets','presets','Presets','Layouts verwalten'],
      ['theme-library','theme','Theme Studio','Themes auswählen und bearbeiten'],
      ['performance','performance','Performance Manager','Ressourcen und Aktualisierungsintervalle prüfen'],
      ['connect','connect','Touch Portal Connect','Lokale API und Verbindung prüfen']]){
      const button=document.createElement('button');button.type='button';button.className='settings-overview-link';button.dataset.overviewTarget=id;
      const strong=document.createElement('strong');strong.textContent=t(key,label);
      const small=document.createElement('small');small.textContent=t(key+'Help',desc);button.append(strong,small);button.addEventListener('click',()=>navigate(id));links.append(button);
    }
    const note=document.createElement('p');note.className='settings-view-help';note.textContent=t('note','Aktueller Arbeitszustand · Entwürfe erscheinen in der Live-Ansicht.');
    host.append(changes,note,metrics,heading,links);
    function refresh(){
      const visibleCount=Object.entries(state.layout||{}).filter(([id,b])=>id!=='dock'&&b&&!b.minimized&&isPanelVisible(id)).length+(state.desktopEnabled!==false&&state.desktopStage&&!state.desktopStage.minimized?1:0)+(state.pathCards||[]).filter(b=>!b.minimized).length;
      const d=overviewData({state,workspace:workspaceRect(),grid:gridSize(),visibleCount});metrics.replaceChildren();
      for(const [label,value] of [[t('monitor','Monitor'),`${d.monitor} / ${d.displays}`],[t('resolution','Arbeitsfläche'),d.resolution],[t('cell','Effektives Raster'),`${d.grid} px`],[t('panels','Sichtbare Panels'),d.visibleCount],[t('activeTheme','Aktives Theme'),d.theme],[t('activePreset','Aktives Preset'),d.preset||t('noPreset','Keines')],[t('zoneStatus','Zonen'),d.edge?t('bothZones','Skalier- und Randzone'):d.zones?t('centralOnly','Nur Skalierzone'):t('full','Vollbild')],[t('dock','Dock'),d.dock?t(d.dock,d.dock==='top'?'Oben':'Unten'):t('off','Aus')]]){
        const card=document.createElement('div');const name=document.createElement('small');name.textContent=label;const val=document.createElement('strong');val.textContent=String(value);card.append(name,val);metrics.append(card);
      }
    }
    return {refresh,updateChanges};
  }
  // Preview saved geometry, not an application of the preset. Legacy single-
  // monitor presets belong to the primary display, just like preset-model.apply.
  function presetThumbnail({preset,displayId,primary,workspace,currentGrid,isPanelKnown=()=>true}) {
    if(!preset)return null;
    const layouts=preset.displayLayouts;
    const entry=layouts&&typeof layouts==='object'?layouts[String(displayId)]:primary?preset.layout:null;
    if(!entry||typeof entry!=='object')return null;
    const vp=entry.presetViewport||{}, valid=n=>Number.isFinite(Number(n))&&Number(n)>0;
    const exact=valid(vp.width)&&valid(vp.height)&&valid(vp.grid);
    const width=exact?Number(vp.width):workspace.width,height=exact?Number(vp.height):workspace.height;
    const settings=preset.settings||{},profile=settings.displayLayoutSettings?.[String(displayId)]||{};
    const grid=exact?Number(vp.grid):clamp(numeric(profile.gridSize??settings.gridSize,currentGrid),4,96);
    const ref=(profile.layoutMode||settings.layoutMode)==='4k'?{w:3840,h:2160}:{w:2560,h:1440};
    const fit=Math.min(1,grid/clamp(numeric(profile.gridSize??settings.gridSize,grid),4,96));
    const boxes=Object.entries(entry.layout||{}).filter(([id,b])=>id!=='dock'&&id!=='status'&&isPanelKnown(id)&&b&&!b.minimized);
    if(primary&&entry.desktopEnabled!==false&&entry.desktopStage&&!entry.desktopStage.minimized)boxes.push(['desktop-preview',entry.desktopStage]);
    for(const b of Array.isArray(entry.pathCards)?entry.pathCards:[])if(b&&!b.minimized)boxes.push(['path-preview:'+b.id,b]);
    const panels=boxes.map(([id,b])=>{
      const raster=['gx','gy','gw','gh'].every(k=>b[k]!=null&&b[k]!==''&&Number.isFinite(Number(b[k])));
      const x=raster?Math.max(0,Number(b.gx))*grid:Math.round(numeric(b.x,0)*ref.w*fit/100/grid)*grid;
      const y=raster?Math.max(0,Number(b.gy))*grid:Math.round(numeric(b.y,0)*ref.h*fit/100/grid)*grid;
      const w=raster?Math.max(2,Number(b.gw))*grid:Math.max(2,Math.round(numeric(b.w,16)*ref.w*fit/100/grid))*grid;
      const h=raster?Math.max(2,Number(b.gh))*grid:Math.max(2,Math.round(numeric(b.h,10)*ref.h*fit/100/grid))*grid;
      return {id,x,y,w,h,name:b.name,title:b.title,approximate:!raster};
    });
    return {width,height,grid,exact:exact&&!panels.some(p=>p.approximate),panels,dock:(typeof entry.dockEnabled==='boolean'?entry.dockEnabled:entry.layout?Boolean(entry.layout.dock):primary&&settings.dockEnabled!==false)?(entry.dockPosition||settings.dockPosition||'bottom'):null};
  }
  // Compare exact monitor identities, never match by position or resolution.
  const layoutMap=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  function presetZones(settings, displayId, geometry, profileOnly=false){
    const local=layoutMap(settings?.displayLayoutSettings?.[String(displayId)]);
    const profile=profileOnly?local:{...settings,...local};
    const enabled=profile.windowZoneEnabled;
    if(typeof enabled!=='boolean')return null;
    if(!enabled)return {enabled:false,edge:false,rect:{x:0,y:0,width:geometry.width,height:geometry.height}};
    const raw=profile.windowZoneMargins;
    const sides=['left','top','right','bottom'];
    if(!raw||!sides.every(k=>raw[k]!=null&&Number.isFinite(Number(raw[k]))))return {enabled:true,edge:profile.edgeZoneEnabled};
    const unit=profile.windowZoneUnit==='raster'?'raster':profile.windowZoneUnit==='percent'?'percent':null;
    const margins=Object.fromEntries(sides.map(k=>[k,clamp(numeric(raw[k],0),0,45)]));
    if(!unit)return {enabled:true,edge:profile.edgeZoneEnabled,margins};
    const {width,height,grid}=geometry;
    const cells=k=>unit==='raster'?Math.round(margins[k]):clamp(Math.round(margins[k]*(k==='left'||k==='right'?width:height)/100/grid),0,45);
    const x=cells('left')*grid,y=cells('top')*grid;
    const w=Math.floor(width/grid)*grid-x-cells('right')*grid,h=Math.floor(height/grid)*grid-y-cells('bottom')*grid;
    return {enabled:true,edge:profile.edgeZoneEnabled,margins,unit,approximate:unit==='percent'||!geometry.exact,invalid:w<grid*2||h<grid*2,rect:{x,y,width:Math.max(grid*2,w),height:Math.max(grid*2,h)}};
  }
  function comparePresetPanels(saved,working){
    if(!saved||!working)return null;
    const a=new Map(saved.panels.map(p=>[p.id,p])),b=new Map(working.panels.map(p=>[p.id,p]));
    const missing=[...a.values()].filter(p=>!b.has(p.id));
    const additional=[...b.values()].filter(p=>!a.has(p.id));
    // Compare renderer pixel rectangles only when both geometries and viewports match.
    const comparable=saved.exact&&working.exact&&saved.width===working.width&&saved.height===working.height;
    const changed=comparable?[...a.values()].filter(p=>b.has(p.id)&&['x','y','w','h'].some(k=>Math.abs(p[k]-b.get(p.id)[k])>1e-6)):[];
    return {missing,additional,changed,comparable,dockChanged:saved.dock!==working.dock};
  }
  function presetForDisplays(preset, state) {
    if (!preset?.displayLayouts) return preset;
    const match = state.bootstrap?.presetDisplaySources?.find(p => p.name === preset.name && p.createdAt === preset.createdAt);
    if (!match) return preset;
    const displayLayouts = { ...preset.displayLayouts };
    const profiles = { ...preset.settings?.displayLayoutSettings };
    for (const [id, source] of Object.entries(match.sources)) {
      if (!displayLayouts[source] || displayLayouts[id]) continue;
      displayLayouts[id] = displayLayouts[source];
      delete displayLayouts[source];
      if (profiles[source]) profiles[id] = profiles[source];
    }
    return { ...preset, displayLayouts, settings: { ...preset.settings, displayLayoutSettings: profiles } };
  }
  function presetOverview({preset,state,workspace,currentGrid,isPanelKnown}){
    preset=presetForDisplays(preset,state);
    if(!preset)return [];
    const connected=new Map((state.displays||[]).filter(d=>d?.id!=null).map(d=>[String(d.id),d]));
    const currentId=String(state.displayId);
    if(state.displayId!=null&&!connected.has(currentId))connected.set(currentId,{id:state.displayId,index:state.displayIndex,primary:state.primary,bounds:workspace});
    const primaryId=[...connected].find(([,d])=>d.primary)?.[0];
    const savedMap=preset.displayLayouts&&typeof preset.displayLayouts==='object'?layoutMap(preset.displayLayouts):primaryId!=null?{[primaryId]:preset.layout}:{};
    const workMap=layoutMap(state.settings?.displayLayouts);
    const ids=new Set([...connected.keys(),...Object.keys(savedMap),...Object.keys(workMap)]);
    const validSize=v=>Number(v?.width)>0&&Number(v?.height)>0&&Number.isFinite(Number(v.width))&&Number.isFinite(Number(v.height));
    const validViewport=v=>validSize(v)&&Number(v.grid)>0&&Number.isFinite(Number(v.grid));
    return [...ids].map(id=>{
      const d=connected.get(id),local=id===currentId,primary=d?Boolean(d.primary):false;
      // BOCKIS cancels Electron's DPI zoom (1 / scaleFactor). Saved viewport
      // dimensions and grid positions are renderer pixels, not Windows DIP.
      const logical=d?.bounds||d?.size;
      const scale=Number(d?.scaleFactor);
      const remoteSize=validSize(d?.physicalSize)?d.physicalSize:validSize(logical)&&Number.isFinite(scale)&&scale>0
        ? {width:Math.round(logical.width*scale),height:Math.round(logical.height*scale)} : logical;
      const currentSize=local?workspace:remoteSize;
      const savedEntry=savedMap[id];
      const workEntry=local?{layout:state.layout||{},desktopStage:state.desktopStage,desktopEnabled:state.desktopEnabled,pathCards:state.pathCards,dockEnabled:state.displayDockEnabled,dockPosition:state.displayDockSettings?.position,presetViewport:{...workspace,grid:currentGrid}}:workMap[id];
      function make(entry,settings,work){
        if(!entry)return null;
        // Offline legacy entries have no trustworthy fallback viewport.
        const fallback=validSize(currentSize)?currentSize:validViewport(entry.presetViewport)?entry.presetViewport:null;
        if(!fallback)return null;
        const effective=work&&!local?{displayLayoutSettings:settings?.displayLayoutSettings}:settings||{};
        const grid=local?currentGrid:numeric(effective.displayLayoutSettings?.[id]?.gridSize,numeric(effective.gridSize,32));
        const m=presetThumbnail({preset:{settings:effective,displayLayouts:{[id]:entry}},displayId:id,primary:primary||(!d&&entry.desktopEnabled===true),workspace:fallback,currentGrid:grid,isPanelKnown});
        if(m)m.zones=presetZones(effective,id,m,work&&!local);
        return m;
      }
      const saved=make(savedEntry,preset.settings,false),working=make(workEntry,state.settings,true);
      const vp=savedEntry?.presetViewport;
      return {id,index:d?.index,connected:Boolean(d),primary,local,saved,working,hasSaved:Boolean(savedEntry),hasWorking:Boolean(workEntry),currentSize:validSize(currentSize)?currentSize:null,
        sizeChanged:validSize(currentSize)&&validSize(vp)&&!monitor.sameViewport(vp,currentSize,scale),comparison:comparePresetPanels(saved,working)};
    });
  }
  function attachPresetOverview({host,select,state,workspaceRect,gridSize,panelDisplayTitle,isPanelKnown,translate,inline=false,getPreset}){
    const t=(key,fallback)=>translate(`settings.live.${key}`,fallback);
    const open=document.createElement('button');open.type='button';open.className='settings-preset-overview-open';open.textContent=t('presetAll','Alle Monitore & Vergleich');host.append(open);
    let dialog=null,observer=null,content=null,heading=null;
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
    const titleFor=p=>p.id==='desktop-preview'?t('desktop','Systemdesktop'):p.id.startsWith('path-preview:')?(p.name||t('file','Dateicontainer')):(p.title||panelDisplayTitle(p.id));
    const chosen=()=> getPreset ? getPreset() : (state.settings.presets||[]).find(p=>p.name===select.value);
    function draw(m,side,changed){
      const frame=el('section','settings-preset-compare-side');frame.append(el('h4','',side));
      if(!m)return frame;
      frame.append(el('p','',`${m.width} × ${m.height} · ${m.grid} px · ${m.panels.length} ${t('panels','Panels')} · ${m.exact?t('presetExact','Rastergeometrie'):t('presetGeometryApprox','Angenäherte Geometrie')}`));
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${m.width} ${m.height}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',side);
      function node(tag,attrs,text){const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n;}
      svg.append(node('rect',{width:m.width,height:m.height,fill:'var(--color_light_black,#080d12)'}));
      if(m.zones?.enabled&&m.zones.rect){const z=m.zones.rect;if(m.zones.edge)svg.append(node('rect',{width:m.width,height:m.height,fill:'#bba04b','fill-opacity':'.15'}));svg.append(node('rect',{...z,fill:'#52df87','fill-opacity':'.10',stroke:m.zones.invalid?'#ff8888':'#52df87','stroke-width':Math.max(1,m.width/700)}));}
      const font=Math.max(12,m.width/70),line=Math.max(1,m.width/900);
      // Draw a bounded grid without duplicate SVG pattern IDs in multiple miniatures.
      if(m.width/m.grid+m.height/m.grid<=400){let path='';for(let x=m.grid;x<m.width;x+=m.grid)path+=`M${x} 0V${m.height}`;for(let y=m.grid;y<m.height;y+=m.grid)path+=`M0 ${y}H${m.width}`;svg.append(node('path',{d:path,stroke:'currentColor','stroke-width':line,'stroke-opacity':'.14',fill:'none'}));}
      for(const b of m.panels){const label=titleFor(b),marked=changed.has(b.id);const g=node('g',{});g.append(node('title',{},label),node('rect',{x:b.x,y:b.y,width:b.w,height:b.h,fill:'var(--panel-bg,#15222a)',stroke:marked?'#ffbb77':'currentColor','stroke-width':marked?line*2:line}));if(b.w>font*3&&b.h>font*2)g.append(node('text',{x:b.x+font*.4,y:b.y+font*1.25,fill:'currentColor','font-size':font},label.slice(0,Math.max(1,Math.floor(b.w/(font*.65))-1))));svg.append(g);}
      if(m.dock){const w=Math.min(m.width*.45,m.grid*18),h=Math.min(m.grid*2,m.height*.15);svg.append(node('rect',{x:(m.width-w)/2,y:m.dock==='top'?0:m.height-h,width:w,height:h,fill:'var(--panel-bg,#15222a)',stroke:'currentColor'}));}
      frame.append(svg);
      const z=m.zones;
      if(!z)frame.append(el('p','',t('presetZonesUnknown','Zoneninformationen nicht verfügbar.')));
      else if(!z.enabled)frame.append(el('p','',t('presetZonesOff','Skalierzone deaktiviert.')));
      else {let note=t('presetZonesOn','Skalierzone aktiv')+' · '+(z.edge===true?t('presetEdgeOn','Randzone aktiv'):z.edge===false?t('presetEdgeOff','Randzone aus'):t('presetZonesUnknown','Zoneninformationen nicht verfügbar.'));if(z.margins)note+=` · ${t('presetSides','L/O/R/U')}: ${['left','top','right','bottom'].map(k=>z.margins[k]).join(' / ')} ${z.unit==='percent'?'%':z.unit==='raster'?t('presetCells','Zellen'):''}`;if(z.approximate)note+=' · '+t('presetZoneApprox','Zonenvorschau angenähert');if(z.invalid)note+=' · '+t('presetZoneInvalid','Ungültige Zonengröße');frame.append(el('p',z.invalid?'settings-preset-warning':'',note));}
      frame.append(el('p','',`${t('presetDock','Dock (symbolisch)')}: ${m.dock==='top'?t('presetTop','Oben'):m.dock?t('presetBottom','Unten'):t('presetOff','Aus')}`));
      return frame;
    }
    function refresh(){
      const preset=chosen();open.disabled=!preset;
      if(!dialog)return;if(!preset){close();return;}
      heading.textContent=`${t('presetAll','Alle Monitore & Vergleich')} – ${preset.name}`;
      content.replaceChildren();
      const rows=presetOverview({preset,state,workspace:workspaceRect(),currentGrid:gridSize(),isPanelKnown});
      for(const row of rows){
        const card=el('article','settings-preset-compare-card');card.dataset.displayId=row.id;
        const name=row.connected?`${t('presetMonitor','Monitor')} ${Number.isFinite(row.index)?row.index+1:row.id}`:`${t('presetOffline','Nicht angeschlossener Monitor')} ${row.id}`;
        card.append(el('h3','',`${name}${row.primary?' · '+t('presetPrimary','Hauptmonitor'):''} · ID ${row.id}`));
        if(row.currentSize)card.append(el('p','',`${t('presetCurrentSize','Aktuelle logische Fläche')}: ${row.currentSize.width} × ${row.currentSize.height}`));
        if(row.sizeChanged)card.append(el('p','settings-preset-warning',t('presetSizeChanged','Gespeicherte Fläche weicht von der aktuellen ab. Positionen vor dem Laden prüfen.')));
        const c=row.comparison,columns=el('div','settings-preset-compare-columns');
        const left=draw(row.saved,t('presetOriginal','Original-Preset'),new Set([...(c?.missing||[]),...(c?.changed||[])].map(p=>p.id)));
        const right=draw(row.working,row.local?t('presetWorkLive','Arbeitslayout – aktuell'):t('presetWorkStored','Arbeitslayout – zuletzt gespeichert'),new Set([...(c?.additional||[]),...(c?.changed||[])].map(p=>p.id)));
        if(!row.saved)left.append(el('p','',row.hasSaved?t('presetViewportUnknown','Keine verlässliche Bildschirmgröße gespeichert.'):t('presetNoMonitor','Für diesen Monitor ist kein Layout gespeichert.')));
        if(!row.working)right.append(el('p','',row.hasWorking?t('presetViewportUnknown','Keine verlässliche Bildschirmgröße gespeichert.'):t('presetNoWorking','Kein Arbeitslayout verfügbar.')));
        columns.append(left,right);card.append(columns);
        if(c){const summary=el('div','settings-preset-compare-summary');for(const [key,fallback,items] of [['presetMissing','Im Arbeitslayout fehlend',c.missing],['presetAdditional','Zusätzlich im Arbeitslayout',c.additional],['presetChanged','Position / Größe geändert',c.changed]]){if(key==='presetChanged'&&!c.comparable)continue;const line=el('p','',`${t(key,fallback)}: ${items.length}${items.length?' · '+items.map(titleFor).join(', '):''}`);if(items.length)line.className='settings-preset-warning';summary.append(line);}if(!c.comparable)summary.append(el('p','',t('presetCompareApprox','Geometrievergleich nicht verlässlich bei abweichenden oder angenäherten Bildschirmflächen.')));if(c.dockChanged)summary.append(el('p','settings-preset-warning',t('presetDockChanged','Dock-Einstellung abweichend.')));card.append(summary);}
        content.append(card);
      }
    }
    function close(){if(!dialog)return;const d=dialog;dialog=null;observer?.disconnect();observer=null;window.removeEventListener('pagehide',close);if(d.open)d.close();d.remove();document.dispatchEvent(new Event('edex:dialog-change'));if(open.isConnected)open.focus({preventScroll:true});}
    if(inline){
      const container=el('section','settings-preset-compare-inline');container.hidden=true;heading=el('h3','');content=el('div','settings-preset-compare-content');container.append(heading,el('p','',t('presetReadOnly','Nur Vorschau. Andere Monitore zeigen zuletzt gespeicherte Arbeitslayouts. Keine Einstellungen werden verändert.')),content);host.append(container);
      // Same comparison rendering, without opening a dialog or moving focus.
      const update=()=>{open.disabled=!chosen();if(!chosen()){container.hidden=true;dialog=null;content.replaceChildren();}else if(!container.hidden){dialog=container;refresh();}};
      open.addEventListener('click',()=>{container.hidden=!container.hidden;dialog=container.hidden?null:container;open.setAttribute('aria-expanded',String(!container.hidden));update();});
      update();return {refresh:update,dispose(){dialog=null;container.remove();}};
    }
    open.addEventListener('click',()=>{
      if(dialog||!chosen())return;
      dialog=el('dialog','edex-themed-dialog settings-preset-compare-dialog');heading=el('h2','');heading.id='settings-preset-compare-heading';dialog.setAttribute('aria-labelledby',heading.id);
      const header=el('header','settings-preset-compare-header'),back=el('button','',t('presetClose','Schließen'));back.type='button';back.addEventListener('click',close);header.append(heading,back);
      content=el('div','settings-preset-compare-content');dialog.append(header,el('p','',t('presetReadOnly','Nur Vorschau. Andere Monitore zeigen zuletzt gespeicherte Arbeitslayouts. Keine Einstellungen werden verändert.')),content);document.body.append(dialog);
      const opened=dialog;dialog.addEventListener('cancel',e=>{e.preventDefault();if(dialog===opened)close();});dialog.addEventListener('close',()=>{if(dialog===opened)close();});refresh();try{dialog.showModal();}catch(e){close();return;}back.focus();
      observer=new MutationObserver(()=>{if(!host.isConnected||!dialog?.isConnected)close();});observer.observe(document.body,{childList:true,subtree:true});window.addEventListener('pagehide',close);document.dispatchEvent(new Event('edex:dialog-change'));
    });
    refresh();return {refresh,dispose:close};
  }
  function attachPresetThumbnail({host,select,state,workspaceRect,gridSize,panelDisplayTitle,isPanelKnown,translate,inline=false,getPreset}){
    const t=(key,fallback)=>translate(`settings.live.${key}`,fallback);
    const section=document.createElement('section');section.className='settings-preset-thumbnail';
    const title=document.createElement('h3');title.textContent=t('presetTitle','Gespeichertes Layout – Vorschau');
    const info=document.createElement('p');info.setAttribute('role','status');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('role','img');svg.setAttribute('aria-label',title.textContent);
    section.append(title,info,svg);host.append(section);
    function node(tag,attrs,text){const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n;}
    function refresh(){
      const preset=getPreset ? getPreset() : (state.settings.presets||[]).find(p=>p.name===select.value);
      title.textContent = preset?.template ? preset.name : t('presetTitle','Gespeichertes Layout – Vorschau');
      svg.setAttribute('aria-label', title.textContent);
      const m=presetThumbnail({preset:presetForDisplays(preset,state),displayId:state.displayId,primary:state.primary,workspace:workspaceRect(),currentGrid:gridSize(),isPanelKnown});
      svg.replaceChildren();svg.style.display=m?'':'none';
      if(!m){info.textContent=preset?t('presetNoMonitor','Für diesen Monitor ist kein Layout gespeichert.'):t('presetChoose','Wähle ein Preset, um dessen Layout anzusehen.');return;}
      info.textContent=`${m.width} × ${m.height} · ${m.grid} px · ${m.panels.length} ${t('panels','Panels')} · ${m.exact?t('presetSaved','Gespeicherte Geometrie'):t('presetApprox','Älteres Preset: angenäherte Darstellung')}`;
      svg.setAttribute('viewBox',`0 0 ${m.width} ${m.height}`);svg.append(node('rect',{width:m.width,height:m.height,fill:'var(--color_light_black,#080d12)'}));
      const font=Math.max(12,m.width/70);
      for(const b of m.panels){const label=b.id==='desktop-preview'?t('desktop','Systemdesktop'):b.id.startsWith('path-preview:')?(b.name||t('file','Dateicontainer')):(b.title||panelDisplayTitle(b.id));
        const g=node('g',{});g.append(node('title',{},label),node('rect',{x:b.x,y:b.y,width:b.w,height:b.h,fill:'var(--panel-bg,#15222a)',stroke:'currentColor','stroke-width':Math.max(1,m.width/900)}));
        if(b.w>font*3&&b.h>font*2)g.append(node('text',{x:b.x+font*.4,y:b.y+font*1.25,fill:'currentColor','font-size':font},label.slice(0,Math.max(1,Math.floor(b.w/(font*.65))-1))));svg.append(g);
      }
      if(m.dock){const w=Math.min(m.width*.45,m.grid*18),h=Math.min(m.grid*2,m.height*.15);svg.append(node('rect',{x:(m.width-w)/2,y:m.dock==='top'?0:m.height-h,width:w,height:h,fill:'var(--panel-bg,#15222a)',stroke:'currentColor'}));}
    }
    const overview=attachPresetOverview({host:section,select,state,workspaceRect,gridSize,panelDisplayTitle,isPanelKnown,translate,inline,getPreset});
    function refreshAll(){refresh();overview.refresh();}
    refreshAll();return {refresh:refreshAll,dispose:overview.dispose};
  }
  return {model,attach,previewMode,comparisonRows,objectTarget,backgroundModel,drawWallpaper,zonePixels,zoneStep,attachZonePad,focusKind,focusPlan,drawFocus,edgePath,FOCUS_COLOR,overviewData,attachOverview,resetFields,changedPages,timedSession,projectDesktop,visualTransform,temporaryPanels,responsiveRule,presetThumbnail,attachPresetThumbnail,presetOverview,presetZones,comparePresetPanels};
});
