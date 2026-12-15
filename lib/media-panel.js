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

function validEndpoint(id) {
  return typeof id === "string" && /^[A-F0-9]{64}$/.test(id);
}

function registerMedia({ ipcMain, requireTrustedWindow, helperPath, shell, executeMixer = runMixer, readSpectrum, readAudio }) {
  ipcMain.handle("media-outputs", async event => {
    requireTrustedWindow(event);
    const outputs = await readAudio(["--outputs"]);
    return outputs.filter(output => validEndpoint(output?.id) && typeof output.name === "string");
  });
  ipcMain.handle("media-inputs", async event => {
    requireTrustedWindow(event);
    const inputs = await readAudio(["--inputs"]);
    return inputs.filter(input => validEndpoint(input?.id) && typeof input.name === "string");
  });
  ipcMain.handle("media-release-levels", event => {
    const win = requireTrustedWindow(event);
    return readAudio(["--release-levels", String(win.id)]);
  });
  ipcMain.handle("media-levels", async (event, id, input = "") => {
    const win = requireTrustedWindow(event);
    if (!validEndpoint(id) || (input !== "" && !validEndpoint(input))) throw Error("Invalid endpoint");
    const [frame] = await readAudio(["--levels", String(win.id), id, input]);
    if (!Array.isArray(frame?.bands) || frame.bands.length !== 24 || !frame.bands.every(Number.isFinite) ||
        !frame.peaks || typeof frame.peaks !== "object") throw Error("Invalid levels");
    return frame;
  });
  const running = new WeakMap();
  ipcMain.handle("media-mixer", async (event, command, output) => {
    const win = requireTrustedWindow(event);
    if (output !== undefined && !validEndpoint(output)) throw Error("Invalid output");
    let requests = running.get(win);
    if (!requests) running.set(win, requests = new Map());
    const previous = requests.get(output);
    if (command == null && previous) return previous;
    const execute = () => output
      ? readAudio(["--mixer-at", output, ...mixerArgs(command).slice(1)])
      : executeMixer(helperPath(), command);
    const request = previous ? previous.then(execute, execute) : execute();
    requests.set(output, request);
    try { return await request; }
    finally {
      if (requests.get(output) === request) requests.delete(output);
    }
  });
  ipcMain.handle("media-spectrum", async event => {
    requireTrustedWindow(event);
    const values = readSpectrum ? await readSpectrum() : JSON.parse((await run(helperPath(), ["--spectrum"], { windowsHide:true, timeout:8000, maxBuffer:64*1024 })).stdout);
    if (!Array.isArray(values) || values.length !== 24 || values.some(value => !Number.isFinite(value))) {
      throw Error("Ungültige Spectrum-Daten");
    }
    return values.map(value => Math.max(0, Math.min(1, value)));
  });
  ipcMain.handle("media-search", (event, query) => {
    requireTrustedWindow(event);
    if (typeof query !== "string" || !query.trim() || query.length > 200) throw Error("Invalid search");
    return shell.openExternal("https://www.youtube.com/results?search_query=" + encodeURIComponent(query.trim()));
  });
}

module.exports = { runMixer, configureMediaSession, mixerArgs, registerMedia };
