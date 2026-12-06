# BOCKIS 1.2.8.2 – Windows-11-Synchronisation: Akzentfarbe und Sofortübernahme

Stand: 6. Dezember 2026 · Bereich: Theme Studio / Windows-Integration

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | Akzentfarbe in `AccentPalette`-Slot 3, Windows-Benachrichtigung per `WM_SETTINGCHANGE` |

## Problem

Nach „Mit Windows 11 synchronisieren“ wurden die Einstellungen scheinbar nicht übernommen:

- Die Taskleiste und das Startmenü zeigten eine hellere Abstufung statt der Theme-Farbe.
- Laufende Explorer- und Shell-Fenster übernahmen geänderte Werte erst nach einer Ab- und Anmeldung.

## Ursache

1. **Falscher Palettenslot:** Windows verwendet in `Explorer\Accent\AccentPalette` (8 × RGBA) **Slot 3** als eigentliche Systemakzentfarbe. Die Reihenfolge ist Light3, Light2, Light1, Akzent, Dark1, Dark2, Dark3 und ein Reserveslot. BOCKIS legte die Basisfarbe in einem hellen Slot ab.
2. **Fehlende Benachrichtigung:** Nach dem Schreiben rief BOCKIS nur `rundll32 UpdatePerUserSystemParameters` auf. Windows 11 lädt die Immersive-Farben damit nicht neu.

## Lösung

- `windowsAccentPalette` erzeugt drei Aufhellungen (Tint 0,7 / 0,45 / 0,2), die Basisfarbe in Slot 3, drei Abdunklungen (Shade 0,8 / 0,6 / 0,4) und den Reserveslot (Shade 0,25). Das Format ist RGBA mit Alpha 0.
- Neues Modul `lib/windows-theme-notify.js` mit `createWindowsThemeNotifier()`:
  - Mehrere Änderungen werden gebündelt (Debounce 250 ms).
  - Danach ruft BOCKIS `UpdatePerUserSystemParameters` auf und sendet per PowerShell (`-EncodedCommand`) `SendMessageTimeout(HWND_BROADCAST, WM_SETTINGCHANGE)` für `ImmersiveColorSet`, `WindowsThemeElement` und `TraySettings` (`SMTO_ABORTIFHUNG`, 3000 ms).
- `main.js`: Alle sieben bisherigen `rundll32`-Aufrufe sind durch `notifyWindowsThemeChange()` ersetzt.

## Betroffene Dateien

- `lib/windows-theme-manager.js`
- `lib/windows-theme-notify.js` (neu)
- `main.js`
- `test/windows-theme-registry.test.js`
- `test/windows-color-windhawk-hotfix.test.js`

## Tests

- Paletten-Reihenfolge, Slot-3-Basisfarbe, Notifier mit Debounce und kodiertem Broadcast-Skript.
- `main.js` enthält kein direktes `UpdatePerUserSystemParameters` mehr.
- `npm test` war beim Abschluss grün (Gesamtstand 06.12.2026: 651 Tests, 650 bestanden, 1 übersprungen).

## Windows-Praxistest

1. Ein Theme mit deutlich erkennbarer Akzentfarbe wählen und „Mit Windows 11 synchronisieren“ ausführen.
2. Taskleiste, Startmenü und Einstellungen › Personalisierung › Farben prüfen. Die Farbe sollte ohne Neuanmeldung erscheinen.
3. In der Registry `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent\AccentPalette` prüfen: Bytes 12–15 entsprechen der Theme-Farbe.

## Grenzen

- Die sichtbare Wirkung hängt von der Windows-Version, dem Hell-/Dunkelmodus, „Akzentfarbe auf Start und Taskleiste anzeigen“ und anderen Styling-Tools (z. B. Windhawk-Mods) ab.
- Getestet mit Node-Tests; ein vollständiger Electron-Laufzeittest auf mehreren Windows-Builds steht aus.
