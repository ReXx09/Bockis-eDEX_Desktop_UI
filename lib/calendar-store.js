const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function notesPath(userData) { return path.join(userData, "calendar-notes.json"); }
function atomicWrite(file, bytes) {
  const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  let fd;
  try {
    fd = fs.openSync(temporary, "wx", 0o600);
    fs.writeFileSync(fd, bytes);
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd = undefined;
    fs.renameSync(temporary, file);
  } catch (error) {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temporary); } catch {}
    throw error;
  }
}
function validDateKey(key) { return typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key); }
function validateKey(key) { if (!validDateKey(key)) throw new Error("Ungültiges Kalenderdatum"); }
function normalizeNotes(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Ungültige Kalenderdaten");
  const used = new Set(); let changed = false;
  for (const [key, list] of Object.entries(raw)) {
    validateKey(key);
    if (!Array.isArray(list)) throw new Error("Ungültige Kalenderliste");
    for (const note of list) {
      if (!note || typeof note !== "object" || typeof note.text !== "string") throw new Error("Ungültiger Kalendereintrag");
      if (typeof note.id !== "string" || !note.id || used.has(note.id)) {
        note.id = crypto.randomUUID(); changed = true;
      }
      used.add(note.id);
    }
  }
  return { notes: raw, changed };
}
function loadNotes(userData) {
  const file = notesPath(userData);
  let bytes;
  try { bytes = fs.readFileSync(file); }
  catch (error) { if (error.code === "ENOENT") return {}; throw error; }
  let result;
  try { result = normalizeNotes(JSON.parse(bytes.toString("utf8"))); }
  catch (error) {
    // Leave the original intact and block all edits until the user restores it.
    const backup = `${file}.corrupt-${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 20)}`;
    if (!fs.existsSync(backup)) atomicWrite(backup, bytes);
    throw new Error(`Kalenderdaten beschädigt. Änderungen gesperrt. Sicherung: ${backup}. Letzte gültige Sicherung (falls vorhanden): ${file}.bak`, { cause: error });
  }
  if (result.changed) {
    // Persist migrated IDs immediately so a subsequent edit targets the same ID.
    atomicWrite(`${file}.bak`, bytes);
    atomicWrite(file, JSON.stringify(result.notes, null, 2));
  }
  return result.notes;
}
function saveNotes(userData, notes) {
  const file = notesPath(userData);
  loadNotes(userData); // Never overwrite a damaged original.
  const normalized = normalizeNotes(notes).notes;
  fs.mkdirSync(userData, { recursive: true });
  if (fs.existsSync(file)) atomicWrite(`${file}.bak`, fs.readFileSync(file));
  atomicWrite(file, JSON.stringify(normalized, null, 2));
  return normalized;
}
function addNote(userData, dateKey, text) {
  validateKey(dateKey);
  const notes = loadNotes(userData);
  const list = notes[dateKey] || [];
  const item = { id: crypto.randomUUID(), text: String(text || "").trim(), at: Date.now() };
  if (!item.text) return { notes, item: null };
  list.push(item); notes[dateKey] = list;
  saveNotes(userData, notes);
  return { notes, item };
}
function updateNote(userData, dateKey, id, text) {
  validateKey(dateKey);
  const notes = loadNotes(userData);
  const list = notes[dateKey] || [];
  const next = String(text || "").trim();
  if (!next) return { notes, item: null };
  let item = null;
  notes[dateKey] = list.map(n => n.id === id ? (item = { ...n, text: next, at: Date.now() }) : n);
  if (!item) return { notes, item: null };
  saveNotes(userData, notes);
  return { notes, item };
}
function removeNote(userData, dateKey, id) {
  validateKey(dateKey);
  const notes = loadNotes(userData);
  notes[dateKey] = (notes[dateKey] || []).filter(n => n.id !== id);
  if (!notes[dateKey].length) delete notes[dateKey];
  return saveNotes(userData, notes);
}
module.exports = { loadNotes, saveNotes, addNote, updateNote, removeNote };
