"use strict";

const fs = require("fs");
const path = require("path");

const BROWSERS = [
  {
    id: "brave",
    label: "Brave",
    processName: "brave.exe",
    shields: true,
    installUrl: "https://brave.com/download/",
    candidates: [
      ["LOCALAPPDATA", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"],
      ["PROGRAMFILES", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"],
      ["PROGRAMFILES(X86)", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"]
    ]
  },
  {
    id: "edge",
    label: "Microsoft Edge",
    processName: "msedge.exe",
    shields: false,
    installUrl: "https://www.microsoft.com/edge/download",
    candidates: [
      ["LOCALAPPDATA", "Microsoft", "Edge", "Application", "msedge.exe"],
      ["PROGRAMFILES", "Microsoft", "Edge", "Application", "msedge.exe"],
      ["PROGRAMFILES(X86)", "Microsoft", "Edge", "Application", "msedge.exe"]
    ]
  },
  {
    id: "chrome",
    label: "Google Chrome",
    processName: "chrome.exe",
    shields: false,
    installUrl: "https://www.google.com/chrome/",
    candidates: [
      ["LOCALAPPDATA", "Google", "Chrome", "Application", "chrome.exe"],
      ["PROGRAMFILES", "Google", "Chrome", "Application", "chrome.exe"],
      ["PROGRAMFILES(X86)", "Google", "Chrome", "Application", "chrome.exe"]
    ]
  },
  {
    id: "vivaldi",
    label: "Vivaldi",
    processName: "vivaldi.exe",
    shields: true,
    installUrl: "https://vivaldi.com/download/",
    candidates: [
      ["LOCALAPPDATA", "Vivaldi", "Application", "vivaldi.exe"],
      ["PROGRAMFILES", "Vivaldi", "Application", "vivaldi.exe"],
      ["PROGRAMFILES(X86)", "Vivaldi", "Application", "vivaldi.exe"]
    ]
  },
  {
    id: "opera",
    label: "Opera",
    processName: "opera.exe",
    shields: true,
    installUrl: "https://www.opera.com/download",
    candidates: [
      ["LOCALAPPDATA", "Programs", "Opera", "opera.exe"],
      ["PROGRAMFILES", "Opera", "opera.exe"],
      ["PROGRAMFILES(X86)", "Opera", "opera.exe"]
    ]
  }
];

const BY_ID = new Map(BROWSERS.map(browser => [browser.id, browser]));

function browserById(id) {
  const browser = BY_ID.get(String(id || ""));
  if (!browser) throw new Error("Unbekannter Browser");
  return browser;
}

function resolveCandidate(candidate, environment = process.env) {
  const [variable, ...parts] = candidate;
  const root = environment[variable];
  return root ? path.join(root, ...parts) : "";
}

function resolveBrowser(id, environment = process.env) {
  const browser = browserById(id);
  const executable = browser.candidates
    .map(candidate => resolveCandidate(candidate, environment))
    .find(file => file && fs.existsSync(file)) || "";
  return {
    id: browser.id,
    label: browser.label,
    processName: browser.processName,
    shields: browser.shields,
    installUrl: browser.installUrl,
    executable
  };
}

function listBrowsers(environment = process.env) {
  return BROWSERS.map(browser => resolveBrowser(browser.id, environment));
}

function profilePath(userData, id, scope = "panel") {
  browserById(id);
  if (!/^[a-z0-9-]+$/.test(String(scope))) throw new Error("Ungültiger Browser-Profilbereich");
  return path.join(userData, `${id}-${scope}-profile`);
}

module.exports = {
  DEFAULT_BROWSER: "brave",
  browserById,
  listBrowsers,
  profilePath,
  resolveBrowser
};
