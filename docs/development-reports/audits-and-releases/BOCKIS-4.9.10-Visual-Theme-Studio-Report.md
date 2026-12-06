# BOCKIS 1.2.19.0 / Unified Settings 4.9.10 – Visual Theme Studio

Basis: 1.2.18.0 / 4.9.9 Standard Theme Refresh. Neue Versionsnummer, weil 4.9.9 bereits vergeben ist. Herausgeber ReXx09. Alle 22 Standard-Themes bleiben unverändert und schreibgeschützt.

## Umsetzung
- Gemeinsame Komponente `src/renderer/settings-design-picker.js` für bisherige Hintergrund- und Dock-Auswahl sowie fünf Theme-Studio-Felder.
- 9 Panel-Rahmen, 7 HUD-Innenlayouts (einschließlich Auto-Profil) und 4 Scrollleistenstile. Die statischen Miniaturen verwenden die Studio-Rahmen- und HUD-CSS-Regeln bzw. dieselben Scrollleistenvariablen. Sie folgen den Entwurfsfarben; Auto wird anhand des CPU-Musterpanels dargestellt.
- Panel- und Terminal-Schrift: ausklappbare, scrollbare Liste mit Schriftname und Aa 0123 in der jeweiligen Schriftfamilie. Bei nicht verfügbaren Schriften greifen die bestehenden Ersatzschriften; ein Hinweis erklärt dies. Eigene Fontnamen aus Theme-Dateien werden weiterhin berücksichtigt.
- Jeweils nur eine Auswahl geöffnet. Schriftenliste schließt nach Auswahl, Escape oder Klick außerhalb; Pfeiltasten, Home/End und Enter verfügbar. Kacheln unterstützen Tab, Enter, Escape sowie reduzierten Bewegungsmodus.
- Hover nach 300 ms verwendet eine separate Vorschaukopie. Kein Ändern der eigentlichen Select-Werte, des Theme-Entwurfs, des Änderungsstatus oder des Desktop-IPC. Verlassen, Einklappen und Navigation stellen den Entwurf wieder her. Ein bestehender Vorher/Nachher-Vergleich wird nicht durch Hover verändert.
- Der Klick nutzt weiterhin die bestehende Change-Verarbeitung. Speichern und Aktivieren bleiben explizite Aktionen. Keine neue Vorschauinstanz, keine neuen Abhängigkeiten oder Bilddateien.
- Update-Tour in DE/EN/zh-Hant angepasst, Version und Lockfile konsistent.

## Verifikation in der Linux-Testumgebung
- `npm test`: 633 bestanden, 0 fehlgeschlagen, 2 übersprungen (635 gesamt). Fünf neue Node-Regressionstests; bestehende Tests für die neue Preview-Variable und DOM-Testattrappe angepasst.
- i18n: 1411 kanonische Schlüssel vollständig; Panel-Tour-Prüfung bestanden.
- `scripts/test-visual-theme-studio-browser.py`: echte Settings-/Studio-Komponenten in Chromium, simulierte IPC. 9/7/4 Kacheln, sichtbare Miniaturhöhe, Hover ohne Dirty/IPC, Restore, Tastatur, Schrift-CSS, dynamische eigene Fontoption, Menüwechsel, 1024x768, ein Amber-Vorschaucontainer.
- `scripts/test-theme-refresh-browser.py`: alle 22 Standard-Themes erneut geladen; Hell-/Dunkelwechsel und zentrale Vorschau bestanden.
- `scripts/test-visual-background-browser.py`: 18 Hintergründe, Dock, Hover, gespeicherter Vergleich und kompakte Darstellung bestanden.
- `npm run release:preflight`: blockiert weiterhin korrekt wegen fünf fehlender Core-Fonts und drei Lizenzdateien. Keine neue Fontpflicht, kein Umgehen der Prüfung. Die Screenshots nutzen verfügbare Ersatzschriften; tatsächliches Schriftbild unter Windows hängt von den installierten Fonts ab.
- Native Windows-/Electron-Abnahme, Installer-Build und Online-Abhängigkeitsprüfung nicht durchgeführt. Keine Windows-Systemeinstellungen verändert.

## Patch
Auf unveränderter 4.9.9-Basis direkt in den Ordner mit `Build-BOCKIS.bat` entpacken und Dateien ersetzen. Danach den vorhandenen Build-Prozess erneut starten. Bereits vorhandene Fonts, Abhängigkeiten und Nutzerdaten werden durch den Patch nicht gelöscht. Alternativ vollständiges Quellprojekt verwenden.
