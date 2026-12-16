const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const originalExecFile = childProcess.execFile;
let failRegistryWrite;
let failRefresh;
let hideIcons;
let iconViewVisible;
let iconToggles;
let wallpaper;
let snapshot;
let commands;
childProcess.execFile = (_file, args, _options, callback) => {
  const command = args[3] || "";
  commands.push(command);
  const error = (failRegistryWrite && command.includes("Set-ItemProperty"))
    || (failRefresh && command.includes("DeskShellRefresh"))
    ? new Error("simulated PowerShell failure")
    : null;
  let stdout = "";
  if (!error) {
    if (command.includes("$desktop = Get-ItemProperty")) stdout = snapshot;
    else if (command.includes(").HideIcons")) stdout = hideIcons;
    else if (command.includes(").Wallpaper")) stdout = wallpaper;
    const iconWrite = command.match(/-Name HideIcons -Value ([01])/);
    if (iconWrite) {
      hideIcons = iconWrite[1];
      const desiredVisible = hideIcons === "0";
      if (iconViewVisible !== desiredVisible) iconToggles += 1;
      iconViewVisible = desiredVisible;
    }
  }
  setImmediate(() => callback(error, stdout, error ? "registry failure" : ""));
};
const { applyAppWallpaper, restoreDesktopIcons, restoreWallpaper, setWindowsWallpaper } = require("../lib/system-desktop");

test.beforeEach(() => {
  failRegistryWrite = false;
  failRefresh = false;
  hideIcons = "1";
  iconViewVisible = false;
  iconToggles = 0;
  wallpaper = "C:\\Users\\Example\\Pictures\\original.png";
  snapshot = "";
  commands = [];
});

test.after(() => {
  childProcess.execFile = originalExecFile;
});

function directory(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-desktop-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const userData = path.join(root, "user-data");
  fs.mkdirSync(userData);
  return userData;
}

test("Does not modify desktop icons when no restore backup exists", async (t) => {
  await restoreDesktopIcons(directory(t));
  assert.equal(commands.length, 0);
});

test("Retains a desktop-icon backup when the Windows restore command fails", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "desktop-icons-backup.json");
  fs.writeFileSync(backup, JSON.stringify({ HideIcons: 0, wasHidden: false }));
  failRegistryWrite = true;

  await assert.rejects(restoreDesktopIcons(dir), /Windows-Desktop konnte nicht wiederhergestellt werden/);

  assert.deepEqual(JSON.parse(fs.readFileSync(backup, "utf8")), { HideIcons: 0, wasHidden: false });
});

test("Does not hide icons again if they were already restored", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "desktop-icons-backup.json");
  fs.writeFileSync(backup, JSON.stringify({ HideIcons: 0, wasHidden: false }));
  hideIcons = "0";
  iconViewVisible = true;

  await restoreDesktopIcons(dir);

  assert.equal(hideIcons, "0");
  assert.equal(iconToggles, 0);
  assert.equal(fs.existsSync(backup), false);
});

test("Repairs a hidden icon view even if the registry was already restored", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "desktop-icons-backup.json");
  fs.writeFileSync(backup, JSON.stringify({ HideIcons: 0, wasHidden: false }));
  hideIcons = "0";
  iconViewVisible = false;

  await restoreDesktopIcons(dir);

  assert.equal(iconViewVisible, true);
  assert.equal(iconToggles, 1);
  assert.equal(fs.existsSync(backup), false);
});

test("Restores originally hidden icons when their current visibility differs", async (t) => {
  const dir = directory(t);
  fs.writeFileSync(path.join(dir, "desktop-icons-backup.json"), JSON.stringify({ HideIcons: 1, wasHidden: true }));
  hideIcons = "0";
  iconViewVisible = true;

  await restoreDesktopIcons(dir);

  assert.equal(hideIcons, "1");
  assert.equal(iconToggles, 1);
});

test("Keeps the icon backup if refreshing Explorer fails", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "desktop-icons-backup.json");
  fs.writeFileSync(backup, JSON.stringify({ HideIcons: 0, wasHidden: false }));
  failRefresh = true;

  await assert.rejects(restoreDesktopIcons(dir), /Windows-Desktop konnte nicht wiederhergestellt werden/);
  assert.equal(fs.existsSync(backup), true);
});

test("Preserves a malformed icon backup without modifying Windows", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "desktop-icons-backup.json");
  fs.writeFileSync(backup, "null");

  await assert.rejects(restoreDesktopIcons(dir), /Symbol.*ungültig/);
  assert.equal(fs.readFileSync(backup, "utf8"), "null");
  assert.equal(commands.length, 0);
});

