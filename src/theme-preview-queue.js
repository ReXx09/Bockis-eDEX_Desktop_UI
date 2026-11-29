(() => {
  "use strict";
  function createThemePreviewQueue(sendPreview, sendReset) {
    let generation = 0;
    let queue = Promise.resolve();
    let disposed = false;
    const enqueue = (job) => {
      const task = queue.then(job);
      queue = task.catch(() => {});
      return task;
    };
    return {
      preview(draft) {
        if (disposed) return Promise.resolve(false);
        const revision = ++generation;
        // Snapshot data now: inputs may change while the IPC queue is waiting.
        const snapshot = JSON.parse(JSON.stringify(draft));
        return enqueue(async () => {
          if (revision !== generation || disposed) return false;
          await sendPreview(snapshot);
          return true;
        });
      },
      reset() {
        ++generation;
        // Never suppress a reset: an older in-flight preview may already be visible.
        return enqueue(async () => { await sendReset(); return true; });
      },
      dispose() {
        disposed = true;
        return this.reset();
      }
    };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { createThemePreviewQueue };
  if (typeof window !== "undefined") window.BockisThemePreviewQueue = { create: createThemePreviewQueue };
})();
