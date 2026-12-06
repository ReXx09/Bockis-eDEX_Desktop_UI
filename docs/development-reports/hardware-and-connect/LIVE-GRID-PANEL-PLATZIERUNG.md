# BOCKIS 1.2.8.2 – Live Grid: Panels gezielt platzieren

Stand: 6. Dezember 2026 · Bereich: Live Grid / Panel hinzufügen

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | „Panel hinzufügen“ öffnet das Live Grid im Platzierungsmodus |

## Problem

Neu hinzugefügte Panels landeten an scheinbar zufälligen Stellen und konnten sich mit bestehenden Panels überschneiden.

## Ursache

`addPanel` platzierte automatisch über `findEmptyBox`. Diese Funktion sucht zeilenweise nach einer freien Fläche. Ist keine groß genug, behält sie ohne `strict` die bevorzugte Position, auch wenn diese bereits belegt ist. Zonen und Randbereiche berücksichtigte sie dabei nicht vollständig.

## Lösung

- Neue Funktion `choosePanelPlacement` in `src/renderer.js`. `addPanel` nutzt sie und öffnet das Live Grid im **Platzierungsmodus**.
- Freie Flächen werden hervorgehoben. Ein Klick setzt das Panel an diese Stelle, der nächstgelegene freie Platz ist vorausgewählt.
- „Automatisch platzieren“ sowie Esc/Abbrechen bleiben verfügbar. Beim Abbrechen wird kein Panel angelegt.
- `closeLiveGrid` beendet eine laufende Platzierung sauber (`session.placement?.finish(null)`).
- Vier neue Texte `liveGrid.*` auf Deutsch, Englisch und Traditionell-Chinesisch.

## Betroffene Dateien

- `src/renderer.js` (`choosePanelPlacement`, `openLiveGrid`, `closeLiveGrid`, `addPanel`)
- `src/locales/{de,en,zh-Hant}.{json,js}`
- `test/panel-tour.test.js`

## Tests

- Neuer Test für Platzierung per Klick und Abbruch, der bestehende Hinzufüge-Test läuft im erweiterten Kontext.
- `npm test` war beim Abschluss grün (Gesamtstand 06.12.2026: 651 Tests, 650 bestanden, 1 übersprungen).

## Windows-Praxistest

1. Über das Hinzufügen-Menü ein Panel wählen. Das Live Grid zeigt die freien Bereiche.
2. Auf einen freien Bereich klicken. Das Panel erscheint dort ohne Überschneidung.
3. Mit Esc abbrechen; es wird kein Panel hinzugefügt.
4. Auf einem fast vollen Monitor „Automatisch platzieren“ testen.

## Grenzen

- Ist kein freier Bereich in Mindestgröße vorhanden, muss der Benutzer zuerst Platz schaffen oder automatisch platzieren.
- Kein vollständiger Electron-Laufzeittest auf mehreren Monitoren.
