# Versionsanzeige im Bootscreen

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 07.12.2026 | Der Updatecheck erscheint als letzter eigener Abschnitt im linken Startprotokoll. Die Bootdiagnose zeigt zusätzliche Daten der laufenden Installation. |
| 07.12.2026 | Animierte Terminalbalken für Komponentendateien, Updateprüfung, Download und Installer-Übergabe. |
| 07.12.2026 | Download und Installer-Übergabe zeigen ihren Status, solange kein Fortschritt läuft. |
| 07.12.2026 | Drei reale Prüfphasen und ein eigener Abschnitt für bestätigte Updates. |
| 07.12.2026 | Update-Schaltflächen unter dem Logo und mehr Höhe für das linke Startprotokoll. |
| 07.12.2026 | Die drei Balken im Updatecheck animieren nacheinander. |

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

## Animierte Terminalbalken

Die Komponentendateien und die drei Zeilen im Abschnitt **Updatecheck** verwenden denselben Balken mit 20 Terminalzeichen. Der Bootscreen animiert den Komponenteneintrag und zeigt das vorhandene Leseergebnis mit Dateigröße, SHA-256-Kurzform und, falls vorhanden, Version. `ESC` und `SKIP` beenden die verbleibenden Komponentenanimationen. Bei reduzierter Bewegung erscheinen die Balken ohne Animation.

Die Updatebalken übernehmen den Fortschritt aus den Ereignissen der Anwendung. Die Downloadzeile zeigt die empfangene und erwartete Datenmenge. Bei einem Fehler bleibt die letzte gemeldete Position sichtbar. Der letzte Balken zeigt die Übergabe an den externen Installer.

Die Projekttestsuite meldete 683 bestandene Tests und einen übersprungenen Test. Die neuen Fälle decken Fortschritt, Lesefehler und Downloadabbrüche ab. [Tests zum Update beim Start](../../../test/update-startup.test.js)

Ein separates Electron-Testfenster bestätigte sichtbare Zwischenschritte, die Downloadmenge, den vollständig gefüllten Balken bei der Installer-Übergabe, den Umbruch bei 560 Pixeln Fensterbreite und das Überspringen der Komponentensequenz. Der Test verwendete lokale Update-Ereignisse.

Mehrere Starts des separaten Testprozesses `electron.exe` scheiterten am 07.12.2026 zwischen 21:11 und 21:13 an den Windows-Leserechten für den Programmordner des Electron-Sandbox-Prozesses. Das erklärt wahrscheinlich den gemeldeten Dialog `0x80000003`. Währenddessen lief der Hauptprozess der installierten 1.2.10.0 seit 20:39 weiter. Um 21:13 lief der separate Test mit der freigegebenen lokalen Testausführung erfolgreich durch.

## Status für Download und Installer-Übergabe

In der vorherigen Fassung standen Download und Installer-Übergabe im Abschnitt **Updatecheck**. Bei aktueller Version erhielten beide Zeilen den Status **Entfällt**. Bei einem verfügbaren Installer warteten die Zeilen auf die Bestätigung.

Das separate Electron-Testfenster bestätigte den Wechsel von **Wartet** zu **Entfällt**, den Download mit gemeldeter Datenmenge und den animierten Wechsel von **Wartet** zur Installer-Übergabe. Die Tests verwendeten simulierte Update-Ereignisse. [Tests zum Update beim Start](../../../test/update-startup.test.js)

## Drei Prüfphasen und eigener Updateabschnitt

**Updatecheck** zeigt jeweils einen Terminalbalken für die GitHub-Verbindung, die Prüfung der Release- und Installer-Daten und das Ergebnis. Die erste HTTP-Antwort bestätigt die Verbindung. Sobald die Daten vollständig vorliegen, meldet der Updatechecker den Beginn der Prüfung. Solange ihre Dauer offen ist, läuft der Balken ohne Prozentwert. Das Ergebnis nennt den Status und die Version oder den Fehler der Prüfung.

Für ein bestätigtes neueres Release erscheint **Update verfügbar** als eigener Abschnitt. Der Downloadbalken verwendet die gemeldete Datenmenge. Der Installationsbalken zeigt die Übergabe an den externen Installer. Ist nur ein manueller Download möglich, steht der GitHub-Hinweis in diesem Abschnitt. Auf dem Zusatzmonitor verweist der Abschnitt bei einem installierbaren Update auf den Hauptmonitor.

Mit 689 bestandenen und einem übersprungenen Projekttest geprüft. Das separate Electron-Testfenster bestätigte beide Aktivitätsbalken, die Anzeigen für ein aktuelles System und eine fehlgeschlagene Datenprüfung sowie den animierten Download und die Installer-Übergabe anhand simulierter Ereignisse.

## Update-Schaltflächen unter dem Logo

Bei einem installierbaren Update erscheinen auf dem Hauptmonitor **Installieren** und **Überspringen** unter dem Logo. Das Startprotokoll zeigt weiterhin den Download und die Installer-Übergabe. **Überspringen** setzt den Start fort und stellt das Update zurück. Bei einem Downloadfehler werden die Schaltflächen für einen neuen Versuch wieder eingeblendet.

Das Startprotokoll gewinnt bei 1665 × 820 Pixeln rund 92 Pixel Höhe. In sehr niedrigen und schmalen Fenstern entfällt der ASCII-Schriftzug, damit das Logo, die Schaltflächen und das Protokoll Platz haben.

Im separaten Electron-Testfenster mit simuliertem Update bei vier Fenstergrößen bis hinunter zu 360 × 320 Pixeln geprüft. Die Projekttestsuite meldete 689 bestandene Tests und einen übersprungenen Test.

## Reihenfolge der Prüfbalken

Der Renderer wartet auf das Ende der Balkenanimation, bevor er die nächste Prüfphase anzeigt. Das gilt auch bei kurz aufeinanderfolgenden Prüfsignalen und einem bereits vorliegenden Ergebnis. Der Updatecheck verarbeitet seine Netzwerkereignisse weiterhin in Echtzeit. Bei reduzierter Bewegung werden die Statusangaben direkt aktualisiert. Beim Überspringen beendet der Bootscreen die Anzeigesequenz sofort.

Ein separates Electron-Testfenster bestätigte anhand der Start- und Endereignisse, dass sich die drei Animationen bei schnellen Prüfsignalen und einem bereits vorliegenden Ergebnis nicht überschneiden. Der Test deckte auch das Überspringen und reduzierte Bewegung ab. Die Projekttestsuite meldete 691 bestandene Tests und einen übersprungenen Test.
