# BOCKIS 4.9.5 – Core Architecture & Maintainability / Source RC4

Basis: BOCKIS 1.2.13.0 / Unified Settings 4.9.4 RC3 (460 Dateien). Neue Version: 1.2.14.0 (npm 1.2.14), Settings 4.9.5. Keine neuen UI-Bedienelemente, keine HTML-/CSS-Änderung und keine neuen Abhängigkeiten.

## Befunde und Änderungen

| Bereich | Befund | Änderung |
| --- | --- | --- |
| Allgemeine Settings + Leistungsprofil | Globales Speichern schrieb zwei getrennte Zustände in dieselbe Datei. Ein Fehler im zweiten Schritt hinterließ eine Teilspeicherung. | Ein `save-settings`-IPC übergibt den Profilentwurf mit Ausgangswert. `saveSettings()` führt die Änderung mit der aktuellen Dateiversion zusammen und schreibt die allgemeine Konfiguration, das Display-Layout und das Profil durch genau eine atomare Dateiersetzung. |
| `lib/settings-profile-commit.js` | Profil-Entwürfe konnten andere inzwischen gespeicherte Profilwerte überschreiben. | Separates, testbares Modul zur strikten Prüfung aller vier Profilwerte, des Ausgangswerts und der erlaubten Kommandostruktur. Keine vom Renderer vorgegebene Monitor-ID; der Main-Prozess bindet den Auftrag an das absendende Monitorfenster. Profil-Map aus Renderer-Patch wird ignoriert. Keine Mischung mit Preset-Aktionen. Standalone-Profil-Speichern verwendet dieselbe Prüfung. |
| `src/renderer.js`, `src/renderer/performance-manager.js` | Teilfehler und Laufzeitfehler konnten zu widersprüchlichem Änderungsstatus führen. | Beide Entwürfe bleiben bei fehlgeschlagenem Commit offen. Bei Erfolg Profilentwurf bestätigen, keine zweite Profil-Speicherung. Vorbereitungsfehler der Geometrie in den bestehenden Rollback aufnehmen; Fehler bei nachgelagerter Anzeigeaktualisierung als Warnung über bereits gespeicherte Werte melden. |
| `lib/login-settings-transaction.js` | Windows-Autostart ist eine separate Systemoperation. | Bestehende kompensierende Transaktion bleibt erhalten und wird auch beim neuen gemeinsamen Commit benutzt. Simulierter Datenträgerfehler stellt vorherigen Autostart wieder her. |
| `lib/app-log.js`, `lib/log-tail.js` | Log-Abfrage las die gesamte Datei; fehlgeschlagene Rotation ließ weiteres Wachstum zu; nicht verfügbarer Log-Ordner konnte Start abbrechen. | Maximal 5 MiB Log-Ende lesen; beschädigte/abgeschnittene Zeilen ignorieren; höchstens 1.000 gültige Einträge zurückgeben. Ereignis-/Nachrichtentexte begrenzen, übergroße Details auslassen; Rotation vor dem Schreiben; bei Rotationsfehler keine weitere Vergrößerung durch BOCKIS. Log-Initialisierung bei nicht verfügbarem Ordner nicht fatal. |

## Nachweise

- `npm test`: 596 Tests, 594 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash-Login-Recovery, Dateisystem mit case-insensitive Namenskollisionen). Gegenüber RC3 zehn zusätzliche Tests; bisherige Teilcommit-Regression bewusst auf neuen Ein-Commit-Vertrag umgestellt.
- Neue Tests: ein atomarer Rename für kombinierte Settings; Fehler bei Rename (Datei unverändert, temporäre Datei entfernt); veralteter Profil-Ausgangswert; ungültige/breit gefasste Kommandos; Autostart-Rollback; IPC-Monitor-Scope/Preset-Konflikt; begrenzter Log-Read; nicht verfügbarer Log-Ordner; Geometrie-Vorbereitungsfehler; nachgelagerter Anzeige-Fehler.
- `python scripts/settings-central-browser-check.py`: 24 Untermenüs, ein identischer zentraler Container mit einem sichtbaren Inhalt, bestehende D-Pad/Farb-/Preset-/Connect-/Updateprüfungen, zusätzlich realer DOM-Speicherablauf mit simuliertem IPC-Fehler und erfolgreichem Retry beider Entwürfe; keine JavaScript-PageErrors. Kein natives Electron.
- 202 JavaScript-Dateien mit `node --check` geprüft (Node 22.16.0). 1.371 kanonische Übersetzungsschlüssel für de/en/zh-Hant; Panel-Tour-Manifest gültig.
- `npm ci --offline --dry-run --ignore-scripts --no-audit --no-fund`: erfolgreich, 287 Pakete; Lockfile-Abhängigkeitseinträge unverändert, nur Root-Version aktualisiert. Kein vollständiger Paketinstallations-/Native-Build.
- `npm audit --json --fetch-retries=0 --fetch-timeout=5000`: EAI_AGAIN für registry.npmjs.org. Keine aktuelle Advisory-Verifikation möglich.
- `npm run release:preflight`: blockiert durch fünf fehlende Core-Fonts und drei Lizenzdateien. Prüfung nicht deaktiviert; keine Fonts neu eingebracht.

## Bewusste Grenzen

- Atomare gemeinsame Dateiersetzung betrifft die allgemeine Settings-Datei einschließlich Display-Layout und Leistungsprofil. Sie ist keine ACID-Transaktion über Theme-Bibliothek, Registry, Windows-Autostart und weitere Manager. Theme-Speichern/Aktivieren bleibt bewusst explizit und getrennt. Kein persistentes Transaktionsjournal für Autostart bei hartem Stromausfall; nur kompensierender Rollback bei behandelten Fehlern.
- Profilkonflikte werden im Main-Prozess anhand der aktuell geladenen Datei erkannt; allgemeine Settings behalten die bestehende UI-Stale-Prüfung. Kein Schutzversprechen gegen externe Schreibprozesse oder vollständige OS-seitige Transaktion.
- Kein großflächiger Umbau von `main.js` oder `renderer.js`; nur gezielte Extraktion zweier Module und Anpassung der relevanten Aufrufstellen. Keine Entfernung alter Quelldateien. Die neue Logging-Grenze ist kein vollständiger Nachweis gegen sensible Daten in freien Log-Nachrichten. Bei nicht verfügbarer Protokollierung können Diagnosedaten fehlen.
- Die nativen Windows-/Electron-Freigabeprüfungen, Hardlink-/Dateisystem-Kompatibilität, CPU-/RAM-Langzeittest, Fonts, Installer-Build, Signierung und Online-Dependency-Audit bleiben offen. Kein Installer erstellt und kein Release veröffentlicht.

## Windows-Abnahme

Auf Windows zuerst `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`; danach `npm run release:verify` und `npm run release:checksums`. Vor einer Produktionsfreigabe den tatsächlichen Installer und die Signatur prüfen und unter Windows mit mehreren Monitoren, wechselnder DPI, echten Hardware-Helfern, Autostart, Fehler-/Wiederherstellungsfällen und Langzeitbetrieb testen. Test eines kombinierten Speichervorgangs bei gesperrter Settings-Datei, eines veralteten Profilentwurfs und eines normalen Upgrades auf einem Testsystem. Kein Produktionsrelease ohne diese Abnahme.
