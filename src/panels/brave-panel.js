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
    let launchPromise = null;

    const bounds = () => {
      const rect = surface.getBoundingClientRect();
      return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
    };
    const modalOpen = () => [...document.querySelectorAll(".modal_popup")].some(modal => {
      const style = getComputedStyle(modal);
      return !modal.hidden && style.display !== "none" && style.visibility !== "hidden";
    });
    const visible = () => !modalOpen() && !host.closest(".minimized") && !host.hidden;
    const setStatus = key => { status.textContent = t(key); };
    const sync = () => {
      if (!hwnd || !surface.isConnected) return;
      root.edex?.embedBounds?.({ hwnd, bounds: bounds() }).catch?.(() => {});
      root.edex?.embedSetVisible?.({ hwnd, visible: visible() }).catch?.(() => {});
    };
    const observer = new ResizeObserver(sync);
    observer.observe(surface);
    window.addEventListener("resize", sync);
    let visibilityObserver;
    const lifecycle = new MutationObserver(() => {
      if (!surface.isConnected) {
        if (hwnd) root.edex?.embedRelease?.({ hwnd }).catch?.(() => {});
        observer.disconnect();
        visibilityObserver?.disconnect();
        window.removeEventListener("resize", sync);
        lifecycle.disconnect();
      } else {
        sync();
      }
    });
    lifecycle.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class", "style"] });

    const launch = async () => {
      if (hwnd) return;
      setStatus("starting");
      try {
        const result = await root.edex.braveLaunch({ bounds: bounds() });
        if (!result?.ok || !result.hwnd) throw new Error(result?.message || t("startFailed"));
        hwnd = String(result.hwnd);
        focus.disabled = false;
        release.disabled = false;
        host.querySelector("[data-brave-placeholder]")?.remove();
        setStatus("ready");
        sync();
      } catch (error) {
        setStatus("startFailed");
        status.title = error.message || String(error);
      }
    };
    focus.onclick = () => {
      if (hwnd) root.edex?.embedFocus?.({ hwnd }).catch?.(() => setStatus("focusFailed"));
    };
    release.onclick = async () => {
      if (!hwnd) return;
      const current = hwnd;
      hwnd = "";
      await root.edex?.embedRelease?.({ hwnd: current }).catch?.(() => {});
      focus.disabled = true;
      release.disabled = true;
      setStatus("notRunning");
    };

    const launchWhenMeasured = () => {
      if (hwnd || launchPromise) return;
      const rect = surface.getBoundingClientRect();
      if (!visible() || rect.width <= 0 || rect.height <= 0) {
        requestAnimationFrame(launchWhenMeasured);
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
