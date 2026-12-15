/* Content library. The main process owns the catalog source, installs and active references. */
(function(root){
  'use strict';
  const reg=root.edexPacks;
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const button=(name,action,cls)=>{
    const b=el('button',cls,name);
    b.type='button'; b.addEventListener('click',action);return b;
  };
  const image=(src,alt='')=>{
    const img=el('img');img.src=src;img.alt=alt;img.draggable=false;return img;
  };
  const size=n=>n<1048576?Math.ceil(n/1024)+' KiB':(n/1048576).toLocaleString(undefined,{maximumFractionDigits:1})+' MiB';
  const newer=(a,b)=>a.localeCompare(b,'en',{numeric:true})>0;
  function replaceOptions(select,entries,selected) {
    if(!select)return;
    const existing=selected??select.value;
    for(const opt of Array.from(select.options))if(opt.dataset.pack)opt.remove();
    for(const [id,entry] of Object.entries(entries)){
      const opt=el('option','',entry.label);
      opt.value=id;opt.dataset.pack='true';select.append(opt);
    }
    if([...select.options].some(o=>o.value===existing))select.value=existing;
  }
  function register(data,templates) {
    if(!data)return;
    for(const id of Object.keys(reg.data.panels))delete templates[id];
    reg.replace(data);
    for(const [id,panel] of Object.entries(data.panels))templates[id]=panel.boxes;
    // These rules target only themed file icons. Windows icons, badges and custom tiles stay intact.
    let rules=document.getElementById('bockis-pack-icons');
    if(!rules){rules=el('style');rules.id='bockis-pack-icons';document.head.append(rules);}
    rules.textContent=Object.entries(data.icons).flatMap(([id,entry])=>
      Object.entries(entry.files).map(([slot,url])=>
        'body.desktop-shell.icon-pack-'+id+' img.file-browser-icon[src$="/'+slot+'.png"]{content:url('+JSON.stringify(url)+');}')).join('\n');
  }

  function sample(type,item,large,motion) {
    const box=el('div','pack-sample pack-'+type);
    if(type==='wallpapers'){
      const scene=reg.scene(item.id);
      if(scene)box.append(large?root.edexScenes.create(item.id,motion):image(scene.url));
    } else if(type==='icons'){
      const files=reg.data.icons[item.id].files;
      for(const [key,file] of Object.entries(files).slice(0,large?24:5))box.append(image(file,key));
    } else if(type==='themes'){
      const theme=reg.data.themes[item.id], c=theme.colors;
      box.style.backgroundColor=c.black;
      const panel=el('div','pack-theme-line');
      panel.style.cssText='background:'+c.light_black+';border-color:'+c.grey+';color:'+c.heading;
      panel.append(el('strong','',item.label));
      const bars=el('div','pack-bars');
      for(const [i,color] of [c.grey,c.heading,c.text,c.heading].entries()){
        const bar=el('i');bar.style.backgroundColor=color;bar.style.width=[88,60,78,42][i]+'%';bars.append(bar);
      }
      panel.append(bars);box.append(panel);
    } else {
      for(const [key,[l,t,r,b]] of Object.entries(reg.data.panels[item.id].boxes)){
        const rect=el('span','',large?(root.edexI18n?.t?.('panel.title.'+key) || key):'');
        rect.style.cssText='left:'+l*100+'%;top:'+t*100+'%;width:'+(r-l)*100+'%;height:'+(b-t)*100+'%';
        box.append(rect);
      }
    }
    return box;
  }
  function attach({host,previewHost,modal,translate,navigate}) {
    const t=k=>translate('packs.'+k,k);
    let source=null, selection='', selectedItem='', view='installed',busy=false,active=false;
    let bundles={installed:[],warnings:[]};
    const toolbar=el('div','pack-toolbar');
    const status=el('p','pack-status');status.setAttribute('role','status');
    const list=el('div','pack-list');
    const detail=previewHost || el('div');
    detail.classList.add('pack-detail');
    const open=button(t('open'),()=>run('open'));
    const online=button(t('online'),()=>run('online'));
    const bundleOpen=button(t('bundleOpen'),()=>runBundle('open'));
    const tabs=el('div','pack-toolbar');
    const type=el('select');type.setAttribute('aria-label',t('filter'));
    for(const key of ['all','wallpapers','themes','icons','panels']){
      const opt=el('option','',t(key));opt.value=key;type.append(opt);
    }
    type.addEventListener('change',()=>{selection='';render();});
    const switches={};
    for(const key of ['installed','catalog','updates']){
      const tab=button(t(key),()=>{view=key;selection='';render();});
      switches[key]=tab;tabs.append(tab);
    }
    tabs.append(type);
    const origin=el('p','pack-origin');
    const bundlePanel=el('section','pack-bundles');
    const bundleList=el('div','pack-list');
    bundlePanel.append(el('h3','',t('bundles')),el('p','settings-view-help',t('bundleHelp')),bundleList);
    toolbar.append(open,online,bundleOpen);
    host.append(toolbar,bundlePanel,el('p','settings-view-help',t('help')),tabs,origin,status,list);
    if(!previewHost)host.append(detail);
    let report;
    const storage = button(t("storage"),showStorage);
    toolbar.append(storage);
    const format = bytes => bytes < 1073741824 ? size(bytes) :
      (bytes / 1073741824).toLocaleString(undefined,{maximumFractionDigits:2})+" GiB";
    function showStorage() {
      if (busy) return;
      view = "storage";
      report = null;
      scan("scan");
    }
    async function scan(action) {
      if (busy) return;
      busy = true;
      status.textContent = t("working");
      render();
      try {
        report = await root.edex.storageManager(action);
        status.textContent = report.result
          ? t("released")+" "+format(report.result.bytes)+" · "+report.result.removed+" BMP · "+t("skipped")+" "+report.result.skipped
          : "";
      } catch {
        report = null;
        status.textContent = t("scanError");
      } finally { busy = false; render(); }
    }
    function renderStorage() {
      list.replaceChildren();
      detail.replaceChildren();
      origin.textContent = t("storageHelp");
      const controls = el("div","pack-toolbar");
      controls.append(button(t("analyze"),showStorage));
      list.append(controls);
      detail.append(el("h3","",t("storage")));
      if (report) {
        const groups = [
          ["legacy",report.legacy],["wallCache",report.wallpapers],
          ["installedBytes",report.packages],["browserCache",report.cache+report.gpu]
        ];
        for (const [label,bytes] of groups) {
          const row = el("div","pack-storage-row");
          row.append(el("span","",t(label)),el("strong","",format(bytes)));
          detail.append(row);
        }
        detail.append(el("p","pack-meta",t("eligible")+" "+report.eligible+" / "+report.count+" BMP · "+format(report.bytes)));
        if (report.blocked) detail.append(el("p","pack-status",t("scanError")));
        if (!report.blocked && report.eligible) controls.append(button(t("clean"),()=>scan("clean")));
      }
    }
    function summary(row) {
      const area=el('div','pack-sample pack-cover');
      if(row.cover)area.append(image('data:image/png;base64,'+row.cover));
      else area.append(el('strong','',t(row.type)));
      return area;
    }
    function render() {
      if(!active)return;
      storage.setAttribute("aria-pressed",String(view==="storage"));
      type.hidden = view==="storage";
      for (const field of host.querySelectorAll("button,select")) field.disabled=busy;
      host.setAttribute("aria-busy",String(busy));
      bundleList.replaceChildren();
      if(!bundles.installed.length) bundleList.append(el("p","settings-view-help",t("bundleEmpty")));
      for(const bundle of bundles.installed) {
        const row=el("div","pack-storage-row");
        row.append(el("span","",bundle.name+" · "+bundle.version),
          button(t("remove"),()=>runBundle("remove",bundle)));
        bundleList.append(row);
      }
      if (view==="storage") {
        for(const tab of Object.values(switches))tab.setAttribute("aria-pressed","false");
        renderStorage();
        for(const field of list.querySelectorAll("button")) field.disabled=busy;
        return;
      }
      const local=reg.data.installed, remote=source?.catalog.packs||[];
      const current=id=>local.find(p=>p.id===id);
      const update=p=>current(p.id) && newer(p.version,current(p.id).version);
      const rows=(view==='installed'?local:view==='updates'?remote.filter(update):remote)
        .filter(p=>type.value==='all'||p.type===type.value);
      for(const [id,b] of Object.entries(switches)){
        const n=id==='installed'?local.length:id==='catalog'?remote.length:remote.filter(update).length;
        b.textContent=t(id)+' · '+n;b.setAttribute('aria-pressed',String(view===id));
      }
      origin.textContent=view==='installed'?t('local'):(source?.source||t('notLoaded'));
      if(reg.data.warnings.length)origin.textContent+=' · '+t('damaged')+' '+reg.data.warnings.join(', ');
      list.replaceChildren();detail.replaceChildren();
      const chosen=rows.find(p=>p.id===selection)||rows[0];selection=chosen?.id||'';
      if(!rows.length){
        list.append(el('p','settings-view-help',view==='installed'&&!local.length?t('empty'):t('noMatch')));
        detail.append(el('h3','',t('start')),el('p','settings-view-help',t('startHelp')));
      }
      for(const row of rows){
        const card=button('',()=>{ selection=row.id;selectedItem='';render();list.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true}); },'pack-card');
        card.setAttribute('aria-pressed',String(row===chosen));
        const text=el('span','pack-card-label');
        text.append(el('strong','',row.name),el('small','',t(row.type)+' · '+row.version+' · '+size(row.size)));
        if(view!=='installed'&&current(row.id))text.append(el('small','',update(row)?t('update'):t('installed')));
        card.append(row.items?sample(row.type,row.items[0],false,false):summary(row),text);
        list.append(card);
      }
      if(chosen){
        detail.append(el('h3','',chosen.name),el('p','pack-meta',t(chosen.type)+' · '+chosen.version+' · '+size(chosen.size)));
        const actions=el('div','pack-toolbar');
        if(chosen.items){
          const item=chosen.items.find(i=>i.id===selectedItem)||chosen.items[0];selectedItem=item.id;
          const control=el('select');control.setAttribute('aria-label',t('content'));
          for(const entry of chosen.items) {
            const opt=el('option','',entry.label);opt.value=entry.id;control.append(opt);
          }
          control.value=item.id;
          control.addEventListener('change',()=>{selectedItem=control.value;render();detail.querySelector('select')?.focus();});
          const motion=modal.querySelector('#set-wallpaper-motion')?.checked!==false;
          detail.append(sample(chosen.type,item,true,motion),control,el('p','settings-view-help',t('use_'+chosen.type)));
          actions.append(button(t('preview'),()=>use(chosen.type,item.id)),button(t('remove'),()=>run('remove',chosen)));
        } else {
          detail.append(summary(chosen),el('p','pack-names',chosen.labels.join(' · ')));
          if(!current(chosen.id)||update(chosen))actions.append(button(t(current(chosen.id)?'update':'install'),()=>run('install',chosen)));
          if(current(chosen.id))actions.append(button(t('installed'),()=>{view='installed';render();}));
        }
        detail.append(actions);
      }
      for(const n of [host,detail])for(const field of n.querySelectorAll('button,select'))field.disabled=busy;
      host.setAttribute('aria-busy',String(busy));
    }
    function use(kind,id) {
      if(kind==='panels'){
        navigate('presets');modal.__selectPanelLayoutTemplate?.(id);
        modal.querySelector('[data-panel-template="'+id+'"]')?.scrollIntoView?.({block:'nearest'});
      }else{
        const control=modal.querySelector('#set-'+({themes:'theme',wallpapers:'wall',icons:'pack-icons'})[kind]);
        if(!control)return;
        control.value=id;
        control.dispatchEvent(new Event('input',{bubbles:true}));
        control.dispatchEvent(new Event('change',{bubbles:true}));
        navigate('background');
        (kind==='wallpapers'?control.nextElementSibling:control)?.scrollIntoView?.({block:'nearest'});
      }
    }
    async function run(action,row) {
      if(busy)return;
      if(action==='remove' && row.items.some(i=>['wall','theme','pack-icons'].some(k=>modal.querySelector('#set-'+k)?.value===i.id))){
        status.textContent=t('inUse');return;
      }
      busy=true;status.textContent=t('working');render();
      try {
        const result=await root.edex.contentPacks(action,row?.id,row?.sha256||row?.digest);
        status.textContent='';
        if(result.canceled)return;
        type.value='all';selectedItem='';
        if(result.catalog){source=result;view='catalog';selection='';status.textContent=t('loaded');}
        else {view='installed';selection=result.id;status.textContent=t(action==='remove'?'removed':'ready');}
      }catch(err){
        status.textContent=(action==='online'?t('unavailable')+' ':'')+String(err.message||err).replace(/^Error invoking remote method '[^']+': (Error: )?/,'').slice(0,240);
      }finally{busy=false;render();}
    }
    async function runBundle(action,row) {
      if(busy)return;
      busy=true;status.textContent=t("bundleWorking");render();
      try {
        const result=await root.edex.featureBundles(action,row?.id,row?.version);
        if(result.canceled)return;
        bundles=await root.edex.featureBundles("list");
        status.textContent=action==="remove"?t("bundleRemoved"):t("bundleReady");
      }catch(err){
        status.textContent=t("bundleError")+" "+String(err.message||err).slice(0,200);
      }finally{busy=false;render();}
    }
    return {
      showStorage,
      selectInstalled(id) {
        if (busy || !reg.data.installed.some(pack => pack.id === id)) return;
        type.value = 'all';
        view = 'installed';
        selection = id;
        selectedItem = '';
        render();
      },
      show(visible){
        active=visible;
        if(visible){
          root.edex.featureBundles("list").then(value=>{bundles=value;render();}).catch(()=>{});
          render();
        }else detail.replaceChildren();
      },refresh:render};
  }
  root.edexPackManager={attach,register,replaceOptions};
})(window);
