'use strict';
const mapping = require('../../lib/display-mapping');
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
function capture(current, name, displayId, layout, connected = []) {
  if (!validLayout(layout) || !record(layout.layout)) throw new Error('Ungültiges Preset-Layout');
  const settings = snapshot(current);
  const displays = connected.map(d => record(d) ? d : { id: d });
  const clean = entry => { const out = copy(entry); delete out.layoutRevision; return out; };
  const working = { ...layouts(current.displayLayouts), [displayId]: layout };
  // A preset describes the connected desktop at the instant of capture. Old
  // IDs in the working cache must not become additional saved monitors.
  const ids = new Set(displays.length ? displays.map(d => String(d.id))
    : [...Object.keys(working), ...Object.keys(current.displayLayoutSettings || {})]);
  ids.add(String(displayId));
  const displayLayouts = {};
  for (const id of ids) {
    if (!working[id]) continue;
    const display = displays.find(d => String(d.id) === id);
    displayLayouts[id] = mapping.forDisplay(clean(working[id]), display);
  }
  settings.displayLayoutSettings = Object.fromEntries([...ids].filter(id => /^-?\d+$/.test(id))
    .map(id => [id, monitor.pick(monitor.effective(current, id))]));
  if (settings.displayWallpapers && displays.length) {
    settings.displayWallpapers = Object.fromEntries(Object.entries(settings.displayWallpapers).filter(([id]) => ids.has(id)));
  }
  return { name, createdAt: new Date().toISOString(), settings, layout: copy(displayLayouts[displayId]), displayLayouts };
}

function sourcesFor(preset, displays, userData) {
  return mapping.displaySources(preset.displayLayouts || {}, displays, { userData, createdAt: preset.createdAt });
}

function previewSources(presets, displays, userData) {
  return (presets || []).flatMap(preset => {
    const sources = sourcesFor(preset, displays, userData);
    return Object.keys(sources).length ? [{ name: preset.name, createdAt: preset.createdAt, sources }] : [];
  });
}

function apply(current, preset, primaryId, displays = [], userData) {
  if (!record(preset?.settings) || !validLayout(preset.layout)) throw new Error('Ungültiges Preset');
  const patch = snapshot(preset.settings);
  const sources = sourcesFor(preset, displays, userData);
  const profiles = mapping.rekey(monitor.profiles(patch.displayLayoutSettings), sources);
  if (patch.displayWallpapers) patch.displayWallpapers = mapping.rekey(patch.displayWallpapers, sources);
  const legacyProfile = monitor.pick(patch);
  for (const k of monitor.keys) delete patch[k];
  const savedLayouts = record(preset.displayLayouts)
    ? mapping.remapLayouts(layouts(preset.displayLayouts), displays, sources)
    : { [String(primaryId)]: copy(preset.layout) };
  if (mapping.unresolvedLayouts(savedLayouts, displays)) {
    throw new Error('Die gespeicherten Monitore konnten nicht eindeutig zugeordnet werden. Das aktuelle Layout bleibt erhalten.');
  }
  // Legacy presets captured before profiles existed used the same settings on
  // all saved displays. Never use the origin layout on an unrelated monitor.
  for (const id of Object.keys(savedLayouts)) if (!Object.hasOwn(profiles,id) && Object.keys(legacyProfile).length) profiles[id]=legacyProfile;
  patch.displayLayoutSettings={...current.displayLayoutSettings,...profiles};
  // Mark the working copies, never the stored originals. A restored layout
  // must not be repacked by renderer startup or background dock sizing.
  patch.displayLayouts=Object.fromEntries(Object.entries(savedLayouts).map(([id,entry])=>[id,{...entry,preservePresetGeometry:true,presetTaskDockFixed:true}]));
  // A monitor added after capture has no preset layout. Full map replacement
  // must not erase the working desktop on that monitor.
  if (record(preset.displayLayouts)) {
    for (const { id } of displays) {
      if (savedLayouts[id]) continue;
      if (current.displayLayouts?.[id]) patch.displayLayouts[id] = copy(current.displayLayouts[id]);
      if (patch.displayWallpapers && current.displayWallpapers?.[id] && !patch.displayWallpapers[id]) {
        patch.displayWallpapers[id] = current.displayWallpapers[id];
      }
    }
  }
  patch.activePresetName=preset.name;
  patch.presetLayoutRevision=(Number(current.presetLayoutRevision)||0)+1;
  if(patch.hardwareDashboard) patch.hardwareDashboard={...current.hardwareDashboard,...patch.hardwareDashboard};
  return patch;
}
module.exports={snapshot,normalize,capture,apply,previewSources};
