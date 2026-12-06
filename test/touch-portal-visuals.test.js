"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),zlib=require("node:zlib");
const {render,visualStates,drawOverview}=require("../touch-portal/BOCKIS-eDEX-Connect/visuals");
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
test("visuals distinguish missing, zero, load and color; deterministic",()=>{const v=states({state:"ready",cpu:{load:0}});const a=render("cpu",v);assert.equal(a,render("cpu",v));assert.notEqual(a,render("cpu",states()));assert.notEqual(a,render("cpu",{...v,"cpu.load":"90"}));assert.notEqual(a,render("cpu",v,"amber"));});
test("overview visual reacts to board temp and drive information",()=>{const base={...states({state:"ready", board:{temperature:40}}), drives:[{name:"C:",freeBytes:850*1024**3,totalBytes:1000*1024**3},{name:"D:",freeBytes:250*1024**3,totalBytes:500*1024**3}]}; const a = drawOverview(base); const b = drawOverview({...base, "board.temperature":"55"}); const c = drawOverview({...base, drives:[{name:"C:",freeBytes:100*1024**3,totalBytes:1000*1024**3}]}); assert.notEqual(a,b); assert.notEqual(a,c);});
