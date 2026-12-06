# BOCKIS 1.2.8.1 — node-pty / Windows Build Hotfix

Basis: Native-Desktop-Build-Assistent-Komplett. Das gemeldete electron-rebuild
Problem betrifft node-pty, nicht den fertigen Installer. Die erste konkrete
Compiler-Fehlermeldung ist im Screenshot nicht enthalten. Fehlende Spectre-Libs
sind eine plausible, nicht bewiesene Ursache. Keine Versionswechsel, keine
Deaktivierung von Spectre oder Terminal, keine Änderung an GitHub Actions,
Codesignierung oder dem Endanwender-Setup.

## Änderungen
- Windows-Build-Assistent prüft das Standard-MSVC-Toolset einschließlich x64
  Spectre-Libs und Windows-SDK-Header und -Libs. Fehlende Komponenten werden
  nach Zustimmung per Visual Studio Installer (vorhandene Installation) oder
  WinGet (Neuinstallation) ergänzt. Neustart-Hinweise stoppen den Build.
- Lokale BAT nutzt einen Node-Runner, der den Rebuild und jede Build-Stufe
  direkt startet, nicht über die verschachtelte npm-Lifecycle-Kette. Nichtnull-
  Exitcodes, Startfehler und explizite Rebuild-Fehlermeldungen stoppen den Build.
- Electron-Ladetest vor NSIS. Kein zweiter automatischer Rebuild im lokalen
  Electron-Builder-Aufruf. Bestehende CI-Skripte bleiben unverändert.
- BOCKIS-Build.log enthält Ausgabe der direkten Build-Stufen (ab Schritt 4/5),
  inklusive Debug-Ausgaben des Rebuild. npm-ci-Fehler bleiben in dessen Konsole.
- Vorhandene Release-Artefakte werden in dist/previous-build-*/ gesichert,
  bevor die direkten Build-Stufen gestartet werden. Keine automatische Veröffentlichung.

## Prüfung und Grenzen
Linux / Node 22.16.0: vollständige npm test Suite; siehe TEST-ERGEBNISSE.txt.
Neue Tests verwenden echte Node-Kindprozesse für Fehlerweitergabe (einschließlich
Exitcode 0 trotz Rebuild-Fehlermeldung), sowie statische PowerShell-Prüfungen.
Windows, Visual Studio, PowerShell, Electron-Ladetest und NSIS wurden nicht real
auf Windows ausgeführt. Der tatsächliche native Kompilierungsfehler ist erst
mit dem vollständigen Windows-Build-Log sicher diagnostizierbar.
Release-Preflight meldet fünf fehlende Basisfonts; der bestehende Download nach
Zustimmung bleibt erhalten. Keine Fontdateien werden mit diesem ZIP ausgeliefert.

## Vorgehen
ZIP frisch entpacken (kurzer Pfad, z.B. C:\BOCKIS-Build), Build-BOCKIS.bat starten,
angebotene Komponenteninstallation bestätigen. Bei Fehlschlag BOCKIS-Build.log
hochladen. Wenn Fehler bereits bei npm ci auftritt, die erste konkrete Meldung
und das npm-Debug-Log aus der Konsole bereitstellen.

Referenzen: https://github.com/microsoft/node-pty#building ;
https://learn.microsoft.com/en-us/visualstudio/install/workload-component-id-vs-build-tools?view=vs-2022
