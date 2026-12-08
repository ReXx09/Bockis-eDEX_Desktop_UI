'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {EventEmitter} = require('node:events');
const https = require('node:https');
const {PathPolicy} = require('../lib/path-policy');
const {trustedDocument, isDocumentUrl} = require('../lib/ipc-trust');
const {readFilePreview, MAX_BYTES} = require('../lib/file-preview');
const {buildPlan, executePlan, scanRoot, undoLast} = require('../lib/organizer');
const {fetchLatestRelease} = require('../lib/update-checker');
function tmp(t) {const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'bock494-')));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return root;}
test('approved root must exist and remain the same directory', t=>{
 const dir=tmp(t),root=path.join(dir,'approved'),moved=path.join(dir,'old');
 const policy=new PathPolicy();assert.equal(policy.add(root),null);fs.mkdirSync(root);policy.add(root);
 assert.equal(policy.allows(path.join(root,'new.txt')),true);
 fs.renameSync(root,moved);fs.mkdirSync(root);assert.equal(policy.allows(path.join(root,'new.txt')),false);
 assert.equal(policy.allows('.'),false);
 policy.add(root);assert.equal(policy.allows(path.join(root,'new.txt')),true);
});
test('replacing approved root with junction/symlink denies even missing descendants',t=>{
 const dir=tmp(t),root=path.join(dir,'approved'),outside=path.join(dir,'outside');fs.mkdirSync(root);fs.mkdirSync(outside);const policy=new PathPolicy();policy.add(root);fs.renameSync(root,path.join(dir,'old'));
 try {fs.symlinkSync(outside,root,'junction');}catch(e){if(e.code==='EPERM')return t.skip('symlink permission');throw e;}
 assert.equal(policy.allows(path.join(root,'new.txt')),false);assert.equal(policy.allows(root),false);
});
test('IPC requires registered document URL and main frame, supports monitor query',()=>{
 const expected=path.resolve('src/index.html'),frame={url:pathToFileURL(expected).href+'?displayId=1'};const event={senderFrame:frame,sender:{mainFrame:frame}};
 assert.equal(trustedDocument(event,expected),true);
 for(const url of ['https://example.org','about:blank',pathToFileURL(path.resolve('src/theme-studio.html')).href,pathToFileURL(path.resolve('src/index.html.evil')).href]){frame.url=url;assert.equal(trustedDocument(event,expected),false);}
 frame.url=pathToFileURL(expected).href;assert.equal(trustedDocument({...event,senderFrame:{url:frame.url}},expected),false);assert.equal(trustedDocument({sender:{}},expected),false);
});
test('overlay navigation allows reload of its own document only (preset apply reloads)',()=>{
 const expected=path.resolve('src/index.html');
 assert.equal(isDocumentUrl(pathToFileURL(expected).href+'?displayId=1&index=0',expected),true);
 for(const url of ['https://example.org',pathToFileURL(path.resolve('src/theme-studio.html')).href,pathToFileURL(path.join(os.tmpdir(),'index.html')).href,'not a url'])assert.equal(isDocumentUrl(url,expected),false);
 const main=fs.readFileSync(path.join(__dirname,'..','main.js'),'utf8');
 const handler=main.slice(main.indexOf('win.webContents.on("will-navigate"'),main.indexOf('win.loadFile(path.join(__dirname, "src", "index.html")'));
 assert.match(handler,/if \(!isDocumentUrl\(url, path\.join\(__dirname, "src", "index\.html"\)\)\) event\.preventDefault\(\);/);
});
test('forged organizer name or path rejected before any filesystem mutation',async t=>{
 const root=tmp(t),file=path.join(root,'a.txt'),journal=path.join(root,'journal.json');fs.writeFileSync(file,'keep');
 const scan={root,items:[{name:'a.txt',path:file,isDirectory:false},{name:'../evil.txt',path:file,isDirectory:false}]};
 await assert.rejects(executePlan(scan,{},journal),/Dateiname/);assert.deepEqual(fs.readdirSync(root),['a.txt']);
 assert.throws(()=>buildPlan({root,items:[{name:'other.txt',path:file}]}),/Dateipfad/);
 assert.throws(()=>buildPlan({root,items:[{name:'a.txt',path:file},{name:'a.txt',path:file}]}),/Doppelter/);
});
test('organizer categorizes from filename and preflights actual file type',async t=>{
 const root=tmp(t),file=path.join(root,'a.txt'),folder=path.join(root,'folder');fs.writeFileSync(file,'a');fs.mkdirSync(folder);
 assert.equal(buildPlan({root,items:[{name:'a.txt',path:file,category:'apps'}]}).moves[0].category,'documents');
 await assert.rejects(executePlan({root,items:[{name:'a.txt',path:file},{name:'folder',path:folder,isDirectory:false}]},{},path.join(root,'journal.json')),/Dateityp/);
 assert.deepEqual(fs.readdirSync(root).sort(),['a.txt','folder']);
});
test('new journal refuses recovery from replaced root and retains journal',async t=>{
 const dir=tmp(t),root=path.join(dir,'source'),old=path.join(dir,'old'),journal=path.join(dir,'journal.json');fs.mkdirSync(root);fs.writeFileSync(path.join(root,'a.txt'),'original');
 await executePlan(await scanRoot(root),{},journal);fs.renameSync(root,old);fs.mkdirSync(root);
 const result=await undoLast(journal);assert.equal(result.undone,0);assert.match(result.errors[0],/ersetzt/);assert.equal(fs.existsSync(journal),true);
});
test('preview reads regular files and rejects oversized and unsupported types',async t=>{
 const dir=tmp(t),file=path.join(dir,'test.txt');fs.writeFileSync(file,'hello');assert.deepEqual(await readFilePreview(file),{kind:'text',text:'hello'});
 fs.truncateSync(file,MAX_BYTES+1);await assert.rejects(readFilePreview(file),/zu groß/);
 await assert.rejects(readFilePreview(path.join(dir,'other.exe')),/Dateityp/);
 fs.mkdirSync(path.join(dir,'folder.txt'));await assert.rejects(readFilePreview(path.join(dir,'folder.txt')),/reguläre/);
});
test('preview rejects a file that grows after the handle size check',async t=>{
 const dir=tmp(t),file=path.join(dir,'grow.txt');fs.writeFileSync(file,'x');const fsp=require('node:fs/promises'),original=fsp.open;
 fsp.open=async(...args)=>{const h=await original(...args),stat=h.stat.bind(h);h.stat=async(...a)=>{const result=await stat(...a);fs.truncateSync(file,MAX_BYTES+1);return result;};return h;};
 try{await assert.rejects(readFilePreview(file),/zu groß/);}finally{fsp.open=original;}
});
function fakeRelease(t,deliver){const original=https.get;let destroyed=false;https.get=(_opts,cb)=>{const request=new EventEmitter();request.setTimeout=()=>{};request.destroy=e=>{destroyed=true;request.emit('error',e);};setImmediate(()=>{const response=new EventEmitter();response.statusCode=200;response.complete=true;response.setEncoding=()=>{};response.destroy=()=>{};cb(response);deliver(response);});return request;};t.after(()=>{https.get=original;});return ()=>destroyed;}
test('update check has absolute timeout even without socket inactivity',async t=>{const destroyed=fakeRelease(t,r=>r.emit('data','{'));await assert.rejects(fetchLatestRelease('owner','repo',30),/Zeitüberschreitung/);assert.equal(destroyed(),true);});
test('update check derives release link only from trusted repository and validated tag',async t=>{fakeRelease(t,r=>{r.emit('data',JSON.stringify({tag_name:'v1.2.13.0',html_url:'https://example.org/evil'}));r.emit('end');});const release=await fetchLatestRelease('owner','repo',1000);assert.equal(release.url,'https://github.com/owner/repo/releases/tag/v1.2.13.0');});
test('packaging retains the active settings preview, rasterizer and studio script', () => {
  const { build } = require('../package.json');
  assert.ok(build.files.includes('src/**/*'));
  for (const file of ['theme-studio.html', 'connect-preview.html']) {
    assert.ok(build.files.includes(`!src/${file}`), file);
  }
  for (const file of ['connect-rasterizer.html', 'theme-studio.js', 'renderer/settings-layout-preview.js']) {
    assert.ok(!build.files.includes(`!src/${file}`), file);
  }
  assert.equal(build.win.verifyUpdateCodeSignature, true);
  const main = fs.readFileSync(path.resolve('main.js'), 'utf8');
  assert.doesNotMatch(main, /\bthemeStudioWindow\b/);
});
test('approved paths cannot hide traversal behind symlink components',t=>{
 const dir=tmp(t),root=path.join(dir,'approved');fs.mkdirSync(root);const policy=new PathPolicy();policy.add(root);
 const raw=root+path.sep+'child'+path.sep+'..'+path.sep+'file.txt';assert.equal(policy.allows(raw),false);
});
test('unsupported hardlinks fail closed without copying or removing source',async t=>{
 const dir=tmp(t),source=path.join(dir,'source'),dest=path.join(dir,'target');fs.writeFileSync(source,'original');const fsp=require('node:fs/promises'),original=fsp.link;fsp.link=async()=>{throw Object.assign(new Error('unsupported'),{code:'ENOTSUP'});};
 try{await assert.rejects(require('../lib/file-mutations').moveWithoutOverwrite(source,dest),/Hardlinks/);assert.equal(fs.readFileSync(source,'utf8'),'original');assert.equal(fs.existsSync(dest),false);}finally{fsp.link=original;}
});
test('update response size is measured in bytes, not UTF-16 characters',async t=>{fakeRelease(t,r=>{r.emit('data','€'.repeat(400000));r.emit('end');});await assert.rejects(fetchLatestRelease('owner','repo',1000),/zu groß/);});
test('temporary settings read failure does not quarantine or overwrite valid data',t=>{
 const dir=tmp(t),file=path.join(dir,'organizer-settings.json'),store=require('../lib/settings-store');fs.writeFileSync(file,JSON.stringify({locale:'en'}));const original=fs.readFileSync;
 fs.readFileSync=function(target,...args){if(target===file)throw Object.assign(new Error('locked'),{code:'EACCES'});return original.call(this,target,...args);};
 try{assert.throws(()=>store.loadSettings(dir),/nicht gelesen/);assert.throws(()=>store.saveSettings(dir,{locale:'de'}),/nicht gelesen/);}finally{fs.readFileSync=original;}
 assert.deepEqual(fs.readdirSync(dir),['organizer-settings.json']);assert.equal(store.loadSettings(dir).locale,'en');
});
