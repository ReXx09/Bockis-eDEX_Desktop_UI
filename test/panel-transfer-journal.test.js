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

test("source-committed transfers remain pending after restart", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-panel-committed-"));
  try {
    const file = path.join(root, "journal.json");
    const journal = createPanelTransferJournal(file);
    journal.begin({ id: "move", sourceDisplayId: 1, targetDisplayId: 2, panelId: "clock" });
    journal.update("move", { status: "source-committed" });
    assert.equal(createPanelTransferJournal(file).pending()[0].status, "source-committed");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("recovery preserves committed copies and never deletes ambiguous copies", () => {
  const { recoveryDecision } = require("../lib/panel-transfer-journal");
  const entry = { sourceDisplayId: "1", targetDisplayId: "2", panelId: "clock", status: "target-persisted" };
  const layouts = (source, target) => ({ 1: { layout: source ? { clock: {} } : {} }, 2: { layout: target ? { clock: {} } : {} } });
  assert.equal(recoveryDecision(entry, layouts(true, true)), "rollback");
  assert.equal(recoveryDecision(entry, layouts(false, true)), "keep");
  assert.equal(recoveryDecision(entry, layouts(true, false)), "keep");
  assert.equal(recoveryDecision(entry, layouts(false, false)), "defer");
  assert.equal(recoveryDecision(entry, {}), "defer");
  for (const status of ["started", "uncertain", "source-committed"]) {
    assert.equal(recoveryDecision({ ...entry, status }, layouts(true, true)), "defer");
    assert.equal(recoveryDecision({ ...entry, status }, layouts(false, true)), "keep");
  }
});

test("failed journal writes do not mutate the in-memory transfer state", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-journal-failure-"));
  try {
    let fail = false;
    const fsImpl = { ...fs, renameSync(...args) { if (fail) throw new Error("disk error"); return fs.renameSync(...args); } };
    const journal = createPanelTransferJournal(path.join(root, "journal.json"), { fsImpl });
    const entry = { id: "move", sourceDisplayId: 1, targetDisplayId: 2, panelId: "clock" };
    journal.begin(entry);
    fail = true;
    assert.throws(() => journal.update("move", { status: "source-committed" }), /disk error/);
    assert.equal(journal.get("move").status, "started");
    assert.throws(() => journal.begin({ ...entry, id: "second" }), /disk error/);
    assert.equal(journal.get("second"), null);
    assert.equal(fs.readdirSync(root).length, 1);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
