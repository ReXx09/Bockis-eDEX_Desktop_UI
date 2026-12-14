# Optional component regression test: Python Playwright + Chromium. No npm/build dependency.
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os
r=Path(__file__).resolve().parents[1]; locale=json.loads((r/'src/locales/de.json').read_text(encoding='utf-8'));renderer=(r/'src/renderer.js').read_text(encoding='utf-8'); setup=renderer[renderer.index('  // The visual pickers wrap existing selects'):renderer.index('  // Settings needs more room than standard dialogs')]

def assert_gallery_geometry(gallery):
 result=gallery.evaluate('''picker => {
   const grid = picker.querySelector('.settings-design-grid').getBoundingClientRect();
   const tiles = [...picker.querySelectorAll('.settings-design-tile')];
   const next = picker.nextElementSibling.getBoundingClientRect();
   const outside = tiles.filter(tile => {
     const box = tile.getBoundingClientRect();
     const sample = tile.querySelector('.settings-design-sample').getBoundingClientRect();
     const label = tile.querySelector('.settings-design-label').getBoundingClientRect();
     return sample.left < box.left - .5 || sample.right > box.right + .5
       || sample.top < box.top - .5 || sample.bottom > label.top + .5
       || label.bottom > box.bottom + .5 || box.right > grid.right + .5 || box.bottom > next.top + .5;
   });
   return {count: tiles.length, outside: outside.map(tile => tile.dataset.value)};
 }''')
 assert result=={'count':21,'outside':[]},result
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1435,'height':920});errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.route('https://edex.test/assets/wallpapers/*.png',lambda route:route.fulfill(path=r/'assets/wallpapers'/Path(route.request.url).name,content_type='image/png'))
 page.route('https://edex.test/src/index.html',lambda route:route.fulfill(content_type='text/html',body='''<html><body style="margin:0;background:#0a0c0d;color:#81c7bb;font:14px sans-serif;--color_r:57;--color_g:173;--color_b:163;--color_light_black:#0d1012;--panel-bg:#0d1012"><div class="settings-modal settings-ux44 settings-clean48" data-settings-mode="standard" style="display:flex;flex-direction:column;position:absolute;inset:10px;width:auto;height:auto;max-height:none;min-height:0;"><div class="settings-workspace"><nav class="settings-sidebar" style="padding:12px">Allgemein<br><br>Arbeitsfläche<br><br>Panels &amp; Dock<br><br><b>Design</b><br><br>System<br><br>Verwaltung</nav><main class="settings-main"><header class="settings-view-header"><h2 class="settings-view-title">Hintergrund &amp; Effekte</h2></header><div class="settings-view-body"><div id="background-controls"><h3>Hintergrund</h3><p>Gemeinsamer Hintergrund für alle Monitore</p><select id="set-wall" aria-label="Hintergrund"></select><input type="checkbox" id="set-wallpaper-motion" checked><h3>Code-Regen</h3><input id="set-rain-font" type="number" value="14"></div><div id="dock-controls" hidden><h3>Dock-Rahmen</h3><select id="set-dock-frame" aria-label="Dock-Rahmen"><option value="rounded">Abgerundet</option><option value="trapezoid">Trapez</option><option value="rect">Rechteckig</option></select></div><select id="set-theme" hidden><option value="tron">TRON</option><option value="orange">Orange</option></select><input id="set-grid" hidden value="32"></div></main></div></div></body></html>'''))
 page.goto('https://edex.test/src/index.html')
 page.add_style_tag(path=str(r/'src/organizer.css'))
 page.locator('.settings-modal').evaluate('modal=>{modal.classList.add("modal_popup");modal.append(document.createElement("footer"));}')
 page.add_style_tag(path=str(r/'src/renderer/scene-wallpapers.css'))
 for name in ['background-designs','scene-wallpapers','settings-design-picker','settings-layout-preview']:page.add_script_tag(path=str(r/f'src/renderer/{name}.js'))
 page.evaluate('''dict=>{window.edexI18n={t:k=>dict[k]||k};window.edex={themeStudioLoad:async n=>({colors:{r:240,g:130,b:40,light_black:'#0d1012',grey:'#473021'}})};const modal=document.querySelector('.settings-modal'), main=modal.querySelector('.settings-main');window.modal=modal;window.state={displayId:1,themeName:'tron',theme:{colors:{r:57,g:173,b:163,light_black:'#0d1012',grey:'#314a49'}},settings:{wallpaper:'grid',gridSize:32,windowZoneEnabled:true,edgeZoneEnabled:true,windowZoneMargins:{top:2,bottom:2,left:4,right:4},dockEnabled:true},layout:{clock:{x:200,y:130,w:250,h:140},hardware:{x:1504,y:128,w:384,h:576}}};for(const w of edexBackgroundDesigns.WALLPAPERS)document.querySelector('#set-wall').append(new Option(dict['settings.design.wallpaper.'+w.id],w.id));window.preview=edexSettingsPreview.attach({modal,main,state,gridSize:()=>32,layoutFitScale:()=>1,workspaceRect:()=>({width:1920,height:1080}),pxFromBox:b=>b,panelDisplayTitle:id=>id,centralZoneRect:(m,{workspace:w,grid:g})=>({x:m.left*g,y:m.top*g,width:Math.floor(w.width/g)*g-(m.left+m.right)*g,height:Math.floor(w.height/g)*g-(m.top+m.bottom)*g}),translate:(k,f)=>dict[k]||f});modal.__layoutPreview=preview;preview.show('background','Hintergrund & Effekte');window.changes=0;document.querySelector('#set-wall').addEventListener('change',()=>changes++);}''',locale)
 page.evaluate('()=>{const modal=window.modal,state=window.state;'+setup+'}')
 host=page.locator('.settings-layout-preview');gallery=page.locator('#background-controls .settings-design-picker');select=page.locator('#set-wall');kind=lambda:host.locator('[data-wallpaper-kind]').get_attribute('data-wallpaper-kind');tile=lambda v:gallery.locator(f'button[data-value="{v}"]')
 assert gallery.locator('button').count()==0
 gallery.locator('summary').click();tile('radar').wait_for();assert gallery.locator('button').count()==21
 assert gallery.locator('img').count()==22
 assert_gallery_geometry(gallery)
 page.wait_for_function('Array.from(document.querySelectorAll("#background-controls .settings-design-picker img")).every(i=>i.complete&&i.naturalWidth>0)')
 assert len(set(gallery.locator('button img').evaluate_all('(imgs)=>imgs.map(i=>i.src)')))==21
 assert kind()=='grid' and select.input_value()=='grid'
 tile('gateway').hover();page.wait_for_timeout(380);assert kind()=='gateway' and select.input_value()=='grid'
 assert host.locator('.edex-scene .scene-fx').count()==1
 assert host.locator('.edex-scene').evaluate('e=>e.getAnimations({subtree:true}).length>0')
 page.locator('#set-wallpaper-motion').uncheck()
 tile('gateway').hover();page.wait_for_timeout(380);assert kind()=='gateway' and host.locator('.edex-scene .scene-fx').count()==0
 page.locator('#set-wallpaper-motion').check()
 tile('radar').hover();page.wait_for_timeout(380);assert kind()=='radar' and select.input_value()=='grid' and page.evaluate('changes')==0
 assert 'Unverbindliche Vorschau' in host.locator('.settings-preview-mode').inner_text()
 gallery.locator('summary').hover();page.wait_for_timeout(50);assert kind()=='grid'
 tile('circuit').click();assert select.input_value()=='circuit' and kind()=='circuit' and page.evaluate('changes')==1
 assert tile('circuit').get_attribute('aria-pressed')=='true'
 # Check saved comparison and that a hover cannot modify it.
 compare=host.locator('.settings-preview-options input[type=checkbox]').nth(2);compare.check();tile('energy').hover();page.wait_for_timeout(380);assert kind()=='grid' and select.input_value()=='circuit';compare.uncheck();gallery.locator('summary').hover();assert kind()=='circuit'
 # Keyboard selection, Escape, restored input and delayed theme response.
 tile('wave').focus();page.wait_for_timeout(380);assert kind()=='wave';page.keyboard.press('Enter');assert kind()=='wave' and select.input_value()=='wave';page.keyboard.press('Escape');assert not gallery.evaluate('(e)=>e.open')
 page.evaluate('''()=>{const s=document.querySelector('#set-wall');s.value='grid';s.dispatchEvent(new Event('input',{bubbles:true}));}''');assert kind()=='grid' and 'Originales Raster' in gallery.locator('summary').inner_text()
 before=gallery.locator('summary img').get_attribute('src');page.evaluate('''()=>{const s=document.querySelector('#set-theme');s.value='orange';s.dispatchEvent(new Event('change',{bubbles:true}));}''');page.wait_for_timeout(200);# grid depends on grey, so the theme change is visible
 assert before!=gallery.locator('summary img').get_attribute('src')
 page.evaluate('''()=>{document.querySelector('#background-controls').hidden=true;document.querySelector('#dock-controls').hidden=false;preview.show('dock','Dock');}''');dock=page.locator('#dock-controls .settings-design-picker');dock.locator('summary').click();dock.locator('button[data-value=trapezoid]').hover();page.wait_for_timeout(380);assert host.locator('[data-dock-frame]').get_attribute('data-dock-frame')=='trapezoid';assert page.locator('#set-dock-frame').input_value()=='rounded';dock.locator('button[data-value=trapezoid]').click();assert page.locator('#set-dock-frame').input_value()=='trapezoid'
 page.evaluate('document.querySelector("#set-dock-frame").disabled=true');page.wait_for_timeout(50);assert not dock.evaluate('(e)=>e.open');assert dock.locator('summary').get_attribute('aria-disabled')=='true'
 page.evaluate('''()=>{document.querySelector('#background-controls').hidden=false;document.querySelector('#dock-controls').hidden=true;preview.show('background','Hintergrund & Effekte');}''');gallery.locator('summary').click();tile('radar').click();gallery.locator('summary').hover();page.wait_for_timeout(100)
 assert host.count()==1;assert host.evaluate('(e)=>getComputedStyle(e).borderTopColor')=='rgb(242, 203, 98)'
 page.evaluate('()=>{const s=document.querySelector("#set-theme");s.value="tron";s.dispatchEvent(new Event("change",{bubbles:true}));}');page.wait_for_timeout(200);page.screenshot(path=os.environ.get('SCREENSHOT_PATH','BOCKIS-4.9.8-Hintergrundbibliothek.png'))
 page.set_viewport_size({'width':1024,'height':768});page.wait_for_timeout(100);assert gallery.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2');assert host.count()==1
 assert_gallery_geometry(gallery)
 assert not errors,errors
 print('Chromium component integration: 21 distinct images, hover/restore, click and keyboard, saved compare, theme recolor, dock hover/disable, compact layout, single amber preview passed')
 browser.close()
