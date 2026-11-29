"use strict";
/* Geometry and zone policy are shared by the renderer and the Node regression tests.
 * Focus is a temporary DOM presentation, never a saved layout mutation. */
((root, factory) => {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.edexEdgePanelFocus = api;
})(typeof window !== "undefined" ? window : null, () => {
  const isEdge = (layout, panelId) => Boolean(layout && panelId && layout[panelId]?.zone === "edge");
  const permitsSnap = (layout, panelId) => !isEdge(layout, panelId);

  function focusBounds(zone, panel, grid = 32) {
    const x = Number(zone?.x), y = Number(zone?.y);
    const width = Number(zone?.width), height = Number(zone?.height);
    if (![x, y, width, height].every(Number.isFinite) || width < 180 || height < 140) return null;
    // Keep the enlarged panel entirely inside the central scaling zone.
    const gap = Math.min(Math.max(8, Math.round(grid)), width * 0.08, height * 0.08);
    const w = Math.max(1, Math.min(width - 2 * gap, Math.max(Number(panel?.width) * 1.45 || 0, width * 0.78)));
    const h = Math.max(1, Math.min(height - 2 * gap, Math.max(Number(panel?.height) * 1.45 || 0, height * 0.80)));
    return { x: Math.round(x + (width - w) / 2), y: Math.round(y + (height - h) / 2),
      width: Math.round(w), height: Math.round(h) };
  }
  return { isEdge, permitsSnap, focusBounds };
});
