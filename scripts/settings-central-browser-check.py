from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, shutil
root=Path(__file__).resolve().parents[1]; r=(root/'src/renderer.js').read_text(); helper=r[r.index('function createNavigationAccordion('):r.index('\nfunction setupAddPickerNavigation(')]; f=r[r.index('function openSettings(focusPanel = "") {'):r.index('\nfunction rebuildWorkspace()')]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1600,'height':1000}); errs=[];page.on('pageerror',lambda e: errs.append(str(e)));page.set_content('<html><head></head><body><div id="card_clock"></div></body></html>');
 for css in ['organizer.css','theme-studio.css','frame-layouts.css','theme-scrollbars.css']:
  page.add_style_tag(path=str(root/'src'/css))
 for js in ['renderer/desktop-layout.js','renderer/monitor-layout-settings.js','renderer/performance-profile.js','renderer/performance-manager.js','renderer/connect-manager.js','renderer/settings-layout-preview.js','theme-preview-queue.js','windows-style-preview.js','frame-layouts.js','theme-studio.js']:
  page.add_script_tag(path=str(root/'src'/js))
 theme=json.loads((root/'assets/themes/tron.json').read_text())
 page.evaluate('''theme=>{ window.state={themes:['tron'],themeName:'tron',theme,wallpapers:[{id:'grid',label:'Grid'}],displays:[{id:1,index:0,primary:true,physicalSize:{width:1920,height:1080}}],settings:{locale:'de',wallpaper:'grid',gridSize:32,windowZoneEnabled:true,edgeZoneEnabled:true,windowZoneMargins:{left:4,right:4,top:2,bottom:2},presets:[{name:'Test',layout:{layout:{clock:{x:1,y:1,w:4,h:3}}}}]},displayIndex:0,displayId:1,primary:true,iconView:'grid',layout:{clock:{x:5,y:5,w:8,h:4}},displayUiScale:1};
 window.PANEL_META={clock:{title:'Clock'}}; window.REMOVED_PANELS=new Set();window.taskbarWindowTimer=null;window.escapeHtml=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');window.pageSize=window.workspaceRect=()=>({width:1920,height:1080});window.layoutFitScale=()=>1;window.gridSize=window.settingsGridSize=()=>32;window.pxFromBox=b=>({x:b.x*32,y:b.y*32,w:b.w*32,h:b.h*32});window.panelDisplayTitle=id=>id;window.dockEnabled=()=>true;window.searchFontSize=()=>12;window.rainFontSize=()=>14;window.rainSpeed=()=>1;window.layoutMode=()=> '2k';window.displayUiScale=()=>1;
 for(const k of ['placeCentered','showWindowZonePreview','syncDockLayout','snapAllLayoutToGrid','applyTheme','applyUiMetrics','applyClockMetrics','applyRainMetrics','rebuildWorkspace','setupDesktopClickThrough','toast','renderClock','clearSnapGuides'])window[k]=()=>{};window.confirmStudioDraftClose=()=>true;window.closeSettings=()=>true;window.currentDisplayLayout=()=>({layout:state.layout});window.confirm=()=>true;window.calls=[];window.edex={themeStudioList:async()=>({active:'tron',themes:['tron'],builtinThemes:['tron'],customThemes:[]}),themeStudioLoad:async()=>structuredClone(theme),themeStudioResetPreview:async()=>true,themeStudioPreview:async()=>true,bootstrap:async()=>({settings:state.settings}),getWindowsColors:async()=>({accent:'#0078d4',dark:true}),themeStudioListBackups:async()=>[],themeStudioActivity:async()=>[],themeStudioWindowsRecoveryStatus:async()=>({}),themeStudioWindowsStyleStatus:async()=>({}),getResourceStatus:async()=>({sampleAt:Date.now(),processes:[]}),getConnectManagerStatus:async()=>({running:true,configured:true,stats:{}}),getConnectPreview:async()=>({width:1,height:1,modified:Date.now(),dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='}),getStartWithWindows:async()=>false,getRainmeterStatus:async()=>({installed:false}),checkForUpdates:async()=>({ok:true,updateAvailable:false})};}''',theme)
 for js in ['i18n.js','locales/en.js','locales/de.js','locales/zh-Hant.js']:
  page.add_script_tag(path=str(root/'src'/js))
 page.evaluate("edexI18n.setLocale('de')")
 page.add_script_tag(content=helper+'\n'+f);page.evaluate('openSettings()');page.locator('.settings-clean-mode input').check();
 page.wait_for_timeout(100); print('initial errors',errs)
 ids=page.locator('[data-submenu]').evaluate_all('(els)=>els.map(e=>e.dataset.submenu)');print('menus',ids)
 def click(id):page.locator(f'[data-submenu="{id}"]').evaluate('(e)=>e.click()')
 shell=page.locator('.settings-layout-preview');page.evaluate('window.originalPreview=document.querySelector(".settings-layout-preview")');
 for id in ids:
  click(id); page.wait_for_timeout(60)
  assert page.locator('[data-submenu][aria-current="true"]').count()==1,id
  assert page.locator('.settings-view-panel:not([hidden])').count()==1,id
  assert shell.count()==1 and shell.is_visible(),id
  assert page.evaluate('originalPreview===document.querySelector(".settings-layout-preview")'),id
  assert shell.locator(':scope > .settings-preview-slot:not([hidden]), :scope > .settings-preview-geometry:not([hidden]), :scope > .settings-preview-empty:not([hidden])').count()==1,id
  print(id,shell.get_attribute('data-preview-mode'),page.locator('.settings-view-panel:not([hidden])').get_attribute('data-settings-panel'))
 # Combined save: a failed IPC leaves both drafts open, and retry commits them together.
 page.evaluate("""() => {window.combinedCalls=[];window.combinedFail=true;window.closeCount=0;window.closeSettings=()=>{closeCount++;return true;};edex.saveSettings=async patch=>{combinedCalls.push(structuredClone(patch));if(combinedFail)throw Error('simulated disk failure');const {performanceCommit,...general}=patch;return {settings:{...state.settings,...general,displayPerformanceProfiles:{1:performanceCommit.draft}},themeName:patch.theme,theme:state.theme,displays:state.displays};};edex.savePerformanceProfile=async()=>{throw Error('unexpected second write');};}""")
 click('background');page.locator('#set-rain-font').fill('18');click('performance');page.locator('[data-performance-mode=eco]').click()
 page.locator('#set-save').click();page.wait_for_function("combinedCalls.length===1 && document.querySelector('#settings-save-status').textContent.includes('simulated disk failure')")
 assert page.evaluate('closeCount')==0;assert page.locator('#set-rain-font').input_value()=='18';assert page.locator('[data-performance-mode=eco]').get_attribute('aria-pressed')=='true';assert page.evaluate('state.settings.displayPerformanceProfiles===undefined')
 page.evaluate('combinedFail=false');page.locator('#set-save').click();page.wait_for_function('closeCount===1');assert page.evaluate('combinedCalls.length')==2
 assert page.evaluate('state.settings.rainFontSize')==18;assert page.evaluate('state.settings.displayPerformanceProfiles[1].sensorMs')==6000;assert page.locator('#settings-save-status').get_attribute('data-performance-dirty')=='false'
 print('combined save failure/retry passed')
 click('studio-colors');page.wait_for_timeout(300);print('studio status',page.locator('[data-id="status"]').inner_text());print('studio page',page.locator('.theme-studio-in-settings').get_attribute('data-active-studio-page'));print('windows host',page.locator('.windows-style-preview-host').inner_text()[:100]);
 assert page.locator('.theme-studio-in-settings').get_attribute('data-active-studio-page')=='colors'; assert page.locator('.studio-preview-drawer').count()==0
 click('scale-zone'); left=page.locator('#set-zone-left');before=int(left.input_value());page.locator('[data-pad-side="left"]').click();assert int(left.input_value())==before-1
 click('studio-colors'); page.locator('[data-color="accent"]').evaluate("e=>{e.value='#ff5500';e.dispatchEvent(new Event('input',{bubbles:true}));}");print('color',page.locator('.studio-preview:not(.studio-compare-preview)').evaluate('(e)=>e.style.getPropertyValue("--studio-accent")'));assert page.locator('.studio-preview:not(.studio-compare-preview)').evaluate('(e)=>e.style.getPropertyValue("--studio-accent")')=='#ff5500'
 click('windows-style');print('windows text',page.locator('.windows-style-preview-host').inner_text()[:150]);assert page.locator('.windows-style-preview-host').is_visible();
 click('presets');page.locator('#set-preset').select_option('Test');page.locator('.settings-preset-overview-open').click();assert page.locator('.settings-preset-compare-inline').is_visible();assert page.locator('dialog.settings-preset-compare-dialog').count()==0
 click('connect');page.wait_for_timeout(200);assert page.locator('.settings-connect-png').is_visible();click('performance');page.wait_for_timeout(100);assert not page.locator('.settings-connect-png').is_visible()
 click('startup');page.locator('#set-check-updates').click();page.wait_for_timeout(100);assert 'Keine neue' in page.locator('#set-update-status').inner_text()
 click('scale-zone');
 if os.environ.get('BOCKIS_SCREENSHOT'): page.screenshot(path=os.environ['BOCKIS_SCREENSHOT'])
 print('ERRORS',errs);assert not errs
 browser.close()
