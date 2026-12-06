"""Optional Chromium geometry smoke test; requires Python Playwright and Chromium.
Uses original rendering functions/CSS, substitutes panel contents and Electron IPC.
"""
from pathlib import Path
import json, os, subprocess
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[2]
source = (root / 'src/renderer.js').read_text()
def piece(start, end):
    a = source.index(start)
    return source[a:source.index(end, a)]
# Create two different saved layouts and restore TEST using the real model.
layouts = json.loads(subprocess.check_output(['node', '-e', '''
const p=require('./src/renderer/preset-model');
const box=(gx,gy,gw,gh,zone='workspace',extra={})=>({gx,gy,gw,gh,zone,...extra});
const A={layout:{clock:box(0,0,8,4,'edge',{locked:true}),hwinfo:box(12,5,21,15),ram:box(0,5,8,10,'edge'),taskdock:box(14,32,20,5,'edge'),processes:box(1,20,6,6,'edge',{minimized:true})},uiScale:1,dockEnabled:true,desktopEnabled:false,pathCards:[]};
const B={layout:{clock:box(13,5,10,5),hwinfo:box(25,11,15,12),ram:box(1,5,8,10,'edge')},uiScale:1,dockEnabled:false,desktopEnabled:false,pathCards:[]};
const current={displayLayouts:{1:A},displayLayoutSettings:{1:{gridSize:20,windowZoneEnabled:true,edgeZoneEnabled:true,windowZoneUnit:'raster',windowZoneMargins:{left:10,top:4,right:10,bottom:9}}},taskDockAutoGrow:true,clockPanelFrame:true};
const a=p.capture(current,'TEST',1,A,[1]);const b=p.capture(current,'B',1,B,[1]);
const afterB={...current,...p.apply(current,b,1)};const afterA={...afterB,...p.apply(afterB,a,1)};
console.log(JSON.stringify({A:afterA.displayLayouts[1],B:afterB.displayLayouts[1],settings:afterA}));
'''], cwd=root))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    for dpr in [1,1.5]:
        page = browser.new_page(viewport={'width':1000,'height':800},device_scale_factor=dpr)
        errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_content('<html><body></body></html>')
        page.add_style_tag(path=root/'src/organizer.css')
        page.add_style_tag(path=root/'assets/css/mod_dock.css')
        page.add_script_tag(path=root/'src/renderer/desktop-layout.js')
        page.add_script_tag(path=root/'src/renderer/monitor-layout-settings.js')
        page.add_script_tag(content='''
const state={settings:{},layout:{},pathCards:[],desktopEnabled:false,primary:true};window.edexRendererState=state;
const PANEL_META=Object.fromEntries(['clock','hwinfo','ram','taskdock','processes','dock'].map(id=>[id,{title:id,box:{gx:1,gy:1,gw:4,gh:4}}]));
const noop=()=>{},gridSize=()=>20,vw=x=>x/10,vh=y=>y/8,boxToPx=b=>window.edexDesktopLayout.boxToPx(b),pxFromBox=boxToPx,
pxToGridFields=(...args)=>window.edexDesktopLayout.pxToGridFields(...args),applyBoxPx=(...args)=>window.edexDesktopLayout.applyBoxPx(...args),
workspaceRect=()=>window.edexDesktopLayout.workspaceRect(),panelDisplayTitle=id=>id,escapeHtml=String,cardToolsHtml=()=>'',
panelBody=id=>id==='taskdock'?'<div id="task-dock-panel"><div data-task-dock-items class="task-dock-items"><button class="dock-item">Window</button></div></div>':id,
fabBarHtml=()=>'',exitEdgePanelFocus=noop,closeLiveGrid=noop,stopPluginRuntimes=noop,bindCardTools=noop,applyCardBg=noop,isEdgeZonePanel=()=>false,updateEdgeSnapButton=noop,makeInteractive=noop,clockDisplayMode=()=> 'digital',applyClockMetrics=noop,renderClock=noop,applyRainMetrics=noop,bindCalendar=noop,fillDrivesStage=noop,bindFileSearch=noop,bindPluginPanels=noop,logUiAction=noop,toast=noop,dockEnabled=()=>true;
let writes=0,clamps=0,repacks=0;const persistLayout=async()=>{writes++;},clampPanelToZone=()=>{clamps++;throw Error('unexpected automatic reposition')},snapAllLayoutToGrid=()=>{throw Error('unexpected snap')},normalizeSavedLayout=()=>{repacks++;throw Error('unexpected repack')};
function renderDockItems(){const h=document.querySelector('[data-task-dock-items]');if(h)applyTaskDockSizing(h)}
'''+piece('function styleFromBox(', 'const PANEL_ICON_CHOICES')+piece('function applyTaskDockSizing(', 'function renderTaskDockItems(')+piece('function buildLayout(', '/** Wire optional plugin modules')+piece('function syncDockLayout(', 'async function setDockEnabled(')+'''
function mount(entry,settings){state.settings=window.edexMonitorLayout.effective(settings,1);state.layout=JSON.parse(JSON.stringify(entry.layout));state.preservePresetGeometry=entry.preservePresetGeometry===true;state.presetTaskDockFixed=entry.presetTaskDockFixed===true;if(!state.preservePresetGeometry)syncDockLayout(dockEnabled());
'''+piece('  if (!state.preservePresetGeometry) snapAllLayoutToGrid();','  bindTerminal();')+'''
return Object.fromEntries([...document.querySelectorAll('.hud-card')].map(e=>[e.id,[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight]]));}
''')
        a=page.evaluate('v=>mount(v.A,v.settings)',layouts)
        page.evaluate("""() => {const el=document.createElement('div');el.className='modal_popup settings-modal';el.innerHTML='<table id="settingsEditor"></table><input value="draft">'; window.auditSettings=el; window.auditProjectionStops=0;el.__layoutPreview={stopProjection:()=>window.auditProjectionStops++};document.body.append(el);}""")
        b=page.evaluate('v=>mount(v.B,v.settings)',layouts)
        restored=page.evaluate('v=>mount(v.A,v.settings)',layouts)
        assert a==restored and a!=b,(a,b,restored)
        assert restored['card_hwinfo']==[240,100,420,300],restored
        assert restored['card_taskdock']==[280,640,400,100],restored
        assert 'card_processes' not in restored and 'card_dock' not in restored
        assert page.evaluate('({writes,clamps,repacks})')=={'writes':0,'clamps':0,'repacks':0}
        assert page.evaluate('document.querySelector(".settings-modal")===window.auditSettings && window.auditSettings.querySelector("input").value==="draft"')
        assert not errors,errors
        print(f'Chromium DPR {dpr}: TEST -> B -> TEST: identical DOM rectangles; no automatic save/repack; hidden panels, taskdock size and settings draft preserved.')
        page.close()
    browser.close()
