'use strict';
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
function log(message){try{const file=path.join(__dirname,'connect.log'); if(fs.existsSync(file)&&fs.statSync(file).size>262144)fs.truncateSync(file,0);fs.appendFileSync(file,new Date().toISOString()+' '+message+'\n');}catch{}}
const http = require('node:http');
const readline = require('node:readline');
const {states} = require('./metrics');
const {createHistory}=require('./history');
const {visualStates} = require('./visuals');
const {normalizeSlots,normalizeTemplate,selectAccent}=require('./overview');
const configApi=require('./settings');
const id = 'com.bockis.edex.connect';
const selectPanelActionId = `${id}.action.selectPanel`;
const selectPanelDataId = 'activePanel';
const noActivePanels = 'Keine aktivierten BOCKIS-Panels';
function fetchHardware(token, port=8765, overview) {
  return new Promise((resolve,reject)=>{
    const req=http.get({hostname:'127.0.0.1',port,path:'/v1/hardware'+(overview?'?overview='+encodeURIComponent(JSON.stringify(overview)):''),headers:{Authorization:`Bearer ${token}`},timeout:15000},res=>{
      let body=''; res.setEncoding('utf8'); res.on('error',reject); res.on('data',chunk=>{body+=chunk;if(body.length>4e6) req.destroy(new Error('Response too large'));});
      res.on('end',()=>{try{if(res.statusCode!==200)throw Error(`HTTP ${res.statusCode}`);const data=JSON.parse(body);if(data.api!==1)throw Error('Unsupported API');resolve(data);}catch(e){reject(e);}});
    }); req.on('timeout',()=>req.destroy(new Error('Timeout')));req.on('error',reject);
  });
}
function validOverviewPng(value,dimensions){if(typeof value!=='string'||value.length>2800000||!value.startsWith('iVBORw0KGgo'))return false;try{const png=Buffer.from(value,'base64');return png.length>=33&&png.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&png.toString('ascii',12,16)==='IHDR'&&png.readUInt32BE(16)===dimensions[0]&&png.readUInt32BE(20)===dimensions[1];}catch{return false;}}
function run({tpPort=12136, hardwarePort=8765, logger=log, previewDir=__dirname}={}){
 const log=logger;
 log("Plugin started; Node "+process.version);
 let socket, timer, stopped=false, generation=0, config=configApi.normalize();
 const connect=()=>{
   if(stopped)return; const mine=++generation; let paired=false; let lastError=""; const last=new Map(); const history=createHistory(); let source="";
   const s=socket=net.createConnection({host:'127.0.0.1',port:tpPort});
   const send=msg=>{if(!s.destroyed)s.write(JSON.stringify(msg)+'\n');};
   const set=values=>{for(const [key,value] of Object.entries(values)){if(last.get(key)===value)continue;last.set(key,value);send({type:'stateUpdate',id:`${id}.${key}`,value});}};
   const settings=items=>{config=configApi.normalize(config,items);last.clear();};
   let panelChoicesByName=new Map(), lastPanelChoices=null, selectedPanelId='';
   const updatePanelChoices=panels=>{
     const active=[],seen=new Set();
     for(const panel of Array.isArray(panels)?panels:[]){
       if(!panel||typeof panel.id!=='string'||!/^[a-z][A-Za-z0-9_-]{0,40}$/.test(panel.id)||typeof panel.label!=='string'||!panel.label.trim()||panel.label.length>80||seen.has(panel.id))continue;
       seen.add(panel.id);active.push({id:panel.id,label:panel.label.trim(),choice:`${panel.label.trim()} (${panel.id})`});
     }
     panelChoicesByName=new Map(active.map(panel=>[panel.choice,panel]));
     const choices=active.length?active.map(panel=>panel.choice):[noActivePanels];
     const fingerprint=JSON.stringify(choices);
     if(fingerprint!==lastPanelChoices){send({type:'choiceUpdate',id:selectPanelDataId,value:choices});lastPanelChoices=fingerprint;}
     set({'panels.active.count':String(active.length),'panels.active.list':active.map(panel=>panel.label).join(' | ')||'N/V'});
     if(selectedPanelId&&!seen.has(selectedPanelId)){selectedPanelId='';set({'panels.selected.name':'N/V','panels.selected.id':'N/V','panels.selected.status':'INACTIVE'});}
   };
   const selectPanel=message=>{
     if(message.pluginId!==id||message.actionId!==selectPanelActionId)return;
     const value=Array.isArray(message.data)?message.data.find(item=>item?.id===selectPanelDataId)?.value:'';
     const panel=panelChoicesByName.get(String(value||''));
     selectedPanelId=panel?.id||'';
     set(panel
       ? {'panels.selected.name':panel.label,'panels.selected.id':panel.id,'panels.selected.status':'OK'}
       : {'panels.selected.name':'N/V','panels.selected.id':'N/V','panels.selected.status':value?'INACTIVE':'NO_SELECTION'});
   };
   let lastPreview='', lastReport='';
   const tick=async()=>{
     const {token,gpuId,interval,accent,template,slots,savePreview,format,mode,width,height,quality,canvas,history:showHistory}=config;
     let data, diagnostic='TOKEN_MISSING';
     try { if(token){data=await fetchHardware(token,hardwarePort,{gpuId,accent,template,slots,format,mode,width,height,quality,canvas,history:showHistory});diagnostic=data.state==='ready'?'OK':'SENSOR_'+String(data.state||'unknown');} }
     catch(e){diagnostic=/^HTTP [0-9]+$/.test(e.message)?e.message:(e.code||'REQUEST_FAILED');}
     if(stopped||mine!==generation||s.destroyed)return;
     if(diagnostic!==lastError){log('BOCKIS: '+diagnostic);lastError=diagnostic;}
     updatePanelChoices(data?.activePanels);
     const values=states(data,gpuId), visualInput={...values,drives:Array.isArray(data?.drives)?data.drives:[]},now=Date.now();
     if(data?.state==='ready')source=JSON.stringify([data.historySource,gpuId||data.gpuId,data.network?.id]);
     const rows=history.push(values,now,JSON.stringify([token,gpuId,source]));
     const independent=mode==='independent';
     const dimensions=configApi.size(config),shared=validOverviewPng(data?.overviewPng,dimensions)?data.overviewPng:null,renderer=shared?'shared-svg':independent&&['tron','advanced'].includes(template)?'fallback (HUD; selected template unavailable)':'fallback';
     const visuals=visualStates(visualInput,selectAccent(independent?accent:'auto',data?.themeAccent),{...normalizeSlots(data?.overviewSlots),...(independent?slots:{})},normalizeTemplate(independent&&template!=='auto'?template:data?.overviewTemplate),rows,now,data?.customLayout,format,mode,dimensions,shared,configApi.contentSize(config));
     const png=Buffer.from(visuals['visual.overview'],'base64');
     set({...values,...visuals,diagnostic,'visual.status':`${png.readUInt32BE(16)}x${png.readUInt32BE(20)} PNG / ${png.length} bytes · ${renderer}`, 'visual.refresh':String(now)});
     if(savePreview && visuals['visual.overview']!==lastPreview){try{const file=path.join(previewDir,'overview-preview.png');fs.writeFileSync(file+'.tmp',png);fs.renameSync(file+'.tmp',file);lastPreview=visuals['visual.overview'];}catch{log('Local preview write failed');}}
     if(!savePreview)lastPreview='';
     const report=diagnostic+'; '+Object.keys(visuals).length+' image states queued; overview '+renderer;if(report!==lastReport){log(report);lastReport=report;}
     timer=setTimeout(()=>tick().catch(()=>{log('Visual update failed');s.destroy();}),interval);
   };
   const pairingTimeout=setTimeout(()=>{if(!paired){log('Pairing timed out');s.destroy();}},10000);
   s.on('connect',()=>{log('TCP connected; pairing');send({type:'pair',id});});s.on('error',e=>log('Touch Portal socket: '+(e.code||'error')));
   const lines=readline.createInterface({input:s,crlfDelay:Infinity});
   lines.on('line',line=>{try{const msg=JSON.parse(line);if(msg.type==='info'&&!paired){paired=true;clearTimeout(pairingTimeout);log("Touch Portal pairing confirmed");settings(msg.settings);tick().catch(()=>{log("Visual update failed");s.destroy();});}else if(msg.type==='settings')settings(msg.values);else if(msg.type==='action')selectPanel(msg);else if(msg.type==='closePlugin'){stopped=true;clearTimeout(timer);s.destroy();}}catch{}});
   s.on('close',()=>{clearTimeout(pairingTimeout);clearTimeout(timer);if(!stopped)timer=setTimeout(connect,2000);});
 };connect();
 const stop=()=>{stopped=true;clearTimeout(timer);socket?.destroy();};
 return stop;
}
if(require.main===module){const stop=run();for(const signal of ['SIGINT','SIGTERM'])process.on(signal,stop);}
module.exports={fetchHardware,run,validOverviewPng};
