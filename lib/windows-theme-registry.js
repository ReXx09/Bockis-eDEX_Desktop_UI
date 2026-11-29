const fs = require("fs");
const path = require("path");
const { FEATURES } = require("./windows-theme-manager");

const LEGACY_VALUE_LOCATIONS = Object.freeze({
  AccentColor: ["HKCU\\Software\\Microsoft\\Windows\\DWM", "AccentColor"],
  ColorPrevalence: ["HKCU\\Software\\Microsoft\\Windows\\DWM", "ColorPrevalence"],
  AppsUseLightTheme: ["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", "AppsUseLightTheme"],
  SystemUsesLightTheme: ["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", "SystemUsesLightTheme"],
  EnableTransparency: ["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", "EnableTransparency"],
  TaskbarAl: ["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced", "TaskbarAl"],
  TaskbarSi: ["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced", "TaskbarSi"]
});
const MANAGED_ENTRY_IDS = new Set([
  ...Object.values(FEATURES).flatMap((feature) => feature.values.map((entry) => entryId(entry.key, entry.name))),
  // Compatibility with recovery journals written by releases before this fix.
  entryId("HKCU\\Software\\Microsoft\\Windows\\DWM", "ColorizationColor")
]);

function entryId(key, name) {
  return `${String(key).toLowerCase()}|${String(name).toLowerCase()}`;
}

function normalizeValue(value) {
  if (!value || typeof value !== "object") return { exists: false };
  if (value.exists !== true) return { exists: false };
  if (value.type !== undefined && value.type !== "REG_DWORD" && value.type !== "REG_BINARY") {
    throw new Error(`Nicht unterstützter Registry-Typ: ${value.type}`);
  }
  if (value.type === "REG_BINARY") {
    if (!Array.isArray(value.data) || value.data.length === 0 || value.data.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
      throw new Error("Ungültiger REG_BINARY-Wert im Windows-Theme-Backup.");
    }
    return { exists: true, type: "REG_BINARY", data: [...value.data] };
  }
  if (!Number.isInteger(value.data) || value.data < 0 || value.data > 0xffffffff) {
    throw new Error("Ungültiger REG_DWORD-Wert im Windows-Theme-Backup.");
  }
  return { exists: true, type: "REG_DWORD", data: value.data };
}

function normalizeBackup(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Windows-Theme-Backup hat ein ungültiges Format.");
  }
  if (raw.version === 2 && raw.entries && typeof raw.entries === "object" && !Array.isArray(raw.entries)) {
    const entries = {};
    for (const [id, value] of Object.entries(raw.entries)) {
      if (!value || typeof value !== "object" || typeof value.key !== "string" || typeof value.name !== "string") {
        throw new Error("Windows-Theme-Backup enthält einen ungültigen Registry-Eintrag.");
      }
      const expectedId = entryId(value.key, value.name);
      if (id !== expectedId) throw new Error("Windows-Theme-Backup enthält eine ungültige Eintrags-ID.");
      entries[id] = { key: value.key, name: value.name, ...normalizeValue(value) };
    }
    return { version: 2, entries };
  }

  const entries = {};
  for (const [name, rawValue] of Object.entries(raw)) {
    const location = LEGACY_VALUE_LOCATIONS[name];
    if (!location) continue;
    const [key, registryName] = location;
    const value = rawValue === null
      ? { exists: false }
      : { exists: true, type: "REG_DWORD", data: rawValue };
    const id = entryId(key, registryName);
    entries[id] = { key, name: registryName, ...normalizeValue(value) };
  }
  return { version: 2, entries };
}

function readBackup(file) {
  if (!fs.existsSync(file)) return { version: 2, entries: {} };
  return normalizeBackup(JSON.parse(fs.readFileSync(file, "utf8")));
}

