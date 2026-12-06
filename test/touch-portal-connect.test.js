'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {createConnect}=require('../lib/touch-portal-connect');
const {fetchHardware}=require('../touch-portal/BOCKIS-eDEX-Connect/plugin');
const {states}=require('../touch-portal/BOCKIS-eDEX-Connect/metrics');
const fs=require('node:fs');const path=require('node:path');
const sensor=(id,name,value)=>({id,sensorName:name,value,sensorType:'Temperature',rootHardwareType:'Cpu',rootHardwareId:'cpu0',rootHardwareName:'Test CPU'});
test('Connect authenticates and uses saved manual mappings with shared sampling',async()=>{
 let calls=0;const bridge=createConnect({port:0,getSnapshot:async()=>{calls++;return {state:'ready',sampleAt:'2026-11-30',sensors:[sensor('auto','CPU Package',45),sensor('manual','Core #1',62)]}},getSettings:()=>({hardwareDashboard:{sensorMappings:{'cpu.temperature':'manual'}}})});
 const port=await bridge.start();try{
 const url=`http://127.0.0.1:${port}/v1/hardware`;
 assert.equal((await fetch(url)).status,401);assert.equal(calls,0);
 assert.equal((await fetch(url,{headers:{Authorization:`Bearer ${bridge.token}`,Origin:'https://example.com'}})).status,401);
 assert.equal((await fetch(url,{method:'POST',headers:{Authorization:`Bearer ${bridge.token}`}})).status,404);
 const [a,b]=await Promise.all([fetchHardware(bridge.token,port),fetchHardware(bridge.token,port)]);assert.equal(calls,1);assert.equal(a.cpu.temperature,62);assert.deepEqual(a,b);assert.equal(states(a)['cpu.temperature'],'62');
 }finally{await bridge.stop()}
});
test('offline clears values; zero remains valid; GPU selection is strict',()=>{
 assert.equal(states()['cpu.load'],'N/V');assert.equal(states({state:'ready',cpu:{load:0}})['cpu.load'],'0');assert.equal(states({state:'ready',gpu:{load:12},gpus:[]},'missing')['gpu.load'],'N/V');assert.equal(states({state:'ready',network:{upload:1048576}})['network.upload'],'1');
});
test('all plugin states have matching declared IDs',()=>{
 const entry=JSON.parse(fs.readFileSync(path.join(__dirname,'../touch-portal/BOCKIS-eDEX-Connect/entry.tp'),'utf8'));assert.deepEqual(entry.categories[0].states.map(s=>s.id).sort(),Object.keys({...states(),diagnostic:"waiting","visual.status":"","visual.refresh":"",...require('../touch-portal/BOCKIS-eDEX-Connect/visuals').visualStates(states())}).map(k=>`${entry.id}.${k}`).sort());
});

test('Connect preferences persist opt-in and token, reject corrupt records',()=>{
 const os=require('node:os');const {loadConnectPreferences,saveConnectPreferences}=require('../lib/connect-preferences');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-connect-'));
 try { const a=loadConnectPreferences(dir);assert.equal(a.enabled,false);assert.match(a.token,/^[a-f0-9]{64}$/);saveConnectPreferences(dir,{...a,enabled:true});assert.deepEqual(loadConnectPreferences(dir),{...a,enabled:true});fs.writeFileSync(path.join(dir,'connect-private.json'),'{}');assert.throws(()=>loadConnectPreferences(dir)); } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('mock Touch Portal pairs and receives authenticated live text and custom PNG, with local preview',async()=>{
 const net=require('node:net');const os=require('node:os');const readline=require('node:readline');const {run}=require('../touch-portal/BOCKIS-eDEX-Connect/plugin');
 const customLayout=[{x:0,y:0,w:4,h:3,type:'number',metric:'cpu.temperature'}];
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-preview-'));const bridge=createConnect({port:0,getSettings:()=>({hardwareDashboard:{overviewTemplate:'custom',customLayout}}),getSnapshot:async()=>({state:'ready',sampleAt:new Date().toISOString(),sensors:[sensor('cpu','CPU Package',45)]})});
 const hardwarePort=await bridge.start();const received=new Map();let pair;let client;let stop;const tp=net.createServer(s=>{client=s;const lines=readline.createInterface({input:s});lines.on('line',line=>{const m=JSON.parse(line);if(m.type==='pair'){pair=m;s.write(JSON.stringify({type:'info',settings:[{Token:bridge.token},{'Save local preview':'on'},{'Interval (ms)':'1000'}]})+'\n');}if(m.type==='stateUpdate')received.set(m.id,m.value);});});
 await new Promise(resolve=>tp.listen(0,'127.0.0.1',resolve));
 try{stop=run({tpPort:tp.address().port,hardwarePort,logger:()=>{},previewDir:dir});const prefix='com.bockis.edex.connect.';const end=Date.now()+5000;while(!received.has(prefix+'visual.refresh')&&Date.now()<end)await new Promise(r=>setTimeout(r,25));assert.equal(pair.id,'com.bockis.edex.connect');assert.equal(received.get(prefix+'diagnostic'),'OK');assert.equal(received.get(prefix+'cpu.temperature'),'45');assert.match(received.get(prefix+'visual.status'),/^800x800 PNG/);assert.match(received.get(prefix+'visual.refresh'),/^\d+$/);const image=Buffer.from(received.get(prefix+'visual.overview'),'base64');assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.deepEqual(fs.readFileSync(path.join(dir,'overview-preview.png')),image);const visual=require('../touch-portal/BOCKIS-eDEX-Connect/visuals');const v=Object.fromEntries([...received].filter(([key])=>key.startsWith(prefix)&&!key.startsWith(prefix+'visual.')).map(([key,value])=>[key.slice(prefix.length),value]));assert.equal(received.get(prefix+'visual.overview'),visual.drawOverview(v,'cyan',{},'custom',true,customLayout));assert.equal(bridge.status().successes,1);assert.equal(bridge.status().sensorState,'ready');
 // Change credentials in a real protocol settings message, assert stale measurements clear.
 client.write(JSON.stringify({type:'settings',values:[{Token:'wrong'}]})+'\n');const deadline=Date.now()+5000;while(received.get(prefix+'diagnostic')!=='HTTP 401'&&Date.now()<deadline)await new Promise(r=>setTimeout(r,25));assert.equal(received.get(prefix+'diagnostic'),'HTTP 401');assert.equal(received.get(prefix+'cpu.temperature'),'N/V');assert.equal(bridge.status().unauthorized,1);
 }finally{stop?.();client?.destroy();await new Promise(r=>tp.close(r));await bridge.stop();fs.rmSync(dir,{recursive:true,force:true});}
});
