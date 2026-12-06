# BOCKIS 1.2.8.1 – Unified Settings 4.3

## Ziel und Architektur

Ein einziger Vorschaucontainer pro geöffnetem Einstellungsdialog. Der Container bleibt beim Menüwechsel erhalten; genau ein Inhaltsbereich ist aktiv. Layout, Theme Studio, Windows-Simulation, Presets, Connect und Ressourcenstatus werden dort eingebettet. Menüs ohne sinnvolle grafische Vorschau zeigen einen neutralen Hinweis. Die Großansicht vergrößert denselben Container. Breite und Höhe beziehen sich auf die zentrale Vorschau. Die bisherige externe Settings-Vorschau ist nicht mehr über IPC/Preload erreichbar. Alte Implementierungsdateien und deren Tests bleiben als inaktiver Altbestand erhalten. Der eigenständige Theme-Editor außerhalb der Settings bleibt erhalten. Explizite, zeitlich begrenzte Tests auf dem echten Desktop bleiben bewusst möglich; sie sind keine zusätzlichen Settings-Vorschaufenster.

## Menüprüfung

Alle folgenden 24 Untermenüs wurden im Chromium-Browser mit den tatsächlichen Renderer-Funktionen, CSS und deutscher Sprachdatei geöffnet. Geprüft wurden eindeutige aktive Navigation, sichtbarer Detailbereich, Identität des zentralen Vorschaucontainers, genau ein sichtbarer Inhaltsbereich und JavaScript-Laufzeitfehler. Die Electron-/Windows-Schnittstellen sind im Browser simuliert.

| Menü-ID | Zentrale Ansicht | Zusätzlich geprüft |
|---|---|---|
| overview | Geometrie | vorhandene Layout-Modelltests |
| language | Hinweis | Navigation, deutsche Sprachdatei geladen |
| interface | Hinweis | Navigation |
| startup | Hinweis | Updateprüfung mit simuliertem Ergebnis |
| display-info | Geometrie | Navigation, Layout-Modelltests |
| layout | Geometrie | Layout-Modelltests |
| scale-zone | Geometrie | D-Pad-Klick ändert Entwurfswert |
| edge-zone | Geometrie | Navigation, Zonen-Modelltests |
| grid | Geometrie | Raster-Modelltests |
| live-grid | Geometrie | Layout-Modelltests |
| panels | Geometrie | Navigation, Layout-Modelltests |
| dock | Geometrie | Layout-Modelltests |
| presets | Preset-Vergleich | Auswahl und Vergleich inline ohne Dialog |
| background | Geometrie | Navigation; keine fotorealistische Hintergrundsimulation |
| theme-library | Theme | Navigation, Theme geladen |
| studio-colors | Theme | Akzentänderung im Vorschau-Sample |
| studio-panels | Theme | Navigation, Panel-Vorschau |
| connect | PNG | simulierte PNG-Anzeige und Ausblenden beim Wechsel |
| extensions | Hinweis | Navigation |
| windows-style | Windows-Simulation | Anzeige der Simulation |
| performance | Ressourcenstatus | Navigation, simulierte Statusschnittstelle |
| windows-sync | Hinweis | Navigation, Zugang zum Windows-Farbmanager |
| profiles | Hinweis | Navigation |
| tours | Hinweis | Navigation |

## Korrekturen

- Theme-Studio-Initialisierung überschreibt nicht mehr den gewählten Unterpunkt.
- Wechsel zurück zu Connect während einer laufenden Anfrage berücksichtigt erneuten Eintritt.
- Preset-Vergleich wird im zentralen Container statt in einem eigenen Dialog angezeigt.
- Windows-Manager-Link in der Simulation öffnet/scrollt zum entsprechenden Einstellungsabschnitt.
- Explizite deaktivierte Windows-Dark-Mode-Werte werden als solche übernommen.
- Fehler bei Updateprüfung und Hintergrundauswahl werden abgefangen.
- Entfernte externe Settings-Preview-IPC-Aufrufe; zentrale Moduszuordnung mit Regressionstests abgesichert.

## Tests und Grenzen

`npm test`: 505 Tests, 503 bestanden, 0 fehlgeschlagen, 2 übersprungen.
`python scripts/settings-central-browser-check.py`: 24 Untermenüs, keine unbehandelten JavaScript-Fehler im geprüften Ablauf. Erfordert Python Playwright und Chromium (optional CHROMIUM_PATH, BOCKIS_SCREENSHOT).

Keine echte Windows-/Electron-Sitzung, keine tatsächlichen Registry-Änderungen, echten Update-Downloads, Rainmeter-/Windhawk-Installationen, Hardware-Sensoren oder Mehrmonitor-Hardware geprüft. Die Prüfung deckt nicht jeden möglichen Button und jede Kombination ab. Der unveränderte native Funktionsumfang muss unter Windows abgenommen werden. Anwendungsversion 1.2.8.1 bleibt bestehen. Kein neues Speicherformat.
