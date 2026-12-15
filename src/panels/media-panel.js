(function (root) {
  "use strict";
  function videoId(value) {
    const input = value.trim();
    const valid = id => /^[\w-]{11}$/.test(id || "") ? id : null;
    if (valid(input)) return input;
    try {
      const url = new URL(input);
      if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
      if (url.hostname === "youtu.be") return valid(url.pathname.slice(1));
      if (!["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com","www.youtube-nocookie.com"].includes(url.hostname)) return null;
      if (url.pathname === "/watch") return valid(url.searchParams.get("v"));
      return valid(url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)\/?$/)?.[1]);
    } catch { return null; }
  }

  const t = key => root.edexI18n.t("media." + key);
  let bindSequence = 0;
  function bodyHtml() {
    return `<div class="media-center">
      <form class="media-tools">
        <input type="text" autocomplete="off" maxlength="2048" placeholder="${t("hint")}" aria-label="${t("hint")}">
        <button type="submit">${t("load")}</button>
        <button type="button" data-search>${t("search")}</button>
        <button type="button" data-stop disabled>${t("stop")}</button>
      </form>
      <div class="media-mode-tools" role="tablist" aria-label="Media">
        <button type="button" data-media-mode="youtube" aria-selected="true">${t("youtube")}</button>
        <button type="button" data-media-mode="link" aria-selected="false">${t("linkPlayer")}</button>
        <button type="button" data-youtube-nav="subscriptions">${t("subscriptions")}</button>
        <button type="button" data-youtube-nav="library">${t("library")}</button>
        <button type="button" data-blocklist-update>${t("blocklistCheck")}</button>
        <span data-blocklist-status role="status"></span>
      </div>
      <div class="media-web-pane" data-web-pane="youtube" role="application" aria-label="YouTube"></div>
      <div class="media-player"><p>${t("notice")}</p></div>
      <div role="status" data-info></div>
      <details class="media-mixer">
        <summary>Windows · ${t("mixer")}</summary>
        <button type="button" data-refresh>${t("refresh")}</button>
        <div data-sessions></div>
      </details>
      <details class="media-server-connection">
        <summary>Media-Server</summary>
        <form data-media-server-form>
          <input type="url" data-media-server-url placeholder="https://media.example/api" maxlength="2048">
          <button type="submit">Verbinden</button>
        </form>
        <span data-media-server-status>Nicht verbunden</span>
      </details>
    </div>`;
  }

  function bind(card) {
    const host = card?.querySelector(".media-center");
    if (!host || host.dataset.bound) return;
    host.dataset.bound = "true";
    const get = selector => host.querySelector(selector);
    const input = get("input");
    const player = get(".media-player");
    const youtubePane = get("[data-web-pane='youtube']");
    const instance = "youtube-" + (++bindSequence);
    const info = get("[data-info]");
    const stop = get("[data-stop]");
    const mixer = get("details");
    const sessions = get("[data-sessions]");
    const refresh = get("[data-refresh]");
    const blocklistUpdate = get("[data-blocklist-update]");
    const blocklistStatus = get("[data-blocklist-status]");
    const setMode = mode => {
      const youtube = mode === "youtube";
      youtubePane.hidden = !youtube;
      player.hidden = youtube;
      host.querySelectorAll("[data-media-mode]").forEach(button => {
        button.setAttribute("aria-selected", String(button.dataset.mediaMode === mode));
      });
      syncYoutube();
    };
    const showBlocklistStatus = data => {
      if (!blocklistStatus) return;
      if (data?.updating) blocklistStatus.textContent = t("blocklistChecking");
      else if (data?.updatedAt) blocklistStatus.textContent = t("blocklistReady") + " · " + data.ruleCount;
      else blocklistStatus.textContent = t("blocklistBundled");
    };
    Promise.resolve(root.edex?.mediaBlocklistStatus?.()).then(showBlocklistStatus).catch(() => {
      if (blocklistStatus) blocklistStatus.textContent = t("blocklistUnavailable");
    });
    blocklistUpdate.onclick = async () => {
      blocklistUpdate.disabled = true;
      showBlocklistStatus({ updating: true });
      try {
        showBlocklistStatus(await root.edex?.mediaBlocklistUpdate?.());
      } catch {
        if (blocklistStatus) blocklistStatus.textContent = t("blocklistFailed");
      } finally {
        blocklistUpdate.disabled = false;
      }
    };
    host.querySelectorAll("[data-media-mode]").forEach(button => {
      button.onclick = () => setMode(button.dataset.mediaMode);
    });
    const syncYoutube = () => {
      if (!youtubePane.isConnected) return;
      const rect = youtubePane.getBoundingClientRect();
      const modalOpen = [...document.querySelectorAll(".modal_popup, dialog[open]")].some(modal => {
        const style = getComputedStyle(modal);
        return !modal.hidden && style.display !== "none" && style.visibility !== "hidden";
      });
      const visible = rect.width >= 1 && rect.height >= 1
        && !modalOpen
        && !host.closest(".minimized")
        && !host.hidden
        && !youtubePane.hidden;
      root.edex?.webPaneSync?.("youtube", "https://www.youtube.com/tv", {
        x: rect.left, y: rect.top, width: rect.width, height: rect.height
      }, visible, instance);
    };
    const youtubeObserver = new ResizeObserver(syncYoutube);
    youtubeObserver.observe(youtubePane);
    const onResize = syncYoutube;
    window.addEventListener("resize", onResize);
    const dispose = () => {
      window.removeEventListener("resize", onResize);
      youtubeObserver.disconnect();
      root.edex?.webPaneDispose?.("youtube", instance);
    };
    const lifecycleObserver = new MutationObserver(() => {
      if (!youtubePane.isConnected) {
        dispose();
        lifecycleObserver.disconnect();
      } else {
        syncYoutube();
      }
    });
    lifecycleObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "class", "style"]
    });
    syncYoutube();
    get("form").onsubmit = event => {
      event.preventDefault();
      setMode("link");
      const id = videoId(input.value);
      if (!id) { info.textContent = t("invalid"); return; }
      const frame = document.createElement("iframe");
      frame.title = "YouTube";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?playsinline=1&controls=1";
      info.textContent = "";
      player.replaceChildren(frame);
      stop.disabled = false;
    };
    stop.onclick = () => {
      const note = document.createElement("p");
      note.textContent = t("notice");
      player.replaceChildren(note);
      info.textContent = "";
      stop.disabled = true;
    };
    get("[data-search]").onclick = async () => {
      const query = input.value.trim();
      if (!query || query.length > 200) { info.textContent = t("query"); return; }
      try {
        setMode("youtube");
        const url = "https://www.youtube.com/results?search_query=" + encodeURIComponent(query);
        await root.edex?.webPaneCommand?.("youtube", "navigate", url);
        info.textContent = "";
      }
      catch { info.textContent = t("error"); }
    };

    async function update(command, focus) {
      if (!mixer.open || refresh.disabled || !host.isConnected) return;
      refresh.disabled = true;
      sessions.inert = true;
      let nextFocus;
      try {
        const rows = await root.edex.mediaMixer(command);
        if (!host.isConnected || !mixer.open) return;
        sessions.replaceChildren();
        if (!rows.length) sessions.textContent = t("empty");
        for (const { id, name, pid, volume, mute, peak } of rows) {
          const row = document.createElement("div");
          const title = document.createElement("span");
          const slider = document.createElement("input");
          const level = document.createElement("output");
          const meter = document.createElement("progress");
          const button = document.createElement("button");
          title.textContent = name;
          title.title = name + " · PID " + pid;
          slider.type = "range";
          slider.min = "0";
          slider.max = "100";
          slider.value = volume;
          slider.setAttribute("aria-label", t("volume") + " · " + name);
          slider.oninput = () => { level.value = slider.value + "%"; };
          meter.max = 1;
          meter.value = Math.max(0, Math.min(1, Number(peak) || 0));
          meter.className = "media-mini-meter";
          slider.oninput();
          slider.onchange = () => update({ id, action:"volume", value:Number(slider.value) }, slider);
          button.type = "button";
          button.textContent = t(mute ? "unmute" : "mute");
          button.setAttribute("aria-label", button.textContent + " · " + name);
          button.onclick = () => update({ id, action:"mute", value:!mute }, button);
          row.append(title, meter, slider, level, button);
          sessions.append(row);
          if (focus && command.id === id) nextFocus = command.action === "mute" ? button : slider;
        }
      } catch { sessions.textContent = t("error"); }
      finally {
        refresh.disabled = false;
        sessions.inert = false;
        if (document.activeElement === document.body) nextFocus?.focus({preventScroll:true});
      }
    }
    host.querySelectorAll("[data-youtube-nav]").forEach(button => {
      button.onclick = async () => {
        setMode("youtube");
        const path = button.dataset.youtubeNav === "subscriptions"
          ? "/feed/subscriptions"
          : "/feed/library";
        try {
          await root.edex?.webPaneCommand?.("youtube", "navigate", "https://www.youtube.com" + path);
          info.textContent = "";
        } catch { info.textContent = t("error"); }
      };
    });
    root.edex?.onWebPaneEvent?.(event => {
      if (event?.id !== "youtube") return;
      info.textContent = event.type === "loading" ? t("loading")
        : event.type === "ready" ? t("ready")
          : event.type === "failed" ? t("failed") : info.textContent;
    });
    setMode("youtube");
    refresh.onclick = () => update();
    mixer.ontoggle = () => { if (mixer.open) update(); };
    const serverForm = get("[data-media-server-form]");
    const serverUrl = get("[data-media-server-url]");
    const serverStatus = get("[data-media-server-status]");
    serverUrl.value = localStorage.getItem("bockis.mediaServer.url") || "";
    serverForm.onsubmit = event => {
      event.preventDefault();
      const value = serverUrl.value.trim();
      try { new URL(value); } catch { serverStatus.textContent = "Ungültige Server-URL"; return; }
      localStorage.setItem("bockis.mediaServer.url", value);
      serverStatus.textContent = "Server-Session gespeichert";
    };
  }

  const api = { bind, bodyHtml, videoId };
  if (typeof module === "object") module.exports = api;
  else root.mediaPanel = api;
})(globalThis);
