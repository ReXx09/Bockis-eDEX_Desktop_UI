'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const designs = require('../src/renderer/background-designs');
const {drawWallpaper, backgroundModel} = require('../src/renderer/settings-layout-preview');
const {loadSettings, saveSettings} = require('../lib/settings-store');
const {snapshot} = require('../src/renderer/preset-model');
const scenes = ['ember','citadel','gateway'];

test('only packaged scene names resolve to images, all previews use the original aspect ratio', () => {
  assert.deepEqual(designs.WALLPAPERS.filter(w => w.image).map(w => w.id), scenes);
  for (const kind of scenes) {
    const url = designs.sampleImage(kind);
    assert.equal(url,'../assets/wallpapers/' + kind + '.png');
    const data = fs.readFileSync(path.join(__dirname, '../src', url));
    assert.equal(data.toString('ascii', 1, 4), 'PNG');
    const {width,height} = designs.sceneFor(kind);
    assert.equal(width,data.readUInt32BE(16));
    assert.equal(height,data.readUInt32BE(20));
    const {create} = renderer();
    const scene = create(kind, false);
    const [, , w, h] = scene.attrs.viewBox.split(' ').map(Number);
    assert.equal(w,820);
    assert.equal(h,820 * height / width);
    assert.equal(Number(scene.children[0].attrs.height),h);
    assert.equal(create(kind,true,false).attrs.viewBox,scene.attrs.viewBox);
  }
  for (const invalid of ['constructor','__proto__','../../test','grid',null]) {
    assert.equal(designs.sceneFor(invalid), undefined);
  }
});

test('motion persists in settings and presets, with monitor overrides respected in draft and saved views', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-test-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  assert.equal(loadSettings(dir).wallpaperMotion, true);
  saveSettings(dir, {wallpaper:'gateway', desktopSyncAcrossDisplays:false,
    displayWallpapers:{1:'ember'}, wallpaperMotion:false});
  saveSettings(dir, {gridSize:48});
  const settings = loadSettings(dir);
  assert.equal(settings.wallpaperMotion, false);
  assert.equal(snapshot(settings).wallpaperMotion, false);
  assert.equal(backgroundModel(settings,{wallpaper:'citadel'},1).wallpaper,'ember');
  assert.equal(backgroundModel(settings,{wallpaper:'citadel'},2).wallpaper,'citadel');
  assert.equal(backgroundModel(settings,{wallpaper:'citadel'},2,true).wallpaper,'gateway');
  assert.equal(saveSettings(dir,{wallpaperMotion:true}).wallpaperMotion, true);
});

function renderer() {
  let active;
  const events = {};
  const workspace = {
    querySelector: () => active,
    prepend(node) { assert.equal(active,undefined); active = node; }
  };
  const document = {
    documentElement: {toggleAttribute(key, value) { this[key] = value; }},
    body: {classList:{contains: name => name === 'wp-ember'}},
    getElementById: id => id==='workspace' ? workspace : null,
    addEventListener(name, callback) { events[name]=callback; },
    createElementNS(ns, name) {
      assert.equal(ns,'http://www.w3.org/2000/svg');
      return {name, dataset:{}, children:[], attrs:{},
        setAttribute(k,v) { this.attrs[k]=v; },
        append(node) { this.children.push(node); },
        remove() { if (this===active) active=undefined; }};
    }
  };
  const window = {edexBackgroundDesigns:designs};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/renderer/scene-wallpapers.js'),'utf8'),{window,document});
  return {window, document, events, active:()=>active, ...window.edexScenes};
}

