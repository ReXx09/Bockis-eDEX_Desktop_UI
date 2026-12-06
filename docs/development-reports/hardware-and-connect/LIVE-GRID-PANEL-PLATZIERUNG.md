# BOCKIS 1.2.8.2 – Live Grid: Panels gezielt platzieren

Stand: 6. Dezember 2026 · Bereich: Live Grid / Panel hinzufügen

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | „Panel hinzufügen“ öffnet das Live Grid im Platzierungsmodus |
| 06.12.2026 | Zonenwechsel geprüft: Panels dürfen in die Randzone; normales Ziehen bleibt in der aktuellen Zone |
| 06.12.2026 | Zieh-Hinweis vom nativen Tooltip auf gut lesbaren, umbrochenen BOCKIS-Tooltip umgestellt |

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

## Zonenwechsel: Skalierzone ↔ Randzone

- **Normales Ziehen** bleibt absichtlich in der bisherigen Zone. So kann ein Panel beim Verschieben nicht versehentlich in einen reservierten Rand geraten.
- Zum zonenübergreifenden Ziehen **Umschalt gedrückt halten und am Panel-Titel ziehen**. Das öffnet das Live Grid mit Skalierzone und Randzone. In der Randzone sind die Flächen gold markiert; dort platzieren und „Übernehmen“.
- Alternativ im Panel-Menü **Setup → Allgemein → Positionierungszone → Randzone** wählen und speichern. Die Position wird passend in die Zone gesetzt; wenn die Geometrie nicht passt, wird das Panel bei verfügbarem Platz angepasst.
- Die Steuerung gilt für alle normalen Panels, nicht nur für bestimmte Paneltypen. Voraussetzung: **Skalierzone und Randzone sind aktiviert** und es gibt dort eine freie, ausreichend große Fläche.
- **Task-Panel** ist eine Ausnahme: Es wird im Live Grid nicht verkleinert und muss mit seiner aktuellen Größe vollständig in einen Randbereich passen. Bei der analogen Uhr gilt zusätzlich eine Mindestgröße. Der Dock selbst ist fest am Bildschirmrand und kein verschiebbares Grid-Panel.
- Wer lieber ohne Umschalttaste zieht: **Einstellungen → Live Grid → „Live Grid beim normalen Ziehen“** aktivieren. Dann öffnet der normale Ziehvorgang das Zonen-Grid.

## Zieh-Hinweis beim Mouse-over

- **Problem:** Der Hinweis auf Umschalt + Ziehen erschien als nativer `title`-Tooltip. Dessen Darstellung war klein, nicht umbrechbar und passte optisch nicht zur Oberfläche.
- **Ursache:** Die UI skaliert `rem` abhängig von der Displayhöhe; für Tooltips war die native Darstellung nicht über das Theme-CSS steuerbar.
- **Lösung:** Ein verzögert eingeblendeter Tooltip wird im `body` gerendert, damit Panel-Overflow ihn nicht abschneidet. Er nutzt eine gut kontrastierende dunkle Fläche, helle Schrift, Theme-Akzent-Rahmen und umbrechbaren Text. Die Schrift hat mindestens 14 px. Der Hinweis wird am Viewport-Rand gehalten, bei Fokus angezeigt und als `aria-description` bereitgestellt.
- Die Playwright-Browserprüfung ergab bei 720 px Viewporthöhe eine 14-px-Schrift und einen zweizeiligen, vollständig sichtbaren Hinweis.

### Ergebnis der Codeprüfung

Der Live-Grid-Planer erzeugt Startpunkte für alle aktivierten Zonen; die Planfunktion schränkt sie nicht nach Paneltyp ein. Die einzige besondere Größenbehandlung ist für das Task-Panel (nicht verkleinerbar) und die analoge Uhr (Mindestmaß). Die bestehende Begrenzung beim normalen Ziehen ist daher kein Ausschluss der Panels aus der Randzone, sondern eine Bedienregel. Die Zonenwechsel-Tests laufen mit den Live-Grid-, Panel-Setup- und Monitor-Layout-Tests.

## Betroffene Dateien

- `src/renderer.js` (`choosePanelPlacement`, `openLiveGrid`, `closeLiveGrid`, `addPanel`)
- `src/organizer.css` (Tooltip-Gestaltung)
- `src/locales/{de,en,zh-Hant}.{json,js}`
- `test/panel-tour.test.js`, `test/live-grid.test.js`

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
