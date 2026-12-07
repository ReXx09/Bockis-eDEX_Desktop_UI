# Versionsanzeige im Bootscreen

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 07.12.2026 | Der Updatecheck erscheint als letzter eigener Abschnitt im linken Startprotokoll. Die Bootdiagnose zeigt zusätzliche Daten der laufenden Installation. |

## Änderung

Der Bootscreen zeigt die installierte BOCKIS-Version als kleine Badge neben „DESKTOP UI / TRON SYSTEM“ und nochmals im Abschlussbildschirm. Die Anzeige verwendet `state.appVersion`, das beim Start aus `package.json` über den Bootstrap geladen wird; es gibt keine zusätzliche fest codierte Versionsnummer.

## Geänderte Dateien

- `src/renderer.js`: Versionswert in die Bootscreen- und Abschlussansicht einsetzen.
- `assets/css/boot_screen.css`: Badge-Farben und Typografie im vorhandenen HUD-Stil.

## Prüfung

- `node --check src/renderer.js`: erfolgreich.
- `npm test`: 656 bestanden, 1 übersprungen, 0 fehlgeschlagen; i18n- und Panel-Tour-Prüfungen ebenfalls erfolgreich.

## Live-Startprotokoll in 1.2.10.0

Der separate Update-Fortschritt stand außerhalb des Startprotokolls. Seit der Umstellung zeigt der Abschnitt **Updatecheck** links neben dem Logo die Phasen und das Ergebnis der echten Updateprüfung. Sind Installationsdaten für ein neueres Release verfügbar, geht die Prüfung in die vorhandene Boot-Updateauswahl über.

Die Bootdiagnose liest die Laufzeitversionen aus Electron und Node sowie Größe und kurze SHA-256-Anzeige aus den tatsächlich vorhandenen Paketdateien. Eine begrenzte Windows-Abfrage ergänzt unter anderem Betriebssystem, Build, Gerätemodell, CPU-Kerne, Grafiktreiber und Startzeit. Der Renderer verwendet für Sensordaten nur einen verfügbaren aktuellen Messwert. Fehlende Daten werden entsprechend behandelt.

Die Umsetzung liegt in [Hauptprozess](../../../main.js), [Preload](../../../preload.js), [Renderer](../../../src/renderer.js), [Bootscreen-CSS](../../../assets/css/boot_screen.css), [Hardware-Monitor](../../../lib/hardware-monitor.js) und den drei Sprachkatalogen.

Die [Tests zum Update beim Start](../../../test/update-startup.test.js) und zum [Hardware-Monitor](../../../test/hardware-monitor.test.js) liefen in der Projekttestsuite. Beim Live-Start der installierten 1.2.10.0 meldeten beide Monitore einen gestarteten Renderer. Im Anwendungsprotokoll war ein abgeschlossener Updatecheck ohne neueres Release erfasst. Der [Laufzeitbericht](../audits-and-releases/BOCKIS-1.2.10.0-Dauerbetrieb-Windows-11.md) beschreibt den Prüfrahmen.
