# BOCKIS 4.9.9 – Standard Theme Refresh

Anwendung 1.2.18.0 / Unified Settings 4.9.9 · Herausgeber ReXx09

## Umfang

Basis: BOCKIS 1.2.17.0 / Settings 4.9.8 (Visual Background Studio). Alle 22 bestehenden eingebauten Themes wurden in `assets/themes/` überarbeitet. Keine neuen Theme-IDs und keine Änderungen an gespeicherten Nutzer-Themes, Presets, Monitorlayouts oder Hintergrund-Einstellungen. Ein Benutzer, der bereits ein eingebautes Theme nutzt, sieht mit der neuen Version das überarbeitete Design unter demselben Namen. Die historischen `injectCSS`-Einträge und vorhandenen ANSI-Farbfelder bleiben erhalten, abgesehen von den neu definierten Warn-/Hinweisfarben. TRON behält seinen bekannten Basisakzent. Interstellar bleibt hell.

Alle Profile definieren Haupt-, Überschriften-, Sekundär- und Button-Textfarbe, Hintergrund und Oberfläche, Akzent, Warn-/Hinweisfarbe, Panel-Schrift, Terminal-Schrift und Cursor, Außenrahmen, HUD-Innenlayout, Markierungsdichte, Trennlinien, Scrollleistenform und Farbe. Die vier Hauptschriftfamilien sind Rajdhani, Share Tech Mono, Segoe UI und Consolas; die ersten beiden gehören zum bestehenden Basis-Fontpaket. Für die bisherigen Fira-Code- und Cascadia-Mono-Auswahlen gilt weiterhin ein Fallback, falls die Schrift auf dem System fehlt. Keine neue verpflichtende Schriftdatei, kein neuer npm-Paketbedarf. Optional installierte Schriften sind weiterhin über das Theme Studio verfügbar. Die tatsächliche Schrift-Darstellung hängt vom Windows-System und dem vorhandenen Fontpaket ab; die Linux-Komponentenprüfung kann diese nicht garantieren.

## Designprofile

Die Hintergrundempfehlungen sind bewusst nur Empfehlungen, keine automatischen Änderungen an den gespeicherten Hintergrundwerten.

| Theme | Akzent | UI / Terminal | Rahmen / HUD | Empfohlener Hintergrund |
|---|---|---|---|---|
| apollo-notype | `#bbc9df` | Segoe UI / Cascadia Mono | rounded / hud-divider | Dot Matrix |
| apollo | `#d4dce6` | Segoe UI / Consolas | minimal / standard | Solid |
| blade | `#ff8752` | Rajdhani / Share Tech Mono | chamfer / instrument | Cyber Grid |
| chalkboard-ligatures | `#c7a6fa` | Segoe UI / Fira Code | glass / terminal-divider | Accent Gradient |
| chalkboard-notype | `#a1dac5` | Segoe UI / Consolas | minimal / standard | Solid |
| chalkboard | `#f2d795` | Segoe UI / Consolas | rounded / standard | Dot Matrix |
| cyborg-focus | `#a9ee70` | Consolas / Consolas | minimal / terminal-divider | Data Network |
| cyborg | `#35e1ca` | Rajdhani / Share Tech Mono | brackets / tactical-grid | Circuit Board |
| fluorescent | `#d9fa41` | Rajdhani / Share Tech Mono | glow / scale-ruler | Hex Field |
| interstellar | `#0065a3` | Segoe UI / Consolas | rounded / instrument | Blueprint |
| matrix | `#40dd65` | Share Tech Mono / Share Tech Mono | heavy / terminal-divider | Scanlines |
| navy-disrupted | `#a1b6ff` | Consolas / Consolas | double / tactical-grid | Triangular Mesh |
| navy-notype | `#68d2eb` | Segoe UI / Consolas | rounded / hud-divider | Digital Wave |
| navy | `#64aaff` | Rajdhani / Consolas | square / instrument | Blueprint |
| nord | `#88c0d0` | Segoe UI / Consolas | rounded / standard | Digital Wave |
| red | `#ff536e` | Rajdhani / Consolas | double / tactical-grid | Diagonal Lines |
| tron-colorfilter | `#a9a0ff` | Rajdhani / Share Tech Mono | glass / scale-ruler | Energy Core |
| tron-disrupted | `#5dc8f6` | Consolas / Consolas | chamfer / tactical-grid | Triangular Mesh |
| tron-fulltype | `#70f0d7` | Share Tech Mono / Share Tech Mono | heavy / terminal-divider | Scanlines |
| tron-notype | `#9ac9eb` | Segoe UI / Consolas | minimal / standard | Solid |
| tron-typeleft | `#ffb35b` | Share Tech Mono / Share Tech Mono | brackets / instrument | Circuit Board |
| tron | `#aacfd1` | Rajdhani / Share Tech Mono | square / hud-divider | Original Grid |

