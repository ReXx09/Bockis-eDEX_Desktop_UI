"use strict";

const { WebContentsView } = require("electron");

const PARTITIONS = {
  discord: "persist:bockis-discord",
  youtube: "persist:bockis-youtube"
};
const PANES = new Map();
const CONFIGURED_SESSIONS = new WeakSet();
const BASE_ALLOWED_HOSTS = new Set([
  "discord.com",
  "discordapp.com",
  "youtube.com",
  "youtube-nocookie.com"
]);
const YOUTUBE_AUTH_HOSTS = new Set([
  "accounts.google.com",
  "accounts.youtube.com",
  "consent.google.com",
  "myaccount.google.com"
]);
const YOUTUBE_AD_COSMETIC_FILTER = `
  ytd-display-ad-renderer,
  ytd-in-feed-ad-layout-renderer,
  ytd-promoted-sparkles-web-renderer,
  ytd-banner-promo-renderer,
  ytd-ad-slot-renderer,
  ytd-companion-slot-renderer,
  #player-ads,
  #masthead-ad,
  #ad-container,
  .ytp-ad-overlay-container,
  .ytp-ad-text-overlay,
  .ytp-ad-player-overlay,
  .ytp-ad-module {
    display: none !important;
  }
`;
const YOUTUBE_AD_SCRIPTLET = `
(() => {
  if (window.__bockisYoutubeAdScriptlet) return;
  window.__bockisYoutubeAdScriptlet = true;
  const selectors = [
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-ad-skip-ad-slot",
    "button.ytp-ad-skip-button"
  ];
  const skipAds = () => {
    for (const selector of selectors) {
      const button = document.querySelector(selector);
      if (button && typeof button.click === "function") {
        button.click();
        return;
      }
    }
  };
  skipAds();
  new MutationObserver(skipAds).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style"]
  });
  window.setInterval(skipAds, 1000);
})();
`;

function isAllowedUrl(value, paneId = "") {
  try {
    const url = new URL(value);
    if (url.protocol === "about:" && url.href === "about:blank") return true;
    if (url.protocol !== "https:") return false;
    const hosts = paneId === "youtube"
      ? new Set([...BASE_ALLOWED_HOSTS, ...YOUTUBE_AUTH_HOSTS])
      : BASE_ALLOWED_HOSTS;
    return [...hosts].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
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
  if (!isAllowedUrl(url, id)) throw new Error("Web-Pane-Adresse nicht freigegeben");
  const view = new WebContentsView({
    webPreferences: {
      partition: PARTITIONS[id],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  const key = paneKey(win, id);
  const state = { win, id, view, visible: false, instance: "" };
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
  const notify = (type, extra = {}) => {
    if (!win.isDestroyed()) win.webContents.send("web-pane-event", { id, type, url: view.webContents.getURL(), ...extra });
  };
  view.webContents.on("did-start-loading", () => notify("loading"));
  view.webContents.on("did-stop-loading", () => notify("ready"));
  if (id === "youtube") {
    view.webContents.on("did-finish-load", () => {
      view.webContents.insertCSS(YOUTUBE_AD_COSMETIC_FILTER)
        .catch(error => console.warn("YouTube-Cosmetic-Filter konnte nicht angewendet werden:", error.message));
      view.webContents.executeJavaScript(YOUTUBE_AD_SCRIPTLET, true)
        .catch(error => console.warn("YouTube-Ad-Scriptlet konnte nicht angewendet werden:", error.message));
    });
  }
  view.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (isMainFrame) notify("failed", { errorCode, errorDescription, url: validatedURL });
  });
  view.webContents.setWindowOpenHandler(({ url: target }) => {
    if (isAllowedUrl(target, id)) {
      view.webContents.loadURL(target).catch(error => notify("failed", { errorDescription: error.message }));
    }
    return { action: "deny" };
  });
  view.webContents.on("will-navigate", (event, target) => {
    if (!isAllowedUrl(target, id)) event.preventDefault();
  });
  view.webContents.loadURL(url).catch(error => notify("failed", { errorDescription: error.message }));
  return state;
}

function getPane(win, id, url) {
  const key = paneKey(win, id);
  return PANES.get(key) || createPane(win, id, url);
}

function setPane(state, bounds, visible) {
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
  for (const state of [...PANES.values()]) {
    if (state.win === win) destroyPane(state);
  }
}

function register({ ipcMain, requireTrustedWindow, shell, mediaBlocklist }) {
  ipcMain.handle("web-pane-sync", (event, payload) => {
    const win = requireTrustedWindow(event);
    if (!payload || typeof payload.id !== "string" || typeof payload.url !== "string" ||
        typeof payload.instance !== "string" || !payload.instance) {
      throw new Error("Ungültige Web-Pane-Anforderung");
    }
    const state = getPane(win, payload.id, payload.url);
    if (payload.id === "youtube") mediaBlocklist?.install(state.view.webContents.session);
    state.instance = payload.instance;
    setPane(state, payload.bounds, payload.visible);
    return true;
  });
  ipcMain.handle("web-pane-dispose", (event, payload) => {
    const win = requireTrustedWindow(event);
    const state = PANES.get(paneKey(win, payload?.id));
    if (!state || state.instance !== payload?.instance) return false;
    destroyPane(state);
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
      if (!isAllowedUrl(payload.url, payload.id)) throw new Error("Web-Pane-Adresse nicht freigegeben");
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
  ipcMain.handle("media-blocklist-status", event => {
    requireTrustedWindow(event);
    return mediaBlocklist?.status?.() || { enabled: false };
  });
  ipcMain.handle("media-blocklist-update", async event => {
    requireTrustedWindow(event);
    if (!mediaBlocklist) throw new Error("Media-Blockliste ist nicht verfügbar");
    return mediaBlocklist.update();
  });
  return { removeWindow };
}

function resetForTests() {
  for (const state of [...PANES.values()]) destroyPane(state);
}

module.exports = {
  PARTITIONS,
  YOUTUBE_AD_COSMETIC_FILTER,
  YOUTUBE_AD_SCRIPTLET,
  isAllowedUrl,
  assertBounds,
  register,
  resetForTests
};
