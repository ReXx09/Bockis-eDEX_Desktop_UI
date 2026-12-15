(function (root) {
  "use strict";
  const t = key => root.edexI18n.t("mediaMixer." + key);
  let sequence = 0;

  function bodyHtml() {
    return `<div class="media-mixer-panel">
      <div class="media-mixer-head">
        <strong>MIXER // 4 CHANNELS</strong><i aria-hidden="true"></i><span data-mixer-status role="status">[ ${t("loading").toUpperCase()} ]</span>
      </div>
      <div class="media-mixer-toolbar">
        <button type="button" data-mixer-refresh>${t("refresh")}</button>
        <button type="button" data-mixer-toggle disabled aria-label="${t("play")}">▶</button>
        <button type="button" data-mixer-previous disabled aria-label="${t("previous")}">⏮</button>
        <button type="button" data-mixer-next disabled aria-label="${t("next")}">⏭</button>
      </div>
      <div class="media-mixer-now-playing">
        <div class="media-mixer-cover" data-mixer-cover aria-hidden="true"></div>
        <div><strong data-mixer-title>${t("noTrack")}</strong><span data-mixer-artist>${t("noArtist")}</span><small data-mixer-album></small>
          <div class="media-mixer-seek">
            <div class="media-mixer-seek-track"><i data-mixer-seek-fill></i><input type="range" min="0" max="0" step="1" value="0" data-mixer-seek aria-label="${t("position")}" disabled></div>
            <small><span data-mixer-position>00:00</span> / <span data-mixer-duration>00:00</span></small>
          </div>
        </div>
      </div>
      <canvas class="media-mixer-spectrum" data-mixer-spectrum aria-label="${t("spectrum")}"></canvas>
      <div class="media-mixer-channels" data-mixer-channels></div>
      <details class="media-server-connection">
        <summary>${t("serverConnection")}</summary>
        <form data-mixer-server-form>
          <input type="url" data-mixer-server-url placeholder="https://music.example.org" maxlength="2048">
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
    const setMixerStatus = key => { status.textContent = `[ ${t(key).toUpperCase()} ]`; };
    const nowPlayingStatus = host.querySelector("[data-mixer-title]");
    const nowPlayingArtist = host.querySelector("[data-mixer-artist]");
    const nowPlayingAlbum = host.querySelector("[data-mixer-album]");
    const nowPlayingSeek = host.querySelector("[data-mixer-seek]");
    const nowPlayingSeekFill = host.querySelector("[data-mixer-seek-fill]");
    const nowPlayingPosition = host.querySelector("[data-mixer-position]");
    const nowPlayingDuration = host.querySelector("[data-mixer-duration]");
    const nowPlayingControls = {
      toggle: host.querySelector("[data-mixer-toggle]"),
      previous: host.querySelector("[data-mixer-previous]"),
      next: host.querySelector("[data-mixer-next]")
    };
    const serverStatus = host.querySelector("[data-mixer-server-status]");
    const refresh = host.querySelector("[data-mixer-refresh]");
    const instance = "media-mixer-" + (++sequence);
    let active = true;
    const interacting = () => !!host.querySelector("input[type=range]:active, button:active");
    const paused = () => !active || document.hidden || !host.isConnected || host.hidden || !!host.closest(".minimized") || interacting();
    let timer;
    let loading = false;
    let actionBusy = false;
    let hasLoaded = false;
    let spectrumPeaks = [];
    const savedUrl = localStorage.getItem("bockis.mediaServer.url") || "";
    host.querySelector("[data-mixer-server-url]").value = savedUrl;

    if (savedUrl) serverStatus.textContent = t("serverConnected");
    const render = rows => {
      const stale = new Map(Array.from(channels.children, node => [node.dataset.session, node]));
      for (const row of rows) {
        const channel = stale.get(row.id) || document.createElement("article");
        stale.delete(row.id);
        channel.dataset.session = row.id;
        channel.className = "media-mixer-channel";
        const peak = Math.max(0, Math.min(1, Number(row.peak) || 0));
        if (!channel.parentElement) channel.innerHTML = `<header><strong></strong><small></small></header>
          <div class="media-mixer-channel-body">
            <div class="media-mixer-meter" aria-hidden="true"><i></i></div>
            <input type="range" min="0" max="100" orient="vertical" aria-label="${t("volume")}">
            <div class="media-mixer-channel-tools"><output>0%</output><button type="button" data-mute aria-label="${t("mute")}">M</button></div>
          </div>`;
        channel.querySelector("strong").textContent = row.name;
        channel.querySelector("small").textContent = row.pid ? "PID " + row.pid : t("system");
        const slider = channel.querySelector("input");
        const volume = Math.max(0, Math.min(100, Number(row.volume) || 0));
        slider.value = String(volume);
        channel.querySelector("output").value = volume + "%";
        channel.querySelector("i").style.height = Math.round(peak * 100) + "%";
        channel.querySelector("[data-mute]").dataset.muted = String(row.mute === true);
        slider.oninput = () => { channel.querySelector("output").value = slider.value + "%"; };
        slider.onchange = () => root.edex.mediaMixer({ id: row.id, action: "volume", value: Number(slider.value) }).then(load).catch(() => {
          setMixerStatus("error");
        });
        channel.querySelector("[data-mute]").onclick = () => root.edex.mediaMixer({ id: row.id, action: "mute", value: !row.mute }).then(load).catch(() => {
          setMixerStatus("error");
        });
        if (!channel.parentElement) channels.append(channel);
      }
      for (const obsolete of stale.values()) obsolete.remove();
    };
    const renderSpectrum = values => {
      const rect = spectrum.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (spectrum.width !== width || spectrum.height !== height) {
        spectrum.width = width;
        spectrum.height = height;
      }
      const context = spectrum.getContext("2d");
      if (!context) return;
      const css = getComputedStyle(host);
      const accent = `rgb(${css.getPropertyValue("--color_r") || "101"},${css.getPropertyValue("--color_g") || "216"},${css.getPropertyValue("--color_b") || "232"})`;
      const count = Math.max(1, values.length);
      const gap = 3 * dpr;
      const barWidth = Math.max(1, (width - gap * (count - 1)) / count);
      context.clearRect(0, 0, width, height);
      context.strokeStyle = "rgba(141,221,235,.16)";
      context.lineWidth = dpr;
      for (let y = height - dpr; y > 0; y -= 10 * dpr) {
        context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
      }
      values.forEach((value, index) => {
        const level = Math.max(0, Math.min(1, Number(value) || 0));
        spectrumPeaks[index] = Math.max(level, (spectrumPeaks[index] || 0) - 0.035);
        const x = index * (barWidth + gap);
        const barHeight = level * height;
        context.fillStyle = accent;
        context.globalAlpha = .68;
        context.fillRect(x, height - barHeight, barWidth, barHeight);
        context.globalAlpha = 1;
        context.fillRect(x, height - spectrumPeaks[index] * height - dpr, barWidth, dpr);
      });
      spectrumPeaks.length = values.length;
    };
    const renderNowPlaying = reading => {
      const session = reading?.session;
      nowPlayingStatus.textContent = session?.title || t("noTrack");
      nowPlayingArtist.textContent = session?.artist || t("noArtist");
      nowPlayingAlbum.textContent = session?.album || "";
      const start = Number(session?.start) || 0;
      const end = Number(session?.end) || 0;
      const position = Math.max(start, Math.min(end, Number(session?.position) || start));
      const formatTime = seconds => {
        const total = Math.max(0, Math.floor(Number(seconds) || 0));
        return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
      };
      nowPlayingSeek.min = String(start);
      nowPlayingSeek.max = String(Math.max(start, end));
      nowPlayingSeek.value = String(position);
      nowPlayingSeek.disabled = !session?.seek || end <= start;
      nowPlayingSeekFill.style.width = end > start ? `${((position - start) / (end - start)) * 100}%` : "0%";
      nowPlayingPosition.textContent = formatTime(position - start);
      nowPlayingDuration.textContent = formatTime(end - start);
      const playing = session?.status === "Playing";
      nowPlayingControls.toggle.textContent = playing ? "❚❚" : "▶";
      nowPlayingControls.toggle.setAttribute("aria-label", playing ? t("pause") : t("play"));
      nowPlayingControls.toggle.disabled = !session?.playPause;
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
      setMixerStatus("loading");
      try {
        await root.edex.mediaNowPlayingControl(action);
        await load();
      } catch {
        setMixerStatus("error");
      } finally {
        actionBusy = false;
        if (active) await load({ silent: true });
      }
    };
    const load = async ({ silent = false } = {}) => {
      if (paused() || loading) return;
      if (silent && !root.edexSurfaces.measure(host)) return;
      loading = true;
      refresh.disabled = true;
      if (!silent) setMixerStatus("loading");
      try {
        const rows = await root.edex.mediaMixer();
        if (paused()) return;
        render(rows);
        const reading = await root.edex.mediaNowPlaying();
        if (paused()) return;
        renderNowPlaying(reading);
        try { renderSpectrum(await root.edex.mediaSpectrum()); } catch { renderSpectrum([]); }
        setMixerStatus("ready");
        hasLoaded = true;
      } catch {
        if (!silent || !hasLoaded) setMixerStatus("error");
      } finally {
        loading = false;
        refresh.disabled = false;
      }
    };
    const form = host.querySelector("[data-mixer-server-form]");
    form.onsubmit = event => {
      event.preventDefault();
      const url = host.querySelector("[data-mixer-server-url]").value.trim();
      try {
        const address = new URL(url);
        if (!["http:", "https:"].includes(address.protocol) || address.username || address.password ||
            address.search || address.hash) throw Error();
      } catch { serverStatus.textContent = t("serverInvalid"); return; }
      localStorage.setItem("bockis.mediaServer.url", url);
      serverStatus.textContent = t("serverConnected");
    };
    refresh.onclick = load;
    nowPlayingControls.toggle.onclick = () => runNowPlayingAction("playPause");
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
