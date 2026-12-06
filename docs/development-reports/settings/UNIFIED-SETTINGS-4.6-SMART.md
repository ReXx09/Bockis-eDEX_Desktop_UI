# BOCKIS · Unified Settings 4.6 — Smart Control Center

Basis: vollständiges Projekt Unified Settings 4.5; Anwendungsversion 1.2.8.1 unverändert.

## Umsetzung
- Control Center zeigt offene Entwürfe oberhalb des gespeicherten Arbeitszustands. Anklickbare Bereiche führen direkt zur zuständigen Seite. Zählung anhand der vorhandenen kanonischen Formularfelder; Theme und Leistungsprofil werden getrennt angezeigt. Keine zusätzlichen Abfragen oder Speicherung. Die Schnellzugriffskarten besitzen nun flexible Höhen und größere, lesbare Flächen (bisherige HUD-Festhöhen führten zu überlappenden Texten).
- Gelbe Entwurfsmarkierung in Untermenüs und Kategorien; zugängliche Menübeschriftung mit Entwurfsstatus. Control-Center-Rücksprung in den Seitenkopf integriert.
- Bereichsweises Rücksetzen mit Bestätigung: stellt die Werte des aktuellen allgemeinen Entwurfs auf dessen bestätigte Baseline zurück; andere Bereiche bleiben unverändert. Layout-Modus, Skalierzone, Randzone und die Auswahl für alle Monitore werden wegen gemeinsamer Abhängigkeiten gemeinsam zurückgesetzt. Dock-Abhängigkeiten, Vorschau, Größenregler und Änderungsstatus werden synchronisiert. Kein Werksreset, kein Systemaufruf. Theme- und Leistungsprofil-Entwürfe behalten ihre eigenen bestehenden Verwerfen-/Speicherwege.
- Kontextbezogene Vorschauhilfe erklärt die dargestellten Inhalte (Geometrie, Theme-/Windows-Simulation, Preset-Vergleich, Connect-Export, Messwerte). „Entwurf bearbeiten“ führt aus der Großansicht zurück in den Einstellungsbereich und wechselt bei Geometrie vom gespeicherten Vergleich zum Entwurf. Tastaturfokus auf den Seitenkopf. Derselbe zentrale Container bleibt erhalten. Kompakte Monitoransicht mit platzsparenderem Vorschaukopf.
- Suche: Enter öffnet einen passenden Treffer, Escape leert die Suche. Dynamische Übersichtsinhalte erzeugen keine falschen Suchtreffer. Neue Texte in Deutsch, Englisch und traditionellem Chinesisch.

## Prüfung
- `npm test`: 515 Tests, 513 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfung erfolgreich.
- `python test/manual/settings-smart46-smoke.py`: 24 Untermenüs; identischer zentraler Vorschaucontainer; offene allgemeine/Theme-/Profilentwürfe, Bereichswechsel, abgebrochenes und bestätigtes Rücksetzen, Dock-Abhängigkeiten, gemeinsames Zonen-Rücksetzen, keine Speicheraufrufe beim Reset, Tastaturfokus, Suchbedienung und Karten-Textgrenzen. Enthält auch die bisherigen 4.5-Regressionsprüfungen (D-Pad, Pixelwerte, Hintergründe, Code-Regen, Theme-Speichern, allgemeine und Profil-Speicherung). Viewports 1600 × 1000 und 1024 × 768. 0 unbehandelte JavaScript-Laufzeitfehler. Isolierter Renderer mit simulierten IPC-/Systemschnittstellen.

## Grenzen
Keine vollständige gemeinsame atomare Speichertransaktion, kein Werksreset und keine automatische Rücknahme bereits gespeicherter Änderungen. Theme- und Leistungsprofilentwürfe bleiben getrennte Manager. Hintergrund-/Windows-Simulationen weiterhin schematisch; eigene Windows-Bilddateien werden nicht als Bild geladen. Native Windows-/Electron-Funktionstests und Installer-Neuerstellung stehen weiterhin aus.
