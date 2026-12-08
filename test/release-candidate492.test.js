'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { PassThrough, Writable } = require('node:stream');
const { createShutdownGate } = require('../lib/shutdown-gate');
const { createHardwareMonitor } = require('../lib/hardware-monitor');
const { createManager } = require('../lib/connect-manager');
const tick = () => new Promise(resolve => setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};}
function source(file){return fs.readFileSync(path.join(__dirname,'..',file),'utf8');}
function fakeChild(){const c=new EventEmitter();c.stdout=new PassThrough();c.stderr=new PassThrough();c.writes=[];c.stdin=new Writable({write(chunk,enc,cb){c.writes.push(String(chunk));cb();}});c.killed=false;c.kill=()=>{c.killed=true;setImmediate(()=>c.emit('exit',0));};return c;}
function loadInVm(file,extra={},customRequire=require){const module={exports:{}};const ctx=vm.createContext({module,exports:module.exports,require:customRequire,process:{platform:'win32',pid:process.pid,env:process.env},console:{warn(){},error(){}},Buffer,setTimeout,clearTimeout,setInterval,clearInterval,setImmediate, ...extra});vm.runInContext(source(file),ctx);return{ctx,api:module.exports};}

test('Repeated quit requests remain prevented until asynchronous recovery finishes',async()=>{
 const hold=deferred();let count=0,finished=0,prevented=0;
 const gate=createShutdownGate(async()=>{count++;await hold.promise;},()=>finished++);
 const event={preventDefault(){prevented++}};gate.handle(event);gate.handle(event);await tick();gate.handle(event);
 assert.equal(count,1);assert.equal(prevented,3);assert.equal(finished,0);
 hold.resolve();await tick();assert.equal(finished,1);gate.handle(event);assert.equal(prevented,3);
});
test('Quit gate reports cleanup failure and still completes only once',async()=>{
 let errors=0,finished=0;const gate=createShutdownGate(()=>{throw Error('cleanup');},()=>finished++,()=>errors++);
 gate.handle({preventDefault(){}});await tick();gate.handle({preventDefault(){throw Error('already completed');}});assert.equal(errors,1);assert.equal(finished,1);
});
test('Hardware shutdown rejects active and queued scan without starting another helper',async()=>{
 const c=fakeChild();let starts=0;const monitor=createHardwareMonitor({platform:'win32',spawnImpl:()=>{starts++;return c;}});
 const snapshot=monitor.getSnapshot();const scan=monitor.getSnapshot('scan');const a=assert.rejects(snapshot,/beendet/);const b=assert.rejects(scan,/beendet/);
 const stopping=monitor.stop();assert.equal(monitor.stop(),stopping);c.emit('exit',0);await stopping;await Promise.all([a,b]);await assert.rejects(monitor.getSnapshot(),/beendet/);assert.equal(starts,1);
});
test('Connect shutdown waits for active enable and preserves configured preference',async()=>{
 const hold=deferred();let prefs={enabled:false,token:'a'.repeat(64)},starts=0,stops=0;
 const m=createManager({load:()=>prefs,save:p=>prefs=p,create:()=>({start:()=>{starts++;return hold.promise;},stop:async()=>{stops++;},status:()=>({})})});
 const enabling=m.setEnabled(true);const stopping=m.stop();await tick();assert.equal(stops,0);hold.resolve();await enabling;await stopping;assert.equal(stops,1);assert.equal(m.running,false);assert.equal(prefs.enabled,true);await m.setEnabled(true);assert.equal(starts,1);
});
test('Z-order spawn errors clear daemon ownership and a later daemon is unaffected by old exit',async()=>{
 const children=[];const {api}=loadInVm('lib/win32-zorder.js',{},name=>name==='child_process'?{spawn:()=>{const c=fakeChild();children.push(c);return c;}}:require(name));
 const first=api.raiseNativeWindow('123');await tick();children[0].emit('error',Error('spawn'));assert.equal(await first,false);
 const next=api.raiseNativeWindow('124');await tick();children[0].emit('exit',1);const id=children[1].writes[0].split(' ')[0];children[1].stdout.write(`ok ${id}\n`);assert.equal(await next,true);
 const last=api.raiseNativeWindow('125');await tick();api.stopZOrderDaemon();assert.equal(await last,false);assert.equal(await api.raiseNativeWindow('126'),false);assert.equal(children.length,2);
});
test('Z-order error replies do not report success',async()=>{
 const c=fakeChild();const {api}=loadInVm('lib/win32-zorder.js',{},name=>name==='child_process'?{spawn:()=>c}:require(name));
 const req=api.raiseNativeWindow('123');await tick();c.stdout.write(`err ${c.writes[0].split(' ')[0]}\n`);assert.equal(await req,false);api.stopZOrderDaemon();
});
test('OLE helper exits before ready and can be restarted, then cancelled during warmup',async()=>{
 const children=[];const {api,ctx}=loadInVm('lib/win32-file-drag.js',{},name=>name==='child_process'?{spawn:()=>{const c=fakeChild();children.push(c);return c;}}:require(name));
 const first=vm.runInContext('ensureDaemon()',ctx);const rejected=assert.rejects(first,/beendet/);children[0].emit('exit',1);await rejected;
 const second=vm.runInContext('ensureDaemon()',ctx);const cancelled=assert.rejects(second,/beendet/);api.stopOleDragDaemon();await cancelled;assert.equal(children[1].killed,true);await assert.rejects(vm.runInContext('ensureDaemon()',ctx),/nicht verfügbar/);
});
test('File search stop invalidates an in-progress scan and suppresses future rebuilds',async()=>{
 const hold=deferred();const {api,ctx}=loadInVm('lib/file-search.js',{AbortController},name=>name==='./drives'?{listDrives:()=>hold.promise}:require(name));
 const indexing=api.rebuild();assert.equal(api.status().indexing,true);api.stop();hold.resolve({items:[]});await indexing;assert.equal(api.status().indexing,false);assert.equal(api.status().count,0);assert.equal(api.status().indexedAt,0);await api.rebuild();assert.equal(api.status().indexing,false);
 api.setEnabled(true);await api.rebuild();assert.ok(api.status().indexedAt > 0);
 vm.runInContext('entries=[{name:"a.txt",nameLower:"a.txt",path:"C:\\\\a.txt",pathLower:"c:\\\\a.txt",dir:"C:\\\\",isDir:false},{name:"b.png",nameLower:"b.png",path:"C:\\\\b.png",pathLower:"c:\\\\b.png",dir:"C:\\\\",isDir:false}]',ctx);assert.equal(vm.runInContext('searchIndex("*.txt",10,false)[0].name',ctx),'a.txt');
});
test('Taskbar poll skips overlapping IPC and ignores a result after timer replacement',async()=>{
 const hold=deferred();let requests=0,renders=0,refresh;const r=source('src/renderer.js');const fn=r.slice(r.indexOf('function startTaskbarWindowSync()'),r.indexOf('\nfunction setCardLocked'));
 const ctx=vm.createContext({state:{settings:{taskbarIntegrationEnabled:true}},document:{querySelector:()=>({})},window:{edex:{listTaskbarWindows:()=>{requests++;return hold.promise;}}},taskbarWindowTimer:null,taskbarWindowRefreshBusy:false,taskbarWindowIconCache:new Map(),taskbarWindowItems:[],renderTaskDockItems:()=>renders++,logUiAction(){},setInterval:cb=>{refresh=cb;return 1;}});vm.runInContext(fn+'\nstartTaskbarWindowSync()',ctx);await refresh();assert.equal(requests,1);ctx.taskbarWindowTimer=2;hold.resolve({items:[{hwnd:'1'}]});await tick();assert.equal(renders,0);assert.equal(ctx.taskbarWindowRefreshBusy,false);
});

