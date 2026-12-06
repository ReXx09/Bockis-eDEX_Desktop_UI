# BOCKIS Connect – Verbindungs-Hotfix (Plugin-Version 12)

Konsolidierter Stand: Connect-Verbindungsreparatur und Hardware Panel Designer 0.9 mit Monitor-Reparatur. Plugin-Version 12 vereint beide Entwicklungsstände.

## Installation

1. BOCKIS und Touch Portal vollständig beenden. Das Repository und die Benutzereinstellungen sichern.
2. Das vollständige Projekt-ZIP in einen neuen Ordner entpacken (dort liegen package.json und main.js). `npm test` ausführen und BOCKIS mit `npm start` starten. Für eine neue installierte EXE wie gewohnt `Build-BOCKIS.bat` verwenden.
3. Die mitgelieferte `BOCKIS-eDEX-Connect-Version16.tpp` in Touch Portal über Settings > Plug-ins > Import plug-in importieren, vollständig beenden und neu starten. Plugin-Version 16 prüfen. Node.js 22+ muss verfügbar sein.
4. Im BOCKIS-Tray Touch Portal Connect aktivieren. Der aktivierte Zustand wird gespeichert; Deaktivieren schaltet auch den automatischen Start ab. Connect-Token kopieren und in die Plugin-Einstellungen einfügen. Beim erstmaligen Update ist ein neuer Token erforderlich, danach bleibt er über Neustarts erhalten. Token nicht veröffentlichen.
5. Im BOCKIS-Tray Connect Manager / Status öffnen. Die Zahl erfolgreicher Hardwareabfragen sollte steigen. HTTP 401 bedeutet falscher Token; HTTP 503 bedeutet Fehler bei der Abfrage. Ein erfolgreicher HTTP-Aufruf bestätigt nicht, dass die Touch-Portal-App das Bild dargestellt hat.
6. In Touch Portal unter BOCKIS Hardware > System den State Connect diagnostic prüfen: OK, TOKEN_MISSING, HTTP 401, ECONNREFUSED, REQUEST_FAILED oder SENSOR_... .
7. Optional Save local preview = on setzen. Die Datei `%APPDATA%\TouchPortal\plugins\BOCKIS-eDEX-Connect\overview-preview.png` zeigt das zuletzt für den Export erzeugte PNG. Zum Aktualisieren im Bildbetrachter neu öffnen. Sie ist keine Touch-Portal-Vorschau und kein Empfangsnachweis. Bei off wird die Datei nicht weiter aktualisiert.
8. Für das Dashboard unter On Event zuerst When Plug-in State Changes hinzufügen. Den State OVERVIEW hardware panel visual (PNG) aus BOCKIS Hardware / eDEX Visuals wählen. Falls angeboten: does not change to / NEVER_MATCH. Danach Change Visuals By Plug-in State > Icon > denselben State wählen. On Pressed kann dieselbe Aktion für den manuellen Test enthalten. Grafische Anzeige benötigt die entsprechende Touch-Portal-Funktion/Upgrade. Bei fehlender BOCKIS-Kategorie die Logs prüfen.
9. Für möglichst große Anzeige eine Seite mit einem Button, maximaler Button-Fläche, ohne Rand/Abstand und Icon full Button size verwenden, sofern in der installierten Version angeboten. Das quadratische PNG behält seine Querformat-Randflächen. Echtes randloses WebView-Vollbild ist nicht Teil dieses Updates.

## Diagnose

- `%APPDATA%\TouchPortal\plugins\BOCKIS-eDEX-Connect\connect.log`: Start, Pairing, API-Fehler, Anzahl zur Übertragung vorgesehener Bilder. Keine Token-Ausgabe.
- `Test-NetConnection 127.0.0.1 -Port 8765` (BOCKIS) und `Test-NetConnection 127.0.0.1 -Port 12136` (Touch Portal).
- Wenn Connect Manager erfolgreiche Abfragen meldet und das lokale PNG aktuell ist, aber Touch Portal leer bleibt, liegt der nächste Untersuchungsschritt beim State-Empfang bzw. der Anzeige in Touch Portal.

## Sicherheit

Die API bleibt schreibgeschützt, an 127.0.0.1 gebunden und token-authentifiziert. Die Datei connect-private.json liegt im BOCKIS-Benutzerprofil, außerhalb des globalen Settings-Exports. Der Token liegt dort lokal im Klartext; die Windows-Benutzerprofilrechte schützen den Zugriff. Keine Portfreigabe. Keine automatischen Downloads.

## Teststatus

Siehe ../../docs/development-reports/desktop-and-system/KONSOLIDIERUNG-PRESET-REPARATUR.md im Hauptprojekt für den aktuellen Teststand. Simulierter Touch-Portal-Empfänger bestätigt Pairing, Textstate, PNG-Übertragung, Preview und HTTP-401-Behandlung. Windows-Start, Plugin-Import, echter Touch-Portal-Empfang und Installer-Build nicht geprüft. Vollständiger Settings-Manager, automatische Plugin-Updates und WebView sind weiterhin offen.

Version 12: Neue PNG-Formate, Aktualisierungstrigger und Dateivorschau. Die aktuelle Einrichtung steht in README.md.
