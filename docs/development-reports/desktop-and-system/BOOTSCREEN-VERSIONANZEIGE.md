# Versionsanzeige im Bootscreen

## Änderung

Der Bootscreen zeigt die installierte BOCKIS-Version als kleine Badge neben „DESKTOP UI / TRON SYSTEM“ und nochmals im Abschlussbildschirm. Die Anzeige verwendet `state.appVersion`, das beim Start aus `package.json` über den Bootstrap geladen wird; es gibt keine zusätzliche fest codierte Versionsnummer.

## Geänderte Dateien

- `src/renderer.js`: Versionswert in die Bootscreen- und Abschlussansicht einsetzen.
- `assets/css/boot_screen.css`: Badge-Farben und Typografie im vorhandenen HUD-Stil.

## Prüfung

- `node --check src/renderer.js`: erfolgreich.
- `npm test`: 656 bestanden, 1 übersprungen, 0 fehlgeschlagen; i18n- und Panel-Tour-Prüfungen ebenfalls erfolgreich.
