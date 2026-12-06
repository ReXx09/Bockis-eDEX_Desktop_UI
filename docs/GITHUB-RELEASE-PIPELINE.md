# BOCKIS-eDEX – GitHub Windows Release Pipeline

## Ziel und tatsächlicher Stand

Die wiederhergestellte `.github/workflows/windows-release.yml` baut auf einem GitHub-Windows-Runner einen fertigen **grafischen BOCKIS-Bootstrapper**. Der Nutzer muss kein npm installieren. Tags erzeugen grundsätzlich einen GitHub-Release-Entwurf mit Notes aus dem aktuellen Abschnitt von `release-notes.md`. Auf ausdrücklichen Veröffentlichungswunsch wird `v1.2.9.0` nach erfolgreichem Build und erfolgreicher Paketprüfung veröffentlicht; spätere Tags bleiben Entwürfe. Ein manueller Actions-Start erstellt ausschließlich ein temporär herunterladbares Workflow-Artefakt.

Die wiederhergestellte Pipeline muss nach dem Push auf einem Windows-Runner ausgeführt werden. Ein erfolgreicher Quellcode-Check ersetzt keinen realen Installer-, UI- und Installationstest.

## Vor der ersten Veröffentlichung: verbindliche Aufgaben

1. Die **fünf benötigten Font-Dateien** (`assets/fonts/*.ttf`) und ihre Lizenzen in der Release-Quelle prüfen. Sie sind im aktuellen Repository vorhanden; `release:preflight` bricht bei fehlenden Dateien ab.
2. In GitHub unter **Actions** die Ausführung von Workflows erlauben und unter **Settings → Actions → General → Workflow permissions** sicherstellen, dass der Release-Job seinen `contents: write`-Token erhalten darf (organisationsweite Regeln können es einschränken).
3. Im Repository eine vollständige `package-lock.json` beibehalten; die Pipeline installiert Node-Abhängigkeiten mit `npm ci`.
4. Im Windows-Build den nativen `node-pty`-Build und .NET-Hardware-Helfer prüfen. `windows-2022`, Node 22 und .NET 8 sind im Workflow festgelegt; je nach verwendeter `node-pty`-Version können zusätzliche Visual-Studio-C++-Voraussetzungen oder Build-Anpassungen nötig sein.
5. Drittanbieter-Lizenzen (Windhawk, Rainmeter, Icons, Fonts, Hardware-Monitor) prüfen. Windhawk und Rainmeter sind jeweils auf eine Version und SHA-256-Prüfsumme festgelegt; auch vorhandene Installer werden gegen die Prüfsumme geprüft. Herkunft und Signaturen vor der Veröffentlichung separat prüfen.
6. Release-Installer auf einem echten Windows-11-Testrechner prüfen: Start, Deinstallation, Checkbox-Auswahl, First-Run-Setup, Panels, Sprachen, Multi-Monitor, Windhawk-Ablehnung und Wiederherstellung.
7. Für öffentliches Vertrauen die Code-Signierung einrichten. Die aktuelle Anwendung erzwingt keine Signatur; Windows SmartScreen kann warnen. Die neue Pipeline signiert **nicht** selbstständig. Besonders der nachträglich verpackte C#-Bootstrapper müsste **nach** dem Wrapper-Build signiert werden; die vorhandene Pipeline macht dies nicht.

## Testlauf ohne Veröffentlichung

GitHub → **Actions** → **BOCKIS Windows Installer** → **Run workflow**. Nach erfolgreichem Lauf liegt die EXE als Workflow-Artefakt unter dem Job. Noch kein Release für normale Endnutzer.

## Versions-Release vorbereiten

Die drei Versionsfelder `displayVersion`, `shortVersionWindows`, `build.buildVersion` in `package.json` müssen gleich sein. Dann einen Tag nach Schema `v<displayVersion>` pushen, z.B. `v1.2.9.0` für diese Quelle. Der Preflight blockiert einen falschen Tag.

Nach erfolgreichem Build legt die Pipeline einen **Draft Release** mit folgenden Dateien an:

- `Bockis-eDEX-Desktop-UI-Setup-<version>.exe` – der C#-Bootstrapper mit enthaltenem NSIS-Payload, nicht der rohe NSIS-Installer
- `latest.yml` – aktuell vom Wrapper erzeugte Update-Metadaten; **noch kein Nachweis für einen funktionierenden automatischen Updater**
- `SHA256SUMS.txt` – SHA-256 für EXE und Manifest

Die Notes eines Releases werden aus dem aktuellen Abschnitt von `release-notes.md` übernommen. Bei erneutem Tag-Build wird ein vorhandener Entwurf aktualisiert, ohne seine geprüften Assets zu überschreiben. Für das bereits veröffentlichte `v1.2.9.0` darf die Pipeline ausnahmsweise die Notes aktualisieren, ebenfalls ohne Assets zu ersetzen; andere öffentliche Releases bleiben geschützt. Der Publish-Schritt ist für diesen Tag idempotent und lässt ein bereits öffentliches Release unverändert. Künftige Tags bleiben manuelle Drafts. Eine zusätzliche manuelle Windows-Abnahme bleibt für künftige Releases empfohlen.

## Technischer Ablauf

1. `release:preflight` prüft Font-Dateien, Versionskonsistenz und Tag.
2. `npm ci` installiert die abhängigen Build-Tools.
3. `npm run i18n:check`, `npm test` müssen bestehen.
4. `npm run dist` führt den vorhandenen `predist`- und `postdist`-Ablauf aus: Assets, native Module, Windhawk- und Rainmeter-Installer, .NET-Helfer, NSIS-Setup und danach den grafischen C#-Bootstrapper. `--publish never` ist fest im npm-Script gesetzt, damit npm den Schalter nicht als eigenes Argument interpretiert.
5. `release:verify` prüft die fertige PE-Datei, deren Größe und die zu ihr passende `latest.yml`.
6. `release:checksums` schreibt Prüfsummen und der Workflow lädt die drei Artefakte hoch.
7. Nur bei einem gepushten Tag erstellt oder aktualisiert ein separater Job einen Release. Bestehende Drafts und ausschließlich die Notes des öffentlichen `v1.2.9.0` können aktualisiert werden; Installer-Assets eines bestehenden Releases werden dabei nicht ersetzt. Für `v1.2.9.0` veröffentlicht ein zusätzlicher, exakt auf diesen Tag begrenzter Job einen Draft oder lässt ein bereits veröffentlichtes Release unverändert.

## Grenzen und bewusst nicht enthalten

- Kein automatischer, unbeaufsichtigter Windows-Update-Installer; die bestehende eDEX-Updateprüfung kann GitHub Releases anzeigen, eine erprobte Selbstaktualisierung braucht weitere Tests.
- Keine automatische Windhawk-Mod-Installation oder Windhawk-Aktivierung durch den GitHub-Build. Die vom Nutzer ausgewählten Optionen im installierten Setup bleiben maßgeblich.
- Windhawk wird im interaktiven Setup nur nach ausdrücklicher Zustimmung installiert; stille Installationen setzen eine bereits vorhandene Windhawk-Installation voraus.
- Keine automatische Freigabe oder Garantie, dass native Tests auf GitHub bestehen: Bei Fehlern gibt es keinen Release-Entwurf.
- GitHub Actions führt Workflows erst aus, nachdem diese Dateien im GitHub-Repository liegen. Das ZIP allein erzeugt noch keinen GitHub-Release.

## Hilfsbefehle

```powershell
npm run release:preflight
npm ci
npm test
npm run dist
npm run release:verify
npm run release:checksums
```
