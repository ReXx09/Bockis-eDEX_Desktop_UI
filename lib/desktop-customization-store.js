"use strict";

// BOCKIS desktop metadata is stored separately from Windows Desktop files.
// It never renames/moves the user's actual shortcuts, directories or games.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = "desktop-customizations.json";
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ICON_BYTES = 512 * 1024;
const VALID_COLOR = /^#[0-9a-f]{6}$/i;
const VALID_ICON = /^data:image\/(?:png|jpeg|webp|x-icon|vnd\.microsoft\.icon);base64,([A-Za-z0-9+/]+={0,2})$/;
const EMPTY = Object.freeze({ version: 1, categories: [], items: {}, favorites: [] });

function safeIcon(icon) {
  if (typeof icon !== "string") return "";
  const value = icon.trim();
  if (!value) return "";
  if (value.length <= 18 && !/[<>"'`\\/]/.test(value)) return value; // emoji / glyph
  const match = value.match(VALID_ICON);
  if (!match || match[1].length > Math.ceil(ICON_BYTES * 4 / 3) + 8) return "";
  try {
    if (Buffer.from(match[1], "base64").length > ICON_BYTES) return "";
  } catch { return ""; }
  return value;
}
function normalColor(value) {
  return typeof value === "string" && VALID_COLOR.test(value) ? value.toLowerCase() : "";
}
function normalize(input) {
  const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const ids = new Set();
  const categories = [];
  for (const entry of Array.isArray(raw.categories) ? raw.categories.slice(0, 40) : []) {
    const id = String(entry?.id || "");
    if (!/^c_[a-z0-9_-]{1,32}$/.test(id) || ids.has(id)) continue;
    const name = String(entry?.name || "").trim().slice(0, 48);
    if (!name) continue;
    ids.add(id);
    categories.push({ id, name, color: normalColor(entry?.color), icon: safeIcon(entry?.icon) });
  }
  const items = {};
  const pairs = raw.items && typeof raw.items === "object" && !Array.isArray(raw.items) ? Object.entries(raw.items) : [];
  for (const [key, value] of pairs.slice(0, 3000)) {
    const normalizedPath = String(key || "").trim().toLowerCase();
    if (!normalizedPath || normalizedPath.length > 2048 || !value || typeof value !== "object") continue;
    const category = ids.has(value.category) ? value.category : "";
    const color = normalColor(value.color);
    const icon = safeIcon(value.icon);
    if (category || color || icon) items[normalizedPath] = { category, color, icon };
  }
  const favorites = Array.isArray(raw.favorites)
    ? [...new Set(raw.favorites.filter((value) => typeof value === "string" && value.trim().length && value.length <= 2048).slice(0, 5000))]
    : [];
  return { version: 1, categories, items, favorites };
}
function filePath(userData, directory = "") {
  return path.join(directory || userData, FILE);
}
function readFile(file) {
  let stat;
  try { stat = fs.statSync(file); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return normalize(EMPTY);
  }
  if (!stat.isFile() || stat.size > MAX_FILE_BYTES) throw new Error("Desktop-Konfiguration ist zu groß oder ungültig");
  let raw;
  try { raw = JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (e) { throw new Error(`Desktop-Konfiguration kann nicht gelesen werden: ${e.message}`); }
  if (!raw || Number(raw.version) !== 1) throw new Error("Unbekannte Desktop-Konfigurationsversion");
  return normalize(raw);
}
function snapshot(file, data) {
  // Favorites have their own save path. Changing them does not invalidate a styling draft.
  const revision = crypto.createHash("sha256")
    .update(JSON.stringify([file, data.categories, data.items]))
    .digest("hex");
  return { data, file, revision };
}
function load(userData, directory) {
  if (directory && !fs.statSync(directory, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error("Desktop-Speicherordner ist nicht verfügbar. Bitte den Speicherort wieder anschließen.");
  }
  const file = filePath(userData, directory);
  return snapshot(file, readFile(file));
}
function atomicWrite(file, data, createDirectory = true) {
  const payload = JSON.stringify(normalize(data), null, 2) + "\n";
  if (Buffer.byteLength(payload) > MAX_FILE_BYTES) throw new Error("Desktop-Konfiguration überschreitet 12 MB");
  if (createDirectory) fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(temp, payload, { encoding: "utf8", flag: "wx", mode: 0o600 });
    fs.renameSync(temp, file);
  } catch (error) {
    try { fs.unlinkSync(temp); } catch {}
    throw error;
  }
}
function save(userData, directory, data, { expectedRevision } = {}) {
  const file = filePath(userData, directory);
  if (expectedRevision !== undefined && load(userData, directory).revision !== expectedRevision) {
    throw new Error("Desktop-Konfiguration wurde geändert. Bitte den Editor erneut öffnen.");
  }
  atomicWrite(file, data, !directory || expectedRevision === undefined);
  return snapshot(file, readFile(file));
}
function changeDirectory(userData, oldDirectory, newDirectory) {
  const source = filePath(userData, oldDirectory);
  const target = filePath(userData, newDirectory);
  if (path.resolve(source) === path.resolve(target) || fs.existsSync(target)) {
    return { ...snapshot(target, readFile(target)), reused: true };
  }
  const data = readFile(source);
  atomicWrite(target, data);
  return { ...snapshot(target, data), reused: false };
}
module.exports = { FILE, MAX_FILE_BYTES, ICON_BYTES, normalize, safeIcon, normalColor, filePath, readFile, load, save, changeDirectory };
