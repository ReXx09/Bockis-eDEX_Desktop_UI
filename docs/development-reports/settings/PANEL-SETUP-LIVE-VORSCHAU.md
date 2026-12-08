# BOCKIS 1.2.8.2 – Panel-Setup mit Live-Vorschau, Dock-Rahmen-Kacheln und Vorschaubreite

Stand: 6. Dezember 2026 · Bereich: Einstellungen / Panel-Setup

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | Live-Vorschau in den Einstellungen ohne horizontale Scrollleiste |
| 06.12.2026 | Panel-Setup im Aufbau der Einstellungen mit Live-Vorschau; Uhr: „Als Panel anzeigen“ |
| 06.12.2026 | Dock-Rahmen-Kacheln mit Beschriftung innerhalb der Rahmenvorschau |
| 07.12.2026 | Panel-Setup, Container-Picker und weitere Vorschauwege auf verständliche Zweckangaben und Laufzeitkosten geprüft. |
| 07.12.2026 | Der Container-Picker zeigt Beispiele aus dem sichtbaren Bereich und verwendet die vorhandenen Panelsymbole. |
| 08.12.2026 | Sieben TRON-Symbole ergänzt und jedem Panel eine eigene Standardzuordnung gegeben. |
| 08.12.2026 | Globale Schalter für Panel-Typen und das Schnellstartpanel ergänzt. |

Die Schalter unter **Einstellungen → Panel-Einstellungen** wirken sofort auf alle Monitore. Beim Abschalten verschwindet der Typ aus dem Container-Menü und aus dem Dock. Die vorhandenen Positionen, Panel-Einstellungen und Schnellstarteinträge bleiben gespeichert. Das Terminal beendet dabei laufende lokale und SSH-Sitzungen.

Der Dateiindex startet beim ersten Zugriff der Schnellsuche. Beim Deaktivieren verwirft er den Index, bricht laufende Everything-Suchen ab und plant keine neuen Verzeichniszugriffe. CPU-Messwerte werden auf Anfrage erfasst. Der Hardware-Hilfsprozess beendet sich nach 30 Sekunden ohne Abfragen. Der Renderer stoppt beim Abbau seiner Panels die zugehörigen Timer und Animationen und gibt den Audio-Kontext des DDJ frei.

Das Schnellstartpanel speichert benannte Einträge in frei wählbaren Gruppen. Es übernimmt Dateien, Ordner, HTTP- und HTTPS-Adressen sowie Verknüpfungen aus Taskleiste und Desktop-Favoriten. Das Panel lädt verfügbare Verknüpfungen erst auf Anforderung und benötigt keinen eigenen Hintergrunddienst.

Die Folgeprüfung unterscheidet echte Panel-Vorschau, Einstellungsübersicht und statische Beispiele. Ergebnisse und Maßnahmen stehen im [Menü- und Vorschau-Audit](../audits-and-releases/BOCKIS-1.2.10.0-Menues-Live-Vorschauen-Performance.md).

Im [Container-Picker](../../../src/renderer.js) folgt die Beispielansicht dem Seitenwechsel und dem Maus- oder Tastaturfokus. Ein Electron-Test bestätigt die Anzeige für Ordner, CPU und für Bereiche ohne Beispiel.

## 1. Live-Vorschau ohne horizontale Scrollleiste

- **Problem:** Die eingepasste Vorschau zeigte immer eine horizontale Scrollleiste.
- **Ursache:** Der 1-px-Rahmen der Vorschau machte sie 2 px breiter als ihren Container.
- **Lösung:** Angepasste Größenberechnung in `src/organizer.css`.

## 2. Panel-Setup im Stil der Einstellungen

### Problem

Das Panel-Setup sah anders aus als die Einstellungen. Bei der Uhr fehlte „Als Panel anzeigen“; die Option gab es nur in den Einstellungen.

### Lösung

- Gleicher Aufbau wie die Einstellungen:
  - Seitenleiste mit Allgemein, Darstellung, Panel-Optionen sowie Hilfe & Tour
  - scrollbarer Detailbereich
  - bernsteinfarbene Live-Vorschau