test('live preview renders a full scene with unique gradients, or one still without effects', t => {
  const r = renderer();
  global.window = r.window;
  t.after(()=>delete global.window);
  const defs = new Set();
  for (const kind of scenes) {
    const preview = [];
    for (const motion of [true,true,false]) {
      drawWallpaper({append:n=>preview.push(n)},null,{width:3440,height:1440},kind,{},motion);
      const scene = preview.at(-1);
      assert.equal(scene.attrs['data-wallpaper-kind'],kind);
      assert.equal(scene.attrs.preserveAspectRatio,'xMidYMid slice');
      assert.equal(scene.children[0].attrs.href,designs.sampleImage(kind));
      assert.equal(scene.children.length,motion?2:1);
      if (motion) {
        const fx=scene.children[1].innerHTML;
        assert.match(fx,/scene-ray/);
        assert.match(fx,new RegExp({gateway:'scene-orbit',citadel:'scene-fog',ember:'scene-spray'}[kind]));
        assert.doesNotMatch(fx,/undefined|NaN|Infinity/);
        for (const [,id] of fx.matchAll(/id="([^"]+)"/g)) {
          assert.ok(!defs.has(id)); defs.add(id);
        }
        for (const [,id] of fx.matchAll(/url\(#([^)]+)\)/g)) assert.ok(fx.includes('id="'+id+'"'));
      }
    }
  }
  assert.equal(defs.size,18);
});

test('desktop sync is idempotent and removes stale scenes, including click-through and custom images', () => {
  const r = renderer();
  const settings = {wallpaper:'gateway',wallpaperMotion:true};
  r.sync(settings,'gateway');
  const first = r.active();
  r.sync(settings,'gateway');
  assert.equal(r.active(),first);
  assert.equal(first.children.length,2);
  r.document.hidden=true; r.events.visibilitychange();
  assert.equal(r.document.documentElement['data-scene-paused'],true);
  r.document.hidden=false; r.events.visibilitychange();
  assert.equal(r.document.documentElement['data-scene-paused'],false);
  r.sync({...settings,wallpaperMotion:false},'gateway');
  assert.deepEqual(r.active().children.map(n=>n.name),['image']);
  r.sync({...settings,desktopMouseMode:'overlay'},'gateway');
  assert.deepEqual(r.active().children.map(n=>n.name),['g']);
  r.sync({...settings,desktopMouseMode:'overlay',wallpaperMotion:false},'gateway');
  assert.equal(r.active(),undefined);
  r.sync(settings);
  assert.equal(r.active().attrs['data-wallpaper-kind'],'ember');
  r.sync({...settings,windowsWallpaper:'custom.jpg'},'gateway');
  assert.equal(r.active(),undefined);
  r.sync(settings,'citadel');
  r.sync(settings,'grid');
  assert.equal(r.active(),undefined);
});

test('Theme Studio keeps the common wallpaper when assigning a single monitor, then syncs when requested', async () => {
  const script=fs.readFileSync(path.join(__dirname,'../src/theme-studio.js'),'utf8');
  const save=script.slice(script.indexOf('async function saveDesktopSettings()'),script.indexOf('function updateColor('));
  const controls={'desktop-wallpaper':{value:'citadel'}, 'desktop-display':{value:'1'}, 'desktop-sync':{checked:false}};
  const patches=[];
  const context={
    desktopSettings:{wallpaper:'grid',displayWallpapers:{2:'gateway'}},
    studioBootstrap:{displays:[{id:1},{id:2}]},
    get:sel=>controls[sel.split('"')[1]]||{value:'32'},
    api:()=>({saveSettings:async patch=>{patches.push(patch);return {};}}),
    refreshProfileHistory:async()=>{},status:()=>{}
  };
  vm.createContext(context);
  await vm.runInContext(save+'\nsaveDesktopSettings()',context);
  assert.equal(Object.hasOwn(patches[0],'wallpaper'),false);
  assert.equal(patches[0].displayWallpapers['1'],'citadel');
  assert.equal(patches[0].displayWallpapers['2'],'gateway');
  controls['desktop-sync'].checked=true;
  await vm.runInContext('saveDesktopSettings()',context);
  assert.equal(patches[1].wallpaper,'citadel');
  assert.equal(patches[1].displayWallpapers['2'],'citadel');
});
