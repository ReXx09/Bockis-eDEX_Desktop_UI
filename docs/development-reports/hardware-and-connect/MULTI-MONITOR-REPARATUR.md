# Multi-Monitor-Reparatur (Basis Connect 0.9)

- Layoutparameter werden pro Electron-Display-ID gespeichert. Standardmäßig betrifft das Speichern nur den aktuellen Monitor. Die Option zur Übernahme auf alle verbundenen Monitore ist ausdrücklich zu bestätigen.
- Im Layoutbereich lässt sich ein anderes Monitorfenster auswählen und dessen Settings öffnen. Ungespeicherte Eingaben werden nach Bestätigung verworfen.
- Beim Wegfall der Randzone werden betroffene Panels ins Grid übernommen; ihre Geometrie wird gespeichert. Beim erneuten Aktivieren kann die alte Randzonenposition des aktuellen Monitors auf Wunsch wiederhergestellt werden.
- Die Wiederherstellung ist keine Garantie für konfliktfreie Positionierung bei geänderter Auflösung oder geänderten Zonenabmessungen. Die Windows-Laufzeitprüfung steht aus. Bei globalem Layoutwechsel muss die Wiederherstellung je Monitor separat geprüft werden.
- Monitoridentifikation per Bildschirmnummer und dauerhafte hardwarebasierte Identität über Anschlusswechsel hinweg sind nicht Bestandteil dieses Updates.
- Tests unter Linux: 357 insgesamt, 355 bestanden, 2 übersprungen; Release-Preflight und JS-Syntaxprüfungen erfolgreich. Kein Windows-Installer-Build durchgeführt.

## Praxistest
1. Bestehende Benutzereinstellungen sichern.
2. Auf einem Monitor Vollbild-Grid wählen und speichern. Andere Monitore dürfen ihre Layoutmodi nicht ändern.
3. Betroffene Randzonen-Panels prüfen. Panel-Setup darf keine Randzone anbieten.
4. Standardlayout wieder aktivieren und Wiederherstellung bestätigen. Lage und Größe kontrollieren.
5. Über die Monitorauswahl ein anderes Fenster öffnen und dessen Layout bearbeiten.
6. Anwendung neu starten und alle Profile prüfen.
