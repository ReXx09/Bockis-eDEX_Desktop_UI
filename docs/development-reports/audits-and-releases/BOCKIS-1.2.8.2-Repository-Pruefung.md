# BOCKIS 1.2.8.2 – Repository-Prüfung

Stand: 6. Dezember 2026 · Bereich: Audit / Abhängigkeiten

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | Gesamtprüfung nach Commit `b366f1b`; `npm audit fix` für Build-Abhängigkeiten |

## Prüfumfang und Ergebnis (06.12.2026)

| Prüfung | Ergebnis |
| --- | --- |
| `npm test` (inkl. `i18n:check`, `panel-tour:check`) | 651 Tests, 650 bestanden, 0 fehlgeschlagen, 1 übersprungen |
| `node --check` für alle versionierten JS-Dateien | 0 Syntaxfehler |
| Kodierung (Mojibake, `U+FFFD`) in JS/JSON/MD/CSS/HTML | keine Funde |
| Relative Links in allen Markdown-Dateien | keine defekten Links |
| `npm run release:preflight` | OK (Version 1.2.8.2, 5 Kernschriften) |
| `npm audit --omit=dev` (ausgelieferte Abhängigkeiten) | 0 Schwachstellen |
| Code-Review der Commits `361ad48` bis `b366f1b` | keine relevanten Fehler gefunden |

## Build-Abhängigkeiten

`npm audit` meldete 13 Schwachstellen. Alle stecken in den Build-Werkzeugen (electron-builder und Co.), keine in der ausgelieferten App.

- **Behoben** mit `npm audit fix` (nur `package-lock.json`, keine größeren Versionssprünge):
  - `cross-spawn` (kritisch: Befehls- und Argument-Injection unter Windows)
  - mehrere mittlere Funde
  - electron-builder 26.18.0 → 26.18.1
- **Offen:**
  - `tar` 7.5.24 (hoch). Die Korrektur gibt es erst in `tar` 8.x; `app-builder-lib` und `node-gyp` lassen diese Version noch nicht zu. Eine erzwungene Überschreibung könnte Build und `electron-rebuild` brechen. Betroffen ist nur das Entpacken von Archiven beim Build.
  - `glob`/`minimatch`/`@electron/asar` (mittel). Diese ließen sich nur mit `npm audit fix --force` beheben, was electron-builder auf Version 24 zurückstufen würde. Darauf wurde bewusst verzichtet.
  - Erneut prüfen, sobald electron-builder eine Version mit `tar` 8 veröffentlicht.

## Hinweise

- Electron 44.9.1 ist installiert; innerhalb von `^44.9.1` ist 44.12.1 verfügbar (Sicherheits- und Fehlerkorrekturen). Ein Update erfordert einen neuen Build und `npm run rebuild-native`.
- Weiterhin nicht automatisiert geprüft: echte Electron-Laufzeit, Installer-Build und Codesignatur (Installer derzeit unsigniert).
