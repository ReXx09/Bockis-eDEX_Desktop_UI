# Hardware-Temperatur-Reparatur (Basis Connect 0.7 mit Verbindungsreparatur)

BOCKIS beenden, ZIP im Projektordner entpacken und Dateien überschreiben. Danach unter Windows `npm run build-hardware-monitor`, `npm test`, `npm start` ausführen. Die C#-Änderungen sind erst nach erneutem Build aktiv. Für die fertige EXE den bisherigen Build-BOCKIS.bat verwenden.

Die Bibliothek LibreHardwareMonitorLib ist beim Single-File-Publish Bestandteil der Helper-EXE; eine separate DLL neben der EXE ist daher nicht erforderlich. Ein Registry-Eintrag für PawnIO belegt nicht den erfolgreichen Zugriff auf den Treiber. Keine Windows-Sicherheitsfunktionen deaktivieren und keine DLLs aus fremden Quellen herunterladen.

Erweiterte CPU-/SSD-Sensorzuordnung, Diagnose pro Hardwaretyp und Erkennung erhöhter Rechte. Die separate CIM-Abfrage erhält einen längeren Timeout und eindeutigere Warnmeldung. Es wird keine Temperatur aus fremden Sensoren abgeleitet. Physische Datenträger bleiben von Laufwerksbuchstaben getrennt.

Für Diagnose: BOCKIS beenden, im Projektordner PowerShell öffnen und `powershell.exe -NoProfile -File .\Hardware-Diagnose.ps1` ausführen. Der Bericht Hardware-Diagnose.txt enthält Sensoridentitäten, Werte und Treiberstatus; vor Weitergabe auf private Angaben prüfen. Bei blockierter Skriptausführung keine Sicherheitsrichtlinien umgehen; alternativ Sensorübersicht in BOCKIS aufklappen. Optional den gleichen Test in einer bewusst als Administrator geöffneten PowerShell wiederholen, nur mit dem selbst gebauten, vertrauenswürdigen Helfer. Der Dienststatus ist kein Nachweis funktionierenden Treiberzugriffs.

JavaScript: 351 bestanden, 2 übersprungen, 0 fehlgeschlagen. C# und PowerShell sowie Windows-Hardwarezugriff hier nicht ausführbar. Das Patcharchiv enthält keine Binärdateien. Touch Portal empfängt die korrigierten bestehenden CPU- und Storage-Werte über die unveränderte API; keine neuen Overview-Slots oder Treiberinstallation.
