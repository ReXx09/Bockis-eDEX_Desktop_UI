'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const vm=require('node:vm');
const root=path.join(__dirname,'..'),dir=path.join(root,'assets/themes');
const {createStore,normalizeTheme}=require('../lib/theme-studio-store');
const names=['apollo','apollo-notype','blade','chalkboard','chalkboard-ligatures','chalkboard-notype','cyborg','cyborg-focus','fluorescent','interstellar','matrix','navy','navy-disrupted','navy-notype','nord','red','tron','tron-colorfilter','tron-disrupted','tron-fulltype','tron-notype','tron-typeleft'].sort();
const themes=Object.fromEntries(names.map(name=>[name,JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'))]));
const hex=({r,g,b})=>'#'+[r,g,b].map(n=>n.toString(16).padStart(2,'0')).join('');
function luminance(s){const c=[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test('all 22 existing theme names remain available and have distinct accent colors and full design profiles',()=>{
 assert.deepEqual(fs.readdirSync(dir).filter(n=>n.endsWith('.json')).map(n=>n.slice(0,-5)).sort(),names);
 assert.equal(new Set(Object.values(themes).map(t=>hex(t.colors))).size,22);
 assert.ok(new Set(Object.values(themes).map(t=>t.cssvars.font_main)).size>=4);
 assert.ok(new Set(Object.values(themes).map(t=>t.panelStyle)).size>=8);
 assert.equal(new Set(Object.values(themes).map(t=>t.scrollbar.variant)).size,4);
 for(const [name,theme] of Object.entries(themes))assert.deepEqual(normalizeTheme(theme),theme,name);
});
test('all bundled role colors are readable on both assigned surfaces, including light Interstellar',()=>{
 for(const [name,t] of Object.entries(themes))for(const bg of [t.colors.black,t.colors.light_black]){
  for(const role of ['text','heading','secondaryText','buttonText','red','yellow']) assert.ok(contrast(t.colors[role],bg)>=4.5,`${name} ${role} ${bg}`);
  assert.ok(contrast(hex(t.colors),bg)>=3,`${name} accent ${bg}`);
  assert.ok(contrast(t.terminal.foreground,t.terminal.background)>=4.5,name);
 }
 assert.ok(luminance(themes.interstellar.colors.light_black)>.7);
});
test('every bundled theme font can be selected in the Theme Studio, including the legacy Fira Code variant',()=>{
 const s=fs.readFileSync(path.join(root,'src/theme-studio.js'),'utf8');
 const choices=k=>[...s.match(new RegExp(`data-theme-setting="${k}">([^]*?)</select>`))[1].matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1]);
 for(const [name,t] of Object.entries(themes)){assert.ok(choices('font_main').includes(t.cssvars.font_main),name);assert.ok(choices('terminalFont').includes(t.terminal.fontFamily),name);}
});
test('bundled designs stay read-only and existing user theme data can still be saved unchanged',t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bockis-theme499-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const store=createStore(temp,dir),custom=store.save('custom-rexx',themes.blade).theme;
 assert.equal(store.categories().builtin.length,22);
 for(const name of names){assert.throws(()=>store.save(name,custom),/schreibgeschützt/);assert.throws(()=>store.remove(name),/nicht gelöscht/);}
 assert.deepEqual(store.load('custom-rexx'),custom);
});
test('actual desktop theme application exposes all text and typography roles and switches light surface state back to dark',()=>{
 const code=fs.readFileSync(path.join(root,'src/renderer/desktop-layout.js'),'utf8');const props={};const current={settings:{panelOpacity:100,wallpaper:'grid'}};
 const context={state:()=>current,document:{documentElement:{style:{setProperty:(k,v)=>props[k]=v},dataset:{}},body:{classList:[],className:''}},window:{},snapGap:()=>32,applyUiMetrics:()=>{}};
 vm.runInNewContext(code.slice(code.indexOf('  function applyTheme('),code.indexOf('  window.edexDesktopLayout ='))+'\nthis.apply=applyTheme',context);
 for(const [name,t] of Object.entries(themes)){
  context.apply(t,'grid',{preview:true});assert.equal(props['--color_text'],t.colors.text,name);assert.equal(props['--color_heading_text'],t.colors.heading,name);assert.equal(props['--color_secondary_text'],t.colors.secondaryText,name);assert.equal(props['--color_button_text'],t.colors.buttonText,name);assert.ok(props['--font_main'].includes(t.cssvars.font_main),name);assert.equal(props['--scrollbar-thumb'],t.scrollbar.color,name);assert.match(context.document.body.className,new RegExp('panel-style-'+t.panelStyle));assert.equal(context.document.documentElement.dataset.themeSurface,name==='interstellar'?'light':'dark');
 }
 assert.equal(current.settings.wallpaper,'grid');
});
test('update tour points to the existing theme library and mentions the 22 bundled themes in all languages',()=>{
 const tour=fs.readFileSync(path.join(root,'src/first-run/first-run.js'),'utf8'),renderer=fs.readFileSync(path.join(root,'src/renderer.js'),'utf8');assert.match(tour,/updateTourText3[^\n]*destination:"theme-library"/);assert.match(renderer,/id: "theme-library"/);
 for(const lang of ['de','en','zh-Hant'])assert.match(JSON.parse(fs.readFileSync(path.join(root,'src/locales',lang+'.json'),'utf8'))['firstRun.updateTourText3'],/22/);
});
