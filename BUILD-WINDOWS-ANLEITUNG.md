# BOCKIS-eDEX Windows-Installer: Doppelklick-Build

## Ziel

Im Hauptordner des vollstaendigen Quellprojekts befindet sich `Build-BOCKIS.bat`.
Die Batch-Datei kann unter Windows 11 per Doppelklick ausgefuehrt werden und erstellt
nach Pruefungen die grafische BOCKIS-Setup-EXE. Kenntnisse in npm-Befehlen sind nicht erforderlich.

## Einmalige Voraussetzungen

- Windows 11 (Buildziel Windows x64; kein Linux- oder macOS-Build).
- **Node.js 22 oder neuer inklusive npm**: https://nodejs.org/
- **.NET 8 SDK** fuer den BOCKIS-Hardware-Monitor: https://dotnet.microsoft.com/download/dotnet/8.0
- **.NET Framework 4.x C#-Compiler** (`csc.exe`), Bestandteil der Windows-.NET-Framework-Installation.
- Internetverbindung, insbesondere beim ersten Build fuer npm, NuGet und gepruefte optionale Installer-Downloads.
- Genuegend freier Speicherplatz fuer Node-Abhaengigkeiten, Electron und die Windows-Installer.

Keine Administratorrechte fuer die Batch-Datei erforderlich. Ein Windows-Installer
kann beim spaeteren **Ausfuehren** je nach Installationsmodus Berechtigungen benoetigen.

## Vorgehen

1. ZIP vollstaendig entpacken (nicht die BAT direkt aus der ZIP starten).
2. Im Projektordner `Build-BOCKIS.bat` doppelt anklicken.
3. Die Konsolenausgabe beobachten; sie bleibt bei Erfolg oder Fehler bis zum Tastendruck offen.
4. Bei Erfolg oeffnet sich `dist/` mit `Bockis-eDEX-Desktop-UI-Setup-<version>.exe`, `latest.yml` und `SHA256SUMS.txt`.

Wichtig: In manchen Quellcode-ZIPs fehlen die fuenf benoetigten Basisfonts.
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
npm install
npm test
npm run dist -- --publish never
npm run release:verify
npm run release:checksums
```

`npm run dist` startet durch die Skripte `predist`/`postdist` automatisch die
Sprach- und Panel-Tour-Pruefung, das native Rebuild, den Hardware-Monitor-Build,
die Beschaffung gepruefter optionaler Komponenten und den abschliessenden
**grafischen BOCKIS-Bootstrapper**. Die BAT startet den Installer nicht.

## Fehlerbehebung

- **Installer-Quelldateien fehlen:** Die `build/`-Dateien `tron_bootstrap.cs`, `tron_bootstrap.manifest`, `installer.nsh` und `installer-language.generated.cs` muessen im Repository vorhanden sein. Sie sind kein temporaerer Build-Output und duerfen beim Packen des Quellcodes nicht ausgeschlossen werden.
- **Node.js / npm fehlt:** Node.js installieren; danach die BAT in einem neuen Fenster starten.
- **.NET 8 SDK fehlt:** Das **SDK**, nicht nur die Runtime, installieren.
- **csc.exe fehlt:** Die .NET-Framework-Installation von Windows pruefen.
- **Schriftdateien fehlen:** Die BAT fragt vor der Vorpruefung, ob sie die fuenf Basisfonts aus dem offiziellen Google-Fonts-Repository laden soll. Nach Zustimmung werden Dateiformat, angepinnter Quell-Hash und Lizenztexte geprueft. Alternativ `npm run fonts:core` ausfuehren oder eigene rechtmaessig vorhandene Font-Dateien in `assets/fonts/` wiederherstellen. Bei Ablehnung stoppt der Build weiterhin sicher.
- **Netzwerk-/Downloadfehler:** Internetzugang, Firewall/Proxy und GitHub-Zugriff pruefen.
- **Native Module / C++ Build Tools:** Gegebenenfalls Visual Studio Build Tools mit C++-Workload installieren. Die erforderlichen Werkzeuge haengen von der lokalen Node/Electron-Umgebung ab.
- **Build fehlgeschlagen:** Die exakte Fehlermeldung im offenbleibenden Fenster lesen. Nach Behebung erneut doppelklicken.

## Datenschutz und Sicherheit

Die BAT installiert **keine** Windhawk-Mods oder Windhawk-Laufzeit auf dem PC.
Sie baut nur einen Installer, in dem optionale Komponenten mit separater
Nutzerzustimmung angeboten werden. GitHub wird nicht automatisch aktualisiert,
da der lokale Build explizit `--publish never` verwendet.

Der automatische Build wurde strukturell und mit Node.js-Projekttests geprueft.
Ein tatsaechlicher `npm run dist`-Windows-Build muss auf einem passenden Windows-Rechner getestet werden.
