"use strict";
(function(root) {
  const defaults = Object.freeze({
    F10:"settings", "Ctrl+Shift+S":"settings", "Ctrl+Shift+P":"palette"
  });
  const reserved = new Set(["F5","Alt+F4","Ctrl+F4","Ctrl+F5","Shift+F5","Ctrl+Shift+R","Ctrl+Shift+I","Ctrl+Shift+J","Ctrl+Shift+C","Ctrl+Shift+W","Ctrl+Shift+T"]);
  function allowed(combo) {
    return typeof combo === "string" && !reserved.has(combo) &&
      /^(?:(?:Ctrl\+|Alt\+)?(?:Shift\+)?F(?:[1-9]|1[0-2])|(?:Ctrl|Alt)\+Shift\+[A-Z0-9])$/.test(combo);
  }
  function chord(event) {
    if (event.isComposing || event.metaKey || event.ctrlKey && event.altKey || event.getModifierState?.("AltGraph")) return "";
    const key = /^Digit[0-9]$/.test(event.code) ? event.code.slice(-1) : event.key.toUpperCase();
    const combo = (event.ctrlKey ? "Ctrl+" : event.altKey ? "Alt+" : "") + (event.shiftKey ? "Shift+" : "") + key;
    return allowed(combo) ? combo : "";
  }
  function validate(map) {
    const entries = map && typeof map === "object" && !Array.isArray(map) ? Object.entries(map) : [];
    if (!entries.some(([,id])=>id==="settings") || entries.length > 128 ||
        entries.some(([key,id])=> !allowed(key) || typeof id !== "string" || id.length > 256 ||
          !/^(?:settings|palette|files|add|(?:settings|panel|theme|wallpaper|package|templates|preset):[^\x00-\x1f]+)$/.test(id))) {
      throw Error("Invalid shortcut configuration");
    }
    return Object.fromEntries(entries);
  }
  function load(map) {
    try { return validate(map); } catch { return {...defaults}; }
  }
  function resolve(event, map) {
    if (event.defaultPrevented || event.isComposing) return;
    const key = chord(event);
    if (!key || !Object.hasOwn(map,key)) return;
    const action = map[key];
    if (event.target?.closest?.("input,textarea,select,[contenteditable=true],.xterm") &&
        action !== "settings" && action !== "palette") return;
    return action;
  }
  const api = {defaults,validate,load,chord,resolve};
  if (typeof module === "object") module.exports = api;
  else root.edexShortcuts = api;
})(globalThis);
