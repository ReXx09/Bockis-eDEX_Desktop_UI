# Native Desktop & Build-Abhängigkeiten – BOCKIS 1.2.8.1

Basis: Power Dialog & Build Hotfix (Connect 14). Version, GitHub Actions, Codesignierungs-Konfiguration, Plugin und Hardware-Erfassung unverändert.

## Mausmodus
- Standard `desktop`: ganzes BOCKIS-Fenster interaktiv; keine 80-ms-Click-through-Schleife oder entsprechende Hover-Listener.
- Optional `overlay`: bisheriges Verhalten, einschließlich modaler Dialoge und Tours; bei Moduswechsel Timer und Listener aufräumen.
- Einstellung: Anzeige & Monitore → Raster & Layout → Desktop-Mausmodus; global, nicht Bestandteil eines Presets.
- Hauptprozess erzwingt Native-Modus auch nach Dateiöffnung, beim Fensterstart und nach Datei-Drag. Click-through beim externen Drag bleibt als zeitlich begrenzte Ausnahme. Windows-Z-Order und Desktop-Recovery wurden nicht neu geschrieben. Separate Dock-Abfragen bleiben bestehen.

## Build-PC
`Build-BOCKIS.bat` ruft den neuen PowerShell-Assistenten auf. Er erkennt Node.js x64 >=22.12, npm, .NET 8 SDK x64 (nicht nur Runtime), Python 3.10–3.13, Visual Studio 2022 C++/MSBuild und Windows SDK sowie .NET Framework csc.exe. Fehlende installierbare Werkzeuge: einzeln zustimmungspflichtiges WinGet-Angebot, danach erneute Prüfung. Aktualisierte PATH- und Python-Werte werden an die neue cmd.exe weitergegeben. Ohne WinGet oder bei fehlgeschlagenem Download/Workload/Neustart manuelle Korrektur. Keine Systemrichtlinienänderung; der lokale PowerShell-Prozess nutzt ExecutionPolicy Bypass.
Die bestehende Font-Prüfung, npm ci, vollständige Tests, lokales Packaging ohne Publish und Prüfsummen bleiben aktiv.

## Ziel-PC
Der Hardware-Helfer ist bereits self-contained net8.0 win-x64; Setup benötigt kein SDK, Node, npm, Python oder Visual Studio. Setup prüft Windows-Build, PowerShell und drei VC++-Runtime-DLLs (Anwesenheitsprüfung, kein exakter Mindestversionsnachweis). Fehlende VC++-Runtime: nach Zustimmung offizieller Microsoft-Download, gültige Authenticode-Signatur und Microsoft-Herausgeber, geschütztes temporäres Verzeichnis, Neustart-/Fehlerbehandlung, erneute DLL-Prüfung. Bei Ablehnung oder nicht bestätigter Runtime wird vor der BOCKIS-Installation abgebrochen. Silent Setup installiert keine fehlende Runtime ohne Zustimmung. PawnIO-Dienststatus wird im Bootstrapper zusätzlich geprüft; Downloadseite optional, kein automatischer Treiberinstall. Nach NSIS werden App-EXE, app.asar und Hardware-Helfer geprüft. Windhawk/Rainmeter bleiben optional; keine Installation dieser Werkzeuge auf dem Build-PC.

## Tests und Grenzen
- JavaScript: 430 Tests, 428 bestanden, 0 fehlgeschlagen, 2 übersprungen (Windows-/Dateisystemabhängigkeit).
- Neue Tests: Mausmodus mit Timer-/Listener-Lifecycle, Hauptprozess-Drag-Ausnahme, globale Einstellung/Preset-Unabhängigkeit, statische Build- und Setup-Verträge. Vorhandene Overlay-Tests prüfen ausdrücklich Overlay-Modus; Settings-Test erfasst neue Modusübergabe.
- Keine echte Windows-, C#-, PowerShell-, NSIS- oder UAC-Ausführung in dieser Linux-Umgebung. WinGet-Installationen und VC++-Authenticode müssen auf Windows geprüft werden. Keine gemessenen CPU-/RAM-Einsparungen. Externes Drag & Drop und Windows-Desktop-Recovery im echten Windows erneut prüfen.
- Release-Preflight meldet fünf fehlende Basisfonts aus dem bisherigen Quellarchiv. Die BAT bietet den bereits vorhandenen, verifizierten Font-Download an. Keine Fontdateien hinzugefügt. Kein Windows-Installer gebaut.

Offizielle Links: https://learn.microsoft.com/dotnet/core/install/windows ; https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist ; https://learn.microsoft.com/visualstudio/install/command-line-parameter-examples ; https://learn.microsoft.com/windows/package-manager/winget/install