function normalizeTransaction(raw) {
  if (!raw || typeof raw !== "object" || raw.version !== 1 || typeof raw.backupExisted !== "boolean"
    || !raw.previous || typeof raw.previous !== "object" || Array.isArray(raw.previous)) {
    throw new Error("Windows-Theme-Transaktionsjournal hat ein ungültiges Format.");
  }
  const previous = {};
  for (const [id, value] of Object.entries(raw.previous)) {
    if (!value || typeof value !== "object" || typeof value.key !== "string" || typeof value.name !== "string") {
      throw new Error("Windows-Theme-Transaktionsjournal enthält einen ungültigen Registry-Eintrag.");
    }
    if (id !== entryId(value.key, value.name) || !MANAGED_ENTRY_IDS.has(id)) {
      throw new Error("Windows-Theme-Transaktionsjournal enthält einen nicht verwalteten Registry-Eintrag.");
    }
    previous[id] = { key: value.key, name: value.name, ...normalizeValue(value) };
  }
  return {
    version: 1,
    committed: raw.committed === true,
    backupExisted: raw.backupExisted,
    backupBefore: normalizeBackup(raw.backupBefore),
    previous
  };
}

function writeJsonAtomically(file, value) {
  const directory = path.dirname(file);
  fs.mkdirSync(directory, { recursive: true });
  const temporary = path.join(directory, `.${path.basename(file)}.${process.pid}.${require("crypto").randomBytes(8).toString("hex")}.tmp`);
  let descriptor;
  try {
    descriptor = fs.openSync(temporary, "wx", 0o600);
    fs.writeFileSync(descriptor, JSON.stringify(value, null, 2), "utf8");
    fs.fsyncSync(descriptor);
    fs.closeSync(descriptor);
    descriptor = undefined;
    fs.renameSync(temporary, file);
  } catch (error) {
    if (descriptor !== undefined) fs.closeSync(descriptor);
    try { fs.unlinkSync(temporary); } catch {}
    throw error;
  }
}

