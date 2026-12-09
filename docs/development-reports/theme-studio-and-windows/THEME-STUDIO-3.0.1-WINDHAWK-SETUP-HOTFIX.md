# BOCKIS Theme Studio 3.0.1 – Windhawk-Einrichtungs-Hotfix

Stand: 29. November 2026. Ausgangspunkt: BOCKIS Windows Style Manager 3.0 mit One-Click-Build.

## Fehlerbefund

Auf dem Screenshot „ERWEITERUNG ERFORDERLICH“ wurde Windhawk 2.0 Beta erkannt, aber der Startmenü-Styler nicht als einsatzbereit gemeldet. Der bisherige Dialog zeigte nicht an, **warum** das Mod fehlte: nicht installiert, deaktiviert, falsche Mod-Version oder Benutzerkonfiguration inaktiv.

Der frühere Ablauf rief zusätzlich `window.confirm()` auf. Fehler bei der nachfolgenden Windhawk-CLI-Aktion wurden von der allgemeinen Theme-Studio-Fehlerbehandlung nur in einer Statusleiste **hinter dem geöffneten Dialog** angezeigt. Für den Nutzer konnte „Erweiterung einrichten“ daher wie eine Schaltfläche ohne Funktion wirken. Ein tatsächlicher CLI-Fehler auf dem betroffenen PC wurde bislang nicht ausgelesen.

## Änderungen

- Einrichtung, Anwendung und Windhawk-Download verwenden im Assistenten nun sichtbare und zunächst **nicht aktivierte Zustimmungs-Checkboxen**, anstelle der versteckten zusätzlichen Bestätigungsdialoge. Ein Upgrade eines vorhandenen Windhawk erfordert eine **zweite Zustimmung**.
- Die Installation des ausgewählten Styler-Mods erfolgt nach Zustimmung über `windhawk-cli.exe mod install <ID> --disabled`. Danach folgt die Aktivierung der Konfiguration **für den aktuellen Windows-Benutzer** und anschließend des Mods. Das Mod wird nur dann als bereit gemeldet, wenn eine erneute Statusabfrage erfolgreich war.
- Der Assistent zeigt „Aktion läuft“, „Status wird geprüft“ sowie konkrete Fehler **innerhalb desselben Dialogs**. Bei Fehlern bleiben Entwurf und Fenster erhalten. Parallelklicks und Abbrechen während laufender Änderungen sind gesperrt.
- „Erneut prüfen“ fragt den Modstatus neu ab. „Später / Abbrechen“ lässt die zuvor ausgewählten Farben unverändert. Escape schließt den Dialog, außer solange eine bestätigte Aktion ausgeführt wird.
- Gründe werden differenziert: **nicht installiert**, **deaktiviert**, **eigene Benutzerkonfiguration fehlt/inaktiv**, **Version nicht unterstützt**, **CLI-/Statusfehler**.
- Die offiziell dokumentierten Windhawk-2.0-Beta.1-Befehle wurden mit dem Quellenstand `2.0.0-beta.1` abgeglichen.
- Beim Anwenden von Theme-Farben auf Windhawk wird das sichtbare Start-Preset-Theme anstatt nur des global gespeicherten Theme-Namens verwendet.
- Englisch, Deutsch und traditionelles Chinesisch wurden aktualisiert.

## Wichtige Einschränkungen

- Die UI installiert **nicht** ohne ausdrückliche Zustimmung. Sie installiert nur das ausgewählte Mod, niemals alle drei zugleich.
- Die Windhawk 2.0.0-beta.1 CLI muss tatsächlich verfügbar sein, um Mods direkt einzurichten. Netzwerk-, Berechtigungs-, Kompilier- oder Mod-Versionierungsfehler werden jetzt sichtbar gemeldet, nicht automatisch umgangen.
- Ein frisch installierter Styler kann zunächst im deaktivierten Zustand verbleiben, wenn seine weitere Einrichtung scheitert. Vorhandene fremde Mod-Konfigurationen werden nicht automatisch entfernt oder zurückgesetzt.
- Tests wurden hier über Node.js ausgeführt, **nicht** mit der realen Windhawk-Installation des Benutzers unter Windows 11. Wir können ohne deren CLI-Fehlerprotokoll nicht feststellen, welcher konkrete externe Fehler dort gegebenenfalls vorliegt.

## So testest du die drei Schaltflächen

1. eDEX aktualisieren und `Einstellungen → Theme Studio → Windows Style Integration → Startmenü` öffnen.
2. Farben wählen, **Anwenden**: Der Assistent sollte den konkreten Status nennen.
3. Zustimmung für die Mod-Einrichtung anhaken. **Erweiterung einrichten** klicken. Der Button und „Abbrechen“ sind während der Aktion deaktiviert, der Fortschritt steht im Dialog.
4. Im Erfolgsfall wechselt der Assistent zum Schritt **„Jetzt anwenden“**. Dafür ist erneut eine ausdrückliche Zustimmung erforderlich.
5. Im Fehlerfall den **vollständigen Fehlertext im Dialog** notieren oder als Screenshot senden. Das ist der entscheidende Hinweis für ein eventuell verbleibendes Windhawk-CLI-Problem.
6. **Erneut prüfen** soll den Status ohne Installation abfragen. **Später / Abbrechen** muss schließen und den Entwurf behalten.

## Tests

- `npm run i18n:check`
- `npm run panel-tour:check`
- `npm test`
- `npm run release:preflight`

## Nachprüfung am 09.12.2026

- BOCKIS aktiviert ein Mod erst, wenn Windhawk dessen private Benutzerkonfiguration nach dem Einrichten als aktiv bestätigt hat. Ein neu installiertes Mod bleibt bei fehlender Bestätigung deaktiviert.
- „Dieses Windows-Element anwenden“ liest und ändert nur den gewählten Styler. Bei einem Fehler stellt BOCKIS dessen vorherigen Zustand wieder her, sofern der aktuelle Zustand mit dem Backup übereinstimmt. Die vorherige Synchronisierung und die Einstellungen der übrigen Styler bleiben erhalten.
- Während der Installationserkennung, der Vorbereitung und des Öffnens des Setups ist der Installationsaufruf pro BOCKIS-Instanz gesperrt. Die Statusansicht unterscheidet fehlende Installation, fehlende CLI, fehlgeschlagene Abfrage und inkompatible CLI-Version. Offene Backups bleiben dabei sichtbar.
- Die Regressionstests simulieren die Mod-Aktivierung, einen Fehler nach dem Schreiben von Farben, zwei gleichzeitige Installer-Anfragen und eine fehlerhafte CLI-Antwort bei offenem Backup. Auf Windows 11 meldete die installierte CLI `2.0.0-beta.1`. Für den vorhandenen Taskleisten-Styler waren Benutzerkonfiguration, Einstellungsabfrage und Import mit `--dry-run` erfolgreich. Startmenü- und Explorer-Styler waren auf diesem Rechner nicht installiert. Ein realer Farbwechsel mit anschließender Wiederherstellung steht aus.

Quellen der offiziellen CLI:
- https://github.com/ramensoftware/windhawk/releases/tag/2.0.0-beta.1
- https://github.com/ramensoftware/windhawk/tree/2.0.0-beta.1/src/windhawk-core/cli
