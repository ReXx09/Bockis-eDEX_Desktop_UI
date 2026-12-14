const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const crypto = require("crypto");
const { CATEGORIES, SKIP_NAMES, MANAGED_FOLDERS, categorize, archiveRel, formatBytes } = require("./categories");
const { resolveIcon, dirIcon } = require("./icons");
const { displayName, decorateItems } = require("./system-icons");
const { readTags } = require("./file-ops");

function isInside(root, target) {
  const normalize = value => process.platform === "win32" ? path.resolve(value).toLowerCase() : path.resolve(value);
  const resolvedRoot = normalize(root);
  const resolvedTarget = normalize(target);
  const relative = path.relative(resolvedRoot, resolvedTarget);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep));
}

const { serialized, statOrMissing, identity, matches, moveWithoutOverwrite } = require("./file-mutations");
function candidate(dest, i) {
  const ext = path.extname(dest);
  return i ? path.join(path.dirname(dest), `${path.basename(dest, ext)} (${i})${ext}`) : dest;
}
async function uniqueDest(dest) {
  for (let i = 0; ; i++) {
    const next = candidate(dest, i);
    if (!await statOrMissing(next)) return next;
  }
}
async function activeJournals(journalPath) {
  const dir = path.dirname(journalPath);
  const prefix = path.basename(journalPath) + ".";
  let files;
  try { files = await fsp.readdir(dir); } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return files.filter(name => name.startsWith(prefix) && name.endsWith(".active")).sort().map(name => path.join(dir, name));
}

async function pendingRecovery(journalPath) {
  const active = await activeJournals(journalPath);
  let committed;
  try { committed = JSON.parse(await fsp.readFile(journalPath, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw new Error(`Undo-Journal nicht lesbar: ${error.message}`); }
  if (committed && !Array.isArray(committed.applied)) throw new Error("Undo-Journal ungültig; manuell prüfen");
  return [...active, ...(committed?.applied.some(move => move.restoreTo) ? [journalPath] : [])];
}

async function writeJournal(journalPath, journal) {
  const temporary = `${journalPath}.${process.pid}.${crypto.randomBytes(8).toString("hex")}.tmp`;
  try {
    await fsp.writeFile(temporary, JSON.stringify(journal, null, 2), { flag: "wx" });
    const handle = await fsp.open(temporary, "r+");
    try { await handle.sync(); } finally { await handle.close(); }
    await fsp.rename(temporary, journalPath);
  } catch (error) {
    await fsp.unlink(temporary).catch(() => {});
    throw error;
  }
}

async function isRealPathInside(root, target) {
  const [resolvedRoot, resolvedTarget] = await Promise.all([
    fsp.realpath(root),
    fsp.realpath(target)
  ]);
  return isInside(resolvedRoot, resolvedTarget);
}

async function assertNoSymlinkComponents(root, target) {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(target);
  if (!isInside(resolvedRoot, resolvedTarget)) {
    throw new Error(`拒絕存取範圍外的路徑：${target}`);
  }

  const relative = path.relative(resolvedRoot, resolvedTarget);
  let current = resolvedRoot;
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    try {
      const stat = await fsp.lstat(current);
      if (stat.isSymbolicLink()) {
        throw new Error(`拒絕經由符號連結存取路徑：${current}`);
      }
    } catch (error) {
      if (error.code === "ENOENT") break;
      throw error;
    }
  }
}

async function scanRoot(root) {
  await fsp.access(root);
  const entries = await fsp.readdir(root, { withFileTypes: true });
  const items = [];

  for (const entry of entries) {
    if (SKIP_NAMES.has(entry.name.toLowerCase())) continue;
    if (!entry.isFile() && !entry.isDirectory()) continue;
    if (entry.isDirectory() && MANAGED_FOLDERS.has(entry.name)) continue;

    const fullPath = path.join(root, entry.name);
    let size = 0;
    let mtime = 0;
    try {
      const st = await fsp.stat(fullPath);
      size = st.size;
      mtime = st.mtimeMs;
    } catch {
      continue;
    }

    const isDirectory = entry.isDirectory();
    items.push({
      name: entry.name,
      path: fullPath,
      isDirectory,
      size,
      sizeLabel: isDirectory ? "—" : formatBytes(size),
      mtime,
      category: categorize(entry.name, isDirectory),
      icon: resolveIcon(entry.name, isDirectory)
    });
  }

  items.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, "zh-Hant");
  });

  const counts = { folders: 0 };
  CATEGORIES.forEach((c) => { counts[c.id] = 0; });
  let totalSize = 0;
  for (const item of items) {
    counts[item.category] = (counts[item.category] || 0) + 1;
    if (!item.isDirectory) totalSize += item.size;
  }

  const destFolders = [];
  for (const name of MANAGED_FOLDERS) {
    const fullPath = path.join(root, name);
    if (!fs.existsSync(fullPath)) continue;
    destFolders.push({
      name,
      path: fullPath,
      isDirectory: true,
      size: 0,
      sizeLabel: "—",
      category: "folders",
      managed: true,
      icon: dirIcon()
    });
  }

  return {
    root,
    items,
    destFolders,
    counts,
    total: items.length,
    totalSize,
    totalSizeLabel: formatBytes(totalSize),
    scannedAt: Date.now()
  };
}

