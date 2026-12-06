from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, shutil
root=Path(__file__).resolve().parents[1]; r=(root/'src/renderer.js').read_text(); helper=r[r.index('function createNavigationAccordion('):r.index('\nfunction setupAddPickerNavigation(')]; f=r[r.index('function openSettings(focusPanel = "") {'):r.index('\nfunction rebuildWorkspace()')]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1600,'height':1000}); errs=[];page.on('pageerror',lambda e: errs.append(str(e)));page.set_content('<html><head></head><body><div id="card_clock"></div></body></html>');
 for css in ['organizer.css','theme-studio.css','frame-layouts.css','theme-scrollbars.css']:
  page.add_style_tag(path=str(root/'src'/css))
 for js in ['renderer/background-designs.js','renderer/settings-design-picker.js','renderer/desktop-layout.js','renderer/monitor-layout-settings.js','renderer/performance-profile.js','renderer/performance-manager.js','renderer/connect-manager.js','renderer/settings-layout-preview.js','theme-preview-queue.js','windows-style-preview.js','frame-layouts.js','theme-studio.js']:
  page.add_script_tag(path=str(root/'src'/js))
 theme=json.loads((root/'assets/themes/tron.json').read_text())
 page.evaluate('''theme=>{ window.state={themes:['tron'],themeName:'tron',theme,wallpapers:[{id:'grid',label:'Grid'}],displays:[{id:1,index:0,primary:true,physicalSize:{width:1920,height:1080}}],settings:{locale:'de',wallpaper:'grid',gridSize:32,windowZoneEnabled:true,edgeZoneEnabled:true,windowZoneMargins:{left:4,right:4,top:2,bottom:2},presets:[{name:'Test',layout:{layout:{clock:{x:1,y:1,w:4,h:3}}}}]},displayIndex:0,displayId:1,primary:true,iconView:'grid',layout:{clock:{x:5,y:5,w:8,h:4}},displayUiScale:1};
 window.PANEL_META={clock:{title:'Clock'}}; window.REMOVED_PANELS=new Set();window.taskbarWindowTimer=null;window.escapeHtml=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');window.pageSize=window.workspaceRect=()=>({width:1920,height:1080});window.layoutFitScale=()=>1;window.gridSize=window.settingsGridSize=()=>32;window.pxFromBox=b=>({x:b.x*32,y:b.y*32,w:b.w*32,h:b.h*32});window.panelDisplayTitle=id=>id;window.dockEnabled=()=>true;window.searchFontSize=()=>12;window.rainFontSize=()=>14;window.rainSpeed=()=>1;window.layoutMode=()=> '2k';window.displayUiScale=()=>1;
 for(const k of ['placeCentered','showWindowZonePreview','syncDockLayout','snapAllLayoutToGrid','applyTheme','applyUiMetrics','applyClockMetrics','applyRainMetrics','rebuildWorkspace','setupDesktopClickThrough','toast','renderClock','clearSnapGuides'])window[k]=()=>{};window.confirmStudioDraftClose=()=>true;window.closeSettings=()=>true;window.currentDisplayLayout=()=>({layout:state.layout});window.confirm=()=>true;window.calls=[];window.edex={themeStudioList:async()=>({active:'tron',themes:['tron'],builtinThemes:['tron'],customThemes:[]}),themeStudioLoad:async()=>structuredClone(theme),themeStudioResetPreview:async()=>true,themeStudioPreview:async()=>true,bootstrap:async()=>({settings:state.settings}),getWindowsColors:async()=>({accent:'#0078d4',dark:true}),themeStudioListBackups:async()=>[],themeStudioActivity:async()=>[],themeStudioWindowsRecoveryStatus:async()=>({}),themeStudioWindowsStyleStatus:async()=>({}),getResourceStatus:async()=>({sampleAt:Date.now(),processes:[]}),getConnectManagerStatus:async()=>({running:true,configured:true,stats:{}}),getConnectPreview:async()=>({width:1,height:1,modified:Date.now(),dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='}),getStartWithWindows:async()=>false,getRainmeterStatus:async()=>({installed:false}),checkForUpdates:async()=>({ok:true,updateAvailable:false})};}''',theme)
 for js in ['locales/legacy-compat.js','i18n.js','locales/en.js','locales/de.js','locales/zh-Hant.js']:
  page.add_script_tag(path=str(root/'src'/js))
 page.evaluate("edexI18n.setLocale('de')")
 themes={p.stem:json.loads(p.read_text()) for p in sorted((root/'assets/themes').glob('*.json'))}
 page.evaluate("""themes=>{window.allThemes=themes;state.themes=Object.keys(themes);window.edexRendererState=state;edex.themeStudioList=async()=>({active:'tron',themes:state.themes,builtinThemes:state.themes,customThemes:[]});edex.themeStudioLoad=async n=>structuredClone(themes[n]);}""",themes)

 page.add_script_tag(content=helper+'\n'+f);page.evaluate("openSettings('theme-library')")
 shell=page.locator('.settings-layout-preview');preview=page.locator('.studio-preview:not(.studio-compare-preview)')
 page.wait_for_function("document.querySelectorAll('.studio-library-row').length===22 && !document.querySelector('.theme-studio-in-settings').__bockisIsBusy()")
 assert shell.count()==1

 page.locator('[data-submenu=studio-panels]').evaluate('(e)=>e.click()')
 studio=page.locator('.theme-studio-in-settings');field=lambda k:studio.locator(f'[data-studio-picker="{k}"]');select=lambda k:studio.locator(f'[data-theme-setting="{k}"]');tile=lambda k,v:field(k).locator(f'button[data-value="{v}"]')
 assert studio.locator('.studio-visual-field').count()==5
 assert studio.locator('details.settings-design-picker[open]').count()==0
 assert studio.get_attribute('data-theme-dirty')=='false'
 page.evaluate("()=>{window.previewIPC=0;window.previewStacks=[];edex.themeStudioPreview=async()=>{previewIPC++;previewStacks.push(new Error().stack);return true;};}")
 for key,attr,count in [('panelStyle','data-panel-style',9),('frameLayout','data-frame-layout',7),('scrollbarVariant','data-scrollbar-style',4)]:
  old=select(key).input_value();field(key).locator('summary').click();page.wait_for_timeout(60)
  assert field(key).locator('button').count()==count,key
  assert field(key).locator('button .settings-design-sample').first.evaluate('(e)=>e.getBoundingClientRect().height')>=48
  vals=field(key).locator('button').evaluate_all('(es)=>es.map(e=>e.dataset.value)');v=next(x for x in vals if x!=old and x!='auto')
  tile(key,v).hover();page.wait_for_timeout(420)
  assert preview.get_attribute(attr)==v,(key,attr,v,preview.get_attribute(attr))
  assert select(key).input_value()==old and studio.get_attribute('data-theme-dirty')=='false'
  assert 'Unverbindliche Vorschau' in shell.locator('[data-id="preview-source"]').inner_text()
  field(key).locator('summary').hover();assert preview.get_attribute(attr)==old
  assert page.evaluate('previewIPC')==0,page.evaluate('previewStacks')
  page.keyboard.press('Escape') if field(key).locator('summary').evaluate('(e)=>e===document.activeElement') else field(key).locator('summary').click()
 # open panel gallery, screenshot, then keyboard select a different frame
 field('panelStyle').locator('summary').click();page.wait_for_timeout(100)
 if not field('panelStyle').locator('details').evaluate('(e)=>e.open'):field('panelStyle').locator('summary').click()
 page.wait_for_timeout(100)
 page.screenshot(path=os.environ.get('BOCKIS_PANEL_SHOT','/tmp/bock4910-panels.png'))
 old=select('panelStyle').input_value();v='rounded' if old!='rounded' else 'double';tile('panelStyle',v).focus();page.wait_for_timeout(350);page.keyboard.press('Enter');assert select('panelStyle').input_value()==v and preview.get_attribute('data-panel-style')==v
 assert studio.get_attribute('data-theme-dirty')=='true'
 # Font names AND sample glyphs use each requested font. Selection closes the dropdown.
 field('font_main').locator('summary').click();page.wait_for_timeout(80);assert studio.locator('details.settings-design-picker[open]').count()==1
 assert field('font_main').locator('button').count()>=11
 assert 'Segoe UI' in tile('font_main','Segoe UI').locator('.settings-design-label').evaluate('(e)=>getComputedStyle(e).fontFamily')
 assert tile('font_main','Consolas').locator('.studio-font-sample').evaluate('(e)=>e.style.fontFamily').startswith('Consolas') or 'Consolas' in tile('font_main','Consolas').locator('.studio-font-sample').evaluate('(e)=>e.style.fontFamily')
 old=select('font_main').input_value();font='Segoe UI' if old!='Segoe UI' else 'Consolas';tile('font_main',font).hover();page.wait_for_timeout(400);assert font in preview.evaluate('(e)=>e.style.getPropertyValue("--studio-main-font")');assert select('font_main').input_value()==old
 page.screenshot(path=os.environ.get('BOCKIS_FONT_SHOT','/tmp/bock4910-fonts.png'))
 tile('font_main',font).click();page.wait_for_timeout(80);assert select('font_main').input_value()==font and not field('font_main').locator('details').evaluate('(e)=>e.open')
 # Terminal font, cancellation and reset on navigation
 field('terminalFont').locator('summary').focus();page.keyboard.press('ArrowDown');page.wait_for_timeout(80);assert field('terminalFont').locator('button').first.evaluate('(e)=>e===document.activeElement');page.keyboard.press('End');assert field('terminalFont').locator('button').last.evaluate('(e)=>e===document.activeElement');page.keyboard.press('Escape');assert not field('terminalFont').locator('details').evaluate('(e)=>e.open');field('terminalFont').locator('summary').click();page.wait_for_timeout(80);old=select('terminalFont').input_value();v='Consolas' if old!='Consolas' else 'Fira Mono';tile('terminalFont',v).hover();page.wait_for_timeout(400);assert v in preview.evaluate('(e)=>e.style.getPropertyValue("--studio-terminal-font")');page.locator('[data-submenu=background]').evaluate('(e)=>e.click()');page.wait_for_timeout(50);assert old in preview.evaluate('(e)=>e.style.getPropertyValue("--studio-terminal-font")');assert select('terminalFont').input_value()==old
 page.locator('[data-submenu=studio-panels]').evaluate('(e)=>e.click()');assert studio.locator('details.settings-design-picker[open]').count()==0
 # A new theme may provide a custom font, reflected when the options are rebuilt.
 page.locator('[data-submenu=theme-library]').evaluate('(e)=>e.click()');page.evaluate("allThemes.blade.cssvars.font_main='Custom Test Font'");page.locator('.studio-library-row[data-theme-name="blade"] [data-library-action=load]').evaluate('(e)=>e.click()');page.wait_for_function("document.querySelector('[data-theme-setting=font_main]').value==='Custom Test Font' && !document.querySelector('.theme-studio-in-settings').__bockisIsBusy()")
 page.locator('[data-submenu=studio-panels]').evaluate('(e)=>e.click()');field('font_main').locator('summary').click();page.wait_for_timeout(80);assert tile('font_main','Custom Test Font').count()==1
 page.set_viewport_size({'width':1024,'height':768});page.wait_for_timeout(100);assert field('font_main').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2');assert shell.count()==1 and shell.evaluate('(e)=>getComputedStyle(e).borderTopColor')=='rgb(242, 203, 98)'
 assert not errs,errs
 print('Visual Theme Studio: 9/7/4 options, hover isolation, keyboard, font styles, custom option, navigation reset, compact view and one amber preview passed')
 browser.close()
