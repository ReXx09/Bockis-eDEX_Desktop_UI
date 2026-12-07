'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {createFolder, renameItem} = require('../lib/file-ops');
const {importFiles} = require('../lib/organizer');
const {loadSettings} = require('../lib/settings-store');
const {verifyArtifacts, baseName, version} = require('../scripts/release-tools');
function tmp(t) {const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-491-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}

test('concurrent file renames preserve both original contents', async t=>{
 const dir=tmp(t), a=path.join(dir,'a.txt'), b=path.join(dir,'b.txt'), dest=path.join(dir,'same.txt');
 fs.writeFileSync(a,'A');fs.writeFileSync(b,'B');
 const result=await Promise.allSettled([renameItem(a,'same.txt'),renameItem(b,'same.txt')]);
 assert.equal(result.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(fs.readFileSync(dest,'utf8'),'A');assert.equal(fs.readFileSync(b,'utf8'),'B');
});
test('changing only letter case preserves the file and folder on disk', async (t) => {
  const dir = tmp(t);
  const originalFile = path.join(dir, 'File.txt');
  const originalFolder = path.join(dir, 'Folder');
  fs.writeFileSync(originalFile, 'content');
  fs.mkdirSync(originalFolder);

  const file = await renameItem(originalFile, 'FILE.txt');
  const folder = await renameItem(originalFolder, 'FOLDER');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['FILE.txt', 'FOLDER']);
  assert.equal(fs.readFileSync(file.path, 'utf8'), 'content');
  assert.equal(fs.statSync(folder.path).isDirectory(), true);
});
test('external file appearing during rename is not overwritten',async t=>{
 const dir=tmp(t), from=path.join(dir,'a'),to=path.join(dir,'b');fs.writeFileSync(from,'A');
 const link=fsp.link;fsp.link=async(a,b)=>{fs.writeFileSync(b,'external');return link(a,b);};
 try{await assert.rejects(renameItem(from,'b'),{code:'EEXIST'});}finally{fsp.link=link;}
 assert.equal(fs.readFileSync(from,'utf8'),'A');assert.equal(fs.readFileSync(to,'utf8'),'external');
});
test('folder creation retries exclusive mkdir on concurrent collision',async t=>{
 const dir=tmp(t);const mkdir=fsp.mkdir;let once=true;
 fsp.mkdir=async(p,...args)=>{if(once){once=false;fs.mkdirSync(p);}return mkdir(p,...args);};
 try{const results=await Promise.all([createFolder(dir,'new'),createFolder(dir,'new')]);assert.deepEqual(results.map(r=>r.name),['new (2)','new (3)']);}finally{fsp.mkdir=mkdir;}
 assert.deepEqual(fs.readdirSync(dir).sort(),['new','new (2)','new (3)']);
});
test('file-management rename and organizer import share the same mutation queue',async t=>{
 const dir=tmp(t), from=path.join(dir,'a'), sourceDir=path.join(dir,'src');fs.mkdirSync(sourceDir);fs.writeFileSync(from,'A');const source=path.join(sourceDir,'same');fs.writeFileSync(source,'B');
 const results=await Promise.all([renameItem(from,'same'),importFiles(dir,[source])]);
 assert.equal(fs.readFileSync(results[0].path,'utf8'),'A');assert.equal(fs.readFileSync(results[1].paths[0],'utf8'),'B');
});
test('invalid Windows device names and trailing dots are refused',async t=>{
 const dir=tmp(t), file=path.join(dir,'a');fs.writeFileSync(file,'A');
 for(const name of ['CON','nul.txt','COM1.log','LPT²','foo.','a\u0001b','CONOUT$']){
  await assert.rejects(createFolder(dir,name),/Windows-Dateiname/);await assert.rejects(renameItem(file,name),/Windows-Dateiname/);
 }
 assert.deepEqual(fs.readdirSync(dir),['a']);
});
test('dangling symbolic link blocks rename instead of being replaced',async t=>{
 const dir=tmp(t),file=path.join(dir,'a'),link=path.join(dir,'b');fs.writeFileSync(file,'A');
 try{fs.symlinkSync(path.join(dir,'missing'),link,'file');}catch(e){if(e.code==='EPERM'||e.code==='EACCES'){t.skip('symlink permission unavailable');return;}throw e;}
 await assert.rejects(renameItem(file,'b'),/Zielname/);assert.equal(fs.lstatSync(link).isSymbolicLink(),true);assert.equal(fs.readFileSync(file,'utf8'),'A');
});
test('self-import through a directory alias is rejected before creating folders',async t=>{
 const dir=tmp(t),src=path.join(dir,'src'),alias=path.join(dir,'alias');fs.mkdirSync(src);fs.writeFileSync(path.join(src,'a'),'A');
 try{fs.symlinkSync(src,alias,process.platform==='win32'?'junction':'dir');}catch(e){if(e.code==='EPERM'||e.code==='EACCES'){t.skip('symlink permission unavailable');return;}throw e;}
 await assert.rejects(importFiles(path.join(alias,'new','nested'),[src]),/sich selbst/);assert.deepEqual(fs.readdirSync(src),['a']);
});
test('settings defaults are isolated between independent loads, including partial settings files',t=>{
 const dir=tmp(t), a=loadSettings(dir);a.windowZoneMargins.left=99;a.favoriteThemes.push('bad');a.cpuRailEffects.flow=false;a.windowsThemeFeatures.accentColor=true;
 let b=loadSettings(dir);assert.equal(b.windowZoneMargins.left,18);assert.deepEqual(b.favoriteThemes,[]);assert.equal(b.cpuRailEffects.flow,true);assert.equal(b.windowsThemeFeatures.accentColor,false);
 fs.writeFileSync(path.join(dir,'organizer-settings.json'),'{}');b=loadSettings(dir);b.favoriteThemes.push('bad');b.windowsThemeFeatures.accentColor=true;
 const c=loadSettings(dir);assert.deepEqual(c.favoriteThemes,[]);assert.equal(c.windowsThemeFeatures.accentColor,false);
});
test('release manifest rejects duplicate or misleading metadata',t=>{
 const dir=tmp(t),exe=path.join(dir,baseName),manifest=path.join(dir,'latest.yml'),bytes=Buffer.alloc(1024*1024,0);bytes.write('MZ');fs.writeFileSync(exe,bytes);
 const hash=crypto.createHash('sha512').update(bytes).digest('base64');const canonical=`version: ${version}\nfiles:\n  - url: ${baseName}\n    sha512: ${hash}\n    size: ${bytes.length}\npath: ${baseName}\nsha512: ${hash}\nreleaseDate: '2026-12-05T00:00:00.000Z'\n`;
 fs.writeFileSync(manifest,canonical.replace(/\n/g,'\r\n'));assert.equal(verifyArtifacts(dir).size,bytes.length);
 for(const invalid of [canonical+'version: 0.0.0\n',canonical.replace('version:','# version:'),canonical.replace('size: '+bytes.length,'size: '+bytes.length+'0'),canonical.replace('sha512: '+hash,'sha512: bogus'),canonical+'  - url: different.exe\n']){fs.writeFileSync(manifest,invalid);assert.throws(()=>verifyArtifacts(dir),/latest.yml passt/);}
});
test('failed removal after exclusive rename leaves both paths and reports recovery information',async t=>{
 const dir=tmp(t),from=path.join(dir,'a'),to=path.join(dir,'b');fs.writeFileSync(from,'A');
 const unlink=fsp.unlink;fsp.unlink=async(p)=>{if(p===from)throw Error('simulated access denied');return unlink(p);};
 try{await assert.rejects(renameItem(from,'b'),/beide Pfade prüfen.*simulated access denied/);}finally{fsp.unlink=unlink;}
 assert.equal(fs.readFileSync(from,'utf8'),'A');assert.equal(fs.readFileSync(to,'utf8'),'A');
 assert.equal(fs.statSync(from).ino,fs.statSync(to).ino);
 // Rejection does not poison the shared queue.
 const created=await createFolder(dir,'new');assert.equal(created.ok,true);
});