async function listFolder(root, options = {}) {
  if (!root) throw new Error("未選擇路徑");
  await fsp.access(root);
  const entries = await fsp.readdir(root, { withFileTypes: true });
  let items = [];
  for (const entry of entries) {
    if (SKIP_NAMES.has(entry.name.toLowerCase())) continue;
    const fullPath = path.join(root, entry.name);
    let size = 0;
    let mtime = 0;
    try {
      const st = await fsp.stat(fullPath);
      size = st.size;
      mtime = st.mtimeMs;
    } catch {
      continue;
    }
    const isDirectory = entry.isDirectory();
    const isLnk = /\.(lnk|url)$/i.test(entry.name);
    items.push({
      name: entry.name,
      displayName: displayName(entry.name, isDirectory),
      path: fullPath,
      isDirectory,
      size,
      sizeLabel: isDirectory ? "Ordner" : isLnk ? "Verknüpfung" : formatBytes(size),
      mtime,
      category: categorize(entry.name, isDirectory),
      kind: isLnk ? "shortcut" : "item",
      icon: resolveIcon(entry.name, isDirectory),
      tags: []
    });
  }
  await Promise.all(items.map(async (item) => {
    try {
      item.tags = await readTags(item.path) || [];
    } catch {
      item.tags = [];
    }
  }));
  items.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, "zh-Hant");
  });
  const desktopOriginals = options.systemIcons === "originals";
  if (options.systemIcons && (!desktopOriginals || process.platform === "win32")) {
    const fast = options.systemIcons === "fast" || options.fastIcons;
    items = await decorateItems(items, {
      skipLnkEnrich: Boolean(fast),
      preferElectron: Boolean(fast),
      desktopOriginals
    });
  }
  return { root, items, total: items.length };
}

function isArchivedUnder(root, target) {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return false;
  const top = rel.split(path.sep)[0];
  return MANAGED_FOLDERS.has(top);
}

