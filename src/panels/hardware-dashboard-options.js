/* Shared renderer/settings validation for the Hardware Monitor panel. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.edexHardwareDashboardOptions = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const SECTIONS = Object.freeze(["cpu", "gpu", "ram", "storage", "vram", "network", "fans"]);
  const MODES = Object.freeze(["detailed", "compact", "hidden"]);
  const DEFAULTS = Object.freeze({
    sections: Object.freeze(Object.fromEntries(SECTIONS.map((key) => [key, "detailed"]))),
    networkAdapter: "auto"
  });
  function normalize(source) {
    const raw = source && typeof source === "object" && !Array.isArray(source) ? source : {};
    const sections = raw.sections && typeof raw.sections === "object" && !Array.isArray(raw.sections) ? raw.sections : {};
    const adapter = typeof raw.networkAdapter === "string" ? raw.networkAdapter.trim() : "";
    return {
      sections: Object.fromEntries(SECTIONS.map((key) => [key,
        MODES.includes(sections[key]) ? sections[key] : DEFAULTS.sections[key]])),
      networkAdapter: adapter && adapter.length <= 256 ? adapter : "auto"
    };
  }
  function selectNetwork(networks, preferred = "auto") {
    if (!Array.isArray(networks) || !networks.length) return null;
    if (preferred && preferred !== "auto") {
      const exact = networks.find((network) => network.id === preferred);
      if (exact) return exact;
    }
    // Favor the adapter actively transferring data. If all interfaces are idle,
    // prefer one that actually reports throughput over a virtual/inactive device.
    return [...networks].sort((a, b) => {
      const score = (item) => {
        const up = Number.isFinite(item.upload) ? Math.max(0, item.upload) : 0;
        const down = Number.isFinite(item.download) ? Math.max(0, item.download) : 0;
        return (Number.isFinite(item.upload) || Number.isFinite(item.download) ? 1 : 0) * 1e15 + up + down;
      };
      return score(b) - score(a);
    })[0];
  }
  return { SECTIONS, MODES, DEFAULTS, normalize, selectNetwork };
});
