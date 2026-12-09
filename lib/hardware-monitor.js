"use strict";

const path = require("path");
const { spawn } = require("child_process");
const readline = require("readline");

const HELPER_NAME = "BockisHardwareMonitor.exe";
const PERFORMANCE_CACHE_MS = 2000;
const isPerformanceRequest = type => type.startsWith("perf-");

function createHardwareMonitor({
  platform = process.platform,
  isPackaged = false,
  appPath = __dirname,
  resourcesPath = process.resourcesPath,
  spawnImpl = spawn,
  timeoutMs = 15000,
  cacheMs = 750,
  idleMs = 30000,
  now = () => performance.now()
} = {}) {
  let child = null;
  let requestId = 0;
  let activeRequest = null;
  let cached = null;
  const performanceCache = new Map();
  const stats = { requests: 0, cacheHits: 0, coalesced: 0 };
  let lastSample = null;
  let stopped = false;
  let stopTask = null;
  let idleTimer;
  let idleStopTask;

  function helperPath() {
    return isPackaged
      ? path.join(resourcesPath, "hardware-monitor", HELPER_NAME)
      : path.join(appPath, "build", "hardware-monitor", HELPER_NAME);
  }

  function failActiveRequest(error) {
    if (!activeRequest) return;
    const request = activeRequest;
    activeRequest = null;
    if (isPerformanceRequest(request.type)) performanceCache.delete(request.type);
    else cached = null;
    clearTimeout(request.timer);
    request.reject(error);
    scheduleIdleStop();
  }

  function stopChild(processToStop) {
    if (!processToStop || processToStop !== child) return Promise.resolve();
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        resolve();
      };
      const killTimer = setTimeout(() => {
        try {
          processToStop.kill();
        } catch { /* process already unavailable */ } finally {
          finish();
        }
      }, 1200);
      killTimer.unref?.();
      processToStop.once("exit", finish);
      try {
        processToStop.stdin.end(`${JSON.stringify({ type: "stop" })}\n`);
      } catch {
        try { processToStop.kill(); } catch { /* process already unavailable */ }
        finish();
      }
    });
  }

  function scheduleIdleStop() {
    clearTimeout(idleTimer);
    if (stopped || !child) return;
    idleTimer = setTimeout(() => {
      if (activeRequest || stopped || !child) return;
      const idleChild = child;
      cached = null;
      performanceCache.clear();
      idleStopTask = stopChild(idleChild).finally(() => {
        if (child === idleChild) child = null;
        idleStopTask = null;
      });
    }, idleMs);
    idleTimer.unref?.();
  }

  function ensureProcess() {
    if (platform !== "win32") {
      throw new Error("LibreHardwareMonitor mit PawnIO wird nur unter Windows unterstützt");
    }
    if (child && !child.killed) return;

    const spawned = spawnImpl(helperPath(), [], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });
    child = spawned;
    let processStderr = "";
    const lines = readline.createInterface({ input: spawned.stdout });
    lines.on("line", (line) => {
      if (child !== spawned || stopped) return;
      let response;
      try {
        response = JSON.parse(line);
      } catch {
        failActiveRequest(new Error("Hardware-Monitor lieferte ungültiges JSON"));
        return;
      }
      if (!activeRequest || String(response.id) !== activeRequest.id) return;
      const request = activeRequest;
      activeRequest = null;
      clearTimeout(request.timer);
      if (isPerformanceRequest(request.type)) {
        if (response.performance != null) performanceCache.set(request.type, { response, at: now() });
        else performanceCache.delete(request.type);
      } else {
        if (response.state === "ready") cached = {response, at: now()};
        else cached = null;
        lastSample = {state: response.state, sampleAt: response.sampleAt, elevated: response.elevated, pawnIoService: response.pawnIoService};
      }
      scheduleIdleStop();
      request.resolve(response);
    });
    spawned.stderr.on("data", (chunk) => {
      processStderr = `${processStderr}${chunk.toString()}`.slice(-2000);
    });
    spawned.stdin.on("error", (error) => {
      if (child === spawned) failActiveRequest(error);
    });
    spawned.on("error", (error) => {
      if (child === spawned) {
        failActiveRequest(new Error(`Hardware-Monitor konnte nicht gestartet werden: ${error.message}`));
        clearTimeout(idleTimer);
        cached = null;
        performanceCache.clear();
        child = null;
      }
      lines.close();
    });
    spawned.on("exit", (code, signal) => {
      if (child === spawned) {
        const detail = processStderr.trim();
        const reason = `Hardware-Monitor beendet (Code ${code ?? "unbekannt"}${signal ? `, ${signal}` : ""})`;
        failActiveRequest(new Error(detail ? `${reason}: ${detail}` : reason));
        clearTimeout(idleTimer);
        cached = null;
        performanceCache.clear();
        child = null;
      }
      lines.close();
    });
  }

  function getSnapshot(type = "snapshot") {
    if (stopped) return Promise.reject(new Error("Hardware-Monitor wird beendet"));
    if (platform !== "win32") {
      return Promise.resolve({
        state: "unsupported",
        pawnIoInstalled: false,
        sampleAt: "",
        sensors: [],
        error: "Hardware-Monitor mit PawnIO wird nur unter Windows unterstützt"
      });
    }
    return requestSample(type);
  }

  function getPerformance(group) {
    if (platform !== "win32") return Promise.resolve(null);
    return requestSample(`perf-${group}`).then(response => response.performance ?? null);
  }

  function requestSample(type) {
    if (stopped) return Promise.reject(new Error("Hardware-Monitor wird beendet"));
    if (idleStopTask) return idleStopTask.then(() => requestSample(type));
    const performanceRequest = isPerformanceRequest(type);
    if (performanceRequest && child && !child.killed) {
      const recent = performanceCache.get(type);
      if (recent && now() - recent.at < PERFORMANCE_CACHE_MS) {
        scheduleIdleStop();
        return Promise.resolve(recent.response);
      }
    }
    if (activeRequest) {
      if (type === activeRequest.type || (type === "snapshot" && activeRequest.type === "scan")) {
        if (!performanceRequest) stats.coalesced++;
        return activeRequest.promise;
      }
      const retry = () => requestSample(type);
      return activeRequest.promise.then(retry, retry);
    }

    if (type === "scan") cached = null;
    const recent = type === "snapshot" ? peekSnapshot() : null;
    if (recent) {
      stats.cacheHits++;
      scheduleIdleStop();
      return Promise.resolve(recent);
    }
    try {
      ensureProcess();
    } catch (error) {
      return Promise.reject(error);
    }

    const id = String(++requestId);
    let resolveRequest;
    let rejectRequest;
    const promise = new Promise((resolve, reject) => {
      resolveRequest = resolve;
      rejectRequest = reject;
    });
    const timer = setTimeout(() => {
      failActiveRequest(new Error(performanceRequest
        ? "Zeitüberschreitung beim Lesen der Windows-Leistungsdaten"
        : "Zeitüberschreitung beim Lesen der Hardware-Sensoren"));
      performanceCache.clear();
      try {
        child?.kill();
      } catch {
        // The helper is already being torn down.
      }
    }, timeoutMs);
    timer.unref?.();
    activeRequest = {
      id,
      type,
      promise,
      resolve: resolveRequest,
      reject: rejectRequest,
      timer
    };
    try {
      if (!performanceRequest) stats.requests++;
      child.stdin.write(`${JSON.stringify({ id, type })}\n`, (error) => {
        if (error && activeRequest?.id === id) failActiveRequest(error);
      });
    } catch (error) {
      failActiveRequest(error);
    }
    return promise;
  }

  function stop() {
    if (stopTask) return stopTask;
    stopped = true;
    clearTimeout(idleTimer);
    cached = null;
    performanceCache.clear();
    lastSample = null;
    const processToStop = child;
    failActiveRequest(new Error("Hardware-Monitor wird beendet"));
    stopTask = (idleStopTask || stopChild(processToStop)).finally(() => {
      if (child === processToStop) child = null;
    });
    return stopTask;
  }

  function peekSnapshot(maxAgeMs = cacheMs) {
    if (!child || child.killed || !cached) return null;
    const age = now() - cached.at;
    return age >= 0 && age < maxAgeMs ? cached.response : null;
  }

  return { getSnapshot, getPerformance, peekSnapshot, stop, status: () => ({...stats, pid: child && !child.killed ? child.pid : null, helperPath: helperPath(), lastSample: lastSample ? {...lastSample} : null}) };
}

module.exports = { createHardwareMonitor };
