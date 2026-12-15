"use strict";

const fs = require("fs");
const path = require("path");
const https = require("https");

const SOURCES = Object.freeze([
  { id: "easylist", url: "https://easylist.to/easylist/easylist.txt" },
  { id: "easyprivacy", url: "https://easylist.to/easylist/easyprivacy.txt" }
]);
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const MAX_SOURCE_TIME_MS = 30000;
const CACHE_VERSION = 3;
const RESOURCE_TYPES = new Set([
  "main_frame", "sub_frame", "stylesheet", "script", "image", "font",
  "object", "media", "xmlhttprequest", "xhr", "websocket", "ping", "other"
]);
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
    const [pattern, options = ""] = rule.slice(2).split("$", 2);
    rule = pattern;
    const match = rule.match(/^([a-z0-9.-]+)(.*)$/i);
    if (!match || !match[1].includes(".")) continue;
    const host = match[1].toLowerCase();
    const optionValues = options.split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
    const types = optionValues.filter(value => RESOURCE_TYPES.has(value));
    const excludedTypes = optionValues
      .filter(value => value.startsWith("~") && RESOURCE_TYPES.has(value.slice(1)))
      .map(value => value.slice(1));
    const domains = optionValues.find(value => value.startsWith("domain="))
      ?.slice("domain=".length).split("|").filter(Boolean) || null;
    const entry = {
      host,
      ...(match[2] && match[2] !== "^" ? { path: match[2] } : {}),
      ...(types.length ? { types } : {}),
      ...(excludedTypes.length ? { excludedTypes } : {}),
      ...(domains ? { domains } : {}),
      ...(optionValues.includes("third-party") ? { thirdParty: true } : {}),
      ...(optionValues.includes("~third-party") ? { thirdParty: false } : {}),
      ...(optionValues.includes("important") ? { important: true } : {})
    };
    const target = exception ? exceptions : rules;
    if (!target.some(value => JSON.stringify(value) === JSON.stringify(entry))) {
      target.push(entry);
    }
  }
  return { rules, exceptions };
}

function matchesHost(hostname, rule) {
  return hostname === rule || hostname.endsWith("." + rule);
}

function normalizeRule(rule) {
  if (typeof rule === "string") return { host: rule, types: null };
  if (!rule || typeof rule.host !== "string") return null;
  return {
    host: rule.host.toLowerCase(),
    path: typeof rule.path === "string" ? rule.path : "",
    types: Array.isArray(rule.types) ? rule.types : null,
    excludedTypes: Array.isArray(rule.excludedTypes) ? rule.excludedTypes : null,
    domains: Array.isArray(rule.domains) ? rule.domains : null,
    thirdParty: typeof rule.thirdParty === "boolean" ? rule.thirdParty : null,
    important: rule.important === true
  };
}

function hostFromUrl(value) {
  try { return new URL(value).hostname.toLowerCase(); } catch { return ""; }
}

function siteKey(hostname) {
  const labels = String(hostname || "").split(".").filter(Boolean);
  return labels.length > 1 ? labels.slice(-2).join(".") : labels[0] || "";
}

function matchesRuleUrl(url, rule) {
  if (!matchesHost(url.hostname, rule.host)) return false;
  if (!rule.path) return true;
  const path = `${url.pathname}${url.search}`;
  const pattern = rule.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\\\^/g, "(?:[^A-Za-z0-9_.%-]|$)");
  return new RegExp(`^${pattern}`, "i").test(path);
}

function createMatcher(ruleSet, protectedHosts = []) {
  const rules = (ruleSet?.rules || []).map(normalizeRule).filter(Boolean);
  const exceptions = (ruleSet?.exceptions || []).map(normalizeRule).filter(Boolean);
  return (urlValue, context = {}) => {
    let url;
    try { url = new URL(urlValue); } catch { return false; }
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (protectedHosts.some(rule => matchesHost(url.hostname, rule))) return false;
    const resourceType = String(context.resourceType || "").replace(/[A-Z]/g, value => "_" + value.toLowerCase());
    const initiator = hostFromUrl(context.initiator || context.referrer || "");
    const thirdParty = initiator ? siteKey(initiator) !== siteKey(url.hostname) : null;
    const applies = rule => {
      if (!matchesRuleUrl(url, rule)) return false;
      if (rule.types && !rule.types.includes(resourceType)) return false;
      if (rule.excludedTypes && rule.excludedTypes.includes(resourceType)) return false;
      if (rule.thirdParty !== null && thirdParty !== null && rule.thirdParty !== thirdParty) return false;
      if (rule.domains) {
        if (!initiator) return false;
        const excluded = rule.domains
          .filter(domain => domain.startsWith("~"))
          .some(domain => {
            const normalized = domain.slice(1).toLowerCase();
            return initiator === normalized || initiator.endsWith("." + normalized);
          });
        const included = rule.domains.filter(domain => !domain.startsWith("~"));
        const includedMatch = !included.length || included.some(domain => {
          const normalized = domain.toLowerCase();
          return initiator === normalized || initiator.endsWith("." + normalized);
        });
        if (excluded || !includedMatch) return false;
      }
      return true;
    };
    if (rules.some(rule => rule.important && applies(rule))) return true;
    if (exceptions.some(applies)) return false;
    return rules.some(applies);
  };
}

function requestText(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 2) return reject(new Error("Zu viele Weiterleitungen der Filterliste"));
    const request = https.get(url, { headers: { "User-Agent": "BOCKIS Media Center filter updater" } }, response => {
      const finish = () => clearTimeout(deadline);
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        finish();
        response.resume();
        return requestText(new URL(response.headers.location, url).href, redirectCount + 1).then(resolve, reject);
      }
      if (response.statusCode !== 200) {
        finish();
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
      response.on("end", () => {
        finish();
        resolve(Buffer.concat(chunks).toString("utf8"));
      });
      response.on("error", error => {
        finish();
        reject(error);
      });
    });
    const deadline = setTimeout(() => request.destroy(new Error("Zeitüberschreitung beim Laden der Filterliste")), MAX_SOURCE_TIME_MS);
    request.setTimeout(15000, () => request.destroy(new Error("Zeitüberschreitung beim Laden der Filterliste")));
    request.on("error", error => {
      clearTimeout(deadline);
      reject(error);
    });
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
      callback({
        cancel: matcher(details.url, {
          resourceType: details.resourceType,
          initiator: details.initiator || details.referrer
        })
      });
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
