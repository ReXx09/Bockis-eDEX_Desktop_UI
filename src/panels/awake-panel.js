(function (root) {
  "use strict";
  const t = key => root.edexI18n?.t?.("awake." + key) || key;
  function bodyHtml() {
    return `<div class="awake-panel">
      <div class="awake-status" data-awake-status role="status">${t("loading")}</div>
      <div class="awake-modes" role="group" aria-label="${t("mode")}">
        <button type="button" data-awake-mode="off">${t("off")}</button>
        <button type="button" data-awake-mode="system">${t("system")}</button>
        <button type="button" data-awake-mode="display">${t("display")}</button>
      </div>
      <label class="awake-duration">${t("duration")}
        <select data-awake-duration>
          <option value="0">${t("unlimited")}</option>
          <option value="1800">30 min</option>
          <option value="3600">1 h</option>
          <option value="7200">2 h</option>
          <option value="14400">4 h</option>
          <option value="86400">24 h</option>
        </select>
      </label>
    </div>`;
  }
  function bind(card) {
    const host = card?.querySelector(".awake-panel");
    if (!host || host.dataset.bound) return;
    host.dataset.bound = "true";
    const status = host.querySelector("[data-awake-status]");
    const duration = host.querySelector("[data-awake-duration]");
    const render = value => {
      const active = value?.mode !== "off";
      status.textContent = active ? `${t(value.mode)}${value.until ? ` · ${new Date(value.until).toLocaleTimeString()}` : ""}` : t("inactive");
      host.querySelectorAll("[data-awake-mode]").forEach(button => {
        button.classList.toggle("on", button.dataset.awakeMode === value?.mode);
      });
    };
    const refresh = () => root.edex.awakeStatus().then(render).catch(() => { status.textContent = t("error"); });
    host.querySelectorAll("[data-awake-mode]").forEach(button => {
      button.onclick = () => root.edex.awakeSet({ mode: button.dataset.awakeMode, duration: Number(duration.value) }).then(render).catch(() => { status.textContent = t("error"); });
    });
    refresh();
  }
  root.awakePanel = { bodyHtml, bind };
})(globalThis);
