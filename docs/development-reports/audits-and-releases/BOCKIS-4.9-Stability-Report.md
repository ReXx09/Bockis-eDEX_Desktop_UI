# BOCKIS 1.2.9.0 – Unified Settings 4.9 · Stability & Reliability

## Prüfgrundlage

Basis: `BOCKIS-1.2.8.1-Unified-Settings4.8-Clean-Settings-Komplett.zip`, SHA-256 `610f5c34d30550c58d368775459a16dc4048fa010944aa5944fa3a5ce232e40d`. Der ursprüngliche Repository-Audit ist als `BOCKIS-4.8-Repository-Audit.md` beigelegt. Seine Zeilenangaben beziehen sich auf 4.8, nicht auf den neuen Stand. Keine reale Benutzerdatei wurde verändert; Tests verwenden temporäre Testverzeichnisse bzw. simulierte Schnittstellen. Clean-Settings-Layout, CSS, sechs Kategorien und Standard-/Expertenmodus bleiben unverändert.

## Reparaturen und Regressionen

| Audit | Umsetzung | Relevante Pfade |
|---|---|---|
| F01 | Serialisierung von Import/Organisation/Undo; exklusive Dateikopie mit `COPYFILE_EXCL`, atomare Reservierung von Importordnern per `mkdir`, erneute Namenswahl bei Kollision; keine Überschreibung vorhandener Kopien. | `lib/organizer.js` |
| F02 | Leere Organisationspläne werden vor Anlage eines neuen Journals beendet. Vorheriges Undo bleibt bytegenau erhalten. | `lib/organizer.js` |
| F03 | Aktive Journale und unterbrochenes Undo werden erkannt; neue Organisation bis Recovery gesperrt. Journale vor Transfer und Restore synchronisiert, Dateiidentitäten gespeichert; ältere Journale werden weiter unterstützt. | `lib/organizer.js`, `main.js`, `src/renderer.js` |
| F04 | Kalenderdaten atomar via exklusiver temporärer Datei, fsync und Rename; letzte gültige Fassung als `.bak`. Defekte Originale bleiben unverändert, identische defekte Bytes zusätzlich gesichert; weitere Änderungen gesperrt. Renderer meldet Fehler und erhält offenen Eintrag. | `lib/calendar-store.js`, `src/renderer.js` |
| F05 | UUID statt Zeitstempel-ID. Doppelte bzw. fehlende Alt-IDs werden beim Laden dauerhaft und mit Sicherung migriert. | `lib/calendar-store.js` |
| F06 | Gemeinsame Normalisierung ausgewählter globaler Skalier-, Raster-, Deckkraft-, Icon- und Bool-Werte bei Laden/Speichern. Per-Monitor-Skalen separat geprüft; ungültige Rasterwerte in Monitorprofilen ignoriert. Keine Änderung der gültigen individuellen 0,72-Skalierung; alte globale 0,72-Migration bleibt erhalten. | `lib/settings-store.js`, `src/renderer/monitor-layout-settings.js` |
| F07 | Nur tatsächliche allgemeine Entwurfsänderungen führen zum Save-IPC. Unveränderte Einstellungen schließen ohne Persistenz, Broadcast oder Workspace-Neuaufbau. Bestehende Theme-/Leistungsabläufe bleiben erhalten. | `src/renderer.js` |
| F08 | Windows-Autostart vor Commit mit Rücklesen, Rollback bei fehlgeschlagenem Persistieren; Fehler und fehlgeschlagener Rollback werden gemeldet. Beide IPC-Einstiege verwenden die Transaktion. Startabgleich setzt gespeicherten Stand nur bei Abweichung. | `lib/login-settings-transaction.js`, `main.js` |
| F09 | Tray-Connect-Vorschau öffnet vorhandene Monitor-Settings auf `connect`; separate Fenstererzeugung aus PNG-Helper entfernt. Read-only-PNG-Leser bleibt erhalten. | `main.js`, `lib/connect-preview.js` |
| F10 | Core-Fonts werden auch im bereits vorhandenen Zustand gegen festgelegte Git-Blob-Hashes geprüft. Passende OFL-Familienlizenzen erforderlich; Downloadpfad repariert fehlende Dateien. Direkter Dist-Build führt Restore und Preflight aus. | `scripts/ensure-core-fonts.js`, `scripts/release-tools.js`, `package.json` |
| Version | npm 1.2.9, Windows/Anzeige/Build 1.2.9.0, Settings 4.9, Release-Tag v1.2.9.0. Lockfile-Wurzel und Release-Metadaten gemeinsam geprüft. Stabile Updateabfrage weist Pre-Releases und ungültige/überlaufende Versionsnummern ab. Keine Veröffentlichung vorgenommen. | `package.json`, `package-lock.json`, `lib/update-checker.js`, `scripts/release-tools.js` |

