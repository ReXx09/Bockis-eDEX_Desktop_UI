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
        <button type="button" data-media-mode="browser" aria-selected="false">Browser</button>
        <button type="button" data-media-mode="link" aria-selected="false">${t("linkPlayer")}</button>
        <button type="button" data-media-mode="navidrome" aria-selected="false">Navidrome</button>
        <button type="button" data-media-focus hidden disabled>${root.edexI18n.t("brave.focus")}</button>
        <button type="button" data-youtube-reload>YouTube · ${t("refresh")}</button>
        <button type="button" data-youtube-nav="subscriptions">${t("subscriptions")}</button>
        <button type="button" data-youtube-nav="library">${t("library")}</button>
        <button type="button" data-blocklist-update>${t("blocklistCheck")}</button>
        <span data-blocklist-status role="status"></span>
      </div>
      <div class="media-web-pane" data-web-pane="youtube" role="application" aria-label="YouTube"></div>
      <div class="media-browser-pane" data-media-browser role="application" aria-label="Browser"></div>
      <div class="media-player"><p>${t("notice")}</p></div>
      ${root.edexNavidrome.html()}
      <div role="status" data-info></div>
      <details class="media-mixer">
        <summary>Windows · ${t("mixer")}</summary>
        <button type="button" data-refresh>${t("refresh")}</button>
        <div data-sessions></div>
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
    const browserPane = get("[data-media-browser]");
    const instance = "youtube-" + (root.crypto?.randomUUID?.() || ++bindSequence);
    let browserHwnd = "";
    let browserLaunchPromise = null;
    let browserObserver;
    let browserSyncing = null;
    let browserSyncDirty = false;
    let browserLastSync = "";
    const closeEmbeddedBrowser = async hwnd => {
      try {
        if (browserSyncing) await browserSyncing;
        const result = await root.edex?.embedClose?.({ hwnd });
        if (!result?.ok) throw new Error("Native browser window could not be closed.");
      } catch (error) {
        console.error("Media-Center-Browser konnte nicht geschlossen werden:", error);
      }
    };
    const info = get("[data-info]");
    const stop = get("[data-stop]");
    const browserFocus = get("[data-media-focus]");
    browserFocus.onclick = async () => {
      if (!browserHwnd || browserPane.hidden) return;
      const result = await root.edex.embedFocus({ hwnd: browserHwnd }).catch(() => null);
      if (!result?.ok && !browserPane.hidden) info.textContent = root.edexI18n.t("brave.focusFailed");
    };
    const nav = root.edexNavidrome.bind(get(".navidrome"), instance, () => {
      if (!stop.disabled) stop.click();
      root.edex.webPaneCommand("youtube","pause").catch(() => {});
    });
    const mixer = get("details.media-mixer");
    const sessions = get("[data-sessions]");
    const refresh = get("[data-refresh]");
    const blocklistUpdate = get("[data-blocklist-update]");
    const blocklistStatus = get("[data-blocklist-status]");
    const setMode = mode => {
      const youtube = mode === "youtube";
      youtubePane.hidden = !youtube;
      browserPane.hidden = mode !== "browser";
      browserFocus.hidden = browserPane.hidden;
      player.hidden = mode !== "link";
      nav.show(mode === "navidrome");
      get(".media-tools").hidden = mode === "navidrome";
      info.hidden = mode === "navidrome";
      for (const tool of host.querySelectorAll("[data-youtube-nav],[data-youtube-reload],[data-blocklist-update],[data-blocklist-status]")) {
        tool.hidden = mode === "navidrome" || mode === "browser";
      }
      host.querySelectorAll("[data-media-mode]").forEach(button => {
        button.setAttribute("aria-selected", String(button.dataset.mediaMode === mode));
      });
      syncYoutube();
      syncBrowser();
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
    get("[data-youtube-reload]").onclick = async () => {
      setMode("youtube");
      syncYoutube(true);
      try { await root.edex.webPaneCommand("youtube", "reload"); }
      catch { info.textContent = t("failed"); }
    };
    const syncYoutube = root.edexSurfaces.bindWeb(youtubePane, "youtube", "https://www.youtube.com/", instance,
      () => { info.textContent = t("failed"); }, () => {
        if (browserHwnd) void closeEmbeddedBrowser(browserHwnd);
        browserHwnd = "";
        browserObserver.disconnect();
        unsubscribe?.();
        nav.dispose();
      });
    const syncBrowser = () => {
      if (!browserPane.isConnected) return;
      const rect = browserPane.getBoundingClientRect();
      const coverage = {};
      const clip = root.edexSurfaces.measure(browserPane, coverage);
      const visible = !!clip && rect.width >= 1 && rect.height >= 1 && !browserPane.hidden
        && !host.closest(".minimized") && !host.hidden
        && !document.querySelector(".modal_popup");
      const geometry = visible ? JSON.stringify([rect.left, rect.top, rect.width, rect.height])
        : coverage.covered ? "covered" : "hidden";
      if (browserSyncing) {
        browserSyncDirty = true;
        return;
      }
      if (geometry === browserLastSync) return;
      browserLastSync = geometry;
      if (browserHwnd) {
        // One native operation per transition. Coalesce changes while Windows
        // is moving the child and always remeasure the latest selected tab.
        browserFocus.disabled = true;
        const hwnd = browserHwnd;
        browserSyncing = root.edex.embedBounds({
          hwnd, scope: "media", visible,
          bounds: visible ? { x: rect.left, y: rect.top, w: rect.width, h: rect.height } : null
        }).catch(() => null).then(result => {
          if (!result?.ok && browserHwnd === hwnd) {
            const failedHwnd = browserHwnd;
            browserHwnd = "";
            browserPane.classList.remove("is-active");
            browserLastSync = "";
            if (failedHwnd) void closeEmbeddedBrowser(failedHwnd);
          }
          browserFocus.disabled = !visible || !result?.ok || !browserHwnd;
          browserSyncing = null;
          if (browserSyncDirty) {
            browserSyncDirty = false;
            syncBrowser();
          }
        });
      } else if (visible && !browserLaunchPromise) {
        browserLaunchPromise = root.edex?.browserLaunch?.({
          scope: "media",
          url: "https://www.youtube.com/tv",
          bounds: { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
        }).then(async result => {
          if (!result?.ok || !result.hwnd) {
            throw new Error(result?.message || "Browser konnte nicht im Media Center gestartet werden.");
          }
          if (!browserPane.isConnected) {
            await closeEmbeddedBrowser(String(result.hwnd));
            return;
          }
          browserHwnd = String(result.hwnd);
          browserPane.classList.add("is-active");
          browserLastSync = "";
          syncBrowser();
        }).catch(error => {
          info.textContent = error.message || t("error");
        }).finally(() => { browserLaunchPromise = null; });
      }
    };
    browserObserver = new ResizeObserver(syncBrowser);
    browserObserver.observe(browserPane);
    root.edexSurfaces.watch(browserPane, syncBrowser, () => {
      browserObserver.disconnect();
      const current = browserHwnd;
      browserHwnd = "";
      browserLastSync = "";
      if (current) void closeEmbeddedBrowser(current);
    });
    get("form").onsubmit = event => {
      event.preventDefault();
      const id = videoId(input.value);
      if (!id) { info.textContent = t("invalid"); return; }
      setMode("link");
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
    const unsubscribe = root.edex?.onWebPaneEvent?.(event => {
      if (event?.id !== "youtube") return;
      info.textContent = event.type === "loading" ? t("loading")
        : event.type === "ready" ? t("ready")
          : event.type === "failed" ? t("failed") : info.textContent;
    });
    setMode("youtube");
    refresh.onclick = () => update();
    mixer.ontoggle = () => { if (mixer.open) update(); };
  }

  const api = { bind, bodyHtml, videoId };
  if (typeof module === "object") module.exports = api;
  else root.mediaPanel = api;
})(globalThis);
