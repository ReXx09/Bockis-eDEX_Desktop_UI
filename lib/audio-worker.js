"use strict";

const {spawn} = require("node:child_process");
const {createInterface} = require("node:readline");

// A dedicated, lazy process avoids sensor scans in the audio path. Only one
// command is in flight, so a response can never be consumed by another caller.
function createAudioWorker(helperPath, {spawnImpl = spawn, idleMs = 10000, timeoutMs = 8000} = {}) {
  let worker, pending, idle, stopped = false;
  let queue = Promise.resolve();
  let spectrum;

  function close(child, error) {
    if (!child || worker !== child) return;
    worker = null;
    clearTimeout(idle);
    if (pending) {
      clearTimeout(pending.timer);
      pending.reject(error || new Error("Audio-Hilfsprozess beendet"));
      pending = null;
    }
    child.stdin.end();
    if (error) child.kill();
  }

  function start() {
    const child = spawnImpl(helperPath(), ["--audio-pipe"], {
      windowsHide:true, stdio:["pipe","pipe","ignore"]
    });
    worker = child;
    const fail = error => close(child, error);
    child.once("error", fail);
    child.once("exit", () => fail(new Error("Audio-Hilfsprozess unerwartet beendet")));
    child.stdin.on("error", fail);
    child.stdout.on("error", fail);
    const lines = createInterface({input:child.stdout});
    lines.on("line", line => {
      if (worker !== child || !pending) return;
      const request = pending;
      pending = null;
      clearTimeout(request.timer);
      try {
        const value = JSON.parse(line);
        if (!Array.isArray(value)) throw Error("Audioabfrage fehlgeschlagen");
        request.resolve(value);
      } catch (error) { request.reject(error); }
      idle = setTimeout(() => close(child), idleMs);
      idle.unref?.();
    });
    return child;
  }

  function request(args) {
    const run = () => new Promise((resolve,reject) => {
      if (stopped) return reject(new Error("Audio-Hilfsprozess gestoppt"));
      clearTimeout(idle);
      const child = worker || start();
      const timer = setTimeout(() => close(child, new Error("Audioabfrage abgelaufen")), timeoutMs);
      pending = {resolve,reject,timer};
      try { child.stdin.write(JSON.stringify(args) + "\n"); }
      catch (error) { close(child,error); }
    });
    queue = queue.then(run,run);
    return queue;
  }

  return {
    request,
    spectrum() {
      if (!spectrum) spectrum = request(["--spectrum"]).finally(() => { spectrum = null; });
      return spectrum;
    },
    stop() {
      stopped = true;
      close(worker);
    }
  };
}
module.exports = { createAudioWorker };
