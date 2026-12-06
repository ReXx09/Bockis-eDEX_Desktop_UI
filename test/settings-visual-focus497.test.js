'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const css=read('src/organizer.css');
const polish=css.slice(css.indexOf('/* 4.9.7 Visual Focus Polish:'),css.indexOf('/* 4.9.8:'));
test('visual focus is fixed to the shared settings preview shell, not its contents or theme',()=>{
 assert.match(polish,/\.settings-modal\.settings-clean48 \.settings-main > \.settings-layout-preview\s*\{/);
 assert.match(polish,/--settings-preview-accent:#f2cb62;/);
 assert.match(polish,/border:1px solid var\(--settings-preview-accent\)!important;/);
 assert.match(polish,/\.settings-layout-preview > \.settings-preview-toolbar > h3\s*\{[^}]*color:var\(--settings-preview-accent\)!important;[^}]*font-size:max\(16px,1\.17rem\);/s);
 assert.doesNotMatch(polish,/--color_[rgb]|\bsvg\s*\{|animation\s*:/);
 assert.match(polish,/data-preview-mode="status"[^}]+data-preview-mode="performance"[^}]+border-color:#a38a48!important;/s);
 assert.equal(require('../src/renderer/settings-layout-preview').FOCUS_COLOR,'#72eaff');
});
test('update tour explains the fixed amber preview accent in every supported language',()=>{
 const words={de:/gelbe Überschrift.*gelben Rahmen/,en:/amber heading.*amber frame/,'zh-Hant':/琥珀黃色標題與細框/};
 for(const [lang,regex] of Object.entries(words))assert.match(JSON.parse(read('src/locales/'+lang+'.json'))['firstRun.updateTourText3'],regex);
});
