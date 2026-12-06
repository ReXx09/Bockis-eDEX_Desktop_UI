'use strict';
const http = require('node:http');
const endpoint = 'http://127.0.0.1:8765/v1/hardware';
// Never forward the bearer token, raw HTTP body or exception text to a renderer.
function probe(token, {port=8765, timeout=5000}={}) {
  return new Promise(resolve => {
    let done=false, timer;
    const finish=result=>{if(done)return;done=true;clearTimeout(timer);resolve(result);};
    const req=http.get({hostname:'127.0.0.1',port,path:'/v1/hardware',headers:{Authorization:`Bearer ${token}`},agent:false},res=>{
      if(res.statusCode!==200){res.resume();finish({ok:false,code:`HTTP_${res.statusCode}`});return;}
      let size=0;const chunks=[];
      res.on('data',chunk=>{size+=chunk.length;if(size>1024*1024){finish({ok:false,code:'INVALID_RESPONSE'});res.destroy();}else chunks.push(chunk);});
      res.on('error',()=>finish({ok:false,code:'NETWORK_ERROR'}));
      res.on('aborted',()=>finish({ok:false,code:'NETWORK_ERROR'}));
      res.on('end',()=>{try{const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(data.api!==1||typeof data.state!=='string')throw Error();finish({ok:true,code:'OK',sensorState:data.state});}catch{finish({ok:false,code:'INVALID_RESPONSE'});}});
    });
    req.on('error',error=>finish({ok:false,code:error.code==='ECONNREFUSED'?'ECONNREFUSED':'NETWORK_ERROR'}));
    timer=setTimeout(()=>{finish({ok:false,code:'TIMEOUT'});req.destroy();},timeout);
  });
}
function hardwareSummary(data) {
  const number=v=>Number.isFinite(v)?v:null;
  return {sampleAt:typeof data.sampleAt==='string'?data.sampleAt.slice(0,80):null,
    cpuLoad:number(data.cpu?.load),cpuTemp:number(data.cpu?.temperature),gpuLoad:number(data.gpu?.load),gpuTemp:number(data.gpu?.temperature),ramLoad:number(data.ram?.load),
    drives:Array.isArray(data.drives)?data.drives.length:0};
}
function errorCode(error){return ['EADDRINUSE','EACCES','EPERM','ENOENT'].includes(error?.code)?error.code:'CONNECT_ERROR';}
function createManager({load,save,create,onChange=()=>{},check=probe}){
  let bridge=null,busy=false,error=null,closing=false,activeChange=null,stopTask=null;
  const notify=()=>{try{onChange(Boolean(bridge));}catch{}};
  const status=()=>{let prefs;try{prefs=load();}catch(e){return {endpoint,running:Boolean(bridge),configured:null,busy,error:errorCode(e),stats:bridge?.status()||null};}return {endpoint,running:Boolean(bridge),configured:prefs.enabled,busy,error,stats:bridge?.status()||null};};
  async function start(){const instance=create(load().token);try{await instance.start();bridge=instance;}catch(e){await instance.stop().catch(()=>{});throw e;}}
  async function stopBridge(){if(bridge){const instance=bridge;bridge=null;await instance.stop();}}
  function stop(){if(stopTask)return stopTask;closing=true;stopTask=Promise.resolve(activeChange).catch(()=>{}).then(stopBridge);return stopTask;}
  async function setEnabled(enabled){
    if(typeof enabled!=='boolean')throw Error('Invalid Connect state');
    if(closing||busy) return status();busy=true;error=null;
    activeChange=(async()=>{
    try{const prefs=load(),wasRunning=Boolean(bridge);if(enabled!==wasRunning){if(enabled)await start();else await stopBridge();}
      try{if(prefs.enabled!==enabled)save({...prefs,enabled});}catch(e){if(enabled!==wasRunning){if(wasRunning)await start();else await stopBridge();}throw e;}
    }catch(e){error=errorCode(e);}finally{busy=false;notify();}return status();})();
    return activeChange;
  }
  async function restore(){try{if(load().enabled)await setEnabled(true);}catch(e){error=errorCode(e);}return status();}
  async function test(){if(busy)return {ok:false,code:'BUSY'};if(!bridge)return {ok:false,code:'DISABLED'};try{return await check(load().token);}catch{return {ok:false,code:'CONNECT_ERROR'};}}
  return {status,setEnabled,restore,test,stop,copyToken:write=>{write(load().token);return true;},get running(){return Boolean(bridge);}};
}
module.exports={createManager,probe,hardwareSummary,errorCode};
