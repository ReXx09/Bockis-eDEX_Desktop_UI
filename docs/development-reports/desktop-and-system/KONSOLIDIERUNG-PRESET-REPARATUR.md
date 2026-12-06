# BOCKIS 1.2.8.1 – Konsolidierung und Preset-Reparatur

## Basis und Zusammenführung

- Hauptbasis: `Bockis-eDEX_Desktop_UI-master(5).zip` (enthält die Hardware-Temperatur-Reparatur).
- Vergleichsbasis: Connect 0.7 Komplett. Integration der Änderungen aus `BOCKIS-1.2.8.1-Connect-0.9-Monitor-Reparatur.zip` sowie `BOCKIS-Connect-Verbindungsreparatur-Update.zip` auf Quellcodeebene.
- Manuell aufgelöste Konflikte: lokalisierte Touch-Portal-Hilfe, Plugin-Registrierung/Version und CUSTOM-PNG-Darstellung, Plugin-Dokumentation. Die aktuellen CPU-/NVMe-Fallbacks sind erhalten.
- Anwendungs- und Installer-Version bleiben 1.2.8.1. Die interne Touch-Portal-Plugin-Version ist 11. Build-BOCKIS.bat, Versionsmetadaten, GitHub-Workflows und Code-Signing-Einstellungen wurden nicht verändert.

## Installation

1. BOCKIS und Touch Portal vollständig beenden. Den alten Projektordner und das lokale BOCKIS-Benutzerprofil sichern.
2. Das vollständige **Quellcode-Archiv** in einen neuen, leeren Ordner entpacken. Keine alten Update-ZIPs darüberkopieren. Den Ordner mit `package.json` öffnen.
3. `Build-BOCKIS.bat` wie bisher ausführen. Beim Download fehlender OFL-Kernschriften mit J zustimmen. Benötigte npm-Abhängigkeiten, Build-Ausgaben und der Hardware-Helfer werden neu aufgebaut; die vorhandenen Build-Skripte beschaffen die benötigten Drittanbieter-Installer. Generierte Binärdateien, npm-Cache, `node_modules`, `dist`, Schriftdateien und lokale Benutzerdaten sind nicht Bestandteil des Archivs. Der Build benötigt gegebenenfalls Internet und die bisherigen Windows-Build-Voraussetzungen.
4. Die erzeugte Setup.exe aus `dist` installieren. Die Benutzerprofile werden nicht durch das Quellcode-Archiv ersetzt. Installationsverhalten unter Windows in dieser Umgebung nicht getestet.
5. Für Touch Portal die im Ordner `touch-portal` enthaltene `BOCKIS-eDEX-Connect-Version11.tpp` importieren, Touch Portal vollständig neu starten. BOCKIS-Tray: Connect aktivieren, falls nicht schon aktiv. Token kopieren und in die Plugin-Einstellungen einfügen. Dieser Token bleibt bei Neustarts erhalten. Siehe `../hardware-and-connect/CONNECT-REPARATUR.md`.

## Neue Preset-Semantik

- Einstellungen speichern und Theme Studio aktivieren ändern nur die Arbeitskonfiguration. Der Hauptprozess ignoriert alte `refreshStartupPreset`-Aufträge sowie gewöhnliche IPC-Preset-Listen. Preset-Schreibvorgänge erfolgen ausschließlich über den expliziten Preset-Auftrag.
- `Neues Preset speichern` erstellt einen unabhängigen Snapshot der zuletzt gespeicherten Einstellungen und des aktuellen Panel-Layouts. Gleichnamige Presets werden nicht ersetzt. Zuerst normale Einstellungen speichern, wenn auch bisher ungespeicherte Eingaben Bestandteil eines Presets werden sollen.
- `Preset aktualisieren` überschreibt ausschließlich das ausgewählte Preset nach Bestätigung. `Preset löschen` verlangt ebenfalls eine Bestätigung.
- `Preset laden / zurücksetzen` übernimmt den gespeicherten Zustand in einem atomaren Settings-Schreibvorgang. Alle betroffenen Monitorfenster werden neu geladen. Dabei können laufende Panel-/Terminal-Ansichten neu initialisiert werden; eine laufende bestätigte Panel-Übertragung blockiert das Laden.
- Die Zuordnung erfolgt nach gespeicherter Monitor-ID; nicht enthaltene Monitor-Layouts werden beibehalten. Alte Presets ohne Monitor-Map verwenden ihr Einzel-Layout nur auf dem Hauptmonitor. Randzonen werden durch die integrierte Monitor-Reparatur normalisiert. Kein automatisches Kopieren des Ursprungs-Layouts auf einen beliebigen Nebenmonitor.
- Neuer Startmodus `last` (Letzte Arbeitskonfiguration). Bei alten Settings ohne explizites `startupPresetMode` wird dieser Standard verwendet, auch wenn früher ein Start-Preset ausgewählt war. Wer bewusst bei jedem vollständigen Programmstart zurücksetzen möchte, wählt das gewünschte Start-Preset erneut aus und speichert. Das Original wird dadurch nicht geändert. Beim Öffnen/Neuladen eines einzelnen Rendererfensters wird das Start-Preset nicht nochmals angewendet.
- Neue Presets enthalten eine Positivliste visueller und Layout-Einstellungen. SSH-Verbindungsprofile, Autostart, Windows-Integrationsoptionen, Connect-Token, manuelle Hardware-Sensorzuordnungen und Netzwerkadapter werden nicht aus Presets übernommen. Bestehende ältere Presets bleiben gespeichert, und nicht vorgesehene Felder werden beim Laden ignoriert. Alte Preset-Daten können weiterhin private Daten enthalten; es gibt noch keinen Export.
- Keine automatische 20-Preset-Begrenzung. Nicht-Objekte, ungültige Grundstrukturen und doppelte Namen werden bei der Normalisierung verworfen. Keine vollständige Schema-/Semantikprüfung aller historischen Panel-Eigenschaften.
- Theme-Namen werden weiterhin referenziert. Wird ein Custom-Theme selbst editiert/gelöscht, ist sein früheres Erscheinungsbild nicht durch das Preset unabhängig archiviert. Theme-Snapshots bleiben eine separate Folgeaufgabe.

