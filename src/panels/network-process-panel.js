(function (root) {
  "use strict";

  const t = key => root.edexI18n?.t?.("networkProcess." + key) || key;
  const escape = value => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const endpoint = (address, port) => {
    const value = String(address || "-");
    return value.includes(":") && !value.startsWith("[")
      ? `[${value}]:${port || "-"}`
      : `${value}:${port || "-"}`;
  };

  function bodyHtml() {
    return `<div class="network-process-panel">
      <div class="network-process-toolbar">
        <input type="search" data-network-process-search placeholder="${t("search")}" aria-label="${t("search")}" />
        <select data-network-process-filter aria-label="${t("filter")}">
          <option value="all">${t("all")}</option>
          <option value="outgoing">${t("outgoing")}</option>
          <option value="incoming">${t("incoming")}</option>
          <option value="local">${t("local")}</option>
        </select>
        <button type="button" data-network-process-refresh>${t("refresh")}</button>
      </div>
      <div class="network-process-status" data-network-process-status role="status">${t("loading")}</div>
      <div class="network-process-list" data-network-process-list></div>
    </div>`;
  }

  function bind(card) {
    const host = card?.querySelector(".network-process-panel");
    if (!host || host.dataset.bound) return;
    host.dataset.bound = "true";
    const search = host.querySelector("[data-network-process-search]");
    const filter = host.querySelector("[data-network-process-filter]");
    const refreshButton = host.querySelector("[data-network-process-refresh]");
    const status = host.querySelector("[data-network-process-status]");
    const list = host.querySelector("[data-network-process-list]");
    let rows = [];
    let timer = 0;
    let request = 0;

    const render = () => {
      const query = search.value.trim().toLowerCase();
      const direction = filter.value;
      const visible = rows.filter(row => {
        const text = `${row.process} ${row.pid} ${row.address} ${row.localAddress}`.toLowerCase();
        return (direction === "all" || row.direction === direction) && (!query || text.includes(query));
      });
      if (!visible.length) {
        list.innerHTML = `<div class="network-process-empty">${t("empty")}</div>`;
        return;
      }
      const groups = new Map();
      for (const row of visible) {
        const key = `${row.process || "UNKNOWN"}:${row.pid || 0}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
      list.innerHTML = [...groups.values()].map(group => {
        const first = group[0];
        return `<section class="network-process-group">
          <header><strong>${escape(first.process || "UNKNOWN")}</strong><span>PID ${escape(first.pid)}</span><b>${group.length}</b></header>
          ${group.map(row => `<div class="network-process-row ${escape(row.direction || "")}">
            <span class="network-process-direction">${escape(String(row.direction || "").toUpperCase())}</span>
            <span>${escape(endpoint(row.localAddress, row.localPort))}</span>
            <span>→ ${escape(endpoint(row.address, row.port))}</span>
          </div>`).join("")}
        </section>`;
      }).join("");
    };

    const refresh = async () => {
      const current = ++request;
      status.textContent = t("loading");
      try {
        const result = await root.edex?.getLiveConnections?.();
        if (current !== request || !host.isConnected) return;
        rows = Array.isArray(result) ? result : [];
        status.textContent = `${rows.length} ${t("connections")}`;
        render();
      } catch (error) {
        if (current !== request || !host.isConnected) return;
        rows = [];
        status.textContent = t("error");
        list.innerHTML = `<div class="network-process-empty">${escape(error?.message || t("error"))}</div>`;
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => { await refresh(); schedule(); }, 5000);
    };
    search.addEventListener("input", render);
    filter.addEventListener("change", render);
    refreshButton.addEventListener("click", async () => { await refresh(); schedule(); });
    refresh();
    schedule();
    host.addEventListener("DOMNodeRemoved", () => clearTimeout(timer), { once: true });
  }

  root.networkProcessPanel = { bodyHtml, bind };
})(globalThis);
