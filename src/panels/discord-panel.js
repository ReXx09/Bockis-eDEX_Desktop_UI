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
  let bindSequence = 0;
  let discordUrl = "https://discord.com/app";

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
    const instance = "discord-" + (root.crypto?.randomUUID?.() || ++bindSequence);
    host.discordMedia = {instance, audio:false, video:false};
    const status = host.querySelector("[data-discord-status]");
    const setStatus = key => { status.textContent = t(key); };

    const sync = root.edexSurfaces.bindWeb(pane, "discord", discordUrl, instance,
      () => setStatus("failed"), () => unsubscribe?.());
    const unsubscribe = root.edex?.onWebPaneEvent?.(event => {
      if (event?.id !== "discord") return;
      setStatus(event.type === "loading" ? "loading" : event.type === "ready" ? "ready" : "failed");
    });
    sync();
    host.querySelector("[data-discord-reload]").onclick = () => {
      sync(true);
      setStatus("loading");
      root.edex?.webPaneCommand?.("discord", "reload").catch(() => setStatus("failed"));
    };
    host.querySelector("[data-discord-open]").onclick = () => {
      root.edex?.webPaneCommand?.("discord", "open-external").catch(() => setStatus("failed"));
    };
    setStatus("loading");
  }

  const api = { bind, bodyHtml, isAllowedUrl };
  if (typeof module === "object") module.exports = api;
  else root.discordPanel = api;
})(globalThis);
