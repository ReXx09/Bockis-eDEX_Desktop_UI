# Optional browser regression: python -m pip install playwright; install Chromium separately.
# Run with python test/manual/settings-ux45-smoke.py from the project root.
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, shutil
root=Path(__file__).resolve().parents[2];out=Path(os.environ.get('BOCKIS_SMOKE_OUT', '/tmp/bockis-ux45'));out.mkdir(parents=True,exist_ok=True); r=(root/'src/renderer.js').read_text(); helper=r[r.index('function createNavigationAccordion('):r.index('\nfunction setupAddPickerNavigation(')]; f=r[r.index('function openSettings(focusPanel = "") {'):r.index('\nfunction rebuildWorkspace()')]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1600,'height':1000}); errs=[];page.on('pageerror',lambda e: errs.append(str(e)));page.set_content('<html><head></head><body><div id="card_clock"></div></body></html>');page.set_default_timeout(4000);
 for css in ['organizer.css','theme-studio.css','frame-layouts.css','theme-scrollbars.css']:
  page.add_style_tag(path=str(root/'src'/css))
 for js in ['renderer/desktop-layout.js','renderer/monitor-layout-settings.js','renderer/performance-profile.js','renderer/performance-manager.js','renderer/connect-manager.js','renderer/settings-layout-preview.js','theme-preview-queue.js','windows-style-preview.js','frame-layouts.js','theme-studio.js']:
  page.add_script_tag(path=str(root/'src'/js))
 theme=json.loads((root/'assets/themes/tron.json').read_text())
 page.evaluate('''theme=>{ window.state={themes:['tron'],themeName:'tron',theme,wallpapers:[{id:'grid',label:'Grid'}],displays:[{id:1,index:0,primary:true,physicalSize:{width:1920,height:1080}}],settings:{locale:'de',wallpaper:'grid',gridSize:32,windowZoneEnabled:true,edgeZoneEnabled:true,windowZoneMargins:{left:4,right:4,top:2,bottom:2},presets:[{name:'Test',layout:{layout:{clock:{x:1,y:1,w:4,h:3}}}}]},displayIndex:0,displayId:1,primary:true,iconView:'grid',layout:{clock:{x:5,y:5,w:8,h:4}},displayUiScale:1};
 window.PANEL_META={clock:{title:'Clock'}}; window.REMOVED_PANELS=new Set();window.taskbarWindowTimer=null;window.escapeHtml=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');window.pageSize=window.workspaceRect=()=>({width:1920,height:1080});window.layoutFitScale=()=>1;window.gridSize=window.settingsGridSize=()=>32;window.pxFromBox=b=>({x:b.x*32,y:b.y*32,w:b.w*32,h:b.h*32});window.panelDisplayTitle=id=>id;window.dockEnabled=()=>true;window.searchFontSize=()=>12;window.rainFontSize=()=>14;window.rainSpeed=()=>1;window.layoutMode=()=> '2k';window.displayUiScale=()=>1;
 for(const k of ['placeCentered','showWindowZonePreview','syncDockLayout','snapAllLayoutToGrid','applyTheme','applyUiMetrics','applyClockMetrics','applyRainMetrics','rebuildWorkspace','setupDesktopClickThrough','toast','renderClock','clearSnapGuides'])window[k]=()=>{};window.confirmStudioDraftClose=()=>true;window.closeSettings=()=>true;window.currentDisplayLayout=()=>({layout:state.layout});window.confirm=()=>true;window.calls=[];window.edex={themeStudioList:async()=>({active:'tron',themes:['tron'],builtinThemes:['tron'],customThemes:[]}),themeStudioLoad:async()=>structuredClone(theme),themeStudioResetPreview:async()=>true,themeStudioPreview:async()=>true,bootstrap:async()=>({settings:state.settings}),getWindowsColors:async()=>({accent:'#0078d4',dark:true}),themeStudioListBackups:async()=>[],themeStudioActivity:async()=>[],themeStudioWindowsRecoveryStatus:async()=>({}),themeStudioWindowsStyleStatus:async()=>({}),getResourceStatus:async()=>({sampleAt:Date.now(),processes:[]}),getConnectManagerStatus:async()=>({running:true,configured:true,stats:{}}),getConnectPreview:async()=>({width:1,height:1,modified:Date.now(),dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='}),getStartWithWindows:async()=>false,getRainmeterStatus:async()=>({installed:false}),checkForUpdates:async()=>({ok:true,updateAvailable:false})};}''',theme)
 for js in ['locales/legacy-compat.js','i18n.js','locales/en.js','locales/de.js','locales/zh-Hant.js']:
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


 click('scale-zone'); page.locator('.settings-preview-options input').nth(1).uncheck();left=page.locator('#set-zone-left');before=int(left.input_value());page.locator('[data-pad-side=left]').click();assert int(left.input_value())==before-1;page.locator('.settings-preview-options input').nth(1).check()
 page.locator('.settings-preview-options input').nth(2).check();assert page.locator('[data-pad-side=left]').is_disabled();assert 'Gespeichert' in page.locator('.settings-preview-mode').inner_text();page.locator('.settings-preview-options input').nth(2).uncheck()
 click('dock'); page.locator('#set-dock-frame').select_option('trapezoid');assert page.locator('[data-dock-frame=trapezoid]').count()==1;page.locator('#set-dock-frame').select_option('rect');assert page.locator('[data-dock-frame=rect]').get_attribute('rx')=='0'
 click('live-grid');page.locator('#set-live-grid-opacity').fill('80');assert page.locator('#settings-draft-grid path').get_attribute('opacity')=='0.8';page.locator('#set-live-grid-opacity').fill('15');assert page.locator('#settings-draft-grid path').get_attribute('opacity')=='0.15'
 page.locator('.settings-search input').fill('Akzentfarbe');assert page.locator('[data-submenu=studio-colors]').is_visible();page.locator('.settings-search input').fill('zzzz12345');assert 'Keine passenden' in page.locator('.settings-search-feedback').inner_text();page.locator('.settings-search input').fill('')
 click('performance');page.locator('[data-performance-mode=eco]').click();assert 'Leistungsprofil' in page.locator('#settings-save-status').inner_text()
 click('scale-zone');page.locator('.settings-preview-expand').click();click('grid');assert 'settings-preview-expanded' in page.locator('.settings-main').get_attribute('class');click('studio-colors');assert 'settings-preview-expanded' in page.locator('.settings-main').get_attribute('class');page.locator('.settings-preview-expand').click();page.wait_for_timeout(200);assert page.locator('.studio-preview:not(.studio-compare-preview)').is_visible()
 page.locator('[data-color=accent]').evaluate("e=>{e.value='#ff5500';e.dispatchEvent(new Event('input',{bubbles:true}));}");assert page.locator('.studio-preview:not(.studio-compare-preview)').evaluate('(e)=>e.style.getPropertyValue("--studio-accent")')=='#ff5500'
 # realistic theme variables for the isolated renderer harness
 page.add_style_tag(content=':root{--color_r:212;--color_g:120;--color_b:78;--color_text_r:237;--color_text_g:190;--color_text_b:165;--color_text:#edbea5;--color_secondary_text:#cfad9c;--color_button_text:#edbea5;--color_heading_text:#f5c5a5;--color_light_black:#111413;--panel-bg:#121514;--panel-text:#edbea5;}body{background:#0b100f;color:#edbea5;font-family:Arial,sans-serif;}')
 page.evaluate("openSettings('theme-library')");assert page.locator('[data-submenu=theme-library]').get_attribute('aria-current')=='true';assert page.evaluate('originalPreview===document.querySelector(".settings-layout-preview")')
 click('studio-colors');page.screenshot(path=str(out/'theme.png'));click('studio-panels');page.screenshot(path=str(out/'panel-design.png'));click('scale-zone');page.screenshot(path=str(out/'layout.png'))
 # Direct pixel editor shares the canonical raster fields with D-pad and mouse.
 click('scale-zone');page.locator('.settings-zone-direct').evaluate('(e)=>e.open=true');px=page.locator('[data-zone-pixels=left]');px.fill('145');px.press('Tab');assert page.locator('#set-zone-left').input_value()=='5';assert px.input_value()=='160';page.locator('[data-zone-minus=left]').click();assert page.locator('#set-zone-left').input_value()=='4';page.locator('[data-zone-plus=left]').click();assert page.locator('#set-zone-left').input_value()=='5';page.locator('.settings-preview-options input').nth(2).check();assert px.is_disabled();page.locator('.settings-preview-options input').nth(2).uncheck();page.locator('.settings-zone-direct summary').scroll_into_view_if_needed();page.screenshot(path=str(out/'direct.png'));page.locator('.settings-zone-direct summary').click()
 # All six backgrounds and saved comparison; no extra preview host.
 page.evaluate("state.wallpapers=['grid','solid','scanlines','radial','hex','gradient'].map(id=>({id,label:id})); const sel=document.querySelector('#set-wall');sel.replaceChildren(...state.wallpapers.map(w=>new Option(w.label,w.id)));sel.value='grid';")
 click('background')
 assert not page.locator('.settings-preview-options input').nth(0).is_checked()
 assert not page.locator('.settings-preview-options input').nth(1).is_checked()
 for kind in ['grid','solid','scanlines','radial','hex','gradient']:
  page.locator('#set-wall').select_option(kind);assert page.locator('[data-wallpaper-kind]').get_attribute('data-wallpaper-kind')==kind
 page.locator('#set-rain-font').fill('22');page.locator('#set-rain-speed').fill('2,5')
 assert page.locator('.settings-rain-sample').evaluate("e=>e.style.getPropertyValue('--rain-font')")=='22px'
 assert page.locator('.settings-rain-sample').evaluate("e=>e.style.getPropertyValue('--rain-duration')")=='3.2s'
 page.locator('.settings-preview-options input').nth(2).check();assert page.locator('[data-wallpaper-kind]').get_attribute('data-wallpaper-kind')=='grid';assert page.locator('.settings-rain-sample').evaluate("e=>e.style.getPropertyValue('--rain-font')")=='14px';page.locator('.settings-preview-options input').nth(2).uncheck()
 page.screenshot(path=str(out/'background.png'))
 click('scale-zone');assert page.locator('.settings-preview-options input').nth(0).is_checked();assert page.locator('.settings-preview-options input').nth(1).is_checked()
 # Global save must open the real theme save dialog without discarding other drafts.
 page.locator('.settings-preview-expand').click();page.locator('#set-save').click();page.locator('.studio-save-dialog').wait_for();assert 'settings-preview-expanded' not in page.locator('.settings-main').get_attribute('class');assert page.locator('#set-rain-font').input_value()=='22';assert page.locator('#settings-save-status').get_attribute('data-theme-dirty')=='true';page.locator('.studio-save-dialog button[value=cancel]').click();page.wait_for_timeout(100);assert page.locator('#settings-save-status').get_attribute('data-theme-dirty')=='true';assert page.locator('#set-rain-speed').input_value()=='2,5'
 click('scale-zone');page.set_viewport_size({'width':1024,'height':768});page.locator('#set-settings-width').evaluate("e=>e.dispatchEvent(new Event('input',{bubbles:true}))");assert shell.is_visible();page.screenshot(path=str(out/'small.png'))
 # Complete the explicit theme-save step and global settings/profile commit using isolated IPC stubs.
 page.set_viewport_size({'width':1600,'height':1000});page.evaluate('''() => {window.savedCalls=[];window.closedCount=0;window.closeSettings=()=>{closedCount++;return true;};edex.themeStudioSave=async(name,theme)=>{savedCalls.push('theme');return {name,theme,themes:['tron',name]};};edex.saveSettings=async patch=>{savedCalls.push('combined');return {settings:{...state.settings,...patch,displayPerformanceProfiles:{1:patch.performanceCommit.draft}},themeName:patch.theme,theme:state.theme,displays:state.displays};};edex.savePerformanceProfile=async profile=>{savedCalls.push('profile');return {profile,displayPerformanceProfiles:{1:profile}};};}''')
 page.locator('#set-save').click();page.locator('.studio-save-dialog button[value=save]').click();page.locator('dialog[open] input[name=name]').fill('tron-ux45-test');page.locator('dialog[open] button[value=save]').click();page.wait_for_function("document.querySelector('#settings-save-status').dataset.themeDirty==='false'");assert page.evaluate('savedCalls')==['theme'];assert page.locator('#set-rain-speed').input_value()=='2,5'
 page.locator('#set-save').click();page.wait_for_function('closedCount===1');assert page.evaluate('savedCalls')==['theme','combined'];assert page.evaluate('state.settings.rainSpeed')==2.5;assert page.evaluate('state.settings.displayPerformanceProfiles[1].sensorMs')==6000
 print('ERRORS',errs);assert not errs;print('UX45 browser regression passed');browser.close()
