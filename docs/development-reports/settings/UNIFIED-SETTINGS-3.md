# Unified Settings 3.0 – Phase 1 (BOCKIS 1.2.8.1)

Basis: BOCKIS-1.2.8.1-Theme-Speichern-Uebernehmen-Komplett.zip.

## Änderungen
- Eigene Navigationsgruppe Layout & Zonen, separate Seiten für Layout-Modus, Skalierzone, Randzone, Raster und Live Grid. Eigene Gruppen für Presets, Integrationen, Hilfe; Dock und Bedienoberfläche separat. Alle vorhandenen Eingaben behalten ihre IDs und werden in der bisherigen gemeinsamen Speicheroperation verarbeitet. Nicht zugeordnete Eingaben landen sichtbar unter Weitere Einstellungen, nicht unter Start & Updates. Bestehende Tour-Ziele bleiben erreichbar.
- Monitorwähler im gemeinsamen Kopfbereich. Der vorhandene Button öffnet weiterhin die Einstellungen auf dem gewählten Monitor; keine Bearbeitung eines anderen Monitors in derselben Instanz. Bestehende Bestätigung beim Monitorwechsel bleibt erhalten.
- SVG-Vorschau der Panelgeometrie des aktuellen Monitors inkl. Desktop und Dateicontainern. Raster- und Zonenberechnung aus effektiver Grid-Größe und gemeinsamer centralZoneRect-Funktion. Die Zahlenfelder und Ziehpunkte bearbeiten denselben Entwurf. Die Vorschau stellt potenziell ungültige Positionen rot dar, ist jedoch kein vollständiger Kollisions-/Reflow-Simulator. Dock ist symbolisch dargestellt. UI-Skalierung verändert die Vorschau-Beschriftung. Vergleich mit dem aktuellen gespeicherten Zustand; Raster/Zonen ein- und ausblendbar. Keine zusätzliche Sensorabfrage, kein WebGL, kein zusätzlicher Timer. Responsive Vorschau nur auf layoutrelevanten Seiten.
- Native Desktop: Rasterhintergrund als CSS mit --grid-size und Ursprung 0,0. Alter Overlay-Modus bleibt transparent; übrige Wallpaper-Varianten bleiben unverändert. Display-Änderungen und Resize aktualisieren UI-Metriken. Tatsächlich verwendet layoutFitScale die relative Größe zum Hauptmonitor; kein generell festes 0,75 für Full HD.
- Allgemeine UI-, Dock-, Regen- und Suchschrift-Änderungen werden nicht mehr vor dem Speichern auf den Desktop geschrieben. Theme Studio erst bei Öffnen einer Studio-Seite initialisiert. Initialisierung markiert nicht pauschal Änderungen als ungespeichert. Settings-Fenstergrößen-Funktionsaufruf korrigiert. Monitorbezogene Einstellungen nach erfolgreichem Speichern erneut aus dem effektiven Monitorprofil übernehmen. Preset-Geometrie beim Speichern ohne relevante Layout-Änderung nicht automatisch snapen.
- Neue Sprachschlüssel in Deutsch, Englisch und traditionellem Chinesisch.

## Tests
- npm test: 458 Tests, 456 bestanden, 0 Fehler, 2 übersprungen; 1033 Übersetzungsschlüssel je Sprache und Panel-Tour-Prüfung.
- Neue Tests: eigene Navigation, Suche, Lazy Theme Studio, gemeinsame Geometrieberechnung, Entwurfszustand, CSS-Raster.
- Separater Chromium-Komponententest (Linux, synthetische Paneldaten): Ziehen der Zonengrenzen, Vorschau-Raster, Vergleich, sichtbare Panelanzahl, natives Hintergrundraster und transparenter Overlay-Fallback, responsive Containerbreite. Kein Windows/Electron-Integrationstest.

## Noch offen
Control-Center-Übersicht, eigenständiges Vorschaufenster, echte temporäre Anwendung auf Monitor mit sicherer automatischer Rücksetzung, vollständige Reflow-/Kollisionssimulation, Preset-Vorschau/-Import/-Export, weitere Integrations-/Performance-Seiten. Windows-Praxistest für Desktop-Z-Order, mehrere Monitore und Installer erforderlich. Keine Änderungen an Build-BAT, Setup, GitHub Actions, Version oder Connect-Plugin.
