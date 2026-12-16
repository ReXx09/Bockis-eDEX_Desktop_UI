"use strict";
const { compareVersions, versionParts } = require("./update-checker");
const presetModel = require("../src/renderer/preset-model");
const { DEFAULTS } = require("./settings-store");

// The factory preset is a recipe from shipped defaults, not a row in the user
// preset list. Every call returns independent values; no preset CRUD can edit it.
function standardPatch(current) {
  const patch = presetModel.snapshot(DEFAULTS);
  patch.displayLayoutSettings = {};
  patch.displayLayouts = {};
  patch.activePresetName = "";
  patch.startupPreset = "";
  patch.startupPresetMode = "last";
  patch.presetLayoutRevision = (Number(current.presetLayoutRevision) || 0) + 1;
  // Preserve sensor mappings and other machine-specific hardware options.
  patch.hardwareDashboard = {...current.hardwareDashboard, ...patch.hardwareDashboard};
  // Presets only define the desktop, not consent for Windows integration.
  delete patch.taskbarIntegrationEnabled;
  return patch;
}
function releaseMode(settings, version) {
  if (!versionParts(version)) throw new Error("Invalid release version");
  const last = settings.releaseOnboarding?.version;
  if (versionParts(last) && compareVersions(version, last) <= 0) return "none";
  return settings.firstRun?.completed === false ? "first" : "update";
}
function releasePatch(settings, version, choice, primaryId, displays, userData) {
  if (releaseMode(settings, version) !== "update") throw new Error("No pending release selection");
  let patch = {startupPreset:"", startupPresetMode:"last"};
  if (choice?.kind === "standard") patch = standardPatch(settings);
  else if (choice?.kind === "user") {
    const preset = settings.presets.find(p => p.name === choice.name);
    if (!preset) throw new Error("Preset nicht gefunden");
    patch = {...presetModel.apply(settings, preset, primaryId, displays, userData), startupPreset:"", startupPresetMode:"last"};
  } else if (choice?.kind !== "keep") throw new Error("Invalid release selection");
  return {...patch, releaseOnboarding: {version, tourPending:true}};
}
module.exports = {standardPatch,releaseMode,releasePatch};
