'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const {importFiles, executePlan, undoLast, scanRoot, activeJournals, pendingRecovery} = require('../lib/organizer');
const calendar = require('../lib/calendar-store');
const {loadSettings,saveSettings} = require('../lib/settings-store');
const {commitLoginSettings} = require('../lib/login-settings-transaction');
const {compareVersions,versionParts} = require('../lib/update-checker');
const root = path.resolve(__dirname,'..');
function tmp(t) { const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'bockis-49-'))); t.after(()=>fs.rmSync(dir,{recursive:true,force:true})); return dir; }
function sources(dir) {const source=path.join(dir,'source');fs.mkdirSync(source);return source;}

test('F01 concurrent file imports preserve all contents and never overwrite an existing destination',async t=>{
 const dir=tmp(t), dest=path.join(dir,'dest');fs.mkdirSync(dest);
 fs.writeFileSync(path.join(dest,'same.txt'),'existing');
 const inputs=Array.from({length:6},(_,i)=>{const sub=path.join(dir,`input${i}`);fs.mkdirSync(sub);const f=path.join(sub,'same.txt');fs.writeFileSync(f,`source ${i}`);return f;});
 const results=await Promise.all(inputs.map(f=>importFiles(dest,[f])));
 assert.equal(new Set(results.flatMap(r=>r.paths)).size,6);
 assert.deepEqual(fs.readdirSync(dest).map(f=>fs.readFileSync(path.join(dest,f),'utf8')).sort(),['existing',...inputs.map((_,i)=>`source ${i}`)].sort());
 for (const [i,f] of inputs.entries()) assert.equal(fs.readFileSync(f,'utf8'),`source ${i}`);
});
test('F01 concurrent directory imports reserve separate roots and preserve an existing folder',async t=>{
 const dir=tmp(t), dest=path.join(dir,'dest');fs.mkdirSync(dest);
 const dirs=['a','b'].map(n=>{const f=path.join(dir,n,'folder');fs.mkdirSync(path.join(f,'nested'),{recursive:true});fs.writeFileSync(path.join(f,'entry.txt'),n);fs.writeFileSync(path.join(f,'nested','entry.txt'),`nested ${n}`);return f;});
 fs.mkdirSync(path.join(dest,'folder'));fs.writeFileSync(path.join(dest,'folder','entry.txt'),'existing');
 const result=await Promise.all(dirs.map(f=>importFiles(dest,[f])));
 assert.equal(new Set(result.flatMap(r=>r.paths)).size,2);
 assert.deepEqual(fs.readdirSync(dest).map(n=>fs.readFileSync(path.join(dest,n,'entry.txt'),'utf8')).sort(),['a','b','existing']);
 for(const [i,imported] of result.entries())assert.equal(fs.readFileSync(path.join(imported.paths[0],'nested','entry.txt'),'utf8'),`nested ${['a','b'][i]}`);
 const selfDest=path.join(dirs[0],'imported');await assert.rejects(importFiles(selfDest,[dirs[0]]),/sich selbst/);assert.equal(fs.existsSync(selfDest),false);
});
test('F01 an independent process winning a filename race cannot be overwritten by import',async t=>{
 const dir=tmp(t), src=path.join(dir,'src'), dest=path.join(dir,'dest');fs.mkdirSync(src);fs.mkdirSync(dest);
 const file=path.join(src,'same.txt');fs.writeFileSync(file,'imported');
 const realCopy=fsp.copyFile;let once=true;
 fsp.copyFile=async(from,to,flags)=>{if(once){once=false;fs.writeFileSync(to,'external');}return realCopy(from,to,flags);};
 try { const r=await importFiles(dest,[file]);assert.equal(path.basename(r.paths[0]),'same (1).txt'); }
 finally {fsp.copyFile=realCopy;}
 assert.equal(fs.readFileSync(path.join(dest,'same.txt'),'utf8'),'external');
 assert.equal(fs.readFileSync(path.join(dest,'same (1).txt'),'utf8'),'imported');
});
test('F02 empty organization keeps committed undo bytes unchanged',async t=>{
 const dir=tmp(t),source=sources(dir),j=path.join(dir,'journal.json'),file=path.join(source,'note.txt');fs.writeFileSync(file,'one');
 await executePlan(await scanRoot(source),{},j);const before=fs.readFileSync(j);
 assert.equal((await executePlan(await scanRoot(source),{},j)).moved,0);assert.deepEqual(fs.readFileSync(j),before);
 assert.equal((await undoLast(j)).undone,1);assert.equal(fs.readFileSync(file,'utf8'),'one');
});
test('F03 real child-process exit between link and unlink is detected and recoverable',async t=>{
 const dir=tmp(t),source=sources(dir),j=path.join(dir,'journal.json'),file=path.join(source,'note.txt');fs.writeFileSync(file,'one');
 const child=spawnSync(process.execPath,['-e',`const f=require('fs/promises');const original=f.unlink;f.unlink=async(p)=>{if(p===${JSON.stringify(file)})process.exit(77);return original(p)};const o=require('./lib/organizer');(async()=>o.executePlan(await o.scanRoot(${JSON.stringify(source)}),{},${JSON.stringify(j)}))().catch(e=>{console.error(e);process.exit(1)});`],{cwd:root,encoding:'utf8'});
 assert.equal(child.status,77,child.stderr);const active=await activeJournals(j);assert.equal(active.length,1);
 const entry=JSON.parse(fs.readFileSync(active[0])).applied[0];assert.equal(entry.state,'pending');assert.equal(fs.readFileSync(entry.to,'utf8'),'one');assert.equal(fs.readFileSync(file,'utf8'),'one');
 await assert.rejects(executePlan(await scanRoot(source),{},j),/Unterbrochene/);
 const result=await undoLast(j);assert.equal(result.recovered,true);assert.equal(result.undone,1);assert.deepEqual(result.errors,[]);
 assert.equal(fs.readFileSync(file,'utf8'),'one');assert.equal(fs.existsSync(entry.to),false);assert.equal((await activeJournals(j)).length,0);
});
test('F03 legacy active journal recovery does not destroy earlier committed undo history',async t=>{
 const dir=tmp(t),source=sources(dir),j=path.join(dir,'journal.json');const old=path.join(source,'old.txt');fs.writeFileSync(old,'older');
 await executePlan(await scanRoot(source),{},j);const previous=fs.readFileSync(j);
 const from=path.join(source,'new.txt'), to=path.join(source,'new-archive.txt');fs.writeFileSync(to,'newer');
 fs.writeFileSync(j+'.old.active',JSON.stringify({root:source,applied:[{from,to,name:'new.txt',state:'pending'}]}));
 assert.equal((await undoLast(j)).undone,1);assert.equal(fs.readFileSync(from,'utf8'),'newer');assert.deepEqual(fs.readFileSync(j),previous);
 assert.equal((await undoLast(j)).undone,1);assert.equal(fs.readFileSync(old,'utf8'),'older');
});
test('F03 ambiguous active-journal paths are retained for manual recovery, never overwritten',async t=>{
 const dir=tmp(t),source=sources(dir),j=path.join(dir,'journal.json'),from=path.join(source,'one.txt'),to=path.join(source,'two.txt');fs.writeFileSync(from,'source');fs.writeFileSync(to,'different');
 const active=j+'.conflict.active';fs.writeFileSync(active,JSON.stringify({root:source,applied:[{from,to,name:'one.txt',state:'pending'}]}));
 const result=await undoLast(j);assert.equal(result.undone,0);assert.equal(result.errors.length,1);assert.equal(fs.existsSync(active),true);assert.equal(fs.readFileSync(from,'utf8'),'source');assert.equal(fs.readFileSync(to,'utf8'),'different');
});
test('F03 crash during undo is idempotent and preserves an unrelated replacement at the original path',async t=>{
 const dir=tmp(t),source=sources(dir),j=path.join(dir,'journal.json'),file=path.join(source,'note.txt');fs.writeFileSync(file,'original');
 const applied=(await executePlan(await scanRoot(source),{},j)).applied[0];fs.writeFileSync(file,'new content');
 const child=spawnSync(process.execPath,['-e',`const f=require('fs/promises');const original=f.unlink;f.unlink=async(p)=>{if(p===${JSON.stringify(applied.to)})process.exit(78);return original(p)};require('./lib/organizer').undoLast(${JSON.stringify(j)}).catch(e=>{console.error(e);process.exit(1)});`],{cwd:root,encoding:'utf8'});
 assert.equal(child.status,78,child.stderr);assert.deepEqual(await pendingRecovery(j),[j]);await assert.rejects(executePlan(await scanRoot(source),{},j),/Unterbrochene/);
 const result=await undoLast(j);assert.equal(result.undone,1);assert.equal(fs.readFileSync(file,'utf8'),'new content');assert.equal(fs.readFileSync(path.join(source,'note (1).txt'),'utf8'),'original');assert.equal(fs.existsSync(j),false);
});
test('F04 corrupt calendar data is backed up and repeated writes are refused',t=>{
 const dir=tmp(t),file=path.join(dir,'calendar-notes.json');fs.writeFileSync(file,'broken json');
 for(let i=0;i<2;i++)assert.throws(()=>calendar.addNote(dir,'2026-12-05','new'),/beschädigt/);
 assert.equal(fs.readFileSync(file,'utf8'),'broken json');const backups=fs.readdirSync(dir).filter(n=>n.includes('.corrupt-'));assert.equal(backups.length,1);assert.equal(fs.readFileSync(path.join(dir,backups[0]),'utf8'),'broken json');
});
test('F04 calendar save failure leaves the last valid original intact',t=>{
 const dir=tmp(t),file=path.join(dir,'calendar-notes.json');calendar.addNote(dir,'2026-12-05','original');const before=fs.readFileSync(file);
 const rename=fs.renameSync;fs.renameSync=(from,to)=>{if(to===file)throw new Error('simulated disk failure');return rename(from,to);};
 try{assert.throws(()=>calendar.addNote(dir,'2026-12-05','second'),/disk failure/);}finally{fs.renameSync=rename;}
 assert.deepEqual(fs.readFileSync(file),before);assert.deepEqual(fs.readFileSync(file+'.bak'),before);assert.equal(fs.readdirSync(dir).some(n=>n.endsWith('.tmp')),false);
});
test('F05 UUIDs remain unique even within one millisecond and legacy duplicate IDs migrate durably',t=>{
 const dir=tmp(t),file=path.join(dir,'calendar-notes.json'),key='2026-12-05';const now=Date.now;Date.now=()=>12345;
 try {const a=calendar.addNote(dir,key,'a').item,b=calendar.addNote(dir,key,'b').item;assert.notEqual(a.id,b.id);assert.equal(calendar.removeNote(dir,key,a.id)[key][0].text,'b');}finally{Date.now=now;}
 fs.writeFileSync(file,JSON.stringify({[key]:[{id:'n123',text:'a'},{id:'n123',text:'b'}]}));
 const notes=calendar.loadNotes(dir);assert.notEqual(notes[key][0].id,notes[key][1].id);assert.deepEqual(calendar.loadNotes(dir),notes);calendar.updateNote(dir,key,notes[key][1].id,'changed');assert.deepEqual(calendar.loadNotes(dir)[key].map(n=>n.text),['a','changed']);
});
test('F06 loaded and saved settings normalize invalid scalar values and legacy scale',t=>{
 const dir=tmp(t),file=path.join(dir,'organizer-settings.json');fs.writeFileSync(file,JSON.stringify({uiScale:'bad',gridSize:500,liveGridOpacity:'no',pathIconScale:0,desktopFontScale:null,iconView:'bad',snapWidgets:'false',displayLayouts:[]}));
 let value=loadSettings(dir);assert.equal(value.uiScale,1);assert.equal(value.gridSize,96);assert.equal(value.liveGridOpacity,35);assert.equal(value.pathIconScale,0.6);assert.equal(value.desktopFontScale,1);assert.equal(value.iconView,'grid');assert.equal(value.snapWidgets,true);assert.deepEqual(value.displayLayouts,{});
 value=saveSettings(dir,{uiScale:'1.2',gridSize:32,liveGridOpacity:90});assert.equal(value.uiScale,1.2);assert.equal(value.liveGridOpacity,80);
 assert.equal(saveSettings(dir,{uiScale:'invalid'}).uiScale,1.2);fs.writeFileSync(file,JSON.stringify({uiScale:0.72}));assert.equal(loadSettings(dir).uiScale,1);
});
test('F08 autostart is rolled back on failed persistence and committed on success',()=>{
 let actual=false,writes=[];const args={enabled:true,read:()=>actual,write:v=>{writes.push(v);actual=v;},persist:()=>{throw new Error('disk error');}};
 assert.throws(()=>commitLoginSettings(args),/disk error/);assert.equal(actual,false);assert.deepEqual(writes,[true,false]);
 assert.equal(commitLoginSettings({...args,persist:()=>({startWithWindows:true})}).startWithWindows,true);assert.equal(actual,true);
});
test('F08 a failed native change never persists and rollback failures are reported',()=>{
 let actual=false,persisted=false;
 assert.throws(()=>commitLoginSettings({enabled:true,read:()=>actual,write:v=>{actual=v;if(v)throw Error('native error');},persist:()=>{persisted=true;}}),/native error/);assert.equal(actual,false);assert.equal(persisted,false);
 assert.throws(()=>commitLoginSettings({enabled:true,read:()=>actual,write:v=>{if(!v)throw Error('rollback denied');actual=v;},persist:()=>{throw Error('disk');}}),/Rollback fehlgeschlagen.*rollback denied/);
});
test('F09 tray route opens the existing monitor settings Connect page, not another window',()=>{
 const main=fs.readFileSync(path.join(root,'main.js'),'utf8'),lib=require('../lib/connect-preview');
 assert.equal(lib.showPreviewWindow,undefined);assert.match(main,/Connect Live-Vorschau[^\n]+click: showConnectSettings/);
 const calls=[];const window={isDestroyed:()=>false,show:()=>calls.push('show'),focus:()=>calls.push('focus'),webContents:{send:(...args)=>calls.push(args)}};
 const context={windows:new Map([[7,window]]),screen:{getPrimaryDisplay:()=>({id:7})},dialog:{showErrorBox:()=>assert.fail('unexpected dialog')}};
 vm.runInNewContext(main.slice(main.indexOf('function showConnectSettings()'),main.indexOf('function showConnectStatus()'))+'\nshowConnectSettings();',context);
 assert.deepEqual(calls,['show',['open-monitor-settings','connect'],'focus']);
});
test('F10 build versions distinguish 4.9 from the old application release and reject prerelease/overflow tags',()=>{
 const pkg=require('../package.json'),lock=require('../package-lock.json');assert.equal(pkg.settingsVersion,'4.9.10');assert.equal(pkg.displayVersion,pkg.build.buildVersion);assert.equal(pkg.displayVersion,pkg.shortVersionWindows);assert.equal(pkg.version,lock.version);assert.equal(pkg.version,lock.packages[''].version);assert.equal(compareVersions(pkg.displayVersion,'1.2.8.3'),1);assert.equal(compareVersions(pkg.displayVersion,'1.2.9.0'),1);assert.equal(compareVersions(pkg.displayVersion,'1.2.10'),0);assert.equal(versionParts('1.2.9-beta'),null);assert.equal(versionParts('9999999999999999999999.1.1'),null);
 assert.match(pkg.scripts.predist,/fonts:core && npm run release:preflight/);
 assert.match(pkg.scripts.dist,/--publish never/);
});
test('F06 monitor-specific invalid scale falls back to global scale, preserving layout metadata',t=>{
 const dir=tmp(t);fs.writeFileSync(path.join(dir,'organizer-settings.json'),JSON.stringify({uiScale:1.2,displayLayouts:{1:{uiScale:null,layout:{clock:{x:10}}},2:{uiScale:2},3:{uiScale:0.72}},displayLayoutSettings:{1:{gridSize:null}}}));
 const loaded=loadSettings(dir);assert.equal(loaded.displayLayouts[1].uiScale,1.2);assert.equal(loaded.displayLayouts[1].layout.clock.x,10);assert.equal(loaded.displayLayouts[2].uiScale,1.5);assert.equal(loaded.displayLayouts[3].uiScale,0.72);assert.equal(loaded.displayLayoutSettings[1].gridSize,undefined);
 assert.equal(saveSettings(dir,{displayLayoutPatch:{displayId:1,layout:{uiScale:'bad',layout:{clock:{x:10}}}}}).displayLayouts[1].uiScale,1.2);
});

test('release metadata checks app, lockfile, Windows build number and exact release tag',()=>{
 const {verifyVersionMetadata}=require('../scripts/release-tools'),p=require('../package.json'),l=require('../package-lock.json');
 assert.equal(verifyVersionMetadata(p,l,`v${p.displayVersion}`),p.displayVersion);
 assert.throws(()=>verifyVersionMetadata(p,l,'v1.2.9.0'),/Tag/);
 assert.throws(()=>verifyVersionMetadata(p,{...l,version:'1.2.8+1'}),/Versionskonflikt/);
 assert.throws(()=>verifyVersionMetadata({...p,shortVersionWindows:'1.2.8.1'},l),/identisch/);
});
