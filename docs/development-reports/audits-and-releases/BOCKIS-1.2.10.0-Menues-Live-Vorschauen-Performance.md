# BOCKIS 1.2.10.0 – Menüs, Live-Vorschauen und Performance

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 07.12.2026 | Menü- und Vorschau-Wege inventarisiert, Fehler mit dem Originalcode in Electron nachgestellt, laufende Installation gemessen und Maßnahmen priorisiert. |
| 07.12.2026 | Menüschließung, Fokus und Größenfelder repariert. Der Container-Picker zeigt ein Beispiel für den sichtbaren Bereich. |
| 09.12.2026 | Navigation in Einstellungen und Container-Menü vereinheitlicht und die Dock-Vorschau beim Seitenwechsel korrigiert. |
| 09.12.2026 | Mausrad über der Vorschau und dem Inhaltskopf in Einstellungen, Container-Menü und Panel-Konfiguration angebunden. |

## Reparaturstand

- Panel-, Datei-, Snap- und Task-Dock-Menüs verwenden dieselbe Logik für Öffnen, Positionierung, Fokus und Listener-Bereinigung. Escape stellt den Fokus zum Auslöser wieder her. Der Explorer-Menükopf nutzt den aktiven Tab. Datei-Kontextmenüs benennen das jeweilige Objekt. Ordner erhalten keinen wirkungslosen Vorschau-Menüpunkt.
- Breite und Höhe verwenden übersetzbare Beschriftungen als eigene Elemente. Die Zahlenfelder bleiben beim Sprachwechsel erhalten und laufen über den bestehenden Speichern-Ablauf.
- Der Container-Picker zeigt eine **Beispielansicht** mit dem passenden Symbol oder der Beispieluhr. Seitenwechsel setzen sie auf die erste verfügbare Auswahl der sichtbaren Seite. Auf Seiten ohne Auswahlmöglichkeiten erscheint ein kurzer Hinweis.
- Einstellungen und Container-Menü teilen die Suchlogik und die Gestaltung der Seitenleiste. Beide zeigen Trefferzahlen, setzen mit Enter den Fokus auf das passende Untermenü und leeren die Suche mit Escape. Die Dialoge haben einen zugänglichen Namen, und jedes Untermenü verweist auf seinen Inhaltsbereich.
- Das Mausrad über der Vorschau scrollt zuerst deren eigenen Inhalt. Wenn die Vorschau in der gewünschten Richtung keinen Spielraum hat, scrollt der Einstellungsinhalt. Auch der Inhaltskopf reagiert auf das Mausrad. Im isolierten Electron-Test wurden die eingepasste, gezoomte und vergrößerte Vorschau sowie Container-Menü und Panel-Konfiguration mit Mausradereignissen geprüft.
- In Electron wurden 100 Panel-, 100 Snap- und 50 Task-Dock-Aktionen nach wiederholtem Öffnen erfolgreich ausgelöst. Danach waren keine globalen Zeiger- oder Tastatur-Listener aus den Menüs registriert. Zusätzlich geprüft wurden Pfeiltasten, Escape, ein kompakter Viewport, Größenfelder in drei Sprachen und Seitenwechsel im Picker. `npm test` meldete **681 bestandene Tests, einen übersprungenen Test und keinen fehlgeschlagenen Test**.

Die nachfolgenden Befunde dokumentieren den geprüften Ausgangsstand. In der zweiten Etappe stehen weitere Vorschau-Bezeichnungen und die automatische Rücksetzung der temporären Theme-Vorschau an. Gemeinsame Fenster- und Sensorabfragen sowie die Zeichenleistung folgen im Performance-Plan.

## Prüfrahmen

Geprüft wurde der Projektstand auf Basis von `95b2f30` mit der vorgefundenen Arbeitskopie. Der Live-Messwert stammt aus der separat installierten 1.2.10.0 unter Windows 11 Home 26H2. Die Codeprüfung deckt die erreichbaren Menü- und Vorschautypen ab. Die Electron-Prüfung hat ausgewählte Abläufe mit Originalfunktionen und einer kleinen Testoberfläche ausgeführt.

## Menüs

