/* On-demand resource diagnostics and a separate, monitor-scoped preference draft. */
(function(root){
  'use strict';
  const policy=root.edexPerformanceProfile;
  function attach({host,previewHost,state,translate,read,save,runtime,onDirty=()=>{}}){
    const t=(key,fallback)=>translate(`settings.performance.${key}`,fallback);
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
    const button=(label,fn)=>{const n=el('button',label);n.type='button';n.addEventListener('click',fn);return n;};
    const format=(n,unit='')=>typeof n==='number'&&Number.isFinite(n)?`${n.toFixed(1)}${unit}`:'—';
    const count=n=>typeof n==='number'&&Number.isFinite(n)?String(n):'—';
    let saved=policy.effective(state.settings,state.displayId),draft={...saved},active=false,disposed=false,busy=false,saving=false,timer=null,lastError="";
    const changed=()=>JSON.stringify(draft)!==JSON.stringify(saved);
    const profileSection=el('section',null,'settings-performance-section');
    profileSection.append(el('h4',`${t('monitor','Leistungsprofil für Monitor')} ${Number(state.displayIndex||0)+1}`),el('p',t('scope','Diese Einstellungen gelten nur für diesen Monitor und sind unabhängig von Themes und Presets. Sie werden mit dem separaten Profil-Button gespeichert.'),'settings-view-help'));
    const modes=el('div',null,'settings-performance-actions');
    const modeButtons={};
    for(const [key,label] of [['standard','Standard'],['balanced','Ausgewogen'],['eco','Sparsam']]){
      const b=button(t(key,label),()=>{draft={...policy.modes[key]};renderDraft();});b.dataset.performanceMode=key;modeButtons[key]=b;modes.append(b);
    }
    profileSection.append(modes);
    const fields=el('div',null,'settings-performance-fields');const inputs={};
    for(const [key,label,suffix] of [['sensorMs','Hardware-Sensoren','s'],['telemetryFactor','Telemetrie-Intervalle','×'],['globeFps','Globus (WebGL) – maximale Bildrate','FPS'],['rainFps','Code-Regen – maximale Bildrate','FPS']]){
      const wrapper=el('label');wrapper.append(el('span',t(key,label)));const select=el('select');select.dataset.performanceField=key;
      for(const value of policy.choices[key]){const opt=el('option',`${key==='sensorMs'?value/1000:value} ${suffix}`);opt.value=String(value);select.append(opt);}
      select.addEventListener('change',()=>{draft=policy.normalize({...draft,[key]:Number(select.value)});renderDraft();});wrapper.append(select);fields.append(wrapper);inputs[key]=select;
    }
    profileSection.append(fields,el('p',t('limits','Sensorwerte werden mit längeren Intervallen seltener aktualisiert. Andere Panels, native Hilfsprogramme, Touch Portal und manuelle Sensorabfragen behalten ihr bisheriges Verhalten.'),'settings-view-help'));
    const saveStatus=el('p',null,'settings-view-help');saveStatus.setAttribute('role','status');
    const dirtyStatus=el('p',null,'settings-view-help');dirtyStatus.setAttribute('role','status');
    function pendingCommit(){return changed()?{draft:{...draft},expected:{...saved}}:null;}
    function acceptCommitted(profile){
      saved=policy.normalize(profile);draft={...saved};lastError="";
      if(!disposed){saveStatus.textContent=t('saved','Profil gespeichert und angewendet.');renderDraft();}
    }
    async function commit(){
      if(saving)return false;
      if(!changed())return true;saving=true;lastError="";saveStatus.textContent=t('saving','Profil wird gespeichert …');renderDraft();
      try{acceptCommitted(await save({...draft},{...saved}));return true;}
      catch(error){lastError=String(error?.message||error);if(!disposed)saveStatus.textContent=`${t('saveError','Profil konnte nicht gespeichert werden.')} ${error?.message||''}`;return false;}
      finally{saving=false;if(!disposed){renderDraft();renderRuntime();}}
    }
    const apply=button(t('apply','Leistungsprofil speichern'),commit);apply.dataset.performanceSave='';
    const reset=button(t('reset','Entwurf verwerfen'),()=>{draft={...saved};saveStatus.textContent='';renderDraft();});
    const profileActions=el('div',null,'settings-performance-actions');profileActions.append(apply,reset);profileSection.append(profileActions,dirtyStatus,saveStatus);
    const runtimeSection=el('section',null,'settings-performance-section');
    runtimeSection.append(el('h4',t('intervals','Aktualisierungsintervalle auf diesem Monitor')),el('p',t('intervalHelp','Aktiv bedeutet: Timer oder Renderer vorhanden; unsichtbare Seiten können pausieren. Die Vorschau zeigt die vorgesehenen Intervalle, nicht gemessene FPS.'),'settings-view-help'));
    const intervalTable=el('table',null,'settings-performance-table');runtimeSection.append(intervalTable);
    const resourceSection=el('section',null,'settings-performance-section');
    resourceSection.append(el('h4',t('resourceTitle','Ressourcen-Diagnose – gesamte BOCKIS-Anwendung')),el('p',t('resourceHelp','Momentaufnahme der Electron-Prozesse auf allen Monitoren. Aufsummierte Working Sets (RAM) können gemeinsamen Speicher mehrfach zählen; native Helfer und Touch Portal sind nicht enthalten. Die erste CPU-Messung kann 0 anzeigen. GPU-Auslastung wird nicht gemessen.'),'settings-view-help'));
    const refresh=button(t('refresh','Messwerte aktualisieren'),()=>refreshMetrics());refresh.dataset.performanceRefresh='';
    const auto=el('input');auto.type='checkbox';auto.dataset.performanceAuto='';
    const autoLabel=el('label');autoLabel.append(auto,document.createTextNode(` ${t('auto','Alle 3 Sekunden aktualisieren (nur auf dieser Seite)')}`));
    auto.addEventListener('change',()=>{clear();if(auto.checked&&active&&!busy)refreshMetrics();});
    const resourceActions=el('div',null,'settings-performance-actions');resourceActions.append(refresh,autoLabel);resourceSection.append(resourceActions);
    const metricCards=el('div',null,'settings-overview-metrics');const stamp=el('p',null,'settings-view-help');stamp.setAttribute('role','status');
    const processTable=el('table',null,'settings-performance-table');const helper=el('div',null,'settings-performance-helper');resourceSection.append(stamp,metricCards,processTable,helper);
    host.append(profileSection);(previewHost||host).append(runtimeSection,resourceSection);
    function table(target,headers,rows){const head=el('thead'),hr=el('tr');headers.forEach(v=>hr.append(el('th',v)));head.append(hr);const body=el('tbody');rows.forEach(row=>{const tr=el('tr');row.forEach(v=>tr.append(el('td',v)));body.append(tr);});target.replaceChildren(head,body);}
    function renderDraft(){
      for(const [key,select] of Object.entries(inputs)){select.value=String(draft[key]);select.disabled=saving;}
      for(const [key,b] of Object.entries(modeButtons)){b.disabled=saving;b.setAttribute('aria-pressed',String(JSON.stringify(draft)===JSON.stringify(policy.modes[key])));}
      apply.disabled=saving||!changed();reset.disabled=saving||!changed();onDirty(changed());dirtyStatus.textContent=changed()?t('dirty','Ungespeichertes Leistungsprofil – bitte separat speichern.'):'';renderRuntime();
    }
    function renderRuntime(){
      const status=runtime?.();const before=status?.intervals||policy.intervals(saved),after=policy.intervals(draft);
      const labels={net:t('net','Netzwerkstatus'),traffic:t('traffic','Netzwerkverkehr'),cpu:'CPU',mem:'RAM',sys:t('system','Systemstatus'),hw:t('hardware','Hardware-Information'),sensor:t('sensorMs','Hardware-Sensoren'),top:t('top','Prozessliste'),globe:t('globe','Globus (WebGL)'),rain:t('rain','Code-Regen')};
      const value=(key,interval,profile)=>key==='globe'?`${profile.globeFps} FPS`:key==='rain'?`~${profile.rainFps} FPS`:`${interval/1000} s`;
      table(intervalTable,[t('module','Modul'),t('current','Aktuell'),t('draft','Entwurf'),t('activity','Aktivität')],Object.keys(labels).map(key=>[labels[key],value(key,before[key],status?.profile||saved),value(key,after[key],draft),status?.active?.[key]===true?t('active','Aktiv'):status?.active?.[key]===false?t('inactive','Nicht aktiv'):'—']));
    }
    function clear(){if(timer!==null){clearTimeout(timer);timer=null;}}
    function schedule(){clear();if(active&&!disposed&&auto.checked&&document.visibilityState!=='hidden')timer=setTimeout(()=>{timer=null;refreshMetrics();},3000);}
    function renderMetrics(data){
      stamp.textContent=`${t('sample','Messzeitpunkt')}: ${new Date(data.sampleAt).toLocaleTimeString()}`;
      metricCards.replaceChildren();for(const [label,value] of [[t('processes','Electron-Prozesse'),count(data.processes?.length)],[t('cpuTotal','CPU-Summe'),format(data.cpuTotal,' %')],[t('ramTotal','RAM-Summe'),format(data.ramTotalMiB,' MiB')]]){const card=el('div');card.append(el('small',label),el('strong',value));metricCards.append(card);}
      table(processTable,[t('processType','Prozesstyp'),'PID','CPU (%)','RAM (MiB)'],(data.processes||[]).map(r=>[r.type,count(r.pid),format(r.cpu),format(r.ramMiB)]));
      const hw=data.hardware||{},conn=data.connect||{};helper.replaceChildren(el('h4',t('helpers','Hilfsdienste – Status, keine CPU-/RAM-Messung')));
      const pairs=[[t('helperPid','Hardware-Helfer PID'),count(hw.pid)],[t('requests','Sensorabfragen'),count(hw.requests)],[t('cacheHits','Cache-Treffer'),count(hw.cacheHits)],[t('coalesced','Zusammengefasste Abfragen'),count(hw.coalesced)],[t('elevated','Administratorrechte des Helfers'),hw.elevated===null?'—':hw.elevated?t('yes','Ja'):t('no','Nein')],['PawnIO',hw.pawnIoService||'—'],['Touch Portal Connect',conn.enabled?t('active','Aktiv'):t('inactive','Nicht aktiv')],[t('successes','Connect erfolgreiche Abfragen'),count(conn.successes)],[t('failures','Connect Fehler'),count(conn.failures)]];
      for(const [label,value] of pairs){const row=el('div');row.append(el('span',label),el('strong',value));helper.append(row);}
    }
    async function refreshMetrics(){
      if(disposed||!active||busy||document.visibilityState==='hidden')return;
      clear();busy=true;refresh.disabled=true;stamp.textContent=t('loading','Messwerte werden geladen …');
      try{const data=await read();if(active&&!disposed){renderMetrics(data);renderRuntime();}}
      catch(error){if(active&&!disposed){stamp.textContent=t('readError','Ressourcen-Diagnose nicht verfügbar.');metricCards.replaceChildren();processTable.replaceChildren();helper.replaceChildren();}}
      finally{busy=false;if(!disposed){refresh.disabled=false;schedule();}}
    }
    function visibility(){if(document.visibilityState==='hidden')clear();else if(active&&auto.checked)refreshMetrics();}
    document.addEventListener('visibilitychange',visibility);
    function show(value){if(disposed||active===value)return;active=value;clear();if(active){renderDraft();refreshMetrics();}}
    function confirmDiscard(){if(saving){saveStatus.textContent=t('saving','Profil wird gespeichert …');return false;}if(!changed())return true;const message=t('confirmDiscard','Ungespeichertes Leistungsprofil verwerfen und fortfahren?');return Promise.resolve((root.edexDialog||root).confirm(message));}
    function dispose(){disposed=true;active=false;clear();document.removeEventListener('visibilitychange',visibility);}
    renderDraft();return {show,dispose,confirmDiscard,commit,pendingCommit,acceptCommitted,lastError:()=>lastError,isDirty:changed,isSaving:()=>saving};
  }
  root.edexPerformanceManager={attach};
})(window);
