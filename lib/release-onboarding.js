"use strict";
const { compareVersions, versionParts } = require("./update-checker");
const presetModel = require("../src/renderer/preset-model");
const { DEFAULTS } = require("./settings-store");
const locales = {de: require("../src/locales/de.json"), en: require("../src/locales/en.json"), "zh-Hant": require("../src/locales/zh-Hant.json")};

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
function releasePatch(settings, version, choice, primaryId) {
  if (releaseMode(settings, version) !== "update") throw new Error("No pending release selection");
  let patch = {startupPreset:"", startupPresetMode:"last"};
  if (choice?.kind === "standard") patch = standardPatch(settings);
  else if (choice?.kind === "user") {
    const preset = settings.presets.find(p => p.name === choice.name);
    if (!preset) throw new Error("Preset nicht gefunden");
    patch = {...presetModel.apply(settings, preset, primaryId), startupPreset:"", startupPresetMode:"last"};
  } else if (choice?.kind !== "keep") throw new Error("Invalid release selection");
  return {...patch, releaseOnboarding: {version, tourPending:true}};
}
function textFor(locale, key, values={}) {
  const value = (locales[locale] || locales.en)[`firstRun.${key}`] || locales.en[`firstRun.${key}`] || key;
  return value.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}
async function chooseRelease(dialog, settings, version) {
  const t = (key, values) => textFor(settings.locale, key, values);
  const presets = settings.presets || [];
  const choices = [{kind:"keep", label:t("updateKeep")}, {kind:"standard", label:t("updateStandard")}];
  if (presets.length) choices.push({kind:"user", label:t("updateUser")});
  choices.push({kind:"later", label:t("updateLater")});
  const result = await dialog.showMessageBox({type:"info", title:t("updateTitle"), message:t("updateMessage",{version}), detail:t("updateDetail"), buttons:choices.map(c=>c.label), defaultId:0, cancelId:choices.length-1, noLink:true});
  const choice = choices[result.response];
  if (!choice || choice.kind === "later") return null;
  if (choice.kind === "standard") {
    const confirmed = await dialog.showMessageBox({type:"warning",title:t("updateStandard"),message:(locales[settings.locale] || locales.en)["settings.presets.standardConfirm"],buttons:[t("updateStandard"),t("updateLater")],defaultId:1,cancelId:1,noLink:true});
    return confirmed.response === 0 ? {kind:"standard"} : null;
  }
  if (choice.kind !== "user") return {kind:choice.kind};
  // Page long lists; user names are never interpreted as control commands.
  let offset = 0;
  while (true) {
    const rows = presets.slice(offset,offset+5).map(p=>({kind:"user",name:p.name,label:p.name}));
    if (offset > 0) rows.push({kind:"prev",label:t("back")});
    if (offset+5 < presets.length) rows.push({kind:"next",label:t("next")});
    rows.push({kind:"later",label:t("updateLater")});
    const selected = await dialog.showMessageBox({type:"question",title:t("updateTitle"),message:t("updateUser"),detail:t("updateUserDetail"),buttons:rows.map(r=>r.label),defaultId:rows.length-1,cancelId:rows.length-1,noLink:true});
    const row=rows[selected.response];
    if (!row || row.kind === "later") return null;
    if (row.kind === "prev") {offset-=5;continue;}
    if (row.kind === "next") {offset+=5;continue;}
    return {kind:"user",name:row.name};
  }
}
module.exports = {standardPatch,releaseMode,releasePatch,chooseRelease};