| Einstieg | Ergebnis |
| --- | --- |
| Drei Punkte in HUD, Systemdesktop und Explorer | Gruppierung, Größenbegrenzung und Scrollen greifen. Bei 420 × 360 Pixeln blieb ein auf 640 × 900 Pixel konfiguriertes Menü im Viewport und war scrollbar. Der Explorer-Header liefert dem Menü keinen Titel, weil es ausschließlich nach `.card-title-text` sucht. |
| Datei-Kontextmenü in Desktop, Explorer und Suche | Verwendet dieselbe Oberfläche. Der Kopf benennt teilweise das Panel, obwohl die Aktionen eine Datei betreffen. Das Menü bietet „Vorschau“ auch für Ordner und nicht unterstützte Dateitypen an. Bei Ordnern endet der Vorschau-Aufruf sofort, ohne Rückmeldung. Für eine Mehrfachauswahl ist der Unterschied zwischen dateibezogenen Menüpunkten und Drag-and-drop für die Auswahl unklar. |
| Anordnung, Snap und Live Grid | Die Snap-Kacheln zeigen belegte Bereiche. Live Grid unterscheidet freie Fläche, gültige Startpunkte und Zielrahmen. Die Snap-Auswahl teilt sich das fehleranfällige Schließen mit dem Panelmenü. Die Randzonen-Fokusansicht hat einen eigenen Bedienweg. |
| Task-Dock für angeheftete Programme und laufende Fenster | Zeigt Name oder Fenstertitel im Kopf und trennt „Fenster schließen“ ab. Pfeiltasten, Escape und aufräumbare Listener sind vorhanden. Gestaltung und Auslöser unterscheiden sich vom übrigen Kontextmenü. |
| Plus-Menü für Panels, Container, Dock und Einbettung | Navigation und Suche nutzen die Struktur der Einstellungen. Hinzufügen und mehrere Dock-Änderungen werden sofort übernommen. Der zusätzliche Knopf „Speichern und schließen“ macht den Zeitpunkt der Übernahme schwer erkennbar. Fehler beim schnellen Speichern von Dock-Optionen werden geschluckt. |
| Einstellungen und Panel-Setup | Seitenleisten, Gruppen und Speichern-Aktionen ähneln sich. Die beiden neuen Größenfelder für das Panelmenü verschwinden beim Übersetzen. Einige Schnellaktionen bleiben in Englisch und traditionellem Chinesisch auf Deutsch. |
| Theme Studio, Profile und Windows Style | „Speichern / übernehmen“ unterscheidet Speichern, Exportieren und Aktivieren mit erklärenden Aktionen. Windows-Anpassungen brauchen eigene Bezeichnungen für Simulation, temporären Test und Übernahme. |
| Tray, Power-Menü, Start- und Update-Auswahl | Der native Tray hat eine eigene Plattformdarstellung. Der Eintrag „Connect Live-Vorschau“ führt zur Connect-Seite und zum zuletzt exportierten Bild. „Beenden“ im Tray ist fest deutsch. Das Power-Menü bietet zusätzlich Preset-Aktionen. Update-Auswahl und Start-Preset behandeln eigene Entscheidungen und sollten in den Tastatur- und Sprachtests berücksichtigt bleiben. |

### Reproduzierte Fehler

1. **Menü schließt beim Klick auf eine Aktion.** In Electron sammelten sich nach 60 Öffnen-und-Auswählen-Zyklen des Panelmenüs 60 globale `pointerdown`-Listener. Bei der Snap-Auswahl blieben nach 30 Zyklen 30 Listener. Beim nächsten `pointerdown` auf einer neuen Menüaktion schloss ein alter Listener das aktuelle Menü. Die Routine zum Schließen entfernt die DOM-Elemente. Die Listener werden erst bei einem späteren Außenklick entfernt. Beim Panelmenü fehlten im Test außerdem Menürolle und anfänglicher Aktionsfokus. [Panelmenü](../../../src/panels/panel-registry.js) · [Snap und Task-Dock](../../../src/renderer.js)
2. **Menügröße lässt sich nicht über die vorgesehenen Felder bearbeiten.** Das Renderer-Markup setzt `data-i18n` auf die beiden `label`-Elemente, die jeweils ein Zahlenfeld enthalten. Die Sprachroutine setzt dort `textContent` und entfernt die Eingaben. Im Electron-Test blieben nach der deutschen Übersetzung null von zwei Eingabefeldern. [Einstellungsmarkup](../../../src/renderer.js) · [Sprachroutine](../../../src/i18n.js)
3. **Sprachwechsel ist bei Schnellaktionen unvollständig.** Die echte Sprachroutine übersetzte im englischen Test „Fenster laden“, ließ aber „CPU-Effekte“, „Uhr-Einstellungen“ und den Hinweis „Panel bereit zum Hinzufügen“ auf Deutsch. [Menü- und Picker-Texte](../../../src/renderer.js) · [Englischer Katalog](../../../src/locales/en.json)

