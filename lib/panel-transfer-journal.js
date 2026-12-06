const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ACTIVE_STATUSES = new Set(["started", "target-persisted", "source-committed", "uncertain"]);

function createPanelTransferJournal(filePath, { fsImpl = fs } = {}) {
  let entries = new Map();

  function read() {
    try {
      if (!fsImpl.existsSync(filePath)) return;
      const parsed = JSON.parse(fsImpl.readFileSync(filePath, "utf8"));
      if (!Array.isArray(parsed?.entries)) throw new Error("Ungültiges Panel-Transferjournal.");
      entries = new Map(parsed.entries
        .filter((entry) => entry && typeof entry.id === "string")
        .map((entry) => [entry.id, entry]));
    } catch (error) {
      throw new Error(`Panel-Transferjournal konnte nicht gelesen werden: ${error.message || String(error)}`);
    }
  }

  function write() {
    fsImpl.mkdirSync(path.dirname(filePath), { recursive: true });
    const temporary = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
      fsImpl.writeFileSync(temporary, JSON.stringify({
        version: 1,
        entries: [...entries.values()]
      }, null, 2), { flag: "wx" });
      fsImpl.renameSync(temporary, filePath);
    } catch (error) {
      try { fsImpl.unlinkSync(temporary); } catch {}
      throw error;
    }
  }

  function update(id, patch) {
    const current = entries.get(String(id));
    if (!current) throw new Error(`Unbekannter Panel-Transfer: ${id}`);
    const next = { ...current, ...patch, updatedAt: Date.now() };
    entries.set(String(id), next);
    try { write(); } catch (error) { entries.set(String(id), current); throw error; }
    return next;
  }

  read();

  return {
    begin(entry) {
      if (!entry?.id || !entry.sourceDisplayId || !entry.targetDisplayId || !entry.panelId) {
        throw new Error("Panel-Transferjournal benötigt Transfer-ID, Quellmonitor, Zielmonitor und Panel-ID.");
      }
      const record = {
        id: String(entry.id),
        sourceDisplayId: String(entry.sourceDisplayId),
        targetDisplayId: String(entry.targetDisplayId),
        panelId: String(entry.panelId),
        status: "started",
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      if (entries.has(record.id)) throw new Error("Panel-Transfer-ID existiert bereits");
      entries.set(record.id, record);
      try { write(); } catch (error) { entries.delete(record.id); throw error; }
      return record;
    },
    update,
    get(id) {
      return entries.get(String(id)) || null;
    },
    pending() {
      return [...entries.values()].filter((entry) => ACTIVE_STATUSES.has(entry.status));
    },
    all() {
      return [...entries.values()];
    }
  };
}

// Only remove a confirmed transfer copy while the source is still safely stored.
// Missing layouts and unconfirmed receipts are ambiguous: preserve both copies.
function recoveryDecision(entry, displayLayouts = {}) {
  const source = displayLayouts[entry.sourceDisplayId]?.layout;
  const target = displayLayouts[entry.targetDisplayId]?.layout;
  if (!source || !target) return "defer";
  const sourceHasPanel = Object.prototype.hasOwnProperty.call(source, entry.panelId);
  const targetHasPanel = Object.prototype.hasOwnProperty.call(target, entry.panelId);
  if (!sourceHasPanel && !targetHasPanel) return "defer";
  if (!sourceHasPanel && targetHasPanel) return "keep";
  if (entry.status === "source-committed") return "defer";
  if (sourceHasPanel && !targetHasPanel) return "keep";
  if (entry.status === "target-persisted") return "rollback";
  return "defer";
}

module.exports = { createPanelTransferJournal, recoveryDecision };
