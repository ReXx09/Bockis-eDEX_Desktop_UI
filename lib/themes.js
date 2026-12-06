const fs = require("fs");
const path = require("path");

function resolveThemesDir() {
  const candidates = [
    path.join(__dirname, "..", "assets", "themes")
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "tron.json"))) return dir;
  }
  return candidates[0];
}

const themesDir = resolveThemesDir();
let customStore = null;

function configureThemeStore(store) {
  customStore = store;
}

const { WALLPAPERS } = require("../src/renderer/background-designs");

function listThemes() {
  if (customStore) return customStore.list();
  try {
    return fs.readdirSync(themesDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
      .map((entry) => entry.name.slice(0, -5))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

function resolveThemeName(name) {
  const n = String(name || "tron").trim();
  if (listThemes().includes(n)) {
    return n;
  }
  return "tron";
}

function resolveDisplayedThemeName(settings = {}) {
  return resolveThemeName(settings.theme || "tron");
}

function loadTheme(name) {
  const resolved = resolveThemeName(name);
  if (customStore) return customStore.load(resolved);
  const file = path.join(themesDir, `${resolved}.json`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { WALLPAPERS, listThemes, loadTheme, resolveThemeName, resolveDisplayedThemeName, themesDir, configureThemeStore };