## Vorschauen

| Oberfläche | Sinn und Verständlichkeit | Änderungsvorschlag |
| --- | --- | --- |
| Container-Picker | Die Uhr zeigt ein festes Muster. Desktop und Ordner erhalten ein Symbol. Für die übrigen Paneltypen erscheint dieselbe generische Karte mit Titel und teilweise dem internen Icon-Namen als Text. Im Electron-Test zeigte die Containerseite beim Öffnen die ausgeblendete Uhr und nach einem Seitenwechsel weiter das CPU-Muster. | Vorschau aus dem aktiven Bereich ableiten. Echte Panelsymbole oder kleine statische Beispielansichten verwenden. Beispiele als solche kennzeichnen und Datum sowie Zeit als Beispieldaten behandeln. |
| Panel-Setup | Die Uhr zeigt echte Zeit und reagiert auf die Darstellungsoptionen. Andere Panels zeigen vor allem Name, Farbe und eine Liste eingestellter Werte. | Für die Uhr „Live-Vorschau“ nutzen und für rein textliche Ansichten „Einstellungsübersicht“. Kleine grafische Beispiele nur ergänzen, wenn sie den Unterschied einer Option zeigen. |
| Zentrale Layout-Vorschau | Geometrie, Zonen, Vergleich mit dem gespeicherten Stand und Positionskonflikte sind sachlich hilfreich. Die Oberfläche kennt mehrere Darstellungs- und Testmodi. Ein Teil der Erläuterungen und Vorschauaktionen ist in der Standardansicht ausgeblendet. | Den Wechsel **Gespeichert / Entwurf** und die aktuelle Zone sichtbar halten. Weitere Tests und technische Details unter einer klar bezeichneten Option bündeln. |
| Desktop-Projektion aus den Layout-Einstellungen | Es gibt Umrisse, eine optische Skalierung und eine echte temporäre Größenänderung unterstützter Panels. Der Timer und Rückkehrpfade sind eingebaut. „Entwurf bestätigen“ speichert laut Folgemeldung noch nichts. | Vor dem Start sagen, welche Panels sich sichtbar verändern und wie lange. Den Rückweg aus dem zeitlich begrenzten Test als „Zum Entwurf zurück“ beschriften. |
| Hintergrund, Dock-Rahmen, Theme-Kacheln und Schrift | Hover und Tastaturfokus bieten einen schnellen Vergleich. Das Muster bleibt vorläufig, bis der Benutzer es auswählt. | Überall dieselben kurzen Zustandsbeschriftungen nutzen. Beispieldaten in Theme-Demos kennzeichnen und Hover, Auswahl im Entwurf und Speichern sichtbar auseinanderhalten. |
| Theme Studio, Vorschau im Studio und auf dem eDEX-Desktop | Die Studioansicht zeigt beispielhafte Panels. Die Desktopoption überträgt den Entwurf gedrosselt an die eDEX-Monitore. Auf Abbruch setzt die Warteschlange die Darstellung zurück. Im Hauptprozess fehlt eine Rücksetzung, wenn das zuständige Vorschaufenster unerwartet verschwindet. Andere Monitore können dann den vorläufigen Look behalten. | Reset auch beim Schließen oder Ausfall des Besitzers auslösen. Im Studio und auf dem Desktop den aktiven Vorschauzustand und Geltungsbereich sichtbar machen. |
| Windows-Stil | Das Layout für Explorer, Einstellungen, Start und Taskleiste ist eine Simulation. Der getrennte Windows-Farbtest schreibt vorübergehend Registry-Werte und versucht die Rückkehr nach 15 Sekunden. Die sichtbare Wirkung wird vom Programm nicht verifiziert. | „Windows-Stil simulieren“ und „15 Sekunden in Windows testen“ einheitlich benennen. Nach dem Test Rückkehr und Ergebnis anzeigen. |
| Preset-Vergleich | Zeigt Unterschiede und zuletzt gespeicherte Layouts anderer Monitore. Der Hinweis nennt den Lesemodus. | Den Quellenhinweis direkt am ausgewählten Monitor lassen und den aktuellen Stand eindeutig neben dem Preset beschriften. |
| Connect und Leistung | Connect zeigt einen Zeitstempel des zuletzt exportierten PNG. Das automatische Intervall aktualisiert den Status, das PNG beim Seitenaufruf oder manuell. Die Leistungsseite zeigt Status und geplante Intervalle. Beide begrenzen ihre Hintergrundarbeit auf aktive Ansichten. | Tray-Einstieg „Connect-Status und letzter PNG-Export“ nennen. Bei Leistung Messzeitpunkt und Umfang der Werte sichtbar machen. |
| Snap, Live Grid und Fenstereinbettung | Snap-Skizzen und Live Grid zeigen Zielgrößen und Belegung. Einbettung bietet eine Fensterliste zum Andocken. Die separate Funktion für eine Fensterminiatur liefert derzeit kein Bild. | Voreinstellung, hervorgehobenes Ziel und tatsächlich angewendete Platzierung klar bezeichnen. Eine Vorschau für Einbettung erst anbieten, wenn sie ein Ergebnis liefert. |
| Dateivorschau und Dateiname | Die Dateivorschau liest unterstützten Text und Bilder begrenzt auf 2 MiB. Dateinamen-Hover und die Kopfzeile des Systemdesktops erleichtern das Lesen. | Vorschau für eindeutig ungeeignete Objekte ausblenden oder mit Grund deaktivieren. Dateiname und Eigenschaften in den jeweiligen Bedienwegen belassen. |
| Panel- und Desktop-Touren | Touren können einzelne Bedienelemente vorübergehend vorführen. Eine Ortsvorschau zeigt beispielsweise eine Ortsmarke. | Tour-Markierungen und Demoänderungen beschriften und nach Schließen, Abbruch und Panelwechsel abnehmen. |

