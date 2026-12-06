'use strict';
// Only app-owned Electron metrics and already collected helper counters. No process enumeration or new sensor request.
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function snapshot(metrics,hw,connect,now=Date.now()){
  const processes=(Array.isArray(metrics)?metrics:[]).map(r=>({pid:number(r.pid),type:String(r.type||'Unknown'),cpu:number(r.cpu?.percentCPUUsage),ramMiB:number(r.memory?.workingSetSize)===null?null:r.memory.workingSetSize/1024}));
  const sum=key=>processes.length&&processes.every(r=>r[key]!==null)?processes.reduce((n,r)=>n+r[key],0):null;
  return {sampleAt:now,processes,cpuTotal:sum('cpu'),ramTotalMiB:sum('ramMiB'),hardware:{pid:number(hw?.pid),requests:number(hw?.requests),cacheHits:number(hw?.cacheHits),coalesced:number(hw?.coalesced),elevated:typeof hw?.lastSample?.elevated==='boolean'?hw.lastSample.elevated:null,pawnIoService:typeof hw?.lastSample?.pawnIoService==='string'?hw.lastSample.pawnIoService:null},connect:{enabled:Boolean(connect),successes:number(connect?.successes),failures:number(connect?.failures)}};
}
module.exports={snapshot};
