# BOCKIS-eDEX Windows-Installer: Doppelklick-Build

## Ziel

Im Hauptordner des vollstaendigen Quellprojekts befindet sich `Build-BOCKIS.bat`.
Die Batch-Datei kann unter Windows 11 per Doppelklick ausgefuehrt werden und erstellt
nach Pruefungen die grafische BOCKIS-Setup-EXE. Kenntnisse in npm-Befehlen sind nicht erforderlich.

## Einmalige Voraussetzungen (nur Build-PC)

- Windows x64, Windows PowerShell, Internetverbindung und ausreichend Speicherplatz.
- Node.js x64 **22.12 oder neuer** mit npm, .NET **8 SDK** x64, Python 3.10–3.13 (bevorzugt 3.12), Visual Studio 2022 mit C++-Build-Werkzeugen, Windows SDK und passenden MSVC-v143-Spectre-Bibliotheken (x64/x86).
- .NET Framework 4.x C#-Compiler (`csc.exe`), Bestandteil von Windows.

`Build-BOCKIS.bat` startet den neuen Assistenten `scripts/prepare-windows-build.ps1`.
Er erkennt installierte Werkzeuge und bietet fehlende Komponenten über WinGet nach
jeweils ausdrücklicher Zustimmung zur Installation an. Anschließend prüft er jede
Komponente erneut und übernimmt die aktualisierten Pfade in einen neuen Build-Prozess.
WinGet selbst muss verfügbar sein; andernfalls zeigt der Assistent offizielle Downloadlinks.
Ein nicht reparierbares .NET Framework, verweigerte Installation, fehlende C++-Workload
oder ein erforderlicher Neustart können eine manuelle Korrektur erfordern.
Die BAT verändert keine systemweite PowerShell-Ausführungsrichtlinie. Der Aufruf
mit `-ExecutionPolicy Bypass` gilt nur für den lokalen Assistentenprozess.

Die BAT muss nicht grundsätzlich als Administrator gestartet werden; einzelne
Entwicklerwerkzeug-Installer können eine Windows-UAC-Abfrage anzeigen.

## Voraussetzungen (nur Ziel-PC)

Der fertige Setup-Installer enthält Electron, die Node-Module und den selbständigen
.NET-8-Hardware-Helfer. Node.js, npm, SDK, Python und Visual Studio werden dort **nicht**
benötigt. Setup prüft Windows-Build und Visual C++ x64 Laufzeit-DLLs. Fehlt die Laufzeit,
fragt es nach Zustimmung und lädt sie direkt von Microsoft, prüft die Authenticode-Signatur
und installiert sie. Kein WinGet auf dem Ziel-PC nötig. Bei Ablehnung, Fehler oder
notwendigem Neustart stoppt Setup vor der eigentlichen BOCKIS-Installation.
Im Silent-Modus erfolgt kein automatischer Laufzeitdownload ohne Zustimmung.
PawnIO ist optional; Dienststatus wird geprüft und ein offizieller Download angeboten.
Windhawk, Rainmeter und HWiNFO bleiben optional. Kein automatischer Kernel-Treiber-Install.

## Vorgehen

1. ZIP vollstaendig entpacken (nicht die BAT direkt aus der ZIP starten).
2. Im Projektordner `Build-BOCKIS.bat` doppelt anklicken.
3. Die Konsolenausgabe beobachten; sie bleibt bei Erfolg oder Fehler bis zum Tastendruck offen.
4. Bei Erfolg oeffnet sich `dist/` mit `Bockis-eDEX-Desktop-UI-Setup-<version>.exe`, `latest.yml` und `SHA256SUMS.txt`.

Die fuenf Basisschriften und die drei OFL-Lizenzen liegen in `assets/fonts/`.
Die Vorabpruefung dieser Dateien funktioniert offline. Fuer weitere
Abhaengigkeiten braucht der erste Build weiterhin eine Internetverbindung.
Die Batch-Datei speichert die Ausgabe des letzten Testlaufs einschliesslich
aller Fehlermeldungen im Projektordner unter `BOCKIS-Tests.log`.

`Install-Theme-Fonts.bat` kann alternativ die **Basis- und optionalen** Zusatzschriften
nach Zustimmung zusammen laden. Der normale BOCKIS-Build prueft die Basisfonts separat und fragt
bei fehlenden Dateien nach einem Download. Die Quelle ist `google/fonts` unter
einem festen Commit; fuer jede Fontfamilie wird der SIL-OFL-Lizenztext mitgeladen.
Keine Schrift wird in Windows installiert oder ohne Zustimmung bezogen.

Die Batch-Datei fuehrt diese Schritte aus:

```text
node scripts/ensure-core-fonts.js check
# Falls Fonts fehlen: Download nach Zustimmung
npm run fonts:core
npm run release:preflight
npm ci
npm test
node scripts/build-windows-local.js
npm run release:verify
npm run release:checksums
```

