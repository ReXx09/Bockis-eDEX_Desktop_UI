# BOCKIS-eDEX Desktop UI – Folgeaudit und Codevergleich

**Datum:** 29.11.2026  
**Aktuelle Quelle:** `Bockis-eDEX_Desktop_UI-master (1)(2).zip`  
**Vergleichsquelle:** `Bockis-eDEX_Desktop_UI-master(2).zip`  
**Vergleichsdokument:** `BOCKIS-Repository-Codeaudit-2026-11-29.md`  
**Methode:** ZIP-Inhaltsvergleich anhand Dateihashes, Quellcode-/Diff-Inspektion, JavaScript-Syntaxprüfung, Sprach- und Tourvalidator, Release-Preflight und komplette projektseitige Unit-Tests. Beide Quell-ZIPs wurden unverändert belassen. Kein Windows-Electron-Laufzeittest und kein GitHub-Actions-Runner.

## Management-Zusammenfassung

Der neue Stand ist **merklich stabiler**. Die alten Buildblocker und Testfehler sind beseitigt: `npm run i18n:check` besteht mit 553 Schlüsseln je Sprache (zuvor 435); die vollständige Testausführung `npm test` besteht mit 215 erfolgreichen Tests, 0 Fehlern und 2 übersprungenen Tests (zuvor 180 erfolgreich, 2 fehlgeschlagen, 6 abgebrochen, 2 übersprungen). Die fehlende GitHub-Actions-Workflow-Datei ist jetzt enthalten. Die Panel-Speicherung wurde zusammengeführt und die Windows-Registry wird nach einem Schreibvorgang zurückgelesen.

Noch nicht gelöst sind **echte atomare Cross-Monitor-Transfers**, eine zuverlässige Windows-11-Capability-Prüfung für jedes Feature, eine automatisch rückgängig gemachte native Windows-Theme-Testfunktion sowie eine durchgehend interaktive Desktop-Theme-Vorschau. Die Oberfläche enthält weiterhin unübersetzte Literaltexte. **Für einen öffentlichen Windows-Installer fehlt außerdem ein erfolgreicher echter Windows-CI-Build mit Installations- und Rücknahmetest.**

## Messbare Prüfung

| Merkmal | Vorher | Jetzt |
|---|---:|---:|
| ZIP-Einträge (inkl. Ordner) | 296 | 299 |
| Dateien (ohne Ordner) | 268 | 269 |
| Modifizierte gemeinsame Dateien | – | 29 |
| Neu hinzugefügt | – | `.github/workflows/windows-release.yml` |
| ZIP-CRC `testzip()` | OK | OK |
| `node --check` | 96/96 OK | 96/96 OK |
| `npm run i18n:check` | Fehlgeschlagen (3 Module) | OK: 553 Schlüssel in en/de/zh-Hant |
| `npm run panel-tour:check` | OK | OK |
| `npm run release:preflight` | OK | OK: Version 1.2.7.9; 5 Fonts |
| Vollständige Testsuite | 180 OK / 2 Fehler / 6 Abbrüche / 2 übersprungen | **215 OK / 0 Fehler / 0 Abbrüche / 2 übersprungen** |

Versionskontrolle: `GITHUB_REF_NAME=v1.2.7.9` akzeptiert; `v1.2.7.8` wird vom Release-Preflight korrekt abgelehnt. Die Syntax/Struktur von `.github/workflows/windows-release.yml` lässt sich lokal einlesen; dies ist **kein** GitHub-Runner-Erfolg.

## Vergleich zu allen zwölf Befunden des ersten Audits