Die zentralen Implementierungen liegen in [Renderer](../../../src/renderer.js), [Layout-Vorschau](../../../src/renderer/settings-layout-preview.js), [Designauswahl](../../../src/renderer/settings-design-picker.js), [Theme Studio](../../../src/theme-studio.js), [Vorschau-Warteschlange](../../../src/theme-preview-queue.js), [Windows-Simulation](../../../src/windows-style-preview.js), [Connect](../../../src/renderer/connect-manager.js), [Dateivorschau](../../../src/renderer/file-preview.js) und [Panel-Tour](../../../src/panel-tour/panel-tour.js).

## Performance-Ausgangslage

| Messung oder Analyse | Ergebnis |
| --- | --- |
| Laufende Installation, rund 40 Sekunden | Sechs BOCKIS-Prozesse auf acht logischen CPUs. Rund **0,06 % Prozesslast bezogen auf die gesamte CPU-Kapazität**, **532–533 MiB privater Speicher**, **3.360 Handles**. Live-Taskleiste aus, Desktop-Mausmodus `desktop`, lokale Suche ein, kein individuelles Leistungsprofil. Diese Stichprobe enthält keine GPU-Werte oder externen Helfer. |
| Live-Taskleiste nach Aktivierung | Alle 1,2 Sekunden und pro aktivem Renderer eine Fensterliste und eine separate Vordergrund-Abfrage. Jede nutzt einen frischen PowerShell-Prozess. Rechnerisch bis zu **6.000 Starts pro Stunde und aktivem Panel**. |
| Live Grid mit künstlicher Belegung | 16 belegte Rechtecke. Bei 3840 × 2160 und Raster 16 ergeben sich **32.080 freie Zellen und 28.064 Startpunkte**. Sind die Startpunkte sichtbar, zeichnet der aktuelle Code bis zu 60.144 Rechtecke allein für diese zwei Ebenen pro Zeigerereignis, zusätzlich zu Raster und Zielrahmen. Das ist eine synthetische Zählung und keine gemessene Bildrate. |
| Zentrale Layout-Vorschau | Jedes `input` und `change` baut bei geometrischer Vorschau Vergleichsmodelle und SVG neu auf. Änderungen ohne Einfluss auf Geometrie können denselben Aufwand anstoßen. |
| Hintergrunddienste | CPU-Grundwerte werden jede Sekunde gelesen. Die statischen CPU- und Temperaturabfragen laufen in einem eigenen Zehn-Sekunden-Takt. Das Dock und der Hauptprozess haben separate Z-Order-Takte. Auch die lokale Dateisuche baut standardmäßig einen Index beim Start auf. |

Die Messung der laufenden Installation ist eine Momentaufnahme. Der [Dauerbetriebsbericht](./BOCKIS-1.2.10.0-Dauerbetrieb-Windows-11.md) enthält die frühere Startmessung und die Belastungsprobe des Dateiindex. Beide erfassen andere Betriebszustände.