test("Does not replace an eDEX wallpaper when its original backup is missing", async (t) => {
  wallpaper = "C:\\AppData\\edex-desktop-span-123.bmp";
  snapshot = JSON.stringify({ Wallpaper: wallpaper, History: [], WallpaperStyle: "10", TileWallpaper: "0" });

  await assert.rejects(restoreWallpaper(directory(t)), /keine Windows-Hintergrundsicherung/);
  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
});

test("Recovers a missing wallpaper backup from Windows history before restoring", async (t) => {
  const dir = directory(t);
  const original = path.join(dir, "original.png");
  fs.writeFileSync(original, "picture");
  wallpaper = "C:\\AppData\\edex-desktop-span-123.bmp";
  snapshot = JSON.stringify({
    Wallpaper: wallpaper,
    WallpaperStyle: "10",
    TileWallpaper: "0",
    History: [wallpaper, original]
  });

  await restoreWallpaper(dir);

  assert.equal(commands.some((command) => command.includes(`-Name Wallpaper -Value '${original}'`)), true);
  assert.equal(fs.existsSync(path.join(dir, "wallpaper-backup.json")), false);
});

test("Leaves an unrelated wallpaper alone when no backup exists", async (t) => {
  await restoreWallpaper(directory(t));
  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
});

test("Does not reuse an old backup over an unrelated current wallpaper", async (t) => {
  const dir = directory(t);
  const legacyDir = path.join(path.dirname(dir), "eDEX Desktop Organizer");
  fs.mkdirSync(legacyDir);
  const legacy = path.join(legacyDir, "wallpaper-backup.json");
  fs.writeFileSync(legacy, JSON.stringify({ Wallpaper: path.join(dir, "older.png") }));

  await restoreWallpaper(dir);

  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
  assert.equal(fs.existsSync(legacy), true);
});

test("Preserves a separate old backup when restoring the current one", async (t) => {
  const dir = directory(t);
  const original = path.join(dir, "original.png");
  fs.writeFileSync(original, "picture");
  fs.writeFileSync(path.join(dir, "wallpaper-backup.json"), JSON.stringify({ Wallpaper: original }));
  const legacyDir = path.join(path.dirname(dir), "eDEX Desktop Organizer");
  fs.mkdirSync(legacyDir);
  const legacy = path.join(legacyDir, "wallpaper-backup.json");
  fs.writeFileSync(legacy, JSON.stringify({ Wallpaper: path.join(dir, "older.png") }));

  await restoreWallpaper(dir);

  assert.equal(fs.existsSync(path.join(dir, "wallpaper-backup.json")), false);
  assert.equal(fs.existsSync(legacy), true);
});

test("Restores an existing background with spaces and apostrophes in its path", async (t) => {
  const dir = directory(t);
  const original = path.join(dir, "user's wallpaper.png");
  fs.writeFileSync(original, "picture");
  const backup = path.join(dir, "wallpaper-backup.json");
  fs.writeFileSync(backup, JSON.stringify({ Wallpaper: original, WallpaperStyle: "10", TileWallpaper: "0" }));

  await restoreWallpaper(dir);

  assert.equal(commands.some((command) => command.includes(original.replace(/'/g, "''"))), true);
  assert.equal(fs.existsSync(backup), false);
});

test("Applying and restoring wallpaper escapes typographic quotes", async (t) => {
  const dir = directory(t);
  const original = path.join(dir, "Max\u2019s wallpaper.png");
  const escaped = original.replace(/\u2019/g, "\u2019\u2019");
  fs.writeFileSync(original, "picture");
  fs.writeFileSync(path.join(dir, "wallpaper-backup.json"), JSON.stringify({ Wallpaper: original }));

  await setWindowsWallpaper(original);
  await restoreWallpaper(dir);

  assert.equal(commands.filter((command) => command.includes(`-Name Wallpaper -Value '${escaped}'`)).length, 2);
});

test("Retains an invalid wallpaper backup without changing Windows", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "wallpaper-backup.json");
  fs.writeFileSync(backup, "{invalid");

  await assert.rejects(restoreWallpaper(dir), /Hintergrundsicherung ist ungültig/);
  assert.equal(fs.readFileSync(backup, "utf8"), "{invalid");
  assert.equal(commands.length, 0);
});

test("Retains a backup when the original wallpaper file is unavailable", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "wallpaper-backup.json");
  fs.writeFileSync(backup, JSON.stringify({ Wallpaper: path.join(dir, "missing.png") }));

  await assert.rejects(restoreWallpaper(dir), /Hintergrundbild ist nicht mehr verfügbar/);
  assert.equal(fs.existsSync(backup), true);
  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
});

