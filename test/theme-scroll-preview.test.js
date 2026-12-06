"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const source = read('src/theme-studio.js');
test('Theme preview applies independent scrollbar and terminal settings to each sample', () => {
  const fn = source.slice(source.indexOf('    function applyPreviewTheme('),source.indexOf('    function updatePreview()'));
  const apply = vm.runInNewContext(fn+'\napplyPreviewTheme', {window:{}, toHex:()=> '#112233', validHex:v=>/^#[0-9a-f]{6}$/i.test(v)});
  const make = () => ({dataset:{}, props:{}, style:{setProperty(k,v){this.owner.props[k]=v}}, querySelector:()=>null});
  const a=make(), b=make(); a.style.owner=a; b.style.owner=b;
  const base={colors:{black:'#000000',light_black:'#101010'}};
  apply(a,{...base,scrollbar:{variant:'glass',color:'#ff4242'},terminal:{cursorStyle:'bar',fontFamily:'Consolas'}});
  apply(b,{...base,scrollbar:{variant:'unknown',color:'invalid'},terminal:{cursorStyle:'unknown'}});
  assert.equal(a.dataset.scrollbarStyle,'glass'); assert.equal(a.props['--scrollbar-thumb'],'#ff4242'); assert.equal(a.dataset.cursorStyle,'bar');
  assert.equal(b.dataset.scrollbarStyle,'neon'); assert.equal(b.props['--scrollbar-thumb'],'#112233'); assert.equal(b.dataset.cursorStyle,'block');
  assert.match(a.props['--studio-terminal-font'],/Consolas/);
});
test('Both Studio samples and desktop use one scrollbar stylesheet',()=>{
  for(const name of ['src/index.html','src/theme-studio.html']) assert.match(read(name),/href="theme-scrollbars.css"/);
  const css=read('src/theme-scrollbars.css');
  for(const style of ['square','minimal','glass']) assert.ok(css.includes(`data-scrollbar-style="${style}"`));
  assert.match(css,/scrollbar-color: auto/);
  assert.match(read('src/theme-studio.css'),/\.studio-demo-scroll\s*\{[^}]*overflow:scroll/);
  assert.equal((source.match(/\$\{scrollPreviewMarkup\(\)\}/g)||[]).length,2);
});
