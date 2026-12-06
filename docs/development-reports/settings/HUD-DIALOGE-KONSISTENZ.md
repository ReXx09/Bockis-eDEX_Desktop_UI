# BOCKIS 1.2.8.2 – Einheitliche HUD-Dialoge und reparierte Übersetzungstexte

Stand: 6. Dezember 2026 · Bereich: Dialoge / Sprachkataloge

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | 20 native `confirm`/`alert`-Aufrufe und die Namensabfragen auf den HUD-Dialog umgestellt |
| 06.12.2026 | Als `?` gespeicherte Zeichen in de/en/zh-Hant repariert, Schutztest ergänzt |
| 06.12.2026 | Update-Auswahl ebenfalls als HUD-Dialog (siehe [Update-Report](../audits-and-releases/BOCKIS-1.2.8.2-Update-Installation-und-Auswahl.md)) |

## Problem

- Bestätigungen und Hinweise erschienen teils im BOCKIS-HUD-Stil, teils als native Windows- oder Browser-Boxen.
- Einige Texte zeigten `?` statt Umlauten, Sonderzeichen oder chinesischen Zeichen, z. B. „Best?tigen“.

## Lösung

### Dialoge

- `showThemedConfirmDialog` unterstützt einen Hinweismodus mit nur einem Knopf. Esc schließt jeden Dialog als „Abbrechen“.
- Neue gemeinsame Schnittstelle `window.edexDialog` mit `confirm`, `alert` und `prompt`. In Namensfeldern bestätigt Enter.
- Umgestellt wurden:
  - das Schließen der Einstellungen mit ungespeicherten Änderungen
  - Preset speichern, laden und löschen
  - Monitorwechsel, Beenden und Zurücksetzen
  - Entwürfe im Theme Studio und Performance-Profile
  - Desktop-Kategorien und Dateieigenschaften
  - Namensabfragen für Presets und Themes
- `closeSettings`, `confirmStudioDraftClose` und die zugehörigen Prüfungen laufen jetzt asynchron und sind gegen Doppelklicks geschützt.
- Bewusst nativ bleiben:
  - Start- und Tray-Fehler im Hauptprozess, weil dort noch kein Fenster sichtbar ist.
  - Die Bestätigung für den Papierkorb in `lib/file-ops.js`. Sie ist eine Sicherheitsschranke, die der Renderer nicht umgehen können soll.

### Sprachkataloge

- Repariert wurden das deutsche „Bestätigen“, die zh-Hant-Texte für Panel-Setup und Live Grid sowie im Englischen `×`, `→` und Anführungszeichen.
- Neue Schlüssel: `dialog.confirmTitle`, `dialog.infoTitle`, `dialog.ok`.

## Betroffene Dateien

- `src/renderer.js`
- `src/theme-studio.js`
- `src/renderer/performance-manager.js`
- `src/renderer/desktop-customizations.js`
- `src/renderer/folder-panel.js`
- `src/organizer.css`
- `src/locales/{de,en,zh-Hant}.{json,js}`
- `test/settings-navigation-regression.test.js`
- `test/theme-studio.test.js`
- `test/i18n.test.js`

## Tests

- „renderer dialogs use the HUD dialog instead of native browser boxes“ durchsucht alle Renderer-Dateien nach nativen `confirm`/`alert`/`prompt`-Aufrufen.
- „locale catalogs contain no characters lost to a non-UTF-8 pipeline“ verhindert neue `?`-Platzhalter in den Sprachkatalogen.
- Browserprüfung des Dialogs: Esc ergibt Abbrechen, OK bestätigt, Zeilenumbrüche bleiben erhalten.
- `npm test` (Gesamtstand 06.12.2026): 651 Tests, 650 bestanden, 1 übersprungen.

## Windows-Praxistest

1. Einstellungen ändern und mit „Abbrechen“ schließen. Es erscheint ein HUD-Dialog statt einer Windows-Box; Esc bricht ab.
2. Ein Preset speichern. Die Namensabfrage erscheint im HUD-Stil, Enter speichert.
3. Die Oberfläche auf Deutsch und Traditionell-Chinesisch prüfen; es dürfen keine `?` statt Zeichen auftauchen.

## Grenzen

- Geprüft mit Node-Tests und Browser-Harness, nicht in der echten Electron-App.
- Hinweis für Entwickler: Texte mit Umlauten oder CJK-Zeichen nicht über PowerShell-Pipes schreiben, sondern per Node-Skript in UTF-8.
