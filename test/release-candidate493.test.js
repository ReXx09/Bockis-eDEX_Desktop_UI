'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { createRequire } = require('node:module');
const { createBoundedCache } = require('../lib/bounded-cache');
const source = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function piece(file, start, end) { const s = source(file); const a = s.indexOf(start); const b = s.indexOf(end, a); assert.ok(a >= 0 && b > a); return s.slice(a,b); }
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject};}
const tick = () => new Promise(resolve=>setImmediate(resolve));

test('Cache LRU, weight, expiration and negative TTL are bounded',()=>{
 let now=0;const cache=createBoundedCache({maxEntries:2,maxWeight:8,ttlMs:100,weightOf:v=>v.length,now:()=>now});
 cache.set('a','abc');cache.set('b','def');assert.equal(cache.get('a'),'abc');cache.set('c','ghi');assert.equal(cache.get('b'),undefined);assert.equal(cache.weight,6);
 cache.set('c','12345678');assert.equal(cache.get('a'),undefined);assert.equal(cache.weight,8);cache.set('large','123456789');assert.equal(cache.size,1);
 now=101;assert.equal(cache.get('c'),undefined);assert.equal(cache.weight,0);cache.set('negative','',30);assert.equal(cache.has('negative'),true);now=132;assert.equal(cache.has('negative'),false);
 for(let i=0;i<100000;i++) cache.set(String(i),'x');assert.equal(cache.size,2);assert.equal(cache.weight,2);
});
test('An icon response larger than the cache retains every requested icon',async()=>{
 let extracts=0;const module={exports:{}};const ctx=vm.createContext({module,exports:module.exports,require:n=>n==='./bounded-cache'?{createBoundedCache}:n==='./powershell-literal'?require('../lib/powershell-literal'):n==='electron'?{app:{getFileIcon:async p=>{extracts++;return {isEmpty:()=>false,toDataURL:()=>`icon:${p}`};}}}:require(n)});
 vm.runInContext(source('lib/system-icons.js'),ctx);
 const paths=Array.from({length:600},(_,i)=>`file-${i}`);const result=await module.exports.extractIcons(paths,{}, {preferElectron:true});
 assert.equal(Object.keys(result).length,600);for(const p of paths)assert.equal(result[p],`icon:${p}`);assert.equal(vm.runInContext('cache.size',ctx),512);
 await module.exports.extractIcons([paths.at(-1)],{}, {preferElectron:true});assert.equal(extracts,600);
 await module.exports.extractIcons([paths[0]],{}, {preferElectron:true});assert.equal(extracts,601);
});
function geoHarness(){
 const requireNetInfo = createRequire(path.join(__dirname, '..', 'lib', 'net-info.js'));
 let time=0;const requests=[],timers=new Map();let seq=0;const module={exports:{}};const ctx=vm.createContext({module,exports:module.exports,Buffer,setInterval:()=>({unref(){}}),require:n=>n==='https'?{get:(options,cb)=>{const req=new EventEmitter();req.destroy=()=>{req.destroyed=true};requests.push({req,cb});return req;}}:requireNetInfo(n),setTimeout:cb=>{timers.set(++seq,cb);return seq;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(source('lib/net-info.js'),ctx);
 const lookup=address=>vm.runInContext(`lookupGeoIp(${JSON.stringify(address)})`,ctx);
 const respond=(i,payload,statusCode=200)=>{const res=new EventEmitter();res.statusCode=statusCode;res.setEncoding=()=>{};requests[i].cb(res);res.emit('data',payload);res.emit('end');};
 return{ctx,lookup,requests,timers,respond};
}
test('Geolocation coalesces identical requests, limits concurrent lookups and validates coordinates',async()=>{
 const h=geoHarness(),a=h.lookup('8.8.8.8'),b=h.lookup('8.8.8.8');assert.equal(a,b);assert.equal(h.requests.length,1);
 const more=Array.from({length:23},(_,i)=>h.lookup(`9.9.9.${i+1}`));assert.equal(h.requests.length,24);assert.equal(await h.lookup('1.1.1.1'),null);
 h.respond(0,JSON.stringify({latitude:52,longitude:13,city:'Berlin'}));assert.equal((await a).lat,52);assert.equal((await h.lookup('8.8.8.8')).lon,13);assert.equal(h.requests.length,24);
 for(let i=1;i<24;i++)h.respond(i,JSON.stringify({latitude:91,longitude:0}));assert.ok((await Promise.all(more)).every(v=>v===null));assert.equal(h.timers.size,0);
});
test('Geolocation timeout and oversized response release requests and return a fallback',async()=>{
 const h=geoHarness();const first=h.lookup('8.8.4.4');[...h.timers.values()][0]();assert.equal(await first,null);assert.equal(h.requests[0].req.destroyed,true);
 const second=h.lookup('1.1.1.1');h.respond(1,'x'.repeat(65537));assert.equal(await second,null);assert.equal(h.requests[1].req.destroyed,true);assert.equal(vm.runInContext('geoPending.size',h.ctx),0);assert.equal(h.timers.size,0);
});
test('Display metrics cannot downgrade pending add/remove and metrics notify existing renderers',()=>{
 let timer=0,full=0,refit=0,wall=0;const pending=new Map(),notified=[];
 const ctx=vm.createContext({quitting:false,syncTimer:null,fullDisplaySyncPending:false,syncAllWindows:()=>full++,refitExistingWindows:()=>refit++,scheduleWallpaper:()=>wall++,screen:{getAllDisplays:()=>[{id:1},{id:2}]},windows:new Map([[1,'w1'],[2,'w2']]),notifyDisplay:(w,d,i)=>notified.push([w,d.id,i]),setTimeout:(fn,delay)=>{pending.set(++timer,{fn,delay});return timer},clearTimeout:id=>pending.delete(id)});
 vm.runInContext(piece('main.js','function scheduleSync(reason)','\nfunction scheduleWallpaper()'),ctx);
 const schedule=reason=>vm.runInContext(`scheduleSync(${JSON.stringify(reason)})`,ctx);
 const flush=()=>{assert.equal(pending.size,1);const [id,job]=[...pending][0];pending.delete(id);job.fn();return job.delay;};
 schedule('added');schedule('metrics');assert.equal(flush(),50);assert.equal(full,1);assert.equal(refit,0);
 schedule('metrics');schedule('removed');assert.equal(flush(),50);assert.equal(full,2);
 schedule('metrics');assert.equal(flush(),200);assert.equal(refit,1);assert.deepEqual(notified,[['w1',1,0],['w2',2,1]]);assert.equal(wall,3);
 schedule('removed');ctx.quitting=true;flush();assert.equal(full,2);
});
test('Terminal pane cleanup removes every owned map, timer and instance',()=>{
 const names=['terminalBuffers','terminalCwds','terminalShells','terminalModes','terminalSshOptions','terminalBrowserState','terminalBrowserTimers'];const cleared=[],disposed=[];const ctx=vm.createContext({terminalStarted:new Set(['old','live']),clearInterval:id=>cleared.push(id),disposeTerminalInstance:id=>disposed.push(id),...Object.fromEntries(names.map(n=>[n,new Map([['old',42],['live',43]])]))});
 vm.runInContext(piece('src/renderer.js','function forgetTerminalPane(id)','\nfunction disposeAllTerminalInstances()')+'\nforgetTerminalPane("old")',ctx);
 for(const name of names){assert.equal(ctx[name].has('old'),false);assert.equal(ctx[name].get('live'),43);}assert.equal(ctx.terminalStarted.has('old'),false);assert.deepEqual(cleared,[42]);assert.deepEqual(disposed,['old']);
});
test('Terminal file browser coalesces same-path requests and ignores stale success/error on rebind',async()=>{
 const requests=[],browser={innerHTML:'original',querySelector:()=>null,querySelectorAll:()=>[]},pane={isConnected:true,querySelector:()=>browser},st={open:true,path:'A'};
 const ctx=vm.createContext({terminalBrowserState:new Map([['a',st]]),terminalBrowserTimers:new Map(),terminalCwds:new Map(),terminalModes:new Map(),window:{edex:{listFolder:target=>{const h=deferred();requests.push({target,...h});return h.promise;}}},escapeHtml:String,setInterval:()=>1,clearInterval(){}});
 vm.runInContext(piece('src/renderer.js','async function refreshTerminalFileBrowser','\nfunction fitTerminalPane')+'\nthis.refresh=refreshTerminalFileBrowser',ctx);
 const first=ctx.refresh('a',pane);await ctx.refresh('a',pane);assert.equal(requests.length,1);st.path='B';const second=ctx.refresh('a',pane);assert.equal(requests.length,2);
 requests[1].resolve({root:'B',items:[]});await second;assert.match(browser.innerHTML,/B/);const visible=browser.innerHTML;
 requests[0].reject(Error('obsolete'));await first;assert.equal(browser.innerHTML,visible);assert.equal(st.path,'B');
 const third=ctx.refresh('a',pane);pane.isConnected=false;requests[2].resolve({root:'obsolete',items:[]});await third;assert.equal(browser.innerHTML,visible);
});
test('Terminal rebinding keeps one resize/bridge listener and drops events for closed panes',()=>{
 let listeners=0;const events={},grid={style:{setProperty(){}},querySelector:()=>null},add={},layout={},root={querySelector:s=>s.includes('grid')?grid:s.includes('add')?add:s.includes('layout')?layout:null};
 const ctx=vm.createContext({document:{querySelector:()=>root},window:{edex:{onTerminalData:fn=>events.data=fn,onTerminalCwd:fn=>events.cwd=fn,onTerminalExit:fn=>events.exit=fn},addEventListener:()=>listeners++},terminalBridgeBound:false,terminalPaneIds:['live'],terminalGridMode:'1x1',terminalNextPane:2,terminalBrowserTimers:new Map(),terminalBuffers:new Map(),terminalCwds:new Map(),terminalInstances:new Map(),disposeAllTerminalInstances(){},clearInterval(){},CSS:{escape:String}});
 vm.runInContext(piece('src/renderer.js','function bindTerminal()','\nfunction formatSearchEngine')+'\nfor(let i=0;i<100;i++)bindTerminal()',ctx);
 assert.equal(listeners,1);assert.equal(typeof add.onclick,'function');assert.equal(typeof layout.onchange,'function');events.data({paneId:'closed',data:'late'});events.cwd({paneId:'closed',cwd:'x'});assert.equal(ctx.terminalBuffers.size,0);assert.equal(ctx.terminalCwds.size,0);
});
test('Taskbar icon cache retains at most 128 entries and does not lose current results',async()=>{
 let refresh,items=[],calls=0;const cache=new Map();const ctx=vm.createContext({state:{settings:{taskbarIntegrationEnabled:true}},document:{querySelector:()=>({})},window:{edex:{listTaskbarWindows:async()=>({items}),getPathIcon:async p=>{calls++;return {dataUrl:'icon:'+p};}}},taskbarWindowTimer:null,taskbarWindowRefreshBusy:false,taskbarWindowIconCache:cache,taskbarWindowItems:[],renderTaskDockItems(){},logUiAction(){},setInterval:cb=>{refresh=cb;return 1;}});
 vm.runInContext(piece('src/renderer.js','function startTaskbarWindowSync()','\nfunction setCardLocked')+'\nstartTaskbarWindowSync()',ctx);await tick();
 items=Array.from({length:150},(_,i)=>({hwnd:String(i),processPath:`file-${i}`}));await refresh();assert.equal(cache.size,128);assert.equal(calls,150);assert.equal(ctx.taskbarWindowItems.length,150);assert.equal(ctx.taskbarWindowItems[0].iconDataUrl,'icon:file-0');
 items=[items.at(-1)];await refresh();assert.equal(calls,150);
});

test('Delayed native pin replies cannot restore old monitor geometry',async()=>{
 let displays=[{id:1,bounds:{x:0,y:0,width:1920,height:1080}}];const requests=[],applied=[];const win={isDestroyed:()=>false,setBounds:b=>applied.push(b)};
 const ctx=vm.createContext({quitting:false,getWindowDisplayId:()=>1,isFileDragActive:()=>false,screen:{getAllDisplays:()=>displays},pinWindowBottom:()=>{const h=deferred();requests.push(h);return h.promise;},applyPhysicalZoom(){}});
 vm.runInContext(piece('main.js','async function pinAndKeepBounds','\nfunction showBehindApps')+'\nthis.pin=pinAndKeepBounds',ctx);
 const a=ctx.pin(win,displays[0]);displays=[{id:1,bounds:{x:20,y:10,width:1280,height:720}}];const b=ctx.pin(win,displays[0]);requests[1].resolve();await b;requests[0].resolve();await a;assert.equal(applied.length,1);assert.equal(applied[0].width,1280);
 const c=ctx.pin(win,displays[0]);displays=[];requests[2].resolve();await c;assert.equal(applied.length,1);
});
