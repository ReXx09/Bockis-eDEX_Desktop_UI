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
  function bodyHtml() {
    return `<div class="media-center">
      <form class="media-tools">
        <input type="text" autocomplete="off" maxlength="2048" placeholder="${t("hint")}" aria-label="${t("hint")}">
        <button type="submit">${t("load")}</button>
        <button type="button" data-search>${t("search")}</button>
        <button type="button" data-stop disabled>${t("stop")}</button>
      </form>
      <div class="media-web-pane" data-web-pane="youtube" role="application" aria-label="YouTube"></div>
      <div class="media-player"><p>${t("notice")}</p></div>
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
    const info = get("[data-info]");
    const stop = get("[data-stop]");
    const mixer = get("details");
    const sessions = get("[data-sessions]");
    const refresh = get("[data-refresh]");
    const syncYoutube = () => {
      if (!youtubePane.isConnected) return;
      const rect = youtubePane.getBoundingClientRect();
      root.edex?.webPaneSync?.("youtube", "https://www.youtube.com/tv", {
        x: rect.left, y: rect.top, width: rect.width, height: rect.height
      }, !host.closest(".minimized") && !host.hidden);
    };
    const youtubeObserver = new ResizeObserver(syncYoutube);
    youtubeObserver.observe(youtubePane);
    window.addEventListener("resize", syncYoutube);
    const youtubeHeartbeat = setInterval(() => {
      if (!youtubePane.isConnected) {
        clearInterval(youtubeHeartbeat);
        youtubeObserver.disconnect();
        return;
      }
      syncYoutube();
    }, 250);
    syncYoutube();
    get("form").onsubmit = event => {
      event.preventDefault();
      const id = videoId(input.value);
      if (!id) { info.textContent = t("invalid"); return; }
      const frame = document.createElement("iframe");
      frame.title = "YouTube";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      frame.allow = "encrypted-media; picture-in-picture; fullscreen";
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
        for (const { id, name, pid, volume, mute } of rows) {
          const row = document.createElement("div");
          const title = document.createElement("span");
          const slider = document.createElement("input");
          const level = document.createElement("output");
          const button = document.createElement("button");
          title.textContent = name;
          title.title = name + " · PID " + pid;
          slider.type = "range";
          slider.min = "0";
          slider.max = "100";
          slider.value = volume;
          slider.setAttribute("aria-label", t("volume") + " · " + name);
          slider.oninput = () => { level.value = slider.value + "%"; };
          slider.oninput();
          slider.onchange = () => update({ id, action:"volume", value:Number(slider.value) }, slider);
          button.type = "button";
          button.textContent = t(mute ? "unmute" : "mute");
          button.setAttribute("aria-label", button.textContent + " · " + name);
          button.onclick = () => update({ id, action:"mute", value:!mute }, button);
          row.append(title, slider, level, button);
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
    refresh.onclick = () => update();
    mixer.ontoggle = () => { if (mixer.open) update(); };
  }

  const api = { bind, bodyHtml, videoId };
  if (typeof module === "object") module.exports = api;
  else root.mediaPanel = api;
})(globalThis);