| Alte Nr. | Vorherige Feststellung | Status | Nachweis in der neuen ZIP / verbleibende Maßnahme |
|---|---|---|---|
| **1** | Veraltete generierte Sprachmodule | **Behoben** | `src/locales/{en,de,zh-Hant}.{json,js}` synchron; `npm run i18n:check` erfolgreich mit 553 Schlüsseln. |
| **2** | Mehrere nicht abgewartete Panel-Layout-Speicherungen | **Im normalen Panel-Setup behoben; Transfer-Risiko offen** | `src/renderer.js:3138-3184`: kombiniert globale Settings + `displayLayout` in einem `await window.edex.saveSettings(...)`; `main.js:1393-1429` speichert den kombinierten Patch. Zur Mehrmonitorübertragung siehe neuen P1-Befund. |
| **3** | `.github/workflows/windows-release.yml` fehlt | **Im Quellarchiv behoben; Betrieb nicht verifiziert** | Workflow mit manuellem Build, Tag-Build und anschließendem Entwurf statt Auto-Publishing vorhanden. Kein Windows-Runner in dieser Umgebung. |
| **4** | Windows-Theme meldet Erfolg ohne Registry-Verifikation | **Weitgehend behoben, sichtbare Wirkung weiterhin nicht messbar** | `lib/windows-theme-registry.js:130-154` liest Werte nach dem Schreiben zurück; `main.js:1282-1365` liefert `registryWritten`, `registryVerified`, `visibleEffect: "unverified"`. Bei der sichtbaren Windows-Darstellung ist das ausdrücklich kein Nachweis. |
| **5** | Keine Windows-Build-/Feature-Erkennung | **Teilweise behoben** | `lib/windows-theme-manager.js:56-69`: einfacher Build-Check für Taskleisten-Ausrichtung/-Größe und Markierung „experimental“. Für andere Features wird grundsätzlich „available“ zurückgegeben; Anforderungen wie Dark Mode, OS-Edition, Explorer-Verhalten und sichtbare Wirksamkeit werden nicht umfassend ermittelt. |
| **6** | „Testen“ ändert Registry dauerhaft | **Teilweise entschärft, weiterhin offen** | `src/theme-studio.js:471-496` fordert nun explizite Bestätigung; manuelles Restore ist vorhanden. `main.js:1295-1310` führt den Registry-Eingriff aber weiterhin aus, ohne automatisches Rollback oder Zeitablauf. |
| **7** | Panel-Tour ohne existierendes Panel startbar | **Behoben** | `src/renderer.js:2754-2764, 7034-7041` und `src/panel-tour/panel-tour.js:52-61` prüfen vorhandenes, verbundenes Panel; `openPanelSetup` weist ungültige IDs zurück (`2773-2786`). |
| **8** | Desktop-Theme-Vorschau nicht kontinuierlich | **Offen, jetzt korrekt dokumentiert** | `src/theme-studio.js:327-344` aktualisiert die Studio-Miniatur, `1066-1069` sendet eine separate Desktop-Vorschau; Hilfezeile `:55-56` beschreibt dieses Verhalten nun transparent. Optionaler Debounce-Modus plus sicherer Reset fehlt. |
| **9** | Hartkodierte UI-Sprachtexte | **Teilweise behoben** | Viele Panel-Setup-/Theme-Studio-Texte auf `data-i18n` umgestellt. Weiterhin feste Texte z. B. `src/theme-studio.js:29-35, 51-57, 1064, 1098` und `main.js:1517-1522`; Sprachwechsel kann hier gemischt erscheinen. |
| **10** | Hardware-Testpfad und Electron-Import-Test schlagen fehl | **Im aktuellen Testlauf behoben** | `test/hardware-monitor.test.js` nutzt jetzt plattformgerechten Pfadvergleich; `lib/file-ops.js` lädt Electron für den Papierkorbpfad verzögert. 215/217 Tests erfolgreich, 2 regulär übersprungen. |
| **11** | Doku, Font-Hinweise, Update-Signierung | **Doku verbessert; Signierung weiter offen** | `docs/GITHUB-RELEASE-PIPELINE.md` beschreibt Font-Präsenz und Version 1.2.7.9 jetzt korrekt; Font-Dateien inkl. `OFL.txt` existieren. `package.json:91,103` enthält weiterhin `forceCodeSigning:false` und `verifyUpdateCodeSignature:false`; keine signierte Windows-Release-EXE geprüft. |
| **12** | Doppelte Spread-Anweisung in Tour | **Behoben** | `src/panel-tour/panel-tour.js:18-25` enthält nur noch einen `move-panel`-Eintrag. |