## Tatsächlich ausgeführte Prüfungen

- Linux, Node 22.16.0, npm 10.9.2; keine installierte native Windows-/Electron-Runtime im Projekt.
- `npm test`: 540 Tests, 538 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash/Login-Recovery des Windows-Desktops und case-insensitive Theme-Dateinamen). 20 zusätzliche Tests gegenüber 4.8; 2 bisherige Tests auf tatsächliche Einstellungsänderung statt implizitem No-op-Save angepasst.
- Neue Regressionen: `test/stability49.test.js` (18 Tests), unveränderte Settings als No-op in `test/settings-navigation-regression.test.js`, Core-Font-Lizenzprüfung in `test/core-fonts.test.js`. Die Stabilitätsdatei enthält Tests für konkurrierende Datei- und Ordnerimporte, externen Dateinamen-Konflikt, leeren Undo-Verlauf, zwei kontrollierte echte Node-Kindprozessabbrüche, Altjournal/konfliktbehaftete Pfade, Kalenderkorruption und Speicherfehler, UUIDs, Skalierung, Autostart-Commit/Rollback, Tray-Ziel und Versionsmetadaten. Die Gesamtzahl der neu registrierten Tests ist 20 (18 Stabilitätstests, 1 No-op, 1 Lizenztest).
- Alle 190 JavaScript-Dateien via `node --check` geprüft.
- Sprachprüfung: 1.371 kanonische Schlüssel, en/de/zh-Hant vollständig. Panel-Tour-Manifest gültig. Neue Fehlermeldungen für Recovery sind in Teilen deutsch; keine neue vollständige Übersetzungsrunde.
- `python scripts/settings-central-browser-check.py`: 24/24 Settings-Untermenüs im Expertenmodus, derselbe sichtbare Vorschaucontainer, keine JavaScript-Laufzeitfehler. D-Pad, Theme-Farbe, Windows-Simulation, Presets, Connect-PNG und Updateprüfung über Mocks getestet. Keine neue vollständige Windows- oder Mehrmonitor-Abnahme.
- `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund`: erfolgreich, 287 geplante Pakete; kein tatsächlicher Download oder native Kompilierung.
- Gesperrte Direktabhängigkeiten unverändert: Electron 44.9.1, electron-builder 26.18.0, @electron/rebuild 4.2.1, node-pty 1.1.0, @xterm/xterm 6.0.0, @xterm/addon-fit 0.11.0.
- Online-`npm audit`: fehlgeschlagen (`EAI_AGAIN registry.npmjs.org`), keine Aussage zur aktuellen Schwachstellenfreiheit möglich.
- `npm run fonts:core`: fehlgeschlagen (`EAI_AGAIN raw.githubusercontent.com`). Die fünf Original-TTFs und drei Familien-OFL-Lizenzdateien fehlen weiterhin. Kein Ersatzfont/Platzhalter eingebaut. Wiederherstellungsskript und pinning vorhanden; künstliche Testdaten nur in temporären Testordnern.
- `npm run release:preflight`: schlägt deshalb erwartungsgemäß fehl. Versionsmetadaten separat durch Regression getestet. Keine Installer-EXE gebaut oder signiert.

