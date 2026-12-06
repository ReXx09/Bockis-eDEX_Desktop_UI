# BOCKIS 1.2.12.0 – Unified Settings 4.9.3 · Source Release Candidate 2

## Basis und Umfang

Ausgangspunkt: `BOCKIS-1.2.11.0-Unified-Settings4.9.2-RC1-Komplett.zip`. Gezielte Stabilisierungsphase: Speicherbegrenzung von Caches, Lebensdauer von Terminal-Ressourcen, Mehrmonitor- und DPI-Ereignisse. Keine neuen UI-Funktionen, keine zusätzlichen Settings-Menüs, keine neuen Abhängigkeiten und keine entfernten Projektdateien. Version bewusst auf 1.2.12.0 (npm 1.2.12, Settings 4.9.3) erhöht. Kein GitHub-Release erstellt.

## Befunde und Reparaturen

| Befund | Korrektur | Code |
|---|---|---|
| Dateisystem-Icon-Cache speicherte jeden Pfad dauerhaft, auch erfolglose Extraktionen. | LRU mit 512 Einträgen, geschätztem Zeichenspeicher von 16 MiB, 10 Minuten TTL für Treffer, 30 Sekunden für Fehlversuche. Laufende Antwort unabhängig von Verdrängung, auch bei mehr als 512 Pfaden. | `lib/bounded-cache.js`, `lib/system-icons.js` |
| Renderer-Taskleisten-Cache behielt jedes Prozess-Icon-Promise dauerhaft. | Maximal 128 Einträge pro Renderer; 10 Minuten TTL, Fehlversuche 30 Sekunden, Ergebnisse über 65.536 Zeichen nicht dauerhaft im Cache behalten. | `src/renderer.js` |
| Geolokalisierungs-Cache ohne Obergrenze und Ablauf; gleiche IP parallel mehrfach angefragt. | Maximal 512 Einträge, 1 Stunde TTL für Erfolg, 30 Sekunden für Misserfolg, maximal 24 gleichzeitige Lookups, gleiche IP nutzt denselben Promise. 2,5 Sekunden absolute Frist und maximal 64 KiB Antwortdaten; HTTP-Status und Koordinaten validieren, Fehler als unbekannt behandeln. | `lib/net-info.js` |
| Monitor-Metrikereignis konnte den Timer für eine ausstehende Topologieänderung ersetzen. | Gemeinsames Debouncing; ein ausstehendes Add/Remove behält Priorität vor Metrics. Reine Metrikänderungen benachrichtigen bestehende Renderer mit aktualisierter Geometrie. Settle-Timer werden ersetzt und bei Shutdown gelöscht. | `main.js` |
| Verzögerte native Z-Order-Antworten konnten alte Monitorgrenzen anwenden. | Fit-Generation pro Fenster und erneute Abfrage des aktuellen Displays nach dem Await. Keine Bounds-Änderung für entfernte Monitore oder veraltete Generationen. | `main.js` |
| Geschlossene Terminal-Panes behielten CWD, SSH-Modus, Browserstatus und Timer; verspätete Events konnten Einträge wieder anlegen. | Pane-spezifische Maps, Timer, Observer und Terminalinstanz freigeben; Events und Erstellungsantworten für entfernte Pane-IDs ignorieren. | `src/renderer.js` |
| Bei Terminal-Neubindung wurden Resize-Listener und Handler für persistierende Layout-/Add-Controls erneut registriert; alter DOM wurde festgehalten. | Ein Resize-Listener mit aktueller DOM-Suche; einmalige IPC-Listener, ersetzbare onclick/onchange-Handler. Terminal-View-Instanzen und Dateibrowser-Timer beim Workspace-Neuaufbau auflösen; laufende Terminal-Sitzungen bleiben erhalten. | `src/renderer.js` |
| Langsame Dateibrowser-Antworten wurden durch neue Polls desselben Pfads überholt; ältere Fehler konnten neuere Ergebnisse überschreiben. | Identische laufende Anfragen pro Pane nicht wiederholen; Request-Identität, offene Ansicht und verbundene DOM-Pane vor Rendering prüfen. Polling beim Schließen der Dateiansicht stoppen. | `src/renderer.js` |

