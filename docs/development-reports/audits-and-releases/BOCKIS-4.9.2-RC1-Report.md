# BOCKIS 1.2.11.0 – Unified Settings 4.9.2 · Source Release Candidate 1

## Basis und Umfang

Ausgangspunkt ist das vollständige Archiv `BOCKIS-1.2.10.0-Unified-Settings4.9.1-Reliability-Hotfix-Komplett.zip`. Schwerpunkt ist die Laufzeitstabilität, insbesondere Shutdown, Hintergrundabfragen und native Hilfsprozesse. Keine neuen Menüs, keine Änderungen an Settings-HTML/CSS, keine zusätzliche Vorschau und keine neuen Abhängigkeiten. Alle 450 ursprünglichen Projektdateien bleiben erhalten. Versionskennung bewusst auf 1.2.11.0 (npm 1.2.11, Settings 4.9.2) erhöht. Kein GitHub-Release erstellt.

## Befunde und Reparaturen

| Befund | Korrektur | Code |
|---|---|---|
| Ein zweites before-quit während asynchroner Wiederherstellung konnte das Beenden vorzeitig freigeben. | Wiederholtes Quit bleibt bis Abschluss der einmaligen Cleanup-Sequenz gesperrt. Shutdown wartet auf laufende Starttransaktionen. | main.js, lib/shutdown-gate.js |
| Z-Order-Keepalive blieb beim Shutdown aktiv; Fokusereignisse konnten Re-Pin-Bursts mehrfach planen. | Keepalive und Start-Timer werden beendet, laufende Keepalive-Runden überlappen nicht, Fokus-Bursts ersetzen alte Timer. Neue Re-Pins während Shutdown werden unterdrückt. | main.js |
| Monitorsynchronisierung konnte wiederholte ready-to-show-Listener und Fallback-Timer für dasselbe Fenster anlegen. | Ein Ready-Listener im Erzeugungspfad und höchstens ein ausstehender Sichtbarkeits-Fallback pro Fenster. | main.js |
| Terminal-Prozesse blieben bei geschlossenem/abgestürztem Monitorfenster unter Umständen aktiv; verspätete Daten/Exit-Ereignisse einer ersetzten Sitzung beeinflussten die neue Sitzung. | Terminal-Sitzungen nach Fenster-ID beenden; veraltete Sitzungsereignisse verwerfen; offene Remote-Listing-Anfragen bei Exit auflösen; WeakSet statt dauerhafter starker Referenz auf gestoppte Sitzungen. | main.js |
| Z-Order-Daemon ohne Spawn-Error-Handler; alte Exit-Ereignisse konnten neue Requests auflösen; err-Antworten wurden als erfolgreich gewertet. | Fehlerbehandlung mit Prozesszuordnung der ausstehenden Requests, korrekte negative Antworten, stderr wird konsumiert, kein Neustart nach Shutdown. | lib/win32-zorder.js |
| OLE-Daemon konnte vor ready aussteigen und den Start-Promise unaufgelöst lassen; Startup-Prozess war beim Shutdown nicht immer erreichbar. | Ereignisgesteuerte Ready-Erkennung statt 50-ms-Polling, frühzeitige Prozesszuordnung, Startabbruch/Timeout/Exit behandeln, alte Pending-Requests getrennt halten. | lib/win32-file-drag.js |
| Wartende Hardware-Scans konnten nach Stop den Helper erneut anfordern. | Idempotenter endgültiger Stop, aktive und wartende Requests ablehnen, veraltete Helper-Antworten ignorieren. | lib/hardware-monitor.js |
| Connect-Start/Stop konnten sich mit dem Programmende überschneiden. | Stop wartet auf laufenden Aktivierungsvorgang, danach Bridge schließen; keine weitere Aktivierung nach Stop. Konfigurierte Aktivierung bleibt für nächsten Programmstart erhalten. | lib/connect-manager.js |
| Langsame Taskleisten-, Log- und Autostart-Abfragen konnten überlappen. | Taskleistenabfragen ohne Überlappung pro Renderer, Log/Autostart ohne Überlappung pro Panel-Instanz; alte Antworten nach Timerwechsel/DOM-Ablösung ignorieren. | src/renderer.js |
| Dateiindex konnte nach Shutdown weiterlaufen; Wildcard-RegExp wurde für jeden Trefferkandidaten erneut erzeugt. | Indexgeneration invalidieren und Daten freigeben; zukünftige Indexaufträge unterdrücken, Wildcard-Matcher einmal pro Suche erstellen, periodisch pro Anzahl besuchter Verzeichnisse an Event Loop abgeben. | lib/file-search.js |

## Tatsächlich ausgeführte Prüfungen

