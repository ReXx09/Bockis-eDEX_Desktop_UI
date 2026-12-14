'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {WALLPAPERS,paintFor}=require('../src/renderer/background-designs');
const {loadSettings,saveSettings,DEFAULTS}=require('../lib/settings-store');
const {backgroundModel}=require('../src/renderer/settings-layout-preview');
const colors={light_black:'#080d12',grey:'#36505a',r:70,g:205,b:240};
test('all 21 wallpaper ids are unique, canonical and accepted by Windows settings and preview',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'b498-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 assert.equal(WALLPAPERS.length,21);assert.equal(new Set(WALLPAPERS.map(x=>x.id)).size,21);assert.equal(require('../lib/themes').WALLPAPERS,WALLPAPERS);
 assert.equal(DEFAULTS.wallpaper,'grid');
 for(const {id} of WALLPAPERS){saveSettings(dir,{wallpaper:id,displayWallpapers:{1:id}});const loaded=loadSettings(dir);assert.equal(loaded.wallpaper,id);assert.equal(loaded.displayWallpapers['1'],id);assert.equal(backgroundModel(loaded,{},1).wallpaper,id);}
 assert.equal(saveSettings(dir,{wallpaper:'unknown'}).wallpaper,'grid');
});
test('the twelve new procedural patterns are deterministic, nonempty, and mutually distinct',()=>{
 const signatures=new Set();for(const {id} of WALLPAPERS.slice(6).filter(w=>!w.image)){const paint=paintFor(id,colors);const pixels=[];for(let y=0;y<270;y+=2)for(let x=0;x<480;x+=2){const c=paint(x,y,480,270);assert.ok(c.every(n=>Number.isInteger(n)&&n>=0&&n<=255));pixels.push(c.join(','));}assert.ok(new Set(pixels).size>1,id);const signature=pixels.join(';');assert.ok(!signatures.has(signature),id);signatures.add(signature);assert.deepEqual(paint(34,56,480,270),paintFor(id,colors)(34,56,480,270));}
});
test('new patterns follow theme accent, original grid/solid retain their base behavior',()=>{
 for(const {id} of WALLPAPERS.slice(6).filter(w=>!w.image)){const a=paintFor(id,colors),b=paintFor(id,{...colors,r:240,g:40,b:50});let differs=false;for(let y=0;y<270&&!differs;y+=3)for(let x=0;x<480;x+=3)if(a(x,y,480,270).join()!==b(x,y,480,270).join()){differs=true;break;}assert.ok(differs,id);}
 assert.deepEqual(paintFor('solid',colors)(0,0,480,270),[8,13,18]);assert.deepEqual(paintFor('grid',colors,32)(0,0,480,270),[8,13,18]);assert.notDeepEqual(paintFor('grid',colors,32)(31,0,480,270),[8,13,18]);
});
test('saved comparison ignores temporary draft and monitor override remains intact',()=>{
 const saved={wallpaper:'grid',desktopSyncAcrossDisplays:false,displayWallpapers:{2:'radar'}};assert.equal(backgroundModel(saved,{wallpaper:'energy'},1,true).wallpaper,'grid');assert.equal(backgroundModel(saved,{wallpaper:'energy'},1).wallpaper,'energy');assert.equal(backgroundModel(saved,{wallpaper:'energy'},2).wallpaper,'radar');
});
test('catalogue and Windows wallpaper share the renderer; tiles retain the single existing draft path',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');const system=read('lib/system-desktop.js'),renderer=read('src/renderer.js'),preview=read('src/renderer/settings-layout-preview.js'),picker=read('src/renderer/settings-design-picker.js'),organizer=read('src/organizer.css');
 assert.match(system,/require\("\.\.\/src\/renderer\/background-designs"\)/);assert.match(system,/writeBmp\(out, 2560, 1440, paint\)/);assert.match(renderer,/pickerApi.attach\(\{select:modal.querySelector\('#set-wall'\)/);assert.match(renderer,/pickerApi.attach\(\{select:modal.querySelector\('#set-dock-frame'\)/);assert.match(picker,/select\.value=opt\.value/);assert.match(picker,/setTimeout\([\s\S]*?,300\)/);assert.match(preview,/compare\.checked \? fallback/);assert.match(preview,/modal\.__clearDesignHover/);assert.doesNotMatch(picker,/saveSettings|BrowserWindow/);
 assert.match(organizer,/\.settings-modal \.settings-design-tile \{[^}]*height:\s*auto;/);
 assert.match(organizer,/settings-design-tile:not\(\.settings-design-tile-inner-label\)>\.settings-design-sample \{[^}]*height:\s*5\.5rem/);
 for(const locale of ['de','en','zh-Hant']){const d=JSON.parse(read('src/locales/'+locale+'.json'));for(const {id} of WALLPAPERS)assert.ok(d['settings.design.wallpaper.'+id]);assert.ok(d['settings.design.hint']);assert.ok(d['settings.design.hover']);}
});
