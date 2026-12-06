const test=require('node:test'),assert=require('node:assert/strict');
const {resolve,updateSlots,defaults}=require('../touch-portal/BOCKIS-eDEX-Connect/overview');
const {drawOverview}=require('../touch-portal/BOCKIS-eDEX-Connect/visuals');
const values={status:'ready','cpu.temperature':'45','gpu.load':'0','ram.total':'32','ram.used':'12',drives:[{name:'C:\\',free:50,total:100}]};
test('nine slots support independent validated settings and reset',()=>{assert.equal(Object.keys(defaults).length,9);const a=updateSlots({},[{'Overview Center':'gpu.load','Overview Top Left':'invalid'}]);assert.deepEqual(a,{Center:'gpu.load'});assert.equal(resolve(values,'Center',a).text,'0 %');assert.deepEqual(updateSlots(a,[{'Overview Center':'auto'}]),{});});
test('missing drives, null, offline and zero are distinguished',()=>{assert.equal(resolve(values,'Left Bar 2').text,'50 GB');assert.equal(resolve(values,'Right Bar 2').text,'N/V');assert.equal(resolve(values,'Left Bar 1').text,'20 GB');assert.equal(resolve({...values,status:'offline'},'Center').pct,null);assert.equal(resolve({...values,'cpu.temperature':null},'Center').text,'N/V');});
test('slot selection changes generated graphic',()=>assert.notEqual(drawOverview(values),drawOverview(values,'cyan',{Center:'gpu.load'})));
