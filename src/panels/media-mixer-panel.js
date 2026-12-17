(function (root) {
  "use strict";
  const t = key => root.edexI18n.t("mediaMixer." + key);
  const selectionKey = "bockis.mixer.renderOutput";
  const inputSelectionKey = "bockis.mixer.renderInput";
  const isMusicBus = output => /^(?:music|musik)\b.*\belgato\b/i.test(output.name);
  function chooseOutput(outputs, selected, previous, keepMusic) {
    const manual = outputs.find(item => item.id === selected);
    if (manual) return manual;
    const standard = outputs.find(item=>item.isDefault) || outputs[0];
    const music = outputs.find(item=>isMusicBus(item) && item.peak > 0.0001);
    if (music) return music;
    const last = outputs.find(item=>item.id === previous && isMusicBus(item));
    if (last && (keepMusic || !(standard?.peak > 0.0001))) return last;
    return standard;
  }

  function bodyHtml() {
    return `<div class="media-mixer-panel">
      <div class="media-mixer-head">
        <strong data-mixer-count>MIXER</strong><i aria-hidden="true"></i><span data-mixer-status role="status">[ ${t("loading").toUpperCase()} ]</span>
      </div>
      <div class="media-mixer-toolbar">
        <button type="button" data-mixer-refresh>${t("refresh")}</button>
        <button type="button" data-mixer-toggle disabled aria-label="${t("play")}">▶</button>
        <button type="button" data-mixer-previous disabled aria-label="${t("previous")}">⏮</button>
        <button type="button" data-mixer-next disabled aria-label="${t("next")}">⏭</button>
        <label class="media-mixer-output" title="${t("inputHelp")}"><span>${t("input")}</span>
          <select data-mixer-input aria-label="${t("input")}"><option value="">${t("useOutput")}</option></select>
        </label>
        <label class="media-mixer-output" title="${t("outputHelp")}"><span>${t("output")}</span>
          <select data-mixer-output aria-label="${t("output")}"></select>
        </label>
      </div>
      <div class="media-mixer-now-playing">
        <div class="media-mixer-cover" data-mixer-cover aria-hidden="true"><img data-mixer-cover-image alt="" hidden></div>
        <div><strong data-mixer-title>${t("noTrack")}</strong><span data-mixer-artist>${t("noArtist")}</span><small data-mixer-album></small>
          <div class="media-mixer-seek">
            <div class="media-mixer-seek-track"><i data-mixer-seek-fill></i><input type="range" min="0" max="0" step="1" value="0" data-mixer-seek aria-label="${t("position")}" disabled></div>
            <small><span data-mixer-position>00:00</span> / <span data-mixer-duration>00:00</span></small>
          </div>
        </div>
      </div>
      <div class="media-mixer-visual">
        <canvas class="media-mixer-spectrum" data-mixer-spectrum aria-label="${t("spectrum")}"></canvas>
        <span data-mixer-signal hidden></span>
      </div>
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
    const nowPlayingCover = host.querySelector("[data-mixer-cover-image]");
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
    const input = host.querySelector("[data-mixer-input]");
    let inputKey = "", measuring = false;
    const output = host.querySelector("[data-mixer-output]");
    const signal = host.querySelector("[data-mixer-signal]");
    const counter = host.querySelector("[data-mixer-count]");
    let preferred = localStorage.getItem(selectionKey) || "";
    let actual = "", devices = [], deviceKey = "", lastMusic = 0;
    let readingLevels = false, meterTimer, nextRetry = 0, lastSound = 0;
    let visible = !!root.edexSurfaces.measure(host);
    const meters = new Map();
    let active = true;
    const interacting = () => !!host.querySelector("input[type=range]:active, select:active")
      || Array.from(host.querySelectorAll("button:active")).some(button => button !== refresh);
    const paused = () => !active || document.hidden || !host.isConnected || host.hidden || !!host.closest(".minimized") || interacting();
    let timer, nowPlayingTimer;
    let loading = false;
    let loadingNowPlaying = false;
    let pendingManualRefresh = false;
    let actionBusy = false;
    let hasLoaded = false;
    let spectrumPeaks = [];
    const savedUrl = localStorage.getItem("bockis.mediaServer.url") || "";
    host.querySelector("[data-mixer-server-url]").value = savedUrl;

    if (savedUrl) serverStatus.textContent = t("serverConnected");
    function refreshInputs(inputs) {
      const key = JSON.stringify(inputs.map(({id,name})=>[id,name]));
      if (key === inputKey) return;
      inputKey = key;
      const previous = input.value || localStorage.getItem(inputSelectionKey) || "";
      input.replaceChildren(new Option(t("useOutput"),""), ...inputs.map(item=>new Option(item.name,item.id)));
      input.value = inputs.some(device=>device.id===previous) ? previous : "";
      if (input.value !== previous) input.onchange();
    }
    function selectDevice() {
      const now = performance.now();
      const device = chooseOutput(devices, preferred, actual, now-lastMusic < 4500);
      if (device && isMusicBus(device) && device.peak > 0.0001) lastMusic = now;
      const selection = devices.some(entry=>entry.id===preferred) ? preferred : "";
      const key = JSON.stringify([selection, device?.id, devices.map(({id,name})=>[id,name])]);
      if (key !== deviceKey) {
        deviceKey = key;
        const label = selection || !device ? t("auto") : t("auto") + " · " + device.name;
        output.replaceChildren(new Option(label,""),...devices.map(item=>new Option(item.name,item.id)));
        output.value = selection;
        output.title = device?.name || t("unavailable");
      }
      if (actual === (device?.id || "")) return;
      if (!device) releaseLevels();
      actual = device?.id || "";
      channels.replaceChildren();
      meters.clear();
      spectrumPeaks = [];
      renderSpectrum([]);
      signal.hidden = true;
      lastSound = now;
      nextRetry = 0;
      void readLevels();
    }
    const render = (rows, endpoint) => {
      counter.textContent = "MIXER // " + rows.length + " " + t("channels").toUpperCase();
      meters.clear();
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
        const bar = channel.querySelector("i");
        meters.set(row.id, bar);
        if (!channel.parentElement) bar.style.height = Math.round(peak * 100) + "%";
        channel.querySelector("[data-mute]").dataset.muted = String(row.mute === true);
        slider.oninput = () => { channel.querySelector("output").value = slider.value + "%"; };
        slider.onchange = () => root.edex.mediaMixer({ id: row.id, action: "volume", value: Number(slider.value) }, endpoint).then(() => load()).catch(() => {
          setMixerStatus("error");
        });
        channel.querySelector("[data-mute]").onclick = () => root.edex.mediaMixer({ id: row.id, action: "mute", value: !row.mute }, endpoint).then(() => load()).catch(() => {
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
    function showSignal(message) {
      if (signal.hidden !== !message) signal.hidden = !message;
      if (signal.textContent !== message) signal.textContent = message;
    }
    function releaseLevels() {
      if (!measuring) return;
      measuring = false;
      root.edex.mediaReleaseLevels().catch(() => {});
    }
    function checkVisibility() {
      visible = !document.hidden && !!root.edexSurfaces.measure(host);
      if (!visible) releaseLevels();
    }
    async function readLevels() {
      if (!active || !host.isConnected || document.hidden || !visible || !actual ||
          readingLevels || performance.now() < nextRetry) return;
      const endpoint = actual, source = input.value;
      readingLevels = measuring = true;
      try {
        const {bands,peaks} = await root.edex.mediaLevels(endpoint, source);
        if (!active || !visible || endpoint !== actual || source !== input.value) return;
        renderSpectrum(bands);
        for (const [id, bar] of meters) {
          const value = Math.min(1,Math.max(0,Number(peaks[id]) || 0));
          const height = Math.round(Math.sqrt(value) * 100) + "%";
          if (bar.style.height !== height) bar.style.height = height;
        }
        if (bands.some(level=>level > 0)) lastSound = performance.now();
        showSignal(performance.now()-lastSound > 2300 ? t("silent") : "");
      } catch {
        if (active && endpoint === actual && source === input.value) {
          nextRetry = performance.now() + 1500;
          renderSpectrum([]);
          for (const bar of meters.values()) bar.style.height = "0%";
          showSignal(t("unavailable"));
        }
      } finally { readingLevels = false; }
    }
    const renderNowPlaying = reading => {
      const session = reading?.session;
      nowPlayingStatus.textContent = session?.title || t("noTrack");
      nowPlayingArtist.textContent = session?.artist || t("noArtist");
      nowPlayingAlbum.textContent = session?.album || "";
      if (!session || session.coverChanged === true) {
        const validMime = ["image/jpeg", "image/png", "image/webp"].includes(session?.coverMime);
        const validData = typeof session?.coverData === "string" && session.coverData.length > 0
          && session.coverData.length <= 1_400_000 && /^[A-Za-z0-9+/]*={0,2}$/.test(session.coverData);
        if (validMime && validData) {
          nowPlayingCover.src = "data:" + session.coverMime + ";base64," + session.coverData;
          nowPlayingCover.hidden = false;
        } else {
          nowPlayingCover.removeAttribute("src");
          nowPlayingCover.hidden = true;
        }
      }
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
      if (disabled) for (const control of Object.values(nowPlayingControls)) control.disabled = true;
    };
    const runNowPlayingAction = async action => {
      if (actionBusy || !active) return;
      actionBusy = true;
      setControlsDisabled(true);
      setMixerStatus("loading");
      try {
        const reading = await root.edex.mediaNowPlayingControl(action);
        renderNowPlaying(reading);
        await load();
      } catch {
        setMixerStatus("error");
      } finally {
        actionBusy = false;
        if (active) void loadNowPlaying();
      }
    };
    const loadNowPlaying = async () => {
      if (paused() || loadingNowPlaying) return;
      loadingNowPlaying = true;
      try {
        const reading = await root.edex.mediaNowPlaying();
        if (!paused()) renderNowPlaying(reading);
      } catch {
        // Keep the last metadata visible while Windows is temporarily busy.
      } finally { loadingNowPlaying = false; }
    };
    const load = async ({ silent = false, showBusy = false } = {}) => {
      if (paused()) return;
      if (loading) {
        if (showBusy) pendingManualRefresh = true;
        return;
      }
      if (silent && !visible) return;
      loading = true;
      if (showBusy) refresh.disabled = true;
      if (!silent) setMixerStatus("loading");
      try {
        const [outputs, inputs] = await Promise.all([root.edex.mediaOutputs(),root.edex.mediaInputs()]);
        if (paused()) return;
        devices = outputs;
        refreshInputs(inputs);
        selectDevice();
        const endpoint = actual;
        if (!endpoint) { showSignal(t("unavailable")); setMixerStatus("error"); return; }
        const rows = await root.edex.mediaMixer(null, endpoint);
        if (paused() || endpoint !== actual) return;
        render(rows, endpoint);
        setMixerStatus("ready");
        hasLoaded = true;
      } catch {
        if (!silent || !hasLoaded) setMixerStatus("error");
      } finally {
        loading = false;
        if (showBusy) refresh.disabled = false;
        if (pendingManualRefresh && active) {
          pendingManualRefresh = false;
          void load({ showBusy: true });
        }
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
    input.onchange = () => {
      input.classList.toggle("is-monitoring", !!input.value);
      if (input.value) localStorage.setItem(inputSelectionKey, input.value);
      else localStorage.removeItem(inputSelectionKey);
      lastSound = performance.now();
      nextRetry = 0;
      spectrumPeaks = [];
      renderSpectrum([]);
      releaseLevels();
      void readLevels();
    };
    output.onchange = () => {
      preferred = output.value;
      localStorage.setItem(selectionKey, preferred);
      selectDevice();
      void load();
    };
    refresh.onclick = () => load({ showBusy: true });
    nowPlayingControls.toggle.onclick = () => runNowPlayingAction("playPause");
    nowPlayingControls.previous.onclick = () => runNowPlayingAction("previous");
    nowPlayingControls.next.onclick = () => runNowPlayingAction("next");
    nowPlayingSeek.onchange = () => runNowPlayingAction("seek:" + nowPlayingSeek.value);
    load();
    void loadNowPlaying();
    timer = setInterval(() => load({ silent: true }), 5000);
    nowPlayingTimer = setInterval(loadNowPlaying, 2500);
    meterTimer = setInterval(readLevels, 100);
    document.addEventListener("visibilitychange", checkVisibility);
    root.edexSurfaces.watch(host, checkVisibility, () => {
      active = false;
      document.removeEventListener("visibilitychange", checkVisibility);
      releaseLevels();
      clearInterval(timer);
      clearInterval(nowPlayingTimer);
      clearInterval(meterTimer);
    });
  }

  const api = { bind, bodyHtml, chooseOutput };
  if (typeof module === "object") module.exports = api;
  else root.mediaMixerPanel = api;
})(globalThis);
