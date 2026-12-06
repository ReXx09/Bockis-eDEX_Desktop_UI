/* Per-panel world-view preferences and viewport geometry. */
(function () {
  'use strict';
  const clamp = (v, min, max, fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  function normalize(value) {
    const v = value && typeof value === 'object' ? value : {};
    return {
      view: v.view === 'list' ? 'list' : 'globe',
      filter: ['world','outgoing','incoming','local'].includes(v.filter) ? v.filter : 'world',
      controls: v.controls !== false,
      zoom: clamp(v.zoom, 0.75, 1.15, 1),
      rotation: v.rotation !== false,
      rotationSeconds: clamp(v.rotationSeconds, 15, 180, 45),
      satellites: v.satellites !== false,
      labels: v.labels !== false,
      refreshSeconds: clamp(v.refreshSeconds, 5, 120, 15)
    };
  }
  function viewport(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
    const side = Math.floor(Math.min(width, height));
    return { width: side, height: side };
  }
  function resize(globe, width, height, zoom = 1) {
    const size = viewport(width, height);
    if (!size || !globe?.camera || !globe.renderer) return false;
    const fov = 2 * Math.atan(Math.tan(25 * Math.PI / 180) / clamp(zoom, 0.75, 1.15, 1)) * 180 / Math.PI;
    if (globe.width === size.width && globe.height === size.height && globe.camera.aspect === 1 && globe.camera.fov === fov && globe.domElement.style.width === `${size.width}px`) return false;
    globe.width = size.width;
    globe.height = size.height;
    globe.renderer.setSize(size.width, size.height, false);
    globe.domElement.style.width = `${size.width}px`;
    globe.domElement.style.height = `${size.height}px`;
    globe.camera.aspect = 1;
    globe.camera.fov = fov;
    globe.camera.updateProjectionMatrix();
    return true;
  }
  const api = { normalize, viewport, resize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.edexGlobeOptions = api;
})();