## Neue bzw. verbleibende Risikobefunde

### P1 – Monitorübertragung ist noch nicht über beide Displays atomar

**Dateien:** `src/renderer.js:3150-3213`, `:7537-7574`; `main.js:1512-1567`.  
**Ablauf:** Bei einer Panel-Verschiebung wird das Ziel zuerst informiert; der Zielrenderer legt das Panel an und wartet auf `persistLayout()` (`:7551-7558`). Danach bestätigt er den Empfang. **Erst danach** entfernt der Quellrenderer sein Panel und speichert den Quellzustand (`:3158-3184`). Wenn die Quelle dann nicht speichern kann, stellt sie das Panel lokal wieder her; das Ziel kann es bereits dauerhaft besitzen. Der Code warnt in diesem Fall ausdrücklich, bietet aber keine automatische koordinierte Rücknahme. Der Fall ist bereits in `test/panel-tour.test.js:317-329` getestet; es handelt sich also um eine **bekannte, noch nicht vollständig gelöste Konsistenzlücke**, nicht um einen unentdeckten Testfehler.

**Empfehlung:** Zweiphasiges Transferprotokoll (prepare/reserve → Quellspeicherung → Ziel-Commit bzw. koordinierte Wiederherstellung), persistierte Transfer-ID und Wiederanlauf-Reconciliation. Zusätzlich Windows-Mehrmonitor-Absturztests. Die bestehende Warnung beibehalten, bis das Protokoll tatsächlich robust ist.

### P1 – Windows-Theme-Capabilities nur grob modelliert

**Dateien:** `lib/windows-theme-manager.js:56-69`, `src/theme-studio.js:437-500`, `main.js:1249-1255`.  
Windows-Buildgrenzen werden für zwei Schalter ermittelt. Die übrigen sechs Features werden auf Windows zunächst als „available“ geführt; daraus folgt nicht, dass sie sichtbar wirken. `TaskbarSi` bleibt ausdrücklich experimentell. Für nicht aktiviertes Windows 11 lässt sich das Verhalten damit nicht verlässlich vorhersagen.

**Empfehlung:** Statusklassen `supported`, `experimental`, `unknown`, `not-supported`, Voraussetzungen pro Feature und tatsächliches Read-back getrennt; Windows-Version, Dark Mode und Explorerauswirkungen in der Oberfläche erklären. Niemals „sichtbar angewendet“ allein aus dem Registry-Read-back ableiten.

### P1/P2 – „Windows-Anpassung testen“ ist weiterhin kein temporärer Test

**Dateien:** `src/theme-studio.js:471-496`; `main.js:1295-1310`.  
Die neue Bestätigung ist gut. Sie ersetzt aber keine automatische Wiederherstellung beim Timeout, Studio-Schließen oder nach Absturz. Für den Nutzer sollte das eindeutig heißen: **„Registrywert ändern (bis zur Wiederherstellung)“**, solange keine gesicherte Revert-Mechanik existiert.

**Empfehlung:** Zusätzlicher Bestätigungs-/Countdown-Dialog mit Wiederherstellungsjournal und Crash-Recovery, nur wenn auf Windows verifiziert.

### P2 – Release-Metadaten widersprechen optionaler Windhawk-Auswahl

**Datei:** `.github/workflows/windows-release.yml:74`.  
Der automatisch erzeugte Release-Text enthält: `Windhawk is required by the installer and requires user consent; the mods and color synchronization are optional.` Das kann Nutzer missverständlich informieren, weil in der bisherigen Produktbeschreibung die Windhawk-Installation ausdrücklich optional und zustimmungsabhängig ist. Tatsächlich ist zu klären, ob Windhawk lediglich als angebotenes Setup-Paket gebündelt ist oder eine Pflichtkomponente darstellt.

**Empfehlung:** Release-Text mit dem wirklichen Installerverhalten abgleichen und Windhawk nicht als verpflichtend bezeichnen, falls der Nutzer ablehnen kann.

### P2 – UI-Sprachmigration weiter vervollständigen