function buildPlan(scan, options = {}) {
  const includeFolders = Boolean(options?.includeFolders);
  if (!scan || typeof scan.root !== "string" || !path.isAbsolute(scan.root) || !Array.isArray(scan.items)) throw new Error("Ungültiger Organizer-Scan");
  const destRoot = path.resolve(scan.root);
  const moves = [];
  const seen = new Set();
  for (const item of scan.items) {
    if (!item || typeof item.name !== "string" || !item.name || item.name === "." || item.name === ".." || /[\\/\x00]/.test(item.name) || typeof item.path !== "string" || !path.isAbsolute(item.path)) throw new Error("Ungültiger Organizer-Dateiname");
    const expected = path.join(destRoot, item.name);
    if (path.relative(expected, path.resolve(item.path)) !== "") throw new Error("Organizer-Dateipfad stimmt nicht mit dem Namen überein");
    const key = process.platform === "win32" ? expected.toLowerCase() : expected;
    if (seen.has(key)) throw new Error("Doppelter Organizer-Dateipfad");
    seen.add(key);
    if (item.managed || SKIP_NAMES.has(item.name.toLowerCase()) || (item.isDirectory && MANAGED_FOLDERS.has(item.name)) || isArchivedUnder(destRoot, item.path)) continue;
    if (item.isDirectory && !includeFolders) continue;
    const category = categorize(item.name, Boolean(item.isDirectory));
    const parts = archiveRel({ name: item.name, isDirectory: Boolean(item.isDirectory), category });
    const destDir = path.join(destRoot, ...parts);
    const destPath = path.join(destDir, item.name);
    if (path.resolve(item.path) === path.resolve(destPath)) continue;
    moves.push({
      from: expected,
      to: destPath,
      destDir,
      name: item.name,
      category,
      folder: parts.join("/")
    });
  }

  const byFolder = {};
  for (const move of moves) {
    byFolder[move.folder] = (byFolder[move.folder] || 0) + 1;
  }

  return { moves, byFolder, count: moves.length };
}

async function executePlanInternal(scan, options, journalPath) {
  if ((await pendingRecovery(journalPath)).length) throw new Error("Unterbrochene Organisation oder Wiederherstellung: zuerst Rückgängig ausführen.");
  const plan = buildPlan(scan, options);
  if (!plan.count) return { moved: 0, applied: [] };
  const realRoot = await fsp.realpath(scan.root);
  if (path.relative(realRoot, path.resolve(scan.root)) !== "") throw new Error("Organizer-Ordner ist eine Verknüpfung");
  const rootStat = await fsp.lstat(realRoot, { bigint: true });
  if (!rootStat.isDirectory()) throw new Error("Organizer-Ordner ungültig");
  // Validate the full plan before making directories or touching the journal.
  for (const move of plan.moves) {
    if (!isInside(realRoot, move.from) || !isInside(realRoot, move.to)) throw new Error("Ungültiger Organizer-Pfad");
    await assertNoSymlinkComponents(realRoot, move.from);
    await assertNoSymlinkComponents(realRoot, move.destDir);
    const st = await fsp.lstat(move.from);
    if (move.category === "folders" ? !st.isDirectory() : !st.isFile()) throw new Error("Organizer-Dateityp wurde verändert");
  }
  const previousJournal = fs.existsSync(journalPath)
    ? await fsp.readFile(journalPath)
    : null;
  const journal = {
    at: Date.now(),
    root: realRoot,
    rootIdentity: identity(rootStat),
    applied: []
  };
  await fsp.mkdir(path.dirname(journalPath), { recursive: true });
  const activeJournalPath = `${journalPath}.${process.pid}.${crypto.randomBytes(8).toString("hex")}.active`;
  try {
    await writeJournal(activeJournalPath, journal);
    for (const move of plan.moves) {
      if (!isInside(realRoot, path.resolve(move.from)) || !(await isRealPathInside(realRoot, move.from))) {
        throw new Error(`拒絕移動範圍外的檔案：${move.from}`);
      }
      await assertNoSymlinkComponents(realRoot, move.from);
      await assertNoSymlinkComponents(realRoot, move.destDir);
      await fsp.mkdir(move.destDir, { recursive: true });
      const finalTo = await uniqueDest(move.to);
      if (!isInside(realRoot, finalTo) || !(await isRealPathInside(realRoot, move.destDir))) {
        throw new Error(`拒絕寫入範圍外的路徑：${finalTo}`);
      }
      await assertNoSymlinkComponents(realRoot, finalTo);
      const journalEntry = { from: move.from, to: finalTo, name: move.name, folder: move.folder, state: "pending", identity: identity(await fsp.lstat(move.from, { bigint: true })) };
      journal.applied.push(journalEntry);
      await writeJournal(activeJournalPath, journal);
      await moveWithoutOverwrite(move.from, finalTo, journalEntry.identity);
      journalEntry.state = "applied";
      await writeJournal(activeJournalPath, journal);
    }
    await fsp.rename(activeJournalPath, journalPath);
    return { moved: journal.applied.length, applied: journal.applied };
  } catch (error) {
    if (previousJournal) {
      if (fs.existsSync(activeJournalPath)) {
        const rollback = await undoJournal(activeJournalPath);
        if (rollback.errors?.length) {
          throw new Error(`${error.message}; die teilweise Organisation konnte nicht vollständig zurückgesetzt werden: ${rollback.errors.join(" ")}`);
        }
      }
      // The old committed journal was never replaced. Preserve it byte-for-byte.
    } // Keep an incomplete journal for explicit recovery when no prior journal exists.
    throw error;
  }
}

