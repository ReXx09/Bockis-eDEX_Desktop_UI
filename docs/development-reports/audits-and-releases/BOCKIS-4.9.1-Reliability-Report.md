# BOCKIS 1.2.10.0 – Unified Settings 4.9.1 · Reliability Hotfix

## Grundlage und Umfang

Basis: BOCKIS-1.2.9.0-Unified-Settings4.9-Stability-Reliability-Komplett.zip. Die Reparaturen von 4.9 bleiben erhalten. Keine Änderung an Settings-HTML/CSS, Menüstruktur, Vorschau, IPC-Schnittstellen oder Installer-Quellcode. Die tatsächliche neue Anwendungsversion 1.2.10.0 ist von 1.2.9.0 unterscheidbar; npm/Lockfile 1.2.10, Settings 4.9.1, Release-Tag v1.2.10.0. Kein Release veröffentlicht.

## Weitere Befunde und Reparaturen

| Befund | Umsetzung | Code |
|---|---|---|
| Gleichzeitige normale Datei-Umbenennungen konnten denselben Zielnamen nach einer vorherigen Existenzprüfung verwenden. | Gemeinsame Serialisierung mit Import/Organisation/Undo; exklusive Hardlink-Anlage bei regulären Dateien, Identitätsprüfung und Entfernen des alten Namens. | lib/file-mutations.js, lib/file-ops.js, lib/organizer.js |
| Gleichzeitige Ordnererstellung konnte bei einem Namenskonflikt unnötig abbrechen. | Exklusives mkdir mit erneuter Namenswahl bei EEXIST. | lib/file-ops.js |
| Hängende symbolische Links wurden mit existsSync nicht erkannt; problematische Windows-Namen waren zulässig. | lstat für Zielprüfung, Validierung von Gerätebezeichnungen, Steuerzeichen und abschließenden Punkten. | lib/file-ops.js |
| Selbstimport über einen Alias konnte vor dem Abbruch Verzeichnisse innerhalb der Quelle erzeugen. | Tatsächlichen Zielpfad über existierende Vorfahren vor mkdir ermitteln; Pfadgrenzen mit path.relative prüfen. | lib/organizer.js |
| Verschachtelte Standardwerte konnten über mehrere loadSettings-Aufrufe dieselben Objekte referenzieren. | Unabhängige tiefe Kopien der Defaults auch bei teilweise vorhandenen Einstellungen. | lib/settings-store.js |
| Release-Prüfer nutzte Teilstring-Suche; widersprüchliche bzw. auskommentierte Werte konnten die Prüfung bestehen. | Exakter Abgleich des vom eigenen Bootstrapper erzeugten Ein-Datei-Manifestformats (CRLF/LF, optionaler Release-Zeitstempel), SHA-512 und Dateigröße; doppelte Felder und Zusatz-Assets werden verweigert. | scripts/release-tools.js |

## Tatsächlich ausgeführte Prüfungen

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

## Grenzen und Entscheidungen

- Reguläre Datei-Umbenennungen verwenden jetzt wie der Organizer exklusive Hardlinks. Auf Dateisystemen ohne Hardlink-Unterstützung kann diese Funktion kontrolliert abbrechen. Kein unsicherer Überschreib-Fallback. Auf NTFS und Netzwerk-/Cloudlaufwerken nativ prüfen. Schlägt das Entfernen des alten Namens fehl, können zwei Namen für denselben Inhalt verbleiben; BOCKIS meldet die beiden Pfade. Kein neues Wiederherstellungsjournal für einfache Umbenennung. Ein plötzlicher Prozessabbruch in dieser Phase kann ebenfalls beide Namen hinterlassen.
- Verzeichnisse und symbolische Links verwenden weiterhin Rename nach Zielprüfung, innerhalb der gemeinsamen Queue. Keine atomare externe NOREPLACE-Garantie für diese Typen; externe Dateisystemänderungen bleiben ein Restrisiko. Papierkorb und Tags sind nicht Teil dieser gemeinsamen Queue. Die Journal-Recovery von 4.9 wurde unverändert weiterverwendet; kein Nachweis einer vollständigen Stromausfallsicherheit.
- Windows-Gerätenamen werden auch in Linux-Tests abgewiesen, weil BOCKIS für Windows vorgesehen ist. Keine Behauptung vollständiger Win32-Dateinamenvalidierung.
- Das Manifest wird gegen das eigene generierte Format geprüft, nicht gegen beliebige YAML-Schemata. Keine Signaturprüfung oder Code-Signierung hinzugefügt. Nicht atomare managerübergreifende Settings-Speicherung bleibt offen.
- Neue Fehlermeldungen sind teilweise deutsch, eine vollständige neue Übersetzungsrunde wurde nicht durchgeführt. Keine Nutzerdateien für Tests verwendet.

## Windows-Abnahme vor Release (noch nicht ausgeführt)

1. In einem Testbenutzerprofil/VM mit Sicherung der BOCKIS-Benutzerdaten testen, nicht an produktiven Dateien. Quellarchiv entpacken und `Build-BOCKIS.bat` starten. Original-Font-Download bestätigen. Alternativ `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`, `npm run release:verify`, `npm run release:checksums`. Online `npm audit` ausführen und Befunde bewerten.
2. Auf NTFS temporäre gleichnamige Dateien importieren und umbenennen; beide Inhalte prüfen, Ordnerkollision testen. Auch FAT/exFAT und Netzlaufwerk prüfen: keine Datenüberschreibung bei kontrolliertem Fehler. Unterbrechung der Organisation und Wiederherstellung nur mit Testdateien durchführen.
3. Kalendernotizen erstellen/ändern/löschen, Neustart und Backup-Restore mit Testdaten. Settings unverändert speichern (kein Workspace-Neuaufbau), geänderte Settings speichern, abbrechen und neu starten; Autostart-Registry mit aktiviertem/deaktiviertem Zustand prüfen.
4. 24 Settings-Untermenüs, Standard-/Expertenmodus, Mehrmonitor/DPI, Dock/Taskleiste, Theme Studio und Connect prüfen. Hardware-Sensoren, Rainmeter, Windhawk, Terminal, Desktop-Recovery und Deinstallation prüfen. Installer/Update-Manifest und Signierung bewerten; erst nach erfolgreicher Abnahme veröffentlichen.

Der Quellstand ist ein weiterer Stabilisierungs-Hotfix, keine vollständige native Windows- oder Produktionsfreigabe.
