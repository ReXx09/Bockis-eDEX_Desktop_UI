"use strict";

const MODES = new Set(["off", "system", "display"]);
const DURATIONS = new Set([0, 1800, 3600, 7200, 14400, 86400]);

function createAwakeManager({ powerSaveBlocker, setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout } = {}) {
  let mode = "off";
  let until = 0;
  let blockerId = null;
  let timer = null;

  const stop = () => {
    if (timer) clearTimeoutFn(timer);
    timer = null;
    if (blockerId != null && powerSaveBlocker.isStarted(blockerId)) powerSaveBlocker.stop(blockerId);
    blockerId = null;
  };
  const schedule = () => {
    if (!until) return;
    timer = setTimeoutFn(() => {
      timer = null;
      set("off", 0);
    }, Math.max(1, until - Date.now()));
  };
  const set = (nextMode, duration = 0) => {
    if (!MODES.has(nextMode)) throw new Error("Unbekannter AWAKE-Modus");
    const seconds = Number(duration);
    if (!DURATIONS.has(seconds)) throw new Error("Ungültige AWAKE-Dauer");
    stop();
    mode = nextMode;
    until = nextMode === "off" || seconds === 0 ? 0 : Date.now() + seconds * 1000;
    if (mode !== "off") {
      blockerId = powerSaveBlocker.start(mode === "display" ? "prevent-display-sleep" : "prevent-app-suspension");
      schedule();
    }
    return status();
  };
  const status = () => ({
    mode,
    until,
    active: blockerId != null && powerSaveBlocker.isStarted(blockerId)
  });
  return { set, status, close: stop };
}

function registerAwake({ ipcMain, requireTrustedWindow, powerSaveBlocker }) {
  const manager = createAwakeManager({ powerSaveBlocker });
  ipcMain.handle("awake-status", event => {
    requireTrustedWindow(event);
    return manager.status();
  });
  ipcMain.handle("awake-set", (event, payload = {}) => {
    requireTrustedWindow(event);
    return manager.set(payload.mode, payload.duration);
  });
  return manager;
}

module.exports = { DURATIONS, MODES, createAwakeManager, registerAwake };