async function undoJournal(journalPath) {
  if (!fs.existsSync(journalPath)) {
    return { undone: 0, message: "沒有可還原的紀錄" };
  }
  const journal = JSON.parse(await fsp.readFile(journalPath, "utf8"));
  let undone = 0;
  const errors = [];
  const remaining = [];

  for (const move of [...journal.applied].reverse()) {
    try {
      const journalRoot = await fsp.realpath(journal.root);
      if (path.relative(journalRoot, path.resolve(journal.root)) !== "" || (journal.rootIdentity && !matches(await fsp.lstat(journalRoot, { bigint: true }), journal.rootIdentity))) throw new Error("Organizer-Ordner wurde ersetzt; manuell prüfen");
      if (!isInside(journalRoot, move.to) || !isInside(journalRoot, move.from)) {
        throw new Error(`拒絕還原範圍外的檔案：${move.name}`);
      }
      await assertNoSymlinkComponents(journalRoot, move.to);
      await assertNoSymlinkComponents(journalRoot, path.dirname(move.from));
      const original = await statOrMissing(move.from);
      const target = await statOrMissing(move.to);
      // A crash during link/unlink can leave both names referring to the
      // same inode. Only remove the extra link when identity is proven.
      if (move.restoreTo) {
        if (!isInside(journalRoot, move.restoreTo)) throw new Error("Ungültiger Wiederherstellungspfad");
        await assertNoSymlinkComponents(journalRoot, move.restoreTo);
        const restored = await statOrMissing(move.restoreTo);
        if (matches(restored, move.identity) && !target) { undone++; continue; }
        if (matches(restored, move.identity) && matches(target, move.identity) && target.isFile()) {
          await fsp.unlink(move.to); undone++; continue;
        }
        if (restored) throw new Error("Wiederherstellungsziel belegt; manuell prüfen");
      }
      if (!target) {
        if (move.state === "pending" && original && (!move.identity || matches(original, move.identity))) continue;
        throw new Error("Ziel fehlt; manuell prüfen");
      }
      if (move.identity && !matches(target, move.identity)) {
        if (move.state === "pending" && matches(original, move.identity)) continue; // transfer never removed its source
        throw new Error("Ziel wurde ersetzt; manuell prüfen");
      }
      if (move.state === "pending" && original) {
        if (matches(original, move.identity) && matches(target, move.identity) && target.isFile()) {
          await fsp.unlink(move.to); undone++; continue;
        }
        throw new Error("Quelle und Ziel vorhanden; manuell prüfen");
      }
      await fsp.mkdir(path.dirname(move.from), { recursive: true });
      const restoreTo = move.restoreTo || await uniqueDest(move.from);
      move.identity ||= identity(target);
      move.restoreTo = restoreTo;
      await writeJournal(journalPath, journal);
      await moveWithoutOverwrite(move.to, restoreTo, move.identity);
      undone++;
    } catch (err) {
      errors.push(`${move.name}：${err.message}`);
      remaining.push(move);
    }
  }

  if (remaining.length) {
    journal.applied = remaining.reverse();
    await writeJournal(journalPath, journal);
  } else {
    try { await fsp.unlink(journalPath); }
    catch (error) { if (error.code !== "ENOENT") errors.push(`Undo-Journal konnte nicht entfernt werden: ${error.message}`); }
  }
  return { undone, errors, message: `已還原 ${undone} 個項目` };
}