test("Restores a deliberately blank background rather than an older wallpaper", async (t) => {
  const dir = directory(t);
  const backup = path.join(dir, "wallpaper-backup.json");
  fs.writeFileSync(backup, JSON.stringify({
    backupVersion: 2, Wallpaper: "", WallpaperStyle: "10", TileWallpaper: "0"
  }));

  await restoreWallpaper(dir);

  assert.equal(commands.some((command) => command.includes("-Name Wallpaper -Value ''")), true);
  assert.equal(commands.some((command) => command.includes("$history = Get-ItemProperty")), false);
  assert.equal(fs.existsSync(backup), false);
});

test("Does not apply an eDEX wallpaper when the original cannot be captured", async (t) => {
  const dir = directory(t);
  snapshot = "{invalid";

  await assert.rejects(applyAppWallpaper(dir, {}, "grid"), /Hintergrund konnte nicht gesichert werden/);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
});

test("Does not replace an unavailable original wallpaper that could not be restored", async (t) => {
  const dir = directory(t);
  snapshot = JSON.stringify({ Wallpaper: path.join(dir, "missing.png") });

  await assert.rejects(applyAppWallpaper(dir, {}, "grid"), /Hintergrundbild ist nicht verfügbar/);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
});

test("Does not mistake a missing original wallpaper value for a blank desktop", async (t) => {
  const dir = directory(t);
  snapshot = JSON.stringify({ Wallpaper: null });

  await assert.rejects(applyAppWallpaper(dir, {}, "grid"), /Windows-Hintergrund ist ungültig/);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(commands.some((command) => command.includes("Set-ItemProperty")), false);
});

test('visual wallpaper writes the real BMP with the shared pattern rather than grid fallback', async t=>{
  const dir=directory(t);const original=path.join(dir,'original.png');fs.writeFileSync(original,'original');
  fs.writeFileSync(path.join(dir,'wallpaper-backup.json'),JSON.stringify({Wallpaper:original}));
  const colors={light_black:'#080d12',r:70,g:205,b:240};
  const {paintFor}=require('../src/renderer/background-designs');
  const out=await applyAppWallpaper(dir,{colors},'energy',32);const bmp=fs.readFileSync(out);
  const before = commands.length;
  await applyAppWallpaper(dir,{colors},'energy',32);
  assert.equal(commands.length, before);
  await applyAppWallpaper(dir,{colors},'energy',32,'2k',original);
  assert.ok(commands.length > before);
  assert.equal(bmp.toString('ascii',0,2),'BM');assert.equal(bmp.readInt32LE(18),2560);assert.equal(bmp.readInt32LE(22),1440);
  const x=1280,y=720,offset=54+(1439-y)*2560*3+x*3;
  assert.deepEqual([bmp[offset+2],bmp[offset+1],bmp[offset]],paintFor('energy',colors)(x,y,2560,1440));
  assert.notDeepEqual([bmp[offset+2],bmp[offset+1],bmp[offset]],[8,13,18]);
});

test('Windows uses a physical scene PNG in fill mode and retains the original wallpaper backup', async t=>{
  const dir=directory(t);
  const original=path.join(dir,'original.png');
  fs.writeFileSync(original,'original');
  const backup=path.join(dir,'wallpaper-backup.json');
  fs.writeFileSync(backup,JSON.stringify({Wallpaper:original}));
  for(const kind of ['ember','citadel','gateway','gateway']){
    const out=await applyAppWallpaper(dir,{},kind);
    assert.equal(out,path.join(dir,'edex-desktop-wallpaper-'+kind+'.png'));
    assert.ok(fs.readFileSync(out).equals(fs.readFileSync(path.join(__dirname,'../assets/wallpapers',kind+'.png'))));
    assert.equal(fs.existsSync(out+'.tmp'),false);
    assert.ok(commands.at(-1).includes(out));
    assert.match(commands.at(-1),/WallpaperStyle -Value 10/);
    assert.equal(JSON.parse(fs.readFileSync(backup,'utf8')).Wallpaper,original);
  }
  await restoreWallpaper(dir);
  assert.equal(fs.existsSync(backup),false);
});
