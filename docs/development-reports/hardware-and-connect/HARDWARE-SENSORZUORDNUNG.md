# Hardware-Monitor: manuelle Sensorzuordnung (1.2.8.1)

Dieses kumulative Update enthält das vorherige Hardwaremonitor-Update und die manuelle Sensorzuordnung. Basis: BOCKIS-1.2.8.1-korrigiert.zip. In den Hauptordner entpacken und vorhandene Dateien ersetzen.

Jede Hardware-Kachel bietet eine aufklappbare Sensorzuordnung. Automatisch ist der Standard. Die Auswahl wird sofort gespeichert; die Schaltfläche stellt die Automatik für die jeweilige Kachel wieder her. CPU-Lüfter können auch Mainboard-Lüfter verwenden. GPU, VRAM, Netzwerk und Datenträger sind gerätebezogen. Nur passende Sensortypen werden angeboten. Ein manuell zugeordneter Sensor ohne aktuellen Wert ergibt N/V, nicht einen anderen Sensorwert. Die Laufwerkskapazitäten stammen weiterhin vom Dateisystem. Der Lüfterbereich teilt die Zuordnung mit CPU/GPU. Die Auswahl wird über die vorhandene Settings-IPC gespeichert und zwischen Fenstern synchronisiert; einzelne Änderungen werden im Hauptprozess mit den aktuellen Einstellungen zusammengeführt.

Tests: 331 insgesamt, 329 bestanden, 2 übersprungen, 0 fehlgeschlagen. Release-Preflight bestanden. JavaScript-Syntax geprüft. Windows-/Electron-Laufzeit, reale Sensoren und C#-Build nicht praktisch geprüft. Keine Änderung der Versionsnummer, GitHub Actions oder Codesignierung.
