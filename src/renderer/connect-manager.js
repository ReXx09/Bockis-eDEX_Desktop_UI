/* Global Connect controls. Only status and the last API sample are polled; no extra sensor requests. */
(function(root){
  'use strict';
  function attach({host,previewHost,translate,read,enable,copy,test,preview}){
    const t=(key,fallback)=>translate(`settings.connect.${key}`,fallback);
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
    const button=(label,fn)=>{const n=el('button',label);n.type='button';n.addEventListener('click',fn);return n;};
    let active=false,disposed=false,busy=false,timer=null,status=null,reenter=false;
    const section=title=>{const n=el('section',null,'settings-performance-section');n.append(el('h4',title));host.append(n);return n;};
    const info=section(t('title','Connect Manager 15'));
    info.append(el('p',t('scope','Global für alle Monitore. Änderungen werden sofort und unabhängig von Themes und Presets gespeichert. Plugin 14 bleibt kompatibel.'),'settings-view-help'));
    const state=el('p',null,'settings-view-help');state.setAttribute('role','status');info.append(state);
    const actions=el('div',null,'settings-performance-actions');info.append(actions);
    const start=button(t('enable','Connect aktivieren'),()=>act(async()=>{status=await enable(true);render();message.textContent=status.error?diagnose(status.error):status.running?t('enabled','API gestartet.'):t('busy','Bitte erneut prüfen.');}));
    const stop=button(t('disable','Connect deaktivieren'),()=>act(async()=>{status=await enable(false);render();message.textContent=status.error?diagnose(status.error):!status.running?t('disabled','API gestoppt.'):t('busy','Bitte erneut prüfen.');}));
    const refresh=button(t('refresh','Status aktualisieren'),()=>act(update));
    const verify=button(t('test','API-Verbindung testen'),()=>act(async()=>{const result=await test();message.textContent=result.ok?`${t('testOK','Authentifizierte API-Abfrage erfolgreich. Sensorstatus:')} ${result.sensorState}`:diagnose(result.code);await update();}));
    actions.append(start,stop,refresh,verify);
    const message=el('p',null,'settings-view-help');message.setAttribute('role','status');info.append(message);
    const auto=el('input');auto.type='checkbox';auto.checked=true;const label=el('label');label.append(auto,document.createTextNode(` ${t('auto','Status alle 3 Sekunden aktualisieren (nur auf dieser Seite)')}`));info.append(label);auto.addEventListener('change',()=>{clear();if(auto.checked&&active)act(update);});
    const metrics=el('div',null,'settings-performance-helper');info.append(metrics);
    const security=section(t('security','Token & Sicherheit'));
    security.append(el('p',t('tokenHelp','Der vorhandene Token bleibt erhalten und wird nicht angezeigt. Kopiere ihn nur in die lokalen Plugin-Einstellungen. Die Zwischenablage kann von anderen Programmen gelesen werden. Keine Ports freigeben.'),'settings-view-help'));
    const tokenStatus=el('p',null,'settings-view-help');tokenStatus.setAttribute('role','status');
    const token=button(t('copy','Connect-Token kopieren'),()=>act(async()=>{try{await copy();tokenStatus.textContent=t('copied','Token in die Zwischenablage kopiert.');}catch{tokenStatus.textContent=t('readError','Connect-Aktion fehlgeschlagen.');}}));security.append(token,tokenStatus);
    const plugins = section(t("pluginTitle","Plugin API v1"));
    const pluginHelp = el("p",t("pluginHelp"),"settings-view-help");
    const input = el("textarea");
    input.rows = 4;
    input.maxLength = 4096;
    input.style.width = "100%";
    input.placeholder = '{"api":1,"id":"my-plugin","name":"My Plugin","version":"1.0.0","permissions":["panels.read"]}';
    input.setAttribute("aria-label",t("pluginTitle"));
    const feedback = el("p",null,"settings-view-help");
    feedback.setAttribute("role","status");
    const review = el("div");
    const accessList = el("div");
    const controls = el("div",null,"settings-performance-actions");
    const describe = plugin => {
      const row = el("div");
      row.append(el("strong",plugin.name+" · "+plugin.version+" ("+plugin.id+")"));
      const list = el("ul");
      for (const scope of plugin.permissions) list.append(el("li",t(scope)));
      row.append(list);
      return row;
    };
    let request = 0;
    async function manage(action,value) {
      const ticket = ++request;
      feedback.textContent = "";
      review.replaceChildren();
      try {
        const result = await root.edex.pluginAccess(action,value);
        if (disposed || ticket !== request) return;
        if (action === "review") {
          if (input.value !== value) return;
          review.append(describe(result),button(t("pluginGrant"),()=>manage("grant",result)));
          return;
        }
        if (action === "grant") {
          input.value = "";
          feedback.textContent = t("pluginCopied");
        }
        if (action === "revoke") feedback.textContent = t("pluginRevoked");
        accessList.replaceChildren();
        for (const plugin of result) {
          const row = describe(plugin);
          row.append(button(t("pluginRevoke"),()=>manage("revoke",plugin.id)));
          accessList.append(row);
        }
      } catch { feedback.textContent = t("pluginError"); }
    }
    input.oninput = () => { review.replaceChildren(); feedback.textContent = ""; };
    controls.append(button(t("pluginReview"),()=>manage("review",input.value)));
    plugins.append(pluginHelp,input,controls,review,feedback,accessList);
    const sample=section(t('hardware','Letzte über die API bereitgestellte Hardware-Daten'));
    sample.append(el('p',t('sampleHelp','Nur die letzte erfolgreiche API-Abfrage (auch eigener Test), keine zusätzliche Sensorabfrage. Keine Empfangsbestätigung des Tablets.'),'settings-view-help'));
    const data=el('div',null,'settings-performance-helper');sample.append(data);
    const png=section(t('png','Zuletzt exportiertes Plugin-PNG'));if(previewHost)previewHost.append(png);
    const pngStatus=el('p',null,'settings-view-help');const image=el('img',null,'settings-connect-png');image.hidden=true;image.alt=t('png','Zuletzt exportiertes Plugin-PNG');png.append(pngStatus,image);
    const pngRefresh=button(t('pngRefresh','PNG aktualisieren'),()=>act(updatePNG));png.append(pngRefresh);
    const help=section(t('help','Einrichtung in Touch Portal'));
    const steps=el('ol');for(const [key,fallback] of [['step1','Touch Portal Desktop und Node.js 22+ installieren. Das mitgelieferte Plugin Version 16 importieren und aktivieren.'],['step2','Connect aktivieren und Token kopieren. In Touch Portal unter BOCKIS eDEX Connect in das Token-Feld einfügen und speichern.'],['step3','API-Verbindung testen. Im Plugin den State Connect diagnostic prüfen; OK bestätigt die Plugin-Abfrage.'],['step4','Für das lokale Vorschaubild Save local preview einschalten. Das Tablet wie gewohnt mit Touch Portal Desktop verbinden.']])steps.append(el('li',t(key,fallback)));help.append(steps);
    function diagnose(code){const labels={EADDRINUSE:t('portBusy','Port 8765 ist bereits belegt.'),EACCES:t('access','Zugriff verweigert.'),EPERM:t('access','Zugriff verweigert.'),HTTP_401:t('auth','HTTP 401 – Authentifizierung fehlgeschlagen.'),HTTP_503:t('unavailable','HTTP 503 – Hardware nicht verfügbar.'),ECONNREFUSED:t('refused','Lokale API nicht erreichbar.'),TIMEOUT:t('timeout','Zeitlimit der API-Abfrage erreicht.'),DISABLED:t('disabled','API gestoppt.'),BUSY:t('busy','Bitte erneut prüfen.')};return labels[code]||`${t('error','Connect-Fehler:')} ${code||'—'}`;}
    function pairs(target,rows){target.replaceChildren();for(const [name,value] of rows){const row=el('div');row.append(el('span',name),el('strong',value==null?'—':String(value)));target.append(row);}}
    const format=(value,unit)=>Number.isFinite(value)?`${value.toFixed(1)} ${unit}`:'—';
    const time=value=>value&&Number.isFinite(new Date(value).getTime())?new Date(value).toLocaleString():'—';
    const yes=value=>value==null?'—':value?t('yes','Ja'):t('no','Nein');
    function render(){
      const s=status?.stats, v=s?.lastSample;
      state.textContent=status?`${status.running?t('running','Lokale API läuft'):t('offline','Lokale API gestoppt')}${status.error?' · '+diagnose(status.error):''}`:t('loading','Status wird geladen …');
      start.disabled=busy||!status||status.busy||(status.running&&status.configured===true);stop.disabled=busy||!status||status.busy||(!status.running&&status.configured!==true);verify.disabled=busy||!status?.running||status.busy;refresh.disabled=busy;token.disabled=busy;pngRefresh.disabled=busy;
      pairs(metrics,[[t('endpoint','API-Adresse'),status?.endpoint],[t('configured','Beim Start aktiviert'),yes(status?.configured)],[t('success','Erfolgreiche Abfragen'),s?.successes],[t('unauthorized','HTTP 401'),s?.unauthorized],[t('failure','HTTP 503'),s?.failures],[t('lastSuccess','Letzte erfolgreiche Abfrage'),time(s?.lastSuccess)],[t('sensorState','Sensorstatus'),s?.sensorState]]);
      pairs(data,[[t('sampleAt','Messzeitpunkt'),time(v?.sampleAt)],['CPU',format(v?.cpuLoad,'%')],['CPU °C',format(v?.cpuTemp,'°C')],['GPU',format(v?.gpuLoad,'%')],['GPU °C',format(v?.gpuTemp,'°C')],['RAM',format(v?.ramLoad,'%')],[t('drives','Laufwerke'),v?.drives]]);
    }
    function clear(){if(timer!==null){clearTimeout(timer);timer=null;}}
    function schedule(){clear();if(active&&!disposed&&auto.checked&&document.visibilityState!=='hidden')timer=setTimeout(()=>{timer=null;act(update);},3000);}
    async function update(){const result=await read();if(active&&!disposed){status=result;render();}}
    async function updatePNG(){const result=await preview();if(!active||disposed)return;image.hidden=!result;if(result){image.src=result.dataUrl;pngStatus.textContent=`${result.width} × ${result.height} · ${time(result.modified)}`;}else{image.removeAttribute('src');pngStatus.textContent=t('pngMissing','Kein lokales PNG vorhanden. Save local preview im Plugin aktivieren.');}}
    async function act(fn){if(busy||!active||disposed)return;clear();busy=true;render();try{await fn();}catch{if(active&&!disposed)message.textContent=t('readError','Connect-Aktion fehlgeschlagen.');}finally{busy=false;if(!disposed){render();if(reenter&&active){reenter=false;act(async()=>{await update();await updatePNG();});}else schedule();}}}
    function show(value){if(disposed||active===value)return;active=value;clear();if(active){if(root.edex?.pluginAccess) manage("list");if(busy)reenter=true;else act(async()=>{await update();await updatePNG();});}else{reenter=false;image.hidden=true;image.removeAttribute('src');}}
    function visibility(){if(document.visibilityState==='hidden')clear();else if(active&&auto.checked)act(update);}
    document.addEventListener('visibilitychange',visibility);
    function dispose(){disposed=true;active=false;clear();document.removeEventListener('visibilitychange',visibility);image.removeAttribute('src');}
    render();return {show,dispose};
  }
  root.edexConnectManager={attach};
})(window);
