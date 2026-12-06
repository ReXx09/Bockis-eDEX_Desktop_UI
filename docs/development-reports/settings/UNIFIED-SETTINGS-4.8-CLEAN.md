# BOCKIS · Unified Settings 4.8 — Clean Settings

Basis: vollständiges Projekt 4.7; Anwendungsversion 1.2.8.1 unverändert. Kein neuer Visual Layout Editor.

## Änderungen
- Sechs Hauptkategorien: Allgemein, Arbeitsfläche, Panels & Dock, Design, System, Verwaltung. Die bisherigen 24 Routen bleiben erhalten; im Standardmodus erscheinen 23, da beide Zonenseiten zusammengefasst sind. Suche, Schnellzugriffe und direkte alte Aufrufe bleiben funktionsfähig. Der Randzonen-Aufruf führt im Standardmodus zur gemeinsamen Seite.
- Standardmodus bei jedem Öffnen. Beide Zonenschalter und vier direkt editierbare Pixelwerte mit Plus/Minus auf derselben Seite. Die ursprünglichen Rasterfelder werden nicht dupliziert: derselbe DOM-Tabellenknoten wird beim Moduswechsel verschoben; Feldzuordnung und Änderungsstatus bleiben kanonisch. Pixelwerte werden wie bisher ans Raster gerundet.
- Expertenmodus schaltet D-Pad, Rasterfelder, Mausgriffe, Zoom, Ebenenschalter, Objektinspektor, Vergleich, Monitortests, manuelle Vorschaugröße und Programmbeenden wieder frei. Im Standardmodus werden die Maße eines angeklickten Objekts weiterhin angezeigt. Beim Zurückwechseln wird die Ansicht (Zoom, Ebenen, Schrittweite) auf Standard zurückgesetzt, keine Einstellungswerte.
- Eine zentrale Vorschau mit automatischer Flächenverteilung, ohne seitlich leeren SVG-Rahmen. Auf breiten und üblichen Laptop-Fenstern nebeneinander; darunter gestapelt. Vorschaugrößenfelder sind für die Expertenansicht vorgesehen; die Standardansicht passt sich automatisch an den verfügbaren Platz an. Die Monitorauflösung, Nutzfläche, Rastergröße, Konflikte und der Entwurf-/Gespeichert-Status bleiben sichtbar.
- Weniger Rahmen und Wiederholungen, neutrale Textakzente, kompakte Übersicht, keine zusätzliche Fensterlogik. Fußleiste mit Schließen/Speichern; Programmbeenden bleibt im Expertenmodus verfügbar.
- Theme Studio bleibt eingebettet, sämtliche bisherigen Darstellungsfunktionen und Speicherabläufe bleiben erhalten. Keine neue IPC- oder Build-Schnittstelle.

## Prüfung
- npm test: 520 Tests, 518 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfungen erfolgreich.
- test/manual/settings-clean48-smoke.py: 23 sichtbare Seiten im Standardmodus; kombinierte Zonen, Pixelbearbeitung, Änderungsmarker, Schreibschutz im Vergleich, Moduswechsel mit erhaltenem Entwurf, Suche, Theme Studio, derselbe Vorschaucontainer, 1600 × 1000 und 1024 × 768. Keine unbehandelten JavaScript-Laufzeitfehler.
- test/manual/settings-interactive47-smoke.py und settings-smart46-smoke.py: im Expertenmodus alle 24 Routen, bisherige Vorschau-/Speicherfunktionen erfolgreich; keine unbehandelten JS-Laufzeitfehler. Ältere Navigationstests an die neue Gruppierung angepasst, ältere Browsertests wählen bei Bedarf den Expertenmodus.

## Grenzen
Chromium-Harness mit simulierten IPC-/Windows-Schnittstellen, keine native Windows-/Electron-Abnahme. Kein neuer Installer, keine atomare globale Speichertransaktion, keine neuen Panel-Drag-and-drop-Funktionen. Hintergrund- und Theme-Darstellungen bleiben Simulationen. Keine Nutzerstudie; visuelle Bewertung anhand der Testansichten.
