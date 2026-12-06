# BOCKIS 1.2.8.1 – Unified Settings 4.0 / Konsolidierung

Basis: Unified Settings 3.7 Native & Responsive Vorschau. Die Anwendungsversion, Build-BOCKIS.bat, Installer, Signierung, GitHub Actions und das Touch-Portal-Plugin bleiben unverändert. Connect Manager bleibt 15, Plugin 14.

## Befunde und Korrekturen

- Allgemeine Einstellungen: Änderungsindikator vergleicht die tatsächlichen Eingaben mit der Ausgangsbasis, nicht bloß Eingabeereignisse. Vorschauoptionen und Presetauswahl sind keine allgemeinen Änderungen. Schließen fragt bei ungespeichertem Entwurf nach; es stellt keine veralteten Laufzeit-Skalierungswerte wieder her. Theme-Auswahl, verzögerte Autostart-Abfrage und Dateiauswahl berücksichtigen den Entwurf.
- Monitorprofile: Die IPC-Speicherrückgabe ist bereits monitorbezogen. Keine Änderung der Hauptprozess-Speicherschnittstelle erforderlich. Relevante externe Änderungen seit Öffnen der Einstellungen blockieren einen veralteten Speicherversuch konservativ; nach Prüfung muss der Dialog neu geöffnet werden. Keine atomare Versionsprüfung im Hauptprozess.
- Layout: Allgemeines Speichern löst nicht mehr grundsätzlich ein erneutes Einrasten aus. Unkritische Änderungen aus einer eng begrenzten Liste vermeiden den lokalen Workspace-Neuaufbau. Neu geänderte zu kleine Skalierzonen (weniger als zwei Rasterzellen je Dimension) werden vor Übernahme abgelehnt; bei Übernahme für alle Monitore werden auch verfügbare physische Monitorabmessungen berücksichtigt. Dock-Laufzeitbindung wird nicht schon bei der Vorbereitung eines Speicheraufrufs verändert.
- Desktop-Neuaufbau: geöffneter Settings-Dialog bleibt als derselbe DOM-Knoten erhalten; aktive Projektion wird beendet. Doppelte Initialisierungen im Rebuild entfernt, Vorschau und Presetansicht aktualisiert.
- Presets: Startpreset-Auswahl bleibt getrennt vom allgemeinen Entwurf; unveränderte Auswahl wird nach Preset-Aktion mit dem gespeicherten Zustand synchronisiert. Die Vorschau anderer Monitore bevorzugt die physischen Renderer-Abmessungen (physicalSize, alternativ bounds × scaleFactor). Die Anwendung nutzt bewusst einen physischen Electron-Renderer-Maßstab; DIP allein ist hier keine vergleichbare Einheit. Die produktive Grid-/Layout-Fit-Berechnung wurde nicht ersetzt.
- Natives Vorschaufenster: Renderer-Absturz und verspätete Ladefehler betreffen nur die jeweils zugehörige Fensterinstanz, nicht ein inzwischen neu geöffnetes Fenster.
- Menü: Geltungsbereich der Raster-, Referenzauflösungs- und Dock-Optionen sowie der monitorübergreifenden Übernahme deutlicher beschriftet. Deutsch, Englisch und traditionelles Chinesisch ergänzt. Keine neue Speicherarchitektur.

## Prüfungen

Ausgangsstand: 489 Tests, 487 bestanden, 2 übersprungen. Neuer Stand: 498 Tests, 496 bestanden, 0 fehlgeschlagen, 2 übersprungen. Syntaxprüfung renderer.js erfolgreich. Linux-Chromium: echte Rendering-Funktionen mit ersetzten Panelinhalten und IPC; Preset TEST → B → TEST bei DPR 1 und 1,5 mit identischen Rechtecken und unverändertem Settings-Entwurf; keine automatischen Schreib-/Repack-Vorgänge. Responsive Testgeometrie 240 × 120 → 360 × 180 → Ausgangsgröße; separater Vorschau-Renderer mit simuliertem IPC geprüft. Keine echte Electron-/Windows-Messung.

## Offene Punkte und Grenzen

- Theme Studio enthält weiterhin Raster-/Hintergrundoptionen; ein vollständiger Abbau aller doppelten Einstellungsorte und die Vereinheitlichung sämtlicher Panel-Setup-Dialoge sowie Einführungstouren stehen aus.
- Native Desktop-CSS-Rasterbindung bleibt erhalten. Der transparente Windows-Overlay-Modus nutzt weiterhin die separate BMP-Erzeugung; deren globale Rasterlogik ist nicht in dieser Stufe vereinheitlicht. Live-Grid-Ursprung auf echten Monitoren nachprüfen.
- Responsive Vorschau weiterhin nur für ausgewählte Panels; native Fenster, Terminals und Dateicontainer nicht pauschal verändern.
- Keine realen CPU/GPU-Benchmarks, keine echte Windows-Installer-Erstellung, kein Tablet-Praxistest. Die konservative Entwurfsprüfung schützt nicht gegen sämtliche möglichen zeitgleichen Schreibkonflikte.

## Windows-Freigabecheckliste (noch auszuführen)

- [ ] Bestehende Benutzerdaten und Presets sichern; vorhandene Installation aktualisieren und separate frische Installation prüfen.
- [ ] Zwei Full-HD-Monitore bei 100 %; Erststart, Dock oben/unten, Uhrfarbe, Skalierzone, Randzone und Hintergrundraster gegen Live Grid abgleichen.
- [ ] Gemischte DPI (100/125/150 %), QHD/4K, Hochformat, Monitor-Hotplug und Auflösungswechsel prüfen.
- [ ] Settings-Suche, Monitorwahl, Entwurfsindikator, Schließen/Verwerfen, allgemeines Speichern ohne Positionsänderungen und Übernahme für alle Monitore testen.
- [ ] Zu kleine Zonen ablehnen; parallel geänderte Einstellungen nicht still überschreiben; Dock-Einstellungen je Monitor prüfen.
- [ ] Geometrie-, optische und responsive Vorschau: Escape, 15 Sekunden, Bestätigen, native Fenster öffnen/verschieben/schließen; anschließend exakte Rücksetzung prüfen.
- [ ] Presets TEST → B → TEST, Original-/Arbeitslayoutvergleich, Startpreset, fehlende Monitorprofile, ältere Presets und Wiederherstellung testen.
- [ ] Theme speichern/übernehmen, Hintergrund und Overlay-Modus, Panel-Setup und Übersetzungen prüfen.
- [ ] Performance Manager: Profilwechsel, tatsächliche Prozesslast, Diagnose beenden; Connect 15: API, Token, PNG, Plugin 14 und Tablet prüfen.
- [ ] Build-BOCKIS.bat unter Windows ausführen, Setup.exe installieren und deinstallieren, Neustart und Autostart prüfen. Erst nach bestandener Praxisprüfung zur Veröffentlichung freigeben.
