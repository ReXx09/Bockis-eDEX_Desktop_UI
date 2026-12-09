"use strict";

const { createInterface } = require("node:readline");

function createTaskbarWindowSampler(startWorker, {
  now = () => performance.now(), ttlMs = 1800, idleMs = 30000, timeoutMs = 5000, retryMs = 5000
} = {}) {
  let worker;
  let lines;
  let pending;
  let cache;
  let idleTimer;
  let stopped = false;
  let failure;

  function closeWorker(child, error) {
    if (worker !== child) return;
    worker = null;
    cache = null;
    lines?.close();
    lines = null;
    clearTimeout(idleTimer);
    if (pending) {
      clearTimeout(pending.timer);
      const request = pending;
      pending = null;
      request.reject(error || new Error("Task-Dock-Helfer wurde beendet"));
    }
    if (error && !stopped) failure = { error, retryAt: now() + retryMs };
    try { child.kill(); } catch { /* The process may already be gone. */ }
  }

  function openWorker() {
    const child = startWorker();
    worker = child;
    lines = createInterface({ input: child.stdout });
    const fail = error => closeWorker(child, error);
    child.on("error", fail);
    child.on("exit", () => fail(new Error("Task-Dock-Helfer wurde unerwartet beendet")));
    child.stdin.on("error", fail);
    child.stdout.on("error", fail);
    lines.on("line", (line) => {
      if (worker !== child || !pending) return;
      if (line === "err") {
        fail(new Error("Die Windows-Fensterliste konnte nicht gelesen werden"));
        return;
      }
      if (!line.startsWith("ok ")) return;
      const request = pending;
      pending = null;
      clearTimeout(request.timer);
      const value = Buffer.from(line.slice(3), "base64").toString("utf8").trim();
      cache = { value, expires: request.started + ttlMs };
      request.resolve(value);
    });
    return child;
  }

  async function read() {
    if (stopped) throw new Error("Task-Dock-Helfer wird beendet");
    if (failure?.retryAt > now()) throw failure.error;
    if (!worker) {
      try { openWorker(); }
      catch (error) {
        failure = { error, retryAt: now() + retryMs };
        throw error;
      }
    }
    const child = worker;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => closeWorker(child), idleMs);
    idleTimer.unref?.();
    if (pending) return pending.promise;
    if (cache?.expires > now()) return cache.value;

    let resolve;
    let reject;
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
    const timer = setTimeout(() => closeWorker(child, new Error("Zeitüberschreitung beim Lesen der Fensterliste")), timeoutMs);
    timer.unref?.();
    pending = { promise, resolve, reject, timer, started: now() };
    try {
      child.stdin.write("state\n", error => { if (error) closeWorker(child, error); });
    } catch (error) {
      closeWorker(child, error);
    }
    return promise;
  }

  function stop() {
    stopped = true;
    if (worker) closeWorker(worker);
    cache = null;
  }

  return { read, stop };
}

module.exports = { createTaskbarWindowSampler };