function createWindowsThemeRegistryStore(adapter) {
  async function snapshot(entries) {
    const result = {};
    const values = adapter.readMany
      ? await adapter.readMany(entries)
      : await Promise.all(entries.map((entry) => adapter.read(entry.key, entry.name)));
    if (!Array.isArray(values) || values.length !== entries.length) {
      throw new Error("Windows-Registrywerte konnten nicht vollständig gelesen werden.");
    }
    for (const [index, entry] of entries.entries()) {
      if (!values[index] || typeof values[index] !== "object" || typeof values[index].exists !== "boolean") {
        throw new Error(`Ungültige Registry-Leseantwort: ${entry.key}\\${entry.name}`);
      }
      const value = normalizeValue(values[index]);
      result[entryId(entry.key, entry.name)] = { key: entry.key, name: entry.name, ...value };
    }
    return result;
  }

  async function writeValues(entries, values) {
    for (const entry of entries) {
      const raw = values[entryId(entry.key, entry.name)];
      if (!raw || typeof raw.exists !== "boolean") {
        throw new Error(`Registry-Zielwert fehlt: ${entry.key}\\${entry.name}`);
      }
      const value = normalizeValue(raw);
      const success = value.exists
        ? await adapter.write(entry.key, entry.name, value.data, value.type)
        : await adapter.remove(entry.key, entry.name);
      if (!success) throw new Error(`Registry-Wert konnte nicht geschrieben werden: ${entry.name}`);
    }
    const written = await snapshot(entries);
    for (const entry of entries) {
      const id = entryId(entry.key, entry.name);
      const expected = normalizeValue(values[id]);
      const actual = written[id];
      if (expected.exists !== actual.exists
        || (expected.exists && expected.type !== actual.type)
        || (expected.exists && expected.type === "REG_DWORD" && expected.data !== actual.data)
        || (expected.exists && expected.type === "REG_BINARY" && JSON.stringify(expected.data) !== JSON.stringify(actual.data))) {
        throw new Error(`Registry-Wert stimmt nach dem Schreiben nicht überein: ${entry.key}\\${entry.name}`);
      }
    }
  }

  function journalPath(file) {
    return `${file}.transaction.json`;
  }

  function restoreBackupDocument(file, backup, existed) {
    if (existed) writeJsonAtomically(file, backup);
    else if (fs.existsSync(file)) fs.unlinkSync(file);
  }

  async function recoverPending(file) {
    const transactionFile = journalPath(file);
    if (!fs.existsSync(transactionFile)) return false;
    const transaction = normalizeTransaction(JSON.parse(fs.readFileSync(transactionFile, "utf8")));
    if (transaction.committed) {
      fs.unlinkSync(transactionFile);
      return true;
    }
    const entries = Object.values(transaction.previous);
    await writeValues(entries, transaction.previous);
    restoreBackupDocument(file, transaction.backupBefore, transaction.backupExisted);
    fs.unlinkSync(transactionFile);
    return true;
  }

  // Independent, crash-recoverable 15-second Windows test. Never touches the
  // user's long-lived baseline backup, even when a feature is already enabled.
  function previewPath(file) { return `${file}.preview.json`; }

  function readPreview(file) {
    const previewFile = previewPath(file);
    if (!fs.existsSync(previewFile)) return null;
    const record = JSON.parse(fs.readFileSync(previewFile, "utf8"));
    if (!record || record.version !== 1 || !record.previous || typeof record.previous !== "object"
      || Array.isArray(record.previous)) throw new Error("Windows-Testjournal ist beschädigt; keine weiteren Registry-Änderungen möglich.");
    const entries = {};
    for (const [id, entry] of Object.entries(record.previous)) {
      if (!entry || typeof entry.key !== "string" || typeof entry.name !== "string"
        || id !== entryId(entry.key, entry.name) || !MANAGED_ENTRY_IDS.has(id)) {
        throw new Error("Windows-Testjournal enthält einen nicht erlaubten Registry-Wert.");
      }
      entries[id] = { key: entry.key, name: entry.name, ...normalizeValue(entry) };
    }
    if (!Object.keys(entries).length) throw new Error("Windows-Testjournal ist leer.");
    return entries;
  }

  async function recoverPreview(file) {
    const previous = readPreview(file);
    if (!previous) return false;
    await writeValues(Object.values(previous), previous);
    fs.unlinkSync(previewPath(file));
    return true;
  }

  async function preview(file, entries, targets) {
    await recoverPending(file);
    await recoverPreview(file);
    if (!entries.length || entries.some((entry) => !MANAGED_ENTRY_IDS.has(entryId(entry.key, entry.name)))) {
      throw new Error("Ungültige Windows-Testauswahl.");
    }
    const previous = await snapshot(entries);
    writeJsonAtomically(previewPath(file), { version: 1, previous, createdAt: new Date().toISOString() });
    try {
      await writeValues(entries, targets);
    } catch (error) {
      try { await recoverPreview(file); }
      catch (rollbackError) {
        throw new Error(`${error.message}; Windows-Test-Rücknahme unvollständig: ${rollbackError.message}. Das Journal bleibt erhalten.`);
      }
      throw error;
    }
    return true;
  }

  async function rollbackTransaction(file, transactionFile, transaction, entries, cause) {
    const failures = [];
    try {
      await writeValues(entries, transaction.previous);
    } catch (error) {
      failures.push(`Registry: ${error.message || error}`);
    }
    try {
      restoreBackupDocument(file, transaction.backupBefore, transaction.backupExisted);
    } catch (error) {
      failures.push(`Backup: ${error.message || error}`);
    }
    if (failures.length) {
      throw new Error(`${cause.message || cause}; Rollback unvollständig (${failures.join("; ")}). Transaktionsjournal bleibt zur Wiederherstellung erhalten.`);
    }
    try {
      if (fs.existsSync(transactionFile)) fs.unlinkSync(transactionFile);
    } catch (error) {
      throw new Error(`${cause.message || cause}; Rollback abgeschlossen, aber das Journal konnte nicht entfernt werden: ${error.message || error}`);
    }
    throw cause;
  }

  async function executeTransaction(file, entries, backupBefore, previous, operation, commit) {
    const transactionFile = journalPath(file);
    const transaction = {
      version: 1,
      backupExisted: fs.existsSync(file),
      backupBefore,
      previous
    };
    writeJsonAtomically(transactionFile, transaction);
    try {
      await operation();
      if (commit) await commit();
    } catch (error) {
      await rollbackTransaction(file, transactionFile, transaction, entries, error);
    }
    transaction.committed = true;
    writeJsonAtomically(transactionFile, transaction);
    fs.unlinkSync(transactionFile);
  }

  async function apply(file, entries, targets, commit) {
    await recoverPending(file);
    await recoverPreview(file);
    const previous = await snapshot(entries);
    const backupBefore = readBackup(file);
    const backup = JSON.parse(JSON.stringify(backupBefore));
    for (const entry of entries) {
      const id = entryId(entry.key, entry.name);
      if (!Object.prototype.hasOwnProperty.call(backup.entries, id)) {
        backup.entries[id] = previous[id];
      }
    }
    await executeTransaction(file, entries, backupBefore, previous, async () => {
      writeJsonAtomically(file, backup);
      await writeValues(entries, targets);
    }, commit);
  }

  async function restore(file, entries, commit, emergency = false) {
    if (!emergency) await recoverPending(file);
    await recoverPreview(file);
    const backup = readBackup(file);
    const restorableEntries = entries.filter((entry) => Object.prototype.hasOwnProperty.call(
      backup.entries,
      entryId(entry.key, entry.name)
    ));
    const ids = restorableEntries.map((entry) => entryId(entry.key, entry.name));
    if (!ids.length) {
      return false;
    }
    const previous = await snapshot(restorableEntries);
    const backupBefore = JSON.parse(JSON.stringify(backup));
    const originals = Object.fromEntries(ids.map((id) => [id, backup.entries[id]]));
    await executeTransaction(file, restorableEntries, backupBefore, previous, async () => {
      await writeValues(restorableEntries, originals);
      for (const id of ids) delete backup.entries[id];
      if (Object.keys(backup.entries).length) writeJsonAtomically(file, backup);
      else if (fs.existsSync(file)) fs.unlinkSync(file);
    }, commit);
    return true;
  }

  async function reconcile(file, restoreEntries, applyEntries, targets, commit) {
    await recoverPending(file);
    await recoverPreview(file);
    const backupBefore = readBackup(file);
    const restorableEntries = restoreEntries.filter((entry) => Object.prototype.hasOwnProperty.call(
      backupBefore.entries,
      entryId(entry.key, entry.name)
    ));
    const applyIds = new Set(applyEntries.map((entry) => entryId(entry.key, entry.name)));
    const entriesById = new Map();
    for (const entry of [...restorableEntries, ...applyEntries]) {
      entriesById.set(entryId(entry.key, entry.name), entry);
    }
    const entries = [...entriesById.values()];
    if (!entries.length) {
      if (commit) await commit();
      return false;
    }

    const previous = await snapshot(entries);
    const backup = JSON.parse(JSON.stringify(backupBefore));
    const desired = {};
    for (const entry of restorableEntries) {
      const id = entryId(entry.key, entry.name);
      if (applyIds.has(id)) continue;
      desired[id] = backup.entries[id];
      delete backup.entries[id];
    }
    for (const entry of applyEntries) {
      const id = entryId(entry.key, entry.name);
      if (!Object.prototype.hasOwnProperty.call(backup.entries, id)) {
        backup.entries[id] = previous[id];
      }
      desired[id] = targets[id];
    }

    await executeTransaction(file, entries, backupBefore, previous, async () => {
      if (Object.keys(backup.entries).length) writeJsonAtomically(file, backup);
      else if (fs.existsSync(file)) fs.unlinkSync(file);
      await writeValues(entries, desired);
    }, commit);
    return restorableEntries.length > 0;
  }

  function inspect(file) {
    const transactionFile = journalPath(file);
    let backupValid = true;
    let backupEntries = 0;
    let backupError = null;
    try {
      backupEntries = Object.keys(readBackup(file).entries).length;
    } catch (error) {
      backupValid = false;
      backupError = error.message || String(error);
    }
    let transactionValid = true;
    let transactionError = null;
    if (fs.existsSync(transactionFile)) {
      try {
        normalizeTransaction(JSON.parse(fs.readFileSync(transactionFile, "utf8")));
      } catch (error) {
        transactionValid = false;
        transactionError = error.message || String(error);
      }
    }
    return {
      previewPending: fs.existsSync(previewPath(file)),
      backupExists: fs.existsSync(file),
      backupValid,
      backupEntries,
      pendingRecovery: fs.existsSync(transactionFile),
      transactionValid,
      error: backupError || transactionError
    };
  }

  let queue = Promise.resolve();
  function serialize(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }

  return {
    apply: (...args) => serialize(() => apply(...args)),
    preview: (...args) => serialize(() => preview(...args)),
    recoverPreview: (file) => serialize(() => recoverPreview(file)),
    restore: (...args) => serialize(() => restore(...args)),
    reconcile: (...args) => serialize(() => reconcile(...args)),
    emergencyRestore: (file, entries, commit) => serialize(() => restore(file, entries, commit, true)),
    recover: (file) => serialize(() => recoverPending(file)),
    inspect
  };
}

module.exports = {
  createWindowsThemeRegistryStore,
  entryId,
  normalizeBackup,
  writeJsonAtomically
};
