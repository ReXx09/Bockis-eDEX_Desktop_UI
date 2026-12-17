(function (root) {
  "use strict";

  const t = key => root.edexI18n.t("brave." + key);
  let bindSequence = 0;

  function bodyHtml() {
    return `<div class="brave-panel">
      <div class="brave-toolbar" role="toolbar" aria-label="${t("toolbar")}">
        <button type="button" data-brave-focus disabled>${t("focus")}</button>
        <button type="button" data-brave-release disabled>${t("release")}</button>
        <span data-brave-status role="status">${t("starting")}</span>
      </div>
      <div class="brave-host" data-brave-host>
        <p data-brave-placeholder>${t("hint")}</p>
      </div>
    </div>`;
  }

  function bind(card) {
    const host = card?.querySelector(".brave-panel");
    const surface = host?.querySelector("[data-brave-host]");
    if (!host || !surface || host.dataset.bound) return;
    host.dataset.bound = "true";
    const instance = "brave-" + (++bindSequence);
    const status = host.querySelector("[data-brave-status]");
    const focus = host.querySelector("[data-brave-focus]");
    const release = host.querySelector("[data-brave-release]");
    let hwnd = "";
    let windowPid = 0;
    let launchPromise = null;
    const closedBeforeAttach = new Set();
    let unsubscribeBrowserClosed = () => {};

    const bounds = () => {
      const rect = surface.getBoundingClientRect();
      return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
    };
    const preview = root.edexSurfaces.createPreview(surface);
    const visible = info => {
      const clip = root.edexSurfaces.measure(surface, info);
      const rect = bounds();
      return !!clip && clip.width >= rect.w - 1 && clip.height >= rect.h - 1;
    };
    const setStatus = key => { status.textContent = t(key); };
    let lastSync = "";
    let released = false;
    const offerRestart = () => {
      released = true;
      focus.textContent = t("start");
      focus.disabled = false;
      release.disabled = true;
    };
    const resetClosedWindow = () => {
      hwnd = "";
      windowPid = 0;
      released = true;
      lastSync = "";
      preview.clear();
      status.title = "";
      setStatus("notRunning");
      offerRestart();
    };
    let syncing = null;
    let dirty = false;
    const detach = async (close = false) => {
      released = true;
      preview.clear();
      const current = hwnd;
      const currentPid = windowPid;
      hwnd = "";
      windowPid = 0;
      await syncing;
      if (current) {
        const result = close
          ? await root.edex.embedClose({ hwnd: current, pid: currentPid })
          : await root.edex.embedRelease({ hwnd: current });
        if (!result?.ok) throw new Error(t(close ? "closeFailed" : "releaseFailed"));
      }
    };
    const sync = () => {
      if (!hwnd || released || !surface.isConnected) return;
      if (syncing) { dirty = true; return; }
      const rect = bounds();
      const info = {};
      const show = visible(info) && rect.w >= 1 && rect.h >= 1;
      const geometry = show ? JSON.stringify(rect) : info.covered ? "covered" : "hidden";
      if (geometry === lastSync) return;
      const wasVisible = !!lastSync && lastSync !== "hidden" && lastSync !== "covered";
      const toggle = !lastSync || wasVisible !== show;
      lastSync = geometry;
      const tasks = [];
      if (show) {
        // Moving and showing the owned browser in one native call avoids a
        // visibility race that can leave the Brave window without keyboard focus.
        tasks.push(root.edex.embedBounds({ hwnd, bounds: rect, zone: "panel", visible: true }));
      }
      const visibility = !show && toggle && root.edex.embedSetVisible({
        hwnd, pid:windowPid, visible:false, preview:!!info.covered && wasVisible, w:rect.w, h:rect.h
      });
      if (visibility) tasks.push(visibility);
      if (info.covered) preview.show(visibility);
      else preview.clear();
      syncing = Promise.allSettled(tasks).then(results => {
        if (results.some(r => r.status === "rejected" || r.value?.ok === false)) {
          lastSync = "";
          if (hwnd) {
            setStatus("focusFailed");
            offerRestart();
          }
        }
        syncing = null;
        if (dirty) { dirty = false; sync(); }
      });
    };
    let visibilityObserver;
    root.edexSurfaces.watch(surface, () => hwnd ? sync() : launchWhenMeasured(), () => {
      visibilityObserver?.disconnect();
      unsubscribeBrowserClosed();
      void detach(true).catch(error => console.error("Brave-Fenster konnte beim Schließen des Panels nicht geschlossen werden:", error));
    });
    unsubscribeBrowserClosed = root.edex.onBrowserWindowClosed?.(payload => {
      if (payload?.scope !== "panel" || !payload?.hwnd) return;
      const closedHwnd = String(payload.hwnd);
      if (hwnd === closedHwnd) {
        resetClosedWindow();
        return;
      }
      closedBeforeAttach.add(closedHwnd);
      if (closedBeforeAttach.size > 16) closedBeforeAttach.delete(closedBeforeAttach.values().next().value);
    }) || (() => {});

    const launch = async () => {
      if (hwnd) return;
      setStatus("starting");
      try {
        const result = await root.edex.braveLaunch({ bounds: bounds() });
        if (!result?.ok || !result.hwnd) throw new Error(result?.message || t("startFailed"));
        const launchedHwnd = String(result.hwnd);
        if (closedBeforeAttach.delete(launchedHwnd)) {
          resetClosedWindow();
          return;
        }
        if (!surface.isConnected) {
          await root.edex.embedClose({ hwnd: launchedHwnd });
          return;
        }
        hwnd = launchedHwnd;
        windowPid = Number(result.windowPid) || 0;
        focus.textContent = t("focus");
        status.title = "";
        focus.disabled = false;
        release.disabled = false;
        host.querySelector("[data-brave-placeholder]")?.remove();
        setStatus("ready");
        sync();
      } catch (error) {
        offerRestart();
        setStatus("startFailed");
        status.title = error.message || String(error);
      }
    };
    focus.onclick = async () => {
      if (released) {
        focus.disabled = true;
        try {
          await detach();
          lastSync = "";
          released = false;
          launchWhenMeasured();
        } catch {
          setStatus("focusFailed");
          offerRestart();
        }
        return;
      }
      if (!hwnd) return;
      try {
        let result = await root.edex.embedFocus({ hwnd });
        if (!result?.ok && !result?.closed) {
          const restored = await root.edex.embedBounds({ hwnd, bounds: bounds(), zone: "panel", visible: true });
          if (restored?.ok) result = await root.edex.embedFocus({ hwnd });
        }
        if (result?.closed) {
          resetClosedWindow();
          focus.disabled = true;
          released = false;
          launchWhenMeasured();
          return;
        }
        status.title = "";
        setStatus(result?.ok ? "ready" : "focusFailed");
      } catch {
        setStatus("focusFailed");
      }
    };
    release.onclick = async () => {
      if (!hwnd) return;
      try { await detach(); setStatus("notRunning"); }
      catch { setStatus("focusFailed"); }
      offerRestart();
    };

    const launchWhenMeasured = () => {
      if (!surface.isConnected || released || hwnd || launchPromise) return;
      const rect = surface.getBoundingClientRect();
      if (!visible() || rect.width <= 0 || rect.height <= 0) {
        return;
      }
      launchPromise = launch().finally(() => { launchPromise = null; });
    };
    visibilityObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) launchWhenMeasured();
    }, { threshold: 0.01 });
    visibilityObserver.observe(host);
  }

  const api = { bind, bodyHtml };
  if (typeof module === "object") module.exports = api;
  else root.bravePanel = api;
})(globalThis);
