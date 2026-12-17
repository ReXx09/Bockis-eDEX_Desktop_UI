'use strict';
// Local build only: do not rely on npm's nested lifecycle exit propagation.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { baseName, verifyArtifacts } = require('./release-tools');
const root = path.resolve(__dirname, '..');
const rebuildFailure = /Rebuild Failed|node-gyp failed to rebuild|An unhandled error occurred inside electron-rebuild/i;

function packageBin(name, bin, directory = root) {
  const dir = path.join(directory, 'node_modules', ...name.split('/'));
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const entry = typeof meta.bin === 'string' ? meta.bin : meta.bin?.[bin];
  if (!entry) throw Error(`CLI fehlt: ${name}/${bin}`);
  return path.join(dir, entry);
}
function runStage(stage, log, directory = root) {
  return new Promise((resolve, reject) => {
    const announce = `\n[BUILD] ${stage.name}\n`;
    process.stdout.write(announce); fs.appendFileSync(log, announce);
    const child = spawn(stage.exe, stage.args, {cwd:directory, windowsHide:true, env:{...process.env,...stage.env}, stdio:['ignore','pipe','pipe']});
    let failedText = false;
    const inspect = stream => {
      let tail = '';
      stream.on('data', data => {
        fs.appendFileSync(log, data); (stream === child.stderr ? process.stderr : process.stdout).write(data);
        if (stage.rebuild && rebuildFailure.test(tail + data.toString())) failedText = true;
        tail = (tail + data.toString()).slice(-512);
      });
    };
    inspect(child.stdout); inspect(child.stderr);
    child.once('error', error => reject(Error(`${stage.name}: ${error.message}`)));
    child.once('close', (code, signal) => {
      if (code !== 0 || failedText) reject(Error(`${stage.name}: Exit ${code}${signal ? ` (${signal})` : ''}${failedText ? ' / Rebuild-Fehler erkannt' : ''}`));
      else resolve();
    });
  });
}
async function executeStages(stages, run) {
  for (const stage of stages) await run(stage);
}
function archivePrevious(dist) {
  const names = [baseName, `${baseName}.blockmap`, `${baseName}.payload.exe`, 'latest.yml', 'SHA256SUMS.txt'];
  const existing = names.filter(name => fs.existsSync(path.join(dist, name)));
  if (!existing.length) return;
  const backup = fs.mkdtempSync(path.join(dist, 'previous-build-'));
  for (const name of existing) fs.renameSync(path.join(dist,name),path.join(backup,name));
  console.log(`[BUILD] Alte Release-Dateien gesichert: ${backup}`);
}
// Electron 44 installs its binary on demand. npm ci installs the JS package,
// but not necessarily dist/electron.exe. Use the locked package's own CLI.
async function prepareElectron(run, directory = root) {
  const dir = path.join(directory, 'node_modules', 'electron');
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(directory, 'package-lock.json'), 'utf8'));
  const expected = lock.packages?.['node_modules/electron']?.version;
  if (!expected || meta.version !== expected) throw Error(`Electron-Paketversion stimmt nicht mit Lockfile ueberein: ${meta.version} / ${expected || 'fehlt'}. npm ci erneut ausfuehren.`);
  const electron = path.join(dir, 'dist', 'electron.exe');
  const env = {ELECTRON_INSTALL_PLATFORM:'win32', ELECTRON_INSTALL_ARCH:'x64', ELECTRON_OVERRIDE_DIST_PATH:'', ELECTRON_SKIP_BINARY_DOWNLOAD:''};
  await run({name:'Electron / Runtime bereitstellen',exe:process.execPath,args:[packageBin('electron','install-electron',directory)],env});
  if (!fs.existsSync(electron) || !fs.statSync(electron).isFile()) {
    throw Error(`Electron-Download unvollstaendig: ${electron} fehlt. Download-Ausgabe, Netzwerk/Proxy und Windows-Sicherheitsverlauf pruefen.`);
  }
  const probe = `const expected=${JSON.stringify(expected)}; console.log('Electron '+process.versions.electron+' / '+process.platform+' / '+process.arch); if(process.versions.electron!==expected || process.platform!=='win32' || process.arch!=='x64') process.exit(1);`;
  await run({name:'Electron / Runtime-Version und Architektur',exe:electron,args:['-e',probe],env:{...env,ELECTRON_RUN_AS_NODE:'1'}});
  return electron;
}
async function prepareElectronOnly() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 erforderlich.');
  const log = path.join(root, 'BOCKIS-Build.log');
  fs.writeFileSync(log, `BOCKIS Electron runtime preparation ${new Date().toISOString()}\nNode ${process.version} ${process.arch}\n`);
  try {
    await prepareElectron(stage => runStage(stage, log));
  } catch (error) {
    fs.appendFileSync(log, `\n[FEHLER] ${error.message}\n`);
    throw error;
  }
}
async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 erforderlich.');
  const dist = path.join(root,'dist');
  fs.mkdirSync(dist,{recursive:true});
  const log = path.join(root,'BOCKIS-Build.log');
  fs.writeFileSync(log,`BOCKIS local build ${new Date().toISOString()}\nNode ${process.version} ${process.arch}\nPython ${process.env.NODE_GYP_FORCE_PYTHON || '-'}\nVS ${process.env.BOCKIS_VS2022_PATH || '-'}\n`);
  const nodeStage = (name, script, args = [], extra = {}) => ({name,exe:process.execPath,args:[script,...args],...extra});
  try {
    const electron = await prepareElectron(stage=>runStage(stage,log));
    archivePrevious(dist);
    const stages = [
    nodeStage('Sprachen', 'scripts/i18n-check.js'),
    nodeStage('Panel-Tour', 'scripts/panel-tour-build.js', ['--check']),
    nodeStage('node-pty / Electron-Rebuild', packageBin('@electron/rebuild','electron-rebuild'), ['-f','-w','node-pty','-a','x64'], {rebuild:true,env:{DEBUG:'electron-rebuild*',npm_config_loglevel:'verbose'}}),
    {name:'node-pty / Electron-Ladetest',exe:electron,args:['-e',"require('node-pty'); console.log('node-pty loaded in Electron ' + process.versions.electron); if (!process.versions.electron) process.exit(1);"],env:{ELECTRON_RUN_AS_NODE:'1'}},
    nodeStage('Assets','scripts/prepare-assets.js'),
    nodeStage('Rainmeter','scripts/prepare-rainmeter.js'),
    nodeStage('Windhawk','scripts/prepare-windhawk.js'),
    {name:'Hardware-Monitor (.NET 8)',exe:'dotnet.exe',args:['publish','hardware-monitor/BockisHardwareMonitor.csproj','--configuration','Release','--output','build/hardware-monitor']},
  ];
    await executeStages(stages,stage=>runStage(stage,log));
    await executeStages([
      // Native addon already rebuilt and loaded by the actual local Electron binary.
      nodeStage('NSIS-Installer',packageBin('electron-builder','electron-builder'),['--win','nsis','--x64','--publish','never','-c.npmRebuild=false']),
      nodeStage('Grafischer Bootstrapper','scripts/build-tron-installer.js')
    ],stage=>runStage(stage,log));
    verifyArtifacts(dist);
  } catch(error) {
    fs.appendFileSync(log,`\n[FEHLER] ${error.message}\n`);
    console.error(`[FEHLER] ${error.message}\nDiagnose: ${log}`);
    throw error;
  }
}
if(require.main===module) {
  const action = process.argv.includes('--prepare-electron-only') ? prepareElectronOnly : main;
  action().catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports={runStage,executeStages,archivePrevious,packageBin,prepareElectron,prepareElectronOnly};
