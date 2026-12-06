"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname,"..");
const load = (relative) => fs.readFileSync(path.join(root,relative),"utf8");

function classes(initial = []) {
  const present = new Set(initial);
  return {
    contains: name => present.has(name),
    add: name => present.add(name),
    remove: name => present.delete(name),
    toggle: (name, active) => active ? present.add(name) : present.delete(name)
  };
}

test("transparent desktop captures tour controls and releases capture after dismissal", () => {
  let visible = false;
  let poll;
  const modes = [];
  const overlay = {
    closest: (selector) => selector.includes(".bockis-panel-tour") ? overlay : null,
    getBoundingClientRect: () => ({left:0, top:0, right:1200, bottom:800})
  };
  const document = {
    body: {classList: classes()},
    visibilityState:"visible",
    elementsFromPoint: () => visible ? [overlay] : [],
    querySelectorAll: selector => visible && selector.includes(".bockis-panel-tour") ? [overlay] : [],
    querySelector: selector => visible && selector.includes(".bockis-panel-tour") ? overlay : null,
    addEventListener() {}
  };
  const window = {
    edex: {setMouseIgnore: mode => modes.push(mode), getCursorClientPoint: () => ({x:500,y:700})},
    addEventListener() {}
  };
  vm.runInNewContext(load("src/panels/panel-registry.js"), {
    window,document,clearInterval(){},setInterval(fn){poll=fn;return 1}
  }, {filename:"panel-registry.js"});
  const registry = window.edexRendererPanels;
  assert.equal(registry.pointHitsHud(500,700),false);
  registry.setupDesktopClickThrough("overlay");
  assert.equal(modes.at(-1),true,"desktop should start click-through");
  visible=true;
  assert.equal(registry.pointHitsHud(500,700),true,"panel tour must be a hit target");
  poll();
  assert.equal(modes.at(-1),false,"tour card clicks must be delivered to Electron");
  visible=false;
  poll();
  assert.equal(modes.at(-1),true,"desktop click-through must return after tour closes");
});

test("resynchronizes native hit-testing when a file drag ends over an interactive panel", () => {
  let poll;
  const listeners = new Map();
  const modes = [];
  const panel = {
    closest: (selector) => selector.includes(".hud-card") ? panel : null,
    getBoundingClientRect: () => ({left:0, top:0, right:500, bottom:500})
  };
  const document = {
    body: {classList: classes()},
    visibilityState:"visible",
    elementsFromPoint: () => [panel],
    querySelectorAll: () => [panel],
    querySelector: () => null,
    addEventListener() {}
  };
  const window = {
    edex: {
      setMouseIgnore: (mode) => modes.push(mode),
      getCursorClientPoint: () => ({x:100,y:100})
    },
    addEventListener: (type, listener) => listeners.set(type, listener)
  };
  vm.runInNewContext(load("src/panels/panel-registry.js"), {
    window,document,clearInterval(){},setInterval(fn){poll=fn;return 1}
  });
  window.edexRendererPanels.setupDesktopClickThrough("overlay");
  poll();
  assert.equal(modes.at(-1),false,"panel should capture input before dragging");

  modes.push(true); // Main-process drag cleanup restores native click-through.
  listeners.get("edex:file-drag-ended")();

  assert.equal(modes.at(-1),false,"panel hit-testing must be restored after the drag");
});

test("first-run and desktop-tour overlays keep mouse input if another hold is released", () => {
  for (const overlayClass of ["bockis-first-run", "bockis-desktop-tour"]) {
    let visible = false;
    let poll;
    let cursor = {x:500,y:700};
    const modes = [];
    const overlay = {
      closest: (selector) => selector.includes(`.${overlayClass}`) ? overlay : null,
      getBoundingClientRect: () => ({left:0, top:0, right:1200, bottom:800})
    };
    const document = {
      body: {classList: classes()},
      visibilityState:"visible",
      elementsFromPoint: x => visible && x >= 0 ? [overlay] : [],
      querySelectorAll: selector => visible && selector.includes(`.${overlayClass}`) ? [overlay] : [],
      querySelector: selector => visible && selector.includes(`.${overlayClass}`) ? overlay : null,
      addEventListener() {}
    };
    const window = {
      edex: {setMouseIgnore: mode => modes.push(mode), getCursorClientPoint: () => cursor},
      addEventListener() {}
    };
    vm.runInNewContext(load("src/panels/panel-registry.js"), {
      window,document,clearInterval(){},setInterval(fn){poll=fn;return 1}
    });
    const registry = window.edexRendererPanels;
    registry.setupDesktopClickThrough("overlay");
    visible = true;
    document.body.classList.add("is-ui-hold");
    poll();
    document.body.classList.remove("is-ui-hold");
    assert.equal(registry.pointHitsHud(500,700),true,`${overlayClass} must remain a mouse target`);
    poll();
    assert.equal(modes.at(-1),false,`${overlayClass} must continue capturing input`);
    cursor = {x:-10,y:700};
    poll();
    assert.equal(modes.at(-1),false,"a modal must retain capture while the cursor is on another display");
    visible = false;
    poll();
    assert.equal(modes.at(-1),true,"click-through must return when the overlay closes");
  }
});