- Die Vorschau zeigt Name, Symbol, Hintergrund und Schriftgröße des Entwurfs. Bei der Uhr läuft die echte Uhrzeit mit, im gewählten Modus (digital/analog), Format, Farbe und Rahmen. Bei anderen Panels erscheint eine Zusammenfassung der Optionen.
- Uhr: neue Option „Als Panel anzeigen“ (`#panel-clock-panel`, speichert `clockPanelFrame`).
- Erst „Speichern“ übernimmt die Änderungen.
- Alle IDs, Klassen und Events, die die Panel-Tour braucht, bleiben erhalten.
- Neue Hilfsfunktionen in `src/renderer.js`:
  - `clockTextParts` formatiert Uhrzeit und Datum gemeinsam für Uhr und Vorschau.
  - `attachPanelSetupWorkspace` steuert Navigation und Vorschau.
- `src/panel-tour/panel-tour.js`: Setup-Schritte scrollen das Ziel in den sichtbaren Bereich.
- 11 neue Texte `panelSetup.*` in drei Sprachen.

## 3. Dock-Rahmen-Kacheln

- **Problem:** Die Rahmenvorschau in den Auswahlkacheln war kaum zu erkennen. Die globale Knopfhöhe der Dialoge drückte sie zu einem schmalen Streifen über der Beschriftung zusammen.
- **Lösung:** `settings-design-picker.js` hat die Option `labelInSample`. Für Dock-Rahmen steht die Beschriftung jetzt innerhalb einer großen Rahmenvorschau.

## Betroffene Dateien

- `src/renderer.js`
- `src/organizer.css`
- `src/renderer/settings-design-picker.js`
- `src/panel-tour/panel-tour.js`
- `src/locales/{de,en,zh-Hant}.{json,js}`
- `test/panel-tour.test.js`

## Tests

- `test/panel-tour.test.js`: „clock panel setup saves the show-as-panel frame option“; alle Panel-Tour-Tests bestehen.
- Browserprüfung (Edge, Playwright) mit echtem CSS:
  - Navigation, LED- und Analoguhr, Rahmen ein/aus, Name, Hintergrund und Schriftgröße
  - keine horizontale Scrollleiste bei 1600 × 950 und 900 × 700
  - keine JS-Fehler
- `npm test` (Gesamtstand 06.12.2026): 651 Tests, 650 bestanden, 1 übersprungen.

## Windows-Praxistest

1. Uhr-Panel › Setup öffnen. Die Seitenleiste springt zu den Abschnitten, und die Vorschau ändert sich live mit Modus, Format, Farbe und „Als Panel anzeigen“.
2. Abbrechen. Das Panel bleibt unverändert. Danach speichern; die Uhr übernimmt die Werte.
3. Einstellungen › Dock-Rahmen öffnen. Jede Kachel zeigt einen großen Rahmen mit der Beschriftung im Inneren.
4. Die Panel-Tour für die Uhr starten und prüfen, ob alle Schritte die richtigen Felder markieren.

## Grenzen

- Die Darstellung ist im Browser-Harness geprüft, nicht in der echten Electron-App.

## TRON-Symbole für Panels

Code-Regen, Cockpit, Musikkassette, DDJ-1000, CPU-Versorgung, Dock und Task-Panel verwenden die sieben Motive des freigegebenen Entwurfs. Die neuen PNG-Dateien haben eine Zeichenfläche von 256 × 256 Pixeln, einen Alphakanal und einen vollständig transparenten Außenrand. Sie liegen im [Ordner der Dock-Symbole](../../../assets/icons/dock/).

Alle 22 registrierten Panels haben eigene Standardsymbole. Rahmen mit Titelzeile, minimierte Panels im Dock und die Setup-Vorschau greifen auf dieselbe Zuordnung zu. Eine gespeicherte Symbolwahl hat Vorrang. Der Hardware-Monitor verwendet das Computer-Motiv, Autostart das Power-Motiv. Systemdesktop und Ordner-Panel sind im Dock anhand ihrer vorhandenen Motive unterscheidbar. Das rahmenlose Dock zeigt sein neues Motiv in den Dock-Einstellungen.

Im separaten Electron-Testfenster wurden alle Standardzuordnungen, die einheitliche Größe der sichtbaren Titel- und Dock-Symbole, ein gespeichertes Ersatzsymbol und das Laden der sieben PNGs geprüft. Die Dateiprüfung bestätigte einen transparenten Außenrand an allen vier Seiten. Die Projekttestsuite meldete 704 bestandene und einen übersprungenen Test.
