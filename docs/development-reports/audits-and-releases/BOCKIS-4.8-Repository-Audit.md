# BOCKIS 1.2.8.1 – Repository-Audit / Unified Settings 4.8

## Prüfgrundlage und Grenzen
Archiv: `BOCKIS-1.2.8.1-Unified-Settings4.8-Clean-Settings-Komplett.zip`
SHA-256: `610f5c34d30550c58d368775459a16dc4048fa010944aa5944fa3a5ce232e40d`

Unveränderte Archivkopie in temporärem Verzeichnis. Keine Änderungen am ausgelieferten Projekt, keine Eingriffe in reale Benutzerdateien. Repositoryweite automatisierte Prüfung, gezielte statische Analyse der Hauptprozesse, Settings, Dateioperationen, Speicherpfade, IPC, Connect, Build und Recovery. Keine vollständige manuelle Zeilenprüfung aller Dateien. Umgebung: Linux, Node 22.16.0, npm 10.9.2, Chromium mit simuliertem Electron-Bridge-API. Native Windows-/Electron-/Registry-/Hardware-/Installer-Abnahme nicht möglich. Kein .NET SDK und keine installierten Projektabhängigkeiten im Archiv. Keine belastbare aktuelle Online-CVE-Prüfung: Offline-npm-audit lieferte null Treffer, ist aber keine Entwarnung.

## Erneut ausgeführte Prüfungen
- ZIP: `unzip -t` erfolgreich; 443 Dateien nach Extraktion.
- `npm test`: 520 Tests, 518 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash/Login-Recovery, Dateisystem mit case-insensitive Theme-Namen). 72 `*.test.js` Dateien.
- `node --check`: alle 188 JavaScript-Dateien erfolgreich.
- `npm run i18n:check`: 1371 kanonische englische Schlüssel, en/de/zh-Hant vollständig.
- `npm run panel-tour:check`: erfolgreich.
- `python scripts/settings-central-browser-check.py`: 24 Untermenüs, ein identischer sichtbarer Settings-Vorschaucontainer; keine pageerror-Meldung; Farbänderung, D-Pad, Windows-Simulation, Preset-Vergleich, Connect und Updateprüfung über Mocks. Das Skript schaltet den Expertenmodus ein; keine neue vollständige Standardmodus-Abnahme in diesem Audit.
- `npm run release:preflight`: fehlgeschlagen (fünf fehlende Fonts). Das offizielle Fonts-Restore-Skript und die CI-Vorstufe sind vorhanden.

## Befunde (Pfade und Zeilen beziehen sich auf das Originalarchiv)

### F01 Hoch – Kollision bei parallelen Importen
`lib/organizer.js:16–24,329–349`; `main.js:2937–2942`.
`uniqueDest()` prüft nur Existenz, reserviert keinen Namen; `copyFile` ohne `COPYFILE_EXCL`. Zwei parallele Importe gleichnamiger Dateien in denselben Zielordner melden Erfolg für denselben Pfad. In fünf temporären Testdurchläufen entstand jeweils nur eine Zieldatei. Originalquellen bleiben beim Import bestehen, die Zielkopie einer Quelle wird aber überschrieben. Abhilfe: atomare exklusive Zielerstellung, Wiederholung bei EEXIST, Serialisierung pro Ziel; analoge Prüfung für Verzeichnisse und Organisation/Rückgängig. Regression: zwei unterschiedliche Inhalte bleiben erhalten, zwei unterschiedliche Zielpfade, auch auf Windows.

### F02 Hoch – Leere Organisation vernichtet vorherigen Undo-Verlauf
`lib/organizer.js:233–268,287–327`. Erst `example.txt` organisieren, danach dasselbe leere Verzeichnis erneut organisieren: erster Vorgang 1 Datei, zweiter 0, anschließend Undo 0; Originalpfad fehlt weiterhin. Die Datei selbst bleibt im Archivordner. Ursache: leeres Journal ersetzt das frühere gültige Journal. Abhilfe: leere Pläne vor Journalerstellung abbrechen; Regression für 0 Dateien und Fehlerfälle.