## Tatsächlich ausgeführte Prüfungen

Linux, Node 22.16.0, npm 10.9.2. Keine native Windows- oder Electron-Abnahme.

- `npm test`: 571 Tests, 569 bestanden, 0 Fehler, 2 übersprungen (plattformabhängig). Zehn neue Tests in `test/release-candidate493.test.js`; Versionsassertionen in `test/stability49.test.js` angepasst. Zwei fehlerhafte VM-Fixtures (fehlende CPU-Metrikfunktion und Timer-Stubs) während der Entwicklung korrigiert, vollständige Testsuite danach erfolgreich wiederholt.
- Neue Regressionen: 100.000 Cache-Schreibvorgänge (Entry-/Weight-Limit, LRU und TTL), 600er Icon-Batch (alle Ergebnisse trotz 512er Cache), Geo-IP Singleflight/Parallelität/Koordinaten, Geo-IP Timeout/überlange Antwort, Display-Metrik-/Topologieereignisse, verspätete Pin-Antworten, Pane-Cleanup, Dateibrowser-Anfrage/Fehler-Rennen, 100 Terminal-Rebinds, 150 Taskleisten-Icons (128er Cache). Cache-Stresstests sind funktionale Bounds-Tests, keine Prozess-RAM-Messung.
- `node --check`: alle 196 JavaScript-Dateien bestanden.
- `npm run i18n:check` und `npm run panel-tour:check`: 1371 kanonische Übersetzungsschlüssel vollständig (en/de/zh-Hant), Tour-Manifest gültig.
- `python scripts/settings-central-browser-check.py`: 24/24 Experten-Untermenüs, zentraler Vorschaucontainer, keine JavaScript-Laufzeitfehler. Theme Studio, D-Pad, Windows-Simulation, Presets, Connect und Updateprüfung über simulierte Schnittstellen geprüft. Dieser Test prüft die Settings, nicht die tatsächlichen Terminal-/Monitorprozesse.
- `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund`: erfolgreich, 287 geplante Pakete; kein tatsächlicher Download oder native Kompilierung.
- `npm audit --fetch-retries=0 --fetch-timeout=5000 --json`: fehlgeschlagen (EAI_AGAIN registry.npmjs.org). Aktuelle Schwachstellenprüfung nicht möglich.
- `npm run release:preflight`: blockiert wegen fünf fehlender Originalschriftarten und drei fehlender Familien-Lizenzdateien. Kein Downloadversuch der Fonts in diesem Lauf; auf Windows `npm run fonts:core` ausführen. Keine Ersatzfonts, keine Umgehung der Prüfsummen.

## Grenzen und Entscheidungen

