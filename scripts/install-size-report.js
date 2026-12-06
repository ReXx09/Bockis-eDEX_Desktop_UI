'use strict';
// Read-only logical byte counts. Never follow symbolic links or junctions.
const fs = require('node:fs');
const path = require('node:path');

function category(relative) {
  const name = relative.split(path.sep).join('/').toLowerCase();
  if (name.startsWith('resources/hardware-monitor/')) return 'Hardware-Monitor (.NET + Sensorbibliothek)';
  if (name === 'resources/app.asar') return 'BOCKIS app.asar (Code, Assets, Abhaengigkeiten)';
  if (name.startsWith('resources/app.asar.unpacked/')) return 'BOCKIS app.asar.unpacked (native Komponenten)';
  if (name.startsWith('resources/app/')) return 'BOCKIS app (nicht archiviert)';
  if (name.startsWith('resources/')) return 'Weitere App-Ressourcen';
  if (name.startsWith('locales/')) return 'Electron-Sprachressourcen';
  if (!name.includes('/') && name.startsWith('uninstall')) return 'Deinstallationsprogramm';
  if (!name.includes('/') && /\.(exe|dll|pak|bin|dat|json)$/.test(name)) return 'Electron / Chromium / Node.js (Programmdateien)';
  return 'Sonstige Dateien';
}
function scan(root) {
  const directory = path.resolve(root);
  const rootStat = fs.lstatSync(directory);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('Ein regulaerer Installationsordner ist erforderlich.');
  const groups = new Map(), files = [], skipped = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
      const file = path.join(dir, entry.name);
      const relative = path.relative(directory, file);
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) { skipped.push(relative); continue; }
      if (stat.isDirectory()) { walk(file); continue; }
      if (!stat.isFile()) { skipped.push(relative); continue; }
      const group = category(relative);
      groups.set(group, (groups.get(group) || 0) + stat.size);
      files.push({file:relative, bytes:stat.size});
    }
  }
  walk(directory);
  files.sort((a,b)=>b.bytes-a.bytes || a.file.localeCompare(b.file));
  return {directory, totalBytes:files.reduce((sum,f)=>sum+f.bytes,0), fileCount:files.length,
    groups:[...groups].map(([component,bytes])=>({component,bytes})).sort((a,b)=>b.bytes-a.bytes),
    largestFiles:files.slice(0,20), skipped};
}
function mib(bytes) { return (bytes/1048576).toFixed(2); }
function main(args) {
  const json = args.includes('--json');
  const paths = args.filter(a=>a !== '--json');
  if (paths.length > 1 || paths.some(a=>a.startsWith('--'))) throw new Error('Usage: npm run size:report -- [Installationsordner] [--json]');
  const report = scan(paths[0] || path.join(__dirname,'..','dist','win-unpacked'));
  if (json) { console.log(JSON.stringify(report,null,2)); return; }
  console.log(`Ordner: ${report.directory}\nDateien: ${report.fileCount}\nGesamt: ${mib(report.totalBytes)} MiB (${report.totalBytes} Bytes)`);
  console.log('\nKomponenten:');
  for (const g of report.groups) console.log(`${mib(g.bytes).padStart(10)} MiB  ${g.component}`);
  console.log('\nGroesste Dateien:');
  for (const f of report.largestFiles) console.log(`${mib(f.bytes).padStart(10)} MiB  ${f.file}`);
  if (report.skipped.length) console.log(`\nNicht verfolgt (Links/Spezialdateien): ${report.skipped.length}`);
  console.log('\nLogische Dateigroesse; keine Registry-Schaetzung, kein belegter Plattenplatz, keine externen Programme oder Nutzerdaten ausserhalb des Ordners.');
}
if(require.main===module) { try { main(process.argv.slice(2)); } catch(error) { console.error(`[size:report] ${error.message}`); process.exitCode=1; } }
module.exports={scan,category};