## Umsetzungsplan

| Reihenfolge | Arbeitspaket | Abnahme |
| --- | --- | --- |
| 1 | Gemeinsames Schließen und Fokussieren von Panel-, Datei-, Snap- und Task-Dock-Menüs. Größenfelder mit getrennten übersetzbaren Textknoten reparieren. Menütitel, Reihenfolge häufiger Aktionen und Fehleranzeige vereinheitlichen. | Nach 100 Öffnen-und-Schließen-Zyklen keine globalen Menü-Listener übrig. Eine Aktion bleibt beim ersten Klick erreichbar. Escape führt den Fokus zum Auslöser zurück. Breite und Höhe lassen sich in DE, EN und zh-Hant eingeben und erneut laden. |
| 2 | Vorschauen nach Zweck beschriften. Container-Picker auf aktive Seite und echtes Element beziehen, ohne Runtime zu starten. Temporäre Theme-Vorschau im Hauptprozess beim Verlust des Besitzers zurücksetzen. | Auf jeder Picker-Seite passt der Vorschauinhalt zum Fokus oder zeigt einen eindeutigen Leerzustand. Hover und Abbruch speichern keinen Entwurf. Nach dem Ausfall des Eigentümerfensters kehren alle übrigen Monitore zur gespeicherten Darstellung zurück. |
| 3 | Messung und Telemetrie zentralisieren. Fensterliste und Vordergrund über einen gemeinsamen Windows-Helfer lesen. Teure Abfragen bündeln, bei fehlenden Verbrauchern pausieren und mit Zeitlimit beenden. Native Helfer, private Speicherwerte, GPU und Aufrufzahlen erfassen. | Kein neuer PowerShell-Prozess pro Live-Taskleisten-Zyklus. Eine gemeinsame Abfrage versorgt mehrere Monitore. Abschalten oder Minimieren stoppt die betreffende Abfrage. Fensterwechsel und Klicks auf die Windows-Taskleiste bleiben zuverlässig. |
| 4 | Live Grid auf einen Render-Aufruf pro Bild begrenzen und Raster sowie Belegung zwischenspeichern. Geometrievorschau bei relevanten Eingaben gesammelt aktualisieren. Statische Theme-Muster wiederverwenden. | Bei identischer 4K-Drag-Testfolge sinkt die Zahl vollständiger Neuzeichnungen. Vorgeschlagenes Ziel ist eine Zeichenzeit von höchstens 8 ms im 95. Perzentil für den interaktiven Teil. Position, Konflikte und Einrasten liefern dieselben gültigen Ziele. |
| 5 | Leerlaufarbeit weiter reduzieren. Z-Order-Dopplung abbauen, Animationen und unnötige Sensorintervalle an die aktive Ansicht koppeln. Dateiindex beim Bedarf oder im Leerlauf starten und größere Suchläufe aus dem Hauptprozess verlagern. | Vorher-/Nachher-Messung mit einem und zwei Monitoren, echter Suche, aktivierten Sensoren und sichtbaren oder minimierten Panels. Aktivieren eines Fensters, Mehrmonitorbetrieb und Standby-Rückkehr im selben Lauf prüfen. |

Die Abnahme läuft auf demselben Windows-System mit gleichem Layout. Startphase, ruhender Desktop, Live-Taskleiste, Vorschau-Drag und Spiele im Vollbild werden getrennt gemessen. Neben CPU, privatem Speicher und GPU werden Handle-Zahl, Prozessstarts, IPC-Aufrufe und die 95. Perzentile der Interaktionszeiten protokolliert. Ein anschließender mindestens 24-stündiger Lauf prüft die Entwicklung von Speicher und Handles.

## Ausgeführte Prüfungen

- `npm test` inklusive Sprachkatalog- und Tourprüfung. **679 bestanden, ein Test übersprungen, kein Fehler.**
- Isolierte Electron-Prüfung für wiederholtes Öffnen und Schließen, neue Menüaktionen, kompakte Menügröße, Lokalisierung, Größenfelder und Picker-Seitenwechsel. Die Reproduktionen zeigen Lücken, die die vorhandene Suite nicht abdeckt.
- Windows-Prozessmessung der laufenden Installation und synthetische Live-Grid-Zählung. Windows-Systemänderungen, ein Touch-Portal-Gerätetest und ein vollständiger Dauerlauf stehen für die Abnahme aus.
