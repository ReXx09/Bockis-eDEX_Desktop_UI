# Unified Settings 3.5 – Performance Manager

Basis: BOCKIS 1.2.8.1 – Unified Settings 3.4 (Preset-Gesamtvergleich). Die Anwendungsversion bleibt 1.2.8.1. Build-Skripte, Installer, GitHub Actions, Signierung und Touch Portal Connect 14 wurden nicht geändert.

## Bedienung

- Control Center → Performance Manager oder System & Sicherheit → Performance Manager. Die Einstellungen gelten für den Monitor, dessen Settings-Fenster geöffnet ist; bei einem anderen Monitor dessen Einstellungen über den Monitorwähler öffnen.
- Standard verwendet exakt die bisherigen Intervalle. Ausgewogen und Sparsam sind optionale Vorgaben; alle vier Parameter können einzeln geändert werden. Vor dem Speichern zeigt die Tabelle den aktuellen und den geplanten Wert an.
- **Leistungsprofil speichern** übernimmt nur diese Einstellungen, ohne das Arbeitslayout neu aufzubauen. Der allgemeine Settings-Speichern-Button bleibt getrennt. Ungespeicherte Profiländerungen können verworfen werden; beim Verlassen wird nachgefragt. Während der Profil-Speicherung wird das Verlassen blockiert.
- Die Ressourcen-Diagnose erfasst alle Electron-Prozesse der Anwendung (PID, Typ, CPU, Working Set in MiB). Die Summen sind keine eindeutige physische Speicherbelegung, da gemeinsame Speicherbereiche mehrfach gezählt werden können. Fehlende Messwerte werden als unbekannt ausgewiesen, nicht als Null. Erste CPU-Messwerte können Null sein. Native Hilfsprogramme und Touch Portal sind in den Summen nicht enthalten; ihre verfügbaren Statusinformationen werden separat angezeigt. Es werden weder Zugangstokens noch Helper-Pfade an die Seite übertragen. GPU-Prozessdaten sind keine GPU-Auslastungsmessung.
- Beim Aufrufen der Seite wird eine Momentaufnahme geladen. Manuelle Aktualisierung und optionale automatische Aktualisierung im 3-Sekunden-Abstand (nach Abschluss des vorherigen Aufrufs) sind möglich. Kein zusätzlicher Diagnosetimer, wenn die Seite geschlossen, verlassen, unsichtbar oder die Automatik ausgeschaltet ist. Kein neuer Hardware-Sensorabruf durch die Diagnose.

## Leistungsprofile

| Parameter | Standard | Ausgewogen | Sparsam |
|---|---:|---:|---:|
| Hardware-Sensoren des Renderers | 2 s | 4 s | 6 s |
| CPU/RAM-Telemetrie | 5 s | 10 s | 15 s |
| Netzwerkstatus / Systemstatus | 12 s | 24 s | 36 s |
| Netzwerkverkehr | 6 s | 12 s | 18 s |
| Hardware-Info | 30 s | 60 s | 90 s |
| Prozessliste | 15 s | 30 s | 45 s |
| Globus (Ziel-Obergrenze) | 5 FPS | 3 FPS | 2 FPS |
| Code-Regen (ungefähr) | 7 FPS | 5 FPS | 3 FPS |

Der Standard-Code-Regen behält seine bisherige 140-ms-Drosselung. Die tatsächliche Bildrate hängt vom Renderer ab. Globus-Verbindungsabfragen, manuelle Hardware-Abfragen, Touch Portal, Uhr, Dock-/Rahmenanimationen und andere spezialisierte Panel-Timer werden in dieser Ausbaustufe nicht verändert. Aktive Timer werden bei einer Profiländerung ersetzt, nicht dupliziert. Die Globus-/Regen-Schleifen lesen die neuen Grenzwerte ohne Neuinitialisierung. Profile bleiben unabhängig von der Preset- und Theme-Auswahl.

## Technik

- `src/renderer/performance-profile.js`: gemeinsamer validierter Profil- und Intervallvertrag für Main und Renderer.
- `lib/resource-status.js`: Projektion vorhandener Electron-Metriken und Hilfsdienst-Status in eine begrenzte Antwort.
- `main.js`, `preload.js`: zwei schmale, vertrauensgeprüfte IPC-Endpunkte. Profiländerungen werden serverseitig anhand des aufrufenden Monitorfensters zugeordnet. Allgemeines `save-settings` ignoriert eine mitgelieferte vollständige Profilkarte. Kein globaler Layout-Broadcast durch das Profil-Speichern.
- `lib/settings-store.js`: persistente, normalisierte `displayPerformanceProfiles`, pro Monitor-ID. Keine Änderungen am Preset-Snapshot-Vertrag.
- `src/edex-effects.js`: verwaltete bestehende Polling-Timer; dynamische Bildratenlimits.
- `src/renderer/performance-manager.js`, `src/renderer.js`, `src/organizer.css`, `src/index.html`: thematisierte Seite, Schnellzugriff, getrennte Entwurf-/Speicherlogik, tabellarische Intervalle und Prozessdaten.
- Übersetzungen: de, en, zh-Hant (1175 kanonische Schlüssel).

## Prüfungen

- `npm test`: 478 Tests, 476 bestanden, 0 fehlgeschlagen, 2 übersprungen; 5 zusätzliche Tests in `test/performance-manager.test.js`.
- Node-Tests: bisherige Defaults, ungültige Profilwerte, Persistenz je Monitor, unveränderte Layouts und Presets, begrenzte Metrikantwort, Timerwechsel ohne Duplikate, IPC-Vertragsprüfung.
- Chromium/Playwright unter Linux mit simuliertem IPC und Testmetriken: Prozessübersicht, Entwurf/Vergleich, Speichern und Speicherfehler, Verwerfen, Bestätigung, automatische Aktualisierung, Seitenwechsel, Beenden, schmaler Viewport. Keine Browserfehler im Test.
- Keine realen Windows-/Electron-Prozessmessungen, kein Windows-Installer-Build oder Multi-Monitor-Praxistest in dieser Umgebung. Daher keine gemessenen CPU-/RAM-Einsparungswerte und keine Zusicherung der tatsächlichen FPS. Test auf Windows: Standard-/Sparprofil auf verschiedenen Monitoren speichern, Neustart, Profiltrennung und Task-Manager-Werte prüfen.
