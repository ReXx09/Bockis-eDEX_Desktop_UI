"use strict";

const { Menu, View, WebContentsView, clipboard } = require("electron");

const PARTITIONS = {
  discord: "persist:bockis-discord",
  youtube: "persist:bockis-youtube"
};
const PANES = new Map();
// Permissions are scoped to one live webContents, never to the shared login partition.
const discordAccess = new WeakMap();
function allowsDiscordMedia(access, topUrl, permission, details, types) {
  if (!access || permission !== "media" || details?.isMainFrame !== true ||
      !Array.isArray(types) || !types.length) return false;
  try {
    if (new URL(topUrl).origin !== "https://discord.com" ||
        new URL(details.requestingUrl).origin !== "https://discord.com") return false;
  } catch { return false; }
  return types.every(type => (type === "audio" || type === "video") && access[type] === true);
}

function configurePermissions(session) {
  session.setPermissionCheckHandler((contents, permission, origin, details) => {
    if (origin !== "https://discord.com" && origin !== "https://discord.com/") return false;
    return allowsDiscordMedia(discordAccess.get(contents), contents?.getURL(), permission,
      details, [details?.mediaType]);
  });
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(allowsDiscordMedia(discordAccess.get(contents), contents?.getURL(), permission,
      details, details?.mediaTypes));
  });
}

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
  #masthead-ad {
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
    "button.ytp-ad-skip-button"
  ];
  const skipAds = () => {
    for (const selector of selectors) {
      const button = document.querySelector(selector);
      if (button && !button.disabled && button.getClientRects().length && typeof button.click === "function") {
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

function assertBounds(bounds, zoom = 1) {
  if (!bounds || !Number.isFinite(bounds.x) || !Number.isFinite(bounds.y) ||
      !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height) ||
      bounds.width < 1 || bounds.height < 1) {
    throw new Error("Ungültige Web-Pane-Grenzen");
  }
  return {
    x: Math.max(0, Math.round(bounds.x * zoom)),
    y: Math.max(0, Math.round(bounds.y * zoom)),
    width: Math.max(1, Math.round(bounds.width * zoom)),
    height: Math.max(1, Math.round(bounds.height * zoom))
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
  const container = new View();
  container.setVisible(false);
  container.addChildView(view);
  const state = { win, id, view, container, visible: false, instance: "" };
  PANES.set(key, state);
  win.contentView.addChildView(container);
  if (!CONFIGURED_SESSIONS.has(view.webContents.session)) {
    configurePermissions(view.webContents.session);
    CONFIGURED_SESSIONS.add(view.webContents.session);
  }
  const userAgent = view.webContents.getUserAgent().replace(/\sElectron\/[^\s]+/i, "");
  view.webContents.setUserAgent(userAgent);
  view.webContents.setAudioMuted(false);
  view.webContents.on("context-menu", (_event, params) => {
    const editable = params?.isEditable === true;
    const hasSelection = typeof params?.selectionText === "string" && params.selectionText.length > 0;
    if (!editable && !hasSelection) return;
    const template = [];
    if (editable) {
      template.push(
        { role: "undo", enabled: Boolean(params.editFlags?.canUndo) },
        { role: "redo", enabled: Boolean(params.editFlags?.canRedo) },
        { type: "separator" },
        { role: "cut", enabled: Boolean(params.editFlags?.canCut) },
        { role: "copy", enabled: Boolean(params.editFlags?.canCopy) },
        // Chromium can report canPaste=false for Discord's contenteditable
        // composer even when the system clipboard contains the copied URL.
        { role: "paste", enabled: Boolean(params.editFlags?.canPaste || clipboard.readText()) },
        { role: "selectAll", enabled: Boolean(params.editFlags?.canSelectAll) }
      );
    } else {
      template.push({ role: "copy", enabled: Boolean(params.editFlags?.canCopy) });
    }
    if (editable) view.webContents.focus();
    Menu.buildFromTemplate(template).popup({ window: win });
  });
  const notify = (type, extra = {}) => {
    if (!win.isDestroyed() && view.webContents && !view.webContents.isDestroyed()) win.webContents.send("web-pane-event", { id, type, url: view.webContents.getURL(), ...extra });
  };
  let failed = false;
  const reportFailure = (errorCode, errorDescription, url) => {
    if (errorCode === -3 || failed || !view.webContents || view.webContents.isDestroyed()) return;
    failed = true;
    notify("failed", { errorCode, errorDescription, url });
  };
  view.webContents.on("did-start-loading", () => { failed = false; notify("loading"); });
  view.webContents.on("did-stop-loading", () => { if (!failed) notify("ready"); });
  if (id === "youtube") {
    view.webContents.on("did-finish-load", () => {
      view.webContents.insertCSS(YOUTUBE_AD_COSMETIC_FILTER)
        .catch(error => console.warn("YouTube-Cosmetic-Filter konnte nicht angewendet werden:", error.message));
      view.webContents.executeJavaScript(YOUTUBE_AD_SCRIPTLET, true)
        .catch(error => console.warn("YouTube-Ad-Scriptlet konnte nicht angewendet werden:", error.message));
    });
  }
  view.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (isMainFrame) reportFailure(errorCode, errorDescription, validatedURL);
  });
  view.webContents.setWindowOpenHandler(({ url: target }) => {
    if (isAllowedUrl(target, id)) {
      view.webContents.loadURL(target).catch(error => reportFailure(error.errno, error.message));
    }
    return { action: "deny" };
  });
  view.webContents.on("will-navigate", (event, target) => {
    if (!isAllowedUrl(target, id)) event.preventDefault();
  });
  view.webContents.loadURL(url).catch(error => reportFailure(error.errno, error.message));
  return state;
}

function getPane(win, id, url) {
  const key = paneKey(win, id);
  return PANES.get(key) || createPane(win, id, url);
}

async function capturePreview(state, instance) {
  const contents = state.view.webContents;
  if (!contents || contents.isDestroyed() || state.capturing) return null;
  state.capturing = true;
  try {
    const image = await contents.capturePage(undefined, { stayHidden: true });
    if (contents.isDestroyed() || state.visible || state.instance !== instance || image.isEmpty()) return null;
    const { width, height } = image.getSize();
    const scale = Math.min(1, 1200 / width, 800 / height);
    const preview = scale < 1 ? image.resize({width:Math.max(1, Math.round(width * scale)), quality:"good"}) : image;
    const bytes = preview.toJPEG(78);
    return bytes.length && bytes.length <= 2048 * 1024
      ? {dataUrl: "data:image/jpeg;base64," + bytes.toString("base64")} : null;
  } catch {
    return null;
  } finally { state.capturing = false; }
}

function setPane(state, bounds, visible) {
  const wasVisible = state.visible;
  state.visible = visible === true;
  if (state.visible) {
    const zoom = state.win.webContents.getZoomFactor();
    const full = assertBounds(bounds, zoom);
    const clip = assertBounds(bounds.clip || bounds, zoom);
    state.container.setBounds(clip);
    state.view.setBounds({...full, x:Math.round(bounds.x * zoom) - clip.x, y:Math.round(bounds.y * zoom) - clip.y});
    state.container.setVisible(true);
    if (!wasVisible) state.view.webContents.focus();
  } else {
    state.container.setVisible(false);
  }
}

function destroyPane(state) {
  discordAccess.delete(state.view.webContents);
  try { state.win.contentView.removeChildView(state.container); } catch {}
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
    let state = getPane(win, payload.id, payload.url);
    if (state.id === "discord" && state.instance && state.instance !== payload.instance) {
      destroyPane(state);
      state = createPane(win, payload.id, payload.url);
    }
    if (payload.id === "youtube") mediaBlocklist?.install(state.view.webContents.session);
    const preview = state.visible && state.instance === payload.instance &&
      payload.visible === false && payload.bounds?.preview === true
      ? capturePreview(state, payload.instance) : null;
    state.instance = payload.instance;
    setPane(state, payload.bounds, payload.visible);
    return preview || true;
  });
  ipcMain.handle("discord-media-access", (event, payload) => {
    const win = requireTrustedWindow(event);
    const state = PANES.get(paneKey(win, "discord"));
    if (!state || state.instance !== payload?.instance || typeof payload.audio !== "boolean" ||
        typeof payload.video !== "boolean") return false;
    const contents = state.view.webContents;
    const previous = discordAccess.get(contents);
    discordAccess.set(contents, {audio:payload.audio, video:payload.video});
    // Revoke active streams too. An existing grant can survive a policy change
    // until the requesting document is actually destroyed.
    if ((previous?.audio && !payload.audio) || (previous?.video && !payload.video)) {
      const current = contents.getURL();
      const bounds = state.container.getBounds();
      const childBounds = state.view.getBounds();
      destroyPane(state);
      const next = createPane(win, "discord", isAllowedUrl(current, "discord") ? current : "https://discord.com/app");
      next.instance = payload.instance;
      discordAccess.set(next.view.webContents, {audio:payload.audio, video:payload.video});
      if (state.visible) {
        next.container.setBounds(bounds);
        next.view.setBounds(childBounds);
        next.container.setVisible(true);
        next.visible = true;
      }
    }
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
    if (state.id === "youtube" && payload.action === "pause") {
      if (state.view.webContents.isCurrentlyAudible()) {
        await state.view.webContents.executeJavaScript('document.querySelectorAll("video,audio").forEach(player => player.pause())');
      }
      return true;
    }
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
  allowsDiscordMedia,
  register,
  resetForTests
};
