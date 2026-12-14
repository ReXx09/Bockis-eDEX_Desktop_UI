"use strict";
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const run = promisify(execFile);
const configured = new WeakSet();

function configureMediaSession(session) {
  if (configured.has(session)) return;
  const filter = { urls: ["https://www.youtube-nocookie.com/embed/*"] };
  session.webRequest.onBeforeSendHeaders(filter, (details, done) => {
    const headers = details.requestHeaders;
    // A file: parent supplies no HTTP referrer. Identify only the embedded player.
    if (details.resourceType === "subFrame" && !Object.keys(headers).some(k => k.toLowerCase() === "referer")) {
      headers.Referer = "https://com.bockis.edex-desktop-ui/";
    }
    done({ requestHeaders: headers });
  });
  configured.add(session);
}

function mixerArgs(command) {
  if (command == null) return ["--mixer"];
  const { id, action, value } = command;
  if (typeof id !== "string" || !/^[A-F0-9]{64}$/.test(id) ||
      !(action === "volume" && Number.isInteger(value) && value >= 0 && value <= 100 ||
        action === "mute" && typeof value === "boolean")) throw Error("Invalid mixer command");
  return ["--mixer", id, action, String(Number(value))];
}

async function runMixer(file, command) {
  const { stdout } = await run(file, mixerArgs(command), { windowsHide:true, timeout:8000, maxBuffer:512*1024 });
  return JSON.parse(stdout);
}

function registerMedia({ ipcMain, requireTrustedWindow, helperPath, shell }) {
  const running = new WeakSet();
  ipcMain.handle("media-mixer", async (event, command) => {
    const win = requireTrustedWindow(event);
    if (running.has(win)) throw Error("Mixer busy");
    running.add(win);
    try {
      return await runMixer(helperPath(), command);
    } finally { running.delete(win); }
  });
  ipcMain.handle("media-search", (event, query) => {
    requireTrustedWindow(event);
    if (typeof query !== "string" || !query.trim() || query.length > 200) throw Error("Invalid search");
    return shell.openExternal("https://www.youtube.com/results?search_query=" + encodeURIComponent(query.trim()));
  });
}

module.exports = { runMixer, configureMediaSession, mixerArgs, registerMedia };
