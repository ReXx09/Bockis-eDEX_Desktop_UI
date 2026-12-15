"use strict";
(function(root) {
  const t = key => root.edexI18n.t("navidrome." + key);
  function html() {
    return `<section class="navidrome" hidden aria-label="Navidrome">
      <form data-nav-login autocomplete="off">
        <label>${t("addressLabel")}<input type="url" required maxlength="2048" placeholder="https://music.example.org" data-nav-address></label>
        <label>${t("user")}<input type="text" maxlength="200" data-nav-user></label>
        <label>${t("secret")}<input type="password" maxlength="1024" autocomplete="off" required data-nav-secret></label>
        <small>${t("help")}</small>
        <label data-nav-http hidden><input type="checkbox">${t("http")}</label>
        <button type="submit">${t("connect")}</button>
      </form>
      <div data-nav-library hidden>
        <form data-nav-search>
          <input type="search" maxlength="200" placeholder="${t("hint")}" aria-label="${t("hint")}">
          <button type="submit">${t("search")}</button>
          <button type="button" data-nav-exit>${t("disconnect")}</button>
        </form>
        <div data-nav-playing></div>
        <audio controls preload="none" hidden></audio>
        <div class="navidrome-list"></div>
        <div class="navidrome-pages">
          <button type="button" data-nav-prev>${t("prev")}</button>
          <span data-nav-range></span>
          <button type="button" data-nav-next>${t("next")}</button>
        </div>
      </div>
      <div role="status" data-nav-status></div>
    </section>`;
  }

  function bind(node, instance, beforePlayback) {
    const get = selector => node.querySelector(selector);
    const audio = get("audio");
    const address = get("[data-nav-address]");
    const user = get("[data-nav-user]");
    const secret = get("[data-nav-secret]");
    const http = get("[data-nav-http]");
    const library = get("[data-nav-library]");
    const login = get("[data-nav-login]");
    const status = get("[data-nav-status]");
    const form = get("[data-nav-search]");
    const list = get(".navidrome-list");
    const prev = get("[data-nav-prev]");
    const next = get("[data-nav-next]");
    const playing = get("[data-nav-playing]");
    const key = "bockis.mediaServer.url";
    let offset = 0, pageSize = 30, query = "", rows = [], epoch = 0, playId = 0;
    let connected = false, currentId = "", disposed = false, savedAddress = "";
    const call = (action, data = {}) => root.edex.navidrome({action, instance, ...data})
      .catch(() => ({ok:false,error:"network"}));
    function setAddress() {
      savedAddress = localStorage.getItem(key) || "";
      address.value = savedAddress;
      address.oninput();
    }
    address.oninput = () => {
      http.hidden = !/^http:\/\//i.test(address.value);
      http.querySelector("input").checked = false;
    };
    setAddress();

    function clear() {
      ++epoch;
      ++playId;
      connected = false;
      currentId = "";
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.hidden = true;
      rows = [];
      list.replaceChildren();
      playing.textContent = status.textContent = secret.value = user.value = "";
      form.reset();
      form.querySelector("input").disabled = form.querySelector("[type=submit]").disabled = false;
      library.hidden = true;
      login.hidden = false;
      login.inert = false;
      setAddress();
    }
    async function disconnect() {
      clear();
      await call("disconnect");
    }
    get("[data-nav-exit]").onclick = disconnect;
    function failed(result) {
      if (result.error === "offline") clear();
      status.textContent = t(result.error || "network");
    }

    async function play(track) {
      const id = ++playId;
      const response = await call("play",{id:track.id});
      if (id !== playId || disposed) return;
      if (!response.ok) return failed(response);
      currentId = track.id;
      for (const button of list.children) button.setAttribute("aria-current",String(button.dataset.id === currentId));
      playing.textContent = [track.artist,track.title].filter(Boolean).join(" · ");
      status.textContent = "";
      audio.hidden = false;
      audio.src = response.url;
      if (!node.hidden) {
        try { await audio.play(); }
        catch { if (id === playId && !node.hidden) status.textContent = t("playError"); }
      }
    }
    audio.onplay = () => beforePlayback?.();
    audio.onerror = () => { if (connected && currentId) status.textContent = t("playError"); };
    audio.onended = () => {
      const index = rows.findIndex(track=>track.id === currentId);
      if (!node.hidden && index >= 0 && rows[index+1]) void play(rows[index+1]);
    };

    async function search(text, start) {
      const ticket = ++epoch;
      form.querySelector("input").disabled = form.querySelector("[type=submit]").disabled = true;
      prev.disabled = next.disabled = true;
      status.textContent = t("loading");
      const response = await call("search",{query:text,offset:start});
      if (ticket !== epoch || disposed) return;
      form.querySelector("input").disabled = form.querySelector("[type=submit]").disabled = false;
      if (!response.ok) {
        prev.disabled = offset === 0;
        next.disabled = rows.length < pageSize;
        return failed(response);
      }
      offset = start;
      query = text;
      pageSize = response.pageSize;
      rows = response.songs;
      list.replaceChildren();
      for (const track of rows) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.id = track.id;
        button.setAttribute("aria-current",String(track.id === currentId));
        button.onclick = () => play(track);
        const title = document.createElement("strong");
        title.textContent = "▶  " + track.title;
        const sub = document.createElement("small");
        const duration = Math.floor(track.duration / 60) + ":" + String(track.duration % 60).padStart(2,"0");
        sub.textContent = [track.artist,track.album,duration].filter(Boolean).join(" · ");
        button.append(title,sub);
        list.append(button);
      }
      list.scrollTop = 0;
      prev.disabled = offset === 0;
      next.disabled = !response.more;
      get("[data-nav-range]").textContent = rows.length ? (offset+1) + " – " + (offset+rows.length) : "";
      status.textContent = rows.length ? "" : t("empty");
    }
    prev.onclick = () => search(query,Math.max(0,offset-pageSize));
    next.onclick = () => search(query,offset+pageSize);
    form.onsubmit = event => {
      event.preventDefault();
      void search(form.querySelector("input").value.trim(),0);
    };
    login.onsubmit = async event => {
      event.preventDefault();
      const ticket = ++epoch;
      login.inert = true;
      status.textContent = t("loading");
      const request = call("connect",{address:address.value.trim(),user:user.value.trim(),
        secret:secret.value,allowHttp:http.querySelector("input").checked});
      secret.value = "";
      const result = await request;
      if (ticket !== epoch || disposed) return;
      login.inert = false;
      if (!result.ok) return failed(result);
      connected = true;
      try { localStorage.setItem(key,result.base); } catch {}
      login.hidden = true;
      library.hidden = false;
      await search("",0);
    };
    return {
      show(visible) {
        if (visible && node.hidden && !connected && address.value === savedAddress && !user.value) setAddress();
        node.hidden = !visible;
        if (!visible) { audio.pause(); secret.value = ""; }
      },
      dispose() {
        disposed = true;
        void disconnect();
      }
    };
  }
  root.edexNavidrome = {html,bind};
})(globalThis);
