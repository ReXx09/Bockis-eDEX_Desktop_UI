"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {buildModel}=require("../src/panels/hardware-dashboard");

test("buildModel exposes board temperature from motherboard sensors",()=>{
  const snapshot={ state:"ready", sensors:[
    {id:"cpu", rootHardwareType:"Cpu", rootHardwareId:"cpu0", rootHardwareName:"CPU", sensorType:"Load", sensorName:"CPU Total", value:20},
    {id:"board-temp", rootHardwareType:"Motherboard", rootHardwareId:"mb0", rootHardwareName:"Board", sensorType:"Temperature", sensorName:"System", value:41},
  ], drives:[] };
  const model=buildModel(snapshot);
  assert.equal(model.board.temperature,41);
});
