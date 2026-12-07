# BOCKIS 1.2.8.3 – Einheitliche Drei-Punkte-Menüs

Stand: 6. Dezember 2026 · Bereich: Panel-, Desktop- und Ordner-Menüs

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | Lange Aktionslisten in einklappbare Themenbereiche gruppiert und Menülayout vereinheitlicht |
| 06.12.2026 | Produkt-, Windows- und Installer-Version auf 1.2.8.3 angehoben |
| 07.12.2026 | Folgeprüfung in 1.2.10.0 bestätigt Fehler beim Schließen und beim Übersetzen der Menügrößenfelder. |
| 07.12.2026 | Gemeinsames Schließen mit Listener-Bereinigung und Fokus-Rückgabe umgesetzt. Größenfelder bleiben nach der Übersetzung bedienbar. |

Die reproduzierten Befunde und die geplante Vereinheitlichung stehen im [Menü- und Vorschau-Audit](../audits-and-releases/BOCKIS-1.2.10.0-Menues-Live-Vorschauen-Performance.md).

Das [Menü im Renderer](../../../src/panels/panel-registry.js) und der [gemeinsame Bedienpfad](../../../src/renderer.js) unterstützen Maus, Pfeiltasten und Escape. Das [Datei-Kontextmenü](../../../src/renderer/folder-panel.js) ergänzt eine zum Objekt passende Überschrift. Die [Menütests](../../../test/card-menu.test.js) sichern die Listener-Bereinigung und den Fokus ab.

## Problem

Die Drei-Punkte-Menüs listeten allgemeine Aktionen, sechs Anordnungsoptionen sowie Panel- und Desktop-spezifische Funktionen ungegliedert untereinander auf. Dadurch wurden die Menüs sehr lang und wirkten je nach Paneltyp unterschiedlich.

## Ursache

`menuItemsForCard` lieferte alle Aktionen als flache Liste. `openCardMenu` stellte sie ohne Unterteilung dar; CSS begrenzte weder Breite noch Höhe und bot keinen einheitlichen Scrollbereich.

## Lösung

- Häufige Aktionen bleiben direkt sichtbar.
- Anordnungsoptionen, Größen, Monitorwechsel sowie Uhr-, CPU-, Suchpfad-, Desktop- und Ordneraktionen erscheinen in nativ aufklappbaren Gruppen.
- Der vorhandene Snap-Grid-Schnellzugriff und alle zugehörigen Anordnungsaktionen bleiben erhalten.
- Geöffnete Gruppen passen die Menüposition erneut an. Lange Menüs bleiben innerhalb des Viewports und erhalten einen eigenen Scrollbereich.
- Datei-Kontextmenüs verwenden dieselbe Grundgestaltung. Markierungsoptionen bleiben auch dann sichtbar, wenn sie mit einem Trenner eingeleitet werden.
- Die Versionen in `package.json` und `package-lock.json` entsprechen `v1.2.8.3`; README, Changelog, Release Notes und Release-Pipeline-Beispiel sind aktualisiert.

## Betroffene Dateien

- `src/panels/panel-registry.js`
- `src/renderer.js`
- `src/organizer.css`
- `test/card-menu.test.js`
- `package.json`, `package-lock.json`
- `CHANGELOG.md`, `README.md`, `release-notes.md`
- `docs/GITHUB-RELEASE-PIPELINE.md`

## Tests

- `node --test test/card-menu.test.js test/stability49.test.js`: 20 bestanden.
- `npm run release:preflight`: OK, Version `1.2.8.3`, fünf Kernschriften.
- `npm test`: 655 Tests, 654 bestanden, 0 fehlgeschlagen, 1 übersprungen.
- Browserprüfung bei 1280 × 720: 14-px-Menüschrift; eine geöffnete 724-px-Liste wird auf 478 px begrenzt und scrollbar dargestellt.

## Abnahmehinweis

Der Quellcode und die Release-Metadaten sind geprüft. Ein fertiger Installer und die native Windows-Abnahme sind nicht Teil dieser Änderung.
