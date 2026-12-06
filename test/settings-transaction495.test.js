'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const policy = require('../src/renderer/performance-profile');
const {loadSettings,saveSettings} = require('../lib/settings-store');
const {commitLoginSettings} = require('../lib/login-settings-transaction');
const options = (displayId=1, draft=policy.modes.eco, expected=policy.defaults) => ({displayId,performanceCommit:{draft,expected}});
function fixture(t) {
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-495-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 saveSettings(dir,{rainSpeed:1,displayPerformanceProfiles:{2:policy.modes.balanced}});
 return {dir,file:path.join(dir,'organizer-settings.json')};
}
test('combined general and profile save replaces settings once and preserves other displays',t=>{
 const {dir,file}=fixture(t);const rename=fs.renameSync;let writes=0;
 t.mock.method(fs,'renameSync',(...args)=>{if(args[1]===file)writes++;return rename(...args);});
 const result=saveSettings(dir,{rainSpeed:2},options());assert.equal(writes,1);
 assert.equal(result.rainSpeed,2);assert.deepEqual(result.displayPerformanceProfiles,{1:policy.modes.eco,2:policy.modes.balanced});
 assert.equal(Object.hasOwn(loadSettings(dir),'performanceCommit'),false);
});
test('failed atomic replacement preserves both general and profile data and removes temp file',t=>{
 const {dir,file}=fixture(t);const before=fs.readFileSync(file,'utf8');const rename=fs.renameSync;
 t.mock.method(fs,'renameSync',(...args)=>{if(args[1]===file)throw Error('disk failure');return rename(...args);});
 assert.throws(()=>saveSettings(dir,{rainSpeed:2},options()),/disk failure/);
 assert.equal(fs.readFileSync(file,'utf8'),before);assert.deepEqual(fs.readdirSync(dir),['organizer-settings.json']);
});
test('stale profile baseline blocks the entire combined write',t=>{
 const {dir,file}=fixture(t);saveSettings(dir,{},options(1,policy.modes.balanced));const before=fs.readFileSync(file,'utf8');
 assert.throws(()=>saveSettings(dir,{rainSpeed:2},options()),/anderer Stelle geändert/);assert.equal(fs.readFileSync(file,'utf8'),before);
});
test('malformed or overbroad profile commands never partially save settings',t=>{
 const {dir,file}=fixture(t);const before=fs.readFileSync(file,'utf8');
 for(const command of [null,{},[],{draft:{},expected:policy.defaults},{draft:{...policy.modes.eco,sensorMs:0},expected:policy.defaults},{draft:policy.modes.eco,expected:policy.defaults,displayId:2},{draft:{...policy.modes.eco,extra:true},expected:policy.defaults}]) {
  assert.throws(()=>saveSettings(dir,{rainSpeed:2},{displayId:1,performanceCommit:command}),/Invalid performance profile/);
 }
 assert.throws(()=>saveSettings(dir,{rainSpeed:2,displayPerformanceProfiles:{}},options()),/Conflicting/);
 assert.equal(fs.readFileSync(file,'utf8'),before);
});
test('autostart rollback restores OS state when the combined profile save fails',t=>{
 const {dir,file}=fixture(t);const before=fs.readFileSync(file,'utf8');let actual=false;
 const rename=fs.renameSync;t.mock.method(fs,'renameSync',(...args)=>{if(args[1]===file)throw Error('disk failure');return rename(...args);});
 assert.throws(()=>commitLoginSettings({enabled:true,read:()=>actual,write:v=>{actual=v;},persist:()=>saveSettings(dir,{startWithWindows:true,rainSpeed:2},options())}),/disk failure/);
 assert.equal(actual,false);assert.equal(fs.readFileSync(file,'utf8'),before);
});
test('combined IPC binds profile to caller display, ignores injected map, and rejects preset mixing',t=>{
 const {dir}=fixture(t);let handler;let writes=0;let notifications=0;
 const source=fs.readFileSync(path.join(__dirname,'../main.js'),'utf8');
 const ctx={ipcMain:{handle:(_,fn)=>handler=fn},requireTrustedWindow(){},getSenderWindow:()=>({}),getWindowDisplayId:()=>1,
  app:{getPath:()=>dir},process:{platform:'linux'},settings:loadSettings(dir),monitorLayout:require('../src/renderer/monitor-layout-settings'),
  saveSettings:(...args)=>{writes++;return saveSettings(...args);},loadSettings,resolveThemeName:n=>n,loadTheme:()=>({}),listDisplays:()=>[{id:1},{id:2}],themeStudioStore:null,appLog:{info(){},error(){}},broadcast:()=>notifications++};
 vm.runInNewContext(source.slice(source.indexOf('ipcMain.handle("save-settings", (event, patch) => {'),source.indexOf('\nipcMain.handle("save-display-layout"')),ctx);
 const command=options().performanceCommit;
 assert.throws(()=>handler({}, {presetAction:{type:'apply'},performanceCommit:command}),/getrennt/);
 assert.throws(()=>handler({}, null),/Ungültige Einstellungen/);
 handler({}, {rainSpeed:2,performanceCommit:command,displayPerformanceProfiles:{2:policy.modes.standard}});
 assert.equal(writes,1);assert.equal(notifications,1);assert.deepEqual(loadSettings(dir).displayPerformanceProfiles,{1:policy.modes.eco,2:policy.modes.balanced});
});

test('log tail bounds reads and ignores corrupt or incomplete records',t=>{
 const {dir}=fixture(t),file=path.join(dir,'large.log');
 fs.writeFileSync(file,'x'.repeat(100000)+'\n'+JSON.stringify({message:'older'})+'\ninvalid\n'+JSON.stringify({message:'new'})+'\n{"partial":');
 const {readLogTail}=require('../lib/log-tail');let total=0;const read=fs.readSync;
 t.mock.method(fs,'readSync',(fd,buf,offset,length,pos)=>{total+=length;return read(fd,buf,offset,length,pos);});
 assert.deepEqual(readLogTail(file,2,128),[{message:'older'},{message:'new'}]);assert.ok(total<=128);
 assert.deepEqual(readLogTail(file,1,128),[{message:'new'}]);
 assert.deepEqual(readLogTail(path.join(dir,'missing')),[]);
});
test('unavailable log directory cannot abort application startup',t=>{
 const {dir}=fixture(t);fs.writeFileSync(path.join(dir,'logs'),'not a directory');
 const log=require('../lib/app-log');assert.doesNotThrow(()=>log.init(dir));assert.equal(log.file(),null);
});