### F03 Hoch – Crash-Recovery für Datei-Organizer unvollständig
`lib/organizer.js:245–279,287–327`; `main.js:123–125,2926–2935`. Ausführung legt temporäres `.active`-Journal an; normales Undo kennt nur festen Journalpfad. Simuliertes verwaistes `.active`-Journal wird ignoriert (`undone:0`). Ein echter Prozessabsturz auf Windows wurde nicht ausgeführt. Abhilfe: aktive Journale beim Start prüfen, eindeutige Recovery anbieten; konfliktbehaftete Pfade nie automatisch überschreiben. Journal und Datenbewegung konsistent gestalten; parallele Vorgänge serialisieren.

### F04 Hoch – Beschädigte Kalenderdaten still überschrieben
`lib/calendar-store.js:8–22,24–36`. Ungültiges JSON geschrieben, `addNote` aufgerufen. Alte Datei wird durch neues JSON ersetzt, keine Sicherung. Abhilfe: Fehler sichtbar melden, korrupte Datei quarantänisieren, atomar schreiben, Wiederherstellung ermöglichen.

### F05 Mittel – Kalender-IDs nicht eindeutig
`lib/calendar-store.js:24–36,55–61`. Mit kontrolliert identischer Millisekunde zwei Notizen angelegt; beide `n12345`. Löschen einer ID entfernt beide. Aktualisieren würde ebenfalls beide treffen. Abhilfe: UUIDs und Migration/Deduplizierung älterer IDs.

### F06 Mittel – Laden unvalidierter Skalierwerte
`lib/settings-store.js:176–220` (Speichern validiert an 522 ff.). `{"uiScale":"bad"}` in temporärer Einstellungsdatei wird geladen und liefert `bad`. Abhilfe: Normalisierung beim Laden und Speichern gemeinsam verwenden; Tests für Typen, Grenzen, NaN-ähnliche Zeichenketten und Migration. Keine konkrete Windows-Darstellungsstörung in diesem Test gemessen.

### F07 Mittel – Unnötiger Desktop-Neuaufbau bei unveränderten Settings
`src/renderer.js:8888,8982,8999,9047–9058,4959–4975,6207–6243`. `needsGeneral` ist beim ersten Speichern ohne offene Performanceänderung auch ohne allgemeine Änderungen wahr; `skipRebuild` ist bei 0 geänderten Feldern falsch. Dadurch kann der Desktop unnötig neu aufgebaut werden; `buildLayout` stoppt Plugin-Runtimes und Effekte, löst ggf. Task-Dock-Embed; `bindTerminal` erzeugt Terminal-UI-Instanzen neu. Kein Beleg für Verlust der tatsächlichen PTY-Sitzung. Abhilfe: No-op-Speicherung nur schließen, gezielte inkrementelle Aktualisierung; Regression mit laufenden Panels und eingebetteten Fenstern.

### F08 Mittel – Autostart und persistierte Settings können auseinanderlaufen
`main.js:1856–1867`. `app.setLoginItemSettings` vor `saveSettings`. Schlägt die Persistenz danach fehl, gibt es an dieser Stelle keinen Rollback der Login-Item-Änderung. Statischer Befund, Windows-Fehlerpfad nicht nativ reproduziert. Abhilfe: abgesicherter Commit mit Rollback oder Abgleich; fehlgeschlagene Teilaktionen klar melden.

### F09 Mittel – Tray-Connect-Vorschau weiterhin separat
`main.js:404`; `lib/connect-preview.js:19–23`. Tray-Menü öffnet ein eigenes PNG-Fenster. Zentrale Settings- und Theme-Studio-Vorschau funktioniert im Browser; `main.js:2046–2058` leitet Theme Studio in die Settings. Wenn die Ein-Fenster-Vorgabe appweit gelten soll, Tray-Einstieg ebenfalls zum bestehenden Connect-Menü umleiten. Veraltete `lib/settings-preview-window.js` und zugehörige UI-Dateien sind weiterhin im Archiv; keine aktive Verwendung allein aus ihrer Existenz ableiten. Die Tray-Vorschau könnte eine bewusst separate Diagnosefunktion sein – Umfang der Vorgabe beachten.

