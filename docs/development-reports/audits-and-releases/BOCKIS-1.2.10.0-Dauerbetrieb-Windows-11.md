# BOCKIS 1.2.10.0 im Windows-11-Dauerbetrieb

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 07.12.2026 | Desktopbetrieb, Systemlast und vorhandene Integrationen geprüft. |
| 07.12.2026 | Installierten Build auf zwei Monitoren gestartet und Last gemessen. Verknüpfungsstart, Absturzbehandlung und Task-Dock-Kontextmenü im Projekt repariert. |
| 08.12.2026 | Gleichzeitige Renderer-Ausfälle abgeglichen, Startdiagnose ergänzt und parallele PowerShell-Abfragen zusammengeführt. |
| 08.12.2026 | Übergabe des Update-Installers abgesichert, VS-Code-Start repariert und Hinweise für Quellarchive aktualisiert. |

## Live-Messung

Die installierte 1.2.10.0 lief unter Windows 11 Home 26H2, Build 26300.9974, mit je einem sichtbaren Fenster auf zwei Monitoren mit 1920 × 1080 Pixeln. Der Updatecheck meldete 1.2.10.0 als aktuelle Version. Das Task-Dock lud auf beiden Monitoren neun angeheftete Programme. Die optionale Live-Taskleiste war deaktiviert.

Während rund einer Minute ab 30 Sekunden nach dem Start lag die CPU-Last der sechs gemessenen BOCKIS-Prozesse im Mittel bei rund 5,4 Prozent der gesamten CPU-Kapazität. Ihr aufsummierter privater Speicher sank von rund 675 auf 555 MiB. GPU-Last und externe PowerShell-Helfer sind in diesen Summen nicht enthalten.

## Befunde zum Desktopbetrieb

| Bereich | Befund |
| --- | --- |
| Live-Taskleiste | Das optionale Panel fragt alle 1,2 Sekunden Fensterliste und Vordergrund über zwei getrennte PowerShell-Aufrufe ab. Rechnerisch sind bis zu 6.000 Starts pro Stunde je aktivem Panel möglich. Die nativen Abfragen innerhalb einer bereits laufenden PowerShell dauerten im Einzeltest zusammen rund 40–46 ms. |
| Dateisuche | Der lokale Index startet mit BOCKIS. Bei 450.000 synthetischen Einträgen belegte der Test zusätzlich rund 147 MiB JavaScript-Heap. Eine erfolglose Suche dauerte im Hauptprozess 23–34 ms. |
| Windows-Shell | Explorer verwaltet die Windows-Shell. BOCKIS zeigt je Monitor ein Desktopfenster. Die angehefteten Programme stammen aus klassischen Windows-Verknüpfungen und werden pro Renderer geladen. |
| Start und Wiederherstellung | Der installierte Build benötigt Windows-UAC. Der geprüfte lokale Installer war unsigniert. Die Wiederherstellung verwendet beim Beenden die vorhandene Desktop-Recovery. |
| Fremdfenster | Die experimentelle Einbettung kann Fensterstile bereits verändern, bevor ein fehlgeschlagenes Platzieren erkannt und ein Wiederherstellungszustand gesichert wird. Der externe Startpfad öffnet Apps in regulären Windows-Fenstern. |

Die relevanten Implementierungen liegen in [Renderer](../../../src/renderer.js), [Hauptprozess](../../../main.js), [Win32-Fensterintegration](../../../lib/win32-embed.js), [Dateiindex](../../../lib/file-search.js) und [Ressourcendiagnose](../../../lib/resource-status.js).

## Programme, Spiele und Schnellstart

| Integration | Stand der Prüfung |
| --- | --- |
| Discord | Im Windows-Startmenü erkannt. BOCKIS kann die App als externes Programm öffnen. Eine projektspezifische Discord-Anbindung ist offen. |
| Steam | Im Windows-Startmenü erkannt. Windows verarbeitet `.url`-Verknüpfungen. Der BOCKIS-Dateistart akzeptiert derzeit keine direkten `steam://`-Aufrufe. |
| Elgato Stream Deck | Für den Test stand kein laufender Stream-Deck-Prozess zur Verfügung. BOCKIS enthält eine [Touch-Portal-Anbindung](../../../touch-portal/README.md) für Hardwarewerte. Eine Elgato-spezifische Anbindung ist offen. |
| Schnellstart | Angeheftete Windows-Programme und Desktopfavoriten sind vorhanden. Für ein konfigurierbares Widget gibt es bereits eine Schnittstelle für angeheftete Programme. |

## Reparaturen und Prüfung