test("a temporary desktop hold cannot release an active wizard's input hold", () => {
  let expire;
  let poll;
  const modes = [];
  const document = {
    body: {classList: classes()},
    visibilityState:"visible",
    elementsFromPoint: () => [],
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener() {}
  };
  const window = {
    edex: {setMouseIgnore: mode => modes.push(mode), getCursorClientPoint: () => ({x:500,y:700})},
    addEventListener() {}
  };
  const context = {
    window,document,clearInterval(){},setInterval(fn){poll=fn;return 1},
    clearTimeout(){},setTimeout(fn){expire=fn;return 1}
  };
  vm.runInNewContext(load("src/panels/panel-registry.js"), context);
  const renderer = load("src/renderer.js");
  const start = renderer.indexOf("let overlayHoldTimer = 0;");
  const end = renderer.indexOf("\nfunction activateDesktopItem(", start);
  assert.ok(start !== -1 && end > start);
  vm.runInNewContext(renderer.slice(start, end), context);
  window.edexRendererPanels.setupDesktopClickThrough("overlay");
  context.holdOverlayHits(100);
  poll();
  assert.equal(modes.at(-1),false,"temporary hold must capture clicks");
  document.body.classList.add("is-ui-hold");
  expire();
  assert.equal(document.body.classList.contains("is-ui-hold"),true,"wizard hold must survive the unrelated timeout");
  poll();
  assert.equal(modes.at(-1),false);
  document.body.classList.remove("is-ui-hold");
  poll();
  assert.equal(modes.at(-1),true,"click-through must resume after all holds end");
});

