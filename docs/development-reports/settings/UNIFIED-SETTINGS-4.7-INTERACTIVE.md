# BOCKIS · Unified Settings 4.7 — Interactive Live Preview

Basis: vollständiges Projekt Unified Settings 4.6; Anwendungsversion 1.2.8.1 unverändert.

## Umsetzung
- Ein unveränderter zentraler Vorschaucontainer für alle 24 Untermenüs. In der Geometrieansicht sind Panel-, Dock- und Zonenobjekte anklickbar; sie öffnen das zuständige Settings-Menü. Die zusätzliche Objektauswahl per Liste ist auch mit Tastatur bedienbar. Panelobjekte führen zur allgemeinen Panel-Seite (kein zusätzlicher individueller Panel-Editor). Auswahl allein verändert keine Entwurfs- oder gespeicherten Werte.
- Objektinspektor zeigt X/Y und Breite/Höhe in Pixeln des Geometriemodells, Randabstände sowie ggf. Positionskonflikte. Dock-Maße sind ausdrücklich als symbolisch gekennzeichnet. Aktives Objekt und fokussierte Zonenseite werden im Monitor hervorgehoben. Die roten Konfliktmarkierungen bleiben erhalten.
- Zoom: Einpassen sowie 125/150/200 % der Vorschau-Breite, mit scrollbarem Ausschnitt. Keine Änderung von Raster, Layout, Panelpositionen oder Projektionsgeometrie. Einpassmodus und Großansicht sind in der Höhe begrenzt, damit das gesamte Monitorschema unter dem Kopf sichtbar bleibt; zusätzliche Bedienfelder können per Scrollen erreicht werden.
- Ausklappbarer Geometrievergleich zeigt ausschließlich Unterschiede zwischen bestätigter und aktueller Entwurfskonfiguration (Arbeitsfläche, vier Randabstände, Raster, Dockposition/Rahmen, Zonenaktivierung, UI-Skalierung). Der bisherige Gespeichert-/Entwurf-Umschalter bleibt der einzige Zustandsumschalter; gespeicherte Geometrie bleibt schreibgeschützt. Kein zweiter Vorschaucontainer und keine zusätzliche Speicherung.
- Eigene Windows-Hintergrundbilder werden als separate Miniatur im Hintergrundbereich gezeigt, ohne das eDEX-Hintergrundmuster zu ersetzen. IPC verlangt ein vertrauenswürdiges Fenster; zulässig sind nur der gespeicherte Pfad oder die letzte native Bildauswahl dieses Fensters. Dateigröße bis 16 MiB, nach Dekodierung maximal 40 MP, Miniatur maximal 640 × 360 px; PNG-Daten statt beliebiger Datei-URLs. Ladefehler ändern keine Settings; überholte Antworten werden ignoriert. Keine Änderung des tatsächlichen Windows-Hintergrunds durch die Vorschau.
- Texte in Deutsch, Englisch und traditionellem Chinesisch.

## Prüfung
- `npm test`: 519 Tests, 517 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfungen erfolgreich.
- `python test/manual/settings-smart46-smoke.py`: bestehende 4.6-Regressionsprüfungen erfolgreich (alle 24 Menüs, ein Container, Entwurfs-/Speicherabläufe, D-Pad, Theme, Hintergrund, kompakte Darstellung), 0 JavaScript-Laufzeitfehler.
- `python test/manual/settings-interactive47-smoke.py`: alle 24 Untermenüs, echte SVG-Klicks, Auswahl per Liste, Rand-Fokus, Zoom ohne Wertänderungen, Vergleich/Schreibschutz, verspätete Miniaturantwort, Entfernen der Miniatur und kompakter Viewport geprüft. 0 unbehandelte JavaScript-Laufzeitfehler. Chromium mit simulierten IPC-/Systemschnittstellen; Dateifreigabe und Miniaturgrößen separat per Node-Tests mit simuliertem nativeImage geprüft.

## Grenzen
Keine individuelle Panel-Konfiguration in der Vorschau, kein Drag-and-drop für Panels; vorhandene Zonen-Maussteuerung bleibt. Zoom/Objektinspektor beziehen sich auf die Geometrieansicht; Theme-, Windows-, Connect-, Preset- und Leistungsansichten nutzen weiterhin eigene Darstellungsfunktionen im selben Container. Kein atomarer globaler Speichercommit. Native Windows-/Electron-Funktionstests (einschließlich tatsächlicher Bilddekodierung, Hardware, mehrere Monitore) und Installer-Neuerstellung stehen weiterhin aus.
