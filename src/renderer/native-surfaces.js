"use strict";
(function(root) {
  const hosts = {brave:".brave-panel", discord:".discord-panel", media:".media-center"};
  const overlays = [
    ".modal_popup", "dialog[open]", ".card-menu", ".task-dock-context-menu",
    ".color-palette", ".snap-layout-picker", ".live-grid-overlay", "#edge-panel-focus-shade",
    ".bockis-panel-tour", ".bockis-first-run", ".bockis-desktop-tour", ".settings-submenu",
    "#action-palette", ".hud-card", ".desktop-card", ".path-card", ".program-card"
  ].join(",");
  // Move live hosts while both workspaces are connected, preserving iframe state.
  function replaceWorkspace(markup, keep) {
    const template = document.createElement("template");
    template.innerHTML = markup;
    const workspace = template.content.querySelector("#workspace");
    const previous = [...document.body.childNodes];
    const retained = [];
    for (const [id, selector] of Object.entries(hosts)) {
      const current = document.querySelector("#card_" + id + " " + selector)
        || document.querySelector("[data-surface-parking] " + selector);
      if (current && keep(id)) retained.push({id, selector, current});
    }
    document.body.append(template.content);
    for (const {id, selector, current} of retained) {
      const target = workspace.querySelector("#card_" + id + " " + selector);
      const parent = target?.parentElement || document.createElement("div");
      if (!target) {
        parent.hidden = true;
        parent.dataset.surfaceParking = id;
        workspace.append(parent);
      }
      if (parent.moveBefore) parent.moveBefore(current, target || null);
      else parent.insertBefore(current, target || null);
      target?.remove();
    }
    previous.forEach(node => node.remove());
    refresh();
  }

  function measure(node, info = {}) {
    const rect = node.getBoundingClientRect();
    if (!node.isConnected || node.closest?.("[hidden],.minimized") || rect.width < 1 || rect.height < 1) return null;
    if (node.matches?.("[data-brave-host], [data-media-browser]")) {
      for (const modal of document.querySelectorAll(".modal_popup, .settings-modal, dialog[open]")) {
        if (modal.hidden || modal.contains?.(node) || modal.closest?.("[hidden]")) continue;
        const style = getComputedStyle(modal);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") continue;
        info.covered = true;
        return null;
      }
    }
    let left = Math.max(0, rect.left), top = Math.max(0, rect.top);
    let right = Math.min(innerWidth, rect.right), bottom = Math.min(innerHeight, rect.bottom);
    for (let p = node.parentElement; p && p !== document.body; p = p.parentElement) {
      const style = getComputedStyle(p);
      if (style.overflowX === "visible" && style.overflowY === "visible") continue;
      const r = p.getBoundingClientRect();
      if (style.overflowX !== "visible") {
        left = Math.max(left, r.left + p.clientLeft);
        right = Math.min(right, r.left + p.clientLeft + p.clientWidth);
      }
      if (style.overflowY !== "visible") {
        top = Math.max(top, r.top + p.clientTop);
        bottom = Math.min(bottom, r.top + p.clientTop + p.clientHeight);
      }
    }
    if (right-left < 1 || bottom-top < 1) return null;
    const owner = node.closest?.(".hud-card");
    for (const other of document.querySelectorAll(overlays)) {
      if (other.hidden || other.contains?.(node) || other.closest?.("[hidden]")) continue;
      const box = other.getBoundingClientRect();
      if (box.left >= right || box.right <= left || box.top >= bottom || box.bottom <= top) continue;
      const style = getComputedStyle(other);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") continue;
      if (owner && other.matches(".hud-card,.desktop-card,.path-card,.program-card")) {
        const a = Number(getComputedStyle(owner).zIndex)||0, b = Number(style.zIndex)||0;
        if (b < a || (a === b && !(owner.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING))) continue;
      }
      info.covered = true;
      return null;
    }
    return {x:left,y:top,width:right-left,height:bottom-top};
  }

  // A preview only exists while a menu covers a live surface. Never retain it
  // across a restore, a minimized panel or a later capture.
  function createPreview(node) {
    let layer;
    function clear() {
      layer?.remove();
      layer = null;
    }
    function show(result) {
      clear();
      const current = document.createElement("div");
      layer = current;
      current.className = "native-surface-preview";
      const label = document.createElement("span");
      label.textContent = root.edexI18n.t("surface.covered");
      current.append(label);
      node.append(current);
      Promise.resolve(result).then(value => {
        if (layer !== current || !node.isConnected || !/^data:image\/(png|jpeg);base64,/.test(value?.dataUrl)) return;
        const image = document.createElement("img");
        image.alt = "";
        image.draggable = false;
        image.onload = () => {
          if (layer !== current) return;
          label.textContent = root.edexI18n.t("surface.preview");
          current.prepend(image);
        };
        image.src = value.dataUrl;
      }).catch(() => {}); // The text remains if the platform cannot supply an image.
    }
    return {clear, show};
  }

  function bindWeb(node, id, url, instance, onError, onDispose) {
    const preview = createPreview(node);
    let last = "", sequence = 0;
    function sync(force = false) {
      if (!node.isConnected) return;
      const rect = node.getBoundingClientRect();
      const info = {};
      const clip = measure(node, info);
      const geometry = clip ? JSON.stringify([rect.left,rect.top,rect.width,rect.height,clip])
        : info.covered ? "covered" : "hidden";
      if (!force && last === geometry) return;
      last = geometry;
      const ticket = ++sequence;
      const request = root.edex.webPaneSync(id, url, {
        x:rect.left, y:rect.top, width:rect.width, height:rect.height, clip,
        preview: !!info.covered
      }, !!clip, instance);
      if (info.covered) preview.show(request);
      else preview.clear();
      request.catch(() => {
        if (ticket === sequence && node.isConnected) onError();
      });
    }
    watch(node, sync, () => {
      preview.clear();
      onDispose();
      root.edex.webPaneDispose?.(id, instance)?.catch(() => {});
    });
    return sync;
  }

  const watchers = new Set();
  let observer, frame;
  // A closed or parked panel must release its native surface even when
  // Chromium suspends animation frames or another panel fails to update.
  function refresh() {
    for (const sync of [...watchers]) {
      try { sync(); } catch (error) { console.error("Native surface update failed", error); }
    }
  }
  function schedule() {
    if (frame) return;
    // Chromium can suspend animation frames in a covered window.
    const flush = () => {
      clearTimeout(timer);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      refresh();
    };
    const timer = setTimeout(flush, 80);
    frame = requestAnimationFrame(flush);
  }
  function watch(node, sync, dispose) {
    const resize = new ResizeObserver(schedule);
    resize.observe(node);
    const check = () => {
      if (node.isConnected) return sync();
      watchers.delete(check);
      resize.disconnect();
      if (!watchers.size) {
        observer.disconnect();
        observer = null;
        document.removeEventListener("scroll", schedule, true);
        window.removeEventListener("resize", schedule);
      }
      dispose();
    };
    watchers.add(check);
    if (!observer) {
      observer = new MutationObserver(changes => {
        // Meter heights change continuously without moving or covering a surface.
        if (changes?.length && changes.every(change => change.attributeName === "style" &&
            change.target.matches?.(".media-mixer-meter > i"))) return;
        schedule();
      });
      observer.observe(document.body, {subtree:true, childList:true, attributes:true,
        attributeFilter:["hidden","style","class","open"]});
      document.addEventListener("scroll", schedule, true);
      window.addEventListener("resize", schedule);
    }
  }
  root.edexSurfaces = {measure, replaceWorkspace, refresh, watch, createPreview, bindWeb};
})(globalThis);
