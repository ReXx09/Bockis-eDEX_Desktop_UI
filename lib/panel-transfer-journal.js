const fs = require("fs");
const path = require("path");

const ACTIVE_STATUSES = new Set(["started", "target-persisted", "uncertain"]);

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
    const temporary = `${filePath}.${process.pid}.tmp`;
    fsImpl.writeFileSync(temporary, JSON.stringify({
      version: 1,
      entries: [...entries.values()]
    }, null, 2));
    fsImpl.renameSync(temporary, filePath);
  }

  function update(id, patch) {
    const current = entries.get(String(id));
    if (!current) throw new Error(`Unbekannter Panel-Transfer: ${id}`);
    const next = { ...current, ...patch, updatedAt: Date.now() };
    entries.set(String(id), next);
    write();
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
      entries.set(record.id, record);
      write();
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

module.exports = { createPanelTransferJournal };
