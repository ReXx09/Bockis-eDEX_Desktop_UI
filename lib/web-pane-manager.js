"use strict";

const { WebContentsView } = require("electron");

const PARTITION = "persist:web";
const PANES = new Map();
const CLEANUP_TIMERS = new Map();
const CONFIGURED_SESSIONS = new WeakSet();
const ALLOWED_HOSTS = new Set([
  "discord.com",
  "discordapp.com",
  "youtube.com",
  "youtube-nocookie.com"
]);

function isAllowedUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "about:" && url.href === "about:blank") return true;
    if (url.protocol !== "https:") return false;
    return [...ALLOWED_HOSTS].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

function paneKey(win, id) {
  return `${win.id}:${id}`;
}

function assertBounds(bounds) {
  if (!bounds || !Number.isFinite(bounds.x) || !Number.isFinite(bounds.y) ||
      !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height) ||
      bounds.width < 1 || bounds.height < 1) {
    throw new Error("Ungültige Web-Pane-Grenzen");
  }
  return {
    x: Math.max(0, Math.round(bounds.x)),
    y: Math.max(0, Math.round(bounds.y)),
    width: Math.max(1, Math.round(bounds.width)),
    height: Math.max(1, Math.round(bounds.height))
  };
}

function createPane(win, id, url) {
  if (typeof id !== "string" || !/^(discord|youtube)$/.test(id)) throw new Error("Unbekannter Web-Pane");
  if (!isAllowedUrl(url)) throw new Error("Web-Pane-Adresse nicht freigegeben");
  const view = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  const key = paneKey(win, id);
  const state = { win, id, view, visible: false, lastSeen: Date.now() };
  PANES.set(key, state);
  win.contentView.addChildView(view);
  if (!CONFIGURED_SESSIONS.has(view.webContents.session)) {
    view.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
    view.webContents.session.on("will-download", (_event, item) => item.cancel());
    CONFIGURED_SESSIONS.add(view.webContents.session);
  }
  const userAgent = view.webContents.getUserAgent().replace(/\sElectron\/[^\s]+/i, "");
  view.webContents.setUserAgent(userAgent);
  view.webContents.setAudioMuted(false);
  view.webContents.setWindowOpenHandler(({ url: target }) => {
    if (isAllowedUrl(target)) {
      view.webContents.loadURL(target).catch(() => {});
    }
    return { action: "deny" };
  });
  view.webContents.on("will-navigate", (event, target) => {
    if (!isAllowedUrl(target)) event.preventDefault();
  });
  view.webContents.loadURL(url).catch(() => {});
  return state;
}

function getPane(win, id, url) {
  const key = paneKey(win, id);
  return PANES.get(key) || createPane(win, id, url);
}

function setPane(state, bounds, visible) {
  state.lastSeen = Date.now();
  state.visible = visible === true;
  if (state.visible) {
    state.view.setBounds(assertBounds(bounds));
    state.view.setVisible(true);
  } else {
    state.view.setVisible(false);
  }
}

function destroyPane(state) {
  try { state.win.contentView.removeChildView(state.view); } catch {}
  try { state.view.webContents.close(); } catch {}
  PANES.delete(paneKey(state.win, state.id));
}

function removeWindow(win) {
  clearTimeout(CLEANUP_TIMERS.get(win.id));
  CLEANUP_TIMERS.delete(win.id);
  for (const state of [...PANES.values()]) {
    if (state.win === win) destroyPane(state);
  }
}

function register({ ipcMain, requireTrustedWindow, shell }) {
  ipcMain.handle("web-pane-sync", (event, payload) => {
    const win = requireTrustedWindow(event);
    if (!payload || typeof payload.id !== "string" || typeof payload.url !== "string") {
      throw new Error("Ungültige Web-Pane-Anforderung");
    }
    const state = getPane(win, payload.id, payload.url);
    setPane(state, payload.bounds, payload.visible);
    clearTimeout(CLEANUP_TIMERS.get(win.id));
    CLEANUP_TIMERS.set(win.id, setTimeout(() => {
      for (const candidate of PANES.values()) {
        if (candidate.win === win && Date.now() - candidate.lastSeen >= 450) {
          candidate.view.setVisible(false);
        }
      }
      CLEANUP_TIMERS.delete(win.id);
    }, 500));
    return true;
  });
  ipcMain.handle("web-pane-command", async (event, payload) => {
    const win = requireTrustedWindow(event);
    const state = PANES.get(paneKey(win, payload?.id));
    if (!state) throw new Error("Web-Pane nicht aktiv");
    if (payload.action === "reload") {
      state.view.webContents.reload();
      return true;
    }
    if (payload.action === "navigate") {
      if (!isAllowedUrl(payload.url)) throw new Error("Web-Pane-Adresse nicht freigegeben");
      await state.view.webContents.loadURL(payload.url);
      return true;
    }
    if (payload.action === "open-external") {
      const url = state.view.webContents.getURL();
      if (!isAllowedUrl(url) || !/^https:\/\/(?:[^.]+\.)?(?:discord(?:app)?\.com|youtube(?:-nocookie)?\.com)\//.test(url)) {
        throw new Error("Externe Adresse nicht freigegeben");
      }
      await shell.openExternal(url);
      return true;
    }
    throw new Error("Unbekannter Web-Pane-Befehl");
  });
  return { removeWindow };
}

function resetForTests() {
  for (const timer of CLEANUP_TIMERS.values()) clearTimeout(timer);
  CLEANUP_TIMERS.clear();
  for (const state of [...PANES.values()]) destroyPane(state);
}

module.exports = {
  PARTITION,
  isAllowedUrl,
  assertBounds,
  register,
  resetForTests
};
