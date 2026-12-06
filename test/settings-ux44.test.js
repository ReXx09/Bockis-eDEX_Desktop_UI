'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const source=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
test('legacy Theme Studio entry point routes to the trusted calling monitor, never creates a window',()=>{
 const main=source('main.js');const messages=[];let focused=0;
 const target={isDestroyed:()=>false,webContents:{send:(...args)=>messages.push(args)},focus:()=>focused++};
 const handlers={};const context={windows:new Map([[1,target]]),ipcMain:{handle:(name,fn)=>handlers[name]=fn},requireTrustedWindow:event=>event.window};
 vm.runInNewContext(main.slice(main.indexOf('function showThemeStudio('),main.indexOf('\nipcMain.handle("theme-studio-list"')),context);
 assert.equal(handlers['theme-studio-open']({window:target}),true);assert.deepEqual(messages,[['open-monitor-settings','theme-library']]);assert.equal(focused,1);
 assert.throws(()=>handlers['theme-studio-open']({window:{isDestroyed:()=>false}}),/Monitorfenster/);
 assert.doesNotMatch(main,/themeStudioWindow\s*=\s*new BrowserWindow/);
});
test('UX localization has complete labels for preview context and search feedback',()=>{
 for(const locale of ['de','en','zh-Hant']){const d=JSON.parse(source('src/locales/'+locale+'.json'));for(const key of ['modeGeometry','modeTheme','modeWindows','modePresets','modeConnect','modePerformance','modeStatus','draftState','savedState','padHiddenEditable','testActions'])assert.ok(d['settings.live.'+key],locale+':'+key);assert.match(d['settings.ux.searchMatches'],/\{count\}/);assert.ok(d['settings.ux.noResults']);}
});
