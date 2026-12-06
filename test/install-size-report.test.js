'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {scan} = require('../scripts/install-size-report');
const meta = require('../package.json');
test('current BOCKIS publisher is consistent without changing origin or signing settings',()=>{
  assert.equal(meta.author,'ReXx09');
  assert.equal(meta.build.publish[0].owner,meta.author);
  assert.equal(meta.build.appId,'com.bockis.edex-desktop-ui');
  assert.equal(meta.build.win.verifyUpdateCodeSignature,true);
  const read = f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
  assert.match(read('scripts/build-tron-installer.js'),/AssemblyCompany\(\$\{JSON\.stringify\(metadata\.author\)\}\)/);
  assert.match(read('hardware-monitor/BockisHardwareMonitor.csproj'),/<Company>ReXx09<\/Company>/);
  assert.match(read('NOTICE.md'),/github\.com\/bananamax9113\/edex-desktop-organizer/);
});
test('installation size report groups each regular file exactly once',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-size-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const [name,size] of [['Bockis.exe',30],['resources/app.asar',10],['resources/app.asar.unpacked/native.node',5],['resources/hardware-monitor/monitor.exe',20],['locales/de.pak',3],['Uninstall Bockis.exe',4],['LICENSE',2]]) {
    const f=path.join(dir,name); fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,Buffer.alloc(size));
  }
  const r=scan(dir);
  assert.equal(r.totalBytes,74); assert.equal(r.fileCount,7); assert.equal(r.groups.length,7);
  assert.equal(r.groups.reduce((n,g)=>n+g.bytes,0),74); assert.equal(r.largestFiles[0].bytes,30);
  assert.equal(r.groups.find(g=>g.component.startsWith('Hardware-Monitor')).bytes,20);
});
test('size report does not follow directory links',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-size-links-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const sub=path.join(dir,'sub'); fs.mkdirSync(sub); fs.writeFileSync(path.join(sub,'file'),Buffer.alloc(10));
  fs.symlinkSync(sub,path.join(dir,'link'),process.platform==='win32'?'junction':'dir');
  const r=scan(dir); assert.equal(r.totalBytes,10); assert.equal(r.fileCount,1); assert.deepEqual(r.skipped,['link']);
});
