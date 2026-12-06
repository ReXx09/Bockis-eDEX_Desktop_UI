const test = require('node:test');
const assert = require('node:assert/strict');
const {buildModel,candidatesFor} = require('../src/panels/hardware-dashboard');
const s=(type,id,name,value)=>({rootHardwareType:type,rootHardwareId:id,rootHardwareName:id,sensorType:'Temperature',sensorName:name,id:id+'/'+name,value});
test('Hybrid Intel cores and Core Max are recognized without mistaking TjMax distance for temperature',()=>{
 const sensors=[s('Cpu','cpu','P-Core #1',43),s('Cpu','cpu','E-Core #2',51),s('Cpu','cpu','Core Distance to TjMax',90)];
 const snapshot={state:'ready',sensors};
 assert.equal(buildModel(snapshot).cpu.temperature,51);
 assert.equal(candidatesFor(snapshot,'cpu','temperature').length,2);
 assert.equal(buildModel({...snapshot,sensors:[...sensors,s('Cpu','cpu','Core Max',56)]}).cpu.temperature,56);
 assert.equal(buildModel({...snapshot,sensors:[sensors[2]]}).cpu.temperature,null);
});
test('NVMe composite temperature takes precedence and physical disks remain separate',()=>{
 const snapshot={state:'ready',sensors:[s('Storage','nvme0','Temperature',80),s('Storage','nvme0','Composite Temperature',44),s('Storage','ssd1','Temperature #1',35),s('Storage','ssd2','Temperature',null)]};
 assert.deepEqual(buildModel(snapshot).storage.map(x=>x.temperature),[44,35,null]);
 assert.equal(buildModel(snapshot,undefined,{'storage.temperature:nvme0':'nvme0/Temperature'}).storage[0].temperature,80);
});

test('native drive mapping uses exact storage temperature sensor and does not guess drive letters',()=>{
 const options=require('../src/panels/hardware-dashboard-options');
 const snapshot={state:'ready',drives:[{name:'C:\\',totalBytes:100,freeBytes:50},{name:'D:\\',totalBytes:100,freeBytes:50}],sensors:[s('Storage','nvme0','Composite Temperature',44),s('Cpu','cpu','CPU Package',35)]};
 const mappings=options.patchMappings({},[['native.drive:C:','nvme0/Composite Temperature'],['native.drive:D:','cpu/CPU Package']]).sensorMappings;
 const model=buildModel(snapshot,undefined,mappings);
 assert.equal(model.drives[0].temperature,44);assert.equal(model.drives[0].temperatureSource,'LibreHardwareMonitor');assert.equal(model.drives[1].temperature,undefined);
 assert.equal(buildModel(snapshot).drives[0].temperature,undefined);
 assert.equal(buildModel({...snapshot,sensors:[...snapshot.sensors,snapshot.sensors[0]]},undefined,mappings).drives[0].temperature,undefined);
});
