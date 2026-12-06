'use strict';
// Only bounded, declarative geometry crosses the IPC boundary. No HTML, URLs or file paths.
function sanitizePreview(input) {
  const number = (v, min, max) => { if(typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('Invalid preview geometry'); return v; };
  const text = (v, max=160) => typeof v === 'string' ? v.slice(0,max) : '';
  const color = (v, fallback) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  const rect = r => ({x:number(r?.x,-32768,32768),y:number(r?.y,-32768,32768),w:number(r?.w,0,32768),h:number(r?.h,0,32768)});
  if (!input || !Array.isArray(input.panels) || input.panels.length > 512) throw new Error('Invalid preview');
  return {width:number(input.width,1,32768),height:number(input.height,1,32768),grid:number(input.grid,4,512),
    zone:rect(input.zone),showGrid:input.showGrid===true,showZones:input.showZones===true,edge:input.edge===true,
    focus:['screen','scale','edge','grid','position','panels','dock'].includes(input.focus)?input.focus:null,focusNote:text(input.focusNote,500),
    panels:input.panels.map(p=>({...rect(p),label:text(p.label),valid:p.valid===true})),dock: ['top','bottom'].includes(input.dock)?input.dock:null,
    title:text(input.title),note:text(input.note,400),status:text(input.status,500),accent:color(input.accent,'#aacfd1'),background:color(input.background,'#080d12')};
}
function createPreviewWindows({BrowserWindow, path, sourceDir, screen}) {
  const entries=new Map();
  function close(owner, token) {const entry=entries.get(owner);if(!entry||entry.token!==token)return false;entries.delete(owner);entry.cleanup();if(!entry.win.isDestroyed())entry.win.destroy();return true;}
  function open(owner, token, input) {
    const data=sanitizePreview(input);const old=entries.get(owner);if(old&&old.token===token&&!old.win.isDestroyed()){old.data=data;if(old.ready)old.win.webContents.send('settings-preview-data',data);old.win.show();old.win.focus();return true;}
    if(old)close(owner,old.token);
    const work=screen?.getDisplayMatching(owner.getBounds()).workArea;
    const width=Math.min(960,work?.width||960),height=Math.min(680,work?.height||680);
    const position=work?{x:Math.round(work.x+(work.width-width)/2),y:Math.round(work.y+(work.height-height)/2)}:{};
    const win=new BrowserWindow({...position,title:data.title||'BOCKIS Preview',width,height,minWidth:320,minHeight:260,show:false,autoHideMenuBar:true,backgroundColor:data.background,webPreferences:{preload:path.join(sourceDir,'settings-preview-preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}});
    win.__bockisUtilityWindow=true;
    const onOwnerClosed=()=>close(owner,token), onOwnerNavigation=(_e,_url,_inPlace,isMainFrame)=>{if(isMainFrame!==false)close(owner,token);};
    const contents=owner.webContents;
    const cleanup=()=>{owner.removeListener('closed',onOwnerClosed);if(!contents.isDestroyed()){contents.removeListener('did-start-navigation',onOwnerNavigation);contents.removeListener('render-process-gone',onOwnerClosed);}};
    const entry={win,token,data,ready:false,cleanup};entries.set(owner,entry);
    owner.once('closed',onOwnerClosed);owner.webContents.on('did-start-navigation',onOwnerNavigation);owner.webContents.once('render-process-gone',onOwnerClosed);
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
    win.on('closed',()=>{if(entries.get(owner)===entry){entries.delete(owner);cleanup();if(!owner.isDestroyed()&&!owner.webContents.isDestroyed())owner.webContents.send('settings-preview-closed',token);}});
    win.webContents.once('did-finish-load',()=>{if(entries.get(owner)!==entry||win.isDestroyed())return;entry.ready=true;win.webContents.send('settings-preview-data',entry.data);win.show();});
    // A delayed load failure from a previous window must never close its replacement,
    // even when the Settings page reuses the same session token.
    const failed=()=>{if(entries.get(owner)!==entry)return;if(close(owner,token)&&!owner.isDestroyed()&&!owner.webContents.isDestroyed())owner.webContents.send('settings-preview-closed',token);};
    win.webContents.once('render-process-gone',failed);
    win.loadFile(path.join(sourceDir,'settings-preview-window.html')).catch(failed);return true;
  }
  function update(owner,token,input){const entry=entries.get(owner);if(!entry||entry.token!==token||entry.win.isDestroyed())return false;entry.data=sanitizePreview(input);if(entry.ready)entry.win.webContents.send('settings-preview-data',entry.data);return true;}
  return {open,update,close};
}
module.exports={sanitizePreview,createPreviewWindows};
