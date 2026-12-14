'use strict';
const monitor = require('./monitor-layout-settings');
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const copy = v => JSON.parse(JSON.stringify(v));
// Only desktop appearance/layout fields belong to presets. Machine-specific
// connections, driver selections, credentials and OS integration stay global.
const keys = ['theme','wallpaper','wallpaperMotion','displayWallpapers','desktopSyncAcrossDisplays','desktopIconPack','desktopCursorPack','panelOpacity','contrastMode','snapWidgets','snapGap','iconView','gridSize','clockScale','clockLedColor','clockShowDate','clockDisplayMode','clockTimeFormat','clockDateFormat','clockPanelFrame','ramGaugeMode','rainFontSize','rainSpeed','searchFontSize','desktopIconScale','desktopFontScale','pathIconScale','pathFontScale','layoutMode','uiScale','gridLineSweep','gridSweepCount','gridSweepLength','gridSweepSpeed','dockEnabled','taskbarIntegrationEnabled','taskDockAutoGrow','taskDockMaxWidth','taskDockTileSize','taskDockShowLabels','dockFrameStyle','dockPosition','dockWidth','dockHeight','dockLabelColor','windowZoneEnabled','edgeZoneEnabled','windowZoneMargins','windowZoneUnit','displayLayoutSettings','cpuRailEffects'];
function snapshot(s) {
  const result = {};
  for (const k of keys) if (s && Object.hasOwn(s,k) && s[k] !== undefined) result[k] = copy(s[k]);
  if (record(s?.hardwareDashboard)) {
    result.hardwareDashboard = {};
    for (const k of ['view','overviewSlots','overviewTemplate','customLayout','sections']) if (Object.hasOwn(s.hardwareDashboard,k) && s.hardwareDashboard[k] !== undefined) result.hardwareDashboard[k] = copy(s.hardwareDashboard[k]);
  }
  return result;
}
function validLayout(entry) {
  return record(entry) && (!Object.hasOwn(entry,'layout') || (record(entry.layout) && Object.values(entry.layout).every(record)))
    && (!Object.hasOwn(entry,'pathCards') || (Array.isArray(entry.pathCards) && entry.pathCards.every(record)))
    && (!Object.hasOwn(entry,'desktopFolderTabs') || (Array.isArray(entry.desktopFolderTabs) && entry.desktopFolderTabs.every(record)));
}
function layouts(v) {
  return Object.fromEntries(Object.entries(record(v)?v:{}).filter(([id,entry])=>/^-?\d+$/.test(id)&&validLayout(entry)).map(([id,entry])=>[id,copy(entry)]));
}
function normalize(value) {
  if (!Array.isArray(value)) return [];
  const names = new Set(), result = [];
  for (const p of value) {
    if (!record(p)||typeof p.name!=='string'||!record(p.settings)||!validLayout(p.layout)) continue;
    const name=p.name.trim().slice(0,80); if(!name||names.has(name))continue;
    names.add(name);
    // Preserve legacy stored snapshots; sanitize fields on application rather
    // than silently rewriting their original contents on every settings save.
    result.push({name,createdAt:String(p.createdAt||''),settings:copy(p.settings),layout:copy(p.layout),...(record(p.displayLayouts)?{displayLayouts:layouts(p.displayLayouts)}:{})});
  }
  return result;
}
function capture(current,name,displayId,layout,connectedIds=[]) {
  if (!validLayout(layout) || !record(layout.layout)) throw new Error('Ungültiges Preset-Layout');
  const settings = snapshot(current);
  const clean = entry => { const out = copy(entry); delete out.layoutRevision; return out; };
  const displayLayouts = {...Object.fromEntries(Object.entries(layouts(current.displayLayouts)).map(([id,entry])=>[id,clean(entry)])),[String(displayId)]:clean(layout)};
  const ids = new Set([...Object.keys(displayLayouts),...Object.keys(current.displayLayoutSettings||{}),...connectedIds.map(String)]);
  settings.displayLayoutSettings=Object.fromEntries([...ids].filter(id=>/^-?\d+$/.test(id)).map(id=>[id,monitor.pick(monitor.effective(current,id))]));
  return {name,createdAt:new Date().toISOString(),settings,layout:clean(layout),displayLayouts};
}
function apply(current,preset,primaryId) {
  if (!record(preset?.settings) || !validLayout(preset.layout)) throw new Error('Ungültiges Preset');
  const patch=snapshot(preset.settings);
  const profiles=monitor.profiles(patch.displayLayoutSettings);
  const legacyProfile=monitor.pick(patch);
  for(const k of monitor.keys) delete patch[k];
  const savedLayouts=record(preset.displayLayouts)?layouts(preset.displayLayouts):{[String(primaryId)]:copy(preset.layout)};
  // Legacy presets captured before profiles existed used the same settings on
  // all saved displays. Never use the origin layout on an unrelated monitor.
  for (const id of Object.keys(savedLayouts)) if (!Object.hasOwn(profiles,id) && Object.keys(legacyProfile).length) profiles[id]=legacyProfile;
  patch.displayLayoutSettings={...current.displayLayoutSettings,...profiles};
  // Mark the working copies, never the stored originals. A restored layout
  // must not be repacked by renderer startup or background dock sizing.
  patch.displayLayouts=Object.fromEntries(Object.entries(savedLayouts).map(([id,entry])=>[id,{...entry,preservePresetGeometry:true,presetTaskDockFixed:true}]));
  patch.activePresetName=preset.name;
  patch.presetLayoutRevision=(Number(current.presetLayoutRevision)||0)+1;
  if(patch.hardwareDashboard) patch.hardwareDashboard={...current.hardwareDashboard,...patch.hardwareDashboard};
  return patch;
}
module.exports={snapshot,normalize,capture,apply};
