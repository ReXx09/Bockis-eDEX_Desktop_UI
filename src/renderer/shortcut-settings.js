"use strict";
(function(root) {
  function attach({host, state, actions, confirmDialog}) {
    const keys = root.edexShortcuts;
    const t = key => root.edexI18n.t("shortcuts." + key);
    const el = (tag,text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    };
    const btn = (label,fn) => {
      const button = el("button",label);
      button.type = "button";
      button.onclick = fn;
      return button;
    };
    const format = key => key.replace("Ctrl+",t("ctrl")+" + ").replace("Shift+",t("shift")+" + ").replace("Alt+","Alt + ");
    const section = el("section");
    section.className = "shortcut-editor settings-performance-section";
    const controls = el("div");
    controls.className = "shortcut-controls";
    const search = el("input");
    search.type = "search";
    search.placeholder = t("search");
    search.setAttribute("aria-label",t("search"));
    const select = el("select");
    select.setAttribute("aria-label",t("action"));
    const message = el("p");
    message.setAttribute("role","status");
    const rows = el("div");
    let entries = [], bindings = {}, original = "", pending = "", busy = false;
    const name = item => item.detail ? item.detail + " · " + item.title : item.title;
    const title = id => {
      const item = entries.find(entry=>entry.actionId===id);
      return item ? name(item) : t("unavailable")+" · "+id;
    };
    function filter() {
      const before = select.value;
      const terms = search.value.toLowerCase().trim().split(/\s+/);
      select.replaceChildren();
      for (const item of entries) {
        const haystack = [name(item),item.keywords,item.actionId].join(" ").toLowerCase();
        if (!terms.every(term=>haystack.includes(term))) continue;
        const option = el("option",name(item));
        option.value = item.actionId;
        select.append(option);
      }
      if (Array.from(select.options).some(option=>option.value===before)) select.value = before;
      if (!select.value) {
        const empty = el("option", t("empty"));
        empty.value = "";
        select.append(empty);
      }
      update();
    }
    function update() {
      record.disabled = busy || !select.value;
      save.disabled = busy || !pending || !select.value;
      cancel.hidden = !original && !pending;
      record.textContent = pending ? format(pending) : t("record");
      save.textContent = original ? t("save") : t("add");
    }
    function clear() {
      delete record.dataset.shortcutCapture;
      original = pending = search.value = "";
      message.textContent = "";
      filter();
    }
    function edit(key,id) {
      clear();
      original = pending = key;
      select.value = id;
      update();
      record.focus();
      record.click();
    }
    function refresh() {
      if (busy) return;
      entries = actions();
      bindings = keys.load(state.settings.keyboardShortcuts);
      rows.replaceChildren();
      for (const [key,id] of Object.entries(bindings)) {
        const row = el("div");
        row.className = "shortcut-row";
        const remove = btn(t("remove"),()=> {
          const next = {...bindings};
          delete next[key];
          commit(next);
        });
        row.append(el("kbd",format(key)),el("span",title(id)),btn(t("edit"),()=>edit(key,id)),remove);
        rows.append(row);
      }
      clear();
    }
    async function commit(next) {
      if (busy) return;
      if (JSON.stringify(bindings) !== JSON.stringify(keys.load(state.settings.keyboardShortcuts))) {
        refresh();
        message.textContent = t("failed");
        return;
      }
      if (!Object.values(next).includes("settings")) { message.textContent=t("keep"); return; }
      busy = true;
      section.inert = true;
      try {
        const result = await root.edex.saveSettings({keyboardShortcuts:keys.validate(next)});
        state.settings.keyboardShortcuts = result.settings.keyboardShortcuts;
        busy = false;
        refresh();
        message.textContent = result.warning || t("saved");
      } catch { message.textContent = t("failed"); }
      finally { section.inert = false; busy = false; update(); }
    }
    const record = btn(t("record"),()=>{
      record.focus();
      record.dataset.shortcutCapture = "true";
      record.textContent = t("press");
      message.textContent = t("rules");
    });
    record.onblur = () => { delete record.dataset.shortcutCapture; update(); };
    record.onkeydown = event => {
      if (!record.dataset.shortcutCapture || event.key === "Tab") return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat || ["Control","Alt","Shift","Meta"].includes(event.key)) return;
      if (event.key === "Escape") { clear(); return; }
      const key = keys.chord(event);
      if (!key) { message.textContent=t("rules"); return; }
      if (Object.hasOwn(bindings,key) && key !== original) {
        message.textContent = format(key)+" · "+t("conflict")+" "+title(bindings[key]);
        return;
      }
      delete record.dataset.shortcutCapture;
      pending = key;
      message.textContent = "";
      update();
      save.focus();
    };
    const save = btn(t("add"),()=>{
      if (!pending || !select.value) return;
      const next = {...bindings};
      if (original) delete next[original];
      next[pending] = select.value;
      commit(next);
    });
    const cancel = btn(t("cancel"),clear);
    const reset = btn(t("reset"),async()=>{
      if (await confirmDialog({ title:t("reset"),message:t("resetQuestion"),confirmLabel:t("reset") })) commit({...keys.defaults});
    });
    search.oninput = filter;
    select.onchange = update;
    controls.append(record,save,cancel);
    section.append(el("h4",t("action")),el("p",t("help")),search,select,controls,message,rows,reset);
    host.append(section);
    return {refresh};
  }
  root.edexShortcutSettings = {attach};
})(window);