- Dateikacheln und Task-Dock übergeben die Originalverknüpfung an Windows. Ein separater Electron-Test bestätigte den Erhalt der Startargumente und des Arbeitsverzeichnisses einer echten `.lnk`.
- Nach drei Renderer-Ausfällen am selben Fenster in 60 Sekunden endet BOCKIS über den regulären Beenden-Pfad mit Desktop-Wiederherstellung. Ein isolierter Electron-Test löste drei Renderer-Abstürze aus und bestätigte zwei Neuladungen sowie den Aufruf des regulären Beenden-Pfads.
- Das Task-Dock-Kontextmenü räumt die Dokument-Listener beim Schließen auf. Die [Laufzeittests](../../../test/desktop-runtime.test.js) prüfen die Reparaturen. Die Projekttestsuite meldete 676 bestandene Tests, einen übersprungenen Test und keinen fehlgeschlagenen Test.

Für eine Freigabe zum unbeaufsichtigten Dauerbetrieb fehlen eine längere Lastmessung mit aktivierter Live-Taskleiste und Praxistests mit Standby, Explorer-Neustart, Monitorwechsel, gemischter DPI-Skalierung und Vollbildspielen. Steam-Spielstart und der Betrieb mit einem Stream Deck wurden in diesem Durchlauf nicht praktisch geprüft.

## Renderer-Ausfälle und CPU-Spitzen am 08.12.2026

| Ortszeit | Befund |
| --- | --- |
| 00:17 und 00:19 | Die beiden Fenster-Renderer fielen mehrmals im Abstand von 29 bis 63 Millisekunden aus. Die kurzen Neuladungen führten weitere Startarbeiten aus. Bei wiederholten Ausfällen protokollierte die Desktop-Wiederherstellung `crashed` und Exitcode `-1`. |
| 00:38 bis 00:41 | Windows installierte den NVIDIA-Treiber `32.0.16.2147`. Die ersten Ausfälle waren davor erfasst. |
| 00:54 | Beim ersten von zwei weiteren Fenster-Renderer-Ausfällen löste BOCKIS den Neustart ohne Hardwarebeschleunigung aus. |
| 00:58 | Beide Fenster-Renderer fielen auch nach diesem Neustart erneut aus. |

Die älteren Einträge `render-process-gone` betreffen die Fenster-Renderer. Für den separaten GPU-Prozess verwendet Electron `child-process-gone` mit dem Typ `GPU`. Die Windows-Fehlerberichte im Prüfzeitraum verweisen auf ältere WATCHDOG-Dumps. Die Ursache der Renderer-Ausfälle und die Zuordnung der gemeldeten 100-%-CPU-Spitze bleiben offen. [Electron-Dokumentation zu Absturzereignissen](https://www.electronjs.org/docs/latest/tutorial/crash-reporting)

Der Projektstand protokolliert jetzt Renderer- und GPU-Ausfälle mit eigenen Ereignissen. Der Start protokolliert den Grafikmodus und, sobald Electron sie bereitstellt, die Grafikfunktionen. In den ersten 90 Sekunden schreibt BOCKIS bei hoher Systemlast den Systemwert und die CPU-Anteile der Electron-Prozesse in das lokale Protokoll. Die Messung verwendet den bereits erfassten Systemwert und endet automatisch. Externe Helfer erscheinen in der Systemlast.

Gleichzeitige identische PowerShell-Leseabfragen beider Monitore teilen sich eine Ausführung, etwa für die Windows-Speicher- und Prozessdaten. Spätere Abfragen erhalten eine frische Messung. Die Fehlerpfade, Messgrenzen und Abfragebündelung sind durch gezielte Tests abgedeckt. Die Suite meldete 700 bestandene und einen übersprungenen Projekttest.

## Update-Installer und VS-Code-Start am 08.12.2026

Jeder Download landet in einem eigenen Ordner im BOCKIS-Profil mit eigenen Windows-Zugriffsrechten für Benutzer, SYSTEM und Administratoren. Bei der Übergabe prüft der Launcher Größe, Prüfsumme, Herausgeber, Produkt und Version. Die Datei bleibt bis zum Start gegen Schreiben und Ersetzen gesperrt. Die Authenticode-Signaturen der installierten App und des Installers müssen gültig sein und dasselbe Zertifikat verwenden. Für unsignierte Installationen bleibt GitHub Releases als manueller Download verfügbar. Die [Windows-Build-Anleitung](../../../BUILD-WINDOWS-ANLEITUNG.md) beschreibt die Signierung des fertigen Bootstrapper vor der Erzeugung der Release-Prüfsummen.

„In VS Code öffnen“ löst die native `Code.exe` aus den Windows-Installationspfaden oder dem PATH auf und übergibt den gewählten Pfad als eigenes Argument. Der direkte Preflight bleibt eine Prüfung lokaler Quelldateien. `npm run dist` lädt die geprüften Schriften und Lizenzen zuerst.