- Die Cache-Gewichtsgrenze schätzt UTF-16-Zeichenspeicher, nicht den tatsächlichen Prozess-RAM; Objekt-, Promise-, DOM- und Antwortspeicher sowie temporäre Extraktionsergebnisse sind nicht enthalten. TTL wird beim Zugriff ausgewertet, nicht per zusätzlichem Hintergrundtimer. Sehr große Batches können weiterhin vorübergehend mehr Speicher beanspruchen. Das Caching beeinflusst die Aktualisierungsfrequenz von Icons/Geo-Daten. Limits sind konservative Implementierungsentscheidungen, keine gemessenen optimalen Windows-Werte.
- Geo-IP-Tests nutzen simulierte HTTPS-Antworten, keine Live-Netzwerkabfragen. Begrenzung gilt nur für Geo-IP, nicht für sämtliche Netzwerk-/Wetter- und PowerShell-Funktionen. Bereits laufende IPC-Dateibrowser-Anfragen können nicht abgebrochen werden; verspätete Resultate werden verworfen. Ein aktiv geänderter Pfad darf einen neuen Request starten.
- Mehrmonitor- und Terminal-Tests verwenden simulierte Native-/IPC-/DOM-Schnittstellen. Kein realer DPI-Wechsel, kein Monitor-Hotplug, kein ConPTY-/SSH-Langzeittest, keine tatsächliche RAM-/CPU-/Startzeitmessung. Keine Behauptung vollständiger Leckfreiheit oder bestimmter Einsparungen.
- Keine veralteten Implementierungsdateien entfernt, keine Abhängigkeiten aktualisiert, keine Settings-HTML/CSS-Änderung. Die offene Hardlink-Kompatibilität, externe Verzeichnisänderungen, managerübergreifend nicht atomare Settings-Speicherung, fehlende Code-Signierung und Update-Signaturprüfung bleiben bestehen. Alle aus RC1 bekannten Windows-Abnahmepunkte bleiben offen.
- RC2 ist ein vollständiges Quellprojekt, kein veröffentlichter Release oder signierter Installer. Vorgesehener Release-Tag `v1.2.12.0`.

## Native Windows-Abnahme – noch auszuführen

Die umfassende Abnahme aus `BOCKIS-4.9.2-RC1-Report.md` bleibt verbindlich. Ergänzend unter einem Testprofil:

1. Fonts laden (`npm run fonts:core`); `npm run release:preflight`, `npm ci`, `npm audit`, `npm test`; erst nach erfolgreicher Prüfung `npm run dist -- --publish never`, `npm run release:verify`, `npm run release:checksums`. Signierung separat prüfen. Kein produktiver Release bei offenen Blockern.
2. RC1 und RC2 unter identischen Windows-Bedingungen testen: gleicher Monitoraufbau, gleiche Layout-/Theme-/Leistungsprofile. Je zehn Starts/Beendigungen protokollieren und mindestens 60 Minuten Leerlauf. Prozessliste, CPU, Working Set/Private Bytes und Handle-Anzahl aller BOCKIS-Prozesse/Helper bei Minute 0, 5, 15, 30 und 60 erfassen. Werte nicht als realen Vergleich darstellen, bis beide Versionen gemessen sind.
3. Während des Betriebs Terminal-Panes wiederholt hinzufügen/entfernen, Dateiansicht öffnen/schließen, bei laufender Ordnerabfrage Pfad wechseln, SSH-/Shell-Modus wechseln. Dateiliste, Terminalausgabe und Resize prüfen. Danach keine unbeabsichtigten Terminal-Helper oder wachsende Anzahl von Listenern/Timer beobachten.
4. Zwei Monitore mit verschiedenen DPI-Werten: Hotplug, Auflösungs-/Skalierungsänderungen und Primärmonitor-Wechsel in schneller Folge. Fenster müssen den aktuellen Displays zugeordnet bleiben; Live-Vorschau und Monitorinformationen müssen aktuelle physische Abmessungen zeigen.
5. Ordner mit vielen unterschiedlichen Datei-/Iconpfaden öffnen; Taskleistenfenster variieren und wieder schließen. Cache-Aufwärmphase, Speicherverlauf und Icon-Aktualisierung beobachten. Nach langer Nutzung dürfen veraltete Icons nicht dauerhaft sichtbar bleiben. Geo-IP nur bei bewusst aktivierter Netzwerkfunktion prüfen; Fehler/Timeout dürfen UI nicht blockieren.
6. Alle bisherigen Fehlerfälle aus 4.9 bis RC1 erneut auf Windows abnehmen. Insbesondere Datei-Recovery auf NTFS, FAT/exFAT und Netzlaufwerken, Kalendersicherung, Autostart, Desktop-Wiederherstellung, Windows-/Windhawk-/Rainmeter-Integration und Update-Installationsablauf. Keine Veröffentlichung vor dokumentierter nativer Abnahme.
