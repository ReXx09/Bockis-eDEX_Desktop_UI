'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {makeExport,normalizeRequest}=require('../lib/overview-export');
const settings=require('../touch-portal/BOCKIS-eDEX-Connect/settings');
const {drawOverview}=require('../touch-portal/BOCKIS-eDEX-Connect/visuals');
const {validOverviewPng}=require('../touch-portal/BOCKIS-eDEX-Connect/plugin');
const data={state:'ready',overviewTemplate:'hud',cpu:{name:'<CPU & Test>',temperature:null,load:7,fan:2360,clock:2200},gpu:{name:'GPU',temperature:87,load:12,clock:210,power:50},ram:{load:54,used:17,total:32},vram:{load:11,used:2.6,total:24},drives:[{name:'C:',free:221,total:475,temperature:37}],themeAccent:'#00e5ff'};
const rows=[{time:1000,readings:{'cpu.load':12,'gpu.load':8}},{time:2000,readings:{'cpu.load':null,'gpu.load':22}},{time:3000,readings:{'cpu.load':26,'gpu.load':null}},{time:4000,readings:{'cpu.load':31,'gpu.load':18}}];
test('TRON is explicit, has missing data, high temperature color and gap-aware history',()=>{
 const s=makeExport(data,{mode:'independent',template:'tron'},null,rows);assert.equal(s.template,'tron');assert.match(s.svg,/N\/V/);assert.match(s.svg,/#ff5252/);assert.match(s.svg,/BOCKIS SYSTEM MONITOR/);assert.match(s.svg,/M\d+\.\d+ \d+\.\d+ M\d+\.\d+ \d+\.\d+ L/);assert.match(makeExport(data,{mode:'independent',template:'tron',history:false},null,rows).svg,/HISTORY OFF/);assert.equal(makeExport(data,{mode:'mirror',template:'tron'}).template,'hud');
});
test('ADVANCED displays mapped drive temperatures and escapes hardware names',()=>{
 const s=makeExport(data,{mode:'independent',template:'advanced'});assert.match(s.svg,/ADVANCED SENSOR PANEL/);assert.match(s.svg,/37 C/);assert.match(s.svg,/&lt;CPU &amp; Test&gt;/);assert.doesNotMatch(s.svg,/<CPU & Test>/);
});
test('resolution and square canvas are independent of template and content format',()=>{
 for(const format of ['landscape','tablet','square','portrait','custom'])for(const quality of ['standard','hd','fullhd'])for(const canvas of ['native','square']){const c={format,quality,canvas,width:760,height:480,mode:'independent',template:'tron'};const spec=makeExport(data,c);assert.deepEqual([spec.width,spec.height],settings.size(c));assert.deepEqual([spec.contentWidth,spec.contentHeight],settings.contentSize(c));assert.ok(spec.width<=1920&&spec.height<=1920);assert.equal(spec.template,'tron');}
 assert.equal(normalizeRequest({quality:'4k',canvas:'invalid'}).quality,'standard');
});
test('native setting choices preserve valid legacy configuration and reject invalid new settings',()=>{
 let c=settings.normalize({},[{'Overview template':'TRON'},{'Overview quality':'Full HD (1920 px)'},{'Overview canvas':'Square compatibility canvas'},{'Overview history':false},{'Overview image format':'16:9 Landscape'}]);assert.equal(c.template,'tron');assert.equal(c.history,false);assert.deepEqual(settings.size(c),[1920,1920]);assert.deepEqual(settings.contentSize(c),[1920,1080]);c=settings.normalize(c,[{'Overview quality':'garbage'}]);assert.equal(c.quality,'standard');assert.equal(c.template,'tron');
});
test('fallback PNG honors requested output dimensions and square padding',()=>{
 const c={format:'landscape',quality:'hd',canvas:'square'};const png=drawOverview({status:'ready','cpu.temperature':31},'cyan',{},'hud',c.format,undefined,'mirror',settings.size(c),settings.contentSize(c));assert.ok(validOverviewPng(png,[1280,1280]));
});
