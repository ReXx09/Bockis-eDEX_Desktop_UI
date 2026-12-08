# Repository-Audit und Stabilitätsberichte 4.8 bis 4.9.5

Die Berichte beziehen sich auf die damaligen Entwicklungspakete. Zeilenangaben, Abnahmegrenzen und interne Buildnummern gehören zum jeweiligen Abschnitt. Die öffentlichen Versionen stehen im [CHANGELOG](../../../CHANGELOG.md).

| Stand | Thema |
| --- | --- |
| [Reparaturen 1.2.8.1](#reparaturen-1281) | Frühe Reparaturen an Paneltransfer, Theme Studio und Build |
| [Audit 4.8](#audit-48) | Repository-Audit mit ursprünglichen Befunden |
| [Stabilisierung 4.9](#stabilisierung-49) | Dateiorganizer, Kalender und Wiederherstellung |
| [Reliability 4.9.1](#reliability-491) | Zuverlässigkeit und Desktop-Wiederherstellung |
| [RC1 4.9.2](#rc1-492) | Laufzeit, Shutdown und native Helfer |
| [RC2 4.9.3](#rc2-493) | Caches, Terminal, Monitore und DPI |
| [Core Security 4.9.4](#core-security-494) | Sicherheitskorrekturen und Freigabegrenzen |
| [Core Architecture 4.9.5](#core-architecture-495) | Transaktionen und Architektur |
| [Windows-Dateivorschau 4.9.5](#windows-dateivorschau-495) | Windows-Dateivorschau und Installer-Build |
| [Herausgeber 4.9.5](#herausgeber-495) | Herausgeber, Paketgröße und Messanleitung |

## Reparaturen 1.2.8.1

### Reparaturstand 1.2.8.1

- Paneltransfer: Wiederherstellung vor Fensterstart, source-committed berücksichtigt, unklare Zustände erhalten; Journaländerungen bei Schreibfehler zurückgesetzt. Empfangsbestätigung und Timeout behandeln Journalfehler ohne unkontrollierten Ausnahmeabbruch.
- Theme Studio: aktualisierte Regressionstests; defekte Backups blockieren die Liste nicht; Protokollfehler nach erfolgreicher Änderung führen nicht zu einer falschen Fehlermeldung.
- Sicherheit: IPC-Hauptframe-Prüfung, Navigation gesperrt, Pfadprüfung für externe Alias-Pfade verschärft.
- Build: automatische Testerkennung, Electron-Skriptfreigabe korrigiert; vorhandener lokaler Build und GitHub-Workflow unverändert.
- Prüfung: Node.js 22.16.0 unter Linux, 325 Tests (323 bestanden, 2 übersprungen, 0 fehlgeschlagen), Release-Preflight und JS-Syntaxprüfung. Keine echte Windows-Ausführung, kein Installer-Build und kein Online-Abhängigkeitsaudit.
- Windows: Build-BOCKIS.bat aus dem entpackten Projekt starten. Alternativ npm ci, npm test, npm run dist -- --publish never; anschließend npm run release:verify und npm run release:checksums. GitHub Actions ist nicht erforderlich.
- Versionsnummer absichtlich unverändert; vor einem neuen öffentlichen Release separat erhöhen.

## Audit 4.8

### BOCKIS 1.2.8.1 – Repository-Audit / Unified Settings 4.8

#### Prüfgrundlage und Grenzen
Archiv: `BOCKIS-1.2.8.1-Unified-Settings4.8-Clean-Settings-Komplett.zip`
SHA-256: `610f5c34d30550c58d368775459a16dc4048fa010944aa5944fa3a5ce232e40d`

Unveränderte Archivkopie in temporärem Verzeichnis. Keine Änderungen am ausgelieferten Projekt, keine Eingriffe in reale Benutzerdateien. Repositoryweite automatisierte Prüfung, gezielte statische Analyse der Hauptprozesse, Settings, Dateioperationen, Speicherpfade, IPC, Connect, Build und Recovery. Keine vollständige manuelle Zeilenprüfung aller Dateien. Umgebung: Linux, Node 22.16.0, npm 10.9.2, Chromium mit simuliertem Electron-Bridge-API. Native Windows-/Electron-/Registry-/Hardware-/Installer-Abnahme nicht möglich. Kein .NET SDK und keine installierten Projektabhängigkeiten im Archiv. Keine belastbare aktuelle Online-CVE-Prüfung: Offline-npm-audit lieferte null Treffer, ist aber keine Entwarnung.

#### Erneut ausgeführte Prüfungen
- ZIP: `unzip -t` erfolgreich; 443 Dateien nach Extraktion.
- `npm test`: 520 Tests, 518 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash/Login-Recovery, Dateisystem mit case-insensitive Theme-Namen). 72 `*.test.js` Dateien.
- `node --check`: alle 188 JavaScript-Dateien erfolgreich.
- `npm run i18n:check`: 1371 kanonische englische Schlüssel, en/de/zh-Hant vollständig.
- `npm run panel-tour:check`: erfolgreich.
- `python scripts/settings-central-browser-check.py`: 24 Untermenüs, ein identischer sichtbarer Settings-Vorschaucontainer; keine pageerror-Meldung; Farbänderung, D-Pad, Windows-Simulation, Preset-Vergleich, Connect und Updateprüfung über Mocks. Das Skript schaltet den Expertenmodus ein; keine neue vollständige Standardmodus-Abnahme in diesem Audit.
- `npm run release:preflight`: fehlgeschlagen (fünf fehlende Fonts). Das offizielle Fonts-Restore-Skript und die CI-Vorstufe sind vorhanden.

#### Befunde (Pfade und Zeilen beziehen sich auf das Originalarchiv)

##### F01 Hoch – Kollision bei parallelen Importen
`lib/organizer.js:16–24,329–349`; `main.js:2937–2942`.
`uniqueDest()` prüft nur Existenz, reserviert keinen Namen; `copyFile` ohne `COPYFILE_EXCL`. Zwei parallele Importe gleichnamiger Dateien in denselben Zielordner melden Erfolg für denselben Pfad. In fünf temporären Testdurchläufen entstand jeweils nur eine Zieldatei. Originalquellen bleiben beim Import bestehen, die Zielkopie einer Quelle wird aber überschrieben. Abhilfe: atomare exklusive Zielerstellung, Wiederholung bei EEXIST, Serialisierung pro Ziel; analoge Prüfung für Verzeichnisse und Organisation/Rückgängig. Regression: zwei unterschiedliche Inhalte bleiben erhalten, zwei unterschiedliche Zielpfade, auch auf Windows.

##### F02 Hoch – Leere Organisation vernichtet vorherigen Undo-Verlauf
`lib/organizer.js:233–268,287–327`. Erst `example.txt` organisieren, danach dasselbe leere Verzeichnis erneut organisieren: erster Vorgang 1 Datei, zweiter 0, anschließend Undo 0; Originalpfad fehlt weiterhin. Die Datei selbst bleibt im Archivordner. Ursache: leeres Journal ersetzt das frühere gültige Journal. Abhilfe: leere Pläne vor Journalerstellung abbrechen; Regression für 0 Dateien und Fehlerfälle.

##### F03 Hoch – Crash-Recovery für Datei-Organizer unvollständig
`lib/organizer.js:245–279,287–327`; `main.js:123–125,2926–2935`. Ausführung legt temporäres `.active`-Journal an; normales Undo kennt nur festen Journalpfad. Simuliertes verwaistes `.active`-Journal wird ignoriert (`undone:0`). Ein echter Prozessabsturz auf Windows wurde nicht ausgeführt. Abhilfe: aktive Journale beim Start prüfen, eindeutige Recovery anbieten; konfliktbehaftete Pfade nie automatisch überschreiben. Journal und Datenbewegung konsistent gestalten; parallele Vorgänge serialisieren.

##### F04 Hoch – Beschädigte Kalenderdaten still überschrieben
`lib/calendar-store.js:8–22,24–36`. Ungültiges JSON geschrieben, `addNote` aufgerufen. Alte Datei wird durch neues JSON ersetzt, keine Sicherung. Abhilfe: Fehler sichtbar melden, korrupte Datei quarantänisieren, atomar schreiben, Wiederherstellung ermöglichen.

##### F05 Mittel – Kalender-IDs nicht eindeutig
`lib/calendar-store.js:24–36,55–61`. Mit kontrolliert identischer Millisekunde zwei Notizen angelegt; beide `n12345`. Löschen einer ID entfernt beide. Aktualisieren würde ebenfalls beide treffen. Abhilfe: UUIDs und Migration/Deduplizierung älterer IDs.

##### F06 Mittel – Laden unvalidierter Skalierwerte
`lib/settings-store.js:176–220` (Speichern validiert an 522 ff.). `{"uiScale":"bad"}` in temporärer Einstellungsdatei wird geladen und liefert `bad`. Abhilfe: Normalisierung beim Laden und Speichern gemeinsam verwenden; Tests für Typen, Grenzen, NaN-ähnliche Zeichenketten und Migration. Keine konkrete Windows-Darstellungsstörung in diesem Test gemessen.

##### F07 Mittel – Unnötiger Desktop-Neuaufbau bei unveränderten Settings
`src/renderer.js:8888,8982,8999,9047–9058,4959–4975,6207–6243`. `needsGeneral` ist beim ersten Speichern ohne offene Performanceänderung auch ohne allgemeine Änderungen wahr; `skipRebuild` ist bei 0 geänderten Feldern falsch. Dadurch kann der Desktop unnötig neu aufgebaut werden; `buildLayout` stoppt Plugin-Runtimes und Effekte, löst ggf. Task-Dock-Embed; `bindTerminal` erzeugt Terminal-UI-Instanzen neu. Kein Beleg für Verlust der tatsächlichen PTY-Sitzung. Abhilfe: No-op-Speicherung nur schließen, gezielte inkrementelle Aktualisierung; Regression mit laufenden Panels und eingebetteten Fenstern.

##### F08 Mittel – Autostart und persistierte Settings können auseinanderlaufen
`main.js:1856–1867`. `app.setLoginItemSettings` vor `saveSettings`. Schlägt die Persistenz danach fehl, gibt es an dieser Stelle keinen Rollback der Login-Item-Änderung. Statischer Befund, Windows-Fehlerpfad nicht nativ reproduziert. Abhilfe: abgesicherter Commit mit Rollback oder Abgleich; fehlgeschlagene Teilaktionen klar melden.

##### F09 Mittel – Tray-Connect-Vorschau weiterhin separat
`main.js:404`; `lib/connect-preview.js:19–23`. Tray-Menü öffnet ein eigenes PNG-Fenster. Zentrale Settings- und Theme-Studio-Vorschau funktioniert im Browser; `main.js:2046–2058` leitet Theme Studio in die Settings. Wenn die Ein-Fenster-Vorgabe appweit gelten soll, Tray-Einstieg ebenfalls zum bestehenden Connect-Menü umleiten. Zum damaligen Prüfzeitpunkt lagen `lib/settings-preview-window.js` und die zugehörigen UI-Dateien noch als inaktiver Bestand im Repository. Ihre spätere Entfernung ist im [Settings-Bericht](../settings/UNIFIED-SETTINGS-3-4.md#settings-43) dokumentiert. Die Tray-Vorschau könnte eine bewusst separate Diagnosefunktion sein – Umfang der Vorgabe beachten.

##### F10 Build-Blocker – Pflichtfonts fehlen
`assets/fonts/`: nur OFL.txt; `scripts/release-tools.js:18–37`. Fehlend: press-start-2p.ttf, rajdhani-500.ttf, rajdhani-600.ttf, rajdhani-700.ttf, share-tech-mono.ttf. `npm run fonts:core` bzw. `Build-BOCKIS.bat` kann sie laut vorhandenem Buildpfad wiederherstellen. Kein Download in diesem Audit. CI führt Restore vor Preflight aus. Daher kein Nachweis eines CI-Buildfehlers nach erfolgreichem Restore.

#### Weitere Risiken / Empfehlungen (nicht als reproduzierte Fehler gewertet)
- Main und Renderer sind Monolithen (3904 bzw. 9704 Zeilen): schrittweise Aufteilung in Settings-Controller, Vorschau, Persistenz, native Integrationen; nicht gleichzeitige Komplettneuschreibung.
- Speichern der verschiedenen Manager nicht atomar; Teilfehler berücksichtigen. Keine neue visuelle Komplexität hinzufügen.
- `main.js:2528–2563` terminal-run sammelt stdout/stderr ohne Größenlimit im Speicher, trotz 30s Timeout. Begrenzung bzw. Streaming prüfen; kein Lasttest durchgeführt.
- `lib/app-log.js` redigiert strukturierte Details nach Schlüsseln, aber freie Console-Strings nicht. Keine nachgewiesene Offenlegung; zentrale Log-Redaktion prüfen.
- `package.json:94,106` Code-Signing nicht erzwungen und Update-Signaturprüfung deaktiviert; CI setzt `CSC_IDENTITY_AUTO_DISCOVERY=false`. Updatechecker meldet lediglich verfügbare Releases, kein Nachweis eines unsicheren Auto-Installers. Signierung und Prüfstrategie vor öffentlichen Releases definieren.
- Alle 4.x ZIPs verwenden dieselbe App-Version 1.2.8.1; `main.js:2,784–804` Updatevergleich verwendet diese Version. Unterschiedliche Builds daher nicht als Updates erkennbar, gleicher Installer-Dateiname. Eigenständige Release-Versionen/Tags oder eindeutige Buildkennung einführen.
- Positiv: Sandbox, contextIsolation, webSecurity, deaktivierte Node-Integration, blockierte Fenster-Navigation, Hauptframe-IPC-Check; lokale Connect-API 127.0.0.1, Bearer-Token mit timingSafeEqual. Keine vollständige Sicherheitszertifizierung oder Penetrationstest.
- Windows-Tests noch erforderlich: Wiederherstellung nach Crash/Abmeldung, DPI/Mehrmonitor, Hardwarehelper/PawnIO, Rainmeter/Windhawk, Taskbar/Dock und native Embeds, Terminal/SSH, echter Installer und Deinstallation, Signierung, reale Touch-Portal-Verbindung.

#### Empfohlene Reihenfolge für 4.9 Stabilisierung
1. F01–F06: Datenintegrität, Journale und Normalisierung; neue Regressionstests.
2. F07–F09: No-op-Save, Autostart-Konsistenz, zentrale Settings-Vorschau auch über Tray; keine neuen Settings-Elemente.
3. Fonts wiederherstellen, eindeutige Buildkennung, Abhängigkeiten online und CI Windows prüfen, Installer testen/signieren.
4. Stabilitäts-Abnahme auf Windows und erneute vollständige Tests. Erst danach weitere Features.

#### Ergebnis
Die bestehende Testsuite ist grün; die unabhängigen Fehlerproben zeigen relevante Abdeckungslücken. Das Archiv ist nicht als produktionsreif oder vollständig fehlerfrei freigegeben. Keine Projektänderung vorgenommen.

## Stabilisierung 4.9

### BOCKIS 1.2.9.0 – Unified Settings 4.9 · Stability & Reliability

#### Prüfgrundlage

Basis: `BOCKIS-1.2.8.1-Unified-Settings4.8-Clean-Settings-Komplett.zip`, SHA-256 `610f5c34d30550c58d368775459a16dc4048fa010944aa5944fa3a5ce232e40d`. Der ursprüngliche Repository-Audit ist im Abschnitt [Audit 4.8](#audit-48) dokumentiert. Seine Zeilenangaben beziehen sich auf 4.8, nicht auf den neuen Stand. Keine reale Benutzerdatei wurde verändert; Tests verwenden temporäre Testverzeichnisse bzw. simulierte Schnittstellen. Clean-Settings-Layout, CSS, sechs Kategorien und Standard-/Expertenmodus bleiben unverändert.

#### Reparaturen und Regressionen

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

#### Tatsächlich ausgeführte Prüfungen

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

#### Wiederherstellung im Betrieb

**Datei-Organizer:** Bei unterbrochener Organisation zeigt BOCKIS beim Start einen Hinweis. Im Desktop-Kontextmenü „Letzte Organisation zurücksetzen“ ausführen. Aktive Journale werden zuerst abgearbeitet; ein vorheriger abgeschlossener Undo-Verlauf bleibt erhalten. Wenn beide Pfade unterschiedliche Inhalte/Identitäten besitzen, kann eine manuelle Prüfung erforderlich sein; Journale nicht einfach löschen. Journal befindet sich im Electron-Benutzerdatenordner als `organizer-journal.json` bzw. `organizer-journal.json.*.active`. Bei Namenskonflikten in regulärem Undo werden separate Namen gewählt. Kein mehrstufiger Undo-Verlauf hinzugefügt.

**Kalender:** Bei beschädigten Daten BOCKIS beenden, `calendar-notes.json` und vorhandene `.corrupt-*`/`.bak`-Dateien separat sichern. Wenn `calendar-notes.json.bak` tatsächlich eine gültige letzte Fassung enthält, diese als `calendar-notes.json` wiederherstellen und BOCKIS neu starten. Ohne gültige Sicherung ist eine manuelle JSON-Reparatur erforderlich. Kein automatisches Überschreiben des beschädigten Originals.

**Build auf Windows:** Projekt entpacken; `Build-BOCKIS.bat` starten. Bei fehlenden Fonts den lizenzierten Download bestätigen. Alternativ `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`. Windows x64, .NET 8, Build-Werkzeuge und Internetzugang erforderlich. Der neue Installername verwendet 1.2.9.0. Für ein öffentliches Release die Signierung und die aktuelle Online-Abhängigkeitsprüfung nachholen.

#### Grenzen und Entscheidungen

- Dateioperationen regulärer Dateien für Organisation/Undo verwenden Hardlinks auf demselben Dateisystem und anschließendes Unlink. Auf Dateisystemen ohne Hardlink-Unterstützung (z. B. FAT/exFAT) können sie sicher mit einem Fehler abbrechen; kein unsicherer Rename-Fallback. Windows/NTFS, Cloud-/Netzlaufwerke und ACL-Verhalten müssen nativ getestet werden.
- Verzeichnis-Renames sind innerhalb BOCKIS serialisiert und prüfen Ziele. Node bietet dafür kein portables atomar-exklusives Rename; konkurrierende externe Änderungen an Verzeichnisstrukturen bleiben ein Risiko. Importordner werden exklusiv angelegt. Unterbrochene reine Kopiervorgänge können eine Teilkopie hinterlassen, behalten aber die Quelle; Recovery betrifft die Organisations-/Undo-Journale aus dem Audit. Ältere Journale ohne Identitätsdaten sind nur pfadbasiert prüfbar. Kein Nachweis einer vollständigen Stromausfall- oder Dateisystemcrash-Sicherheit.
- Autostart und Settings werden mit Fehler-Rollback bzw. Startabgleich abgesichert, nicht atomar über Registry und Dateisystem hinweg. Die übergreifende Theme-/Performance-Speichertransaktion ist weiterhin nicht atomar.
- Keine neue Settings-Komplexität. Alte nicht aufrufbare Vorschau-Quelldateien bleiben als Altbestand erhalten; Tray-Connect-Erzeugung entfernt. Kein erzwungenes Signieren, keine Änderung der bisherigen manuellen Update-Installationsstrategie.
- Native Windows-Abnahme ausstehend: Registry/Autostart, Mehrmonitor/DPI, Hardware-Sensoren, Rainmeter, Windhawk, Taskbar/Dock/Embeds, Terminal, echter Installer, Crash-/Login-Recovery, Signierung und Deinstallation. Keine vollständige Sicherheits- oder Produktionsfreigabe.

## Reliability 4.9.1

### BOCKIS 1.2.10.0 – Unified Settings 4.9.1 · Reliability Hotfix

#### Grundlage und Umfang

Basis: BOCKIS-1.2.9.0-Unified-Settings4.9-Stability-Reliability-Komplett.zip. Die Reparaturen von 4.9 bleiben erhalten. Keine Änderung an Settings-HTML/CSS, Menüstruktur, Vorschau, IPC-Schnittstellen oder Installer-Quellcode. Die tatsächliche neue Anwendungsversion 1.2.10.0 ist von 1.2.9.0 unterscheidbar; npm/Lockfile 1.2.10, Settings 4.9.1, Release-Tag v1.2.10.0. Kein Release veröffentlicht.

#### Weitere Befunde und Reparaturen

| Befund | Umsetzung | Code |
|---|---|---|
| Gleichzeitige normale Datei-Umbenennungen konnten denselben Zielnamen nach einer vorherigen Existenzprüfung verwenden. | Gemeinsame Serialisierung mit Import/Organisation/Undo; exklusive Hardlink-Anlage bei regulären Dateien, Identitätsprüfung und Entfernen des alten Namens. | lib/file-mutations.js, lib/file-ops.js, lib/organizer.js |
| Gleichzeitige Ordnererstellung konnte bei einem Namenskonflikt unnötig abbrechen. | Exklusives mkdir mit erneuter Namenswahl bei EEXIST. | lib/file-ops.js |
| Hängende symbolische Links wurden mit existsSync nicht erkannt; problematische Windows-Namen waren zulässig. | lstat für Zielprüfung, Validierung von Gerätebezeichnungen, Steuerzeichen und abschließenden Punkten. | lib/file-ops.js |
| Selbstimport über einen Alias konnte vor dem Abbruch Verzeichnisse innerhalb der Quelle erzeugen. | Tatsächlichen Zielpfad über existierende Vorfahren vor mkdir ermitteln; Pfadgrenzen mit path.relative prüfen. | lib/organizer.js |
| Verschachtelte Standardwerte konnten über mehrere loadSettings-Aufrufe dieselben Objekte referenzieren. | Unabhängige tiefe Kopien der Defaults auch bei teilweise vorhandenen Einstellungen. | lib/settings-store.js |
| Release-Prüfer nutzte Teilstring-Suche; widersprüchliche bzw. auskommentierte Werte konnten die Prüfung bestehen. | Exakter Abgleich des vom eigenen Bootstrapper erzeugten Ein-Datei-Manifestformats (CRLF/LF, optionaler Release-Zeitstempel), SHA-512 und Dateigröße; doppelte Felder und Zusatz-Assets werden verweigert. | scripts/release-tools.js |

#### Tatsächlich ausgeführte Prüfungen

- Linux, Node 22.16.0, npm 10.9.2.
- `npm test`: 550 Tests, 548 bestanden, 0 fehlgeschlagen, 2 übersprungen (Windows-Desktop-Crash/Login-Recovery und case-insensitive Theme-Dateinamen). Zehn neue Tests in `test/reliability491.test.js`. Zwei bestehende Versionsassertionen wurden an die neue Release-Kennung angepasst; ihre Konsistenzanforderungen wurden nicht gelockert.
- Neue Regressionen: konkurrierende Umbenennungen; extern erzeugte Zieldatei während der Umbenennung; Ordnerkollision; gemeinsame Queue mit Organizer; ungültige Windows-Namen; hängender Link; Selbstimport über Alias; unabhängige Defaults; widersprüchliche Update-Metadaten; Fehler beim Entfernen des alten Namens und funktionsfähige Queue danach.
- 192 JavaScript-Dateien mit `node --check`: alle syntaktisch gültig.
- `npm test` führt die Sprach- und Panel-Tour-Prüfung vor der Testsuite aus; erfolgreich.
- `python scripts/settings-central-browser-check.py`: alle 24 Experten-Untermenüs in einem zentralen Vorschaucontainer; keine JavaScript-Laufzeitfehler, Theme-Farbe, D-Pad, Windows-Simulation, Presets, Connect und Updateprüfung mit simulierten Schnittstellen geprüft. Standard-/Experten-UI unverändert.
- `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund`: erfolgreich, 287 geplante Pakete; kein tatsächlicher Download oder native Kompilierung.
- `npm audit --fetch-retries=0 --fetch-timeout=5000 --json`: fehlgeschlagen (EAI_AGAIN registry.npmjs.org). Aktuelle Schwachstellenprüfung nicht möglich.
- `npm run fonts:core`: fehlgeschlagen (EAI_AGAIN raw.githubusercontent.com).
- `npm run release:preflight`: korrekt blockiert, da fünf Original-TTFs und drei Familien-Lizenzdateien fehlen. Keine Ersatzfonts, keine Abschaltung der Integritätsprüfung. Keine Windows-EXE gebaut.

#### Grenzen und Entscheidungen

- Reguläre Datei-Umbenennungen verwenden jetzt wie der Organizer exklusive Hardlinks. Auf Dateisystemen ohne Hardlink-Unterstützung kann diese Funktion kontrolliert abbrechen. Kein unsicherer Überschreib-Fallback. Auf NTFS und Netzwerk-/Cloudlaufwerken nativ prüfen. Schlägt das Entfernen des alten Namens fehl, können zwei Namen für denselben Inhalt verbleiben; BOCKIS meldet die beiden Pfade. Kein neues Wiederherstellungsjournal für einfache Umbenennung. Ein plötzlicher Prozessabbruch in dieser Phase kann ebenfalls beide Namen hinterlassen.
- Verzeichnisse und symbolische Links verwenden weiterhin Rename nach Zielprüfung, innerhalb der gemeinsamen Queue. Keine atomare externe NOREPLACE-Garantie für diese Typen; externe Dateisystemänderungen bleiben ein Restrisiko. Papierkorb und Tags sind nicht Teil dieser gemeinsamen Queue. Die Journal-Recovery von 4.9 wurde unverändert weiterverwendet; kein Nachweis einer vollständigen Stromausfallsicherheit.
- Windows-Gerätenamen werden auch in Linux-Tests abgewiesen, weil BOCKIS für Windows vorgesehen ist. Keine Behauptung vollständiger Win32-Dateinamenvalidierung.
- Das Manifest wird gegen das eigene generierte Format geprüft, nicht gegen beliebige YAML-Schemata. Keine Signaturprüfung oder Code-Signierung hinzugefügt. Nicht atomare managerübergreifende Settings-Speicherung bleibt offen.
- Neue Fehlermeldungen sind teilweise deutsch, eine vollständige neue Übersetzungsrunde wurde nicht durchgeführt. Keine Nutzerdateien für Tests verwendet.

#### Windows-Abnahme vor Release (noch nicht ausgeführt)

1. In einem Testbenutzerprofil/VM mit Sicherung der BOCKIS-Benutzerdaten testen, nicht an produktiven Dateien. Quellarchiv entpacken und `Build-BOCKIS.bat` starten. Original-Font-Download bestätigen. Alternativ `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`, `npm run release:verify`, `npm run release:checksums`. Online `npm audit` ausführen und Befunde bewerten.
2. Auf NTFS temporäre gleichnamige Dateien importieren und umbenennen; beide Inhalte prüfen, Ordnerkollision testen. Auch FAT/exFAT und Netzlaufwerk prüfen: keine Datenüberschreibung bei kontrolliertem Fehler. Unterbrechung der Organisation und Wiederherstellung nur mit Testdateien durchführen.
3. Kalendernotizen erstellen/ändern/löschen, Neustart und Backup-Restore mit Testdaten. Settings unverändert speichern (kein Workspace-Neuaufbau), geänderte Settings speichern, abbrechen und neu starten; Autostart-Registry mit aktiviertem/deaktiviertem Zustand prüfen.
4. 24 Settings-Untermenüs, Standard-/Expertenmodus, Mehrmonitor/DPI, Dock/Taskleiste, Theme Studio und Connect prüfen. Hardware-Sensoren, Rainmeter, Windhawk, Terminal, Desktop-Recovery und Deinstallation prüfen. Installer/Update-Manifest und Signierung bewerten; erst nach erfolgreicher Abnahme veröffentlichen.

Der Quellstand ist ein weiterer Stabilisierungs-Hotfix, keine vollständige native Windows- oder Produktionsfreigabe.

## RC1 4.9.2

### BOCKIS 1.2.11.0 – Unified Settings 4.9.2 · Source Release Candidate 1

#### Basis und Umfang

Ausgangspunkt ist das vollständige Archiv `BOCKIS-1.2.10.0-Unified-Settings4.9.1-Reliability-Hotfix-Komplett.zip`. Schwerpunkt ist die Laufzeitstabilität, insbesondere Shutdown, Hintergrundabfragen und native Hilfsprozesse. Keine neuen Menüs, keine Änderungen an Settings-HTML/CSS, keine zusätzliche Vorschau und keine neuen Abhängigkeiten. Alle 450 ursprünglichen Projektdateien bleiben erhalten. Versionskennung bewusst auf 1.2.11.0 (npm 1.2.11, Settings 4.9.2) erhöht. Kein GitHub-Release erstellt.

#### Befunde und Reparaturen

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

#### Tatsächlich ausgeführte Prüfungen

- Linux, Node 22.16.0, npm 10.9.2. `npm test`: 561 Tests, 559 bestanden, 0 Fehler, 2 übersprungen (plattformabhängig). 11 neue Tests in `test/release-candidate492.test.js`. Zwei Versionsassertionen in `test/stability49.test.js` auf die neue Version angepasst. Keine Abschwächung der Anforderungen. Ein Zwischenlauf mit drei fehlerhaften VM-Fixtures wegen der Position des neuen Imports wurde korrigiert, die vollständige Suite danach erneut erfolgreich ausgeführt.
- Neue Regressionen: doppelte Quit-Ereignisse, Cleanup-Fehler, Hardware-Stop während aktiver/queued Anfrage, Connect-Stop während Aktivierung, Z-Order-Spawn-Fehler und veraltete Exit-Ereignisse, Z-Order-err-Antworten, OLE-Exit/Abbruch während Warmup, Indexabbruch/Wildcard-Suche, Taskleisten-Polling, Terminal-Sitzungswechsel/Fensterverlust, Log-/Autostart-Abfragen.
- 194 JavaScript-Dateien mit `node --check`: alle syntaktisch gültig.
- Sprachprüfung: 1.371 kanonische Schlüssel in en/de/zh-Hant vollständig; Panel-Tour-Manifest gültig.
- `python scripts/settings-central-browser-check.py`: 24/24 Experten-Untermenüs, ein zentraler Vorschaucontainer; keine JavaScript-Laufzeitfehler. Theme-Farbe, D-Pad, Windows-Simulation, Presets, Connect und Updateprüfung über simulierte Schnittstellen geprüft.
- `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund`: erfolgreich, 287 geplante Pakete; kein tatsächlicher Download oder native Kompilierung.
- `npm audit --fetch-retries=0 --fetch-timeout=5000 --json`: fehlgeschlagen (EAI_AGAIN registry.npmjs.org). Aktuelle Schwachstellenprüfung nicht möglich.
- `npm run release:preflight`: blockiert unverändert wegen fünf fehlender Originalschriftarten und drei Familien-Lizenzdateien. Keine Ersatzfonts, keine Umgehung der Prüfsummen. Kein neuer Downloadversuch der Schriftarten in diesem Lauf; auf Windows `npm run fonts:core` verwenden.

#### Grenzen und Entscheidungen

- Windows-Hilfsprozesse und Electron-Lifecycle in den neuen Tests sind simuliert. Kein nativer Mehrmonitor-, DPI-, PowerShell-, ConPTY-, OLE-Drag-, Registry-, Windhawk-, Rainmeter- oder Hardware-Test in dieser Linux-Umgebung.
- Keine reale CPU-/RAM- oder Startzeitmessung, kein Langzeitprofiling. Die Änderungen begrenzen konkrete Parallelität und Ressourcenlebensdauer, belegen jedoch keine bestimmte Prozent-Einsparung und keine vollständige Leckfreiheit.
- Bereits laufende Dateisystem- oder IPC-Aufrufe werden nicht zwangsweise abgebrochen. Die Indexgeneration verhindert neue Weiterverarbeitung; ein bereits gestartetes I/O kann bis zum Timeout bestehen bleiben. Log/Autostart-Guards gelten pro gebundener Panel-Instanz, nicht als globale IPC-Warteschlange über alle Fenster. Terminal-Kill wird angefordert; kein Nachweis nativer Prozessbeendigung für alle Kindprozesse.
- Der Shutdown wartet auf bestehende Start-/Wiederherstellungsarbeiten, statt diese gewaltsam zu überspringen; bei langsamen externen Windows-Aufrufen kann das Beenden entsprechend länger dauern. Harte Prozessabbrüche bleiben von der bestehenden Login-Recovery abhängig.
- Die Hardlink-Anforderung der Dateioperationen, das Restrisiko externer Verzeichnisänderungen, managerübergreifend nicht atomare Settings-Speicherung und fehlende Code-Signierung aus 4.9.1 bleiben offen. Keine Altimplementierungen oder Projektdateien entfernt, um die Laufzeitstabilisierung nicht mit einem Refactoring zu vermischen.
- Anwendungsversion 1.2.11.0 und vorgesehener Release-Tag v1.2.11.0; noch kein veröffentlichter Release oder signierter Installer.

#### Native Windows-Abnahme vor Veröffentlichung (nicht ausgeführt)

1. Testbenutzerprofil/VM mit gesicherten BOCKIS-Daten verwenden. Originalfonts mit `npm run fonts:core` laden, `npm run release:preflight`, `npm ci`, `npm audit`, `npm test` ausführen. Anschließend `npm run dist -- --publish never`, `npm run release:verify` und `npm run release:checksums`. Signierung separat bewerten.
2. Start/Beenden mindestens zehnmal wiederholen; auch mehrfaches Beenden während laufendem Start, aktivem Connect und Hardware-Abfrage. Desktop-Symbole, Hintergrund, Windhawk-Status und Recovery-Login prüfen. Nur Testprofil für absichtliche Absturztests.
3. Zweiten Monitor verbinden, Fenster wechseln und Monitor trennen; Terminal-Sitzungen öffnen, ersetzen und schließen, SSH-Dateiliste während Exit prüfen. Taskleisten-/Dock-Fokus und OLE-Datei-Drag nach dem Wechsel testen.
4. 30–60 Minuten Leerlauf sowie wiederholte Layout-/Theme-Wechsel: CPU, RAM/Working Set, Prozesszahl (Electron, PowerShell, Hardware-Monitor, ConPTY) zu festen Zeitpunkten dokumentieren. Mit 4.9.1 unter identischer Konfiguration vergleichen. Nach Quit dürfen keine BOCKIS-eigenen Helper ungewollt verbleiben. Keine pauschale Einsparung vor Messung angeben.
5. Native Tests aus dem Bericht 4.9.1 zu Dateien, Kalender, Autostart, Update, Mehrmonitor, Registry, Rainmeter, Windhawk, Hardlinks und Installer wiederholen. Keine Veröffentlichung bis Build-Blocker und Windows-Abnahme erledigt sind.

## RC2 4.9.3

### BOCKIS 1.2.12.0 – Unified Settings 4.9.3 · Source Release Candidate 2

#### Basis und Umfang

Ausgangspunkt: `BOCKIS-1.2.11.0-Unified-Settings4.9.2-RC1-Komplett.zip`. Gezielte Stabilisierungsphase: Speicherbegrenzung von Caches, Lebensdauer von Terminal-Ressourcen, Mehrmonitor- und DPI-Ereignisse. Keine neuen UI-Funktionen, keine zusätzlichen Settings-Menüs, keine neuen Abhängigkeiten und keine entfernten Projektdateien. Version bewusst auf 1.2.12.0 (npm 1.2.12, Settings 4.9.3) erhöht. Kein GitHub-Release erstellt.

#### Befunde und Reparaturen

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

#### Tatsächlich ausgeführte Prüfungen

Linux, Node 22.16.0, npm 10.9.2. Keine native Windows- oder Electron-Abnahme.

- `npm test`: 571 Tests, 569 bestanden, 0 Fehler, 2 übersprungen (plattformabhängig). Zehn neue Tests in `test/release-candidate493.test.js`; Versionsassertionen in `test/stability49.test.js` angepasst. Zwei fehlerhafte VM-Fixtures (fehlende CPU-Metrikfunktion und Timer-Stubs) während der Entwicklung korrigiert, vollständige Testsuite danach erfolgreich wiederholt.
- Neue Regressionen: 100.000 Cache-Schreibvorgänge (Entry-/Weight-Limit, LRU und TTL), 600er Icon-Batch (alle Ergebnisse trotz 512er Cache), Geo-IP Singleflight/Parallelität/Koordinaten, Geo-IP Timeout/überlange Antwort, Display-Metrik-/Topologieereignisse, verspätete Pin-Antworten, Pane-Cleanup, Dateibrowser-Anfrage/Fehler-Rennen, 100 Terminal-Rebinds, 150 Taskleisten-Icons (128er Cache). Cache-Stresstests sind funktionale Bounds-Tests, keine Prozess-RAM-Messung.
- `node --check`: alle 196 JavaScript-Dateien bestanden.
- `npm run i18n:check` und `npm run panel-tour:check`: 1371 kanonische Übersetzungsschlüssel vollständig (en/de/zh-Hant), Tour-Manifest gültig.
- `python scripts/settings-central-browser-check.py`: 24/24 Experten-Untermenüs, zentraler Vorschaucontainer, keine JavaScript-Laufzeitfehler. Theme Studio, D-Pad, Windows-Simulation, Presets, Connect und Updateprüfung über simulierte Schnittstellen geprüft. Dieser Test prüft die Settings, nicht die tatsächlichen Terminal-/Monitorprozesse.
- `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund`: erfolgreich, 287 geplante Pakete; kein tatsächlicher Download oder native Kompilierung.
- `npm audit --fetch-retries=0 --fetch-timeout=5000 --json`: fehlgeschlagen (EAI_AGAIN registry.npmjs.org). Aktuelle Schwachstellenprüfung nicht möglich.
- `npm run release:preflight`: blockiert wegen fünf fehlender Originalschriftarten und drei fehlender Familien-Lizenzdateien. Kein Downloadversuch der Fonts in diesem Lauf; auf Windows `npm run fonts:core` ausführen. Keine Ersatzfonts, keine Umgehung der Prüfsummen.

#### Grenzen und Entscheidungen

- Die Cache-Gewichtsgrenze schätzt UTF-16-Zeichenspeicher, nicht den tatsächlichen Prozess-RAM; Objekt-, Promise-, DOM- und Antwortspeicher sowie temporäre Extraktionsergebnisse sind nicht enthalten. TTL wird beim Zugriff ausgewertet, nicht per zusätzlichem Hintergrundtimer. Sehr große Batches können weiterhin vorübergehend mehr Speicher beanspruchen. Das Caching beeinflusst die Aktualisierungsfrequenz von Icons/Geo-Daten. Limits sind konservative Implementierungsentscheidungen, keine gemessenen optimalen Windows-Werte.
- Geo-IP-Tests nutzen simulierte HTTPS-Antworten, keine Live-Netzwerkabfragen. Begrenzung gilt nur für Geo-IP, nicht für sämtliche Netzwerk-/Wetter- und PowerShell-Funktionen. Bereits laufende IPC-Dateibrowser-Anfragen können nicht abgebrochen werden; verspätete Resultate werden verworfen. Ein aktiv geänderter Pfad darf einen neuen Request starten.
- Mehrmonitor- und Terminal-Tests verwenden simulierte Native-/IPC-/DOM-Schnittstellen. Kein realer DPI-Wechsel, kein Monitor-Hotplug, kein ConPTY-/SSH-Langzeittest, keine tatsächliche RAM-/CPU-/Startzeitmessung. Keine Behauptung vollständiger Leckfreiheit oder bestimmter Einsparungen.
- Keine veralteten Implementierungsdateien entfernt, keine Abhängigkeiten aktualisiert, keine Settings-HTML/CSS-Änderung. Die offene Hardlink-Kompatibilität, externe Verzeichnisänderungen, managerübergreifend nicht atomare Settings-Speicherung, fehlende Code-Signierung und Update-Signaturprüfung bleiben bestehen. Alle aus RC1 bekannten Windows-Abnahmepunkte bleiben offen.
- RC2 ist ein vollständiges Quellprojekt, kein veröffentlichter Release oder signierter Installer. Vorgesehener Release-Tag `v1.2.12.0`.

#### Native Windows-Abnahme – noch auszuführen

Die umfassende Abnahme aus dem Abschnitt [RC1 4.9.2](#rc1-492) bleibt verbindlich. Ergänzend unter einem Testprofil:

1. Fonts laden (`npm run fonts:core`); `npm run release:preflight`, `npm ci`, `npm audit`, `npm test`; erst nach erfolgreicher Prüfung `npm run dist -- --publish never`, `npm run release:verify`, `npm run release:checksums`. Signierung separat prüfen. Kein produktiver Release bei offenen Blockern.
2. RC1 und RC2 unter identischen Windows-Bedingungen testen: gleicher Monitoraufbau, gleiche Layout-/Theme-/Leistungsprofile. Je zehn Starts/Beendigungen protokollieren und mindestens 60 Minuten Leerlauf. Prozessliste, CPU, Working Set/Private Bytes und Handle-Anzahl aller BOCKIS-Prozesse/Helper bei Minute 0, 5, 15, 30 und 60 erfassen. Werte nicht als realen Vergleich darstellen, bis beide Versionen gemessen sind.
3. Während des Betriebs Terminal-Panes wiederholt hinzufügen/entfernen, Dateiansicht öffnen/schließen, bei laufender Ordnerabfrage Pfad wechseln, SSH-/Shell-Modus wechseln. Dateiliste, Terminalausgabe und Resize prüfen. Danach keine unbeabsichtigten Terminal-Helper oder wachsende Anzahl von Listenern/Timer beobachten.
4. Zwei Monitore mit verschiedenen DPI-Werten: Hotplug, Auflösungs-/Skalierungsänderungen und Primärmonitor-Wechsel in schneller Folge. Fenster müssen den aktuellen Displays zugeordnet bleiben; Live-Vorschau und Monitorinformationen müssen aktuelle physische Abmessungen zeigen.
5. Ordner mit vielen unterschiedlichen Datei-/Iconpfaden öffnen; Taskleistenfenster variieren und wieder schließen. Cache-Aufwärmphase, Speicherverlauf und Icon-Aktualisierung beobachten. Nach langer Nutzung dürfen veraltete Icons nicht dauerhaft sichtbar bleiben. Geo-IP nur bei bewusst aktivierter Netzwerkfunktion prüfen; Fehler/Timeout dürfen UI nicht blockieren.
6. Alle bisherigen Fehlerfälle aus 4.9 bis RC1 erneut auf Windows abnehmen. Insbesondere Datei-Recovery auf NTFS, FAT/exFAT und Netzlaufwerken, Kalendersicherung, Autostart, Desktop-Wiederherstellung, Windows-/Windhawk-/Rainmeter-Integration und Update-Installationsablauf. Keine Veröffentlichung vor dokumentierter nativer Abnahme.

## Core Security 4.9.4

### BOCKIS 4.9.4 – Core Cleanup & Security / Source RC3

Basis: BOCKIS 1.2.12.0 / Unified Settings 4.9.3 RC2. Neue Version: 1.2.13.0 (npm 1.2.13), Settings 4.9.4. Keine Änderungen an der Clean-Settings-HTML-, CSS- oder Renderer-Oberfläche. Keine neuen Abhängigkeiten.

#### Befunde, Änderungen und Nachweise

| Bereich | Befund | Änderung |
| --- | --- | --- |
| `lib/path-policy.js` | Eine Freigabe überlebte den Austausch des freigegebenen Ordners. Nicht existente Wurzeln konnten registriert werden. Normalisierung von `..` konnte den tatsächlich angesprochenen Pfad verschleiern. | Nur vorhandene Verzeichnisse freigeben; Identität (dev/ino) und kanonischen Pfad der Wurzel erneut prüfen. Relative Pfade, `..`-Komponenten, NUL und unter Windows Gerätepfade/ADS ablehnen. |
| `lib/organizer.js` | Renderer-Scan enthielt frei lieferbare Dateinamen, Pfade, Kategorien und Dateitypen; vollständige Prüfung erst während des Transfers. | Namen und Pfade auf direkte Kinder prüfen, Duplikate ablehnen, Kategorie aus Dateiname ableiten, vor erster Änderung vollständigen Plan gegen Dateitypen und Verknüpfungen prüfen; symbolische Links/Spezialdateien beim Scan auslassen. Quelle aus geprüftem Namen bilden. Neue Journale speichern Wurzelidentität; Undo verweigert Austausch der Wurzel. |
| `lib/ipc-trust.js`, `main.js` | IPC-Zugriff setzte registriertes Fenster und Hauptframe voraus, nicht zusätzlich das erwartete Dokument. Unbenutzte Standalone-Theme-Window-Referenz war noch im Autorisierungspfad. | Zusätzlich lokale `src/index.html` anhand dekodiertem Dateipfad prüfen; Monitor-Query erlaubt; Fremddokumente, Unterframes und fehlende Frames verweigern. Nur registrierte Monitorfenster zulassen; toten Standalone-Zweig und entsprechende Broadcast-Logik entfernen. |
| `lib/file-preview.js`, `main.js` | Größenprüfung und anschließend unbegrenztes `readFile` waren getrennt; Datei konnte dazwischen wachsen. | Erlaubte Dateitypen, reguläre Datei und Handle-Identität prüfen; maximal 2 MiB + 1 Byte lesen, größere Dateien ablehnen, Handle immer schließen. Unter POSIX O_NOFOLLOW/O_NONBLOCK soweit verfügbar. |
| `lib/file-mutations.js` | Hardlink-Fehler bei nicht unterstütztem Dateisystem nicht eindeutig. | Bei EXDEV/ENOTSUP/EOPNOTSUPP/ENOSYS/EPERM gezielte Fehlermeldung. Kein unsicherer Copy/Unlink-Fallback. Original bleibt erhalten. |
| `lib/settings-store.js` | Leseprobleme und Fehler bei Normalisierung konnten als beschädigte Settings behandelt werden; `existsSync` verschluckte manche Zugriffsfehler. | ENOENT als fehlende Datei behandeln; sonstige Lesefehler weitergeben. Nur ungültiges JSON bzw. ungültige Top-Level-Struktur in Quarantäne verschieben. Normalisierungsfehler nicht als Dateikorruption interpretieren. |
| `lib/update-checker.js` | Nur Socket-Inaktivitäts-Timeout; langsame Antwort konnte länger laufen. Größenbegrenzung zählte Zeichen statt Bytes. Link wurde ungeprüft aus Antwort übernommen. | Absolute 8-s-Frist (Standard) zusätzlich zum Socket-Timeout, Byte-Limit 1 MiB, Link aus bekanntem GitHub-Repository und validiertem Versions-Tag konstruieren. |
| `package.json` | Verwaiste Vorschaufenster gehörten noch zum Paket; Signaturprüfung in Builder-Konfiguration deaktiviert. | Fünf Ausschlussmuster für alte native Settings-Vorschau, deren Preload, Standalone-Theme-HTML und Connect-HTML. Historische Dateien im Quellrepo für Referenzen/Tests behalten. `verifyUpdateCodeSignature: true` gesetzt. Kein automatischer Updater neu eingeführt; keine Signierung durchgeführt. |

#### Regressionen und Prüfungen

- 15 neue Tests in `test/core-security494.test.js`: Pfadfreigabe nach Wurzelaustausch (inkl. Junction/Symlink), Traversal-Komponenten, IPC-Frame und Dokument-URL, manipulierter/duplizierter Organizer-Plan, Kategorisierung und Dateityp, Undo-Wurzelidentität, Größen-/Dateitypgrenze der Vorschau, Wachstum nach Handle-Prüfung, Hardlink-Failure ohne Verlust, Update-Deadline, URL-Herkunft, Byte-Grenze, Paket-Ausschlüsse, gesperrte Settings-Datei.
- Bestehende Theme-Broadcast-Regression auf die integrierte Architektur umgestellt (kein Standalone-Fenster mehr). Versionsprüfungen an 1.2.13.0 / 4.9.4 angepasst.
- `npm test`: 586 Tests, 584 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash-Login-Recovery, Dateisystem mit case-insensitive Namenskollisionen).
- 199 JavaScript-Dateien syntaktisch geprüft (Node 22.16.0); i18n: 1371 kanonische Schlüssel für en/de/zh-Hant; Panel-Tour-Manifest gültig.
- `python scripts/settings-central-browser-check.py`: 24 Untermenüs, identischer zentraler Container, genau ein sichtbarer Vorschauinhalt, D-Pad/Farbänderung/Preset/Connect/Update-UI geprüft; keine PageErrors. Simulierte System-IPC, nicht native Electron.
- `npm ci --offline --dry-run --ignore-scripts --no-audit --no-fund`: erfolgreich, 287 Pakete im Trockenlauf; kein vollständiger Installations-/Native-Build.
- `npm audit --json --fetch-retries=0 --fetch-timeout=8000`: EAI_AGAIN für registry.npmjs.org. Offline-Abfrage ohne aktuelle Advisory-Daten ist kein Sicherheitsnachweis.
- Release-Preflight blockiert: fünf Core-Fonts und drei Lizenzdateien fehlen. Font-Prüfung nicht umgangen; keine Font-Dateien neu eingebracht.

#### Bewusste Grenzen und Freigabevoraussetzungen

- PathPolicy ist eine zusätzliche Schranke, keine OS-Sandbox für alle Dateifunktionen. Gewollte Terminal-, Datei-Browser-, Import- und Shell-Funktionen besitzen weiter die vorgesehenen Berechtigungen. Externe Pfadänderungen zwischen Prüfung und Nutzung (TOCTOU) bleiben grundsätzlich möglich. Alte Journale ohne Wurzelidentität bleiben aus Kompatibilitätsgründen lesbar; neue Journale haben die zusätzliche Prüfung.
- Hardlink-lose, volumenübergreifende oder unzureichend berechtigte Transfers werden weiterhin abgelehnt. Kein Copy/Unlink-Fallback, da dafür ein anderes absturzsicheres Journal-Protokoll notwendig wäre. Ordner-Rename kann externe gleichzeitige Änderungen nicht portabel vollständig verhindern. FAT/exFAT/SMB/NTFS nativ prüfen.
- Managerübergreifende atomare Settings-/Theme-/Leistungsprofil-Transaktion weiterhin offen. Neue Änderung betrifft nur Fehlerbehandlung beim Lesen der Settings.
- Die Builder-Signatur-Einstellung ist kein Nachweis eines signierten Installers. Kein Installer gebaut, kein Paket veröffentlicht, kein automatisches Update installiert. Signierung und tatsächliche Installations-/Updatekette müssen unter Windows geprüft werden.
- Paket-Ausschlussmuster statisch und per Regression geprüft, kein tatsächlich gebautes ASAR/NSIS-Artefakt inspiziert. Aktives `src/theme-studio.js`, zentrale Settings und `src/connect-rasterizer.html` bleiben im Paket.
- Native Electron/Windows-Prüfung: IPC-Frame-URL in gepackter App, Hardware-Sensoren, DPI, mehrere Monitore, Terminal/PowerShell, Windows-Wiederherstellung, Rainmeter/Windhawk und Installer. CPU-/RAM-Langzeittest aus RC2 bleibt offen.
- Für die native Abnahme: auf Windows `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`; anschließend `npm run release:verify` und `npm run release:checksums`. Signierte Release-Artefakte und Upgrade auf Testsystem getrennt prüfen. Kein Produktionsrelease ohne diese Abnahme.

## Core Architecture 4.9.5

### BOCKIS 4.9.5 – Core Architecture & Maintainability / Source RC4

Basis: BOCKIS 1.2.13.0 / Unified Settings 4.9.4 RC3 (460 Dateien). Neue Version: 1.2.14.0 (npm 1.2.14), Settings 4.9.5. Keine neuen UI-Bedienelemente, keine HTML-/CSS-Änderung und keine neuen Abhängigkeiten.

#### Befunde und Änderungen

| Bereich | Befund | Änderung |
| --- | --- | --- |
| Allgemeine Settings + Leistungsprofil | Globales Speichern schrieb zwei getrennte Zustände in dieselbe Datei. Ein Fehler im zweiten Schritt hinterließ eine Teilspeicherung. | Ein `save-settings`-IPC übergibt den Profilentwurf mit Ausgangswert. `saveSettings()` führt die Änderung mit der aktuellen Dateiversion zusammen und schreibt die allgemeine Konfiguration, das Display-Layout und das Profil durch genau eine atomare Dateiersetzung. |
| `lib/settings-profile-commit.js` | Profil-Entwürfe konnten andere inzwischen gespeicherte Profilwerte überschreiben. | Separates, testbares Modul zur strikten Prüfung aller vier Profilwerte, des Ausgangswerts und der erlaubten Kommandostruktur. Keine vom Renderer vorgegebene Monitor-ID; der Main-Prozess bindet den Auftrag an das absendende Monitorfenster. Profil-Map aus Renderer-Patch wird ignoriert. Keine Mischung mit Preset-Aktionen. Standalone-Profil-Speichern verwendet dieselbe Prüfung. |
| `src/renderer.js`, `src/renderer/performance-manager.js` | Teilfehler und Laufzeitfehler konnten zu widersprüchlichem Änderungsstatus führen. | Beide Entwürfe bleiben bei fehlgeschlagenem Commit offen. Bei Erfolg Profilentwurf bestätigen, keine zweite Profil-Speicherung. Vorbereitungsfehler der Geometrie in den bestehenden Rollback aufnehmen; Fehler bei nachgelagerter Anzeigeaktualisierung als Warnung über bereits gespeicherte Werte melden. |
| `lib/login-settings-transaction.js` | Windows-Autostart ist eine separate Systemoperation. | Bestehende kompensierende Transaktion bleibt erhalten und wird auch beim neuen gemeinsamen Commit benutzt. Simulierter Datenträgerfehler stellt vorherigen Autostart wieder her. |
| `lib/app-log.js`, `lib/log-tail.js` | Log-Abfrage las die gesamte Datei; fehlgeschlagene Rotation ließ weiteres Wachstum zu; nicht verfügbarer Log-Ordner konnte Start abbrechen. | Maximal 5 MiB Log-Ende lesen; beschädigte/abgeschnittene Zeilen ignorieren; höchstens 1.000 gültige Einträge zurückgeben. Ereignis-/Nachrichtentexte begrenzen, übergroße Details auslassen; Rotation vor dem Schreiben; bei Rotationsfehler keine weitere Vergrößerung durch BOCKIS. Log-Initialisierung bei nicht verfügbarem Ordner nicht fatal. |

#### Nachweise

- `npm test`: 596 Tests, 594 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash-Login-Recovery, Dateisystem mit case-insensitive Namenskollisionen). Gegenüber RC3 zehn zusätzliche Tests; bisherige Teilcommit-Regression bewusst auf neuen Ein-Commit-Vertrag umgestellt.
- Neue Tests: ein atomarer Rename für kombinierte Settings; Fehler bei Rename (Datei unverändert, temporäre Datei entfernt); veralteter Profil-Ausgangswert; ungültige/breit gefasste Kommandos; Autostart-Rollback; IPC-Monitor-Scope/Preset-Konflikt; begrenzter Log-Read; nicht verfügbarer Log-Ordner; Geometrie-Vorbereitungsfehler; nachgelagerter Anzeige-Fehler.
- `python scripts/settings-central-browser-check.py`: 24 Untermenüs, ein identischer zentraler Container mit einem sichtbaren Inhalt, bestehende D-Pad/Farb-/Preset-/Connect-/Updateprüfungen, zusätzlich realer DOM-Speicherablauf mit simuliertem IPC-Fehler und erfolgreichem Retry beider Entwürfe; keine JavaScript-PageErrors. Kein natives Electron.
- 202 JavaScript-Dateien mit `node --check` geprüft (Node 22.16.0). 1.371 kanonische Übersetzungsschlüssel für de/en/zh-Hant; Panel-Tour-Manifest gültig.
- `npm ci --offline --dry-run --ignore-scripts --no-audit --no-fund`: erfolgreich, 287 Pakete; Lockfile-Abhängigkeitseinträge unverändert, nur Root-Version aktualisiert. Kein vollständiger Paketinstallations-/Native-Build.
- `npm audit --json --fetch-retries=0 --fetch-timeout=5000`: EAI_AGAIN für registry.npmjs.org. Keine aktuelle Advisory-Verifikation möglich.
- `npm run release:preflight`: blockiert durch fünf fehlende Core-Fonts und drei Lizenzdateien. Prüfung nicht deaktiviert; keine Fonts neu eingebracht.

#### Bewusste Grenzen

- Atomare gemeinsame Dateiersetzung betrifft die allgemeine Settings-Datei einschließlich Display-Layout und Leistungsprofil. Sie ist keine ACID-Transaktion über Theme-Bibliothek, Registry, Windows-Autostart und weitere Manager. Theme-Speichern/Aktivieren bleibt bewusst explizit und getrennt. Kein persistentes Transaktionsjournal für Autostart bei hartem Stromausfall; nur kompensierender Rollback bei behandelten Fehlern.
- Profilkonflikte werden im Main-Prozess anhand der aktuell geladenen Datei erkannt; allgemeine Settings behalten die bestehende UI-Stale-Prüfung. Kein Schutzversprechen gegen externe Schreibprozesse oder vollständige OS-seitige Transaktion.
- Kein großflächiger Umbau von `main.js` oder `renderer.js`; nur gezielte Extraktion zweier Module und Anpassung der relevanten Aufrufstellen. Keine Entfernung alter Quelldateien. Die neue Logging-Grenze ist kein vollständiger Nachweis gegen sensible Daten in freien Log-Nachrichten. Bei nicht verfügbarer Protokollierung können Diagnosedaten fehlen.
- Die nativen Windows-/Electron-Freigabeprüfungen, Hardlink-/Dateisystem-Kompatibilität, CPU-/RAM-Langzeittest, Fonts, Installer-Build, Signierung und Online-Dependency-Audit bleiben offen. Kein Installer erstellt und kein Release veröffentlicht.

#### Windows-Abnahme

Auf Windows zuerst `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`; danach `npm run release:verify` und `npm run release:checksums`. Vor einer Produktionsfreigabe den tatsächlichen Installer und die Signatur prüfen und unter Windows mit mehreren Monitoren, wechselnder DPI, echten Hardware-Helfern, Autostart, Fehler-/Wiederherstellungsfällen und Langzeitbetrieb testen. Test eines kombinierten Speichervorgangs bei gesperrter Settings-Datei, eines veralteten Profilentwurfs und eines normalen Upgrades auf einem Testsystem. Kein Produktionsrelease ohne diese Abnahme.

## Windows-Dateivorschau 4.9.5

### BOCKIS 4.9.5 / 1.2.14.0 – Windows-Installer-Hotfix

#### Befund

Der Windows-Build bricht in `test/core-security494.test.js` (Tests ab Zeilen 53 und 59) bei `lib/file-preview.js` ab: `Datei wurde ersetzt` statt erfolgreicher Vorschau bzw. `zu groß`. Windows/Node/libuv kann für pfadbasiertes `lstat` die Gerätekennung 0 melden, während `fstat` eine gültige Volumenkennung liefert. Das ist eine plausible und durch Simulation reproduzierte Erklärung für den konkreten Screenshot; keine Messung der tatsächlichen Windows-Dateimetadaten des Anwenders.

#### Reparatur

- Nur unter Windows ist eine fehlende Volumenkennung (0) zulässig, sofern eine übereinstimmende, nicht nullwertige Datei-ID und ein übereinstimmender, positiver Erstellungszeitstempel vorliegen. Bekannte unterschiedliche Volumenkennungen werden weiterhin abgelehnt.
- Im Ausnahmefall wird der ursprüngliche Pfad nach dem Öffnen erneut per lstat geprüft. Geänderte Identität und symbolische Verknüpfungen werden abgelehnt.
- Auf anderen Plattformen bleibt der ursprüngliche dev/ino-Vergleich erhalten. Die Größenbegrenzung (2 MiB), Dateitypprüfung, begrenzte Leseoperation und Handle-Freigabe bleiben unverändert.
- Die Ausnahme ist keine vollständige native Windows-Dateiidentitätsgarantie bei konkurrierenden externen Änderungen; Dateisysteme ohne verwertbare Datei-ID/Erstellungszeit werden im Ausnahmefall weiterhin abgewiesen.
- Keine Tests abgeschaltet, kein Installer-Bypass, keine Änderungen an Settings oder Build-Version. Der unveröffentlichte RC4 bleibt 1.2.14.0 / 4.9.5; das Archiv trägt den Zusatz Windows-Installer-Hotfix.

#### Prüfung

Node 22.16.0 unter Linux: 22/22 gezielte Tests bestanden, vollständiges `npm test`: 603 Tests, davon 601 bestanden, 0 fehlgeschlagen, 2 übersprungen. Sieben neue Regressionstests, inklusive Windows-Metadaten-Simulation, tatsächlicher Dateiinhalte und wachsender Datei, abweichender Datei-ID, bekannter unterschiedlicher Volumenkennungen und nachträglich ersetztem Pfad. Die beiden ursprünglichen Tests bleiben unverändert. Ein zusätzlicher GitHub-Actions-Workflow für Windows/Node 22 und 24 ist enthalten, wurde hier nicht ausgeführt.

#### Lokaler Windows-Build

Kleinen Hotfix in den bestehenden Projektordner entpacken (den Ordner mit `Build-BOCKIS.bat`, `lib` und `test`); Dateien ersetzen, keine bestehenden Fonts oder anderen Daten löschen. Alternativ vollständiges Quellarchiv neu entpacken. Im Projektordner zuerst:

```bat
node --test test\core-security494.test.js test\windows-preview-hotfix.test.js
npm test
```

Wenn beide Prüfungen erfolgreich sind, `Build-BOCKIS.bat` normal erneut starten. Die vorhandene Font-Wiederherstellung bleibt aktiv. Native Windows-Tests und Installer-Erstellung sind hier nicht ausgeführt worden. Der vollständige Quellstand enthält weiterhin nicht alle erforderlichen Schriftdateien; bei Bedarf wie bisher `npm run fonts:core` verwenden. Dieser Fix ist keine Freigabe eines fertigen Installers.

## Herausgeber 4.9.5

### BOCKIS 4.9.5 – Herausgeber und Installationsgröße

Basis: 1.2.14.0 / Windows Installer Hotfix. Keine Änderung der Anwendungs-ID, Version, Update-URL, Signaturprüfung, Oberfläche oder Laufzeit-Abhängigkeiten.

#### Herausgeber

- `package.json`: `author` von `bananamax9113` auf `ReXx09` geändert. Electron Builder leitet daraus den Company-/Publisher-Wert des NSIS-Installers ab.
- `scripts/build-tron-installer.js`: `AssemblyCompany` aus dem Paket-Autor für den grafischen Setup-Bootstrapper.
- `hardware-monitor/BockisHardwareMonitor.csproj`: `Company` und `Authors` auf `ReXx09`.
- `NOTICE.md`: Herausgeber dieser Weiterentwicklung ergänzt; Originalprojekt, Urheber- und Lizenzhinweise bleiben erhalten.
- Keine Vorgabe eines anderen Zertifikat-Publishers (`publisherName`); dieser Wert gehört zur Signaturprüfung und muss zu einem realen Zertifikat passen.

Für die Windows-Liste der installierten Apps ist ein erneuter Build und eine Installation des korrigierten Setups notwendig. Die Änderung allein signiert keine Dateien und verändert keinen bereits installierten Registry-Eintrag.

#### Größe

Die Benutzeranzeige meldet 449 MB. Ein fertiger Installer und ein Installationsordner liegen in dieser Testumgebung nicht vor. Eine genaue Aufteilung dieser 449 MB ist daher nicht möglich.

Die Paketkonfiguration enthält Electron 44.9.1 (Chromium, Node.js, DLLs, Sprachressourcen), xterm.js/node-pty und eine vollständig eigenständige, komprimierte .NET-8-win-x64-Sensor-EXE einschließlich LibreHardwareMonitorLib. Die beiden Laufzeiten sind wahrscheinliche Hauptgrößentreiber. Es wird keine separat installierte .NET-8-Runtime benötigt.

Gemessener logischer Umfang der Quellressourcen im Ausgangsarchiv: assets 9,52 MiB; src 1,96 MiB; lib 0,37 MiB; main.js und preload.js zusammen 0,18 MiB. Einschließlich package.json und nach den expliziten Ausschlüssen von Altfenstern umfassen diese ausgewählten Dateien zusammen rund 12,02 MiB. Das ist keine Messung der fertigen app.asar: generierte Schriftdateien, Abhängigkeiten, ASAR-Metadaten usw. kommen hinzu. docs (45,82 MiB) und test (12,89 MiB) sind nicht als App-Payload konfiguriert. Rainmeter und beide Windhawk-Setup-Dateien sind in den NSIS-Installer eingebettete optionale Installationsprogramme; sie sind nicht als dauerhafte BOCKIS-App-Ressourcen konfiguriert. Sie können das Setup bzw. separate Installationen vergrößern, nicht direkt den BOCKIS-Installationsordner.

#### Exakte Messung auf Windows

Im Quellprojekt mit Node.js:

```powershell
npm run size:report
npm run size:report -- "C:\Pfad\zum\installierten\Bockis-eDEX Desktop UI"
npm run size:report -- --json
```

Ohne Pfadangabe wird `dist/win-unpacked` untersucht. Mit dem tatsächlichen Installationspfad ist die Messung direkt an der installierten Version möglich. Das Werkzeug ist read-only und summiert logische Dateigrößen, folgt keinen symbolischen Links/Junctions, zeigt Komponenten und die 20 größten Dateien. Es misst keine Registry-Schätzung, keine NTFS-Clusterbelegung und keine Nutzerdaten oder externen Programme außerhalb des gewählten Ordners.

#### Tests

`npm test` mit Node 22.16.0: 606 Tests, 604 bestanden, 0 fehlgeschlagen, 2 übersprungen; 3 neue Tests zu Herausgeber, Größenaufschlüsselung und symbolischen Verknüpfungen. i18n und Panel-Tour-Prüfungen im pretest bestanden. Kein nativer Windows-Build in dieser Umgebung. Der zuvor gelieferte Windows-Hotfix bleibt erhalten. Die fehlenden Core-Fonts werden weiterhin über den bestehenden Build-Ablauf geprüft und nachgeladen. Keine Größenreduktion durch Entfernung von Komponenten vorgenommen; zunächst echte Größenmessung, danach gezielte Bewertung.
