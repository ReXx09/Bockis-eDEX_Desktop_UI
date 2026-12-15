"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {chooseOutput} = require("../src/panels/media-mixer-panel");
const {registerMedia} = require("../lib/media-panel");

const system = {name:"System (Elgato Virtual Audio)",id:"A".repeat(64),isDefault:true,peak:0};
const music = {name:"Music (Elgato Virtual Audio)",id:"B".repeat(64),peak:0.6};
const input = "C".repeat(64);
const session = "F".repeat(64);
const devices = [system,music,{name:"Virtual microphone",id:"D".repeat(64),peak:1}];

test("Wave Link music wins over a silent system output, never selects a mic and respects manual overrides",()=>{
  assert.equal(chooseOutput(devices,""),music);
  assert.equal(chooseOutput(devices,system.id),system);
  assert.equal(chooseOutput([system,devices[2]],music.id),system);
  assert.equal(chooseOutput([],""),undefined);
  const playingSystem = {...system,peak:.5}, silent = {...music,peak:0};
  assert.equal(chooseOutput([playingSystem,silent],"",music.id,true),silent);
  assert.equal(chooseOutput([playingSystem,silent],"",music.id,false),playingSystem);
});

function mock() {
  const commands = [];
  const handlers = {};
  const win = {id:14};
  registerMedia({ipcMain:{handle:(name,fn)=>handlers[name]=fn},requireTrustedWindow:event=>{
    if (event !== win) throw Error("untrusted");
    return win;
  },readAudio:async args=>{
    commands.push(args);
    switch (args[0]) {
      case "--outputs": return devices;
      case "--inputs": return [{id:input,name:"Stream Mix"}];
      case "--levels": return [{bands:Array(24).fill(.25),peaks:{[session]:.4}}];
      default: return [];
    }
  }});
  return {commands,handlers,win};
}

test("listing inputs does not open them, measurement starts on the output and input selection never redirects volume",async()=>{
  const {commands,handlers,win} = mock();
  await handlers["media-outputs"](win);
  await handlers["media-inputs"](win);
  assert.deepEqual(commands,[["--outputs"],["--inputs"]]);
  await handlers["media-levels"](win,music.id);
  const reading = await handlers["media-levels"](win,music.id,input);
  assert.equal(reading.bands.length,24);
  assert.equal(reading.peaks[session],.4);
  await handlers["media-mixer"](win,{action:"volume",id:session,value:38},music.id);
  await handlers["media-release-levels"](win);
  assert.deepEqual(commands.slice(2),[
    ["--levels","14",music.id,""],
    ["--levels","14",music.id,input],
    ["--mixer-at",music.id,session,"volume","38"],
    ["--release-levels","14"]
  ]);
});

test("unknown endpoint formats and untrusted senders cannot start a measurement",async()=>{
  const {commands,handlers,win} = mock();
  await assert.rejects(handlers["media-levels"](win,music.id,"--inputs"),/Invalid/);
  await assert.rejects(handlers["media-inputs"]({}),/untrusted/);
  await assert.rejects(handlers["media-mixer"](win,undefined,"123"),/Invalid/);
  assert.deepEqual(commands,[]);
});
