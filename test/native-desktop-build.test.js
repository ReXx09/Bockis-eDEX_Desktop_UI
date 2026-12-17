'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Native desktop does not poll cursor; overlay mode can be enabled and fully disposed', () => {
  const calls = [], timers = new Map(), listeners = new Map(); let seq = 0;
  const target = {addEventListener(k,fn){listeners.set(k,fn);},removeEventListener(k,fn){if(listeners.get(k)===fn)listeners.delete(k);}};
  const document = {...target,body:{classList:{contains:()=>false}},visibilityState:'visible',querySelector:()=>null,querySelectorAll:()=>[],elementsFromPoint:()=>[]};
  const window = {...target,edex:{setMouseIgnore:v=>calls.push(v),getCursorClientPoint:()=>({x:1,y:1})}};
  vm.runInNewContext(read('src/panels/panel-registry.js'),{window,document,setInterval(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearInterval(id){timers.delete(id);}});
  const setup=window.edexRendererPanels.setupDesktopClickThrough;
  setup();assert.deepEqual(calls,[false]);assert.equal(timers.size,0);assert.equal(listeners.size,0);
  setup('overlay');assert.equal(calls.at(-1),true);assert.equal(timers.size,1);assert.equal([...timers.values()][0].ms,80);assert.equal(listeners.size,5);
  setup('overlay');assert.equal(timers.size,1);
  setup('desktop');assert.equal(calls.at(-1),false);assert.equal(timers.size,0);assert.equal(listeners.size,0);
  setup('overlay');assert.equal(timers.size,1);setup('desktop');assert.equal(timers.size,0);
});
test('Native mouse ownership is also enforced by main and external drags remain temporary', () => {
  const source=read('main.js'),start=source.indexOf('function applyFileDragMouseMode('),end=source.indexOf('\nfunction ensureDragIconPath',start);
  const calls=[],win={isDestroyed:()=>false,setIgnoreMouseEvents:v=>calls.push(v)};
  const ctx={settings:{desktopMouseMode:'desktop'},fileDragInFlight:false,fileDragArmed:false,isFileDragActive:()=>false,win};
  vm.runInNewContext(source.slice(start,end),ctx);
  ctx.applyFileDragMouseMode(win);ctx.fileDragArmed=true;ctx.applyFileDragMouseMode(win);ctx.fileDragInFlight=true;ctx.applyFileDragMouseMode(win);ctx.fileDragInFlight=false;ctx.fileDragArmed=false;ctx.applyFileDragMouseMode(win);
  assert.deepEqual(calls,[false,false,true,false]);
  ctx.settings.desktopMouseMode='overlay';ctx.applyFileDragMouseMode(win);assert.equal(calls.at(-1),true);
  assert.match(source,/settings\?\.desktopMouseMode === "overlay" && Boolean\(ignore\)/);
});
test('Mouse mode defaults to desktop, persists independently of presets, invalid modes normalize',t=>{
  const {loadSettings,saveSettings}=require('../lib/settings-store');const {snapshot}=require('../src/renderer/preset-model');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-native-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  assert.equal(loadSettings(dir).desktopMouseMode,'desktop');saveSettings(dir,{desktopMouseMode:'overlay'});assert.equal(loadSettings(dir).desktopMouseMode,'overlay');
  saveSettings(dir,{clockScale:2});assert.equal(loadSettings(dir).desktopMouseMode,'overlay');assert.equal(Object.hasOwn(snapshot(loadSettings(dir)),'desktopMouseMode'),false);
  saveSettings(dir,{desktopMouseMode:'invalid'});assert.equal(loadSettings(dir).desktopMouseMode,'desktop');
});
test('Build prerequisite assistant checks and rechecks tools before packaging, preserving test gates',()=>{
  const batch=read('Build-BOCKIS.bat'),ps=read('scripts/prepare-windows-build.ps1');
  assert.match(batch,/prepare-windows-build\.ps1" -Build/);assert.match(ps,/Build-BOCKIS\.bat --prepared/);
  for(const name of ['Find-Node','Find-Dotnet','Find-Python','Find-CppTools'])assert.match(ps,new RegExp('Install-WithConsent[^\\n]*;[^\\n]*'+name+'|Install-WithConsent[^\\n]*\\n\\s*\\$vs = '+name));
  assert.match(ps,/Microsoft\.DotNet\.SDK\.8/);assert.match(ps,/OpenJS\.NodeJS\.LTS/);assert.match(ps,/Python\.Python\.3\.12/);assert.match(ps,/Microsoft\.VisualStudio\.Workload\.VCTools/);
  assert.match(ps,/Read-Host.*installieren/);assert.match(ps,/--exact --source winget/);assert.match(ps,/NODE_GYP_FORCE_PYTHON/);assert.match(ps,/Refresh-Path/);
  assert.ok(batch.indexOf('npm test')<batch.indexOf('node scripts/build-windows-local.js\r\nif errorlevel 1 goto :failed'));
});
test('Setup verifies runtime before payload and verifies installed helper, optional driver remains opt-in',()=>{
  const source=read('build/tron_bootstrap.cs'),project=read('hardware-monitor/BockisHardwareMonitor.csproj');
  assert.match(project,/<SelfContained>true<\/SelfContained>/);assert.match(project,/<PublishSingleFile>true<\/PublishSingleFile>/);
  assert.ok(source.indexOf('RunDependencyScan(silent);')<source.indexOf('GetManifestResourceStream(PayloadResource)'));
  assert.match(source,/Get-AuthenticodeSignature/);assert.match(source,/Microsoft Corporation/);assert.match(source,/if \(silent\)\s*throw new InvalidOperationException\("Visual C\+\+ runtime missing/);
  assert.match(source,/exitCode == 3010/);assert.match(source,/!HasVcRuntime\(systemDirectory\)/);assert.match(source,/!File.Exists\(installedHelper\)/);assert.match(source,/new ServiceController\("PawnIO"\)/);
  assert.match(read('scripts/build-tron-installer.js'),/reference:System.ServiceProcess.dll/);
});