## Bedienung und Integrationsdetails

- Bestehende Theme-Bibliothek unter Design verwenden. Kein neues Menü oder eigenes Vorschaufenster.
- Theme Studio: Auswahlmöglichkeiten für Share Tech Mono als UI-Schrift und Fira Code als Terminal-Schrift ergänzt, damit vorhandene Profile korrekt auswählbar bleiben. Die vorhandene Speichern-/Aktivieren-Logik bleibt unverändert. Eingebaute Themes können nicht über das Theme Studio überschrieben oder gelöscht werden; als Benutzer-Theme speichern ist weiterhin möglich.
- Hell/Dunkel-Wechsel: Kennzeichnung des aktuellen Oberflächentyps für lesbare Navigation bei Interstellar. Gelber Vorschaukopf und Rahmen bleiben erhalten; die dunkle Kopfzeile erhält weiterhin helle Beschriftungen.
- Update-Tour in DE/EN/zh-Hant erklärt die 22 überarbeiteten Themes und führt zur vorhandenen Theme-Bibliothek. Versionsmetadaten konsistent auf 1.2.18.0 / 4.9.9 aktualisiert.
- Keine zusätzliche Hintergrundanimation, kein neues Sensorintervall, kein automatisches Windows-Styling und keine neue Abhängigkeit eingeführt. Bestehende Windows-Synchronisierungsfunktionen sind unverändert.

## Prüfung

- `npm test`: 630 Tests, 628 bestanden, 0 fehlgeschlagen, 2 übersprungen (6 neue Regressionstests).
- Alle 22 Theme-Dateien normalisieren sich verlustfrei; 22 unterschiedliche Akzente. Kontrastprüfung: Text-, Überschriften-, Sekundär-, Button-, Warn- und Hinweisfarben mindestens 4,5:1 auf beiden definierten Theme-Flächen, Akzent mindestens 3:1. Dies ist eine Prüfung der Grundfarben, keine vollständige WCAG-Abnahme aller UI-Zustände oder überlagerter/transparent dargestellter Elemente.
- Schutz eingebauter Themes, Benutzer-Theme-Speicherung, Auswahl der Schriftoptionen und reale Renderer-Farbvariablen getestet.
- `scripts/test-theme-refresh-browser.py`: Alle 22 Themes über die vorhandene Bibliothek geladen, tatsächliche Theme-Studio-Vorschauwerte, Rahmen, Schriften, HUD und Scrollleisten kontrolliert. Ein zentraler gelber Vorschaucontainer, keine persistierten Entwurfsänderungen, heller/dunkler Renderer-Wechsel, keine Browser-Laufzeitfehler. Grafische Gesamtübersicht separat aus diesem Komponenten-Test erzeugt; Font-Fallbacks sind möglich.
- `test/manual/settings-clean48-smoke.py`: Standard-/Expertenmodus, Navigation, Zonen und Design bestanden.
- `scripts/test-visual-background-browser.py`: 18 Hintergrundbilder, Hover, Rückkehr zum Entwurf, Tastatur, gespeicherter Vergleich, Dock-Formen und Kompaktansicht bestanden.
- `npm run release:preflight`: blockiert weiterhin korrekt, weil fünf Core-Fontdateien und drei Fontlizenzen im Quellarchiv fehlen. Der native Windows-Installer und die Windows-/Electron-Font-/Layout-Abnahme wurden nicht ausgeführt. Vor dem Windows-Build die vorhandenen Fonts im Projektordner behalten oder über das bestehende Build-Skript beziehen.

## Installation

Vollständiges Quellprojekt oder den Patch über den exakten Stand 4.9.8 (1.2.17.0) entpacken; vorhandene Dateien ersetzen lassen. `Build-BOCKIS.bat` starten. Einmalige Update-Preset-Auswahl und Tour wie bisher. Benutzerkonfiguration nicht ungefragt zurücksetzen. Die neue Version ersetzt die mitgelieferten Designs, nicht die benutzereigenen Theme-Dateien. Die alte 4.9.8 bleibt als separate Quellbasis verfügbar.