## Wiederherstellung im Betrieb

**Datei-Organizer:** Bei unterbrochener Organisation zeigt BOCKIS beim Start einen Hinweis. Im Desktop-Kontextmenü „Letzte Organisation zurücksetzen“ ausführen. Aktive Journale werden zuerst abgearbeitet; ein vorheriger abgeschlossener Undo-Verlauf bleibt erhalten. Wenn beide Pfade unterschiedliche Inhalte/Identitäten besitzen, kann eine manuelle Prüfung erforderlich sein; Journale nicht einfach löschen. Journal befindet sich im Electron-Benutzerdatenordner als `organizer-journal.json` bzw. `organizer-journal.json.*.active`. Bei Namenskonflikten in regulärem Undo werden separate Namen gewählt. Kein mehrstufiger Undo-Verlauf hinzugefügt.

**Kalender:** Bei beschädigten Daten BOCKIS beenden, `calendar-notes.json` und vorhandene `.corrupt-*`/`.bak`-Dateien separat sichern. Wenn `calendar-notes.json.bak` tatsächlich eine gültige letzte Fassung enthält, diese als `calendar-notes.json` wiederherstellen und BOCKIS neu starten. Ohne gültige Sicherung ist eine manuelle JSON-Reparatur erforderlich. Kein automatisches Überschreiben des beschädigten Originals.

**Build auf Windows:** Projekt entpacken; `Build-BOCKIS.bat` starten. Bei fehlenden Fonts den lizenzierten Download bestätigen. Alternativ `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`. Windows x64, .NET 8, Build-Werkzeuge und Internetzugang erforderlich. Der neue Installername verwendet 1.2.9.0. Für ein öffentliches Release die Signierung und die aktuelle Online-Abhängigkeitsprüfung nachholen.

## Grenzen und Entscheidungen

- Dateioperationen regulärer Dateien für Organisation/Undo verwenden Hardlinks auf demselben Dateisystem und anschließendes Unlink. Auf Dateisystemen ohne Hardlink-Unterstützung (z. B. FAT/exFAT) können sie sicher mit einem Fehler abbrechen; kein unsicherer Rename-Fallback. Windows/NTFS, Cloud-/Netzlaufwerke und ACL-Verhalten müssen nativ getestet werden.
- Verzeichnis-Renames sind innerhalb BOCKIS serialisiert und prüfen Ziele. Node bietet dafür kein portables atomar-exklusives Rename; konkurrierende externe Änderungen an Verzeichnisstrukturen bleiben ein Risiko. Importordner werden exklusiv angelegt. Unterbrochene reine Kopiervorgänge können eine Teilkopie hinterlassen, behalten aber die Quelle; Recovery betrifft die Organisations-/Undo-Journale aus dem Audit. Ältere Journale ohne Identitätsdaten sind nur pfadbasiert prüfbar. Kein Nachweis einer vollständigen Stromausfall- oder Dateisystemcrash-Sicherheit.
- Autostart und Settings werden mit Fehler-Rollback bzw. Startabgleich abgesichert, nicht atomar über Registry und Dateisystem hinweg. Die übergreifende Theme-/Performance-Speichertransaktion ist weiterhin nicht atomar.
- Keine neue Settings-Komplexität. Alte nicht aufrufbare Vorschau-Quelldateien bleiben als Altbestand erhalten; Tray-Connect-Erzeugung entfernt. Kein erzwungenes Signieren, keine Änderung der bisherigen manuellen Update-Installationsstrategie.
- Native Windows-Abnahme ausstehend: Registry/Autostart, Mehrmonitor/DPI, Hardware-Sensoren, Rainmeter, Windhawk, Taskbar/Dock/Embeds, Terminal, echter Installer, Crash-/Login-Recovery, Signierung und Deinstallation. Keine vollständige Sicherheits- oder Produktionsfreigabe.
