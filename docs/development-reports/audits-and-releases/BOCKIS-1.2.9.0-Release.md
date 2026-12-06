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
- Der Windows-Ordnerimport kopiert Inhalte in das reservierte Zielverzeichnis und vermeidet den `EEXIST`-Fehler bei parallelen Imports.
- `release-notes.md` fasst jetzt die nutzerseitigen Änderungen seit dem öffentlichen v1.2.8.0 zusammen: Unified Settings, Themes, Live Grid und Panels, Windows-Integration, Zuverlässigkeit, Touch Portal und Bootscreen. Die Pipeline darf für das bereits veröffentlichte `v1.2.9.0` ausschließlich die Notes aktualisieren; vorhandene Release-Assets werden nicht ersetzt.
- Der Installer-Befehl setzt `--publish never` direkt im npm-Script. Das verhindert, dass npm den Build-Schalter als eigenes Argument verarbeitet; Workflow und Build-Dokumentation verwenden nun denselben funktionierenden Aufruf.

## Prüfung und Build

- `npm run release:preflight`: erfolgreich; Versionen konsistent, fünf Kernschriften vorhanden.
- `npm test`: 657 Tests, 656 bestanden, 1 übersprungen, 0 fehlgeschlagen; i18n- und Panel-Tour-Prüfungen ebenfalls erfolgreich.
- `npm run dist`: Windows-x64-Installer samt Vor- und Nachbereitung erfolgreich erstellt.
- `npm run release:verify`: erfolgreich; PE-Datei und `latest.yml` stimmen überein.
- `npm run release:checksums`: erfolgreich.
- Installer: `dist/Bockis-eDEX-Desktop-UI-Setup-1.2.9.0.exe`, 198.206.976 Bytes.
- SHA-256: `c298bbba3ad867fefe7ef845c20826abff0b6051e71b759030f8deaef77ded48`.

Der Installer ist nicht signiert, da kein Code-Signing-Zertifikat konfiguriert ist.

## CI-Portabilität

Der erste gehostete Windows-Lauf deckte zwei Annahmen in Tests auf: temporäre Verzeichnisse wurden nicht über ihren kanonischen Pfad angesprochen, und ein Quelltext-Test setzte LF-Zeilenenden voraus. Die Test-Fixtures lösen temporäre Verzeichnisse jetzt mit `realpathSync.native` auf; der Renderer-Test normalisiert CRLF.

Der zweite Lauf deckte einen echten Windows-Fehler auf: `fs.cp` erhielt beim Ordnerimport ein Zielverzeichnis, das zuvor zur Kollisionsvermeidung exklusiv angelegt wurde, und antwortete mit `EEXIST`. `lib/organizer.js` kopiert jetzt die Einträge in dieses reservierte Verzeichnis und entfernt einen unvollständigen Import bei einem Fehler. Der gezielte Test einschließlich verschachtelter Ordner und die lokale Gesamtsuite bestehen.

## Veröffentlichung und Kompatibilität

Der vierte GitHub-Actions-Lauf für `v1.2.9.0` auf Commit `81fd937` erstellte den Release-Entwurf. Der fünfte Lauf auf Commit `5445636` aktualisierte ihn, ohne die Assets zu überschreiben. Der sechste Lauf auf Commit `1802e00` bestand mit Windows-Tests, Installer-Build, Paketprüfung, Notes-Synchronisierung und Veröffentlichung.

Nach dem Hinweis, dass die Notes nicht alle Neuerungen seit v1.2.8.0 abdeckten, wurden `release-notes.md`, die Pipeline und deren Dokumentation erweitert. Commit `cf9f645` enthält ausschließlich Notes-/Workflow-/Dokumentationsänderungen; der Tag `v1.2.9.0` wurde darauf gesetzt, damit der bestehende Release-Workflow die öffentlichen Notes kontrolliert aktualisieren kann. Der siebte Lauf [47697011597](https://github.com/ReXx09/Bockis-eDEX_Desktop_UI/actions/runs/47697011597) bestand mit Tests, Windows-x64-Installer-Build, Paketprüfung, Notes-Synchronisierung und idempotentem Publish-Schritt. Der Release ist weiterhin auf GitHub als **Latest** sichtbar und beschreibt jetzt die Änderungen seit v1.2.8.0.

Die Notes-Aktualisierung hat keine Release-Assets ersetzt. Die bestehenden Asset-IDs und SHA-256-Werte blieben erhalten: Setup `842319707` (`04de33b69e8a49420394117df0501e166d2278e2db7317d00b4e88045d5e09ac`), `latest.yml` `842319708` (`43e864b07b2f6bb436b9e9b297f3be89ab3db88f75944636f616564506b204ff`) und `SHA256SUMS.txt` `842319706` (`e4d7393acc55d55f763104bc36bd97805487c6c72e4ebaaec77be4bd4a0865e1`).

Die Updateprüfung verwendet GitHubs `/releases/latest`, das Drafts ausblendet. Das erklärt den Screenshot mit „Keine neue Version verfügbar“. Nach Veröffentlichung lieferte derselbe `fetchLatestRelease`-Pfad `1.2.9.0` samt geprüftem Installer-Asset und SHA-256; der Vergleich bestätigt `1.2.8.3` als älter. Künftige Tags bleiben weiterhin manuelle Drafts.

Vorhandene interne Builds `1.2.9.0` haben dieselbe Versionsnummer und erhalten deshalb keinen Update-Hinweis. Builds `1.2.10.0` bis `1.2.19.0` sind höher; vor einer manuellen Installation darüber die BOCKIS-Konfiguration sichern.
