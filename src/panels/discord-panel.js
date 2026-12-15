(function (root) {
  "use strict";

  const DISCORD_ORIGINS = new Set([
    "https://discord.com",
    "https://discordapp.com"
  ]);

  function isAllowedUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" &&
        (DISCORD_ORIGINS.has(url.origin) || url.hostname.endsWith(".discord.com") || url.hostname.endsWith(".discordapp.com"));
    } catch {
      return false;
    }
  }

  const t = key => root.edexI18n.t("discord." + key);

  function bodyHtml() {
    return `<div class="discord-panel">
      <div class="discord-toolbar" role="toolbar" aria-label="${t("toolbar")}">
        <button type="button" data-discord-reload>${t("reload")}</button>
        <button type="button" data-discord-open>${t("open")}</button>
        <span data-discord-status role="status">${t("loading")}</span>
      </div>
      <div class="discord-frame">
        <div data-web-pane="discord" role="application" aria-label="${t("title")}"></div>
      </div>
    </div>`;
  }

  function bind(card) {
    const host = card?.querySelector(".discord-panel");
    const pane = host?.querySelector("[data-web-pane='discord']");
    if (!host || !pane || host.dataset.bound) return;
    host.dataset.bound = "true";
    const status = host.querySelector("[data-discord-status]");
    const setStatus = key => { status.textContent = t(key); };

    const sync = () => {
      if (!pane.isConnected) return;
      const rect = pane.getBoundingClientRect();
      const request = root.edex?.webPaneSync?.("discord", "https://discord.com/app", {
        x: rect.left, y: rect.top, width: rect.width, height: rect.height
      }, !host.closest(".minimized") && !host.hidden);
      request?.then?.(() => setStatus("ready")).catch?.(() => setStatus("failed"));
    };
    const observer = new ResizeObserver(sync);
    observer.observe(pane);
    window.addEventListener("resize", sync);
    const heartbeat = setInterval(() => {
      if (!pane.isConnected) {
        clearInterval(heartbeat);
        observer.disconnect();
        return;
      }
      sync();
    }, 250);
    sync();
    host.querySelector("[data-discord-reload]").onclick = () => {
      setStatus("loading");
      root.edex?.webPaneCommand?.("discord", "reload").catch(() => setStatus("failed"));
    };
    host.querySelector("[data-discord-open]").onclick = () => {
      root.edex?.webPaneCommand?.("discord", "open-external").catch(() => setStatus("failed"));
    };
    pane.addEventListener("web-pane-ready", () => setStatus("ready"));
    setStatus("loading");
  }

  const api = { bind, bodyHtml, isAllowedUrl };
  if (typeof module === "object") module.exports = api;
  else root.discordPanel = api;
})(globalThis);
