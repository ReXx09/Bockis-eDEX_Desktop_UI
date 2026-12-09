# BOCKIS 1.2.10.0 im Windows-11-Dauerbetrieb

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 07.12.2026 | Desktopbetrieb, Systemlast und vorhandene Integrationen geprüft. |
| 07.12.2026 | Installierten Build auf zwei Monitoren gestartet und Last gemessen. Verknüpfungsstart, Absturzbehandlung und Task-Dock-Kontextmenü im Projekt repariert. |
| 08.12.2026 | Gleichzeitige Renderer-Ausfälle abgeglichen, Startdiagnose ergänzt und parallele PowerShell-Abfragen zusammengeführt. |
| 08.12.2026 | Übergabe des Update-Installers abgesichert, VS-Code-Start repariert und Hinweise für Quellarchive aktualisiert. |
| 09.12.2026 | Task-Dock-Helfer und Windows-Messwerte für mehrere Monitore zusammengeführt. |
| 09.12.2026 | CPU-Takt, Datenträger, RAM und Schnittstellenzähler in den nativen Windows-Helfer verlagert. |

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

## Gemeinsame Messwerte für den Dauerbetrieb am 09.12.2026

- Die Live-Taskleiste fragt weiterhin alle zwei Sekunden ab. Alle sichtbaren Task-Docks teilen sich einen PowerShell-Helfer und dessen Fensterstatus. Die C#-Klasse wird einmal pro Helferstart kompiliert. Versteckte Fenster setzen ihre Abfragen aus. Nach 30 Sekunden ohne Anfrage endet der Helfer.
- CPU-Panel und Netzwerkverkehr teilen sich eine Abfrage der Windows-Schnittstellenzähler. Die Transferanzeige zählt die seit dem ersten Messwert erfassten Bytes der jeweils ausgewählten Schnittstelle. Parallele Leser zählen dieselbe Probe einmal. Bei einem Adapterwechsel beginnt die Differenzberechnung mit einem neuen Basiswert.
- BOCKIS speichert L2/L3-Cachegrößen sowie Hersteller, Modell und Gehäusetyp nach erfolgreicher Abfrage für die Laufzeit. Liegt eine aktuelle CPU-Temperatur vom Sensor-Helfer vor, übernimmt das CPU-Panel diesen Wert. ACPI dient als Ersatz mit mindestens 60 Sekunden Abstand zwischen Abfragen. Arbeitsspeicher, Prozessliste und TCP-Verbindungen verwenden kurzzeitig gemeinsame Ergebnisse.

Im Windows-11-Einzeltest teilten sich zwei gleichzeitige Task-Dock-Abfragen einen Prozess. Die erste Antwort kam nach rund 1,7 Sekunden, die nächste frische Antwort des laufenden Helfers nach 33 Millisekunden. Mit Windows-WMI lasen die CPU-Abfrage und zwei Netzwerkleser die Schnittstellen einmal gemeinsam. Zwei spätere Netzwerkleser teilten sich eine weitere Abfrage. Die Gehäusedaten wurden einmal abgefragt und der Test mit vorhandenem CPU-Sensorwert löste keine ACPI-Abfrage aus. Eine Vorher-nachher-Messung der Gesamtlast im laufenden Desktop steht aus.

## Native Windows-Leistungsdaten am 09.12.2026

Der vorhandene Hardware-Helfer liest CPU-Frequenz, Datenträger-Durchsatz und die beiden RAM-Zähler über PDH. Die explizit englischen Namen der Leistungszähler funktionieren über die sprachunabhängige Windows-API auch auf deutschen Systemen. Der Helfer erfasst nur die angeforderte Messgruppe und öffnet die Hardware-Sensoren erst bei einer Sensorabfrage. Wenn Leistungsdaten weiter abgefragt werden, schließt er die Sensoren nach 30 Sekunden ohne Sensorabfrage. [Microsoft-Dokumentation zu PDH](https://learn.microsoft.com/en-us/windows/win32/api/pdh/nf-pdh-pdhaddenglishcounterw)

Die Netzwerkprobe verwendet Bytezähler der aktiven Windows-Schnittstellen. BOCKIS ordnet die Probe über den Windows-Adapternamen zu. Beim Wechsel zwischen dem nativen Helfer und der CIM-Ausweichroute setzt BOCKIS für den betroffenen Adapter einen neuen Basiswert. Ist der Helfer oder die Messgruppe nicht verfügbar, verwendet BOCKIS die bisherigen CIM-Abfragen und versucht den nativen Pfad frühestens nach 60 Sekunden erneut.

Im letzten Windows-11-Einzeltest dauerte die erste gemeinsame Abfrage der vier Werte rund 2,36 Sekunden. Drei frische Abfragen im laufenden Helfer dauerten jeweils 8,3 bis 10,6 Millisekunden. Die CIM-Referenzprobe dauerte rund 1,11 Sekunden. Im nativen Pfad startete für diese vier Werte kein PowerShell-Prozess. Die einmalige L2/L3-Abfrage lief weiter über CIM. Ein separater Test las 114 Sensoren und anschließend RAM- und Netzwerkdaten über dieselbe Prozess-ID. Die Projekttestsuite meldete 724 bestandene und einen übersprungenen Test.