- Linux, Node 22.16.0, npm 10.9.2. `npm test`: 561 Tests, 559 bestanden, 0 Fehler, 2 übersprungen (plattformabhängig). 11 neue Tests in `test/release-candidate492.test.js`. Zwei Versionsassertionen in `test/stability49.test.js` auf die neue Version angepasst. Keine Abschwächung der Anforderungen. Ein Zwischenlauf mit drei fehlerhaften VM-Fixtures wegen der Position des neuen Imports wurde korrigiert, die vollständige Suite danach erneut erfolgreich ausgeführt.
- Neue Regressionen: doppelte Quit-Ereignisse, Cleanup-Fehler, Hardware-Stop während aktiver/queued Anfrage, Connect-Stop während Aktivierung, Z-Order-Spawn-Fehler und veraltete Exit-Ereignisse, Z-Order-err-Antworten, OLE-Exit/Abbruch während Warmup, Indexabbruch/Wildcard-Suche, Taskleisten-Polling, Terminal-Sitzungswechsel/Fensterverlust, Log-/Autostart-Abfragen.
- 194 JavaScript-Dateien mit `node --check`: alle syntaktisch gültig.
- Sprachprüfung: 1.371 kanonische Schlüssel in en/de/zh-Hant vollständig; Panel-Tour-Manifest gültig.
- `python scripts/settings-central-browser-check.py`: 24/24 Experten-Untermenüs, ein zentraler Vorschaucontainer; keine JavaScript-Laufzeitfehler. Theme-Farbe, D-Pad, Windows-Simulation, Presets, Connect und Updateprüfung über simulierte Schnittstellen geprüft.
- `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund`: erfolgreich, 287 geplante Pakete; kein tatsächlicher Download oder native Kompilierung.
- `npm audit --fetch-retries=0 --fetch-timeout=5000 --json`: fehlgeschlagen (EAI_AGAIN registry.npmjs.org). Aktuelle Schwachstellenprüfung nicht möglich.
- `npm run release:preflight`: blockiert unverändert wegen fünf fehlender Originalschriftarten und drei Familien-Lizenzdateien. Keine Ersatzfonts, keine Umgehung der Prüfsummen. Kein neuer Downloadversuch der Schriftarten in diesem Lauf; auf Windows `npm run fonts:core` verwenden.

## Grenzen und Entscheidungen

- Windows-Hilfsprozesse und Electron-Lifecycle in den neuen Tests sind simuliert. Kein nativer Mehrmonitor-, DPI-, PowerShell-, ConPTY-, OLE-Drag-, Registry-, Windhawk-, Rainmeter- oder Hardware-Test in dieser Linux-Umgebung.
- Keine reale CPU-/RAM- oder Startzeitmessung, kein Langzeitprofiling. Die Änderungen begrenzen konkrete Parallelität und Ressourcenlebensdauer, belegen jedoch keine bestimmte Prozent-Einsparung und keine vollständige Leckfreiheit.
- Bereits laufende Dateisystem- oder IPC-Aufrufe werden nicht zwangsweise abgebrochen. Die Indexgeneration verhindert neue Weiterverarbeitung; ein bereits gestartetes I/O kann bis zum Timeout bestehen bleiben. Log/Autostart-Guards gelten pro gebundener Panel-Instanz, nicht als globale IPC-Warteschlange über alle Fenster. Terminal-Kill wird angefordert; kein Nachweis nativer Prozessbeendigung für alle Kindprozesse.
- Der Shutdown wartet auf bestehende Start-/Wiederherstellungsarbeiten, statt diese gewaltsam zu überspringen; bei langsamen externen Windows-Aufrufen kann das Beenden entsprechend länger dauern. Harte Prozessabbrüche bleiben von der bestehenden Login-Recovery abhängig.
- Die Hardlink-Anforderung der Dateioperationen, das Restrisiko externer Verzeichnisänderungen, managerübergreifend nicht atomare Settings-Speicherung und fehlende Code-Signierung aus 4.9.1 bleiben offen. Keine Altimplementierungen oder Projektdateien entfernt, um die Laufzeitstabilisierung nicht mit einem Refactoring zu vermischen.
- Anwendungsversion 1.2.11.0 und vorgesehener Release-Tag v1.2.11.0; noch kein veröffentlichter Release oder signierter Installer.

## Native Windows-Abnahme vor Veröffentlichung (nicht ausgeführt)

1. Testbenutzerprofil/VM mit gesicherten BOCKIS-Daten verwenden. Originalfonts mit `npm run fonts:core` laden, `npm run release:preflight`, `npm ci`, `npm audit`, `npm test` ausführen. Anschließend `npm run dist -- --publish never`, `npm run release:verify` und `npm run release:checksums`. Signierung separat bewerten.
2. Start/Beenden mindestens zehnmal wiederholen; auch mehrfaches Beenden während laufendem Start, aktivem Connect und Hardware-Abfrage. Desktop-Symbole, Hintergrund, Windhawk-Status und Recovery-Login prüfen. Nur Testprofil für absichtliche Absturztests.
3. Zweiten Monitor verbinden, Fenster wechseln und Monitor trennen; Terminal-Sitzungen öffnen, ersetzen und schließen, SSH-Dateiliste während Exit prüfen. Taskleisten-/Dock-Fokus und OLE-Datei-Drag nach dem Wechsel testen.
4. 30–60 Minuten Leerlauf sowie wiederholte Layout-/Theme-Wechsel: CPU, RAM/Working Set, Prozesszahl (Electron, PowerShell, Hardware-Monitor, ConPTY) zu festen Zeitpunkten dokumentieren. Mit 4.9.1 unter identischer Konfiguration vergleichen. Nach Quit dürfen keine BOCKIS-eigenen Helper ungewollt verbleiben. Keine pauschale Einsparung vor Messung angeben.
5. Native Tests aus dem Bericht 4.9.1 zu Dateien, Kalender, Autostart, Update, Mehrmonitor, Registry, Rainmeter, Windhawk, Hardlinks und Installer wiederholen. Keine Veröffentlichung bis Build-Blocker und Windows-Abnahme erledigt sind.