## Lokale Sicherungen

Im BOCKIS-Benutzerprofil neben `organizer-settings.json` werden lokale JSON-Sicherungen angelegt:

- `organizer-settings.before-preset-migration.json`: einmalige Sicherung vor der ersten Anwendung des neuen Stands (wenn die Datei vorhanden ist).
- `organizer-settings.before-preset-apply.json`: vor dem letzten manuellen Laden.
- `organizer-settings.before-preset-startup.json`: vor dem letzten expliziten Start-Preset-Laden.
- `organizer-settings.before-preset-update.json`: vor dem letzten bewussten Überschreiben.
- `organizer-settings.before-preset-delete.json`: vor dem letzten Löschen.

Die operationbezogenen Sicherungen sind rollierend (eine pro Typ). Sie sind lokale vollständige Einstellungsdateien und können private Pfade/Verbindungsprofile enthalten. Nicht veröffentlichen. Zur manuellen Wiederherstellung: BOCKIS beenden, aktuelle `organizer-settings.json` separat sichern, die ausgewählte Sicherung nach `organizer-settings.json` kopieren. Es wird die gesamte damalige Settings-Datei restauriert, nicht nur das Preset. Eine komfortable Wiederherstellungs-/Undo-Oberfläche ist noch offen. Bereits durch ältere BOCKIS-Versionen überschriebene Preset-Inhalte können ohne ältere Sicherung nicht rekonstruiert werden.

## Praxistest

1. Gewünschtes Preset neu speichern (zuerst normale Einstellungen speichern). Als Startverhalten „Letzte Arbeitskonfiguration“ wählen und speichern.
2. Theme/Raster/Panel ändern und normal speichern. BOCKIS beenden und neu starten: Änderungen sollten bleiben.
3. Ursprüngliches Preset auswählen und „Preset laden / zurücksetzen“ bestätigen: gespeicherte Layouts/Theme-Referenz sollten wiederhergestellt werden.
4. Auf Monitor 2/3 unterschiedliche Raster-/Randzonenprofile prüfen. CUSTOM-HUD konfigurieren, Plugin-Version 11 testen; BOCKIS-Connect-Manager sollte erfolgreiche Abfragen melden.
5. Temperaturen erneut prüfen. Bei weiterhin fehlenden Temperaturen `Hardware-Diagnose.ps1` ausführen; die tatsächliche Treiber-/Sensorverfügbarkeit hängt vom Windows-System ab.

## Teststatus

Node.js 22 unter Linux: 369 Tests, 367 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash-Recovery-Plattformtest und case-insensitive Dateisystemprüfung). Sprachdateien und Panel-Tour-Prüfung bestanden. Release-Preflight im Arbeitsbaum mit vorhandenen Kernschriften bestanden. Im ausgelieferten Quellcode-Archiv müssen fehlende Kernschriften zuerst durch den vorhandenen Build-Workflow bezogen werden.

Neue Tests decken isolierte Preset-Speicherung, alte IPC-Refresh-Aufträge, atomare Anwendung, Monitor-Zuordnung, private Einstellungen/Sensorzuordnungen, Backups, explizite Updates/Löschung, Migration, ungültige Grundstrukturen, Preset-Limit und laufende Panel-Transfers ab. Ein simulierter Touch-Portal-TCP-Empfänger hat authentifizierte Live-Textwerte, das individuelle CUSTOM-PNG, lokale Vorschau und HTTP-401-Fehlerbehandlung geprüft.

Nicht getestet: echter Windows-/Electron-Betrieb, C#-Hardware-Helfer-Build, tatsächlicher PawnIO-Treiberzugriff, Temperaturmessung auf dem Ziel-PC, Touch Portal 4.7 Import/Anzeige, Setup.exe. Weiterhin offen: vollständiger Preset-Manager mit selektivem Import/Export, Theme-Snapshots, Undo-Oberfläche, geräteübergreifende Monitorzuordnung, echtes Touch-Portal-Vollbild, automatische Plugin-Updates, separater privilegierter Hardware-Service.
