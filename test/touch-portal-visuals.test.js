"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),zlib=require("node:zlib");
const {render,visualStates,drawOverview,gaugeMetrics,drawGauge}=require("../touch-portal/BOCKIS-eDEX-Connect/visuals");
const {states}=require("../touch-portal/BOCKIS-eDEX-Connect/metrics");
function pngInfo(b){ return { width:b.readUInt32BE(16), height:b.readUInt32BE(20), idatOffset:37, idatLength:b.readUInt32BE(33) }; }
test("visuals are valid PNGs; module panels are square and overview is square with letterboxing",()=>{
  const visuals = visualStates(states({state:"ready"}));
  for(const [key,image] of Object.entries(visuals)){
    const b=Buffer.from(image,"base64");
    assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
    const info = pngInfo(b);
    assert.equal(b.toString("ascii",37,41),"IDAT");
    const raw = zlib.inflateSync(b.subarray(info.idatOffset+4,info.idatOffset+4+info.idatLength));
    assert.equal(raw.length, info.height*(info.width*3+1));
    if(key === "visual.overview"){
      assert.equal(info.width,800); assert.equal(info.height,800);
    } else {
      assert.equal(info.width,256); assert.equal(info.height,256);
    }
  }
});
test("live gauge states provide one PNG per numeric metric and react to samples",()=>{
  const sample=states({state:"ready",cpu:{load:25,temperature:55,clock:3900,power:85,fan:1200},gpu:{load:70,temperature:65,clock:2500,power:180,fan:1500},board:{temperature:40},ram:{load:60,clock:3200,used:16,total:32},vram:{load:40,clock:1750,used:4,total:12},network:{upload:1048576,download:2097152}});
  const images=visualStates(sample),keys=Object.keys(images).filter(key=>key.startsWith("visual.gauge."));
  assert.equal(gaugeMetrics.length,21);assert.deepEqual(keys.sort(),gaugeMetrics.map(metric=>`visual.gauge.${metric.id}`).sort());
  for(const key of keys){const image=Buffer.from(images[key],"base64");assert.equal(image.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(image.readUInt32BE(16),256);assert.equal(image.readUInt32BE(20),256);}
  const cpuLoad=gaugeMetrics.find(metric=>metric.id==="cpu.load");
  assert.notEqual(drawGauge(cpuLoad,sample),drawGauge(cpuLoad,{...sample,"cpu.load":"84"}));
  assert.notEqual(drawGauge(cpuLoad,sample),drawGauge(cpuLoad,sample,"amber"));
});
test("visuals distinguish missing, zero, load and color; deterministic",()=>{const v=states({state:"ready",cpu:{load:0}});const a=render("cpu",v);assert.equal(a,render("cpu",v));assert.notEqual(a,render("cpu",states()));assert.notEqual(a,render("cpu",{...v,"cpu.load":"90"}));assert.notEqual(a,render("cpu",v,"amber"));});
test("overview visual reacts to board temp and drive information",()=>{const base={...states({state:"ready", board:{temperature:40}}), drives:[{name:"C:",freeBytes:850*1024**3,totalBytes:1000*1024**3},{name:"D:",freeBytes:250*1024**3,totalBytes:500*1024**3}]}; const a = drawOverview(base); const b = drawOverview({...base, "board.temperature":"55"}); const c = drawOverview({...base, drives:[{name:"C:",freeBytes:100*1024**3,totalBytes:1000*1024**3}]}); assert.notEqual(a,b); assert.notEqual(a,c);});
