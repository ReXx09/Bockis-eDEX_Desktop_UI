(function () {
  'use strict';
  const intersects = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  function regions(ws, central, g, edge, protectedZone=true) {
    const W=Math.floor(ws.width/g)*g, H=Math.floor(ws.height/g)*g;
    if (!protectedZone) return [{zone:'workspace',side:'workspace',x:0,y:0,w:W,h:H}];
    const l=Math.max(0,Math.min(W,Math.ceil(central.x/g)*g));
    const t=Math.max(0,Math.min(H,Math.ceil(central.y/g)*g));
    const r=Math.max(l,Math.min(W,Math.floor((central.x+central.width)/g)*g));
    const b=Math.max(t,Math.min(H,Math.floor((central.y+central.height)/g)*g));
    const all=[{zone:'workspace',side:'workspace',x:l,y:t,w:r-l,h:b-t}];
    if(edge) all.push(
      {zone:'edge',side:'left',x:0,y:0,w:l,h:H},
      {zone:'edge',side:'right',x:r,y:0,w:W-r,h:H},
      {zone:'edge',side:'top',x:0,y:0,w:W,h:t},
      {zone:'edge',side:'bottom',x:0,y:b,w:W,h:H-b});
    return all.filter(a=>a.w>=2*g&&a.h>=2*g);
  }
  function plan({ws,central,g,edge,protectedZone=true,size,min={w:2*g,h:2*g},fit=false,compact=false,occupied=[],sizes={}}) {
    if(!Number.isFinite(g)||g<=0) return [];
    const result=[];
    const minW=Math.ceil(min.w/g)*g, minH=Math.ceil(min.h/g)*g;
    for(const region of regions(ws,central,g,edge,protectedZone)) {
      const preferred=sizes[region.side]||size;
      const wantedW=Math.max(minW,Math.round(preferred.w/g)*g), wantedH=Math.max(minH,Math.round(preferred.h/g)*g);
      const w=fit?Math.min(wantedW,region.w):wantedW, h=fit?Math.min(wantedH,region.h):wantedH;
      if(w<minW||h<minH||w>region.w||h>region.h) continue;
      const adaptive=fit&&compact;
      for(let y=region.y;y+(adaptive?minH:h)<=region.y+region.h;y+=g) for(let x=region.x;x+(adaptive?minW:w)<=region.x+region.w;x+=g) {
        const candidate={x,y,w,h,zone:region.zone,side:region.side};
        if(adaptive) {
          const limitW=Math.min(w,region.x+region.w-x), limitH=Math.min(h,region.y+region.h-y);
          let width=limitW,best=null;
          const stops=occupied.filter(a=>intersects(a,{x,y,w:limitW,h:limitH}))
            .map(a=>({h:Math.max(0,Math.floor((a.y-y)/g)*g),w:Math.max(0,Math.floor((a.x-x)/g)*g)}))
            .sort((a,b)=>a.h-b.h);
          const consider=height=>{
            if(width>=minW&&height>=minH&&(!best||width*height>best.w*best.h))best={...candidate,w:width,h:height};
          };
          // Only obstacle boundaries can change the best width. No need to scan every row.
          for(const stop of stops){consider(stop.h);width=Math.min(width,stop.w);if(width<minW)break;}
          consider(limitH);
          if(best)result.push(best);
        } else if(!occupied.some(a=>intersects(a,candidate))) result.push(candidate);
      }
    }
    return result;
  }
  function targetAt(candidates,x,y,g,side) {
    const gx=Math.floor(x/g)*g,gy=Math.floor(y/g)*g;
    return candidates.find(a=>a.x===gx&&a.y===gy&&(!side||a.side===side))||null;
  }
  // Physical occupancy is independent of panel size and legal start anchors.
  function freeCells(areas,occupied,g,side='') {
    if(!Number.isFinite(g)||g<=0)return [];
    const cells=new Map();
    for(const a of areas) {
      if(side&&a.side!==side)continue;
      for(let y=a.y;y+g<=a.y+a.h;y+=g)for(let x=a.x;x+g<=a.x+a.w;x+=g) {
        const key=`${x},${y}`,cell={x,y,w:g,h:g,zone:a.zone};
        if(!cells.has(key)&&!occupied.some(o=>intersects(o,cell)))cells.set(key,cell);
      }
    }
    return [...cells.values()];
  }
  const sides=['workspace','left','right','top','bottom'];
  function sideOf(rect, zone, areas, preferredSide) {
    const fits=areas.filter(a=>a.zone===zone&&rect.x>=a.x&&rect.y>=a.y&&rect.x+rect.w<=a.x+a.w&&rect.y+rect.h<=a.y+a.h);
    return fits.find(a=>a.side===preferredSide)?.side || fits[0]?.side || null;
  }
  function zoneSizes(value,g) {
    const out={};
    for(const side of sides) {
      const v=value?.[side];
      if(v&&Number.isSafeInteger(v.w)&&Number.isSafeInteger(v.h)&&v.w>=2&&v.h>=2&&v.w<=4096&&v.h<=4096) out[side]={w:v.w*g,h:v.h*g};
    }
    return out;
  }
  function rememberSizes(value,g,oldSide,oldRect,target) {
    const out=Object.fromEntries(Object.entries(zoneSizes(value,g)).map(([k,v])=>[k,{w:v.w/g,h:v.h/g}]));
    const remember=(side,rect)=>{if(sides.includes(side))out[side]={w:Math.round(rect.w/g),h:Math.round(rect.h/g)};};
    remember(oldSide,oldRect);remember(target.side,target);return out;
  }
  function dragTargetAt(candidates,areas,x,y,g,grip={x:0,y:0}) {
    // Select the region under the pointer; keep the relative grab position even after auto-fit.
    for(const a of areas) {
      if(x<a.x||y<a.y||x>=a.x+a.w||y>=a.y+a.h)continue;
      const matches=candidates.filter(c=>{
        if(c.side!==a.side)return false;
        const gx=Math.max(a.x,Math.min(a.x+a.w-c.w,Math.round((x-grip.x*c.w)/g)*g));
        const gy=Math.max(a.y,Math.min(a.y+a.h-c.h,Math.round((y-grip.y*c.h)/g)*g));
        return c.x===gx&&c.y===gy;
      });
      if(matches.length)return matches.reduce((best,c)=>c.w*c.h>best.w*best.h?c:best);
    }
    return null;
  }
  function previewAt(areas,x,y,g,size,min,fit,grip={x:0,y:0},side='',sizes={}) {
    const a=areas.find(r=>(!side||r.side===side)&&x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h);
    if(!a)return null;
    size=sizes[a.side]||size;
    const wantedW=Math.max(Math.ceil(min.w/g)*g,Math.round(size.w/g)*g),wantedH=Math.max(Math.ceil(min.h/g)*g,Math.round(size.h/g)*g);
    const w=fit?Math.max(Math.ceil(min.w/g)*g,Math.min(wantedW,a.w)):wantedW;
    const h=fit?Math.max(Math.ceil(min.h/g)*g,Math.min(wantedH,a.h)):wantedH;
    return {x:Math.max(a.x,Math.min(Math.max(a.x,a.x+a.w-w),Math.round((x-grip.x*w)/g)*g)),y:Math.max(a.y,Math.min(Math.max(a.y,a.y+a.h-h),Math.round((y-grip.y*h)/g)*g)),w,h,zone:a.zone,side:a.side};
  }
  function inputSpan(value,fallback,g,min,extent) {
    const cells=typeof value==='string'&&!value.trim()?NaN:Number(value);
    const lower=Math.ceil(min/g), upper=Math.max(lower,Math.floor(extent/g));
    return Math.max(lower,Math.min(upper,Number.isFinite(cells)?Math.round(cells):Math.round(fallback/g)))*g;
  }
  function canPlace(rect,zone,areas,occupied,min={w:0,h:0}) {
    return rect.w>=min.w&&rect.h>=min.h&&Boolean(sideOf(rect,zone,areas))&&!occupied.some(a=>intersects(a,rect));
  }
  function nearestMonitorTarget(candidates, workspace, point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    const clamp = value => Math.max(0, Math.min(1, value));
    const x = clamp(point.x) * workspace.width;
    const y = clamp(point.y) * workspace.height;
    const distance = item => Math.hypot(item.x - x, item.y - y);
    return candidates.reduce((best, item) => !best || distance(item) < distance(best) ? item : best, null);
  }
  const api={nearestMonitorTarget,regions,plan,freeCells,targetAt,intersects,sideOf,zoneSizes,rememberSizes,dragTargetAt,previewAt,inputSpan,canPlace};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; else window.edexLiveGrid=api;
})();
