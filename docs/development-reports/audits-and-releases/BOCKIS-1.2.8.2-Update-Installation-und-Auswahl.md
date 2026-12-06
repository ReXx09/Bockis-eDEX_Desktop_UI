# BOCKIS 1.2.8.2 – Update-Installation und Update-Auswahl

Stand: 6. Dezember 2026 · Bereich: Updates / Release-Onboarding

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | Update direkt aus BOCKIS installieren („Jetzt installieren“) |
| 06.12.2026 | Update-Auswahl als HUD-Dialog nach dem Boot statt nativer Box davor |
| 06.12.2026 | Keine Fehler mehr im Log durch die Hardware-Sensorabfrage beim Beenden |

## 1. Update-Installation in der App

### Ausgangslage

BOCKIS hat ein neues GitHub-Release nur angekündigt. Der Benutzer musste den Installer selbst herunterladen.

### Lösung

- Wird ein neueres Release gefunden, bietet der Hauptmonitor „Jetzt installieren“ an. Der gleiche Knopf steht unter Einstellungen › Start & Updates.
- Neues Modul `lib/update-installer.js`:
  - Es lädt nur die genau passende Setup-EXE des Releases herunter, und zwar ausschließlich über HTTPS von `github.com` bzw. `*.githubusercontent.com`.
  - Höchstens fünf Weiterleitungen, Leerlauf-Timeout 30 s, Gesamt-Timeout 15 min.
  - Der Download läuft in eine `.part`-Datei. BOCKIS prüft dann die Dateigröße und den von GitHub veröffentlichten SHA-256-Wert.
  - Erst danach stellt BOCKIS den Windows-Desktop wieder her, beendet sich und startet den Installer.
- `lib/update-checker.js` liefert die Installer-Metadaten (Name, Größe, Digest) zum Release mit.
- Fehlt im Release eine passende Setup-Datei oder der Digest, wird das Update nur angekündigt.

### Betroffene Dateien

`lib/update-checker.js`, `lib/update-installer.js` (neu), `main.js`, `preload.js`, `src/renderer.js`, `src/locales/*`, `test/update-checker.test.js`

## 2. Update-Auswahl nach dem Boot-Screen

### Problem

Nach einem Update erschien die Auswahl (aktuelle Konfiguration behalten, BOCKIS Standard, eigenes Preset, später entscheiden) als native Windows-Box. Sie kam schon **vor** dem Boot-Screen, weil `main.js` sie abfragte, bevor überhaupt ein Fenster existierte.

### Lösung

- `main.js` merkt beim Start nur vor, dass eine Auswahl aussteht (`releaseChoicePending`). Das Start-Preset wird weiterhin erst nach der Auswahl angewendet.
- Neue IPC-Handler, die nur der Hauptmonitor verwenden darf:
  - `get-release-choice` liefert Version und Benutzer-Presets.
  - `apply-release-choice` prüft die Auswahl, sichert den aktuellen Zustand (`release-<version>`), speichert und lädt bei einem Preset-Wechsel alle Monitore neu.
  - Eine Auswahl kann nur einmal angewendet werden.
- `src/renderer.js`: Neuer HUD-Dialog `showReleaseChoiceDialog`.
  - Er erscheint, sobald der Desktop aufgebaut ist, im selben Stil wie die übrigen BOCKIS-Dialoge.
  - „Behalten“ ist vorausgewählt. „BOCKIS Standard“ fragt noch einmal nach, „Eigenes Preset“ bietet eine Auswahlliste.
  - „Später entscheiden“ (auch per Esc) fragt beim nächsten Start erneut.
- `lib/release-onboarding.js`: Die alte native Box (`chooseRelease`) ist entfernt.
- Der Einrichtungsassistent beim allerersten Start erschien bereits vorher erst nach dem Boot und ist unverändert.

### Betroffene Dateien

`main.js`, `preload.js`, `src/renderer.js`, `src/organizer.css`, `lib/release-onboarding.js`, `test/release-onboarding496.test.js`

## 3. Hardware-Sensorabfrage beim Beenden

- Beim Beenden lieferte `get-hardware-sensor-data` Fehler wie „BOCKIS wird beendet“ oder „Hardware-Monitor wird beendet“. Electron protokollierte jeden davon als „Error occurred in handler“. Die Fehler waren harmlos, füllten aber das Log.
- Während des Beendens antwortet der Handler jetzt mit einem neutralen Zustand `waiting`, ohne Fehler auszulösen.

## Tests

- `test/release-onboarding496.test.js`:
  - Nur der Hauptmonitor darf die Auswahl abrufen und anwenden.
  - „Behalten“ lädt keine Fenster neu, „Später“ hält die Auswahl offen.
  - „Standard“ und „Eigenes Preset“ lösen bei allen Monitoren ein Neuladen aus.
  - Ungültige oder fehlende Presets werden abgelehnt, eine Auswahl kann nicht doppelt angewendet werden.
  - Der Ablauf in Hauptprozess und Renderer stimmt.
- `test/update-checker.test.js`: Installer-Metadaten, Host-Beschränkung und Prüfsummen.
- `npm test` (Gesamtstand 06.12.2026): 651 Tests, 650 bestanden, 1 übersprungen.

## Windows-Praxistest

1. In `settings.json` die zuletzt gesehene Version auf eine ältere Version setzen und BOCKIS starten. Der Boot-Screen erscheint zuerst, danach der HUD-Dialog auf dem Hauptmonitor.
2. Jede Option einmal durchspielen. Bei Standard und eigenem Preset laden alle Monitore neu, die Sicherung liegt im Preset-Backup.
3. BOCKIS beenden und im Log prüfen, dass keine `get-hardware-sensor-data`-Fehler mehr auftauchen.
4. Update-Installation mit einem echten GitHub-Release testen, das eine Setup-EXE mit Digest enthält.

## Grenzen

- Der Installer ist derzeit unsigniert (`forceCodeSigning:false`). Die SHA-256-Prüfung schützt vor beschädigten oder ausgetauschten Downloads, ersetzt aber keine Codesignatur.
- Die Update-Auswahl und die Installation sind nicht in der echten Electron-App getestet; nur mit Node-Tests.
