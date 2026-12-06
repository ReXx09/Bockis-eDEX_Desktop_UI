'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { normalize, viewport, resize } = require('../src/panels/globe-options');
const presets = require('../src/renderer/preset-model');
const { saveSettings, loadSettings } = require('../lib/settings-store');

test('world-view viewport is square and fits wide, tall, compact and hidden panels', () => {
  for (const [w,h,side] of [[420,290,290],[900,200,200],[180,600,180],[500,500,500],[35,80,35],[250.8,120.9,120]]) {
    assert.deepEqual(viewport(w,h), {width:side,height:side});
  }
  for (const [w,h] of [[0,100],[100,0],[NaN,100],[-1,100]]) assert.equal(viewport(w,h),null);
});
test('viewport resize updates WebGL renderer and camera, and avoids redundant or hidden redraws', () => {
  const calls = [];
  const globe = {width:100,height:90,renderer:{setSize:(...args)=>calls.push(args)},camera:{aspect:100/90,fov:50,updateProjectionMatrix:()=>calls.push('projection')},domElement:{style:{}}};
  assert.equal(resize(globe,400,300),true);
  assert.deepEqual(calls,[[300,300,false],'projection']);
  assert.equal(globe.camera.aspect,1);
  assert.deepEqual(globe.domElement.style,{width:'300px',height:'300px'});
  assert.equal(resize(globe,400,300),false);
  assert.equal(resize(globe,0,0),false);
  assert.equal(resize(globe,100,800,1.1),true);
  assert.equal(globe.width,100); assert.equal(globe.height,100); assert.ok(globe.camera.fov<50);
});
test('world-view options have safe defaults and bounded zoom, refresh and rotation', () => {
  assert.deepEqual(normalize(),{view:'globe',filter:'world',controls:true,zoom:1,rotation:true,rotationSeconds:45,satellites:true,labels:true,refreshSeconds:15});
  assert.deepEqual(normalize({view:'bogus',filter:'bad',controls:false,zoom:999,rotation:false,rotationSeconds:1,satellites:false,labels:false,refreshSeconds:-1}),{view:'globe',filter:'world',controls:false,zoom:1.15,rotation:false,rotationSeconds:15,satellites:false,labels:false,refreshSeconds:5});
  assert.equal(normalize({zoom:'1.1',refreshSeconds:null}).zoom,1);
});
test('world-view options persist independently per monitor and in immutable preset snapshots', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'bockis-globe-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const layout = view => ({layout:{globe:{x:1,y:2,w:20,h:30,globeOptions:normalize({view})}}});
  const state = saveSettings(dir,{displayLayouts:{'1':layout('list'),'2':layout('globe')}});
  const preset = presets.capture(state,'Original',1,layout('list'),[1,2]);
  saveSettings(dir,{presets:[preset],displayLayouts:{'1':layout('globe')}});
  const current=loadSettings(dir);
  assert.equal(current.displayLayouts['1'].layout.globe.globeOptions.view,'globe');
  assert.equal(current.presets[0].displayLayouts['1'].layout.globe.globeOptions.view,'list');
  const patch=presets.apply(current,current.presets[0],1);
  assert.equal(patch.displayLayouts['1'].layout.globe.globeOptions.view,'list');
  assert.equal(patch.displayLayouts['2'].layout.globe.globeOptions.view,'globe');
});
