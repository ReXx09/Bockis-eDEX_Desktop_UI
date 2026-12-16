"use strict";
const path = require("node:path");
const { sameViewport } = require("../src/renderer/monitor-layout-settings");
const { readLogTail } = require("./log-tail");

function validSize(size) {
  return Number.isFinite(size?.width) && size.width > 0 && Number.isFinite(size.height) && size.height > 0;
}
function sameSize(a, b) {
  return validSize(a) && validSize(b) && a.width === b.width && a.height === b.height;
}
function validBounds(bounds) {
  return validSize(bounds) && Number.isFinite(bounds.x) && Number.isFinite(bounds.y);
}
function sameBounds(a, b) {
  return validBounds(a) && sameSize(a, b) && a.x === b.x && a.y === b.y;
}

// Electron's ID and enumeration order can both change on reboot. Store Windows
// desktop coordinates in DIP separately from the renderer viewport in pixels.
function forDisplay(entry, display) {
  if (!entry || !validBounds(display?.bounds)) return entry;
  const { x, y, width, height } = display.bounds;
  return { ...entry, displayIndex: display.index, displayBounds: { x, y, width, height } };
}

// Older installations only recorded the origin and size together in fit logs.
// Read at most two bounded files once. Never infer recency from numeric ID order.
let cachedDirectory, cachedFits;
function legacyFits(userData) {
  if (!userData) return [];
  if (cachedDirectory === userData) return cachedFits;
  const file = path.join(userData, "logs", "edex-ui.log");
  const fits = [];
  for (const log of [file + ".1", file]) {
    const rows = readLogTail(log, 1000, undefined, line => line.includes("[edex] fit display="));
    for (const row of rows) {
      if (row.event !== "console.log") continue;
      const match = /^\[edex\] fit display=(-?\d+) (-?\d+),(-?\d+) (\d+)x(\d+)$/.exec(row.message);
      const time = Date.parse(row.time);
      if (!match || !Number.isFinite(time)) continue;
      const [, id, x, y, width, height] = match;
      fits.push({ id, time, bounds: { x: +x, y: +y, width: +width, height: +height } });
    }
  }
  cachedDirectory = userData;
  cachedFits = fits;
  return fits;
}

function displaySources(layouts, displays, { userData, createdAt, allowIndex = false } = {}) {
  const sources = {};
  const connected = new Set(displays.map(d => String(d.id)));
  const missing = displays.filter(d => !layouts[String(d.id)]);
  const candidates = Object.entries(layouts).filter(([id, entry]) => !connected.has(id) && entry?.layout);
  if (!missing.length || !candidates.length) return sources;

  const history = new Map();
  const cutoff = createdAt === undefined ? Date.now() : Date.parse(createdAt);
  if (candidates.some(([, entry]) => !entry.displayBounds)) {
    for (const fit of legacyFits(userData)) {
      if (fit.time <= cutoff && fit.time > (history.get(fit.id)?.time ?? 0)) history.set(fit.id, fit);
    }
  }
  const available = new Set(candidates.map(([id]) => id));
  // Match a source only if the reverse association is unambiguous as well.
  function assign(matches, preferRecent = false) {
    for (const display of missing) {
      if (sources[display.id]) continue;
      let ids = [...available].filter(id => matches(id, display));
      if (preferRecent && ids.length > 1 && ids.every(id => history.has(id))) {
        const last = Math.max(...ids.map(id => history.get(id).time));
        ids = ids.filter(id => history.get(id).time === last);
      }
      if (ids.length !== 1) continue;
      const id = ids[0];
      if (missing.some(d => d !== display && !sources[d.id] && matches(id, d))) continue;
      sources[display.id] = id;
      available.delete(id);
    }
  }
  assign((id, d) => sameBounds(layouts[id].displayBounds, d.bounds));
  assign((id, d) => !layouts[id].displayBounds && sameBounds(history.get(id)?.bounds, d.bounds), true);
  // A stale alias for a screen which is already matched must not fill a
  // different, newly plugged-in screen merely because the resolution fits.
  for (const id of available) {
    const bounds = layouts[id].displayBounds || history.get(id)?.bounds;
    if (displays.some(d => (layouts[d.id] || sources[d.id]) && sameBounds(bounds, d.bounds))) available.delete(id);
  }
  assign((id, d) => sameViewport(layouts[id].presetViewport, d.physicalSize, d.scaleFactor));
  if (allowIndex) {
    assign((id, d) => !layouts[id].displayBounds && !history.has(id) && !validSize(layouts[id].presetViewport)
      && Number.isInteger(d.index) && layouts[id].displayIndex === d.index);
  }
  return sources;
}

function unresolvedLayouts(layouts, displays) {
  const missing = displays.filter(d => !layouts[d.id]);
  if (!missing.length || !Object.keys(layouts).length) return false;
  if (missing.length === displays.length) return true;
  const connected = new Set(displays.map(d => String(d.id)));
  return Object.entries(layouts).some(([id, entry]) => !connected.has(id) && missing.some(d =>
    sameBounds(entry.displayBounds, d.bounds) || sameViewport(entry.presetViewport, d.physicalSize, d.scaleFactor)
    || (!entry.displayBounds && !validSize(entry.presetViewport) && Number.isInteger(d.index) && entry.displayIndex === d.index)));
}

function rekey(values, sources) {
  const next = { ...values };
  for (const [target, source] of Object.entries(sources)) {
    if (!Object.hasOwn(next, source)) continue;
    next[target] = next[source];
    delete next[source];
  }
  return next;
}

function remapLayouts(layouts, displays, sources) {
  const next = rekey(layouts, sources);
  for (const display of displays) {
    if (next[display.id]) next[display.id] = forDisplay(next[display.id], display);
  }
  return next;
}

function workingPatch(settings, displays, userData) {
  const layouts = settings.displayLayouts || {};
  const sources = displaySources(layouts, displays, { userData, allowIndex: !settings.presetLayoutRevision });
  if (!Object.keys(sources).length) return null;
  const patch = { displayLayouts: remapLayouts(layouts, displays, sources) };
  for (const key of ["displayLayoutSettings", "displayWallpapers", "displayPerformanceProfiles"]) {
    if (settings[key]) patch[key] = rekey(settings[key], sources);
  }
  return patch;
}

module.exports = { forDisplay, displaySources, unresolvedLayouts, rekey, remapLayouts, workingPatch };
