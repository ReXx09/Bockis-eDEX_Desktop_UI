'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { runStage, executeStages, archivePrevious, packageBin } = require('../scripts/build-windows-local');
const { baseName } = require('../scripts/release-tools');
const root = path.join(__dirname,'..');
function temp(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(),'bockis-build-')); t.after(()=>fs.rmSync(dir,{recursive:true,force:true})); return dir; }
const stage = (name, code, rebuild = false) => ({name,exe:process.execPath,args:['-e',code],rebuild});
test('Native build failure stops subsequent packaging and logs actual output',async t=>{
  const dir=temp(t),log=path.join(dir,'build.log'),seen=[];
  await assert.rejects(executeStages([stage('native','console.error("MSB8040: missing library"); process.exit(2)',true),stage('NSIS','process.exit(0)')],s=>{seen.push(s.name);return runStage(s,log,dir);}),/native: Exit 2/);
  assert.deepEqual(seen,['native']);assert.match(fs.readFileSync(log,'utf8'),/MSB8040/);
});
test('Reported electron-rebuild failure cannot be hidden by exit code zero',async t=>{
  const dir=temp(t),log=path.join(dir,'build.log');
  await assert.rejects(runStage(stage('native','process.stderr.write("node-gyp failed to ");setTimeout(()=>process.stderr.write("rebuild"),10)',true),log,dir),/Rebuild-Fehler erkannt/);
  await runStage(stage('valid','console.log("Rebuild Complete")',true),log,dir);
});
test('Missing executable stops build rather than allowing artifact verification',async t=>{
  const dir=temp(t),log=path.join(dir,'build.log');
  await assert.rejects(runStage({name:'missing',exe:path.join(dir,'missing.exe'),args:[]},log,dir),/missing/);
});
test('Previous releases are preserved separately and cannot pass as fresh build output',t=>{
  const dir=temp(t);for(const n of [baseName,'latest.yml','SHA256SUMS.txt','other.txt'])fs.writeFileSync(path.join(dir,n),n);
  archivePrevious(dir);const backup=fs.readdirSync(dir).find(n=>n.startsWith('previous-build-'));
  assert.ok(backup);assert.equal(fs.existsSync(path.join(dir,baseName)),false);assert.equal(fs.existsSync(path.join(dir,'latest.yml')),false);assert.equal(fs.readFileSync(path.join(dir,backup,baseName),'utf8'),baseName);assert.ok(fs.existsSync(path.join(dir,'other.txt')));
});
test('Local CLI resolution matches installed dependency manifests without cmd shims',t=>{
  const dir=temp(t),pkg=path.join(dir,'node_modules','@electron','rebuild');fs.mkdirSync(pkg,{recursive:true});fs.writeFileSync(path.join(pkg,'package.json'),JSON.stringify({bin:{'electron-rebuild':'lib/cli.js'}}));
  assert.equal(packageBin('@electron/rebuild','electron-rebuild',dir),path.join(pkg,'lib','cli.js'));assert.throws(()=>packageBin('@electron/rebuild','missing',dir),/CLI fehlt/);
});
test('Windows prerequisite repair adds Spectre to both existing and new VS installations',()=>{
  const ps=fs.readFileSync(path.join(root,'scripts/prepare-windows-build.ps1'),'utf8'),batch=fs.readFileSync(path.join(root,'Build-BOCKIS.bat'),'utf8'),runner=fs.readFileSync(path.join(root,'scripts/build-windows-local.js'),'utf8');
  assert.match(ps,/Microsoft\.VisualStudio\.Component\.VC\.Runtimes\.x86\.x64\.Spectre/);assert.match(ps,/lib\\spectre\\x64\\libcmt\.lib/);assert.match(ps,/lib\\spectre\\x64\\libcpmt\.lib/);assert.match(ps,/Microsoft\.VCToolsVersion\.default\.txt/);assert.match(ps,/modify --installPath/);assert.match(ps,/--add \$spectreId/);assert.match(ps,/Start-Process.*-Verb RunAs -Wait/);assert.match(ps,/Lib\\\$\(\$_\.Name\)\\um\\x64\\kernel32\.lib/);
  assert.match(batch,/node scripts\/build-windows-local\.js\r\nif errorlevel 1 goto :failed/);assert.ok(runner.indexOf('Electron-Ladetest')<runner.indexOf('NSIS-Installer'));assert.match(runner,/ELECTRON_RUN_AS_NODE:'1'/);assert.match(runner,/--publish','never/);
});

function electronFixture(t, version='44.9.1') {
  const dir=temp(t),pkg=path.join(dir,'node_modules','electron');
  fs.mkdirSync(path.join(pkg,'dist'),{recursive:true});
  fs.writeFileSync(path.join(pkg,'package.json'),JSON.stringify({version,bin:{'install-electron':'install.js'}}));
  fs.writeFileSync(path.join(dir,'package-lock.json'),JSON.stringify({packages:{'node_modules/electron':{version:'44.9.1'}}}));
  return {dir,pkg,exe:path.join(pkg,'dist','electron.exe')};
}
test('Electron on-demand installation precedes the runtime probe even if npm package already exists',async t=>{
  const {prepareElectron}=require('../scripts/build-windows-local');
  const {dir,pkg,exe}=electronFixture(t),calls=[];
  const result=await prepareElectron(async s=>{
    calls.push(s);
    if(calls.length===1){assert.equal(s.exe,process.execPath);assert.deepEqual(s.args,[path.join(pkg,'install.js')]);assert.equal(s.env.ELECTRON_INSTALL_ARCH,'x64');assert.equal(s.env.ELECTRON_OVERRIDE_DIST_PATH,'');fs.writeFileSync(exe,'simulated binary');}
    else {assert.equal(s.exe,exe);assert.equal(s.env.ELECTRON_RUN_AS_NODE,'1');assert.match(s.args[1],/44\.9\.1/);assert.match(s.args[1],/process\.arch!==\x27x64\x27/);}
  },dir);
  assert.equal(result,exe);assert.equal(calls.length,2);
});
test('Successful installer exit without electron.exe stops before any runtime or native module probe',async t=>{
  const {prepareElectron}=require('../scripts/build-windows-local');const {dir}=electronFixture(t);let calls=0;
  await assert.rejects(prepareElectron(async()=>{calls++;},dir),/Download unvollstaendig/);assert.equal(calls,1);
});
test('Electron installer failure and lockfile mismatch stop the build',async t=>{
  const {prepareElectron}=require('../scripts/build-windows-local');const {dir}=electronFixture(t);let calls=0;
  await assert.rejects(prepareElectron(async()=>{calls++;throw Error('download failed');},dir),/download failed/);assert.equal(calls,1);
  const mismatch=electronFixture(t,'44.9.0');await assert.rejects(prepareElectron(async()=>{calls++;},mismatch.dir),/Lockfile/);assert.equal(calls,1);
});
test('Runtime probe failure cannot reach native rebuild; actual main orders Electron preparation first',async t=>{
  const {prepareElectron}=require('../scripts/build-windows-local');const {dir,exe}=electronFixture(t);fs.writeFileSync(exe,'simulated');let calls=0;
  await assert.rejects(prepareElectron(async()=>{if(++calls===2)throw Error('wrong architecture');},dir),/wrong architecture/);assert.equal(calls,2);
  const runner=fs.readFileSync(path.join(root,'scripts/build-windows-local.js'),'utf8');assert.ok(runner.indexOf('await prepareElectron(stage')<runner.indexOf("nodeStage('node-pty / Electron-Rebuild'"));
});