test('Terminal replacement and window closure discard stale data and stop only the owning window sessions',()=>{
 const main=source('main.js'), sessions=[],messages=[],handlers={};
 const win={id:7,isDestroyed:()=>false,webContents:{send:(...args)=>messages.push(args)}};
 const ctx=vm.createContext({ipcMain:{handle:(name,fn)=>handlers[name]=fn},requireTrustedWindow:()=>win,quitting:false,settings:{disabledPanels:[]},
   nodePty:{spawn:()=>{const p={kill(){p.killed=true},onData(fn){p.data=fn},onExit(fn){p.exit=fn}};sessions.push(p);return p}},
   fs:{existsSync:()=>true,statSync:()=>({isDirectory:()=>true})},os:{homedir:()=>'/home'},path,process:{env:{}},clearTimeout,
   appLog:{info(){},warn(){}},terminalSessions:new Map(),terminalSessionShells:new Map(),terminalSessionStopping:new WeakSet(),remoteListingRequests:new Map()});
 const stops=main.slice(main.indexOf('function stopTerminalSession('),main.indexOf('\nasync function stopAllTerminalSessions('));
 const create=main.slice(main.indexOf('ipcMain.handle("terminal-create"'),main.indexOf('\nipcMain.on("terminal-cd"'));
 vm.runInContext(stops+'\n'+create,ctx);
 handlers['terminal-create']({},'a','/home','cmd');handlers['terminal-create']({},'a','/home','cmd');
 assert.equal(sessions[0].killed,true);sessions[0].data('old');sessions[0].exit({exitCode:0});assert.equal(messages.length,0);
 sessions[1].data('current');assert.equal(messages[0][1].data,'current');
 const other={kill(){this.killed=true}};ctx.terminalSessions.set('77:a',other);vm.runInContext('stopWindowTerminalSessions(7)',ctx);
 assert.equal(sessions[1].killed,true);assert.equal(other.killed,undefined);assert.equal(ctx.terminalSessions.has('7:a'),false);
});

test('Log and autostart panels do not overlap polling requests or render into a detached panel',async()=>{
 for(const [name,ipc,rootId,timerName] of [['Log','getAppLog','mod_log','logPanelTimer'],['Autostart','listAutostartItems','mod_autostart','autostartPanelTimer']]){
  const hold=deferred();let calls=0,refresh;const list={innerHTML:'original'};const root={isConnected:true,querySelector:s=>s.includes('list')?list:null};
  const r=source('src/renderer.js'),a=r.indexOf(`function bind${name}Panel()`),b=r.indexOf('\n}',a)+2;
  const ctx=vm.createContext({document:{getElementById:id=>id===rootId?root:null},window:{edex:{[ipc]:()=>{calls++;return hold.promise;}}},[timerName]:null,setInterval:cb=>{refresh=cb;return 1},clearInterval(){},escapeHtml:String});
  vm.runInContext(r.slice(a,b)+`\nbind${name}Panel()`,ctx);await refresh();assert.equal(calls,1);root.isConnected=false;hold.resolve({items:[],entries:[]});await tick();assert.equal(list.innerHTML,'original');await refresh();assert.equal(calls,1);
 }
});
