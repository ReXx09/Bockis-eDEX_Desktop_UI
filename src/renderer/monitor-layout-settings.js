(function () {
  'use strict';
  const keys = ['gridSize','layoutMode','windowZoneEnabled','edgeZoneEnabled','windowZoneMargins','windowZoneUnit','liveGridOnDrag','liveGridOpacity','liveGridCompact'];
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o || {},k);
  function pick(value) {
    const out = {};
    if (!value || typeof value !== 'object') return out;
    for (const k of keys) if (own(value,k)) {
      const v = value[k];
      if (k === 'gridSize' && (typeof v === 'number' || typeof v === 'string' && v.trim()) && Number.isFinite(Number(v))) out[k] = Math.max(12,Math.min(96,Math.round(Number(v))));
      else if (k === 'layoutMode' && ['2k','4k'].includes(v)) out[k]=v;
      else if (k === 'windowZoneUnit' && ['percent','raster'].includes(v)) out[k]=v;
      else if (k === 'liveGridOpacity' && typeof v === 'number' && Number.isFinite(v)) out[k]=Math.max(15,Math.min(80,Math.round(v)));
      else if (['windowZoneEnabled','edgeZoneEnabled','liveGridOnDrag','liveGridCompact'].includes(k) && typeof v === 'boolean') out[k]=v;
      else if (k === 'windowZoneMargins' && v && typeof v === 'object') out[k]=Object.fromEntries(['left','top','right','bottom'].map(side=>[side,Math.max(0,Math.min(45,Number(v[side])||0))]));
    }
    return out;
  }
  function profiles(value) {
    return Object.fromEntries(Object.entries(value || {}).filter(([id,v])=>/^-?\d+$/.test(id)&&v&&typeof v==='object').slice(0,256).map(([id,v])=>[id,pick(v)]));
  }
  // Fractional Windows scaling rounds the Electron display size and CSS
  // viewport independently. Their physical dimensions can differ by one pixel.
  function sameViewport(a, b, scaleFactor) {
    const tolerance = Number.isFinite(scaleFactor) && !Number.isInteger(scaleFactor) ? 1 : 0;
    return ['width', 'height'].every(key => {
      const first = Number(a?.[key]), second = Number(b?.[key]);
      return first > 0 && second > 0 && Math.abs(first - second) <= tolerance;
    });
  }
  function effective(settings,id) {
    const out={...settings,...pick(settings?.displayLayoutSettings?.[String(id)])};
    if(out.windowZoneEnabled===false) out.edgeZoneEnabled=false;
    return out;
  }
  function scopedPatch(settings,patch,ids) {
    const result={...patch}; const local=pick(patch);
    for(const k of keys) delete result[k];
    delete result.displayLayoutSettings;
    if(Object.keys(local).length) {
      const next=profiles(settings.displayLayoutSettings);
      for(const id of ids) next[String(id)] = pick({...effective(settings,id),...local});
      result.displayLayoutSettings=next;
    }
    return result;
  }
  function edgeAvailable(settings) {return settings?.windowZoneEnabled!==false&&settings?.edgeZoneEnabled!==false;}
  function normalizeBox(box,settings) {
    if(!box||typeof box!=='object'||box.zone!=='edge'||edgeAvailable(settings))return box;
    const old={}; for(const k of ['x','y','w','h','gx','gy','gw','gh']) if(Number.isFinite(box[k]))old[k]=box[k];
    return {...box,zone:'workspace',previousEdgePosition:box.previousEdgePosition||old};
  }
  function normalizeLayout(layout,settings) {
    if(!layout||typeof layout!=='object'||edgeAvailable(settings))return layout;
    return Object.fromEntries(Object.entries(layout).map(([id,box])=>[id,normalizeBox(box,settings)]));
  }
  function restoreEdgePositions(layout,settings) {
    if (!edgeAvailable(settings)) return layout;
    return Object.fromEntries(Object.entries(layout||{}).map(([id,box])=>{
      if(box?.zone!=='workspace'||!box.previousEdgePosition) return [id,box];
      const restored={...box,zone:'edge'};
      for(const k of ['x','y','w','h','gx','gy','gw','gh']) if(Number.isFinite(box.previousEdgePosition[k])) restored[k]=box.previousEdgePosition[k];
      delete restored.previousEdgePosition;
      return [id,restored];
    }));
  }
  function normalizeSavedLayouts(layouts,settings) {
    return Object.fromEntries(Object.entries(layouts||{}).map(([id,entry])=>[id,entry?.layout?{...entry,layout:normalizeLayout(entry.layout,effective(settings,id))}:entry]));
  }
  const api={keys,pick,profiles,effective,sameViewport,scopedPatch,edgeAvailable,normalizeBox,normalizeLayout,normalizeSavedLayouts,restoreEdgePositions};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.edexMonitorLayout=api;
})();
