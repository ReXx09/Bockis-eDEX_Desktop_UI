"use strict";

// All mutation is user-triggered. No install, enable, update or removal is run on startup.
const { PILOT_MODS } = require("./windows-style-integration");
const ALLOWED_IDS = Object.freeze(PILOT_MODS.map((mod) => mod.id));

function validateSelection(ids) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > ALLOWED_IDS.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => typeof id !== "string" || !ALLOWED_IDS.includes(id))) {
    throw new Error("Bitte mindestens ein gültiges Windhawk-Mod auswählen.");
  }
  return ids;
}

// Existing installed mods are never reinstalled, updated or removed.
// For an existing mod, only explicitly requested per-user configuration and enabled state change.
async function provisionSelected({ ids, confirmed, adapter }) {
  validateSelection(ids);
  if (confirmed !== true) throw new Error("Die Mod-Einrichtung benötigt eine ausdrückliche Zustimmung.");
  if (!adapter || typeof adapter.inspect !== "function") throw new Error("Windhawk-CLI ist nicht verfügbar.");
  const actions = [];
  const failures = [];
  for (const id of ids) {
    try {
      let state = await adapter.inspect(id);
      if (state.installed === false) {
        await adapter.install(id);
        state = await adapter.inspect(id);
        if (!state.installed) throw new Error("Die Installation wurde von Windhawk nicht bestätigt.");
        actions.push({ id, action: "installed" });
      }
      if (state.installed !== true) throw new Error(state.reason || "Der Mod-Status konnte nicht geprüft werden.");
      if (!state.compatible) throw new Error(`Die Mod-Version ${state.version || "unbekannt"} wird nicht unterstützt; bitte in Windhawk aktualisieren.`);
      if (state.nuked) throw new Error(`Dieses Mod wurde von Windhawk gesperrt: ${state.reason || id}`);
      if (state.scopeActive !== true && state.scopeActive !== false) {
        throw new Error(state.reason || "Die Benutzerkonfiguration konnte nicht geprüft werden.");
      }
      if (state.scopeActive === false) {
        await adapter.enableUserScope(id);
        state = await adapter.inspect(id);
        if (state.scopeActive !== true) {
          throw new Error("Windhawk hat die private Benutzerkonfiguration nicht bestätigt.");
        }
        if (!state.installed || !state.compatible || state.nuked) {
          throw new Error(`Windhawk meldet nach der Benutzerkonfiguration einen ungültigen Mod-Status: ${state.reason || id}`);
        }
        actions.push({ id, action: "per-user-enabled" });
      }
      if (!state.enabled) {
        await adapter.enableMod(id);
        actions.push({ id, action: "enabled" });
        state = await adapter.inspect(id);
      }
      if (!state.ready) throw new Error(`Mod nicht einsatzbereit: ${state.reason || "Aktivierung oder Benutzerkonfiguration nicht bestätigt."}`);
      actions.push({ id, action: "ready" });
    } catch (error) {
      failures.push({ id, error: String(error.message || error).slice(0, 500) });
    }
  }
  return { ok: failures.length === 0, actions, failures };
}

module.exports = { ALLOWED_IDS, validateSelection, provisionSelected };
