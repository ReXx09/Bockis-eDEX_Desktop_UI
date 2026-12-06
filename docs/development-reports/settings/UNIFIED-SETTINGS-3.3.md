# Unified Settings 3.3 – Echte Panel-Ansicht und Preset-Miniaturen

Basis: BOCKIS-1.2.8.1-Unified-Settings3.2-Desktop-Vorschau-Komplett.zip. Anwendungsversion 1.2.8.1 bleibt unverändert.

## Bedienung
In Layout & Zonen oder einer anderen Seite mit Live-Ansicht bleibt „Auf Monitor testen“ als reine Geometrieprojektion verfügbar. „Echte Panels testen“ zeigt zusätzlich die tatsächlich vorhandenen Panel-Inhalte, optisch auf die Entwurfsrechtecke transformiert. Die Panel-Elemente werden nicht dupliziert. Der Modus ist bei Vergleich mit dem gespeicherten Zustand, ungültigen Zonengrenzen oder leerer Panelliste deaktiviert. Zurück, Escape, Bestätigung und Ablauf nach 15 Sekunden entfernen die Transformation; der Entwurf bleibt erhalten. Auch beim Entfernen eines beteiligten Panels, Schließen der Einstellungen und Änderungen der Monitorgröße wird beendet. Bestätigung speichert nicht; der reguläre Speichern-Button bleibt notwendig.

Die Umsetzung nutzt temporäre CSS-Translation und -Skalierung der vorhandenen Elemente. Inline-Geometrie, Rasterkoordinaten, Presets und Monitorprofile werden nicht geändert. Task-Panel-Autogrößenmessungen werden während der visuellen Transformation ausgesetzt, da transformierte Messwerte sonst in das Arbeitslayout gelangen könnten. Keine zusätzliche Sensorabfrage, Fensterinstanz oder dauerhafter Timer. Die Darstellung ist eine optische Skalierung, noch kein echter responsiver Resize/Reflow der Inhalte. Die UI-Skalierung, Windows-Arbeitsfläche, nativen eingebetteten Fenster, tatsächliche Dock-Geometrie und automatische Layout-Korrektur sind keine Bestandteile des Tests. Zonenänderungen werden als Geometrie/Markierungen gezeigt, nicht als automatisches Umräumen.

Unter Presets zeigt die Auswahl eine Miniatur für den aktuellen Monitor. Gespeicherte Bildschirmgröße und Raster aus `presetViewport` werden bevorzugt. Panelrechtecke, Systemdesktop (nur Hauptmonitor), sichtbare Dateicontainer und symbolisches Dock werden gezeigt. Alte Presets ohne Viewport oder Rasterkoordinaten werden ausdrücklich als angenähert gekennzeichnet. Bei fehlendem Monitorlayout wird keine fremde Monitoranordnung als Ersatz angezeigt. Legacy-Einzelmonitor-Presets gehören zum Hauptmonitor. Die Auswahl der Miniatur ist rein lesend; Laden, Aktualisieren, Speichern und Löschen bleiben separate bestehende Aktionen.

## Prüfung
`npm test`: 469 Tests, 467 bestanden, 0 Fehler, 2 übersprungen; 1086 kanonische Übersetzungsschlüssel je Sprache und Panel-Tour-Prüfung bestanden. Vier neue Tests für Transformationsmathematik, gespeicherten Monitor-Viewport, Legacy- und fehlende Monitorlayouts sowie schreibfreie Vorschau und Schutz der Task-Panel-Messung.

Chromium-Komponententest unter Linux mit synthetischem Renderer-Zustand und tatsächlichen HTML-Testkarten: visuelle Skalierung 288→360 px, unveränderte Inline-Geometrie und offsetWidth, Rücksetzung nach Timeout, Escape und Bestätigung, Cleanup bei entferntem Panel, unveränderter Zustand, Preset-Miniatur und fehlendes Monitorlayout. Bestehende Navigation, Countdown, Vergleich, Kollisionsdiagnose und Übersicht erneut erfolgreich. Kein Windows-/Electron-/Multi-Monitor-Praxistest. Kein Windows-Installer gebaut.

Build-BAT, Setup, GitHub Actions, Codesignierung, Touch Portal Connect 14 und Paketversion unverändert.
