const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/theme-studio.js'), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a); return source.slice(a,b);
}
function harness({choice='apply', builtin=false, nameResult='tron-custom', saveError=false, activationError=false, saveWarning='', activationWarning='', importedDesktop=null, confirm=true, otherName=false}={}) {
  const calls=[], messages=[];
  const selected=builtin?'tron':'my-theme';
  const input={value:otherName?'other-theme':selected};
  const api={themeStudioSave:async(name,theme)=>{
    calls.push(['save',name]); if(saveError) throw Error('disk full');
    return {name,theme:{...theme,normalized:true},themes:['tron','my-theme','other-theme',name].filter((v,i,a)=>a.indexOf(v)===i),warning:saveWarning};
  },themeStudioActivate:async(name)=>{calls.push(['activate',name]);if(activationError)throw Error('offline');return {warning:activationWarning};},
  themeStudioExport:async(name)=>{calls.push(['export',name]);return {canceled:false};}, saveSettings:async(patch)=>calls.push(['settings',patch])};
  const context={selected,theme:{colors:{r:1}},originalTheme:{},importedDesktop,activeDesktopThemeName:'tron',activeDesktopPreset:'old',currentRuntimeTheme:null,
    themeCatalog:{all:['tron','my-theme','other-theme'],builtin:['tron'],custom:['my-theme','other-theme']},themeDropdown:{options:[{value:'tron'},{value:'my-theme'},{value:'other-theme'}]},
    get:()=>input,root:{querySelector:()=>null},window:{confirm:()=>confirm},api:()=>api,requestSaveAction:async()=>choice,requestThemeName:async()=>nameResult,
    setThemeOptions:()=>{},refreshInputs:()=>{},resetDesktopPreview:async()=>calls.push(['reset']),updatePreviewSource:()=>{},refreshHistoryAfterCommit:async warning=>warning||'',
    errorMessage:e=>e.message,status:(message,error)=>messages.push({message,error})};
  vm.createContext(context);
  vm.runInContext(section('    async function activateSavedTheme(', '    async function lockThemeFields('),context);
  vm.runInContext(`async function saveDraft(){ const action='save'; ${section('      if (action === "save") {','      if (action === "delete") {')} }`,context);
  return {context,calls,messages,run:()=>context.saveDraft()};
}
test('Save and activate saves first, resets preview and activates saved name only',async()=>{
  const h=harness();await h.run();assert.deepEqual(h.calls,[['save','my-theme'],['reset'],['activate','my-theme']]);
  assert.equal(h.context.currentRuntimeTheme.normalized,true);assert.equal(h.context.activeDesktopThemeName,'my-theme');assert.match(h.messages[0].message,/aktiviert/);
});
test('Save only and export do not activate; cancel does nothing',async()=>{
  for(const [choice,expected] of [['save',[['save','my-theme']]],['export',[['save','my-theme'],['export','my-theme']]],['',[]]]){
    const h=harness({choice});await h.run();assert.deepEqual(h.calls,expected);
  }
});
test('Built-in theme is copied under its new name before activation; cancel naming is safe',async()=>{
  const h=harness({builtin:true});await h.run();assert.deepEqual(h.calls,[['save','tron-custom'],['reset'],['activate','tron-custom']]);assert.ok(h.context.themeCatalog.custom.includes('tron-custom'));
  const canceled=harness({builtin:true,nameResult:''});await canceled.run();assert.deepEqual(canceled.calls,[]);
});
test('Failed save never activates, failed activation reports theme was saved',async()=>{
  const s=harness({saveError:true});await assert.rejects(s.run(),/disk full/);assert.deepEqual(s.calls,[['save','my-theme']]);
  const a=harness({activationError:true});await a.run();assert.match(a.messages[0].message,/gespeichert.*Übernahme fehlgeschlagen.*offline/);assert.equal(a.messages[0].error,true);assert.equal(a.context.activeDesktopThemeName,'tron');assert.equal(a.context.originalTheme.normalized,true);
});
test('Overwrite rejection cancels both save and activation; activity warnings survive both operations',async()=>{
  const c=harness({otherName:true,confirm:false});await c.run();assert.deepEqual(c.calls,[]);
  const h=harness({saveWarning:'save warning',activationWarning:'activate warning'});await h.run();assert.match(h.messages[0].message,/save warning.*activate warning/);
});
test('Activation uses existing imported desktop settings whitelist without preset updates',async()=>{
  const h=harness({importedDesktop:{gridSize:32,presets:[{name:'bad'}],theme:'bad'}});await h.run();assert.equal(h.calls[1][0],'settings');assert.equal(JSON.stringify(h.calls[1][1]),'{"gridSize":32}');assert.equal(h.context.importedDesktop,null);
});
test('Real save dialog exposes three actions and cancellation, resolves only permitted values',async()=>{
  const fn=section('    function requestSaveAction() {','    async function activateSavedTheme(');
  for(const value of ['apply','save','export','cancel','','other']){
    let close,removed=false,shown=false,translated=false;
    const note={};const dialog={setAttribute(){},querySelector(){return note;},addEventListener(type,cb){assert.equal(type,'close');close=cb;},showModal(){shown=true;},remove(){removed=true;},returnValue:value};
    const context={document:{createElement:()=>dialog},root:{appendChild(){}},window:{edexI18n:{translatePage:()=>translated=true}},importedDesktop:null};
    vm.runInNewContext(fn,context);const pending=context.requestSaveAction();assert.ok(shown&&translated);assert.equal(note.hidden,true);assert.match(dialog.innerHTML,/value="apply"/);assert.match(dialog.innerHTML,/value="cancel"[^>]*autofocus/);close();assert.equal(await pending,['apply','save','export'].includes(value)?value:'');assert.ok(removed);
  }
});
