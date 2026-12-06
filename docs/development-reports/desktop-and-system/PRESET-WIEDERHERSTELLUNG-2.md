# BOCKIS 1.2.8.1 – Preset-Wiederherstellung

Basis: BOCKIS-1.2.8.1-Admin-Fix-Komplett.zip. Admin-Start, Connect 14, HWiNFO, Live Grid 4 und Build-Konfiguration bleiben erhalten.

## Fehlerkorrekturen

- Preset-Anwendung markiert die Arbeitskopien für geometriegetreue Wiederherstellung. Startup-Normalisierung und Mount-Kollisionskorrektur werden für diese Kopien ausgesetzt; fehlende Panel-IDs werden nicht durch Dock-Standardpanels ergänzt. Original-Presets bleiben unverändert.
- Das automatische Wachstum des Task-Panels ist bei Wiederherstellung zugunsten seiner gespeicherten Größe ausgesetzt. Es kann über die Task-Panel-Einstellungen wieder eingeschaltet werden. Das separate feste Minimierungsdock bleibt inhaltsabhängig.
- Normale Layout-Speicherung erhält UI-Skalierung und Viewport/Grid-Metadaten. Alte Presets ohne Metadaten können weiterhin geladen werden.
- Moderne Presets ersetzen die vollständige gespeicherte Display-Layout-Tabelle; alte Einzelmonitor-Presets ersetzen nur das primäre Layout. Bei unbekannter Display-ID nach Preset-Anwendung wird kein Layout eines anderen Monitors anhand der Indexnummer zugewiesen. Nicht erfasste Monitore verwenden ihre Startwerte. Vorherigen Zustand sichert die vorhandene Preset-Backup-Funktion.
- Revisionsnummer blockiert verspätete Layout-Speicherung aus einem alten Renderer. Normale Settings-IPC darf keine vollständige Display-Tabelle einspeisen. Bereinigung ausgemusterter Paneltypen erfolgt revisionsgeprüft im Hauptprozess. Das Schließen eines normalen Panels ist lokal statt monitorübergreifend.
- Globale Settings-Broadcasts behalten die lokalen Monitorprofile. Folder-Tab-Ansicht wird beim Laden übernommen.
- Log-Ereignis `preset.restore.geometry` prüft gespeicherte und rekonstruierte Grid-Zustände sowie sichtbare Panel-, Datei- und Desktop-Rechtecke. Das separate dynamische Minimierungsdock ist ausgenommen. Bei abweichendem Viewport/Grid wird gewarnt statt automatisch umzusortieren.

## Tests

`npm test`: 418 Tests, 416 bestanden, 0 fehlgeschlagen, 2 übersprungen (Linux-Umgebung). Syntaxprüfung der geänderten JS-Dateien erfolgreich. Optionaler Chromium-Test `python test/manual/preset-renderer-smoke.py` mit Python Playwright und Chromium: bei DPR 1 und 1.5 identische Rechtecke im Ablauf TEST -> B -> TEST; Original-Rendererfunktionen und CSS, vereinfachte Panelinhalte, simulierte IPC. Die Node-Tests umfassen echte temporäre Settings-Dateien, die IPC-Handler im VM-Kontext, alte Presets, Monitorprofile, stale writes und die Restore-Startlogik.

## Windows-Praxistest

1. BOCKIS beenden, Benutzerprofil und Projekt sichern, Komplett-ZIP in leeren Ordner entpacken und Build-BOCKIS.bat ausführen.
2. Auf demselben Monitor ein neues Preset TEST-NEU mit Panels in beiden Zonen, minimierten und geschlossenen Panels sowie Datei-Tabs speichern.
3. Anderes Preset laden, TEST-NEU laden, Positionen vergleichen; BOCKIS neu starten (Startmodus letzte Arbeitskonfiguration). Auch weitere Monitore prüfen.
4. Bei Abweichungen Log-Ereignis `preset.restore.geometry` und ggf. anonymisierte Settings-Auszüge sichern. Bereits fehlerhaft gespeicherte Koordinaten lassen sich ohne ältere Sicherungen nicht rekonstruieren.

Grenzen: kein vollständiger Windows-/Electron-Laufzeittest oder Installer-Build; andere Monitore werden beim Erstellen aus ihrem zuletzt persistierten Layout erfasst (keine synchronisierte Live-Abfrage aller Renderer); keine automatische Neuverteilung bei veränderter Monitorauflösung, kein Remapping neuer Monitor-IDs. Kein eigenständiger Theme-Snapshot. Keine Änderung der Sensorerfassung.
