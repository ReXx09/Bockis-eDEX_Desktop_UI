# Admin-Start (Windows, BOCKIS 1.2.8.1)

Basis: Hardware Access & Live Grid 4.0, Connect 14.

Die installierte Windows-Anwendung prüft vor der Desktop-Wiederherstellung und vor dem Start von Hardware-Helfer, Connect und Terminal ihren Windows-Administrator-Token. Bei fehlenden Rechten startet sie nur ihre eigene EXE mit `Start-Process -Verb RunAs` erneut. Der zweite Prozess prüft die Rechte erneut; der feste Startmarker erlaubt keine Endlosschleife. Ablehnung oder Startfehler beendet den ersten Prozess ohne Desktop-Veränderungen. Bereits erhöhte Prozesse zeigen keine weitere UAC-Abfrage.

Die Headless-Desktop-Wiederherstellung bleibt unabhängig von der Erhöhung, damit sie auch beim Windows-Login ohne UAC-Anforderung arbeiten kann. Das EXE-Manifest, Build-BAT, GitHub Actions, Codesignierung, Installer und Plugin bleiben unverändert. Der TRON-Konsolenstarter startet bei Bedarf über RunAs und wartet auf die tatsächliche GUI; bei Erhöhung ist keine direkte stdout/stderr-Umleitung möglich, das GUI-eigene Protokoll bleibt verfügbar.

Entwicklungsstart (`npm start`) ist bewusst nicht automatisch erhöht: bei Bedarf aus einer administrativen Konsole starten. Für den normalen installierten Betrieb möglichst einen geschützten Installationsordner verwenden und nur eigene vertrauenswürdige Builds starten. Die gesamte Anwendung und ihre Kindprozesse besitzen erhöhte Rechte, einschließlich des lokalen Terminals. Keine unbekannten Programme, Plugins oder Befehle ausführen. Windows kann Drag & Drop aus einem nicht erhöhten Explorer blockieren (UIPI). Bei UAC mit einem anderen Administratorkonto kann dessen Benutzerprofil verwendet werden; kein Wechsel zwischen Profilen empfohlen. Autostart kann eine UAC-Bestätigung benötigen. Keine Umgehung von UAC oder automatische Speicherung von Zugangsdaten.

Windows-Praxistest: Setup bauen, BOCKIS vollständig beenden, normal starten, UAC bestätigen, Sensorübersicht (Administratorrechte, PawnIO, CPU/Storage) prüfen; im lokalen PowerShell-Terminal Administratorrolle kontrollieren. Danach Ablehnung und Neustart aus erhöhtem Kontext testen. Autostart, Desktop-Recovery, Explorer-Drag-and-Drop und Touch Portal separat prüfen. Die echten Hardwarewerte sind nicht garantiert. UAC und C# wurden hier nicht unter Windows ausgeführt.

JavaScript: 412 Tests, 410 bestanden, 0 fehlgeschlagen, 2 übersprungen (inklusive drei neuer Admin-Start-Tests mit simulierter Prozessausführung).