// Resolve existing ancestors before creating directories, including junctions
// and symlinks. A rejected self-import must not mutate its own source tree.
async function prospectiveRealPath(target) {
  let current = path.resolve(target);
  const tail = [];
  for (;;) {
    try { return path.join(await fsp.realpath(current), ...tail); }
    catch (error) {
      if (error.code !== "ENOENT") throw error;
      // A dangling link is not a missing directory to create through.
      if (await statOrMissing(current)) throw error;
      const parent = path.dirname(current);
      if (parent === current) throw error;
      tail.unshift(path.basename(current));
      current = parent;
    }
  }
}

async function importFilesInternal(destDir, sources = []) {
  if (!destDir) throw new Error("No destination folder specified");
  if (!Array.isArray(sources)) throw new Error("來源檔案清單無效");
  // Reject a recursive self-import before creating any directories in its source.
  const prospectiveDest = await prospectiveRealPath(destDir);
  for (const src of sources) {
    if (typeof src !== "string" || !src.trim() || !path.isAbsolute(src)) throw new Error("來源路徑無效");
    const st = await statOrMissing(src);
    if (st?.isDirectory() && (isInside(src, destDir) || isInside(await fsp.realpath(src), prospectiveDest))) throw new Error("Ordner kann nicht in sich selbst importiert werden");
  }
  await fsp.mkdir(destDir, { recursive: true });
  const realDestDir = await fsp.realpath(destDir);
  let count = 0;
  const paths = [];
  for (const src of sources) {
    if (typeof src !== "string" || !src.trim() || !path.isAbsolute(src)) {
      throw new Error("來源路徑無效");
    }
    const name = path.basename(src);
    const st = await statOrMissing(src);
    if (!st) continue;
    if (!st.isDirectory() && !st.isFile()) throw new Error(`Nicht unterstützter Dateityp: ${src}`);
    if (st.isDirectory() && isInside(await fsp.realpath(src), realDestDir)) throw new Error("Ordner kann nicht in sich selbst importiert werden");
    let dest;
    for (let i = 0; ; i++) {
      dest = candidate(path.join(realDestDir, name), i);
      try {
        if (st.isDirectory()) await fsp.mkdir(dest);
        else await fsp.copyFile(src, dest, fs.constants.COPYFILE_EXCL);
      } catch (error) {
        if (error.code === "EEXIST" || (error.code === "EISDIR" && await statOrMissing(dest))) continue;
        throw error;
      }
      if (st.isDirectory()) {
        try {
          for (const entry of await fsp.readdir(src)) {
            await fsp.cp(path.join(src, entry), path.join(dest, entry), { recursive: true, force: false, errorOnExist: true });
          }
        }
        catch (error) {
          try { await fsp.rm(dest, { recursive: true, force: true }); }
          catch (cleanupError) { throw new AggregateError([error, cleanupError], `Folder import and destination cleanup failed: ${dest}`); }
          throw error;
        }
      }
      break;
    }
    count += 1;
    paths.push(dest);
  }
  return { count, destDir, paths };
}

function executePlan(scan, options, journalPath) {
  return serialized(() => executePlanInternal(scan, options, journalPath));
}
function undoLast(journalPath) {
  return serialized(async () => {
    const active = await activeJournals(journalPath);
    if (!active.length) return undoJournal(journalPath);
    const result = { undone: 0, errors: [], recovered: true };
    for (const file of active.reverse()) {
      try {
        const recovery = await undoJournal(file);
        result.undone += recovery.undone;
        result.errors.push(...(recovery.errors || []));
      } catch (error) { result.errors.push(error.message); }
    }
    result.message = `Unterbrochene Organisation: ${result.undone} wiederhergestellt`;
    return result;
  });
}
function importFiles(destDir, sources) { return serialized(() => importFilesInternal(destDir, sources)); }
module.exports = { pendingRecovery, activeJournals, scanRoot, listFolder, importFiles, buildPlan, executePlan, undoLast, CATEGORIES, formatBytes };
