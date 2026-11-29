const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { executePlan, scanRoot, undoLast } = require("../lib/organizer");

test("Organizer file operations load without Electron installed", () => {
  const script = `
    const Module = require("node:module");
    const original = Module._load;
    Module._load = function (id, ...args) {
      if (id === "electron") throw new Error("Electron is unavailable");
      return original.call(this, id, ...args);
    };
    const organizer = require("./lib/organizer");
    if (typeof organizer.scanRoot !== "function") throw new Error("Organizer did not load");
  `;
  const result = spawnSync(process.execPath, ["-e", script], {
    cwd: path.join(__dirname, ".."),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
});

test("Keeps failed undo entries available after a partial restore", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-organizer-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const organized = path.join(root, "organized");
  await fs.promises.mkdir(organized);
  const original = path.join(root, "restored.txt");
  const moved = path.join(organized, "restored.txt");
  await fs.promises.writeFile(moved, "content");
  const missingMove = {
    from: path.join(root, "missing.txt"),
    to: path.join(organized, "missing.txt"),
    name: "missing.txt",
    folder: "documents"
  };
  const journalPath = path.join(root, "journal.json");
  await fs.promises.writeFile(journalPath, JSON.stringify({
    root,
    applied: [
      { from: original, to: moved, name: "restored.txt", folder: "documents" },
      missingMove
    ]
  }));

  const result = await undoLast(journalPath);
  const remaining = JSON.parse(await fs.promises.readFile(journalPath, "utf8"));

  assert.equal(result.undone, 1);
  assert.equal(result.errors.length, 1);
  assert.equal(fs.existsSync(original), true);
  assert.deepEqual(remaining.applied, [missingMove]);
});

test("Undo recovers a file move when writing the completed journal entry fails", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-organizer-pending-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const original = path.join(root, "notes.txt");
  const journalPath = path.join(root, "journal.json");
  await fs.promises.writeFile(original, "keep me");
  const scan = await scanRoot(root);

  const originalWriteFile = fs.promises.writeFile;
  let journalWrites = 0;
  fs.promises.writeFile = async (file, ...args) => {
    if (String(file).startsWith(`${journalPath}.`) && String(file).endsWith(".tmp")) {
      journalWrites += 1;
      if (journalWrites === 3) throw new Error("simulated journal failure");
    }
    return originalWriteFile.call(fs.promises, file, ...args);
  };
  try {
    await assert.rejects(executePlan(scan, {}, journalPath), /simulated journal failure/);
  } finally {
    fs.promises.writeFile = originalWriteFile;
  }

  const result = await undoLast(journalPath);
  assert.equal(result.undone, 1);
  assert.equal(await fs.promises.readFile(original, "utf8"), "keep me");
  assert.equal(fs.existsSync(journalPath), false);
});

test("A failed organization preserves the previous undo journal", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-organizer-journal-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const sourceRoot = path.join(root, "source");
  const journalPath = path.join(root, "journal.json");
  await fs.promises.mkdir(sourceRoot);
  await fs.promises.writeFile(path.join(sourceRoot, "notes.txt"), "keep");
  const firstScan = await scanRoot(sourceRoot);
  await executePlan(firstScan, {}, journalPath);
  const previousJournal = await fs.promises.readFile(journalPath, "utf8");

  await assert.rejects(executePlan(firstScan, {}, journalPath), /ENOENT|拒絕/);

  assert.equal(await fs.promises.readFile(journalPath, "utf8"), previousJournal);
  const result = await undoLast(journalPath);
  assert.equal(result.undone, 1);
  assert.equal(await fs.promises.readFile(path.join(sourceRoot, "notes.txt"), "utf8"), "keep");
});
