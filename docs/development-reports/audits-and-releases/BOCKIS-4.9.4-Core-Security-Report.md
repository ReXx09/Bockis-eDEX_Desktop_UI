# BOCKIS 4.9.4 – Core Cleanup & Security / Source RC3

Basis: BOCKIS 1.2.12.0 / Unified Settings 4.9.3 RC2. Neue Version: 1.2.13.0 (npm 1.2.13), Settings 4.9.4. Keine Änderungen an der Clean-Settings-HTML-, CSS- oder Renderer-Oberfläche. Keine neuen Abhängigkeiten.

## Befunde, Änderungen und Nachweise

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

## Regressionen und Prüfungen

- 15 neue Tests in `test/core-security494.test.js`: Pfadfreigabe nach Wurzelaustausch (inkl. Junction/Symlink), Traversal-Komponenten, IPC-Frame und Dokument-URL, manipulierter/duplizierter Organizer-Plan, Kategorisierung und Dateityp, Undo-Wurzelidentität, Größen-/Dateitypgrenze der Vorschau, Wachstum nach Handle-Prüfung, Hardlink-Failure ohne Verlust, Update-Deadline, URL-Herkunft, Byte-Grenze, Paket-Ausschlüsse, gesperrte Settings-Datei.
- Bestehende Theme-Broadcast-Regression auf die integrierte Architektur umgestellt (kein Standalone-Fenster mehr). Versionsprüfungen an 1.2.13.0 / 4.9.4 angepasst.
- `npm test`: 586 Tests, 584 bestanden, 0 fehlgeschlagen, 2 übersprungen (Crash-Login-Recovery, Dateisystem mit case-insensitive Namenskollisionen).
- 199 JavaScript-Dateien syntaktisch geprüft (Node 22.16.0); i18n: 1371 kanonische Schlüssel für en/de/zh-Hant; Panel-Tour-Manifest gültig.
- `python scripts/settings-central-browser-check.py`: 24 Untermenüs, identischer zentraler Container, genau ein sichtbarer Vorschauinhalt, D-Pad/Farbänderung/Preset/Connect/Update-UI geprüft; keine PageErrors. Simulierte System-IPC, nicht native Electron.
- `npm ci --offline --dry-run --ignore-scripts --no-audit --no-fund`: erfolgreich, 287 Pakete im Trockenlauf; kein vollständiger Installations-/Native-Build.
- `npm audit --json --fetch-retries=0 --fetch-timeout=8000`: EAI_AGAIN für registry.npmjs.org. Offline-Abfrage ohne aktuelle Advisory-Daten ist kein Sicherheitsnachweis.
- Release-Preflight blockiert: fünf Core-Fonts und drei Lizenzdateien fehlen. Font-Prüfung nicht umgangen; keine Font-Dateien neu eingebracht.

## Bewusste Grenzen und Freigabevoraussetzungen

- PathPolicy ist eine zusätzliche Schranke, keine OS-Sandbox für alle Dateifunktionen. Gewollte Terminal-, Datei-Browser-, Import- und Shell-Funktionen besitzen weiter die vorgesehenen Berechtigungen. Externe Pfadänderungen zwischen Prüfung und Nutzung (TOCTOU) bleiben grundsätzlich möglich. Alte Journale ohne Wurzelidentität bleiben aus Kompatibilitätsgründen lesbar; neue Journale haben die zusätzliche Prüfung.
- Hardlink-lose, volumenübergreifende oder unzureichend berechtigte Transfers werden weiterhin abgelehnt. Kein Copy/Unlink-Fallback, da dafür ein anderes absturzsicheres Journal-Protokoll notwendig wäre. Ordner-Rename kann externe gleichzeitige Änderungen nicht portabel vollständig verhindern. FAT/exFAT/SMB/NTFS nativ prüfen.
- Managerübergreifende atomare Settings-/Theme-/Leistungsprofil-Transaktion weiterhin offen. Neue Änderung betrifft nur Fehlerbehandlung beim Lesen der Settings.
- Die Builder-Signatur-Einstellung ist kein Nachweis eines signierten Installers. Kein Installer gebaut, kein Paket veröffentlicht, kein automatisches Update installiert. Signierung und tatsächliche Installations-/Updatekette müssen unter Windows geprüft werden.
- Paket-Ausschlussmuster statisch und per Regression geprüft, kein tatsächlich gebautes ASAR/NSIS-Artefakt inspiziert. Aktives `src/theme-studio.js`, zentrale Settings und `src/connect-rasterizer.html` bleiben im Paket.
- Native Electron/Windows-Prüfung: IPC-Frame-URL in gepackter App, Hardware-Sensoren, DPI, mehrere Monitore, Terminal/PowerShell, Windows-Wiederherstellung, Rainmeter/Windhawk und Installer. CPU-/RAM-Langzeittest aus RC2 bleibt offen.
- Für die native Abnahme: auf Windows `npm run fonts:core`, `npm run release:preflight`, `npm ci`, `npm test`, `npm run dist -- --publish never`; anschließend `npm run release:verify` und `npm run release:checksums`. Signierte Release-Artefakte und Upgrade auf Testsystem getrennt prüfen. Kein Produktionsrelease ohne diese Abnahme.
