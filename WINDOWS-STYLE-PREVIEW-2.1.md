# BOCKIS Windows Style Preview 2.1 — Getrennte Windows- und eDEX-Vorschau

## Zweck

Die bisherige „Desktop-Vorschau anzeigen“-Funktion zeigte ausschließlich die eDEX-Oberfläche. Diese Funktion ist weiterhin verfügbar, heißt jetzt aber **„eDEX auf Desktop ansehen“** und liegt unter **Theme Studio → eDEX-Vorschau**.

Neu ist **Theme Studio → Windows-11-Vorschau**. Diese Seite zeigt eine **illustrierte, sichere Simulation** von:

- Datei-Explorer (Fenstertitel, Rahmen, Menü und Dateibereich)
- Windows-Einstellungen (Farben und Akzent)
- Startmenü
- Taskleiste (Akzent, Position und schematische Größe)

Die neue Vorschau ist **kein Screenshot des echten Windows 11 und keine Verifikation**, dass eine Farbe vom Betriebssystem übernommen werden kann. Die simulierte Oberfläche bleibt auch unter nicht aktiviertem Windows 11 nutzbar, ohne eine Aktivierung oder Sperre zu umgehen.

## Bedienung

1. `Einstellungen → Theme Studio → Windows-11-Vorschau` öffnen.
2. Windows-Akzentfarbe per Farbpicker oder `#RRGGBB` festlegen.
3. Windows-Appmodus, Systemmodus, Rahmenakzent, Start-/Taskleistenakzent, Transparenz, Ausrichtung und experimentelle Taskleistengröße einstellen.
4. `Vorher / Nachher` zeigt entweder die beim Öffnen erfassten Windows-Farben und bereits gespeicherten Einstellungen oder den aktuellen Simulationsentwurf. `Entwurf zurücksetzen` verwirft den Simulationsentwurf.
5. `eDEX-Akzent ausprobieren` übernimmt auf ausdrücklichen Klick die eDEX-Farbe **nur in die Windows-Simulation**.
6. `Windows-Farbmanager öffnen` führt zu den bestehenden realen Windows-Anpassungen.

Die Vorschau-Farbe ist im **Windows-Farbmanager** unter „Akzent für Windows-Farbmanager“ sichtbar und kann dort angepasst werden. **Erst die bekannten, ausdrücklichen „Testen“-/Feature-Schaltflächen des Farbmanagers führen Windows-Registryoperationen aus.** Ein Vorschau-Klick allein schreibt nichts in die Registry, speichert kein Theme und aktiviert kein Feature. Wer diese bekannten realen Schaltflächen verwendet, muss die bereits bestehenden Windows-Backup-Hinweise beachten.

## Einschränkungen

- Die Simulation basiert auf UI-Modell und CSS, nicht auf Windows-Echtzeitaufnahmen.
- Die Akzentfarbe wird beim Öffnen, wenn verfügbar, via `getWindowsColors` erfasst. Der Hell-/Dunkelmodus basiert auf der erfassten Systeminformation zusammen mit den gespeicherten BOCKIS-Featureoptionen.
- Unverifizierte Windows-Features werden nicht als „sichtbar angewendet“ dargestellt; Windows-Aktivierungsstatus und Windows-Build können native Personalisierung einschränken.
- Start-/Taskleistenakzent wird in der Simulation bei hellem Windows-Systemmodus nicht angezeigt; das wird in der UI erklärt.
- Taskleisten-Größe wird nur schematisch gezeigt. Reale `TaskbarSi`-Änderungen sind unter manchen Windows-11-Builds unwirksam.
- Keine Live-/Echt-Windows-Ansicht; dafür wäre ein separater, nur lesender Screenshot-/Fenstercapture-Mechanismus nötig.

## Technische Änderungen

- `src/windows-style-preview.js`: Zustandsmodell, sichere Farbvalidierung, UI-Steuerung, Before/After und visuelle Zustände ohne Windows-IPC.
- `src/theme-studio.css`: isolierte Windows-11-Simulationsoberfläche.
- `src/theme-studio.js`: neue Seite, Windows-Farbmanager-Link, lokale Entwurfskopplung, eDEX-Vorschaubenennung.
- `src/renderer.js`: neue Navigation **Windows-11-Vorschau**.
- `src/index.html`, `src/theme-studio.html`: Script in eingebettetes und eigenständiges Studio eingebunden.
- `src/locales/{en,de,zh-Hant}.{json,js}`: vollständige Übersetzungen für die neuen Texte.
- `test/windows-style-preview.test.js`: Zustands-, Invalid-Input-, Trennungs- und Navigationsregressionstests.

## Test und offene Punkte

- `npm run i18n:check`
- `npm run panel-tour:check`
- `npm test`
- `node --check src/windows-style-preview.js` etc.

Visuelle Tests in echtem Electron unter Windows 11 (auch bei mehreren Monitoren) und ein echter Windows-Systemstile-Test stehen weiterhin aus. Die zuvor bekannten Risiken im nativen Windows-Theme-15-Sekunden-Test und der Multi-Monitor-Transferlogik sind **nicht** Gegenstand dieses Feature-Updates.