Der lokale Build-Runner startet die bisherigen Build-Schritte einzeln und prueft jeden
Exitcode. Er protokolliert die native Kompilierung in `BOCKIS-Build.log`, fuehrt
anschliessend einen Ladetest von `node-pty` in der installierten Electron-Version aus
und erstellt erst danach den Installer. Ein gemeldeter Rebuild-Fehler stoppt den
Build auch bei einem unerwarteten Exitcode 0. Vorhandene Release-Dateien werden in
`dist/previous-build-*/` gesichert und nicht als aktueller Build verifiziert.
Der lokale Runner ueberspringt die zweite automatische native Kompilierung durch
Electron Builder, nachdem der explizite Rebuild und Ladetest erfolgreich waren.
`npm run dist` bleibt fuer die bisherigen CI-Workflows erhalten. Die BAT startet den Installer nicht.

## Signierter Windows-Build für automatische Updates

Für den automatischen Start eines Updates prüft BOCKIS die Authenticode-Signaturen der installierten Anwendung und der fertigen Setup-EXE. Beide müssen gültig sein und dasselbe Zertifikat verwenden. Unsignierte Builds und der erste Wechsel auf ein neues Zertifikat verwenden den Download über GitHub Releases.

Mit einem Codesignaturzertifikat im Windows-Zertifikatspeicher des Build-Benutzers lässt sich der Build in PowerShell signieren. Verwende den Fingerabdruck des Zertifikats und den absoluten Pfad zu `signtool.exe` aus dem Windows SDK.

```powershell
$env:BOCKIS_SIGN_CERT_SHA1 = "<Zertifikat-Fingerabdruck>"
$env:BOCKIS_SIGNTOOL_PATH = "<absoluter Pfad zu signtool.exe>"
npm run dist -- "--config.win.signtoolOptions.certificateSha1=$env:BOCKIS_SIGN_CERT_SHA1"
npm run release:verify
npm run release:checksums
```

Electron Builder signiert die Anwendung. Der Build signiert anschließend den grafischen Bootstrapper und schreibt erst danach die Prüfsumme in `latest.yml`. Der reguläre Windows-Workflow erstellt weiterhin unsignierte Artefakte, solange dort kein Codesignaturzertifikat eingerichtet ist.

## Fehlerbehebung

- **Installer-Quelldateien fehlen:** Die `build/`-Dateien `tron_bootstrap.cs`, `tron_bootstrap.manifest`, `installer.nsh` und `installer-language.generated.cs` muessen im Repository vorhanden sein. Sie sind kein temporaerer Build-Output und duerfen beim Packen des Quellcodes nicht ausgeschlossen werden.
- **Node.js / npm fehlt:** Den angebotenen WinGet-Schritt bestätigen oder Node.js manuell installieren.
- **.NET 8 SDK fehlt:** Den angebotenen WinGet-Schritt bestätigen; das **SDK**, nicht nur die Runtime, wird benötigt.
- **csc.exe fehlt:** Die .NET-Framework-Installation von Windows pruefen.
- **Schriftdateien fehlen:** Die BAT fragt vor der Vorpruefung, ob sie die fuenf Basisfonts aus dem offiziellen Google-Fonts-Repository laden soll. Nach Zustimmung werden Dateiformat, angepinnter Quell-Hash und Lizenztexte geprueft. Alternativ `npm run fonts:core` ausfuehren oder eigene rechtmaessig vorhandene Font-Dateien in `assets/fonts/` wiederherstellen. Bei Ablehnung stoppt der Build weiterhin sicher.
- **Netzwerk-/Downloadfehler:** Internetzugang, Firewall/Proxy und GitHub-Zugriff pruefen.
- **Native Module / C++ Build Tools:** Der Assistent prueft die Bibliotheken des Standard-MSVC-Toolsets, inklusive Spectre. Vorhandene VS-2022-Installationen werden nach Zustimmung ergaenzt. Bei MSB8040 im Visual Studio Installer die Komponente MSVC v143 x64/x86 Spectre-mitigated libs (Latest) installieren. Bei anderen Fehlern `BOCKIS-Build.log` bereitstellen; die erste konkrete Compiler-/MSBuild-/node-gyp-Meldung ist entscheidend.
- **Build fehlgeschlagen:** Die exakte Fehlermeldung im offenbleibenden Fenster lesen. Nach Behebung erneut doppelklicken.

## Datenschutz und Sicherheit

Die BAT installiert **keine** Windhawk-Mods oder Windhawk-Laufzeit auf dem PC.
Sie baut nur einen Installer, in dem optionale Komponenten mit separater
Nutzerzustimmung angeboten werden. GitHub wird nicht automatisch aktualisiert,
da der lokale Build explizit `--publish never` verwendet.

Der automatische Build wurde strukturell und mit Node.js-Projekttests geprueft.
Ein tatsaechlicher `npm run dist`-Windows-Build muss auf einem passenden Windows-Rechner getestet werden.
