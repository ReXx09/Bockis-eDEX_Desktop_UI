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
        <button type="button" data-discord-login>${t("login")}</button>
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
    const instance = "discord-" + (++bindSequence);
    const status = host.querySelector("[data-discord-status]");
    const setStatus = key => { status.textContent = t(key); };

    const sync = () => {
      if (!pane.isConnected) return;
      const rect = pane.getBoundingClientRect();
      const modalOpen = [...document.querySelectorAll(".modal_popup")].some(modal => {
        const style = getComputedStyle(modal);
        return !modal.hidden && style.display !== "none" && style.visibility !== "hidden";
      });
      const visible = rect.width >= 1 && rect.height >= 1
        && !modalOpen
        && !host.closest(".minimized")
        && !host.hidden;
      root.edex?.webPaneSync?.("discord", discordUrl, {
        x: rect.left, y: rect.top, width: rect.width, height: rect.height
      }, visible, instance);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(pane);
    const onResize = sync;
    window.addEventListener("resize", onResize);
    const dispose = () => {
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      root.edex?.webPaneDispose?.("discord", instance);
    };
    const lifecycleObserver = new MutationObserver(() => {
      if (!pane.isConnected) {
        dispose();
        lifecycleObserver.disconnect();
      } else {
        sync();
      }
    });
    lifecycleObserver.observe(document.body, { childList: true, subtree: true });
    root.edex?.onWebPaneEvent?.(event => {
      if (event?.id !== "discord") return;
      setStatus(event.type === "loading" ? "loading" : event.type === "ready" ? "ready" : "failed");
    });
    sync();
    host.querySelector("[data-discord-reload]").onclick = () => {
      setStatus("loading");
      root.edex?.webPaneCommand?.("discord", "reload").catch(() => setStatus("failed"));
    };
    host.querySelector("[data-discord-login]").onclick = () => {
      setStatus("loading");
      discordUrl = "https://discord.com/login";
      root.edex?.webPaneCommand?.("discord", "navigate", "https://discord.com/login")
        .catch(() => setStatus("failed"));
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
