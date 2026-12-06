const fs = require("fs");
const path = require("path");

function canonicalPath(value) {
  const resolved = path.resolve(String(value || ""));
  try {
    return fs.realpathSync.native(resolved);
  } catch {
    return resolved;
  }
}

function comparable(value) {
  const normalized = path.normalize(value);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function isWithin(root, target) {
  const relative = path.relative(comparable(root), comparable(target));
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function hasSymlinkComponent(root, target) {
  const relative = path.relative(root, target);
  let current = root;
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    try {
      if (fs.lstatSync(current).isSymbolicLink()) return true;
    } catch (error) {
      if (error.code === "ENOENT") break;
      return true;
    }
  }
  return false;
}

class PathPolicy {
  constructor() {
    this.roots = new Map();
  }

  add(root) {
    if (typeof root !== "string" || !root.trim()) return null;
    try {
      const canonical = fs.realpathSync.native(path.resolve(root));
      const stat = fs.lstatSync(canonical, { bigint: true });
      if (!stat.isDirectory() || stat.isSymbolicLink()) return null;
      this.roots.set(comparable(canonical), { path: canonical, dev: stat.dev, ino: stat.ino });
      return canonical;
    } catch { return null; }
  }

  allows(target) {
    if (typeof target !== "string" || !target.trim()) return false;
    if (!path.isAbsolute(target) || target.includes("\0") || target.split(process.platform === "win32" ? /[\\/]/ : /\//).includes("..")) return false;
    // Win32 device paths and alternate data streams are not approved file paths.
    if (process.platform === "win32" && (/^[\\/]{2}[?.][\\/]/.test(target) || target.slice(path.parse(target).root.length).includes(":"))) return false;
    const canonicalTarget = canonicalPath(target);
    return [...this.roots.values()].some((entry) => {
      const root = entry.path;
      try {
        const stat = fs.lstatSync(root, { bigint: true });
        if (!stat.isDirectory() || stat.isSymbolicLink() || stat.dev !== entry.dev || stat.ino !== entry.ino || comparable(fs.realpathSync.native(root)) !== comparable(root)) return false;
      } catch { return false; }
      return isWithin(root, canonicalTarget)
        && isWithin(root, path.resolve(target))
        && !hasSymlinkComponent(root, path.resolve(target));
    });
  }
}

module.exports = { PathPolicy, canonicalPath, isWithin };