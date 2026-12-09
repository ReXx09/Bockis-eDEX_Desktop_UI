"use strict";
// Shared decision logic for the explicit, per-element Windows Style workflow.
// Pure: inspecting prerequisites never installs, enables or writes anything.
(function (global, factory) {
  const flow = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = flow;
  if (global) global.BockisWindowsStyleFlow = flow;
})(typeof window !== "undefined" ? window : null, function () {
  const ids = Object.freeze([
    "windows-11-taskbar-styler",
    "windows-11-start-menu-styler",
    "windows-11-file-explorer-styler"
  ]);
  function plan(integration, modId) {
    if (!ids.includes(modId)) throw new Error("Unbekanntes Windows-Element.");
    if (!integration?.supportedPlatform) return { stage: "unsupported", modId };
    const beta = integration.beta || {};
    if (!beta.enabled && Array.isArray(beta.pendingMods) && beta.pendingMods.length) {
      return { stage: "recovery", modId };
    }
    if (!beta.available) {
      const cause = beta.cliState;
      const existingVersion = beta.version || integration.version || (integration.installed ? "unbekannt" : "");
      if (cause === "cli-unavailable" || cause === "discovery-failed" ||
          (cause === "cli-missing" && existingVersion === beta.requiredVersion)) {
        return { stage: "diagnostic", modId, cause, existingVersion };
      }
      return { stage: "runtime", modId, cause, existingVersion };
    }
    const check = (beta.modChecks || []).find((item) => item.id === modId);
    if (check?.installed && check.compatible === false) return { stage: "incompatible", modId, cause: "incompatible", reason: check.reason || "" };
    if (typeof check?.installed !== "boolean" || check.scopeActive === null || check.nuked) {
      return { stage: "diagnostic", modId, cause: "mod-status", reason: check?.reason || "Mod-Status nicht verfügbar." };
    }
    if (!check.ready) {
      const cause = check.reason ? "status" : !check.installed ? "missing" :
        !check.scopeActive ? "userScope" : !check.enabled ? "disabled" : "status";
      return { stage: "mod", modId, cause, reason: check.reason || "" };
    }
    return { stage: "apply", modId };
  }
  return { ids, plan };
});
