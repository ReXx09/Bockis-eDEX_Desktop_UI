const path = require("node:path");
const { randomUUID } = require("node:crypto");

const MAX_ENTRIES = 64;

function normalizeTarget(value) {
  const target = typeof value === "string" ? value.trim() : "";
  if (!target || target.length > 2048 || /[\x00-\x1f]/.test(target)) return null;
  if (/^https?:\/\//i.test(target)) {
    try {
      const url = new URL(target);
      if (!url.username && !url.password) return { target: url.href, kind: "url", name: url.hostname };
    } catch { /* Invalid URL */ }
    return null;
  }
  // Only fully qualified file-system paths. Drive-relative and device paths
  // have different meanings depending on the Windows process environment.
  if (!target.includes("::{") && (/^[A-Z]:[\\/]/i.test(target) || /^\\\\[^.\\?][^\\]*\\[^\\]/.test(target))) {
    const name = path.win32.basename(target, path.win32.extname(target)) || target;
    return { target, kind: "path", name };
  }
  if (process.platform !== "win32" && path.posix.isAbsolute(target)) {
    return { target, kind: "path", name: path.posix.basename(target) || target };
  }
  return null;
}

function normalizeEntries(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const entries = [];
  for (const item of value.slice(0, MAX_ENTRIES)) {
    if (typeof item?.id !== "string" || !/^[\da-f-]{36}$/i.test(item.id) || seen.has(item.id)) continue;
    const target = normalizeTarget(item.target);
    if (!target) continue;
    seen.add(item.id);
    entries.push({
      id: item.id,
      target: target.target,
      kind: target.kind,
      name: (typeof item.name === "string" ? item.name.trim() : "").slice(0, 80) || target.name.slice(0, 80),
      group: (typeof item.group === "string" ? item.group.trim() : "").slice(0, 40)
    });
  }
  return entries;
}

function applyAction(current, action) {
  const entries = normalizeEntries(current);
  if (action?.type === "add") {
    if (entries.length >= MAX_ENTRIES) throw new Error("Die Schnellstartliste ist voll.");
    const [entry] = normalizeEntries([{ ...action, id: randomUUID() }]);
    if (!entry) throw new Error("Ungültiges Schnellstartziel.");
    entries.push(entry);
  } else {
    const index = entries.findIndex(entry => entry.id === action?.id);
    if (index < 0) throw new Error("Schnellstartziel fehlt.");
    if (action.type === "remove") {
      entries.splice(index, 1);
    } else if (action.type === "edit") {
      const currentEntry = entries[index];
      const [edited] = normalizeEntries([{ ...currentEntry, name: action.name, group: action.group }]);
      entries[index] = edited;
    } else if (action.type === "move" && [1, -1].includes(action.direction)) {
      const group = entries[index].group;
      const groupedIndices = entries.flatMap((entry, i) => entry.group === group ? [i] : []);
      const other = groupedIndices[groupedIndices.indexOf(index) + action.direction];
      if (other !== undefined) [entries[index], entries[other]] = [entries[other], entries[index]];
    } else {
      throw new Error("Ungültiger Schnellstartauftrag.");
    }
  }
  return entries;
}

module.exports = { normalizeEntries, applyAction };