### F10 Build-Blocker – Pflichtfonts fehlen
`assets/fonts/`: nur OFL.txt; `scripts/release-tools.js:18–37`. Fehlend: press-start-2p.ttf, rajdhani-500.ttf, rajdhani-600.ttf, rajdhani-700.ttf, share-tech-mono.ttf. `npm run fonts:core` bzw. `Build-BOCKIS.bat` kann sie laut vorhandenem Buildpfad wiederherstellen. Kein Download in diesem Audit. CI führt Restore vor Preflight aus. Daher kein Nachweis eines CI-Buildfehlers nach erfolgreichem Restore.

## Weitere Risiken / Empfehlungen (nicht als reproduzierte Fehler gewertet)
- Main und Renderer sind Monolithen (3904 bzw. 9704 Zeilen): schrittweise Aufteilung in Settings-Controller, Vorschau, Persistenz, native Integrationen; nicht gleichzeitige Komplettneuschreibung.
- Speichern der verschiedenen Manager nicht atomar; Teilfehler berücksichtigen. Keine neue visuelle Komplexität hinzufügen.
- `main.js:2528–2563` terminal-run sammelt stdout/stderr ohne Größenlimit im Speicher, trotz 30s Timeout. Begrenzung bzw. Streaming prüfen; kein Lasttest durchgeführt.
- `lib/app-log.js` redigiert strukturierte Details nach Schlüsseln, aber freie Console-Strings nicht. Keine nachgewiesene Offenlegung; zentrale Log-Redaktion prüfen.
- `package.json:94,106` Code-Signing nicht erzwungen und Update-Signaturprüfung deaktiviert; CI setzt `CSC_IDENTITY_AUTO_DISCOVERY=false`. Updatechecker meldet lediglich verfügbare Releases, kein Nachweis eines unsicheren Auto-Installers. Signierung und Prüfstrategie vor öffentlichen Releases definieren.
- Alle 4.x ZIPs verwenden dieselbe App-Version 1.2.8.1; `main.js:2,784–804` Updatevergleich verwendet diese Version. Unterschiedliche Builds daher nicht als Updates erkennbar, gleicher Installer-Dateiname. Eigenständige Release-Versionen/Tags oder eindeutige Buildkennung einführen.
- Positiv: Sandbox, contextIsolation, webSecurity, deaktivierte Node-Integration, blockierte Fenster-Navigation, Hauptframe-IPC-Check; lokale Connect-API 127.0.0.1, Bearer-Token mit timingSafeEqual. Keine vollständige Sicherheitszertifizierung oder Penetrationstest.
- Windows-Tests noch erforderlich: Wiederherstellung nach Crash/Abmeldung, DPI/Mehrmonitor, Hardwarehelper/PawnIO, Rainmeter/Windhawk, Taskbar/Dock und native Embeds, Terminal/SSH, echter Installer und Deinstallation, Signierung, reale Touch-Portal-Verbindung.

## Empfohlene Reihenfolge für 4.9 Stabilisierung
1. F01–F06: Datenintegrität, Journale und Normalisierung; neue Regressionstests.
2. F07–F09: No-op-Save, Autostart-Konsistenz, zentrale Settings-Vorschau auch über Tray; keine neuen Settings-Elemente.
3. Fonts wiederherstellen, eindeutige Buildkennung, Abhängigkeiten online und CI Windows prüfen, Installer testen/signieren.
4. Stabilitäts-Abnahme auf Windows und erneute vollständige Tests. Erst danach weitere Features.

## Ergebnis
Die bestehende Testsuite ist grün; die unabhängigen Fehlerproben zeigen relevante Abdeckungslücken. Das Archiv ist nicht als produktionsreif oder vollständig fehlerfrei freigegeben. Keine Projektänderung vorgenommen.
