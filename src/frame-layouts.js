/* BOCKIS Frame Layouts 1.1 — visual-only, no DOM content modification. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.edexFrameLayouts = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const LAYOUTS = Object.freeze(["standard", "hud-divider", "tactical-grid", "instrument", "terminal-divider", "scale-ruler", "auto"]);
  const AUTO_PROFILES = Object.freeze({
    cpu: "hud-divider", ram: "hud-divider", network: "hud-divider", processes: "hud-divider", drive: "instrument",
    weather: "instrument", clock: "scale-ruler", calendar: "scale-ruler", world: "tactical-grid", globe: "tactical-grid",
    radar: "tactical-grid", terminal: "terminal-divider", log: "terminal-divider", search: "terminal-divider",
    directories: "terminal-divider", folders: "terminal-divider", path: "terminal-divider", desktop: "tactical-grid",
    dock: "hud-divider", calculator: "instrument", hardware: "instrument"
  });
  function resolve(theme, id = "") {
    const candidate = LAYOUTS.includes(theme?.frameLayout) ? theme.frameLayout : "standard";
    if (candidate !== "auto") return candidate;
    return AUTO_PROFILES[String(id).toLowerCase()] || "hud-divider";
  }
  function variables(theme) {
    const details = theme?.frameDetails || {};
    const rgb = theme?.colors || {};
    const r = Number.isInteger(rgb.r) && rgb.r >= 0 && rgb.r <= 255 ? rgb.r : 0;
    const g = Number.isInteger(rgb.g) && rgb.g >= 0 && rgb.g <= 255 ? rgb.g : 234;
    const b = Number.isInteger(rgb.b) && rgb.b >= 0 && rgb.b <= 255 ? rgb.b : 255;
    const line = Number.isInteger(details.lineWidth) && details.lineWidth >= 1 && details.lineWidth <= 3 ? details.lineWidth : 1;
    const density = ["compact", "normal", "wide"].includes(details.density) ? details.density : "normal";
    const divider = ["solid", "ticks", "dashed", "double"].includes(details.dividerStyle) ? details.dividerStyle : "ticks";
    return {
      "--frame-accent": `rgba(${r}, ${g}, ${b}, .72)`,
      "--frame-muted": `rgba(${r}, ${g}, ${b}, .29)`,
      "--frame-faint": `rgba(${r}, ${g}, ${b}, .11)`,
      "--frame-line-width": `${line}px`,
      "--frame-ruler-step": density === "compact" ? "8px" : density === "wide" ? "22px" : "14px",
      "--frame-grid-step": density === "compact" ? "12px" : density === "wide" ? "28px" : "20px",
      "--frame-divider-style": divider,
      "--frame-ticks-visible": details.tickMarks === false ? "0" : "1",
      "--frame-grid-visible": details.gridDots === false ? "0" : "1",
      "--frame-sections-visible": details.sectionBorders === false ? "0" : "1",
      "--frame-section-border-color": details.sectionBorders === false ? "transparent" : `rgba(${r}, ${g}, ${b}, .29)`
    };
  }
  function applyVariables(el, theme) {
    if (!el?.style?.setProperty) return;
    const vars = variables(theme);
    for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value);
    const details = theme?.frameDetails || {};
    el.dataset.frameDivider = ["solid", "ticks", "dashed", "double"].includes(details.dividerStyle) ? details.dividerStyle : "ticks";
  }
  function decorate(parent, theme) {
    if (!parent?.querySelectorAll) return;
    for (const card of parent.querySelectorAll(".hud-card, .path-card, .program-card, .desktop-card")) {
      const type = card.dataset.panelId || (card.classList.contains("desktop-card") ? "desktop" : card.classList.contains("path-card") ? "path" : "program");
      card.dataset.frameLayout = card.classList.contains("clock-bare") || card.classList.contains("dock-bare") ? "standard" : resolve(theme, type);
    }
  }
  return Object.freeze({ LAYOUTS, AUTO_PROFILES, resolve, variables, applyVariables, decorate });
});
