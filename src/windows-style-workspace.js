(function (global) {
  "use strict";

  const raw = "https://raw.githubusercontent.com/ramensoftware/";
  const areas = [
    { id: "windows-11-taskbar-styler", key: "taskbar", mod: "Windows 11 Taskbar Styler",
      example: { theme: "CleanSlate", author: "Xerios", source: "example-taskbar",
        image: raw + "windows-11-taskbar-styling-guide/main/Themes/CleanSlate/screenshot.png" } },
    { id: "windows-11-start-menu-styler", key: "start", mod: "Windows 11 Start Menu Styler",
      example: { theme: "Fluent2Inspired", author: "Lockframe", source: "example-start",
        image: raw + "windows-11-start-menu-styling-guide/main/Themes/Fluent2Inspired/screenshot.png" } },
    { id: "windows-11-file-explorer-styler", key: "explorer", mod: "Windows 11 File Explorer Styler",
      example: { theme: "MicaBar", author: "Sand216", source: "example-explorer",
        image: raw + "windows-11-file-explorer-styling-guide/main/Themes/MicaBar/screenshot.png" } },
    { id: "catalog", key: "catalog" }
  ];
  const catalogExamples = ["Notification_Center.png", "Action_Center.png"].map(file => ({
    theme: "WindowGlass", author: "Nathaniel4JC", source: "example-notification",
    image: raw + "windows-11-notification-center-styling-guide/main/Themes/WindowGlass/" + file
  }));
  const apps = [
    ["browser", "●", "browser"], ["editor", "‹›", "editor"], ["files", "▰", "files"],
    ["photos", "◆", "photos"], ["music", "♫", "music"], ["settings", "⚙", "settings"]
  ];
  const colorFields = ["background", "text", "accent"];
  const label = key => `<span data-i18n="studio.winWorkspace.${key}"></span>`;

  function appButton([name, mark, icon], compact = false) {
    return `<button class="style3-app" type="button" aria-pressed="false" ${compact ? `data-i18n-aria-label="studio.winWorkspace.${name}"` : ""}>
      <span class="style3-app-icon" data-app-icon="${icon}" aria-hidden="true">${mark}</span>
      ${compact ? "" : label(name)}</button>`;
  }

  const search = () => `<div class="style3-sim-search"><span aria-hidden="true">⌕</span>${label("search")}</div>`;
  const scenes = {
    taskbar: () => `<div class="style3-taskbar-scene"><div class="style3-taskbar-sample">
      ${search()}<div class="style3-taskbar-apps">${apps.slice(0, 3).map(app => appButton(app, true)).join("")}</div>
      <span class="style3-system-symbols" aria-hidden="true">◉&nbsp; ▰</span></div></div>`,
    start: () => `<div class="style3-start-scene"><div class="style3-start-sample">
      ${search()}
      <div class="style3-start-categories">${label("productivity")}${label("entertainment")}</div>
      <div class="style3-start-group"><strong>${label("pinned")}</strong><div class="style3-app-grid">${apps.map(app => appButton(app)).join("")}</div></div>
      <div class="style3-start-group"><strong>${label("recommended")}</strong><div class="style3-recommended">
        ${appButton(["project", "▰", "files"])}${appButton(["notes", "≡", "editor"])}</div></div>
      <footer>${label("profile")}<span class="style3-system-symbols" aria-hidden="true">⏻</span></footer>
      </div><aside class="style3-phone-sample"><span class="style3-system-symbols" aria-hidden="true">▯</span>${label("phone")}</aside></div>`,
    explorer: () => `<div class="style3-explorer-sample">
      <div class="style3-explorer-tabs"><button type="button" aria-pressed="true">${label("home")}</button><button type="button" aria-pressed="false">${label("project")}</button></div>
      <div class="style3-explorer-navigation"><span aria-hidden="true">‹ &nbsp; ›</span><div class="style3-sim-search">${label("project")}</div>${search()}</div>
      <div class="style3-explorer-command">${label("newFile")} <span aria-hidden="true">⋯</span></div>
      <div class="style3-explorer-content"><span>${label("home")}</span><span>${label("pictures")}</span></div>
      </div>`
  };

  function mount(root, options) {
    root.innerHTML = `
      <div class="studio-style3-tabs" data-id="style3-tabs" role="tablist" data-i18n-aria-label="studio.winWorkspace.areas">
        ${areas.map(area => `<button type="button" id="style3-tab-${area.key}" role="tab" data-style3-area="${area.id}" aria-controls="style3-panel">${label(area.key)}</button>`).join("")}
      </div>
      <div id="style3-panel" role="tabpanel">
        <div class="style3-workspace-grid">
          <div class="style3-visual">
            <div class="style3-preview-header">
              <span class="style3-preview-label">${label("simulation")}</span>
              <div class="style3-compare-choice" role="group" data-i18n-aria-label="studio.winWorkspace.compare">
                <button type="button" data-style3-view="saved">${label("saved")}</button>
                <button type="button" data-style3-view="draft">${label("draft")}</button>
              </div>
            </div>
            <div class="studio-style3-demo" data-id="style3-demo"></div>
            <p class="style3-preview-delta" role="status" hidden></p>
          </div>
          <div class="style3-settings">
            <fieldset class="style3-color-editor" data-id="windhawk-simple-editor">
              <legend data-i18n="studio.winWorkspace.colors"></legend>
              <label class="style3-source">${label("source")}<select data-windhawk-field="mode">
                <option value="theme" data-i18n="studio.winWorkspace.theme"></option><option value="custom" data-i18n="studio.winWorkspace.custom"></option>
              </select></label>
              ${colorFields.map(field => `<label class="style3-color-field">${label(field)}<output data-color-value="${field}"></output>
                <input type="color" data-windhawk-field="${field}"></label>`).join("")}
            </fieldset>
            <section class="style3-mod-card" aria-labelledby="style3-mod-heading">
              <h4 id="style3-mod-heading" data-i18n="studio.winWorkspace.mod"></h4>
              <strong data-style3-mod></strong>
              <p data-style3-mod-status></p>
              <div data-style3-examples></div>
            </section>
            <div class="studio-actions style3-actions"><button type="button" data-act="windhawk-simple-save" class="studio-primary"></button>
              <button type="button" data-act="style3-discard">${label("discard")}</button></div>
            <p class="studio-style3-draft" data-id="style3-draft" role="status"></p>
          </div>
        </div>
        <section class="style3-catalog" hidden></section>
      </div>`;
    const find = selector => root.querySelector(selector);
    const t = (key, args) => options.t(`studio.winWorkspace.${key}`, args);
    const tabs = [...root.querySelectorAll("[data-style3-area]")];
    const viewButtons = [...root.querySelectorAll("[data-style3-view]")];
    const visual = find(".style3-visual");
    const delta = visual.querySelector(".style3-preview-delta");
    const previewHost = options.previewHost;
    const grid = find(".style3-workspace-grid");
    const catalogPanel = find(".style3-catalog");
    if (previewHost) {
      grid.classList.add("style3-workspace-external");
      visual.classList.add("style3-visual-central");
      const editor = find('[data-id="windhawk-simple-editor"]');
      editor.before(find(".style3-actions"));
      previewHost.append(visual, catalogPanel);
    }
    const demo = visual.querySelector('[data-id="style3-demo"]');
    const mode = find('[data-windhawk-field="mode"]');
    let active = areas[1];
    let showing = "draft";
    let feedbackArea = "";

    function example(target, item) {
      const details = document.createElement("details");
      details.className = "style3-example";
      const summary = document.createElement("summary");
      summary.textContent = t("example", { theme: item.theme });
      const figure = document.createElement("figure");
      const caption = document.createElement("figcaption");
      caption.textContent = t("exampleCredit", { theme: item.theme, author: item.author });
      const link = document.createElement("button");
      link.type = "button";
      link.textContent = t("exampleSource");
      link.addEventListener("click", () => options.openLink(item.source));
      details.addEventListener("toggle", () => {
        if (!details.open || figure.querySelector("img")) return;
        const image = document.createElement("img");
        image.alt = t("example", { theme: item.theme });
        image.referrerPolicy = "no-referrer";
        image.addEventListener("error", () => {
          image.hidden = true;
          caption.textContent = t("exampleUnavailable", { theme: item.theme, author: item.author });
        }, { once: true });
        image.src = item.image;
        figure.prepend(image);
      });
      figure.append(caption, link);
      details.append(summary, figure);
      target.append(details);
    }

    function renderCatalog() {
      catalogPanel.innerHTML = `<p data-i18n="studio.winWorkspace.catalogHelp"></p><div class="style3-catalog-grid"></div>`;
      const cards = catalogPanel.querySelector(".style3-catalog-grid");
      ["notifications", "quickSettings"].forEach((key, index) => {
        const card = document.createElement("article");
        card.innerHTML = `<h4>${label(key)}</h4><p>${label(key + "Description")}</p>`;
        example(card, catalogExamples[index]);
        const link = document.createElement("button");
        link.type = "button";
        link.textContent = t("openWindhawk");
        link.addEventListener("click", () => options.openLink("notification-center"));
        card.append(link);
        cards.append(card);
      });
    }

    function renderArea() {
      const catalog = active.key === "catalog";
      grid.hidden = catalog;
      visual.hidden = catalog;
      catalogPanel.hidden = !catalog;
      for (const tab of tabs) {
        const selected = tab.dataset.style3Area === active.id;
        tab.tabIndex = selected ? 0 : -1;
        tab.setAttribute("aria-selected", String(selected));
      }
      find("#style3-panel").setAttribute("aria-labelledby", `style3-tab-${active.key}`);
      if (catalog) {
        renderCatalog();
      } else {
        demo.dataset.styleArea = active.id;
        demo.innerHTML = scenes[active.key]();
        if (active.key === "taskbar") demo.querySelector(".style3-app").setAttribute("aria-pressed", "true");
        find("[data-style3-mod]").textContent = active.mod;
        const examples = find("[data-style3-examples]");
        examples.replaceChildren();
        example(examples, active.example);
      }
      options.translate();
      update();
    }

    function update() {
      if (active.key === "catalog") return;
      const draft = options.choice(active.id, "draft");
      const saved = options.choice(active.id, "saved");
      const defaults = options.defaults(active.id);
      const { paletteFor } = global.BockisWindowsStylePalette;
      const draftPalette = paletteFor(draft, defaults);
      const savedPalette = paletteFor(saved, defaults);
      const palette = showing === "saved" ? savedPalette : draftPalette;
      const differences = colorFields.filter(field => savedPalette[field] !== draftPalette[field]).map(field =>
        `${t(field)}: ${savedPalette[field].toUpperCase()} → ${draftPalette[field].toUpperCase()}`);
      if (saved.mode !== draft.mode) differences.unshift(`${t("source")}: ${t(saved.mode)} → ${t(draft.mode)}`);
      delta.textContent = differences.join(" · ");
      delta.hidden = differences.length === 0;
      for (const [role, color] of Object.entries(palette)) {
        if (typeof color === "string") demo.style.setProperty(`--style3-${role}`, color);
      }
      mode.value = draft.mode;
      for (const field of colorFields) {
        const input = find(`[data-windhawk-field="${field}"]`);
        input.value = draft.mode === "theme" ? defaults[field] : draft[field];
        input.disabled = draft.mode === "theme";
        find(`[data-color-value="${field}"]`).textContent = input.value.toUpperCase();
      }
      for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.style3View === showing));
      find("[data-style3-mod-status]").textContent = options.modStatus(active.id);
      const stage = options.modStage(active.id);
      const actionKey = ["runtime", "mod"].includes(stage) ? `setup.${active.key}`
        : ["diagnostic", "recovery", "incompatible"].includes(stage) ? "checkMod" : `apply.${active.key}`;
      const apply = find('[data-act="windhawk-simple-save"]');
      apply.textContent = t(actionKey);
      apply.disabled = stage === "unsupported";
      const dirty = colorFields.concat("mode").some(field => draft[field] !== saved[field]);
      find('[data-act="style3-discard"]').disabled = !dirty;
      find('[data-id="style3-draft"]').textContent = feedbackArea === active.id ? t("applied") : dirty ? t("draftPending") : "";
    }

    function select(id) {
      active = areas.find(area => area.id === id);
      options.onSelect(id);
      renderArea();
    }
    tabs.forEach(tab => tab.addEventListener("click", () => select(tab.dataset.style3Area)));
    find('[role="tablist"]').addEventListener("keydown", event => {
      const index = tabs.findIndex(tab => tab.dataset.style3Area === active.id);
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    });
    viewButtons.forEach(button => button.addEventListener("click", () => {
      showing = button.dataset.style3View;
      update();
    }));
    find('[data-id="windhawk-simple-editor"]').addEventListener("input", event => {
      const field = event.target.dataset.windhawkField;
      if (!field) return;
      options.onEdit(active.id, field, event.target.value);
      showing = "draft";
      feedbackArea = "";
      update();
    });
    demo.addEventListener("click", event => {
      const item = event.target.closest("button[aria-pressed]");
      if (!item) return;
      for (const button of demo.querySelectorAll("button[aria-pressed]")) {
        button.setAttribute("aria-pressed", String(button === item));
      }
    });
    renderArea();
    return { update, refreshLocale: renderArea, applied(id) { feedbackArea = id; update(); } };
  }

  global.BockisWindowsStyleWorkspace = { mount };
})(window);
