'use strict';
const groups = {cpu:{name:'',load:'%',temperature:'°C',clock:'MHz',power:'W',fan:'RPM'},gpu:{name:'',load:'%',temperature:'°C',clock:'MHz',power:'W',fan:'RPM'},board:{temperature:'°C'},ram:{load:'%',clock:'MHz',used:'GB',total:'GB'},vram:{load:'%',clock:'MHz',used:'GB',total:'GB'},network:{name:'',upload:'MiB/s',download:'MiB/s'}};
const fields = Object.entries(groups).flatMap(([group, metrics]) => Object.entries(metrics).map(([key,unit])=>({group,key,unit,id:`${group}.${key}`})));
function states(data, gpuId = '') {
  const chosen = data?.gpus?.find(g=>g.id===gpuId);
  if (gpuId && !chosen && data) data = {...data,gpu:null,vram:null};
  if (chosen) data = {...data,gpu:chosen.gpu,vram:chosen.vram};
  const result = {status:data?.state || 'offline',sampleAt:data?.sampleAt || 'N/V'};
  for(const {group,key,unit,id} of fields){
    let value = data?.state==='ready' ? data?.[group]?.[key] : null;
    if (group==='network' && unit && Number.isFinite(value)) value /= 1024**2;
    result[id] = Number.isFinite(value) ? String(Math.round(value*100)/100) : typeof value==='string' && value ? value : 'N/V';
  }
  result.drives = data?.drives?.map(d=>`${d.name}: ${Number.isFinite(d.load)?Math.round(d.load)+'%':'N/V'}`).join(' | ') || 'N/V';
  result.storage = data?.storage?.map(d=>`${d.name}: ${Number.isFinite(d.temperature)?d.temperature+' °C':'N/V'}`).join(' | ') || 'N/V';
  result.gpus = data?.gpus?.map(g=>`${g.gpu.name}: ${g.id}`).join(' | ') || 'N/V';
  return result;
}
module.exports = { fields, states };