**Dateien:** `src/theme-studio.js:29-35, 51-57, 1064, 1098`, `main.js:1517-1522`, weitere dynamische Meldungen.  
Das Erweitern von 435 auf 553 kanonische Schlüssel ist ein sehr guter Schritt, deckt aber nicht alle statischen oder dynamischen Oberflächentexte ab.

**Empfehlung:** Lint-/Testregel, die neu hinzugefügte unübersetzte sichtbare Texte in Renderer und Studio prüft, und Erweiterung der `data-i18n`-Abdeckung.

### P2 – Kontinuierliche eDEX-Desktop-Vorschau bleibt ein Designwunsch

**Datei:** `src/theme-studio.js:327-344, 1066-1069`.  
Die Minivorschau reagiert, die Desktop-Übertragung erfolgt nur per eigener Aktion. Das ist **kein neu eingeführter Crash**, sondern ein ausdrücklich dokumentierter Funktionsumfang.

**Empfehlung:** Optionaler Umschalter „Desktop-Live-Vorschau“, entprellte Änderungen, Sicherung ursprünglicher Theme-Werte, Reset bei Schließen und Crash; niemals ungefragt Windows-Registry verändern.

### P1 vor Veröffentlichung – Code-Signierung und echte Windows-Abnahme

**Dateien:** `package.json:91,103`, `docs/GITHUB-RELEASE-PIPELINE.md`, `.github/workflows/windows-release.yml`.  
Workflow ist vorhanden und Quellen-Preflight funktioniert; es gibt **noch keinen Nachweis**, dass der auf Windows gebaute C#-Bootstrapper, NSIS-Nutzlast, native `node-pty`-Module und .NET-Hardware-Helfer fehlerfrei zusammenarbeiten. Signierung des endgültigen Wrappers fehlt.

**Empfehlung:** Windows-Runner manuell auslösen, Artefakt herunterladen, Windows-11-Installation/Deinstallation, Windhawk-Opt-out, Mehrmonitortransfer, Tour und Theme Recovery durchtesten; anschließend Code-Signierung und sichere Update-Metadaten einrichten.

## Empfohlene nächste Schritte

1. **P1:** Monitorübertragung mit wiederherstellbarer Cross-Monitor-Transaktion absichern; Fehlerfall *Ziel gespeichert, Quelle scheitert* automatisch behandeln.
2. **P1:** Einen echten manuellen GitHub-Actions-Windows-Build ausführen und Installations-/Deinstallationsprüfung dokumentieren; Code-Signierung der finalen Bootstrapper-EXE planen.
3. **P1:** Windows-Theme-Capability-Status und die nicht automatisch rücksetzbare Test-Aktion eindeutig darstellen. Danach auf einem aktivierten und – soweit rechtlich zulässig – nicht aktivierten Windows 11 die sichtbaren Änderungen testen.
4. **P2:** Release-Text zu Windhawk korrigieren und verbleibende UI-Literaltexte übersetzen.
5. **P2:** Optional kontinuierliche eDEX-Theme-Live-Vorschau bauen, mit sicherem Abbruch.

## Prüfgrenzen

- Die neue Quelle wurde **nicht geändert**.
- Keine `npm ci`-Installation, kein `npm run dist`, kein C#-/NSIS-/Electron-Build und keine Windows-11-Sichtprüfung.
- Zwei Tests werden absichtlich übersprungen: ein Desktop-Wiederherstellungstest und ein Dateisystem-Casing-Test. Sie sind **nicht** als bestanden zu werten.
- Die neuen Testfälle belegen die spezifizierte JavaScript-Logik, nicht automatisch die physische Multi-Monitor- oder Windows-Theme-Wirkung.

**Gesamturteil:** Der Code ist gegenüber dem früheren Audit wesentlich verbessert und die **Quellcode-/Unit-Test-Basis derzeit grün**. Für einen öffentlichen Installer ist weiterhin die Windows-Abnahme notwendig. Priorität haben der Cross-Monitor-Fehlerfall und die Genauigkeit der Windows-Theme-Statusmeldungen; das ausstehende Lizenzproblem von Windows 11 lässt sich durch eDEX-Personalisierung nicht beheben oder umgehen.
