# Electron Runtime Build Hotfix (BOCKIS 1.2.8.1)

## Ursache
Der lokale Build aus dem NodePTY-Hotfix hat `node_modules/electron/dist/electron.exe` direkt gestartet. Das Lockfile fixiert Electron 44.9.1; dessen npm-Paket installiert die Runtime bei Bedarf. `npm ci` allein stellt diese Datei nicht sicher. Die gemeldete ENOENT-Ausgabe beweist, dass der direkte Start fehlgeschlagen ist, nicht, warum die Datei fehlte.

## Reparatur
- Vor dem Rebuild wird die Electron-Paketversion mit dem Lockfile verglichen.
- Das mit dem installierten Electron-Paket gelieferte CLI `install-electron` wird explizit mit Windows/x64 als Ziel ausgefuehrt (ohne globales Electron, ohne Versionsupdate). Der offizielle Installer verwendet seinen Download-Cache bzw. seine eingebetteten Pruefsummen. Eine abweichende Dist-Override-Pfadvariable wird fuer diesen Schritt nicht uebernommen.
- Die erwartete EXE muss vorhanden sein; anschliessend wird sie im Node-Modus gestartet und ihre tatsaechliche Electron-Version, Plattform und Architektur geprueft.
- Erst danach werden die alten Release-Dateien gesichert und node-pty neu gebaut und geladen. Download- und Prozessfehler brechen ab und werden in BOCKIS-Build.log protokolliert.
- Keine Aenderung an BAT, Lockfile, GitHub Actions, Installer oder Codesignierung.

Quelle: https://raw.githubusercontent.com/electron/electron/v44.9.1/npm/install.js

## Tests
Linux, Node 22.16.0: npm test, 440 Tests, 438 bestanden, 0 Fehler, 2 uebersprungen. Vier neue Tests simulieren fehlende Runtime, Downloadfehler, Lockfile-Abweichung und einen fehlgeschlagenen Runtime-Probe. Ein echter Windows-Download, Electron-Start, native Kompilierung und Setup-Build wurden hier nicht durchgefuehrt. Bei weiterem Fehler bitte BOCKIS-Build.log aus dem Projektordner bereitstellen.
