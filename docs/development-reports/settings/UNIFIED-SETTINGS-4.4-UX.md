# BOCKIS · Unified Settings 4.4 — eDEX UI & zentrale Live-Vorschau

Basis: vollständiges Projekt Unified Settings 4.3. Anwendungsversion 1.2.8.1 unverändert.

## Umsetzung
- Einstellungsgruppen anstelle enger dreispaltiger Tabellen, bestehende Formulare und IDs beibehalten; verbesserte Hierarchie, Navigation und Tastaturfokus. Beschriftungen und Hilfetexte allgemeiner Felder werden für Assistenztechnologien verknüpft.
- Ein zentraler Vorschaucontainer für alle 24 Settings-Untermenüs. Fester Vorschaukopf mit Modus und aktivem Menüpunkt, Geometrie-Entwurf vs. gespeicherter Stand, farbige Legende. Großansicht bleibt beim Wechsel zwischen visuellen Menüs erhalten; bei reinen Informationsseiten Rückkehr zur Einstellungsansicht. Monitortests sind in einem aufklappbaren Abschnitt und müssen bewusst ausgelöst werden.
- Theme Studio: Panel-Design-Muster rückt im entsprechenden Menü nach oben. Der alte IPC-Einstieg öffnet die Theme-Bibliothek im bestehenden Monitor-Settings-Dialog anstelle eines eigenen BrowserWindow. Die alte Standalone-Datei bleibt als ungenutzter Altbestand enthalten; keine aktive Route zu ihr. Echte Desktop-Tests bleiben separate zeitlich begrenzte Aktionen.
- Geometrievorschau zeigt abgerundeten, trapezförmigen oder rechteckigen Dock-Rahmen sowie den eingestellten Live-Grid-Deckkraftwert. Es handelt sich um eine schematische Darstellung, nicht um eine pixelgenaue Simulation.
- D-Pad bleibt bei ausgeblendeter Zonenanzeige editierbar, gesicherte Vergleichsansicht bleibt schreibgeschützt. Pfeilrichtung folgt Vergrößern/Verkleinern.
- Suche berücksichtigt Theme-Studio-Schlüsselbegriffe (Deutsch/Englisch/Traditionelles Chinesisch), zeigt Trefferzahl und Rückmeldung bei Nulltreffern. Kein ungefragtes Mounten des Studios für reine Indexierung.
- Leistungsprofil-Entwurf erscheint in globalem Änderungsstatus zusammen mit allgemeinen und Theme-Änderungen. Speichervorgänge bleiben getrennt; Hinweise machen dies sichtbar.
- Neue UI-Texte in de, en und zh-Hant.

## Nachweis
`npm test`: 507 Tests, 505 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfungen erfolgreich.
Optionaler Browser-Smoke-Test: `python test/manual/settings-ux44-smoke.py` (Python Playwright + Chromium erforderlich, CHROMIUM_PATH optional). Geprüft: alle 24 Menüs, ein identischer sichtbarer Preview-Container, Theme-Farbänderung, D-Pad mit ausgeblendeten Zonen, gespeicherter Vergleich, Dock-Form, Rasterdeckkraft, Suche, Leistungsprofil-Status, Großansicht-Wechsel und Wiedereinstieg in die vorhandene Settings-Oberfläche. Keine JS-Laufzeitfehler. Screenshots mit isoliertem Renderer-Harness und nachgebildeten Theme-CSS-Variablen; kein natives Windows-Fenster.

## Grenzen
Keine vollständige gemeinsame Speichertransaktion, keine vollständige Neuordnung der 24 Menüs, keine pixelgenaue Wallpaper-/Code-Regen-Simulation. Die bisherige Hintergrund-Geometrieansicht weist auf ihre Beschränkung hin. Native Windows-/Electron-Funktionstests (echte Monitore, Registry, Windhawk, Rainmeter, Hardware-Sensoren) stehen aus. Keine Installer-Neuerstellung. Die zentralen Vorschau-Anbieter nutzen weiterhin ihre spezialisierten Renderfunktionen; der gemeinsame Container ist keine vollständig neu geschriebene Render-Engine.
