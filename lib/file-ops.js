const fs = require("fs");
const fsp = require("fs").promises;
const path = require("path");
const { serialized, statOrMissing, identity, matches, moveWithoutOverwrite } = require("./file-mutations");

const MACOS_TAGS = [
  { id: "red", label: "紅色", color: "#ff3b30" },
  { id: "orange", label: "橙色", color: "#ff9500" },
  { id: "yellow", label: "黃色", color: "#ffcc00" },
  { id: "green", label: "綠色", color: "#28cd41" },
  { id: "blue", label: "藍色", color: "#007aff" },
  { id: "purple", label: "紫色", color: "#af52de" },
  { id: "gray", label: "灰色", color: "#8e8e93" }
];

const TAG_IDS = new Set(MACOS_TAGS.map((t) => t.id));

function isVirtualPath(target) {
  const value = String(target || "");
  return !value || /^shell:/i.test(value) || value.includes("::{") || value.startsWith("::");
}

function adsPath(target) {
  return `${target}:edex.tags`;
}

function normalizeTags(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const id = String(raw || "").toLowerCase();
    if (!TAG_IDS.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

async function readTags(target) {
  if (isVirtualPath(target)) return [];
  try {
    const raw = await fsp.readFile(adsPath(target), "utf8");
    return normalizeTags(JSON.parse(raw));
  } catch {
    return [];
  }
}

async function writeTags(target, tags) {
  if (isVirtualPath(target)) throw new Error("無法標記此項目");
  const next = normalizeTags(tags);
  const file = adsPath(target);
  if (!next.length) {
    await fsp.unlink(file).catch(() => {});
    return next;
  }
  await fsp.writeFile(file, JSON.stringify(next), "utf8");
  return next;
}

function safeBaseName(name) {
  const value = String(name || "").trim();
  if (!value) throw new Error("請輸入名稱");
  // BOCKIS targets Windows: reject device names and paths that Win32 aliases.
  if (/[\\/:*?"<>|\x00-\x1f]/.test(value) || value === "." || value === ".." || value.endsWith(".") ||
      /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]|CONIN\$|CONOUT\$)(?:\.|$)/i.test(value)) {
    throw new Error("Ungültiger Windows-Dateiname");
  }
  return value;
}

function createFolder(parent, folderName) {
  return serialized(async () => {
    if (isVirtualPath(parent)) throw new Error("無法在此位置建立資料夾");
    const base = safeBaseName(folderName);
    for (let n = 1; ; n++) {
      const name = n === 1 ? base : `${base} (${n})`;
      const dest = path.join(parent, name);
      try {
        await fsp.mkdir(dest);
        return { ok: true, path: dest, name };
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
    }
  });
}

function renameItem(target, newName) {
  return serialized(async () => {
    if (isVirtualPath(target)) throw new Error("無法重新命名此項目");
    const name = safeBaseName(newName);
    const dir = path.dirname(target);
    const dest = path.join(dir, name);
    const source = await fsp.lstat(target, { bigint: true });
    if (path.resolve(target) === path.resolve(dest)) {
      return { ok: true, path: target, name, oldPath: target };
    }
    const expected = identity(source);
    const existing = await statOrMissing(dest);
    if (existing) {
      const foldedName = name.toLowerCase();
      if (process.platform !== "win32" || path.basename(target).toLowerCase() !== foldedName || !matches(existing, expected)) {
        throw new Error("Zielname existiert bereits");
      }
      // On a case-sensitive directory, two differently cased hardlinks may share an inode.
      const entries = (await fsp.readdir(dir)).filter((entry) => entry.toLowerCase() === foldedName);
      if (entries.length !== 1 || !matches(await statOrMissing(dest), expected)) {
        throw new Error("Zielname existiert bereits");
      }
      if (entries[0] !== name) await fsp.rename(path.join(dir, entries[0]), dest);
    } else {
      await moveWithoutOverwrite(target, dest, expected, { allowSymlink: true });
    }
    return { ok: true, path: dest, name, oldPath: target };
  });
}

async function trashItem(target, browserWindow, locale = "de") {
  if (isVirtualPath(target)) throw new Error("無法刪除此項目");
  const { dialog, shell } = require("electron");
  const name = path.basename(target);
  const text = locale === "zh-Hant"
    ? {
      cancel: "取消",
      trash: "移至回收桶",
      title: "刪除",
      message: `確定將「${name}」移至回收桶？`
    }
    : locale === "en"
      ? {
        cancel: "Cancel",
        trash: "Move to Recycle Bin",
        title: "Delete",
        message: `Move “${name}” to the Recycle Bin?`
      }
      : {
        cancel: "Abbrechen",
        trash: "In den Papierkorb verschieben",
        title: "Löschen",
        message: `„${name}“ in den Papierkorb verschieben?`
      };
  const result = await dialog.showMessageBox(browserWindow || undefined, {
    type: "warning",
    buttons: [text.cancel, text.trash],
    defaultId: 1,
    cancelId: 0,
    title: text.title,
    message: text.message
  });
  if (result.response !== 1) return { ok: false, cancelled: true };
  await shell.trashItem(target);
  return { ok: true, path: target };
}

module.exports = {
  MACOS_TAGS,
  isVirtualPath,
  readTags,
  writeTags,
  createFolder,
  renameItem,
  trashItem
};
