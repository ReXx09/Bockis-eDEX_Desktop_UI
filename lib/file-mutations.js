"use strict";
const fsp = require("fs/promises");

// One mutation queue shared by organizer and file-management operations.
let mutationTail = Promise.resolve();
function serialized(work) {
  const result = mutationTail.then(work);
  mutationTail = result.catch(() => {});
  return result;
}
async function statOrMissing(file) {
  try { return await fsp.lstat(file, { bigint: true }); } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
function identity(stat) { return { dev: String(stat.dev), ino: String(stat.ino) }; }
function matches(stat, expected) {
  return !!stat && !!expected && String(stat.dev) === expected.dev && String(stat.ino) === expected.ino;
}
async function moveWithoutOverwrite(from, to, expected, { allowSymlink = false } = {}) {
  const source = await fsp.lstat(from, { bigint: true });
  if (expected && !matches(source, expected)) throw new Error(`Quelle wurde ersetzt: ${from}`);
  if (source.isFile()) {
    // link is exclusive, unlike rename; if unlink fails both copies remain.
    try { await fsp.link(from, to); }
    catch (error) {
      if (["EXDEV", "ENOTSUP", "EOPNOTSUPP", "ENOSYS", "EPERM"].includes(error.code)) {
        // A copy/unlink fallback cannot guarantee the same crash-recovery identity.
        throw new Error("Sicherer Transfer nicht verfügbar: Dateisystem oder Berechtigung unterstützt keine Hardlinks. Original bleibt erhalten.", { cause: error });
      }
      throw error;
    }
    if (!matches(await statOrMissing(from), identity(source)) || !matches(await statOrMissing(to), identity(source))) {
      throw new Error("Datei wurde während des Transfers verändert; manuell prüfen");
    }
    try { await fsp.unlink(from); }
    catch (error) {
      throw new Error(`Alter Dateiname konnte nicht entfernt werden; beide Pfade prüfen: ${from} / ${to}: ${error.message}`, { cause: error });
    }
  } else if (source.isDirectory() || (allowSymlink && source.isSymbolicLink())) {
    // Non-file rename has no portable NOREPLACE flag. Serialize internal
    // callers and refuse existing destinations, including dangling links.
    if (await statOrMissing(to)) throw new Error(`Ziel existiert bereits: ${to}`);
    await fsp.rename(from, to);
  } else throw new Error(`Nicht unterstützter Dateityp: ${from}`);
}
module.exports = { serialized, statOrMissing, identity, matches, moveWithoutOverwrite };
