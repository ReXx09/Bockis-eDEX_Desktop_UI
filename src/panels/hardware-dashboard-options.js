/* Shared renderer/settings validation for the Hardware Monitor panel. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.edexHardwareDashboardOptions = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const overview = typeof module !== "undefined" && module.exports ? require("./hardware-overview-model") : window.edexOverviewModel;
  const SECTIONS = Object.freeze(["cpu", "gpu", "ram", "storage", "vram", "network", "fans"]);
  const MODES = Object.freeze(["detailed", "compact", "hidden"]);
  const DEFAULTS = Object.freeze({
    sections: Object.freeze(Object.fromEntries(SECTIONS.map((key) => [key, "detailed"]))),
    networkAdapter: "auto",
    gpuId: "",
    sensorMappings: Object.freeze({})
  });
  const validMappingKey = key => /^native\.drive:[A-Z]:$/.test(key) || /^hwinfo\.(?:cpu|board|drive:[A-Z]:)$/.test(key) || /^(?:(?:cpu\.(?:load|temperature|clock|power|fan)|ram\.(?:load|clock|used|total))|(?:gpu\.(?:load|temperature|clock|power|fan)|vram\.(?:load|clock|used|total)|network\.(?:upload|download)|storage\.temperature):[^\x00-\x1f]{1,256})$/.test(key);
  function normalize(source) {
    const raw = source && typeof source === "object" && !Array.isArray(source) ? source : {};
    const sections = raw.sections && typeof raw.sections === "object" && !Array.isArray(raw.sections) ? raw.sections : {};
    const adapter = typeof raw.networkAdapter === "string" ? raw.networkAdapter.trim() : "";
    const sensorMappings = Object.create(null);
    const mappings = raw.sensorMappings;
    if (mappings && typeof mappings === "object" && !Array.isArray(mappings)) {
      for (const [key, id] of Object.entries(mappings).slice(0, 512)) {
        if (validMappingKey(key)
          && typeof id === "string" && id.length > 0 && id.length <= 512) sensorMappings[key] = id;
      }
    }
    return {
      view: raw.view === "overview" ? "overview" : "classic",
      overviewSlots: overview.normalizeSlots(raw.overviewSlots),
      overviewTemplate: overview.normalizeTemplate(raw.overviewTemplate),
      customLayout: overview.normalizeLayout(raw.customLayout),
      sensorMappings: { ...sensorMappings },
      gpuId: typeof raw.gpuId === "string" && raw.gpuId.length <= 256 && !/[\x00-\x1f]/.test(raw.gpuId) ? raw.gpuId : "",
      sections: Object.fromEntries(SECTIONS.map((key) => [key,
        MODES.includes(sections[key]) ? sections[key] : DEFAULTS.sections[key]])),
      networkAdapter: adapter && adapter.length <= 256 ? adapter : "auto"
    };
  }
  function patchMappings(source, changes) {
    const current = normalize(source);
    const sensorMappings = { ...current.sensorMappings };
    if (!Array.isArray(changes) || changes.length > 512) throw new Error("Invalid sensor mapping patch");
    for (const entry of changes) {
      if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || !validMappingKey(entry[0]) || typeof entry[1] !== "string" || entry[1].length > 512) throw new Error("Invalid sensor mapping");
      const [key, id] = entry;
      if (id) sensorMappings[key] = id;
      else delete sensorMappings[key];
    }
    if (Object.keys(sensorMappings).length > 512) throw new Error("Too many sensor mappings");
    return normalize({ ...current, sensorMappings });
  }
  // Merge only fields changed in the open setup, preserving another monitor's
  // unrelated edits and machine-specific selections.
  function mergeSetup(current, initial, draft) {
    current=normalize(current); initial=normalize(initial); draft=normalize(draft);
    for (const key of ["view","overviewTemplate","customLayout","gpuId","networkAdapter"]) {
      if (JSON.stringify(initial[key])!==JSON.stringify(draft[key])) current[key]=draft[key];
    }
    for (const field of ["overviewSlots","sections","sensorMappings"]) {
      for (const key of new Set([...Object.keys(initial[field]),...Object.keys(draft[field])])) {
        if (initial[field][key]===draft[field][key]) continue;
        if (Object.hasOwn(draft[field],key)) current[field][key]=draft[field][key];
        else delete current[field][key];
      }
    }
    return normalize(current);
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
  return { SECTIONS, MODES, DEFAULTS, normalize, patchMappings, mergeSetup, selectNetwork };
});
