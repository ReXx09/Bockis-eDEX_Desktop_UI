# BOCKIS 4.9.7 – Visual Focus Polish

Basis: 1.2.15.0 / Settings 4.9.6 Update Onboarding. Neue Version: 1.2.16.0 (npm 1.2.16). Herausgeber ReXx09 bleibt erhalten.

## Änderungen
- `src/organizer.css`: ausschließlich der zentrale Vorschaucontainer erhält einen 1 px starken, theme-unabhängigen Amber-Rahmen (#f2cb62), eine dezente innere Leuchtkante und eine gelbe Überschrift mit 1.17 rem (mindestens 16 px). Der dunkle Vorschaukopf sorgt für Lesbarkeit. Status und Performance verwenden einen gedämpften Rahmen (#a38a48). Keine zusätzlichen Animationen.
- Alle inneren SVG-, Zonen-, Raster-, Fokus- und Konfliktfarben sowie Bedienfunktionen bleiben unverändert. Kein zweiter Vorschaucontainer, keine Einstellungsoptionen hinzugefügt.
- Der vorhandene Update-Tourguide erläutert die neue Kennzeichnung in Deutsch, Englisch und traditionellem Chinesisch. Versionsmetadaten und Release-Notizen synchronisiert.

## Prüfung
- `npm test`: 618 Tests, 616 bestanden, 0 fehlgeschlagen, 2 übersprungen (einschließlich i18n- und Panel-Tour-Prüfung); zwei neue Regressionstests.
- Chromium: tatsächliches Modul `settings-layout-preview.js` und `organizer.css` in einer isolierten Settings-Testumgebung mit simulierten Monitor- und Theme-Daten. Alle sieben Vorschau-Modi, drei wechselnde Theme-Akzentfarben, 1435×753 und 1024×768, Standard-/Expertenmodus, Großansicht und unveränderte Zonen-/Konfliktfarben geprüft. Keine JS-Laufzeitfehler.
- Der Screenshot zeigt diese Testumgebung, keine native Windows-Installation.
- Native Electron-/Windows-Prüfung und Installer-Build nicht durchgeführt. Das vollständige Archiv übernimmt die bereits bestehenden Build-Voraussetzungen (fehlende Core-Fonts und Lizenzen gegebenenfalls über `npm run fonts:core` wiederherstellen). Der Patch ist für den Stand 1.2.15.0 / 4.9.6 vorgesehen und enthält keine Benutzerdaten.
