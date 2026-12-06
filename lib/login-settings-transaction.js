"use strict";
// Synchronous by design: no competing main-process settings write can interleave.
function commitLoginSettings({ read, write, persist, enabled }) {
  const before = read();
  try {
    if (before !== enabled) {
      write(enabled);
      if (read() !== enabled) throw new Error("Windows-Autostart konnte nicht bestätigt werden");
    }
    return persist();
  } catch (error) {
    try {
      if (read() !== before) write(before);
      if (read() !== before) throw new Error("Autostart-Rollback konnte nicht bestätigt werden");
    } catch (rollback) {
      throw new Error(`${error.message}; Autostart-Rollback fehlgeschlagen: ${rollback.message}`, { cause: error });
    }
    throw error;
  }
}
module.exports = { commitLoginSettings };
