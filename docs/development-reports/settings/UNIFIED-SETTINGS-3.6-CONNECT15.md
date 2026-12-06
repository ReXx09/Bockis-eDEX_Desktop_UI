# Unified Settings 3.6 – Connect Manager 15

Basis: BOCKIS 1.2.8.1 Unified Settings 3.5 Performance Manager. Anwendungsversion, Build, Installer, Signierung, GitHub Actions und Touch-Portal-Plugin Version 14 bleiben unverändert. Connect Manager 15 ist die neue BOCKIS-seitige Verwaltungsoberfläche, keine neue Plugin-Protokollversion.

## Bedienung
- Einstellungen → Integrationen → Touch Portal Connect; ebenfalls Schnellzugriff im Control Center.
- Aktivieren/Deaktivieren wirkt global und wird unmittelbar separat in connect-private.json gespeichert. Tray und Einstellungen benutzen denselben Manager. Der vorhandene Token und seine bisherige Speicherung bleiben erhalten; beim Kopieren wird er ausschließlich vom Hauptprozess in die Zwischenablage geschrieben, nicht über IPC an den Renderer geliefert. Die Zwischenablage ist kein sicherer Tresor. Kein neuer Token und keine Rotation.
- Anzeige von laufender API und gespeicherter Autostart-Einstellung, erfolgreichen Abfragen, HTTP 401/503, letztem Erfolg und Sensorstatus. Zähler beziehen sich auf die aktuelle Serverlaufzeit und schließen Selbsttests ein. Eine API-Antwort ist keine Empfangsbestätigung von Touch Portal bzw. Tablet.
- API-Test: echter authentifizierter GET auf http://127.0.0.1:8765/v1/hardware mit 5 Sekunden Zeitlimit und 1 MiB maximalem erfolgreichen Antwortkörper. Keine konfigurierbare Zieladresse, keine Freigabe ins Netzwerk. Fehlercodes ohne Token oder rohen Antworttext. Selbsttest kann eine Hardwareabfrage auslösen; reguläres Statuspolling nicht.
- Hardware-Kurzansicht zeigt die letzte erfolgreiche API-Antwort (CPU/GPU Last und Temperatur, RAM Last, Anzahl Laufwerke, Messzeit). Fehlende Werte werden als Strich angezeigt, Null bleibt Null. Die PNG-Vorschau verwendet die vorhandene lokale Datei mit Zeitstempel; manuell aktualisieren. Kein garantierter Empfang am Tablet.
- Status automatisch alle drei Sekunden nur bei sichtbarer Seite, optional abschaltbar. Kein zusätzlicher permanenter Hintergrundtimer. Vorhandenes Tray-Menü bleibt verfügbar.
- Einrichtungshilfe in Deutsch, Englisch und traditionellem Chinesisch.

## Sicherheit und Tests
Nur vertrauenswürdige Hauptframes der Monitorrenderer dürfen die neuen IPC-Methoden verwenden. Bestehende HTTP-Authentifizierung und Loopback-Bindung bleiben unverändert. Aktivierungswechsel sind serialisiert; bei Speicherfehler wird der vorherige Laufzustand wiederhergestellt, soweit möglich; ein Fehler wird gemeldet. Keine Änderung der Theme-/Preset-Daten.

Sieben neue Node-Regressionstests (Manager, konkurrierende Aktionen, Portfehler, Rollback, echter HTTP-Test, Zeitlimit/Antwortvalidierung, Datenminimierung und IPC-/UI-Anbindung; mehrere Prüfungen pro Test). Chromium-Komponententest unter Linux mit simuliertem IPC: Ein/Aus, Selbsttest, Kopieren, Nullwerte, schmaler Viewport, Polling-Stopp bei Seitenwechsel und Entsorgung. Kein Windows-/Electron-/Touch-Portal-Praxistest und keine echte Tablet-Verbindung geprüft. Plugin bleibt Version 14 und benötigt wegen dieses Managers keine Neuinstallation. Token-Datei nutzt unverändert die vorhandene lokale Speicherung, keine neue Verschlüsselung oder Rotation.
