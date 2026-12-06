'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHistory}=require('../touch-portal/BOCKIS-eDEX-Connect/history');
const {drawHistory,visualStates}=require('../touch-portal/BOCKIS-eDEX-Connect/visuals');
test('history preserves zero and missing readings, deduplicates samples, expires and resets',()=>{
 const h=createHistory(); const ready={status:'ready',sampleAt:'a','cpu.load':'0'};
 assert.equal(h.push(ready,1000,'a')[0].readings['cpu.load'],0);
 assert.equal(h.push(ready,2000,'a').length,1);
 assert.equal(h.push({status:'offline'},3000,'a').at(-1).readings['cpu.load'],null);
 assert.equal(h.push({...ready,sampleAt:'b'},124000,'a').length,1);
 assert.equal(h.push(ready,125000,'b').length,1);
});
test('history graph reacts to samples and theme; module reacts to assigned metric',()=>{
 const h=createHistory(),v={status:'ready','cpu.load':'0','cpu.temperature':'50'};
 const a=h.push(v,1000),b=h.push({...v,'cpu.load':'80'},3000);
 assert.notEqual(drawHistory('cpu.load',a,'cyan',3000),drawHistory('cpu.load',b,'cyan',3000));
 assert.notEqual(drawHistory('cpu.load',b,'cyan'),drawHistory('cpu.load',b,'amber'));
 assert.notEqual(visualStates(v,'cyan',{} )['visual.slot.center'],visualStates(v,'cyan',{Center:'cpu.load'})['visual.slot.center']);
});
