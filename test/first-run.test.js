"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { loadSettings, saveSettings } = require("../lib/settings-store");

test("new user profile requires onboarding, existing profiles do not", t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"bockis-first-run-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  assert.equal(loadSettings(dir).firstRun.completed,false);
  fs.writeFileSync(path.join(dir,"organizer-settings.json"),JSON.stringify({theme:"tron",locale:"de"}));
  assert.equal(loadSettings(dir).firstRun.completed,true);
});
test("first-run state remains intact when other settings are saved", t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"bockis-first-run-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  saveSettings(dir,{firstRun:{completed:true,showTips:false,windowsIntegrationRequested:true},locale:"en"});
  saveSettings(dir,{snapGap:20});
  assert.deepEqual(loadSettings(dir).firstRun,{schemaVersion:1,completed:true,showTips:false,windowsIntegrationRequested:true});
});
test("first-run ignores invalid field structures", t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"bockis-first-run-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  saveSettings(dir,{firstRun:"bad"});
  assert.deepEqual(loadSettings(dir).firstRun,{schemaVersion:1,completed:false,showTips:true,windowsIntegrationRequested:false});
});
test("all three languages contain identical first-run keys", ()=>{
  const locales=["en","de","zh-Hant"].map(lang=>JSON.parse(fs.readFileSync(path.join(__dirname,"..","src","locales",`${lang}.json`),"utf8")));
  const english=Object.keys(locales[0]).filter(k=>k.startsWith("firstRun.")).sort();
  assert.ok(english.length>=30);
  for (const loc of locales) assert.deepEqual(Object.keys(loc).filter(k=>k.startsWith("firstRun.")).sort(),english);
});

test("wizard advances, reports a failed save, retries, and can be skipped", async () => {
  const held = new Set();
  const buttons = new Map();
  const fields = new Map();
  const errorMessage = {textContent:""};
  const control = () => ({
    disabled:false,
    handlers:{},
    addEventListener(type, handler){this.handlers[type]=handler;},
    focus(){},
    click(){if(!this.disabled) return this.handlers.click?.();}
  });
  let root;
  const document = {
    body:{
      classList:{
        contains:name=>held.has(name),
        add:name=>held.add(name),
        remove:name=>held.delete(name)
      },
      appendChild(node){node.isConnected=true;}
    },
    getElementById:()=>root?.isConnected ? root : null,
    createElement(){
      root={
        isConnected:false,
        setAttribute(){},
        remove(){this.isConnected=false;},
        set innerHTML(value){
          this.markup=value;
          buttons.clear();
          fields.clear();
          errorMessage.textContent="";
          for(const [,name,attributes] of value.matchAll(/data-action="([^"]+)"([^>]*)>/g)){
            const button=control();
            button.disabled=/\bdisabled\b/.test(attributes);
            buttons.set(name,button);
          }
          for(const [,name] of value.matchAll(/data-field="([^"]+)"/g)) fields.set(name,control());
        },
        querySelector(selector){
          if(selector===".fr-error") return errorMessage;
          const match=selector.match(/^\[data-(action|field)='([^']+)'\]$/);
          return match ? (match[1]==="action" ? buttons : fields).get(match[2]) || null : null;
        },
        querySelectorAll(selector){return selector==="button" ? [...buttons.values()] : [];}
      };
      return root;
    }
  };
  let fail = true;
  const saved = [];
  const window = {
    edex:{
      setMouseIgnore(){},
      saveSettings:async patch=>{
        if(fail) throw new Error("Zugriff verweigert");
        saved.push(patch);
        return {settings:patch};
      }
    },
    edexI18n:{
      t:(key, params)=>params?.message ? `${key}: ${params.message}` : key,
      setLocale(){},
      translatePage(){}
    }
  };
  const source=fs.readFileSync(path.join(__dirname,"..","src","first-run","first-run.js"),"utf8");
  vm.runInNewContext(source,{window,document});
  const state={settings:{locale:"de",theme:"tron",firstRun:{completed:false,showTips:false}},themes:["tron"],displays:[]};

  await window.edexFirstRun.open({state});
  assert.equal(held.has("is-ui-hold"),true);
  assert.match(root.markup,/1 \/ 6/);
  buttons.get("next").click();
  assert.match(root.markup,/2 \/ 6/);
  buttons.get("back").click();
  assert.match(root.markup,/1 \/ 6/);
  for(let i=0;i<5;i++) buttons.get("next").click();
  assert.match(root.markup,/6 \/ 6/);
  await buttons.get("next").click();
  assert.match(errorMessage.textContent,/Zugriff verweigert/);
  assert.equal(root.isConnected,true);
  assert.equal(held.has("is-ui-hold"),true);
  fail=false;
  await buttons.get("next").click();
  assert.equal(saved[0].firstRun.completed,true);
  assert.equal(saved[0].theme,"tron");
  assert.equal(root.isConnected,false);
  assert.equal(held.has("is-ui-hold"),false);

  await window.edexFirstRun.open({state,force:true});
  await buttons.get("skip").click();
  assert.equal(saved[1].firstRun.completed,true);
  assert.equal(saved[1].firstRun.showTips,false);
  assert.equal(root.isConnected,false);
  assert.equal(held.has("is-ui-hold"),false);
});
