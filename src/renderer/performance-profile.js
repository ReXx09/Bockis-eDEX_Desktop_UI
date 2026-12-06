/* Shared defaults and validated per-monitor performance policy (no layout fields). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.edexPerformanceProfile=api;})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const defaults=Object.freeze({sensorMs:2000,telemetryFactor:1,globeFps:5,rainFps:7});
  const choices=Object.freeze({sensorMs:Object.freeze([2000,4000,6000,10000]),telemetryFactor:Object.freeze([1,2,3]),globeFps:Object.freeze([2,3,5]),rainFps:Object.freeze([3,5,7])});
  const modes=Object.freeze({standard:defaults,balanced:Object.freeze({sensorMs:4000,telemetryFactor:2,globeFps:3,rainFps:5}),eco:Object.freeze({sensorMs:6000,telemetryFactor:3,globeFps:2,rainFps:3})});
  const base=Object.freeze({net:12000,traffic:6000,cpu:5000,mem:5000,sys:12000,hw:30000,top:15000});
  function normalize(value){return Object.fromEntries(Object.keys(defaults).map(k=>[k,choices[k].includes(value?.[k])?value[k]:defaults[k]]));}
  function profiles(value){if(!value||typeof value!=='object'||Array.isArray(value))return {};return Object.fromEntries(Object.entries(value).filter(([id,v])=>/^-?\d{1,20}$/.test(id)&&v&&typeof v==='object'&&!Array.isArray(v)).slice(0,256).map(([id,v])=>[id,normalize(v)]));}
  function effective(settings,id){return normalize(settings?.displayPerformanceProfiles?.[String(id)]);}
  function intervals(value){const p=normalize(value);return {...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,v*p.telemetryFactor])),sensor:p.sensorMs,globe:1000/p.globeFps,rain:p.rainFps===7?140:1000/p.rainFps};}
  function update(settings,id,value){if(!/^-?\d{1,20}$/.test(String(id)))throw Error('Invalid display ID');const next=profiles(settings?.displayPerformanceProfiles);if(!Object.hasOwn(next,String(id))&&Object.keys(next).length>=256)throw Error('Too many display profiles');next[String(id)]=normalize(value);return next;}
  return {defaults,choices,modes,normalize,profiles,effective,intervals,update};
});
