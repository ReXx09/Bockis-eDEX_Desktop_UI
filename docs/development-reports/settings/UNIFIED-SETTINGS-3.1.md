# Unified Settings 3.1 – Control Center & Layout-Diagnose

Basis: BOCKIS-1.2.8.1-Unified-Settings3-Live-Ansicht-Komplett.zip. Anwendungsversion 1.2.8.1 unverändert.

## Neu
- Übersicht als Standardseite der Einstellungen; explizite Navigation (z. B. Panel-Touren) bleibt unverändert. Schnellzugriff zu Randzone, Raster, Anzeige, Dock, Presets und Theme-Bibliothek.
- Status aus lokalem Renderer-Zustand: Monitorindex und Anzahl, logische Arbeitsfläche, effektive Rastergröße, Anzahl der in der Geometrievorschau berücksichtigten sichtbaren Panels inkl. Systemdesktop und Dateicontainern, aktives Theme, aktives (nicht Start-)Preset, Zonen und monitorbezogene Dock-Position. Werte werden beim Aufrufen der Übersicht gelesen; keine zusätzliche Hardware-/Prozessabfrage.
- Großansicht innerhalb des Settings-Fensters: dieselbe SVG-Instanz, dasselbe Entwurfsmodell und dieselben Controls; die Navigation und der gemeinsame Footer bleiben zugänglich. Beim Seitenwechsel kehrt die Vorschau zur kompakten Darstellung zurück. Kein separates Electron-Fenster.
- Vorschau meldet sich überschneidende Panel-Rechtecke paarweise mit Namen, inklusive Tooltips und roter Markierung. Auch ungültige Zonenpositionen werden namentlich aufgeführt. Berührende Kanten sind erlaubt (inkl. Float-Toleranz). Minimierte Panels und das symbolische Dock werden nicht als Kollisionspartner gewertet. Randabstände, die weniger als zwei Rasterzellen für die Skalierzone lassen, werden als ungültig erkannt.
- Vorschau bleibt schreibfrei, keine automatische Verschiebung, keine Veränderung an Layout-/Preset-Speicherung, kein neuer Timer. Bestehende Desktop-Hintergrund-Synchronisierung bleibt unverändert.
- 35 neue Übersetzungsschlüssel je Sprache (DE/EN/zh-Hant).

## Prüfung
`npm test`: 462 Tests, 460 bestanden, 0 Fehler, 2 übersprungen; 1068 kanonische Übersetzungsschlüssel je Sprache, Panel-Tour-Manifest validiert. Vier neue Tests für Kollisionspaare, Mindestzonenfläche, Monitorstatus und Rundungsfehler; bestehender Navigationstest auf neue Startseite angepasst.
Separater Chromium-Komponententest unter Linux mit synthetischem Renderer-Zustand: bestehende Ziehgrenzen, Raster und Vergleich, native Hintergrunddarstellung, responsive Darstellung, Großansicht, Rückwechsel, Erhalt des Entwurfs, Kollisionsmeldung mit Namen, Übersichtswerte und Schnellzugriff erfolgreich. Kein Windows/Electron-Integrationstest.

## Grenzen / nächste Schritte
- Großansicht innerhalb des Menüs, kein separates Fenster. Keine echte temporäre Anwendung auf einem Monitor; dazu sind ein vollständiger Rollback inkl. IPC, Fenstergrenzen, Layout und Windows-Zonen sowie Windows-Tests notwendig.
- Kollisionsdiagnose prüft geometrische Überlappungen der Vorschau, nicht eine vollständige Reflow-Simulation oder das symbolische Dock; beabsichtigte Überlagerungen werden ebenfalls gemeldet. Keine automatische Kollisionskorrektur.
- Preset-Vorschau, Live-Desktop-Timeout und separate Vorschaufenster bleiben offen. Übersicht liest keine Hardware-Sensoren oder Touch-Portal-Verbindung aktiv aus.
- Build-BAT, Setup, GitHub Actions, Codesignierung, Connect-Plugin unverändert. Windows-Build und reale Multi-Monitor-Konfiguration noch zu prüfen.
