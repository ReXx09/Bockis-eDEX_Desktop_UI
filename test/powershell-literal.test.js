"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const { execFileSync } = require("node:child_process");
const { escapePsLiteral } = require("../lib/powershell-literal");

const root = path.join(__dirname, "..");
const quotes = ["'", "\u2018", "\u2019", "\u201A", "\u201B"];

test("PowerShell literal escaping preserves ordinary text and doubles every quote", () => {
  assert.equal(escapePsLiteral("C:\\Max’s Files\\O'Brien"), "C:\\Max’’s Files\\O''Brien");
  assert.equal(escapePsLiteral("C:\\normal path\\file.txt"), "C:\\normal path\\file.txt");
  for (const quote of quotes) assert.equal(escapePsLiteral(quote), quote + quote);
});

test("Windows PowerShell parses escaped quote combinations as one unchanged literal", { skip: process.platform !== "win32" }, () => {
  const cases = [];
  for (const first of quotes) {
    for (const second of quotes) {
      const value = `C:\\Max${first}${second}; Write-Output PROBE; #\\file`;
      cases.push({ value, source: `Write-Output '${escapePsLiteral(value)}'` });
    }
  }
  cases.push({ value: "line1\nline2", source: `Write-Output '${escapePsLiteral("line1\nline2")}'` });
  const payload = Buffer.from(JSON.stringify(cases), "utf8").toString("base64");
  const script = `
$ErrorActionPreference = 'Stop'
$cases = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${payload}')) | ConvertFrom-Json
foreach ($case in $cases) {
  $tokens = $null; $errors = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseInput($case.source, [ref]$tokens, [ref]$errors)
  $commands = @($ast.FindAll({param($node) $node -is [System.Management.Automation.Language.CommandAst]}, $true))
  $literals = @($ast.FindAll({param($node) $node -is [System.Management.Automation.Language.StringConstantExpressionAst] -and $node.StringConstantType -eq 'SingleQuoted'}, $true))
  if ($errors.Count -ne 0 -or $commands.Count -ne 1 -or $literals.Count -ne 1 -or $literals[0].Value -cne $case.value) { throw 'Unsafe or altered PowerShell literal' }
}
`;
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { stdio: "pipe" });
});

test("Windows PowerShell reads UTF-8 scripts with a BOM without changing paths", { skip: process.platform !== "win32" }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bockis-ps-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const value = "C:\\ё\u2019; Write-Output PROBE; #\\file";
  const file = path.join(dir, "literal.ps1");
  fs.writeFileSync(file, `\uFEFF$value = '${escapePsLiteral(value)}'\n[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($value))\n`, "utf8");
  const result = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", file], { encoding: "utf8" }).trim();
  assert.equal(result, Buffer.from(value, "utf8").toString("base64"));
});

function sourcePiece(file, start, end) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return source.slice(first, last);
}

test("Terminal and fallback open handlers quote the actual path", async () => {
  const target = "C:\\Max\u2019; Write-Output PROBE; #";
  const written = [];
  const spawned = [];
  const handlers = new Map();
  const child = () => {
    const process = new EventEmitter();
    process.stderr = new EventEmitter();
    process.unref = () => {};
    setImmediate(() => process.emit("exit", 0));
    return process;
  };
  const context = vm.createContext({
    escapePsLiteral,
    requireTrustedWindow: () => {},
    getSenderWindow: () => ({ id: 1 }),
    terminalSessions: new Map([["1:default", { write: (value) => written.push(value) }]]),
    terminalSessionShells: new Map(),
    fs: { existsSync: () => true, statSync: () => ({ isDirectory: () => true }) },
    os: { homedir: () => "C:\\Users\\Example" },
    ipcMain: { on: (name, fn) => handlers.set(name, fn), handle: (name, fn) => handlers.set(name, fn) },
    spawn: (file, args) => { spawned.push({ file, args }); return child(); }
  });
  vm.runInContext(sourcePiece("main.js", 'ipcMain.on("terminal-cd"', '\nipcMain.handle("terminal-list-remote"'), context);
  vm.runInContext(sourcePiece("main.js", 'ipcMain.handle("terminal-admin"', '\nipcMain.on("terminal-input"'), context);
  vm.runInContext(sourcePiece("main.js", "function invokeItem(targetPath)", "\nfunction pinAllOverlaysBottom"), context);
  handlers.get("terminal-cd")({}, "default", target);
  handlers.get("terminal-admin")({}, target);
  await context.invokeItem(target);
  const literal = `'${escapePsLiteral(target)}'`;
  assert.equal(written[0], `Set-Location -LiteralPath ${literal}\r`);
  assert.ok(spawned[0].args.at(-1).includes(`-WorkingDirectory ${literal}`));
  assert.ok(spawned[1].args.at(-1).includes(`-LiteralPath ${literal}`));
});

test("Generated PowerShell scripts use UTF-8 BOM and escaped paths", async () => {
  const scripts = [];
  const fakeFs = {
    writeFileSync: (file, content) => { if (file.endsWith(".ps1")) scripts.push({ file, content }); },
    existsSync: () => false,
    unlinkSync: () => {}
  };
  const fakeOs = { tmpdir: () => path.join("temp", "ё\u2019; Write-Output PROBE; #$&") };
  const fakeChild = { execFile: (_file, _args, _options, callback) => setImmediate(() => callback(null, "", "")) };
  function load(file) {
    const module = { exports: {} };
    const context = vm.createContext({
      module, exports: module.exports, Buffer, setImmediate,
      require: (name) => {
        if (name === "fs") return fakeFs;
        if (name === "os") return fakeOs;
        if (name === "child_process") return fakeChild;
        if (name === "./clipboard-files") return {};
        if (name.startsWith("./")) return require(path.join(root, "lib", name));
        return require(name);
      }
    });
    vm.runInContext(fs.readFileSync(path.join(root, "lib", file), "utf8"), context);
    return context;
  }
  const desk = load("desktop-shortcuts.js");
  await desk.runPsScript(`Write-Output '${escapePsLiteral(fakeOs.tmpdir())}'`);
  const dock = load("taskbar-dock.js");
  await dock.resolveShortcut("C:\\Max\u2019; Write-Output PROBE; #.lnk");
  const icons = load("system-icons.js");
  await icons.extractDllIcons([{ key: "sample", dll: "sample.dll" }]);
  await icons.extractViaShell([{ orig: "sample", path: "sample" }]);
  await icons.enrichLnkMeta([{ path: "sample.lnk" }]);
  assert.equal(scripts.length, 5);
  for (const { content } of scripts) {
    assert.ok(content.startsWith("\uFEFF"));
    assert.ok(content.includes(escapePsLiteral(fakeOs.tmpdir())));
  }
  assert.ok(scripts[1].content.includes(escapePsLiteral("C:\\Max\u2019; Write-Output PROBE; #.lnk")));
});
