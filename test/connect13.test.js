'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const p='../touch-portal/BOCKIS-eDEX-Connect/';
const settings=require(p+'settings'),{drawOverview}=require(p+'visuals'),{validOverviewPng,fetchHardware,run}=require(p+'plugin');
const {makeExport,normalizeRequest}=require('../lib/overview-export'),{createConnect}=require('../lib/touch-portal-connect');
const {buildModel}=require('../src/panels/hardware-dashboard'),model=require('../src/panels/hardware-overview-model');
const entry=JSON.parse(fs.readFileSync(path.join(__dirname,p,'entry.tp')));
const datum={state:'ready',cpu:{temperature:31,load:7},gpu:{temperature:47},board:{temperature:35},drives:[{name:'C:',free:221,total:475,temperature:37}],overviewTemplate:'hud',themeAccent:'#98d3e2'};
test('Connect 13 native dropdowns use documented choices and defaults, nine slots and switch',()=>{
 assert.equal(entry.version,15);assert.equal(entry.api,10);
 for(const [name,choices] of Object.entries(settings.choices)){const field=entry.settings.find(s=>s.name===name);assert.equal(field.type,'choice',name);assert.deepEqual(field.choices,Object.keys(choices));assert.ok(field.choices.includes(field.default));assert.ok(field.tooltip.body);}
 assert.equal(entry.settings.find(s=>s.name==='Save local preview').type,'switch');
 assert.equal(entry.settings.find(s=>s.name==='Token').isPassword,true);
});
test('old and readable values normalize, invalid values do not persist, switch accepts both protocol representations',()=>{
 let c=settings.normalize({},[{Token:' example '},{'Overview template':'template'},{'Overview Center':'gpu.load'},{'Overview image format':'4:3 Tablet'},{'Save local preview':'on'},{'Interval (ms)':'100000'}]);
 assert.equal(c.token,'example');assert.equal(c.template,'auto');assert.equal(c.slots.Center,'gpu.load');assert.equal(c.interval,2000);assert.deepEqual(settings.size(c),[800,600]);assert.equal(c.savePreview,true);
 c=settings.normalize(c,[{'Overview Center':'Temperature C:'},{'Overview rendering':'Independent layout'},{'Save local preview':false},{'Visual accent':'#aa12cc'}]);assert.equal(c.slots.Center,'drive-temp:C:');assert.equal(c.mode,'independent');assert.equal(c.savePreview,false);assert.equal(c.accent,'#aa12cc');
 c=settings.normalize(c,[{'Overview Center':'invalid'},{'Overview image format':'Custom resolution'},{'Custom image width':'1601'},{'Custom image height':'720'}]);assert.equal(c.slots.Center,undefined);assert.deepEqual(settings.size(c),[800,720]);assert.equal(c.token,'example');
});
test('shared SVG mirror preserves classic HUD for every aspect; adaptive and independent are explicit',()=>{
 for(const [format,w,h] of [['square',800,800],['tablet',800,600],['portrait',450,800],['landscape',800,450],['custom',760,480]]){
  const spec=makeExport(datum,{mode:'mirror',format,width:w,height:h,template:'grid',slots:{Center:'cpu.load'}});assert.equal(spec.width,w);assert.equal(spec.height,h);assert.equal(spec.template,'hud');assert.match(spec.svg,/viewBox="0 0 800 450"/);assert.match(spec.svg,/31 C/);assert.match(spec.svg,/translate\(400 224\)/);assert.equal((spec.svg.match(/preserveAspectRatio=/g)||[]).length,1);
 }
 assert.match(makeExport(datum,{mode:'adaptive',format:'portrait'}).svg,/viewBox="0 0 450 800"/);
 const independent=makeExport(datum,{mode:'independent',template:'grid',slots:{Center:'drive-temp:C:'},accent:'#ff0000'});assert.match(independent.svg,/37 C/);assert.match(independent.svg,/GRID/);assert.match(independent.svg,/color:#ff0000/);
 assert.equal(normalizeRequest(null).mode,'mirror');assert.equal(normalizeRequest({width:99999}).width,800);
});
test('fallback keeps design independently of output size and checks PNG dimensions',()=>{
 const v=model.fromModel(datum,'ready');
 for(const [f,w,h] of [['tablet',800,600],['portrait',450,800],['square',800,800],['custom',760,480]]){const png=drawOverview(v,'cyan',{},'hud',f,undefined,'mirror',[w,h]);assert.ok(validOverviewPng(png,[w,h]));assert.ok(!validOverviewPng(png,[w+1,h]));}
 assert.equal(validOverviewPng('iVBORw0KGgo',[800,600]),false);
 assert.notEqual(drawOverview(v,'cyan',{},'hud','square'),drawOverview(v,'cyan',{},'hud','square',undefined,'adaptive'));
});
test('HWiNFO only fills missing native values; manual and unavailable readings remain respected; drives are explicitly mapped',()=>{
 const hwinfo={status:'ready',cpu:{value:31},board:{value:35},drives:{'C:':{value:37},'D:':{value:20},'Z:':{value:44},'E:':{value:999}}};
 const snapshot={state:'ready',sensors:[],drives:['C:','D:','E:'].map(name=>({name:name+'\\',totalBytes:100,freeBytes:10})),hwinfo};
 let m=buildModel(snapshot);assert.equal(m.cpu.temperature,31);assert.equal(m.cpu.temperatureSource,'HWiNFO');assert.equal(m.board.temperature,35);assert.deepEqual(m.storage.map(d=>d.temperature),[37,20]);assert.equal(m.drives[2].temperature,undefined);assert.equal(model.resolve(model.fromModel(m,'ready'),'Center',{Center:'drive-temp:C:'}).text,'37 C');
 const native={id:'cpu-temp',sensorType:'Temperature',sensorName:'CPU Package',rootHardwareType:'Cpu',rootHardwareId:'cpu',value:42};
 m=buildModel({...snapshot,sensors:[native]});assert.equal(m.cpu.temperature,42);assert.equal(m.cpu.temperatureSource,undefined);
 assert.equal(buildModel(snapshot,undefined,{'cpu.temperature':'old-manual'}).cpu.temperature,null);
 assert.equal(buildModel({...snapshot,hwinfo:{...hwinfo,status:'stale'}}).cpu.temperature,null);
 assert.equal(buildModel({...snapshot,state:'error'}).cpu.temperature,null);
 assert.equal(buildModel({...snapshot,hwinfo:{...hwinfo,cpu:{value:0}}}).cpu.temperature,0);
});
test('authenticated shared SVG request and fallback on raster failure',async()=>{
 const png=drawOverview({status:'ready','cpu.temperature':31},'cyan',{},'hud','tablet');let called=0,closed=false;
 const bridge=createConnect({port:0,getSnapshot:()=>({state:'ready',sensors:[],hwinfo:{status:'ready',cpu:{value:31},drives:{}}}),getSettings:()=>({}),rasterizer:{async render(spec){called++;assert.equal(spec.width,800);assert.equal(spec.height,600);assert.match(spec.svg,/31 C/);if(called>1)throw Error('test');return png;},close(){closed=true;}}});
 const port=await bridge.start();try{const q={format:'tablet',mode:'mirror'};await assert.rejects(fetchHardware('wrong',port,q),/HTTP 401/);assert.equal(called,0);const a=await fetchHardware(bridge.token,port,q);assert.equal(a.overviewRenderer,'shared-svg');assert.equal(a.overviewPng,png);assert.equal(a.cpu.temperature,31);const b=await fetchHardware(bridge.token,port,q);assert.equal(b.overviewRenderer,'fallback');assert.equal(b.overviewPng,undefined);assert.equal((await fetch(`http://127.0.0.1:${port}/v1/hardware?overview=invalid`,{headers:{Authorization:`Bearer ${bridge.token}`}})).status,400);}finally{await bridge.stop();}assert.equal(closed,true);
});
test('plugin uses the shared PNG bytes and sends same image to preview and Touch Portal',async()=>{
 const net=require('node:net'),readline=require('node:readline');const png=drawOverview({status:'ready','cpu.temperature':31},'amber',{},'hud','tablet');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-c13-'));const bridge=createConnect({port:0,getSettings:()=>({}),getSnapshot:()=>({state:'ready',sensors:[],hwinfo:{status:'ready',cpu:{value:31},drives:{}}}),rasterizer:{render:async spec=>{assert.equal(spec.width,800);assert.equal(spec.height,600);return png;},close(){}}});const hardwarePort=await bridge.start();let socket,stop;const messages=new Map();const tp=net.createServer(s=>{socket=s;readline.createInterface({input:s}).on('line',line=>{const msg=JSON.parse(line);if(msg.type==='pair')s.write(JSON.stringify({type:'info',settings:[{Token:bridge.token},{'Overview image format':'4:3 Tablet'},{'Save local preview':true}]})+'\n');if(msg.type==='stateUpdate')messages.set(msg.id,msg.value);});});await new Promise(r=>tp.listen(0,'127.0.0.1',r));
 try{stop=run({tpPort:tp.address().port,hardwarePort,logger:()=>{},previewDir:dir});const prefix=entry.id+'.',end=Date.now()+5000;while(!messages.has(prefix+'visual.refresh')&&Date.now()<end)await new Promise(r=>setTimeout(r,25));assert.equal(messages.get(prefix+'cpu.temperature'),'31');assert.equal(messages.get(prefix+'visual.overview'),png);assert.match(messages.get(prefix+'visual.status'),/shared-svg/);assert.deepEqual(fs.readFileSync(path.join(dir,'overview-preview.png')),Buffer.from(png,'base64'));}finally{stop?.();socket?.destroy();await new Promise(r=>tp.close(r));await bridge.stop();fs.rmSync(dir,{recursive:true,force:true});}
});

test('manual HWiNFO assignments survive normalization and never guess a missing or ambiguous sensor',()=>{
 const {normalize,patchMappings,mergeSetup}=require('../src/panels/hardware-dashboard-options');
 const initial=normalize({}); const draft=patchMappings(initial,[['hwinfo.cpu','a'],['hwinfo.board','b'],['hwinfo.drive:C:','c']]);
 const saved=mergeSetup(initial,initial,draft); assert.deepEqual(saved.sensorMappings,draft.sensorMappings);
 const snapshot={state:'ready',sensors:[],drives:[{name:'C:',freeBytes:10,totalBytes:100},{name:'D:',freeBytes:10,totalBytes:100}],hwinfo:{status:'ready',readings:[{id:'a',value:31},{id:'b',value:35},{id:'c',value:37}],cpu:{value:40},drives:{}}};
 let m=buildModel(snapshot,undefined,saved.sensorMappings);assert.equal(m.cpu.temperature,31);assert.equal(m.board.temperature,35);assert.equal(m.drives[0].temperature,37);assert.equal(m.drives[1].temperature,undefined);
 assert.equal(buildModel(snapshot,undefined,{'hwinfo.cpu':'missing'}).cpu.temperature,null);
 assert.equal(buildModel({...snapshot,hwinfo:{...snapshot.hwinfo,readings:[{id:'a',value:31},{id:'a',value:90}]}},undefined,saved.sensorMappings).cpu.temperature,null);
 assert.equal(buildModel({...snapshot,hwinfo:{...snapshot.hwinfo,status:'stale'}},undefined,saved.sensorMappings).cpu.temperature,null);
 assert.match(require('../src/panels/hardware-dashboard').setupMarkup(),/data-hwinfo-mappings/);
 assert.throws(()=>patchMappings(initial,[['hwinfo.drive:bad','a']]));
});
