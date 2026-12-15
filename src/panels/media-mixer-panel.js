(function (root) {
  "use strict";
  const t = key => root.edexI18n.t("mediaMixer." + key);
  let sequence = 0;

  function bodyHtml() {
    return `<div class="media-mixer-panel">
      <div class="media-mixer-toolbar">
        <button type="button" data-mixer-refresh>${t("refresh")}</button>
        <button type="button" data-mixer-play disabled>${t("play")}</button>
        <button type="button" data-mixer-pause disabled>${t("pause")}</button>
        <button type="button" data-mixer-previous disabled>${t("previous")}</button>
        <button type="button" data-mixer-next disabled>${t("next")}</button>
        <span data-mixer-status role="status">${t("loading")}</span>
      </div>
      <div class="media-mixer-now-playing">
        <div class="media-mixer-cover" data-mixer-cover aria-hidden="true"></div>
        <div><strong data-mixer-title>${t("noTrack")}</strong><span data-mixer-artist>${t("noArtist")}</span><small data-mixer-album></small>
          <input type="range" min="0" max="0" step="1" value="0" data-mixer-seek aria-label="${t("position")}" disabled>
        </div>
      </div>
      <div class="media-mixer-spectrum" data-mixer-spectrum aria-label="${t("spectrum")}"></div>
      <div class="media-mixer-channels" data-mixer-channels></div>
      <details class="media-server-connection">
        <summary>${t("serverConnection")}</summary>
        <form data-mixer-server-form>
          <input type="url" data-mixer-server-url placeholder="https://media.example/api" maxlength="2048">
          <button type="submit">${t("connect")}</button>
        </form>
        <span data-mixer-server-status>${t("serverDisconnected")}</span>
      </details>
    </div>`;
  }

  function bind(card) {
    const host = card?.querySelector(".media-mixer-panel");
    if (!host || host.dataset.bound) return;
    host.dataset.bound = "true";
    const channels = host.querySelector("[data-mixer-channels]");
    const spectrum = host.querySelector("[data-mixer-spectrum]");
    const status = host.querySelector("[data-mixer-status]");
    const nowPlayingStatus = host.querySelector("[data-mixer-title]");
    const nowPlayingArtist = host.querySelector("[data-mixer-artist]");
    const nowPlayingAlbum = host.querySelector("[data-mixer-album]");
    const nowPlayingSeek = host.querySelector("[data-mixer-seek]");
    const nowPlayingControls = {
      play: host.querySelector("[data-mixer-play]"),
      pause: host.querySelector("[data-mixer-pause]"),
      previous: host.querySelector("[data-mixer-previous]"),
      next: host.querySelector("[data-mixer-next]")
    };
    const serverStatus = host.querySelector("[data-mixer-server-status]");
    const refresh = host.querySelector("[data-mixer-refresh]");
    const instance = "media-mixer-" + (++sequence);
    let active = true;
    let timer;
    let loading = false;
    let actionBusy = false;
    let hasLoaded = false;
    const savedUrl = localStorage.getItem("bockis.mediaServer.url") || "";
    host.querySelector("[data-mixer-server-url]").value = savedUrl;

    const render = rows => {
      channels.replaceChildren();
      for (const row of rows) {
        const channel = document.createElement("article");
        channel.className = "media-mixer-channel";
        const peak = Math.max(0, Math.min(1, Number(row.peak) || 0));
        channel.innerHTML = `<header><strong></strong><small></small></header>
          <div class="media-mixer-meter"><i style="height:${Math.round(peak * 100)}%"></i></div>
          <label>${t("volume")} <input type="range" min="0" max="100" value="${row.volume}"></label>
          <button type="button" data-mute>${row.mute ? t("unmute") : t("mute")}</button>`;
        channel.querySelector("strong").textContent = row.name;
        channel.querySelector("small").textContent = row.pid ? "PID " + row.pid : t("system");
        const slider = channel.querySelector("input");
        slider.onchange = () => root.edex.mediaMixer({ id: row.id, action: "volume", value: Number(slider.value) }).then(load).catch(() => {
          status.textContent = t("error");
        });
        channel.querySelector("[data-mute]").onclick = () => root.edex.mediaMixer({ id: row.id, action: "mute", value: !row.mute }).then(load).catch(() => {
          status.textContent = t("error");
        });
        channels.append(channel);
      }
    };
    const renderSpectrum = values => {
      spectrum.replaceChildren();
      for (const value of values) {
        const bar = document.createElement("i");
        bar.style.height = Math.round(Math.max(0, Math.min(1, Number(value) || 0)) * 100) + "%";
        spectrum.append(bar);
      }
    };
    const renderNowPlaying = reading => {
      const session = reading?.session;
      nowPlayingStatus.textContent = session?.title || t("noTrack");
      nowPlayingArtist.textContent = session?.artist || t("noArtist");
      nowPlayingAlbum.textContent = session?.album || "";
      const start = Number(session?.start) || 0;
      const end = Number(session?.end) || 0;
      const position = Math.max(start, Math.min(end, Number(session?.position) || start));
      nowPlayingSeek.min = String(start);
      nowPlayingSeek.max = String(Math.max(start, end));
      nowPlayingSeek.value = String(position);
      nowPlayingSeek.disabled = !session?.seek || end <= start;
      nowPlayingControls.play.disabled = !session?.playPause;
      nowPlayingControls.pause.disabled = !session?.playPause;
      nowPlayingControls.previous.disabled = !session?.previous;
      nowPlayingControls.next.disabled = !session?.next;
    };
    const setControlsDisabled = disabled => {
      for (const control of Object.values(nowPlayingControls)) control.disabled = disabled || control.disabled;
    };
    const runNowPlayingAction = async action => {
      if (actionBusy || !active) return;
      actionBusy = true;
      setControlsDisabled(true);
      status.textContent = t("loading");
      try {
        await root.edex.mediaNowPlayingControl(action);
        await load();
      } catch {
        status.textContent = t("error");
      } finally {
        actionBusy = false;
        if (active) await load({ silent: true });
      }
    };
    const load = async ({ silent = false } = {}) => {
      if (!active || loading) return;
      loading = true;
      refresh.disabled = true;
      if (!silent) status.textContent = t("loading");
      try {
        render(await root.edex.mediaMixer());
        renderNowPlaying(await root.edex.mediaNowPlaying());
        try { renderSpectrum(await root.edex.mediaSpectrum()); } catch { renderSpectrum([]); }
        status.textContent = t("ready");
        hasLoaded = true;
      } catch {
        if (!silent || !hasLoaded) status.textContent = t("error");
      } finally {
        loading = false;
        refresh.disabled = false;
      }
    };
    const form = host.querySelector("[data-mixer-server-form]");
    form.onsubmit = event => {
      event.preventDefault();
      const url = host.querySelector("[data-mixer-server-url]").value.trim();
      try { new URL(url); } catch { serverStatus.textContent = t("serverInvalid"); return; }
      localStorage.setItem("bockis.mediaServer.url", url);
      serverStatus.textContent = t("serverConnected");
    };
    refresh.onclick = load;
    nowPlayingControls.play.onclick = () => runNowPlayingAction("playPause");
    nowPlayingControls.pause.onclick = () => runNowPlayingAction("playPause");
    nowPlayingControls.previous.onclick = () => runNowPlayingAction("previous");
    nowPlayingControls.next.onclick = () => runNowPlayingAction("next");
    nowPlayingSeek.onchange = () => runNowPlayingAction("seek:" + nowPlayingSeek.value);
    load();
    timer = setInterval(() => load({ silent: true }), 1500);
    const observer = new MutationObserver(() => {
      if (!host.isConnected) {
        active = false;
        clearInterval(timer);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  const api = { bind, bodyHtml };
  if (typeof module === "object") module.exports = api;
  else root.mediaMixerPanel = api;
})(globalThis);