test("tour explicitly holds mouse input, skip releases it, and highlighted panel remains readable", () => {
  let currentRoot;
  const modes = [];
  const buttons = new Map();
  const document = {
    activeElement: null,
    body: {
      classList: classes(),
      append(node){currentRoot=node;node.isConnected=true}
    },
    querySelector(){return null},
    getElementById(){return null},
    createElement(name){
      return {
        tagName:name.toUpperCase(),
        classList:classes(),
        style:{},
        isConnected:false,
        append(){},
        setAttribute(){},
        remove(){this.isConnected=false},
        set innerHTML(html){
          buttons.clear();
          for(const key of ["skip","next"]){
            const listeners={};
            buttons.set(key,{
              disabled:false,
              addEventListener(type,fn){listeners[type]=fn},
              click(){listeners.click?.()}, focus(){}
            });
          }
        },
        querySelector(selector){
          const match=selector.match(/^\[data-(skip|next)\]$/);
          return match ? buttons.get(match[1]) : null;
        },
        querySelectorAll(){return []}
      };
    },
    addEventListener(){},removeEventListener(){}
  };
  const panel={isConnected:true,getBoundingClientRect:() => ({left:100,top:100,right:420,bottom:400,width:320,height:300})};
  const window={
    edex:{setMouseIgnore: ignore => modes.push(ignore)},
    edexPanelTourProfiles:{weather:{steps:[{id:"intro",titleKey:"test.title",descriptionKey:"test.body",target:"panel"}]}},
    edexI18n:{t:key=>key},
    addEventListener(){},removeEventListener(){}
  };
  vm.runInNewContext(load("src/panel-tour/panel-tour.js"), {window,document,innerWidth:1200,innerHeight:800,console,Event}, {filename:"panel-tour.js"});
  assert.equal(window.edexPanelTour.show("weather",()=>panel),true);
  assert.deepEqual(modes,[false],"tour must immediately disable click-through");
  assert.equal(document.body.classList.contains("is-ui-hold"),true);
  assert.equal(currentRoot.classList.contains("panel-tour-no-target"),false);
  buttons.get("skip").click();
  assert.equal(window.edexPanelTour.isRunning(),false);
  assert.equal(document.body.classList.contains("is-ui-hold"),false);
  assert.equal(currentRoot.isConnected,false);
  // The primary "Weiter" action must work in exactly the same capture state.
  assert.equal(window.edexPanelTour.show("weather",()=>panel),true);
  buttons.get("next").click();
  buttons.get("next").click();
  assert.equal(window.edexPanelTour.isRunning(),false);
  assert.equal(document.body.classList.contains("is-ui-hold"),false);
  // If another modal owns the hold, closing the guide must preserve it.
  document.body.classList.add("is-ui-hold");
  assert.equal(window.edexPanelTour.show("weather",()=>panel),true);
  buttons.get("skip").click();
  assert.equal(document.body.classList.contains("is-ui-hold"),true);
  document.body.classList.remove("is-ui-hold");
  assert.equal(window.edexPanelTour.show("weather",()=>null),false,"a missing panel cannot start a tour");
  let setups = 0;
  assert.equal(window.edexPanelTour.show("weather",()=>panel,{openSetup:()=>{setups++;}}),true);
  panel.isConnected = false;
  buttons.get("next").click();
  assert.equal(setups,0,"a removed panel cannot open a setup");
  buttons.get("skip").click();
  panel.isConnected = true;
  const css=load("src/panel-tour/panel-tour.css");
  assert.match(css,/\.bockis-panel-tour\{[^}]*background:transparent/);
  assert.match(css,/\.panel-tour-no-target\{background:rgba/);
});

test("zone steps spotlight the real zones, back navigation works, and tall cards stay clear of the panel", () => {
  const created = [];
  const buttons = new Map();
  const document = {
    activeElement: null,
    body: {classList: classes(), append(node){node.isConnected=true}},
    querySelector(){return null},
    getElementById(){return null},
    createElement(name){
      const el = {
        tagName:name.toUpperCase(), classList:classes(), style:{}, hidden:false, isConnected:false,
        offsetWidth:400, offsetHeight:300,
        append(){}, setAttribute(){}, remove(){this.isConnected=false},
        set innerHTML(html){
          buttons.clear();
          for (const [,key] of html.matchAll(/data-(skip|back|next)>/g)) {
            const listeners={};
            buttons.set(key,{disabled:false,addEventListener(type,fn){listeners[type]=fn},click(){listeners.click?.()},focus(){}});
          }
        },
        querySelector(selector){
          const match=selector.match(/^\[data-(skip|back|next)\]$/);
          return match ? buttons.get(match[1]) || null : null;
        },
        querySelectorAll(){return []}
      };
      created.push(el);
      return el;
    },
    addEventListener(){},removeEventListener(){}
  };
  const panel={isConnected:true,querySelector:()=>null,getBoundingClientRect:() => ({left:100,top:500,right:420,bottom:760,width:320,height:260})};
  const window={
    edex:{setMouseIgnore(){}},
    edexPanelTourProfiles:{weather:{steps:[{id:"intro",titleKey:"t",descriptionKey:"b",target:"panel"}]}},
    edexI18n:{t:key=>key},
    addEventListener(){},removeEventListener(){}
  };
  vm.runInNewContext(load("src/panel-tour/panel-tour.js"), {window,document,innerWidth:1200,innerHeight:800,console,Event}, {filename:"panel-tour.js"});
  const zoneRect = () => ({x:200,y:100,width:800,height:500});
  assert.equal(window.edexPanelTour.show("weather",()=>panel,{includeCommon:true,zoneRect}),true);
  const [root, spot, zoneMask, card] = created;
  // Panel near the bottom: the 300px card must go above it instead of overlapping it.
  assert.equal(card.style.top,"184px");
  assert.equal(buttons.has("back"),false,"first step has no back button");
  buttons.get("next").click();
  assert.equal(spot.hidden,false);
  assert.equal(spot.style.left,"195px","scale step highlights the central zone, not the panel");
  assert.equal(spot.style.top,"95px");
  buttons.get("next").click();
  assert.equal(zoneMask.hidden,false,"edge step dims the central zone");
  assert.equal(root.classList.contains("panel-tour-edge"),true);
  assert.equal(spot.hidden,true);
  buttons.get("back").click();
  assert.equal(zoneMask.hidden,true);
  assert.equal(root.classList.contains("panel-tour-edge"),false);
  assert.equal(spot.style.left,"195px");
  buttons.get("skip").click();
  assert.equal(window.edexPanelTour.isRunning(),false);
});
