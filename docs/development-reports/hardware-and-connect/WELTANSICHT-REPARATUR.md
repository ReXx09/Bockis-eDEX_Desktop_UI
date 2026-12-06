# Weltansicht v2.0.4 – Responsive Grid

Basis: BOCKIS 1.2.8.1 Hardware Responsive & Connect 12.

## Änderungen
- Dauerhafte quadratische Zeichenfläche innerhalb des verfügbaren Panelbereichs. ResizeObserver synchronisiert Canvas-Abmessungen, WebGL-Auflösung und Kamera-Projektionsmatrix ohne Neuinitialisierung beim Größenwechsel.
- Alte 109%-Breiten, negative Abstände und feste Mindesthöhe entfernt. Kompakte Bedienung bei kleinen Panels, flexible Listenhöhe, explizite Hidden-Regeln.
- Panel-Setup: Standardansicht, Standardfilter, Schnellwahl, Zoom (0.75–1.15), Rotation, Rotationsdauer (15–180 Sekunden), Satelliten, Beschriftungen, Aktualisierung (5–120 Sekunden).
- Einstellungen gehören zum Monitor-Panel-Layout und werden beim expliziten Speichern übernommen. Preset-Snapshots bleiben unabhängig.
- Verbindungszähler erfassen alle ermittelten Verbindungen, auch solche ohne geografische Koordinaten; nur geografisch zuordenbare Verbindungen werden auf dem Globus markiert. Liste und Filter bleiben bei fehlendem WebGL verfügbar.
- Observer, Listener, Aktualisierungstimer und WebGL-Kontext werden beim Beenden des Panels freigegeben (Kontextfreigabe sofern Erweiterung verfügbar).
- Plugin bleibt Connect Version 12; keine Änderung an Build-BAT, GitHub Actions, Hardware-Helfer oder Codesignierung.

## Prüfung
- npm test: 378 Tests, 376 bestanden, 0 fehlgeschlagen, 2 übersprungen; 931 Übersetzungsschlüssel je Sprache und Panel-Tour-Prüfung bestanden.
- Chromium-Harness mit simulierter Renderkomponente: 425×475, 900×260, 250×550, 500×500, 160×120 und 1000×150 px; Canvas quadratisch, zentriert, gleiche Canvas-Instanz bei Größenwechseln, kein Stage-Überlauf; Ansicht, Filter, Neustart und Ausblenden der Schnellwahl geprüft.
- Reale ENCOM-Engine: WebGL-Kontext in der Testumgebung nicht verfügbar. Automatische Listenansicht, Filter und Offline-Meldung dennoch erfolgreich geprüft. Kein echter 3D-Rendering- oder Windows/Electron-Praxistest möglich.

## Installation und Praxistest
Archiv in einen leeren Projektordner entpacken, Build-BOCKIS.bat wie gewohnt ausführen. Weltansicht in einem breiten, hohen und quadratischen Grid skalieren. Zahnrad öffnen und Schnellwahl deaktivieren; verschiedene Zoomwerte, Filter und Rotation testen. Bei sehr kleinen Panels kann die Darstellung naturgemäß nicht beliebig lesbar bleiben. Touch-Portal-Plugin muss nicht neu importiert werden, sofern Version 12 bereits installiert ist.
