"use strict";
// Electron can emit before-quit repeatedly while asynchronous recovery is running.
function createShutdownGate(cleanup, finish, report = console.error) {
  let started = false, completed = false;
  return {
    handle(event) {
      if (completed) return;
      event.preventDefault();
      if (started) return;
      started = true;
      Promise.resolve().then(cleanup).catch(report).finally(() => {
        completed = true;
        finish();
      });
    }
  };
}
module.exports = { createShutdownGate };
