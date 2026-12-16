const crypto = require("crypto");
const net = require("net");
const os = require("os");
const path = require("path");

const RECOVERY_ARGUMENT = "--edex-restore-desktop";
const RECOVERY_NAME = "Bockis-eDEX Desktop Recovery";

function lockPath(userData) {
  const resolved = path.resolve(userData);
  const identity = process.platform === "win32" ? resolved.toLowerCase() : resolved;
  const hash = crypto.createHash("sha256").update(identity).digest("hex").slice(0, 24);
  return process.platform === "win32"
    ? `\\\\.\\pipe\\bockis-desktop-recovery-${hash}`
    : path.join(os.tmpdir(), `bockis-desktop-recovery-${hash}.sock`);
}

async function acquireLock(userData, waitMs) {
  const deadline = Date.now() + waitMs;
  while (true) {
    try {
      return await new Promise((resolve, reject) => {
        const server = net.createServer((socket) => socket.destroy());
        server.once("error", reject);
        server.listen(lockPath(userData), () => {
          server.removeListener("error", reject);
          server.on("error", (error) => console.error("desktop recovery lock", error));
          resolve(() => new Promise((done, fail) => server.close((error) => error ? fail(error) : done())));
        });
      });
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
      if (waitMs === 0) return null;
      if (Date.now() >= deadline) {
        throw new Error("Die Windows-Desktop-Wiederherstellung ist bereits aktiv und reagiert nicht.");
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(100, deadline - Date.now())));
    }
  }
}

function loginOptions(app, executable, openAtLogin) {
  return {
    name: RECOVERY_NAME,
    openAtLogin,
    path: executable,
    // Electron's Windows launch-item reader omits switches unless they follow "--".
    args: app.isPackaged
      ? ["--", RECOVERY_ARGUMENT]
      : [app.getAppPath(), "--", RECOVERY_ARGUMENT]
  };
}

function configureLoginItem(app, executable, platform, openAtLogin) {
  if (platform !== "win32") return;
  const options = loginOptions(app, executable, openAtLogin);
  const read = () => app.getLoginItemSettings({ path: `"${options.path}"`, args: options.args });
  const findEntry = (status) => status.launchItems.find((item) =>
    item.name === RECOVERY_NAME && item.scope === "user"
  );
  const expectedArgs = options.args.filter((arg) => arg !== "--");
  const matches = (entry) => entry?.enabled
    && path.win32.normalize(entry.path).toLowerCase() === path.win32.normalize(options.path).toLowerCase()
    && Array.isArray(entry.args)
    && entry.args.length === expectedArgs.length
    && entry.args.every((arg, index) => arg === expectedArgs[index]);
  let status = read();
  let entry = findEntry(status);
  if (!openAtLogin && !entry) return;
  if (openAtLogin && matches(entry)) return;
  app.setLoginItemSettings(options);
  status = read();
  entry = findEntry(status);
  if (openAtLogin ? !matches(entry) : Boolean(entry)) {
    throw new Error(openAtLogin
      ? "Der Windows-Anmeldeeintrag für die Desktop-Wiederherstellung konnte nicht aktiviert werden."
      : "Der Windows-Anmeldeeintrag für die Desktop-Wiederherstellung konnte nicht entfernt werden.");
  }
}

function createDesktopRecovery({
  app,
  userData,
  restoreIcons,
  restoreWallpaper,
  restoreStyles = async () => {},
  allowMissingWallpaperBackup = false,
  executable = process.execPath,
  platform = process.platform,
  logger = console,
  lockWaitMs = 60000
}) {
  let phase = "new";
  let releaseLock = null;
  let pending = Promise.resolve();
  let startPromise = null;
  let finishPromise = null;

  async function restore({ recoveryOnly = false } = {}) {
    const labels = ["Desktop-Symbole", "Hintergrund", "Windhawk-Farben"];
    const results = await Promise.allSettled([
      Promise.resolve().then(() => restoreIcons(userData)),
      Promise.resolve().then(() => restoreWallpaper(userData)),
      Promise.resolve().then(() => restoreStyles(userData))
    ]);
    const failures = results.flatMap((result, index) => result.status === "rejected"
      && !(index === 1
        && allowMissingWallpaperBackup
        && !recoveryOnly
        && phase === "starting"
        && result.reason?.code === "MISSING_WALLPAPER_BACKUP")
      ? [`${labels[index]}: ${result.reason?.message || String(result.reason)}`]
      : []);
    if (failures.length) {
      throw new Error(`Windows-Desktop konnte nicht vollständig wiederhergestellt werden. ${failures.join("; ")}`);
    }
    configureLoginItem(app, executable, platform, false);
  }

  async function release() {
    if (!releaseLock) return;
    const unlock = releaseLock;
    releaseLock = null;
    await unlock();
  }

  function start({ recoveryOnly = false } = {}) {
    if (phase !== "new") throw new Error("Die Desktop-Wiederherstellung wurde bereits gestartet.");
    phase = "starting";
    startPromise = (async () => {
      try {
        releaseLock = await acquireLock(userData, recoveryOnly ? 0 : lockWaitMs);
        if (!releaseLock) {
          phase = "closed";
          return false;
        }
        await restore({ recoveryOnly });
        if (recoveryOnly) {
          await release();
          phase = "closed";
        } else {
          phase = "ready";
        }
        return true;
      } catch (error) {
        try {
          await release();
        } finally {
          phase = "closed";
        }
        throw error;
      }
    })();
    return startPromise;
  }

  function activate() {
    if (phase !== "ready") throw new Error("Die Desktop-Wiederherstellung ist nicht bereit.");
    configureLoginItem(app, executable, platform, true);
    phase = "active";
  }

  function update(label, action) {
    if (phase !== "active") throw new Error("Der Windows-Desktop ist nicht für Änderungen freigegeben.");
    const operation = pending.then(() => {
      if (phase === "active") return action();
    });
    pending = operation.catch((error) => logger.error(label, error));
    return operation;
  }

  function finish() {
    if (finishPromise) return finishPromise;
    finishPromise = (async () => {
      if (phase === "starting") await startPromise;
      if (phase === "closed") return;
      if (phase !== "ready" && phase !== "active") {
        throw new Error("Die Desktop-Wiederherstellung wurde nicht gestartet.");
      }
      phase = "closing";
      await pending;
      try {
        await restore();
      } finally {
        try {
          await release();
        } finally {
          phase = "closed";
        }
      }
    })();
    return finishPromise;
  }

  return { start, activate, update, finish };
}

module.exports = { RECOVERY_ARGUMENT, createDesktopRecovery };
