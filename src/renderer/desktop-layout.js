(() => {
  const state = () => window.edexRendererState;

  function snapGap() {
    return gridSize();
  }

  function isInteractiveClickTarget(target) {
    return Boolean(target?.closest?.(
      ".modal_popup, .live-grid-overlay, button, input, select, textarea, a, [contenteditable='true'], [role='dialog'], dialog[open]"
    ));
  }

  function alignGrid(value) {
    const g = gridSize();
    return Math.round(value / g) * g;
  }

  function gridCells(px) {
    return Math.max(0, Math.round(px / gridSize()));
  }

  function cellsPx(count) {
    return Math.max(0, Math.round(count)) * gridSize();
  }

  function alignGridSpan(size, minCells = 2) {
    const g = gridSize();
    const cells = Math.max(minCells, Math.round(Math.max(0, size) / g));
    return cells * g;
  }

  function snapExclusiveEdge(px) {
    return Math.round(px / gridSize()) * gridSize();
  }

  function gridLineOf(exclusiveEdge) {
    return snapExclusiveEdge(exclusiveEdge) - 1;
  }

  function pxFromBox(box) {
    const g = gridSize();
    if (Number.isFinite(Number(box?.gx)) && Number.isFinite(Number(box?.gw))) {
      return {
        x: cellsPx(box.gx),
        y: cellsPx(box.gy),
        w: cellsPx(Math.max(2, box.gw)),
        h: cellsPx(Math.max(2, box.gh))
      };
    }
    const x = alignGrid(pxFromVw(box?.x || 0));
    const y = alignGrid(pxFromVh(box?.y || 0));
    return {
      x,
      y,
      w: alignGridSpan(pxFromVw(box?.w || 16), 2),
      h: alignGridSpan(pxFromVh(box?.h || 10), 2)
    };
  }

  function boxToPx(box) {
    return pxFromBox(box);
  }

  function snapBoxVwVh(box) {
    const px = pxFromBox(box);
    return { ...box, ...pxToGridFields(px.x, px.y, px.w, px.h) };
  }

  function pxToGridFields(x, y, w, h) {
    const g = gridSize();
    const gx = gridCells(x);
    const gy = gridCells(y);
    const gw = Math.max(2, gridCells(w));
    const gh = Math.max(2, gridCells(h));
    return {
      gx,
      gy,
      gw,
      gh,
      x: vw(gx * g),
      y: vh(gy * g),
      w: vw(gw * g),
      h: vh(gh * g)
    };
  }

  function applyBoxPx(target, x, y, w, h) {
    Object.assign(target, pxToGridFields(x, y, w, h));
    return target;
  }

  function rectsTooClose(a, b) {
    // Adjacent grid cells are valid; only a real rectangle intersection blocks placement.
    return a.x < b.x + b.w && a.x + a.w > b.x
      && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function otherCardRects(excludeEl) {
    return [...document.querySelectorAll(".hud-card, .path-card, .desktop-card")]
      .filter((el) => el && el !== excludeEl)
      .map((el) => ({
        x: alignGrid(el.offsetLeft),
        y: alignGrid(el.offsetTop),
        w: alignGridSpan(el.offsetWidth, 2),
        h: alignGridSpan(el.offsetHeight, 2)
      }));
  }

  function overlapsAny(rect, others) {
    return others.some((other) => rectsTooClose(rect, other));
  }

  function resolveMoveNoOverlap(el, x, y, w, h, fallback) {
    const g = gridSize();
    const ws = workspaceRect();
    const others = otherCardRects(el);
    x = alignGrid(x);
    y = alignGrid(y);
    w = alignGridSpan(w, 2);
    h = alignGridSpan(h, 2);
    const wanted = { x, y, w, h };
    if (!overlapsAny(wanted, others)) return { x, y, w, h };

    const candidates = [];
    if (fallback) candidates.push({ x: alignGrid(fallback.x), y: alignGrid(fallback.y) });
    others.forEach((o) => {
      candidates.push(
        { x: alignGrid(o.x + o.w + g), y: alignGrid(o.y) },
        { x: alignGrid(o.x - w - g), y: alignGrid(o.y) },
        { x: alignGrid(o.x), y: alignGrid(o.y + o.h + g) },
        { x: alignGrid(o.x), y: alignGrid(o.y - h - g) },
        { x: alignGrid(o.x + o.w + g), y },
        { x: alignGrid(o.x - w - g), y },
        { x, y: alignGrid(o.y + o.h + g) },
        { x, y: alignGrid(o.y - h - g) }
      );
    });

    let best = fallback ? { x: alignGrid(fallback.x), y: alignGrid(fallback.y), w, h } : wanted;
    let bestD = Infinity;
    candidates.forEach((candidate) => {
      if (candidate.x < 0 || candidate.y < 0 || candidate.x + w > ws.width + g || candidate.y + h > ws.height + g) return;
      const rect = { x: candidate.x, y: candidate.y, w, h };
      if (overlapsAny(rect, others)) return;
      const distance = (candidate.x - x) ** 2 + (candidate.y - y) ** 2;
      if (distance < bestD) {
        bestD = distance;
        best = rect;
      }
    });
    if (overlapsAny(best, others) && fallback) {
      return { x: alignGrid(fallback.x), y: alignGrid(fallback.y), w, h };
    }
    return best;
  }

  function clampResizeNoOverlap(el, left, top, w, h, minW, minH, others = otherCardRects(el)) {
    const g = gridSize();
    w = alignGridSpan(w, gridCells(minW || g * 2));
    h = alignGridSpan(h, gridCells(minH || g * 2));
    others.forEach((o) => {
      const hitsX = left < o.x + o.w && left + w > o.x;
      const hitsY = top < o.y + o.h && top + h > o.y;
      if (!hitsX || !hitsY) return;
      if (left <= o.x && left + w > o.x) {
        w = alignGridSpan(Math.min(w, o.x - left), gridCells(minW || g * 2));
      }
      if (top <= o.y && top + h > o.y) {
        h = alignGridSpan(Math.min(h, o.y - top), gridCells(minH || g * 2));
      }
    });
    while (w > (minW || g * 2) && overlapsAny({ x: left, y: top, w, h }, others)) w -= g;
    while (h > (minH || g * 2) && overlapsAny({ x: left, y: top, w, h }, others)) h -= g;
    return {
      w: Math.max(minW || g * 2, w),
      h: Math.max(minH || g * 2, h)
    };
  }

  function snapAllLayoutToGrid() {
    const current = state();
    Object.keys(current.layout).forEach((id) => {
      if (id === "dock") return; // fixed viewport chrome, not a grid panel
      current.layout[id] = { ...current.layout[id], ...snapBoxVwVh(current.layout[id]) };
    });
    if (current.desktopStage) {
      current.desktopStage = { ...current.desktopStage, ...snapBoxVwVh(current.desktopStage) };
    }
    current.pathCards.forEach((card) => {
      Object.assign(card, snapBoxVwVh(card));
    });
  }

  function currentDisplayLayout() {
    const current = state();
    return {
      displayIndex: current.displayIndex,
      uiScale: current.displayUiScale,
      layoutRevision: Number(current.bootstrap?.settings?.presetLayoutRevision || 0),
      presetViewport: { width: workspaceRect().width, height: workspaceRect().height, grid: gridSize() },
      ...(current.preservePresetGeometry ? { preservePresetGeometry: true, presetTaskDockFixed: current.presetTaskDockFixed !== false } : {}),
      dockEnabled: dockEnabled(),
      dockPosition: current.displayDockSettings?.position || current.settings?.dockPosition || "bottom",
      dockWidth: current.displayDockSettings?.width || current.settings?.dockWidth || 720,
      dockHeight: current.displayDockSettings?.height || current.settings?.dockHeight || 72,
      dockFrameStyle: current.displayDockSettings?.frameStyle || current.settings?.dockFrameStyle || "rounded",
      layout: current.layout,
      desktopStage: current.desktopStage,
      desktopEnabled: current.desktopEnabled !== false,
      desktopLocked: Boolean(current.desktopLocked),
      desktopFilter: current.desktopFilter || "all",
      desktopGrouped: Boolean(current.desktopGrouped),
      desktopFavorites: [...new Set((current.desktopFavorites || []).map((path) => String(path || "").trim()).filter(Boolean))],
      desktopSymbolStyle: current.desktopSymbolStyle || "bockis",
      desktopIconScale: Math.max(0.6, Math.min(2, Number(current.desktopIconScale) || Number(current.settings.desktopIconScale) || 1)),
      desktopFontScale: Math.max(0.7, Math.min(1.8, Number(current.desktopFontScale) || Number(current.settings.desktopFontScale) || 1)),
      desktopTabId: current.desktopTabId || "classify",
      desktopFolderTabs: (current.desktopFolderTabs || []).map((tab) => ({
        id: tab.id,
        path: tab.path,
        name: tab.name
      })),
      pathCards: current.pathCards.map((card) => ({
        id: card.id,
        path: card.path,
        name: card.name || "",
        x: card.x,
        y: card.y,
        w: card.w,
        h: card.h,
        treeWidth: Number.isFinite(Number(card.treeWidth)) ? Number(card.treeWidth) : 192,
        gx: card.gx,
        gy: card.gy,
        gw: card.gw,
        gh: card.gh,
        locked: Boolean(card.locked),
        minimized: Boolean(card.minimized),
        fixedDisplayId: Number.isFinite(Number(card.fixedDisplayId)) ? Number(card.fixedDisplayId) : null,
        iconView: card.iconView === "list" ? "list" : "grid",
        fontScale: Math.max(0.7, Math.min(1.8, Number(card.fontScale) || 1)),
        fileIconScale: Math.max(0.6, Math.min(2, Number(card.fileIconScale) || Number(current.settings.pathIconScale) || 1)),
        fileFontScale: Math.max(0.7, Math.min(1.8, Number(card.fileFontScale) || Number(current.settings.pathFontScale) || 1)),
        bg: card.bg || "",
        activeTabId: card.activeTabId || `${card.id}:root`,
        tabs: ensurePathTabs(card).map((tab) => ({
          id: tab.id,
          path: tab.path,
          name: tab.name || "",
          iconView: tab.iconView === "list" ? "list" : "grid"
        }))
      })),
      desktopBg: current.desktopStage?.bg || "",
      iconPositions: current.iconPositions,
      iconView: current.iconView
    };
  }

  let staleReloadRequested = false;
  function persistLayout() {
    return Promise.resolve(window.edex.saveDisplayLayout(currentDisplayLayout())).catch((error) => {
      // Another monitor loaded a preset; this window must reload instead of writing an outdated layout.
      if (!/älteren Preset-Sitzung/.test(String(error?.message || error))) throw error;
      if (!staleReloadRequested) {
        staleReloadRequested = true;
        window.edex.logAction?.("layout.stale_reload", "Layout einer älteren Preset-Sitzung verworfen; Fenster wird neu geladen");
        window.location.reload();
      }
      return false;
    });
  }

  function showSnapGuides(guides) {
    const box = document.getElementById("snap-guides");
    if (!box) return;
    const g = gridSize();
    box.classList.add("on");
    box.style.backgroundSize = `${g}px ${g}px`;
    box.innerHTML = (guides || []).map((item) => {
      const pos = gridLineOf(item.line == null ? item.pos : item.line + 1);
      const cls = `snap-guide ${item.type}${item.ref ? " ref" : ""}${item.match ? " match" : ""}`;
      const label = item.label
        ? `<span class="snap-label">${escapeHtml(item.label)}</span>`
        : "";
      return item.type === "v"
        ? `<div class="${cls}" style="left:${pos}px">${label}</div>`
        : `<div class="${cls}" style="top:${pos}px">${label}</div>`;
    }).join("");
  }

  function collectSnapTargets(excludeEl) {
    const gap = snapGap();
    const ws = workspaceRect();
    const edgesX = [];
    const edgesY = [];
    document.querySelectorAll(".hud-card, .path-card, .desktop-card").forEach((el) => {
      if (el === excludeEl) return;
      const left = alignGrid(el.offsetLeft);
      const top = alignGrid(el.offsetTop);
      const right = left + alignGridSpan(el.offsetWidth, 2);
      const bottom = top + alignGridSpan(el.offsetHeight, 2);
      edgesX.push({ left, right });
      edgesY.push({ top, bottom });
    });
    return { edgesX, edgesY, gap, ws };
  }

  function referenceGuides(ws) {
    const midX = snapExclusiveEdge(ws.width / 2);
    const midY = snapExclusiveEdge(ws.height / 2);
    return [
      { type: "v", pos: midX, ref: true, label: "中" },
      { type: "h", pos: midY, ref: true, label: "中" }
    ];
  }

  function magneticSnap(el, x, y, w, h, pointer) {
    const { edgesX, edgesY, gap, ws } = collectSnapTargets(el);
    const nearLeft = pointer && pointer.x < 40;
    const nearRight = pointer && pointer.x > window.innerWidth - 40;
    const nearTop = pointer && pointer.y < 40;
    const nearBottom = pointer && pointer.y > window.innerHeight - 40;
    w = alignGridSpan(w, 2);
    h = alignGridSpan(h, 2);
    let nextX = alignGrid(x);
    let nextY = alignGrid(y);
    const guides = [];
    const threshold = gap * 0.55;

    for (const edge of edgesX) {
      const dockRight = edge.right + gap;
      const dockLeft = edge.left - gap - w;
      if (Math.abs(nextX - dockRight) <= threshold) {
        nextX = dockRight;
        guides.push({ type: "v", pos: dockRight });
      } else if (Math.abs(nextX - dockLeft) <= threshold) {
        nextX = dockLeft;
        guides.push({ type: "v", pos: nextX + w });
      }
    }
    for (const edge of edgesY) {
      const dockBelow = edge.bottom + gap;
      const dockAbove = edge.top - gap - h;
      if (Math.abs(nextY - dockBelow) <= threshold) {
        nextY = dockBelow;
        guides.push({ type: "h", pos: dockBelow });
      } else if (Math.abs(nextY - dockAbove) <= threshold) {
        nextY = dockAbove;
        guides.push({ type: "h", pos: nextY + h });
      }
    }

    const constrained = constrainPanelPosition(el, nextX, nextY, w, h);
    nextX = alignGrid(constrained.x);
    nextY = alignGrid(constrained.y);
    if (!(nearLeft || nearRight || nearTop || nearBottom)) {
      const resolved = resolveMoveNoOverlap(el, nextX, nextY, w, h, {
        x: el.offsetLeft,
        y: el.offsetTop
      });
      const reclamped = constrainPanelPosition(el, resolved.x, resolved.y, w, h);
      nextX = alignGrid(reclamped.x);
      nextY = alignGrid(reclamped.y);
    }
    guides.push(
      { type: "v", pos: nextX, match: true },
      { type: "v", pos: nextX + w, match: true },
      { type: "h", pos: nextY, match: true },
      { type: "h", pos: nextY + h, match: true }
    );
    return { x: nextX, y: nextY, guides: [...referenceGuides(ws), ...guides] };
  }

  function gridMinSize(px) {
    const g = gridSize();
    return Math.max(g * 2, alignGridSpan(px, 2));
  }

  function magneticResize(el, original, delta, corner, minW, minH, previous = original) {
    const gap = snapGap();
    const ws = workspaceRect();
    const zone = panelZoneRect(el);
    const g = gridSize();
    const west = corner.endsWith("w");
    const north = corner.startsWith("n");
    // Reflect the moving axes so the existing overlap limiter always resizes
    // towards the right and bottom while keeping the opposite corner anchored.
    const left = west ? -(original.x + original.w) : original.x;
    const top = north ? -(original.y + original.h) : original.y;
    const others = otherCardRects(el).map(box => ({
      ...box, x: west ? -(box.x + box.w) : box.x, y: north ? -(box.y + box.h) : box.y
    }));
    const maxRight = west ? -zone.x : zone.x + zone.width;
    const maxBottom = north ? -zone.y : zone.y + zone.height;
    const snapEdge = (desired, targets, limit, anchor, minimum) => {
      const snapped = targets.reduce((best, target) =>
        Math.abs(target - desired) < Math.abs(best - desired) ? target : best, Infinity);
      const edge = Math.abs(snapped - desired) <= g * .55 ? snapped : desired;
      return Math.max(anchor + minimum, Math.min(Math.floor(limit / g) * g, snapExclusiveEdge(edge)));
    };
    const right = snapEdge(left + original.w + (west ? -delta.x : delta.x), others.map(box => box.x - gap), maxRight, left, minW);
    const bottom = snapEdge(top + original.h + (north ? -delta.y : delta.y), others.map(box => box.y - gap), maxBottom, top, minH);
    const size = clampResizeNoOverlap(el, left, top, right - left, bottom - top, minW, minH, others);
    const next = overlapsAny({ x: left, y: top, ...size }, others) ? previous : {
      x: west ? -left - size.w : left, y: north ? -top - size.h : top, ...size
    };
    return { ...next, guides: [
      ...referenceGuides(ws),
      { type: "v", pos: west ? next.x : next.x + next.w, match: true },
      { type: "h", pos: north ? next.y : next.y + next.h, match: true }
    ] };
  }

  function neighborDisplay(direction) {
    const current = state();
    const mine = current.displays.find((display) => display.id === current.displayId);
    if (!mine) return null;
    const candidates = current.displays.filter((display) => display.id !== current.displayId);
    if (direction === "left") {
      return candidates
        .filter((display) => display.bounds.x + display.bounds.width <= mine.bounds.x + 48)
        .sort((a, b) => b.bounds.x - a.bounds.x)[0] || null;
    }
    if (direction === "right") {
      return candidates
        .filter((display) => display.bounds.x >= mine.bounds.x + mine.bounds.width - 48)
        .sort((a, b) => a.bounds.x - b.bounds.x)[0] || null;
    }
    if (direction === "up") {
      return candidates
        .filter((display) => display.bounds.y + display.bounds.height <= mine.bounds.y + 48)
        .sort((a, b) => b.bounds.y - a.bounds.y)[0] || null;
    }
    return candidates
      .filter((display) => display.bounds.y >= mine.bounds.y + mine.bounds.height - 48)
      .sort((a, b) => a.bounds.y - b.bounds.y)[0] || null;
  }

  async function maybeTransferCard(el, x, y, w, h, opts) {
    const g = gridSize();
    const ws = workspaceRect();
    let target = null;
    let placeX = g;
    let placeY = g;
    const outLeft = x <= -g || (opts.clientX != null && opts.clientX < 12);
    const outRight = x + w >= ws.width + g || (opts.clientX != null && opts.clientX > window.innerWidth - 12);
    const outUp = y <= -g || (opts.clientY != null && opts.clientY < 12);
    const outDown = y + h >= ws.height + g || (opts.clientY != null && opts.clientY > window.innerHeight - 12);
    if (outLeft) {
      target = neighborDisplay("left");
      placeX = Math.max(g, alignGrid(ws.width - w - g));
    } else if (outRight) {
      target = neighborDisplay("right");
      placeX = g;
    } else if (outUp) {
      target = neighborDisplay("up");
      placeY = Math.max(g, alignGrid(ws.height - h - g));
    } else if (outDown) {
      target = neighborDisplay("down");
      placeY = g;
    }
    if (!target || !opts.widgetType) return false;
    if (opts.widgetType === "desktop" && !target.primary) {
      toast("系統桌面僅能顯示在主顯示器");
      return false;
    }
    const placed = pxToGridFields(placeX, placeY, w, h);
    const widget = {
      type: opts.widgetType,
      id: opts.widgetId,
      data: opts.widgetData,
      ...placed
    };
    const result = await window.edex.transferWidget(target.id, widget);
    if (result?.ok) {
      opts.onTransferred?.();
      toast(`已移至 ${target.label}`);
      return true;
    }
    if (result?.message) toast(result.message);
    return false;
  }

  function workspaceRect() {
    const workspace = document.getElementById("workspace");
    return {
      width: workspace?.clientWidth || window.innerWidth,
      height: workspace?.clientHeight || window.innerHeight
    };
  }

  function panelZoneMode(el) {
    const id = el?.dataset?.panelId;
    return state().settings.windowZoneEnabled !== false && state().settings.edgeZoneEnabled !== false && id && state().layout[id]?.zone === "edge" ? "edge" : "workspace";
  }

  function centralZoneRect(marginOverride = null, geometry = null) {
    const ws = geometry?.workspace || workspaceRect();
    if (!marginOverride && state().settings.windowZoneEnabled === false) return { x: 0, y: 0, width: ws.width, height: ws.height };
    const margins = marginOverride || state().settings.windowZoneMargins || {};
    const raster = (value) => Math.max(0, Math.min(45, Math.round(Number(value) || 0)));
    const grid = geometry?.grid || gridSize();
    const gridWidth = Math.floor(ws.width / grid) * grid;
    const gridHeight = Math.floor(ws.height / grid) * grid;
    const left = raster(margins.left) * grid;
    const top = raster(margins.top) * grid;
    const right = gridWidth - raster(margins.right) * grid;
    const bottom = gridHeight - raster(margins.bottom) * grid;
    return {
      x: left,
      y: top,
      width: Math.max(grid * 2, right - left),
      height: Math.max(grid * 2, bottom - top)
    };
  }

  function panelZoneRect(el) {
    const ws = workspaceRect();
    if (state().settings.windowZoneEnabled === false
      || (panelZoneMode(el) === "edge" && state().settings.edgeZoneEnabled !== false)) {
      return { x: 0, y: 0, width: ws.width, height: ws.height };
    }
    return centralZoneRect();
  }

  function constrainPanelPosition(el, x, y, w, h) {
    const current = state();
    const ws = workspaceRect();
    if (current.settings.windowZoneEnabled === false) {
      return {
        x: Math.max(0, Math.min(ws.width - w, x)),
        y: Math.max(0, Math.min(ws.height - h, y))
      };
    }
    if (panelZoneMode(el) === "workspace" || current.settings.edgeZoneEnabled === false) {
      const zone = centralZoneRect();
      return {
        x: Math.max(zone.x, Math.min(zone.x + zone.width - w, x)),
        y: Math.max(zone.y, Math.min(zone.y + zone.height - h, y))
      };
    }
    const central = centralZoneRect();
    const regions = [
      { x: 0, y: 0, width: central.x, height: ws.height },
      { x: central.x + central.width, y: 0, width: ws.width - central.x - central.width, height: ws.height },
      { x: 0, y: 0, width: ws.width, height: central.y },
      { x: 0, y: central.y + central.height, width: ws.width, height: ws.height - central.y - central.height }
    ];
    const candidates = regions
      .filter((region) => region.width >= w && region.height >= h)
      .map((region) => ({
        x: Math.max(region.x, Math.min(region.x + region.width - w, x)),
        y: Math.max(region.y, Math.min(region.y + region.height - h, y))
      }));
    return candidates.sort(
      (a, b) => ((a.x - x) ** 2 + (a.y - y) ** 2) - ((b.x - x) ** 2 + (b.y - y) ** 2)
    )[0] || { x: 0, y: 0 };
  }

  function findPanelZonePosition(el) {
    const current = state();
    const id = el?.dataset?.panelId;
    if (!id || !current.layout[id]) return null;
    const box = pxFromBox(current.layout[id]);
    const ws = workspaceRect();
    const central = centralZoneRect();
    const regions = panelZoneMode(el) === "edge" && current.settings.edgeZoneEnabled !== false
      ? [
        { x: 0, y: 0, width: central.x, height: ws.height },
        { x: central.x + central.width, y: 0, width: ws.width - central.x - central.width, height: ws.height },
        { x: 0, y: 0, width: ws.width, height: central.y },
        { x: 0, y: central.y + central.height, width: ws.width, height: ws.height - central.y - central.height }
      ]
      : [central];
    const others = occupiedLayoutRects({ panelId: id });
    const g = gridSize();
    const keepSize = id === "taskdock";
    const placementRegions = keepSize
      ? regions.filter((region) => region.width >= box.w && region.height >= box.h)
      : regions;
    const usableRegions = placementRegions.filter((region) => region.width >= g * 2 && region.height >= g * 2);
    if (!usableRegions.length) return null;
    const centerX = box.x + box.w / 2;
    const centerY = box.y + box.h / 2;
    const regionDistance = (region) => {
      const dx = Math.max(region.x - centerX, 0, centerX - (region.x + region.width));
      const dy = Math.max(region.y - centerY, 0, centerY - (region.y + region.height));
      return dx * dx + dy * dy;
    };
    const preferredRegion = usableRegions.slice().sort(
      (a, b) => regionDistance(a) - regionDistance(b)
        || (b.width * b.height) - (a.width * a.height)
    )[0];
    const safeW = keepSize ? box.w : Math.max(g * 2, Math.min(box.w, Math.floor(preferredRegion.width / g) * g));
    const safeH = keepSize ? box.h : Math.max(g * 2, Math.min(box.h, Math.floor(preferredRegion.height / g) * g));
    const fitsZone = (x, y, w = safeW, h = safeH) => regions.some((region) => (
      x >= region.x && y >= region.y
      && x + w <= region.x + region.width + g
      && y + h <= region.y + region.height + g
    ));
    const currentPosition = constrainPanelPosition(el, box.x, box.y, safeW, safeH);
    const safeCurrent = { x: box.x, y: box.y, w: safeW, h: safeH };
    if (fitsZone(box.x, box.y, safeW, safeH) && !overlapsAny(safeCurrent, others)) return safeCurrent;

    let best = null;
    let bestDistance = Infinity;
    for (const region of placementRegions) {
      if (region.width < safeW || region.height < safeH) continue;
      const maxX = Math.max(region.x, region.x + region.width - safeW);
      const maxY = Math.max(region.y, region.y + region.height - safeH);
      for (let y = alignGrid(region.y); y <= maxY; y += g) {
        for (let x = alignGrid(region.x); x <= maxX; x += g) {
          const candidate = { x, y, w: safeW, h: safeH };
          if (overlapsAny(candidate, others)) continue;
          const distance = (x - currentPosition.x) ** 2 + (y - currentPosition.y) ** 2;
          if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
          }
        }
      }
    }
    if (best) return best;
    return null;
  }

  function repositionPanelInZone(el) {
    const current = state();
    const id = el?.dataset?.panelId;
    if (!id || !current.layout[id]) return false;
    const previous = pxFromBox(current.layout[id]);
    const next = findPanelZonePosition(el);
    if (!next) return false;
    el.style.left = `${next.x}px`;
    el.style.top = `${next.y}px`;
    el.style.width = `${next.w}px`;
    el.style.height = `${next.h}px`;
    applyBoxPx(current.layout[id], next.x, next.y, next.w, next.h);
    return next.x !== previous.x || next.y !== previous.y || next.w !== previous.w || next.h !== previous.h;
  }

  function clampPanelToZone(el) {
    const current = state();
    const id = el?.dataset?.panelId;
    if (!id || !current.layout[id]) return false;
    return repositionPanelInZone(el);
  }

  function syncDesktopChrome() {
    const current = state();
    const filterBar = document.getElementById("desk-filter-bar");
    const pathText = document.getElementById("desktop-path-text");
    const folderTab = activeDesktopFolderTab();
    const onClassify = !folderTab;
    if (filterBar) filterBar.hidden = !onClassify;
    if (pathText) {
      const shown = folderTab?.path || current.bootstrap?.desktop || "";
      pathText.textContent = shown;
      pathText.title = shown;
    }
    renderDeskTabs();
    syncDeskFilters();
  }

  function syncDeskFilters() {
    const current = state().desktopFilter || "all";
    document.querySelectorAll("[data-desk-filter]").forEach((button) => {
      button.classList.toggle("on", button.dataset.deskFilter === current);
    });
  }

  function renderGroupedDesktop(stage, all, buckets, view, fileOpts) {
    stage.classList.remove("view-list", "view-grid");
    stage.classList.add("view-grouped");
    // A user-assigned category wins over the original type for grouped views.
    // Individual filters (e.g. "Documents") still include these items when chosen.
    const bucketItems = (bucket) => all.filter((item) =>
      matchesDeskFilter(item, bucket.id) && (
        bucket.id.startsWith("c_") || !window.edexDesktopCustomizations?.isCategorized(item)
      ));
    const visibleBuckets = buckets.filter((bucket) => bucketItems(bucket).length > 0);
    const list = visibleBuckets.length ? visibleBuckets : buckets;
    stage.innerHTML = list.map((bucket) => {
      const count = bucketItems(bucket).length;
      const label = window.edexI18n?.translateDynamic?.(bucket.label) || bucket.label;
      return `<section class="desk-group" data-bucket="${bucket.id}"><h4>${escapeHtml(label)}<em>${count}</em></h4><div class="desk-group-items"></div></section>`;
    }).join("");
    list.forEach((bucket) => {
      const inner = stage.querySelector(`[data-bucket="${bucket.id}"] .desk-group-items`);
      if (!inner) return;
      const items = bucketItems(bucket);
      if (!items.length) {
        inner.className = "desk-group-items";
        const label = window.edexI18n?.translateDynamic?.(bucket.label) || bucket.label;
        const locale = window.edexI18n?.locale?.() || "de";
        const empty = locale === "zh-Hant" ? `沒有${bucket.label}` : locale === "en" ? `No ${label}` : `Keine ${label}`;
        inner.innerHTML = `<p class="path-empty">${escapeHtml(empty)}</p>`;
        return;
      }
      fillIconStage(inner, items, { draggable: false, view, ...fileOpts });
    });
    bindFileStage(stage, fileOpts);
  }

  async function renderDesktopFolderTab(stage, folderTab, view, arrange) {
    stage.classList.remove("view-grouped");
    const symbolStyle = state().desktopSymbolStyle;
    const iconMode = symbolStyle === "bockis" ? false : "originals";
    if (!folderTab.listing || folderTab.listingIconMode !== iconMode) {
      stage.innerHTML = `<p class="path-empty">${escapeHtml(window.edexI18n?.translateDynamic?.("讀取中…") || "Loading …")}</p>`;
      await loadFolderTabListing(folderTab, iconMode);
      if (state().desktopSymbolStyle !== symbolStyle || activeDesktopFolderTab() !== folderTab) return;
    }
    const fileOpts = {
      destDir: folderTab.path || "",
      desktopActions: true,
      symbolStyle,
      onRefresh: async () => {
        folderTab.listing = null;
        await arrange();
      }
    };
    if (folderTab.listingError) {
      stage.innerHTML = `<p class="path-empty">${escapeHtml(folderTab.listingError)}</p>`;
      bindFileStage(stage, fileOpts);
      return true;
    }
    const items = listingItems(folderTab.listing);
    if (!items.length) {
      stage.innerHTML = `<p class="path-empty">${escapeHtml(window.edexI18n?.translateDynamic?.("此資料夾沒有可顯示的項目") || "This folder has no items to display")}</p>`;
      bindFileStage(stage, fileOpts);
      return true;
    }
    fillIconStage(stage, items, { draggable: false, view, ...fileOpts });
    return true;
  }

  function applyTheme(theme, wallpaperId, options = {}) {
    const current = state();
    if (!options.preview) current.theme = theme;
    const c = theme.colors || {};
    const r = c.r ?? 170;
    const g = c.g ?? 207;
    const b = c.b ?? 209;
    const panelBase = c.black || "#000000";
    const panelLight = c.light_black || "#05080d";
    const opacity = Math.max(0.5, Math.min(1, (Number(current.settings.panelOpacity) || 100) / 100));
    const surfaceRgb = String(panelLight).match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    const panelSurface = surfaceRgb
      ? `rgba(${parseInt(surfaceRgb[1], 16)}, ${parseInt(surfaceRgb[2], 16)}, ${parseInt(surfaceRgb[3], 16)}, ${opacity})`
      : panelLight;
    const panelMatch = String(panelBase).replace(/^#/, "").match(/^([0-9a-f]{6})$/i);
    const panelLuma = panelMatch
      ? (parseInt(panelMatch[1].slice(0, 2), 16) * 0.299
        + parseInt(panelMatch[1].slice(2, 4), 16) * 0.587
        + parseInt(panelMatch[1].slice(4, 6), 16) * 0.114)
      : 0;
    const accentHex = `#${[r, g, b].map((part) => Math.max(0, Math.min(255, Number(part) || 0)).toString(16).padStart(2, "0")).join("")}`;
    const textColor = /^#[0-9a-f]{6}$/i.test(c.text || "") ? c.text : accentHex;
    const textRgb = [1, 3, 5].map((index) => parseInt(textColor.slice(index, index + 2), 16));
    const panelText = c.text ? textColor : (panelLuma > 150 ? "#101820" : "#d7f8ff");
    document.documentElement.style.setProperty("--color_r", r);
    document.documentElement.style.setProperty("--color_g", g);
    document.documentElement.style.setProperty("--color_b", b);
    document.documentElement.style.setProperty("--color_text_r", textRgb[0]);
    document.documentElement.style.setProperty("--color_text_g", textRgb[1]);
    document.documentElement.style.setProperty("--color_text_b", textRgb[2]);
    document.documentElement.style.setProperty("--color_text", textColor);
    // Optional role-specific colors fall back to the original UI text color.
    for (const [role, source] of [
      ["heading", c.heading], ["secondary", c.secondaryText], ["button", c.buttonText]
    ]) {
      const chosen = /^#[0-9a-f]{6}$/i.test(source || "") ? source : textColor;
      document.documentElement.style.setProperty(`--color_${role}_text`, chosen);
    }
    document.documentElement.style.setProperty("--color_black", panelBase);
    document.documentElement.style.setProperty("--color_light_black", panelLight);
    document.documentElement.style.setProperty("--color_grey", c.grey || "#262828");
    document.documentElement.style.setProperty("--color_red", c.red || "#ff3c3c");
    document.documentElement.style.setProperty("--color_yellow", c.yellow || "#ffd23c");
    document.documentElement.style.setProperty("--font_main", `"${theme.cssvars?.font_main || "United Sans Medium"}", "Rajdhani", "Segoe UI", sans-serif`);
    document.documentElement.style.setProperty("--font_main_light", `"${theme.cssvars?.font_main_light || theme.cssvars?.font_main || "United Sans Light"}", "Rajdhani", "Segoe UI", sans-serif`);
    document.documentElement.style.setProperty("--panel-opacity", String(opacity));
    document.documentElement.style.setProperty("--panel-radius", theme.panelStyle === "rounded" ? "14px" : theme.panelStyle === "glass" ? "8px" : "2px");
    document.documentElement.style.setProperty("--panel-bg", panelBase);
    document.documentElement.style.setProperty("--panel-surface", panelSurface);
    document.documentElement.style.setProperty("--panel-content", panelBase);
    document.documentElement.style.setProperty("--panel-text", panelText);
    document.documentElement.style.setProperty("--panel-border", `rgba(${r}, ${g}, ${b}, 0.28)`);
    document.documentElement.style.setProperty("--panel-border-strong", `rgba(${r}, ${g}, ${b}, 0.55)`);
    const scrollbar = theme.scrollbar || {};
    const scrollbarVariant = ["neon", "square", "minimal", "glass"].includes(scrollbar.variant) ? scrollbar.variant : "neon";
    const scrollbarColor = /^#[0-9a-f]{6}$/i.test(scrollbar.color || "") ? scrollbar.color : accentHex;
    document.documentElement.style.setProperty("--scrollbar-thumb", scrollbarColor);
    document.documentElement.style.setProperty("--scrollbar-track", panelLight);
    if (document.documentElement && document.documentElement.dataset) {
      document.documentElement.dataset.scrollbarStyle = scrollbarVariant;
      // Settings contains both theme surfaces and a fixed dark preview header.
      // Mark light themes so navigation remains readable without recoloring the preview.
      const surfaceLuma = surfaceRgb ? (parseInt(surfaceRgb[1], 16) * .299 + parseInt(surfaceRgb[2], 16) * .587 + parseInt(surfaceRgb[3], 16) * .114) : panelLuma;
      document.documentElement.dataset.themeSurface = surfaceLuma > 150 ? "light" : "dark";
    }
    document.documentElement.style.setProperty("--snap-gap", `${snapGap()}px`);
    applyUiMetrics();
    window.__edexTheme = theme;
    window.edexFrameLayouts?.applyVariables?.(document.documentElement, theme);
    window.edexFrameLayouts?.decorate?.(document, theme);

    const displayId = String(current.displayId ?? window.edex?.displayId ?? "");
    const perDisplayWallpaper = current.settings.desktopSyncAcrossDisplays === false
      ? current.settings.displayWallpapers?.[displayId]
      : null;
    const wp = perDisplayWallpaper || wallpaperId || current.settings.wallpaper || "grid";
    const wallpaperClass = perDisplayWallpaper ? " per-display-wallpaper" : "";
    const nativeGridClass = current.settings.desktopMouseMode !== "overlay" && wp === "grid" ? " native-grid-background" : "";
    const interactionClasses = [...document.body.classList].filter((name) => name.startsWith("is-"));
    document.body.className = [
      `desktop-shell wp-${wp} icon-pack-${current.settings.desktopIconPack || "standard"} cursor-pack-${current.settings.desktopCursorPack || "system"} contrast-${current.settings.contrastMode || "standard"} panel-style-${theme.panelStyle || "square"}${wallpaperClass}${nativeGridClass}`,
      ...interactionClasses
    ].join(" ");
    window.edexScenes?.sync?.(current.settings, wp);
    if (!options.preview) {
      const windowsThemeSync = window.edex?.applyWindowsTheme?.({
        action: "sync",
        rgb: { r: c.r ?? 170, g: c.g ?? 207, b: c.b ?? 209 }
      });
      windowsThemeSync?.then?.((result) => {
        if (!result?.applied) window.edex?.logError?.("windows-theme-sync", result?.error || "Windows theme sync failed");
      }).catch?.((error) => window.edex?.logError?.("windows-theme-sync", error?.message || String(error)));
    }
  }

  window.edexDesktopLayout = {
    applyTheme,
    snapGap,
    alignGrid,
    gridCells,
    cellsPx,
    alignGridSpan,
    snapExclusiveEdge,
    gridLineOf,
    pxFromBox,
    boxToPx,
    snapBoxVwVh,
    pxToGridFields,
    applyBoxPx,
    rectsTooClose,
    otherCardRects,
    overlapsAny,
    resolveMoveNoOverlap,
    clampResizeNoOverlap,
    snapAllLayoutToGrid,
    currentDisplayLayout,
    persistLayout,
    showSnapGuides,
    collectSnapTargets,
    referenceGuides,
    magneticSnap,
    gridMinSize,
    magneticResize,
    neighborDisplay,
    maybeTransferCard,
    workspaceRect,
    panelZoneMode,
    centralZoneRect,
    panelZoneRect,
    constrainPanelPosition,
    findPanelZonePosition,
    isInteractiveClickTarget,
    repositionPanelInZone,
    clampPanelToZone,
    syncDesktopChrome,
    syncDeskFilters,
    renderGroupedDesktop,
    renderDesktopFolderTab
  };
})();
