# Hardware-Monitor – Korrektur für BOCKIS 1.2.8.1

Dieses Update in den Hauptordner der bereits korrigierten Version 1.2.8.1 entpacken und Dateien ersetzen. Keine Versionsänderung, kein GitHub Actions / Codesigning, keine Schriftdateien und keine vorkompilierte EXE.

- Sensorlimit 500 entfernt, erkannte Sensoren ohne gültigen Messwert werden als null übermittelt.
- CPU-Takt: Durchschnitt verfügbarer Kern-Takte als Fallback; CPU-Temperatur: höchster verfügbarer Kernwert als Fallback, keine erfundenen Werte.
- Zusätzliche GPU-Leistungssensornamen; VRAM-Gesamt aus passenden belegten und freien Werten, sofern möglich; RAM-Takt aus ausdrücklich benanntem Mainboard-Sensor.
- Laufwerkskapazitäten unabhängig vom Live-Sensorstatus anzeigen.
- Prüfen schließt und öffnet LibreHardwareMonitor erneut; Scan wird nicht durch laufenden Snapshot verschluckt.
- Aufklappbare Sensorübersicht mit ID, Typ, Name und Messwert. N/V bedeutet, dass kein gültiger Messwert geliefert wurde. Generische Mainboard-Lüfter werden nicht automatisch als CPU-Lüfter ausgegeben.
- Das kleine Hardware-Inspector-Panel bleibt auf sechs gültige Messwerte begrenzt; die ausführliche Sensorübersicht befindet sich im eigenständigen Hardware-Monitor.

## Windows-Prüfung
1. Im Hauptordner `npm test`, dann `npm run build-hardware-monitor` und `npm start` ausführen. Der .NET-8-SDK muss verfügbar sein. Für den Installer wie gewohnt Build-BOCKIS.bat verwenden.
2. Hardware-Monitor öffnen, Setup auf Detailliert stellen, Prüfen drücken, Sensorübersicht öffnen. Anzahl gültiger / erkannter Sensoren prüfen.
3. Fehlende Werte mit der Sensorübersicht vergleichen. Fehlt ein Sensor dort vollständig, stellt die Hilfskomponente ihn nicht bereit. Steht dort ein gültiger Wert, fehlt möglicherweise eine Zuordnung im Dashboard. PawnIO und Zugriffsrechte prüfen; keine automatische Rechteerhöhung eingebaut.

Linux: npm test 328 Tests, 326 bestanden, 2 übersprungen, 0 fehlgeschlagen; Release-Preflight bestanden. C#-Build und Windows-Hardwarezugriff nicht geprüft (kein .NET SDK / Windows). Die zusätzlichen Sensornamen wurden mit synthetischen Testdaten geprüft, nicht mit tatsächlicher Hardware.
