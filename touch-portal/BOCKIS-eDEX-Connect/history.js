"use strict";
const keys=['cpu.temperature','gpu.temperature','cpu.load','gpu.load','ram.load','vram.load','network.download','network.upload'];
const windowMs=120000;
function createHistory(){let rows=[],identity;return {push(values,now=Date.now(),source=''){if(identity!==source){rows=[];identity=source;}const ready=values.status==='ready';const stamp=ready?values.sampleAt:null;const previous=rows.at(-1);if(previous&&now<=previous.time)return rows;if(previous&&stamp&&previous.stamp===stamp)return rows;const readings=Object.fromEntries(keys.map(k=>{const v=values[k];return [k,ready&&((typeof v==='number')||(typeof v==='string'&&v.trim()!==''))&&Number.isFinite(Number(v))?Number(v):null];}));rows=[...rows,{time:now,stamp,readings}];rows=rows.filter(r=>r.time>=now-windowMs).slice(-121);return rows;}};}
module.exports={keys,windowMs,createHistory};
