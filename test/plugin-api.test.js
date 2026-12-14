"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {createPluginApi, manifest, permissions} = require("../lib/plugin-api");
const {createConnect} = require("../lib/touch-portal-connect");
const plugin = {api:1,id:"example",name:"Example",version:"1.0.0",permissions:["panels.read"]};

test("manifests are declarative and require explicit known permissions",()=>{
  assert.equal(manifest(plugin),plugin);
  for(const patch of [{main:"script.js"},{permissions:[]},{permissions:["admin"]},{permissions:["audio.read","audio.read"]},
    {id:"../x"},{name:"A\nB"},{version:"latest"},{api:2}]) assert.throws(()=>manifest({...plugin,...patch}));
});

test("loopback plugin API isolates keys, checks commands, survives restart and revokes immediately",async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"bockis-api-"));
  const writes=[];
  const opts={directory,version:"dev",panels:()=>[{id:"media"}],themes:()=>({active:"tron",available:["tron","ice"]}),
    activate:name=>writes.push(name),audio:command=>{if(command)writes.push(command);return [{name:"test"}];}};
  let api=createPluginApi(opts);
  const bridge=createConnect({port:0,plugins:()=>api,getSnapshot:async()=>({state:"ready",sensors:[]}),getSettings:()=>({})});
  t.after(async()=>{await bridge.stop();fs.rmSync(directory,{recursive:true,force:true});});
  const base="http://127.0.0.1:"+await bridge.start();
  async function call(token,route="",data,headers={}){
    const res=await fetch(base+"/v1/plugin"+route,{method:data===undefined?"GET":"POST",
      headers:{authorization:"Bearer "+token,"Content-Type":"application/json",...headers},
      body:data===undefined?undefined:JSON.stringify(data)});
    return {code:res.status,result:await res.json()};
  }
  const viewer=api.issue(plugin);
  assert.throws(()=>api.issue(plugin));
  const owner=api.issue({...plugin,id:"owner",permissions});
  const {connect} = await import("../examples/plugin-api/client.mjs");
  const demo = connect(api.issue(require("../examples/plugin-api/manifest.json")), Number(new URL(base).port));
  assert.equal((await demo.info()).id,"bockis-status");
  assert.equal((await demo.themes()).active,"tron");
  assert.equal((await demo.panels())[0].id,"media");
  assert.equal((await demo.hardware()).state,"ready");
  await assert.rejects(demo.activate("ice"),/403/);
  const stored=fs.readFileSync(path.join(directory,"plugin-access-v1.json"),"utf8");
  assert.ok(!stored.includes(viewer) && !stored.includes(owner));
  api=createPluginApi(opts);
  assert.deepEqual(api.list()[0],plugin);
  assert.equal((await call(bridge.token)).code,401);
  assert.equal((await call(viewer,"",undefined,{origin:"https://example.org"})).code,401);
  assert.equal((await fetch(base+"/v1/hardware",{headers:{authorization:"Bearer "+viewer}})).status,401);
  assert.deepEqual((await call(viewer,"/panels")).result,[{id:"media"}]);
  assert.equal((await call(viewer,"/themes",{name:"ice"})).code,403);
  assert.equal((await call(viewer,"/audio")).code,403);
  assert.equal((await call(owner,"/unknown")).code,404);
  assert.equal((await call(owner,"/hardware")).result.state,"ready");
  assert.equal((await call(owner,"/themes",{name:"bad"})).code,400);
  assert.equal((await call(owner,"/themes",{name:"a".repeat(5000)})).code,413);
  assert.equal((await call(owner,"/themes",{name:"ice"},{"content-type":"text/plain"})).code,415);
  assert.equal((await call(owner,"/audio",{id:"x",action:"volume",value:0})).code,400);
  assert.deepEqual(writes,[]);
  assert.equal((await call(owner,"/themes",{name:"ice"})).code,200);
  const command={id:"A".repeat(64),action:"mute",value:true};
  assert.equal((await call(owner,"/audio",command)).code,200);
  assert.deepEqual(writes,["ice",command]);
  api.revoke("owner");
  assert.equal((await call(owner)).code,401);
  api=createPluginApi(opts);
  assert.equal((await call(owner)).code,401);
  assert.equal((await call(viewer)).code,200);
});

test("Connect UI requires manifest review before granting and exposes revocation",async()=>{
  const example=require("../examples/plugin-api/manifest.json");
  const calls=[];
  const window={edex:{pluginAccess:async(action,value)=>{
    calls.push(action);
    if(action==="review")return manifest(JSON.parse(value));
    if(action==="grant"){assert.equal(value.id,example.id);return [example];}
    return [];
  }}};
  const document={createTextNode:text=>({textContent:text}),addEventListener(){},removeEventListener(){},createElement(tag){
    return {tag,children:[],append(...items){this.children.push(...items);},
      replaceChildren(...items){this.children=items;},setAttribute(){},removeAttribute(){},style:{},
      addEventListener(name,fn){this[name]=fn;}};
  }};
  const host=document.createElement("main");
  const strings=require("../src/locales/de.json");
  const script=fs.readFileSync(require.resolve("../src/renderer/connect-manager"),"utf8");
  require("node:vm").runInNewContext(script,{window,document,setTimeout,clearTimeout});
  const manager=window.edexConnectManager.attach({host,translate:(key,fallback)=>strings[key]||fallback,read:async()=>({}),preview:async()=>null});
  function all(node){return [node,...(node.children||[]).flatMap(all)];}
  const find=name=>all(host).find(n=>n.textContent===name);
  manager.show(true);
  try{
    await new Promise(resolve=>setImmediate(resolve));
    const input=all(host).find(n=>n.tag==="textarea");
    input.value=JSON.stringify(example);
    assert.ok(!find("Freigeben und Schlüssel kopieren"));
    await find("Rechte prüfen").click();
    assert.ok(find("CPU-, GPU- und Speicherdaten lesen"));
    await find("Freigeben und Schlüssel kopieren").click();
    await find("Zugang widerrufen").click();
    assert.deepEqual(calls,["list","review","grant","revoke"]);
  }finally{manager.dispose();}
});
