const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createPanelTransferJournal } = require("../lib/panel-transfer-journal");

test("panel transfer journal persists active transfers and terminal states", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-panel-transfer-"));
  const file = path.join(root, "panel-transfer-journal.json");
  try {
    const journal = createPanelTransferJournal(file);
    journal.begin({ id: "transfer-1", sourceDisplayId: 1, targetDisplayId: 2, panelId: "clock" });
    journal.update("transfer-1", { status: "target-persisted" });

    const restarted = createPanelTransferJournal(file);
    assert.deepEqual(restarted.pending().map((entry) => entry.id), ["transfer-1"]);
    assert.equal(restarted.get("transfer-1").sourceDisplayId, "1");
    assert.equal(restarted.get("transfer-1").targetDisplayId, "2");
    assert.equal(restarted.get("transfer-1").panelId, "clock");

    restarted.update("transfer-1", { status: "recovered" });
    assert.deepEqual(restarted.pending(), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("panel transfer journal rejects incomplete records", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-panel-transfer-invalid-"));
  try {
    const journal = createPanelTransferJournal(path.join(root, "journal.json"));
    assert.throws(() => journal.begin({ id: "missing-panel", sourceDisplayId: 1, targetDisplayId: 2 }), /Panel-ID/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
