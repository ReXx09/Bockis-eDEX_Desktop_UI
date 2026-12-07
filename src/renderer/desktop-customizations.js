(() => {
  "use strict";
  let config = { version: 1, categories: [], items: {}, favorites: [] };
  let revision = "";
  let savedFile = "";
  let external = false;
  let changed = null;

  const translate = (key, fallback) => window.edexI18n?.t?.(`desktopCustom.${key}`) || fallback;
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const keyFor = (item) => {
    const itemPath = String(typeof item === "string" ? item : item?.path || "").trim().toLowerCase();
    const root = String(window.edexRendererState?.bootstrap?.desktop || "").trim().toLowerCase().replace(/[\\/]+$/, "");
    if (root && (itemPath.startsWith(`${root}\\`) || itemPath.startsWith(`${root}/`))) {
      return `desktop://${itemPath.slice(root.length + 1).replace(/\\/g, "/")}`;
    }
    return itemPath;
  };
  const dataFor = (item) => config.items[keyFor(item)] || config.items[String(item?.path || "").trim().toLowerCase()] || {};
  const notify = () => { if (typeof changed === "function") changed(); };
  const safeHex = (value, fallback = "#1d536b") => /^#[\da-f]{6}$/i.test(String(value)) ? value : fallback;
  const emojis = ["", "🎮", "🕹️", "🚀", "⚔️", "🎯", "🎲", "🧩", "💿", "🗂️", "📁", "⭐", "🖥️", "🌐"];
  const el = (id, root = document) => root.querySelector(`#${id}`);

  function applySnapshot(result) {
    config = result.data;
    revision = result.revision;
    savedFile = result.file;
    external = result.external;
    window.edexDesktopCustomizations.loadError = null;
    notify();
    return result;
  }
  async function init() {
    try {
      return applySnapshot(await window.edex.desktopCustomGet());
    } catch (error) {
      revision = "";
      console.error("BOCKIS desktop customization load failed:", error);
      window.edexDesktopCustomizations.loadError = error.message;
    }
  }
  async function save(next) {
    if (!revision) throw new Error(window.edexDesktopCustomizations.loadError || "Bitte den Desktop-Editor erneut öffnen.");
    try {
      return applySnapshot(await window.edex.desktopCustomSave(next, revision));
    } catch (error) {
      revision = "";
      throw error;
    }
  }
  function categories() { return config.categories.map((item) => ({ ...item })); }
  function matches(item, filter) {
    const category = dataFor(item).category;
    return config.categories.some((entry) => entry.id === filter) && category === filter;
  }
  function customFilterIds() { return config.categories.map((entry) => entry.id); }
  function isCategorized(item) { return customFilterIds().includes(dataFor(item).category); }
  function iconMarkup(icon) {
    if (!icon) return "";
    if (/^data:image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon);base64,/i.test(icon)) {
      return `<img class="bockis-custom-image" src="${escape(icon)}" alt="">`;
    }
    return `<span class="bockis-custom-glyph" aria-hidden="true">${escape(icon)}</span>`;
  }
  function decorate(node, item) {
    const style = dataFor(item);
    const category = config.categories.find((entry) => entry.id === style.category);
    const color = style.color || category?.color || "";
    if (color && /^#[\da-f]{6}$/i.test(color)) {
      node.classList.add("bockis-custom-tile");
      node.style.setProperty("--bockis-tile-color", color);
    }
    if (style.icon) {
      const face = node.querySelector(".desk-icon-face");
      if (face) {
        const tags = face.querySelector(".tag-dots")?.outerHTML || "";
        face.innerHTML = `${iconMarkup(style.icon)}${tags}`;
      }
    }
  }
  function showModal(title, content) {
    document.getElementById("desktopCustomEditor")?.remove();
    const modal = document.createElement("div");
    modal.id = "desktopCustomEditor";
    modal.className = "modal_popup info desktop-custom-editor";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `<h1>${escape(title)}</h1><div class="bockis-custom-body">${content}</div>`;
    document.body.appendChild(modal);
    modal.style.left = "50%";
    modal.style.top = "50%";
    modal.style.transform = "translate(-50%, -50%)";
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && document.body.contains(modal)) {
        event.preventDefault(); event.stopPropagation(); close();
      }
    };
    function close() { document.removeEventListener("keydown", closeOnEscape, true); modal.remove(); }
    document.addEventListener("keydown", closeOnEscape, true);
    return { modal, close };
  }
  function dialogError(modal, error) {
    const target = modal.querySelector(".bockis-custom-error");
    if (target) target.textContent = error?.message || String(error);
  }
  function iconOptions(value = "") {
    return emojis.map((icon, i) => `<option value="${escape(icon)}" ${icon === value ? "selected" : ""}>${icon ? `${icon} ` : ""}${icon ? translate("emoji", "Symbol") : translate("originalIcon", "Original-Icon")}</option>`).join("");
  }
  async function editItem(item) {
    if (!item?.path) return;
    if (!revision) await init();
    const original = dataFor(item);
    let customIcon = String(original.icon || "").startsWith("data:image/") ? original.icon : "";
    const selectedEmoji = customIcon ? "" : (original.icon || "");
    const options = [
      `<option value="">${escape(translate("noCategory", "Keine eigene Kategorie"))}</option>`,
      ...config.categories.map((entry) => `<option value="${escape(entry.id)}" ${original.category === entry.id ? "selected" : ""}>${escape(entry.icon)} ${escape(entry.name)}</option>`)
    ].join("");
    const { modal, close } = showModal(translate("editTitle", "Desktop-Kachel gestalten"), `
      <p class="bockis-custom-label">${escape(item.name || item.path)}</p>
      <div class="bockis-custom-row"><label>${escape(translate("category", "Kategorie"))}<select id="bockis-item-category">${options}</select></label></div>
      <div class="bockis-custom-row"><label>${escape(translate("tileColor", "Kachelfarbe"))}<input type="color" id="bockis-item-color" value="${safeHex(original.color, "#12354b")}"></label>
      <label><input type="checkbox" id="bockis-item-color-enabled" ${original.color ? "checked" : ""}> ${escape(translate("useColor", "Eigene Farbe verwenden"))}</label></div>
      <div class="bockis-custom-row"><label>${escape(translate("symbol", "Symbol"))}<select id="bockis-item-emoji">${iconOptions(selectedEmoji)}</select></label>
      <button type="button" id="bockis-item-file">${escape(translate("pickIcon", "Eigenes Icon laden …"))}</button>
      <span id="bockis-icon-file-name">${customIcon ? escape(translate("ownIcon", "Eigenes Icon")) : ""}</span></div>
      <p>${escape(translate("iconHelp", "PNG, JPG, WebP oder ICO bis 512 KB. Das Icon wird in der Sicherung gespeichert."))}</p>
      <div class="bockis-custom-error" role="alert"></div>
      <div class="settings-footer"><button type="button" id="bockis-item-reset">${escape(translate("reset", "Zurücksetzen"))}</button><button type="button" id="bockis-item-cancel">${escape(translate("cancel", "Abbrechen"))}</button><button type="button" id="bockis-item-save">${escape(translate("save", "Speichern"))}</button></div>`);
    const category = el("bockis-item-category", modal);
    category.value = original.category || "";
    const emoji = el("bockis-item-emoji", modal);
    el("bockis-item-file", modal).onclick = async () => {
      try {
        const picked = await window.edex.desktopCustomPickIcon();
        if (!picked) return;
        customIcon = picked.icon;
        emoji.value = "";
        el("bockis-icon-file-name", modal).textContent = picked.name;
      } catch (error) { dialogError(modal, error); }
    };
    emoji.onchange = () => { customIcon = ""; el("bockis-icon-file-name", modal).textContent = ""; };
    el("bockis-item-cancel", modal).onclick = close;
    el("bockis-item-reset", modal).onclick = async () => {
      try {
        const items = { ...config.items }; delete items[keyFor(item)];
        await save({ ...config, items }); close();
      } catch (error) { dialogError(modal, error); }
    };
    el("bockis-item-save", modal).onclick = async () => {
      try {
        const items = { ...config.items };
        const record = {
          category: category.value,
          color: el("bockis-item-color-enabled", modal).checked ? el("bockis-item-color", modal).value : "",
          icon: customIcon || emoji.value
        };
        if (record.category || record.color || record.icon) items[keyFor(item)] = record;
        else delete items[keyFor(item)];
        await save({ ...config, items }); close();
      } catch (error) { dialogError(modal, error); }
    };
  }
  async function manager() {
    if (!revision) await init();
    let selectedCategory = "";
    const { modal, close } = showModal(translate("manageTitle", "Desktop-Kategorien und Sicherung"), "");
    const body = modal.querySelector(".bockis-custom-body");
    function render() {
      body.innerHTML = `
        <p>${escape(translate("manageHelp", "Eigene Kategorien wie Games und Launcher anlegen. Dateien bleiben an ihrem Windows-Speicherort."))}</p>
        ${window.edexDesktopCustomizations.loadError ? `<p class="bockis-custom-error">${escape(window.edexDesktopCustomizations.loadError)}</p>` : ""}
        <div class="bockis-custom-categories">${config.categories.map((entry) => `
          <div class="bockis-custom-category-row"><span style="color:${safeHex(entry.color)}">${escape(entry.icon || "●")}</span>
          <span>${escape(entry.name)}</span><button type="button" data-edit-category="${escape(entry.id)}">${escape(translate("edit", "Bearbeiten"))}</button><button type="button" data-delete-category="${escape(entry.id)}">${escape(translate("remove", "Entfernen"))}</button></div>`).join("")}</div>
        <div class="bockis-custom-row"><label>${escape(translate("categoryName", "Kategoriename"))}<input id="bockis-cat-name" maxlength="48" placeholder="Games / Launcher"></label>
          <label>${escape(translate("categoryColor", "Kategorie-Farbe"))}<input type="color" id="bockis-cat-color" value="#41d9ff"></label>
          <label>${escape(translate("symbol", "Symbol"))}<select id="bockis-cat-icon">${iconOptions("🎮")}</select></label>
          <button type="button" id="bockis-cat-add">${escape(selectedCategory ? translate("update", "Aktualisieren") : translate("add", "Kategorie hinzufügen"))}</button></div>
        <hr><h2>${escape(translate("storageTitle", "Speicherung & Wiederherstellung"))}</h2>
        <p class="bockis-custom-path">${escape(translate("storagePath", "Aktuelle Datei"))}: ${escape(savedFile || "–")}</p>
        <p>${escape(external ? translate("external", "Benutzergewählter Speicherordner") : translate("internal", "Standard: eDEX-Benutzerdaten"))}</p>
        <div class="bockis-custom-row"><button type="button" id="bockis-dir">${escape(translate("changeDir", "Speicherordner wählen …"))}</button>
        <button type="button" id="bockis-export">${escape(translate("export", "Sicherung exportieren …"))}</button>
        <button type="button" id="bockis-import">${escape(translate("import", "Sicherung importieren …"))}</button></div>
        <p>${escape(translate("backupNote", "Kategorien, Farben, eigene Icons und Favoriten werden gesichert. Die Desktopdateien selbst nicht."))}</p>
        <div class="bockis-custom-error" role="alert"></div>
        <div class="settings-footer"><button type="button" id="bockis-close">${escape(translate("close", "Schließen"))}</button></div>`;
      el("bockis-close", modal).onclick = close;
      el("bockis-cat-add", modal).onclick = async () => {
        const name = el("bockis-cat-name", modal).value.trim().slice(0, 48);
        if (!name) return dialogError(modal, translate("nameRequired", "Bitte Kategorienamen eingeben"));
        if (config.categories.some((item) => item.id !== selectedCategory && item.name.toLowerCase() === name.toLowerCase())) return dialogError(modal, translate("duplicate", "Kategorie existiert bereits"));
        const id = selectedCategory || `c_${Math.random().toString(36).slice(2, 10)}`;
        const entry = { id, name, color: el("bockis-cat-color", modal).value, icon: el("bockis-cat-icon", modal).value };
        const categories = selectedCategory ? config.categories.map((c) => c.id === id ? entry : c) : [...config.categories, entry];
        try { await save({ ...config, categories }); selectedCategory = ""; render(); }
        catch (error) { dialogError(modal, error); }
      };
      body.querySelectorAll("[data-edit-category]").forEach((button) => {
        button.onclick = () => {
          selectedCategory = button.dataset.editCategory;
          const item = config.categories.find((c) => c.id === selectedCategory);
          if (!item) return;
          render();
          el("bockis-cat-name", modal).value = item.name;
          el("bockis-cat-color", modal).value = safeHex(item.color, "#41d9ff");
          el("bockis-cat-icon", modal).value = emojis.includes(item.icon) ? item.icon : "";
        };
      });
      body.querySelectorAll("[data-delete-category]").forEach((button) => {
        button.onclick = async () => {
          const id = button.dataset.deleteCategory;
          if (!await (window.edexDialog || window).confirm(translate("removeConfirm", "Kategorie entfernen? Zugeordnete Kacheln bleiben, werden aber nicht mehr gefiltert."))) return;
          const categories = config.categories.filter((entry) => entry.id !== id);
          const items = {};
          for (const [path, item] of Object.entries(config.items)) {
            const next = item.category === id ? { ...item, category: "" } : item;
            if (next.category || next.color || next.icon) items[path] = next;
          }
          try { await save({ ...config, categories, items }); selectedCategory = ""; render(); }
          catch (error) { dialogError(modal, error); }
        };
      });
      el("bockis-dir", modal).onclick = async () => {
        try {
          const res = await window.edex.desktopCustomChangeDirectory();
          if (!res) return;
          applySnapshot(res);
          render();
        } catch (error) { dialogError(modal, error); }
      };
      el("bockis-export", modal).onclick = async () => {
        try { const result = await window.edex.desktopCustomExport(); if (result) { const message = `${translate("exported", "Sicherung erstellt")}: ${result.file}`; await (window.edexDialog || window).alert(message); } }
        catch (error) { dialogError(modal, error); }
      };
      el("bockis-import", modal).onclick = async () => {
        if (!await (window.edexDialog || window).confirm(translate("importConfirm", "Gespeicherte Kategorien, Kacheln und Favoriten durch die Sicherung ersetzen?"))) return;
        try {
          const res = await window.edex.desktopCustomImport(true);
          if (!res) return;
          if (window.edexRendererState) {
            window.edexRendererState.desktopFavorites = res.favorites || [];
            window.edexRendererState.settings.desktopFavorites = res.favorites || [];
          }
          applySnapshot(res);
          render();
        } catch (error) { dialogError(modal, error); }
      };
    }
    render();
  }
  window.edexDesktopCustomizations = {
    init, categories, matches, customFilterIds, isCategorized, decorate, editItem, manager,
    get data() { return JSON.parse(JSON.stringify(config)); },
    get savedFile() { return savedFile; },
    set onChange(callback) { changed = callback; },
    loadError: null
  };
})();
