const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { powershellCommand, powershellString, signerFingerprintScript } = require('../lib/windows-authenticode');

const root = path.resolve(__dirname, '..');
const dist = path.resolve(process.env.TRON_DIST_DIR || path.join(root, 'dist'));
const metadata = require(path.join(root, 'package.json'));
const version = metadata.displayVersion || metadata.build?.buildVersion || metadata.version;
const buildVersion = metadata.build?.buildVersion || version;
const installer = path.join(dist, `Bockis-eDEX-Desktop-UI-Setup-${version}.exe`);
const payload = `${installer}.payload.exe`;
const blockmap = `${installer}.blockmap`;
const latest = path.join(dist, 'latest.yml');
const assemblyInfo = path.join(dist, 'tron-assembly-info.cs');
const bootstrapSource = path.join(root, 'build', 'tron_bootstrap.cs');
const languageSource = path.join(root, 'build', 'installer-language.generated.cs');
require('./i18n-installer-build.js');
const bootstrapManifest = path.join(root, 'build', 'tron_bootstrap.manifest');
const icon = path.join(root, 'assets', 'icons', 'branding', 'app.ico');
const cscCandidates = [
  path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
  path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe')
];
const csc = cscCandidates.find(candidate => fs.existsSync(candidate));

function signBootstrapper() {
  const tool = process.env.BOCKIS_SIGNTOOL_PATH;
  const thumbprint = String(process.env.BOCKIS_SIGN_CERT_SHA1 || '').trim().toUpperCase();
  if (!tool && !thumbprint) return;
  if (!tool || !path.isAbsolute(tool) || !fs.existsSync(tool) || !/^[A-F0-9]{40}$/.test(thumbprint)) {
    throw new Error('BOCKIS_SIGNTOOL_PATH und BOCKIS_SIGN_CERT_SHA1 müssen für den signierten Bootstrapper gesetzt sein.');
  }
  const appExecutable = path.join(dist, 'win-unpacked', `${metadata.build.productName || metadata.productName}.exe`);
  const command = powershellCommand(`
    $ErrorActionPreference = 'Stop'
    ${signerFingerprintScript}
    $app = ${powershellString(appExecutable)}
    $setup = ${powershellString(installer)}
    $tool = ${powershellString(tool)}
    $publisher = Get-SignerFingerprint $app
    if (!$publisher -or (Get-AuthenticodeSignature -LiteralPath $app).SignerCertificate.Thumbprint -ne '${thumbprint}') {
      throw 'Die gepackte Anwendung muss bereits mit dem gewählten Zertifikat signiert sein.'
    }
    & $tool sign /sha1 '${thumbprint}' /fd SHA256 /tr 'https://timestamp.digicert.com' /td SHA256 $setup
    if ($LASTEXITCODE -ne 0 -or (Get-SignerFingerprint $setup) -cne $publisher) {
      throw 'Die Signatur des fertigen Installers konnte nicht bestätigt werden.'
    }
  `);
  const signed = spawnSync(command.executable, command.args, { stdio: 'inherit', timeout: 180000, windowsHide: true });
  if (signed.error) throw signed.error;
  if (signed.status !== 0) throw new Error(`Signierung des Bootstrapper fehlgeschlagen (Exitcode ${signed.status}).`);
}

if (!fs.existsSync(installer)) throw new Error(`NSIS installer not found: ${installer}`);
if (!csc) throw new Error('csc.exe (.NET Framework 4) not found');

fs.renameSync(installer, payload);
try {
  fs.writeFileSync(assemblyInfo, [
    '[assembly: System.Reflection.AssemblyTitle("Bockis-eDEX Desktop UI Setup")]',
    '[assembly: System.Reflection.AssemblyProduct("Bockis-eDEX Desktop UI")]',
    `[assembly: System.Reflection.AssemblyCompany(${JSON.stringify(metadata.author)})]`,
    `[assembly: System.Reflection.AssemblyVersion("${buildVersion}")]`,
    `[assembly: System.Reflection.AssemblyFileVersion("${buildVersion}")]`,
    `[assembly: System.Reflection.AssemblyInformationalVersion("${version}")]`,
    ''
  ].join('\n'), 'utf8');
  const args = [
    '/nologo',
    '/codepage:65001',
    '/target:exe',
    '/optimize+',
    `/out:${installer}`,
    `/resource:${payload},TRON_PAYLOAD.exe`,
    '/reference:System.dll',
    '/reference:System.Windows.Forms.dll',
    '/reference:System.Drawing.dll',
    '/reference:System.ServiceProcess.dll',
    bootstrapSource,
    languageSource,
    assemblyInfo
  ];
  if (fs.existsSync(icon)) args.unshift(`/win32icon:${icon}`);
  if (fs.existsSync(bootstrapManifest)) args.unshift(`/win32manifest:${bootstrapManifest}`);

  const result = spawnSync(csc, args, { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`csc failed with exit code ${result.status}`);
  signBootstrapper();
  if (fs.existsSync(blockmap)) fs.unlinkSync(blockmap);
  const installerBuffer = fs.readFileSync(installer);
  const sha512 = crypto.createHash('sha512').update(installerBuffer).digest('base64');
  const latestContent = [
    `version: ${version}`,
    'files:',
    `  - url: ${path.basename(installer)}`,
    `    sha512: ${sha512}`,
    `    size: ${installerBuffer.length}`,
    `path: ${path.basename(installer)}`,
    `sha512: ${sha512}`,
    `releaseDate: '${new Date().toISOString()}'`,
    ''
  ].join('\n');
  const latestTemp = `${latest}.tmp`;
  fs.writeFileSync(latestTemp, latestContent, 'utf8');
  fs.renameSync(latestTemp, latest);
  fs.unlinkSync(assemblyInfo);
  fs.unlinkSync(payload);
  console.log(`[tron-bootstrap] created ${installer}`);
} catch (error) {
  if (fs.existsSync(installer)) fs.unlinkSync(installer);
  fs.renameSync(payload, installer);
  if (fs.existsSync(assemblyInfo)) fs.unlinkSync(assemblyInfo);
  throw error;
}
