# BOCKIS 1.2.8.1 – Live-Vorschau: Menüfokus

Basis: Unified Settings 4.0 / Konsolidierung. Die Anwendungsversion 1.2.8.1, Build-BOCKIS.bat, Installer und Speicherlogik bleiben unverändert.

## Funktion

- Der aktive Einstellungsbereich steuert den rein visuellen Vorschaufokus. Cyanfarbene gestrichelte Konturen unterscheiden den Fokus von grüner Skalierzone, goldener Randzone und roten Positionswarnungen.
- Skalierzone: kräftigere grüne Fläche, Kontur und vorhandene Ziehgriffe. Randzone: goldener äußerer Bereich (ohne Überlagerung der zentralen Fläche), äußere und innere Kontur. Raster: kräftigere Rasterlinien und Bildschirmrahmen. Live Grid: Raster und gültige sichtbare Panelpositionen. Panels: gültige sichtbare Panelrahmen. Dock: symbolische Dockposition. Layout-Modus / Auflösung & Skalierung: Monitorrahmen. Übersicht: neutral.
- Der aktuelle Menüname steht oberhalb der Vorschau. Deaktivierte oder ausgeblendete Elemente erhalten einen Hinweis. Im gespeicherten Vergleich bleibt der Fokus sichtbar, die Ziehgriffe sind wie bisher nicht verfügbar. Ungültige Panels bleiben rot.
- Die Fokuslogik gilt für kompakte und große Vorschau, die vorhandene Desktop-Projektion und das separate Vorschaufenster. Das native Fenster erhält eine begrenzte Fokuskennung und Klartext über die vorhandene IPC-Verbindung. Keine zusätzliche Sensorabfrage, kein automatisches Speichern und kein neuer Einstellungswert.
- Neue Texte in Deutsch, Englisch und traditionellem Chinesisch.

## Prüfung

- `npm test`: 501 Tests, 499 bestanden, 0 fehlgeschlagen, 2 übersprungen (einschließlich i18n- und Tour-Prüfung). Drei neue Regressionstests für Fokuszuordnung, SVG-Fokus und native IPC-Validierung.
- Syntaxprüfung der geänderten JS-Einstiegspunkte erfolgreich.
- Chromium-Test mit realer Vorschaufunktion, Testgeometrie und simuliertem IPC: Wechsel zwischen Bereichen, Eingabewertänderung, gespeicherter Vergleich, ausgeblendetes Raster, Dockposition und deaktiviertes Dock, Positionswarnung, Fokusreset und separater Vorschau-Renderer erfolgreich. Native HTML/JS im Test mit manuell geladenen Skripten (kein echter Electron-/CSP-Integrationstest).

## Grenzen / Windows-Abnahme

Die Vorschau bleibt eine Geometrieansicht und bildet nicht jeden Designparameter, jede Hardwareeinstellung oder externe Integration pixelgenau ab. Bereiche ohne vorhandene Layout-Vorschau erhalten keine künstliche Monitorvorschau. Echte Windows-/Electron-Laufzeit, Monitorwechsel, Ziehgriffe per Maus und Installer-Build müssen auf dem Zielsystem geprüft werden.
