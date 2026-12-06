# BOCKIS v1.2.9 – Release-Vorbereitung

## Versionsschema

- npm-Version: `1.2.9`
- Windows-, Anzeige- und Installer-Version: `1.2.9.0`
- GitHub-Tag: `v1.2.9.0`
- Settings-Version bleibt `4.9.10`.

Die vierstellige Windows-Version und der Tag folgen dem bestehenden Release-Preflight; die öffentliche/npm-Version bleibt die angefragte `1.2.9`.

## Release-Inhalt

- Die Anwendungsversion erscheint dynamisch im Bootscreen und im Abschlussbild.
- Touch Portal Connect v16 unterstützt die Auswahl aktiver BOCKIS-Paneltypen und 21 zusätzliche Live-Gauge-PNG-States.
- Der Installer-Befehl setzt `--publish never` direkt im npm-Script. Das verhindert, dass npm den Build-Schalter als eigenes Argument verarbeitet; Workflow und Build-Dokumentation verwenden nun denselben funktionierenden Aufruf.

## Prüfung und Build

- `npm run release:preflight`: erfolgreich; Versionen konsistent, fünf Kernschriften vorhanden.
- `npm test`: 657 Tests, 656 bestanden, 1 übersprungen, 0 fehlgeschlagen; i18n- und Panel-Tour-Prüfungen ebenfalls erfolgreich.
- `npm run dist`: Windows-x64-Installer samt Vor- und Nachbereitung erfolgreich erstellt.
- `npm run release:verify`: erfolgreich; PE-Datei und `latest.yml` stimmen überein.
- `npm run release:checksums`: erfolgreich.
- Installer: `dist/Bockis-eDEX-Desktop-UI-Setup-1.2.9.0.exe`, 198.205.440 Bytes.
- SHA-256: `cf43ad9a9824e5fe0d7bbcc188670794e9adbb8f8ab29558c3b89b0b9b40e2f5`.

Der Installer ist nicht signiert, da kein Code-Signing-Zertifikat konfiguriert ist.

## Veröffentlichung und Kompatibilität

Der Installer wurde lokal gebaut und verifiziert, aber nicht auf GitHub veröffentlicht. Die GitHub-Actions-Pipeline erstellt erst nach einem Commit und dem Push des Tags `v1.2.9.0` einen Release-Entwurf; Veröffentlichung bleibt manuell.

Vorhandene interne Builds `1.2.9.0` haben dieselbe Versionsnummer und erhalten deshalb keinen Update-Hinweis. Builds `1.2.10.0` bis `1.2.19.0` sind höher; vor einer manuellen Installation darüber die BOCKIS-Konfiguration sichern.
