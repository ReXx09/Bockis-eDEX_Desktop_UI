"use strict";

const fs = require("fs");
const path = require("path");
const https = require("https");

const SOURCES = Object.freeze([
  { id: "easylist", url: "https://easylist.to/easylist/easylist.txt" },
  { id: "easyprivacy", url: "https://easylist.to/easylist/easyprivacy.txt" }
]);
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const CACHE_VERSION = 1;
const MEDIA_CORE_HOSTS = Object.freeze([
  "youtube.com", "youtube-nocookie.com", "ytimg.com", "googlevideo.com",
  "googleapis.com", "gstatic.com", "googleusercontent.com",
  "accounts.google.com", "accounts.youtube.com", "consent.google.com",
  "myaccount.google.com"
]);

function parseRules(text) {
  const rules = [];
  const exceptions = [];
  for (const raw of String(text || "").split(/\r?\n/)) {
    let rule = raw.trim();
    if (!rule || rule.startsWith("!") || rule.startsWith("[") || rule.startsWith("/") || rule.includes("##")) continue;
    const exception = rule.startsWith("@@");
    if (exception) rule = rule.slice(2);
    if (!rule.startsWith("||")) continue;
    rule = rule.slice(2).split("$", 1)[0];
    const match = rule.match(/^([a-z0-9.-]+)(?:\^|\/|$)/i);
    if (!match || !match[1].includes(".")) continue;
    const host = match[1].toLowerCase();
    const target = exception ? exceptions : rules;
    if (!target.includes(host)) target.push(host);
  }
  return { rules, exceptions };
}

function matchesHost(hostname, rule) {
  return hostname === rule || hostname.endsWith("." + rule);
}

function createMatcher(ruleSet, protectedHosts = []) {
  const rules = ruleSet?.rules || [];
  const exceptions = ruleSet?.exceptions || [];
  return urlValue => {
    let url;
    try { url = new URL(urlValue); } catch { return false; }
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (protectedHosts.some(rule => matchesHost(url.hostname, rule))) return false;
    if (exceptions.some(rule => matchesHost(url.hostname, rule))) return false;
    return rules.some(rule => matchesHost(url.hostname, rule));
  };
}

function requestText(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 2) return reject(new Error("Zu viele Weiterleitungen der Filterliste"));
    const request = https.get(url, { headers: { "User-Agent": "BOCKIS Media Center filter updater" } }, response => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        return requestText(new URL(response.headers.location, url).href, redirectCount + 1).then(resolve, reject);
      }
      if (response.statusCode !== 200) {
        response.resume();
        return reject(new Error(`Filterliste antwortete mit HTTP ${response.statusCode}`));
      }
      let total = 0;
      const chunks = [];
      response.on("data", chunk => {
        total += chunk.length;
        if (total <= MAX_SOURCE_BYTES) chunks.push(chunk);
        else request.destroy(new Error("Filterliste ist zu groß"));
      });
      response.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    });
    request.setTimeout(15000, () => request.destroy(new Error("Zeitüberschreitung beim Laden der Filterliste")));
    request.on("error", reject);
  });
}

function create({ userDataPath }) {
  const cachePath = path.join(userDataPath, "media-blocklist.json");
  let ruleSet = { rules: [], exceptions: [] };
  let matcher = createMatcher(ruleSet, MEDIA_CORE_HOSTS);
  let lastUpdated = 0;
  let updating = false;
  const sessions = new Set();

  function install(session) {
    if (!session || sessions.has(session)) return;
    sessions.add(session);
    session.webRequest.onBeforeRequest({ urls: ["http://*/*", "https://*/*"] }, (details, callback) => {
      callback({ cancel: matcher(details.url) });
    });
  }

  function loadCache() {
    try {
      const data = JSON.parse(fs.readFileSync(cachePath, "utf8"));
      if (data.version !== CACHE_VERSION || !data.ruleSet) return;
      ruleSet = {
        rules: Array.isArray(data.ruleSet.rules) ? data.ruleSet.rules : [],
        exceptions: Array.isArray(data.ruleSet.exceptions) ? data.ruleSet.exceptions : []
      };
      matcher = createMatcher(ruleSet, MEDIA_CORE_HOSTS);
      lastUpdated = Number(data.updatedAt) || 0;
    } catch (error) {
      if (error.code !== "ENOENT") console.warn("Media-Blockliste konnte nicht geladen werden:", error.message);
    }
  }

  async function update() {
    if (updating) return status();
    updating = true;
    try {
      const combined = { rules: [], exceptions: [] };
      for (const source of SOURCES) {
        const parsed = parseRules(await requestText(source.url));
        combined.rules.push(...parsed.rules);
        combined.exceptions.push(...parsed.exceptions);
      }
      ruleSet = {
        rules: [...new Set(combined.rules)],
        exceptions: [...new Set(combined.exceptions)]
      };
      matcher = createMatcher(ruleSet, MEDIA_CORE_HOSTS);
      lastUpdated = Date.now();
      fs.mkdirSync(path.dirname(cachePath), { recursive: true });
      fs.writeFileSync(cachePath, JSON.stringify({ version: CACHE_VERSION, updatedAt: lastUpdated, ruleSet }));
      return status();
    } finally {
      updating = false;
    }
  }

  function status() {
    return {
      enabled: true,
      updating,
      updatedAt: lastUpdated || null,
      ruleCount: ruleSet.rules.length,
      sourceCount: SOURCES.length
    };
  }

  loadCache();
  return { install, update, status };
}

module.exports = { SOURCES, MEDIA_CORE_HOSTS, parseRules, createMatcher, create };
