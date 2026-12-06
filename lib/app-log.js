const fs = require("fs");
const path = require("path");
const { readLogTail } = require("./log-tail");

const MAX_BYTES = 5 * 1024 * 1024;
let logFile = null;
let originalConsole = null;

function redact(value, key = "") {
  if (/password|passphrase|secret|token|authorization|terminal.?data|command/i.test(key)) return "[redacted]";
  if (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 30).map((item) => redact(item));
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).slice(0, 50).map(([name, item]) => [name, redact(item, name)]));
  }
  return String(value);
}

function ensureLogFile(userData) {
  if (logFile) return logFile;
  const directory = path.join(userData, "logs");
  fs.mkdirSync(directory, { recursive: true });
  logFile = path.join(directory, "edex-ui.log");
  return logFile;
}

function rotateIfNeeded(nextBytes) {
  // If rotation fails, the caller skips this record rather than growing forever.
  try {
    if (fs.statSync(logFile).size + nextBytes > MAX_BYTES) fs.renameSync(logFile, `${logFile}.1`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function localTimestamp(date = new Date()) {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absoluteOffset = Math.abs(offsetMinutes);
  const hours = String(Math.floor(absoluteOffset / 60)).padStart(2, "0");
  const minutes = String(absoluteOffset % 60).padStart(2, "0");
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, -1);
  return `${localDate}${sign}${hours}:${minutes}`;
}

function write(level, event, message, details) {
  if (!logFile) return;
  try {
    const entry = {
      time: localTimestamp(),
      level,
      event: String(event || "app").slice(0, 256),
      message: String(message || "").slice(0, 8192),
      ...(details === undefined ? {} : { details: redact(details) })
    };
    let line = `${JSON.stringify(entry)}\n`;
    if (Buffer.byteLength(line) > 65536) {
      entry.details = "[omitted: oversized log record]";
      line = `${JSON.stringify(entry)}\n`;
    }
    rotateIfNeeded(Buffer.byteLength(line));
    fs.appendFileSync(logFile, line, "utf8");
  } catch {
    // Logging must never interrupt the application.
  }
}

function init(userData) {
  try { ensureLogFile(userData); } catch { return; }
  info("app.start", "Anwendung gestartet", { pid: process.pid, version: process.env.npm_package_version || "packaged" });
  if (originalConsole) return;
  originalConsole = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => {
    originalConsole.log(...args);
    write("info", "console.log", args.map(String).join(" "));
  };
  console.warn = (...args) => {
    originalConsole.warn(...args);
    write("warn", "console.warn", args.map(String).join(" "));
  };
  console.error = (...args) => {
    originalConsole.error(...args);
    write("error", "console.error", args.map(String).join(" "));
  };
}

function info(event, message, details) { write("info", event, message, details); }
function warn(event, message, details) { write("warn", event, message, details); }
function error(event, message, details) { write("error", event, message, details); }

function close() {
  info("app.stop", "Anwendung wird beendet");
}

function file() {
  return logFile;
}

function read(limit = 300) {
  return logFile ? readLogTail(logFile, limit, MAX_BYTES) : [];
}

module.exports = { init, info, warn, error, close, file, read };
