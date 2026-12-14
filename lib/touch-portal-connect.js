"use strict";
const http = require('node:http');
const crypto = require('node:crypto');
const { hardwareSummary } = require('./connect-manager');
const { buildModel } = require('../src/panels/hardware-dashboard');
const { normalize, selectNetwork } = require('../src/panels/hardware-dashboard-options');
const PANEL_LABELS = Object.freeze({
  clock: 'Uhr',
  coderain: 'Code-Regen',
  cpu: 'Prozessor',
  ram: 'Arbeitsspeicher',
  toplist: 'Prozesse',
  globe: 'Weltansicht',
  conninfo: 'Netzwerkverkehr',
  calendar: 'Kalender',
  drives: 'Laufwerke',
  filesearch: 'Schnellsuche',
  terminal: 'Terminal',
  weather: 'Wetter',
  hwinfo: 'Hardware-Monitor',
  cockpit: 'Cockpit',
  media: 'Media Center',
  quicklaunch: 'Schnellstart',
  cassette: 'Musikkassette',
  ddj: 'DDJ-1000',
  cpuRail: 'CPU-Versorgung',
  calculator: 'Rechner',
  autostart: 'Autostart',
  log: 'Log',
  dock: 'Dock',
  taskdock: 'Task-Panel'
});
function activePanelsForSettings(settings) {
  const displays = settings?.displayLayouts;
  if (!displays || typeof displays !== 'object' || Array.isArray(displays)) return [];
  const active = new Set();
  for (const display of Object.values(displays)) {
    const layout = display?.layout;
    if (!layout || typeof layout !== 'object' || Array.isArray(layout)) continue;
    for (const [id, box] of Object.entries(layout)) {
      if (Object.hasOwn(PANEL_LABELS, id) && box && typeof box === 'object' && !Array.isArray(box)) active.add(id);
    }
  }
  return Object.entries(PANEL_LABELS)
    .filter(([id]) => active.has(id))
    .map(([id, label]) => ({ id, label }));
}
function createConnect({ plugins, getSnapshot, getSettings, getTheme = () => null, rasterizer, port = 8765, token = crypto.randomBytes(32).toString('hex') }) {
  let server, pending, cached, cachedAt = 0;
  const histories=new Map();
  function historyFor(data,visual){
    const gpu=visual.gpuId?data.gpus?.find(g=>g.id===visual.gpuId)?.gpu:data.gpu;
    const key=JSON.stringify([data.historySource,visual.gpuId||data.gpuId]);
    if(!histories.has(key)){if(histories.size>=8)histories.delete(histories.keys().next().value);histories.set(key,[]);}
    const rows=histories.get(key),time=Date.now(),stamp=data.sampleAt;
    if(!rows.length||((!stamp||rows.at(-1).stamp!==stamp)&&time-rows.at(-1).time>=750)){
      const val=v=>data.state==='ready'&&Number.isFinite(v)?v:null;rows.push({time,stamp,readings:{'cpu.load':val(data.cpu?.load),'gpu.load':val(gpu?.load)}});
    }
    while(rows.length&&(rows[0].time<time-120000||rows.length>121))rows.shift();return rows;
  }
  const stats = {successes:0, unauthorized:0, failures:0, lastSuccess:null, sensorState:null, lastSample:null};
  const expected = Buffer.from(`Bearer ${token}`);
  async function read() {
    if (cached && Date.now() - cachedAt < 1000) return cached;
    if (!pending) pending = Promise.resolve().then(getSnapshot).then(snapshot => {
      const settings = getSettings() || {};
      const options = normalize(settings.hardwareDashboard);
      const model = buildModel(snapshot, options.gpuId, options.sensorMappings);
      const network = selectNetwork(model.networks, options.networkAdapter);
      let accent = null;
      try { accent = require('../src/panels/hardware-overview-model').themeAccent(getTheme()); } catch { /* theme unavailable */ }
      cached = { api: 1, activePanels: activePanelsForSettings(settings), historySource: crypto.createHash("sha256").update(JSON.stringify(Object.entries(options.sensorMappings).sort())).digest("hex"), gpuId: model.gpuId, themeAccent: accent, overviewTemplate: options.overviewTemplate, overviewSlots: options.overviewSlots, customLayout: options.customLayout, state: snapshot.state, sampleAt: snapshot.sampleAt || '', cpu: model.cpu, gpu: model.gpu, ram: model.ram, vram: model.vram, board: model.board, network, drives: model.drives, storage: model.storage,
        gpus: model.gpus.map(device => { const m = buildModel(snapshot, device.id, options.sensorMappings); return { id: device.id, gpu: m.gpu, vram: m.vram }; }) };
      cachedAt = Date.now(); return cached;
    }).finally(() => { pending = null; });
    return pending;
  }
  async function start() {
    if (server) throw new Error('Connect already running');
    const instance = http.createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
      const send = (code, data) => { if (!res.destroyed) { res.statusCode = code; res.end(JSON.stringify(data)); } };
      if (plugins && (req.url === '/v1/plugin' || req.url.startsWith('/v1/plugin/'))) {
        try { return await plugins().handle(req,send,read); }
        catch { return send(503,{error:'Plugin API unavailable'}); }
      }
      const auth = Buffer.from(req.headers.authorization || '');
      if (req.headers.origin || auth.length !== expected.length || !crypto.timingSafeEqual(auth, expected)) { stats.unauthorized++; return send(401, { error: 'Unauthorized' }); }
      let url; try { url = new URL(req.url, 'http://127.0.0.1'); } catch { return send(400,{error:'Invalid URL'}); }
      if (req.method !== 'GET' || url.pathname !== '/v1/hardware') return send(404, { error: 'Not found' });
      const rawVisual=url.searchParams.get('overview');let visual;
      if(rawVisual!==null){try{if(rawVisual.length>4096)throw Error();visual=JSON.parse(rawVisual);if(!visual||typeof visual!=='object'||Array.isArray(visual))throw Error();}catch{return send(400,{error:'Invalid overview request'});}}
      try { let data = await read(); if(visual&&rasterizer){try{const spec=require('./overview-export').makeExport(data,visual,getTheme(),historyFor(data,visual));const overviewPng=await rasterizer.render(spec);data={...data,overviewPng,overviewRenderer:'shared-svg'};}catch{data={...data,overviewRenderer:'fallback'};}} stats.successes++; stats.lastSuccess = new Date().toISOString(); stats.sensorState = data.state; stats.lastSample = hardwareSummary(data); send(200, data); } catch { stats.failures++; send(503, { error: 'Hardware unavailable' }); }
    });
    instance.requestTimeout = 5000; instance.headersTimeout = 5000; instance.maxConnections = 16;
    server = instance;
    try { await new Promise((resolve, reject) => { instance.once('error', reject); instance.listen(port, '127.0.0.1', resolve); }); }
    catch (error) { server = null; throw error; }
    return instance.address().port;
  }
  async function stop() { const instance = server; server = null; cached = null; histories.clear(); rasterizer?.close?.(); if (instance) { instance.closeAllConnections(); await new Promise(resolve => instance.close(resolve)); } }
  return { start, stop, token, status: () => ({...stats, lastSample: stats.lastSample ? {...stats.lastSample} : null}) };
}
module.exports = { createConnect, activePanelsForSettings };
