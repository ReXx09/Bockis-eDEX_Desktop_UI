"use strict";

const { check } = require("./pack-format");

function register({ ipcMain, dialog, requireTrustedWindow, store, contentPacks, changed }) {
  ipcMain.handle("feature-bundles", async (event, command = {}) => {
    const win = requireTrustedWindow(event);
    const action = command.action;
    if (action === "list") return store().snapshot();
    if (action === "open") {
      const pick = await dialog.showOpenDialog(win, {
        properties: ["openFile"],
        filters: [{ name: "BOCKIS · Feature-Bundle", extensions: ["bockis-bundle"] }]
      });
      if (pick.canceled || !pick.filePaths.length) return { canceled: true };
      const bundle = store().read(pick.filePaths[0]);
      const current = store().snapshot().installed.find(item => item.id === bundle.data.id);
      const choice = await dialog.showMessageBox(win, {
        type: "question",
        title: "BOCKIS · Feature-Bundle",
        message: bundle.data.name + " · " + bundle.data.version,
        detail: bundle.data.description + "\n\n" +
          bundle.data.contentPacks.map(item => item.id + " · " + item.version).join("\n") +
          (bundle.data.integrations.length ? "\n\nTouch Portal muss manuell importiert werden." : ""),
        buttons: [current ? "Aktualisieren" : "Installieren", "Abbrechen"],
        cancelId: 1,
        defaultId: 0,
        noLink: true
      });
      if (choice.response !== 0) return { canceled: true };
      const packs = contentPacks().installed;
      for (const reference of bundle.data.contentPacks) {
        const installed = packs.find(pack => pack.id === reference.id);
        check(installed && installed.type === reference.type && installed.version === reference.version,
          "Benötigtes Content-Pack fehlt: " + reference.id);
      }
      const result = store().install(bundle);
      changed();
      return result;
    }
    if (action === "remove") {
      const current = store().snapshot().installed.find(item => item.id === command.id);
      check(current && current.version === command.version, "Bundle-Liste wurde geändert");
      const choice = await dialog.showMessageBox(win, {
        type: "question",
        title: "BOCKIS · Feature-Bundle",
        message: "Bundle entfernen?",
        detail: current.name,
        buttons: ["Entfernen", "Abbrechen"],
        cancelId: 1,
        defaultId: 0,
        noLink: true
      });
      if (choice.response !== 0) return { canceled: true };
      const result = store().remove(command.id, command.version);
      changed();
      return result;
    }
    throw new Error("Unbekannte Bundle-Aktion");
  });
}

module.exports = { register };
