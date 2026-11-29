# BOCKIS-eDEX – Desktop Recovery Test Hotfix 1.0

## Warum `npm test` bisher fehlschlug

Der Test `The main process arms recovery before changing the desktop and restores it on exit` extrahiert Teile aus `main.js` und führt sie über `vm.runInNewContext` in einem isolierten Kontext aus. Die Hauptanwendung importiert `resolveDisplayedThemeName` regulär aus `lib/themes.js`; der isolierte Testkontext stellte diesen Helper aber nicht bereit. Folglich warf `syncWindhawkStyle()` im Test einen `ReferenceError`, und der Test schlug mit einem anderen Ereignisprotokoll als erwartet fehl.

Beim frühen Assertion-Fehler wurde außerdem `normal.finish()` nicht mehr aufgerufen; die von `desktop-recovery` gehaltene Socket-/Pipe-Sperre blieb offen und ließ den Testprozess hängen. Es handelt sich bei dem gezeigten Referenzfehler um einen **Fehler der Testumgebung**, nicht um einen Beleg für einen fehlenden Import im produktiven `main.js`.

## Änderungen

- `test/desktop-recovery.test.js`: Realen `resolveDisplayedThemeName`-Helper im VM-Testkontext verfügbar gemacht.
- `test/desktop-recovery.test.js`: `t.after()` räumt die Recovery-Sperre auch bei einem fehlgeschlagenen Test auf.
- `test/desktop-recovery.test.js`: Neuer Regressionstest für ein aktives Start-Preset: Windhawk-Styling und Desktop-Hintergrund laden dieselbe effektive Theme-ID.
- `main.js`: `scheduleWallpaper()` verwendet wie `syncWindhawkStyle()` den tatsächlich angezeigten Theme-Namen statt pauschal `settings.theme`. So bleibt der Hintergrund bei aktiven Start-Presets konsistent.

## Prüfungen (Linux-basierte Testumgebung)

- `npm test`: **306 Tests**, davon **304 bestanden, 0 fehlgeschlagen, 2 übersprungen**.
- `node --test test/desktop-recovery.test.js`: **13 Tests**, davon **12 bestanden, 0 fehlgeschlagen, 1 übersprungen**.
- JavaScript-Syntaxprüfungen für `main.js` und den geänderten Test bestanden.
- `npm run release:preflight` bleibt ohne zusätzliche Fontdateien absichtlich gesperrt. Dafür ist bereits `Build-BOCKIS.bat` mit dem Basisfont-Download vorgesehen.

## Update im vorhandenen Repo

Das kleine Update-Archiv im Repository-Stamm entpacken; es ersetzt nur `main.js` und `test/desktop-recovery.test.js` und ergänzt diese Dokumentation.
Danach `npm test` ausführen. Bei einem bestehenden Projekt ohne die Basisfonts `Build-BOCKIS.bat` starten und den separat angebotenen offiziellen Font-Download bestätigen.

## Grenzen

Eine echte Windows-11-/Electron-Laufzeitprüfung der Wiederherstellung (Autostart, Recovery-Eintrag, Windows-Desktop) wurde hier nicht ausgeführt. Der erste Recovery-Test ist plattformabhängig und wurde unter Linux übersprungen.
