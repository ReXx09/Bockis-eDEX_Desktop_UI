'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {EventEmitter}=require('node:events');const path=require('node:path');const fs=require('node:fs');
const {sanitizePreview,createPreviewWindows}=require('../lib/settings-preview-window');
const {responsiveRule}=require('../src/renderer/settings-layout-preview');
const payload=()=>({width:1920,height:1080,grid:24,zone:{x:24,y:24,w:1872,h:1032},showGrid:true,showZones:true,edge:true,panels:[{x:24,y:24,w:240,h:120,label:'<script>test</script>',valid:true}],dock:'top',title:'Preview',note:'Read only',status:'1 panel',accent:'#aacfd1',background:'#080d12'});
class Contents extends EventEmitter{constructor(){super();this.messages=[];}isDestroyed(){return false;}send(...args){this.messages.push(args);}setWindowOpenHandler(fn){this.handler=fn;}}
class Win extends EventEmitter{static instances=[];constructor(options){super();this.options=options;this.webContents=new Contents();Win.instances.push(this);}isDestroyed(){return !!this.dead;}destroy(){this.dead=true;this.emit('closed');}show(){this.shown=true;}focus(){this.focused=true;}loadFile(file){this.file=file;return Promise.resolve();}}
const manager=()=>createPreviewWindows({BrowserWindow:Win,path,sourceDir:'/app/src'});
test('native preview IPC accepts bounded geometry only and leaves the source untouched',()=>{const p=payload();p.url='https://invalid';p.panels[0].html='<img>';p.accent='url(evil)';const before=JSON.stringify(p),result=sanitizePreview(p);assert.equal(result.panels[0].label,'<script>test</script>');assert.equal(result.accent,'#aacfd1');assert.equal(result.url,undefined);assert.equal(result.panels[0].html,undefined);assert.equal(JSON.stringify(p),before);for(const patch of [{width:Infinity},{grid:0},{panels:Array(513).fill(p.panels[0])},{zone:{x:0,y:0,w:-1,h:2}}])assert.throws(()=>sanitizePreview({...p,...patch}));});
test('native utility window streams the latest draft, reuses its window and cannot be updated by another owner',()=>{const m=manager(),owner=new Win(),other=new Win();m.open(owner,'a',payload());const win=Win.instances.at(-1);assert.equal(win.__bockisUtilityWindow,true);assert.equal(win.options.webPreferences.sandbox,true);assert.equal(win.options.webPreferences.nodeIntegration,false);assert.equal(win.options.parent,undefined);assert.deepEqual(win.webContents.handler(),{action:'deny'});assert.equal(m.update(other,'a',payload()),false);assert.equal(m.update(owner,'b',payload()),false);assert.equal(m.update(owner,'a',{...payload(),grid:32}),true);win.webContents.emit('did-finish-load');assert.equal(win.webContents.messages.at(-1)[1].grid,32);m.open(owner,'a',payload());assert.equal(Win.instances.at(-1),win);assert.equal(win.focused,true);win.destroy();assert.deepEqual(owner.webContents.messages.at(-1),['settings-preview-closed','a']);assert.equal(m.update(owner,'a',payload()),false);assert.equal(owner.listenerCount('closed'),0);});
test('owner closing, navigation and replacement destroy only the intended preview',()=>{const m=manager(),owner=new Win();m.open(owner,'a',payload());const first=Win.instances.at(-1);m.open(owner,'b',payload());const second=Win.instances.at(-1);assert.equal(first.dead,true);assert.equal(m.close(owner,'a'),false);assert.equal(second.dead,undefined);owner.webContents.emit('did-start-navigation',{},'file:',false,true);assert.equal(second.dead,true);m.open(owner,'c',payload());const third=Win.instances.at(-1);owner.emit('closed');assert.equal(third.dead,true);assert.equal(m.close(owner,'c'),false);});
test('responsive preview uses actual CSS dimensions rather than transform scaling, with explicit safe panel list',()=>{const r=responsiveRule({x:10,y:20,w:240,h:180},'0');assert.match(r,/width:240px!important/);assert.match(r,/height:180px!important/);assert.doesNotMatch(r,/scale:/);assert.equal(responsiveRule({x:0,y:0,w:0,h:1},'0'),null);const code=fs.readFileSync(require.resolve('../src/renderer/settings-layout-preview'),'utf8');assert.match(code,/RESPONSIVE_PANELS=new Set\(\['clock','cpu','ram','hwinfo'\]\)/);assert.match(code,/if\(responsive&&!RESPONSIVE_PANELS.has\(rect.id\)\)continue/);});

test('native preview renderer failure closes its window and notifies the owner exactly once',()=>{
  const m=manager(),owner=new Win();m.open(owner,'a',payload());const win=Win.instances.at(-1);
  win.webContents.emit('render-process-gone');assert.equal(win.dead,true);assert.equal(m.update(owner,'a',payload()),false);
  assert.deepEqual(owner.webContents.messages,[['settings-preview-closed','a']]);assert.equal(owner.listenerCount('closed'),0);
});
test('a late load rejection cannot close a new native preview with the same token',async()=>{
  const m=manager(),owner=new Win();const original=Win.prototype.loadFile;let reject;
  try{Win.prototype.loadFile=function(){return new Promise((_res,rej)=>{reject=rej;});};m.open(owner,'a',payload());const stale=Win.instances.at(-1);
    m.close(owner,'a');Win.prototype.loadFile=original;m.open(owner,'a',payload());const fresh=Win.instances.at(-1);
    reject(new Error('old load failed'));await Promise.resolve();await Promise.resolve();
    assert.equal(stale.dead,true);assert.equal(fresh.dead,undefined);assert.equal(m.update(owner,'a',payload()),true);assert.deepEqual(owner.webContents.messages,[]);
  }finally{Win.prototype.loadFile=original;}
});

test('native preview passes only allowlisted focus targets and bounded plain text',()=>{
  const p=payload();p.focus='scale';p.focusNote='Selected zone';
  assert.equal(sanitizePreview(p).focus,'scale');assert.equal(sanitizePreview(p).focusNote,'Selected zone');
  assert.equal(sanitizePreview({...p,focus:'url(evil)'}).focus,null);
  assert.equal(sanitizePreview({...p,focusNote:'x'.repeat(1000)}).focusNote.length,500);
});
