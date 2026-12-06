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
 page.wait_for_function("document.querySelectorAll('.studio-library-row').length===22")
 assert shell.count()==1
 for name,t in themes.items():
  # Select the actual library entry and wait for the real component to load it.
  page.locator('[data-submenu=theme-library]').evaluate('(e)=>e.click()')
  page.locator(f'.studio-library-row[data-theme-name="{name}"] [data-library-action=load]').evaluate('(e)=>e.click()')
  page.wait_for_function("""({name,accent})=>document.querySelector('.studio-library-row.is-selected')?.dataset.themeName===name && document.querySelector('.studio-preview:not(.studio-compare-preview)')?.style.getPropertyValue('--studio-accent')===accent && !document.querySelector('.theme-studio-in-settings')?.__bockisIsBusy?.()""",arg={'name':name,'accent':'#'+''.join(f'{t["colors"][k]:02x}' for k in ['r','g','b'])})
  assert preview.get_attribute('data-panel-style')==t['panelStyle'],name
  assert preview.get_attribute('data-scrollbar-style')==t['scrollbar']['variant'],name
  assert preview.get_attribute('data-frame-layout')==t['frameLayout'],name
  assert preview.evaluate('(e)=>e.style.getPropertyValue("--studio-font")').startswith('"'+t['cssvars']['font_main']+'"'),name
  assert preview.evaluate('(e)=>e.style.getPropertyValue("--studio-text")')==t['colors']['text'],name
  assert shell.count()==1 and shell.evaluate('(e)=>getComputedStyle(e).borderTopColor')=='rgb(242, 203, 98)',name
  assert page.evaluate('state.settings.theme===undefined && state.settings.wallpaper==="grid"'),name
  print(name,t['panelStyle'],t['frameLayout'],t['cssvars']['font_main'])
 # Exercise actual desktop application against light and dark themes. No native Windows calls.
 page.evaluate("edexDesktopLayout.applyTheme(allThemes.interstellar,'grid',{preview:true})")
 assert page.locator('html').get_attribute('data-theme-surface')=='light'
 assert shell.locator('.settings-preview-toolbar > h3').evaluate('(e)=>getComputedStyle(e).color')=='rgb(242, 203, 98)'
 assert shell.locator('.settings-preview-toolbar button').first.evaluate('(e)=>getComputedStyle(e).color')=='rgb(213, 237, 247)'
 page.evaluate("edexDesktopLayout.applyTheme(allThemes.tron,'grid',{preview:true})")
 assert page.locator('html').get_attribute('data-theme-surface')=='dark'
 assert not errs,errs
 print('All 22 themes loaded through the existing library and central preview; light/dark switch passed')
 # Contact sheet for visual inspection: actual Studio preview markup and actual applyPreviewTheme,
 # only in this test page, never added to application UI.
 studio=(root/'src/theme-studio.js').read_text();func=studio[studio.index('    function applyPreviewTheme('):studio.index('    function updatePreview()')]
 page.evaluate("""()=>{window.sampleMarkup=document.querySelector('.studio-preview:not(.studio-compare-preview)').outerHTML;document.body.innerHTML='<main class="bockis-studio" id="atlas"><h1>BOCKIS // 22 Standard-Themes</h1><p>Theme-Studio-Muster · Anwendungsversion 1.2.18.0 · Schriftersatz je nach installierten Fonts</p><div id="atlas-grid"></div></main>';document.body.className='';document.body.style.cssText='margin:0;background:#0b1118';document.documentElement.style.cssText='';document.documentElement.removeAttribute('data-theme-surface');}""")
 page.add_style_tag(content='html,body{height:auto!important;min-height:100%!important;overflow:visible!important;position:static!important}#atlas{padding:24px;border:0;background:#0b1118}#atlas h1{font-size:26px;margin:0 0 8px;color:#f2cb62}#atlas>p{font-size:13px;margin:0 0 22px;color:#c5d0d5}#atlas-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}#atlas-grid article{min-width:0}#atlas-grid h2{color:#e3eaf0;font:600 16px Arial,sans-serif;margin:0 0 6px}#atlas-grid article>small{display:block;color:#aab8c5;font:12px Arial,sans-serif;margin:5px 0 0}#atlas-grid .studio-preview{min-height:0;padding:10px;height:auto;min-height:315px;overflow:hidden}#atlas-grid .studio-demo-scroll{height:52px}#atlas-grid .studio-preview-top{margin-bottom:8px}#atlas-grid .studio-preview-grid svg{height:28px}#atlas-grid .studio-preview-grid div{padding:5px}#atlas-grid .studio-preview-terminal{padding:5px;margin-top:8px;font-size:10px}#atlas-grid .studio-preview-color-types{margin-top:5px;gap:4px}#atlas-grid .studio-preview-color-types button{display:none}')
 page.add_script_tag(content="const toHex=c=>'#'+[c.r,c.g,c.b].map(n=>n.toString(16).padStart(2,'0')).join('');const validHex=v=>/^#[0-9a-f]{6}$/i.test(v);"+func+"\nwindow.atlasApply=applyPreviewTheme;")
 page.evaluate("""themes=>{const grid=document.querySelector('#atlas-grid');for(const [name,t] of Object.entries(themes)){const article=document.createElement('article');const heading=document.createElement('h2');heading.textContent=name;article.append(heading);const template=document.createElement('template');template.innerHTML=sampleMarkup;const panel=template.content.firstElementChild;panel.hidden=false;atlasApply(panel,t);article.append(panel);const desc=document.createElement('small');desc.textContent=t.cssvars.font_main+' · '+t.panelStyle+' · '+t.frameLayout;article.append(desc);grid.append(article);}}""",themes)
 page.set_viewport_size({'width':1600,'height':1000});page.screenshot(path=os.environ.get('BOCKIS_THEME_ATLAS','/tmp/bockis-theme-atlas.png'),full_page=True)
 browser.close()
