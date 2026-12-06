# Theme Studio – Live Preview 2.0

Basis: BOCKIS 1.2.8.1 Power Menu & Performance.

- Desktop und beide Studio-Ansichten verwenden theme-scrollbars.css. Die Standard-CSS-Eigenschaften bleiben auf auto, damit Chromium die WebKit-Pseudoelemente tatsächlich verwenden kann.
- Lokale Vorschauwerte sind vom aktiven Desktop unabhängig (Variante, Farbe, Track). Beide Vorschauen erhalten dieselbe statische Dateicontainer-Demo mit echtem horizontalen und vertikalen Overflow.
- Schriftfamilien, Cursorform und Cursorfarbe werden lokal angewendet. Vergleichsklone behalten ihre eigenen Theme-Variablen und verwenden die vorhandenen Rahmenregeln.
- Keine zusätzlichen Sensorabfragen, Dateisystemabfragen oder Timer. Die Symbolleiste ist eine visuelle Simulation, keine Systemsteuerung.
- Automatisierte Tests: 423, 421 bestanden, 2 übersprungen, 0 fehlgeschlagen. i18n und Panel-Tour-Prüfung bestanden.
- Chromium-Komponententest: alle vier Scrollbarvarianten, unabhängige Farben und Stile in zwei Vorschauen, beide Overflow-Achsen und Cursor-Balken. Die Assertions wurden vor der Screenshot-Erzeugung erreicht; der Browserprozess beendete sich nicht innerhalb des Tool-Timeouts. Kein vollständiger Windows-/Electron-Test.
- Noch offen: vollständiger Miniaturdesktop mit allen produktiven Panel-Komponenten, eigener Vorschau-Zoom, Windows-Praxistest. Die übrigen Panelrahmen verwenden weiterhin bestehende Studio-CSS-Regeln.
