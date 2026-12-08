"use strict";

const fs = require("node:fs");
const { win32 } = require("node:path");

function isFile(file) {
  try { return fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true; }
  catch { return false; }
}

function findVsCodeExecutable(env = process.env, exists = isFile) {
  const roots = [
    env.LOCALAPPDATA && win32.join(env.LOCALAPPDATA, "Programs"),
    env.ProgramW6432,
    env.ProgramFiles,
    env["ProgramFiles(x86)"]
  ].filter(root => root && win32.isAbsolute(root));
  const installed = roots.map(root => win32.join(root, "Microsoft VS Code", "Code.exe")).find(exists);
  if (installed) return installed;
  const pathDirectories = String(env.PATH || env.Path || "").split(";")
    .map(entry => entry.trim().replace(/^"(.*)"$/, "$1"))
    .filter(directory => win32.isAbsolute(directory));
  for (const directory of pathDirectories) {
    const direct = win32.join(directory, "Code.exe");
    if (exists(direct)) return direct;
    if (win32.basename(directory).toLowerCase() === "bin" && exists(win32.join(directory, "code.cmd"))) {
      const adjacent = win32.join(directory, "..", "Code.exe");
      if (exists(adjacent)) return adjacent;
    }
  }
  return "";
}

module.exports = { findVsCodeExecutable };
