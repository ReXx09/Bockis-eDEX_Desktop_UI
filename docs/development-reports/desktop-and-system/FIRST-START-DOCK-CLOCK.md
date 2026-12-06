# BOCKIS 1.2.8.1 – Adaptive First Start, Dock & Clock

Basis: Electron Runtime Build Hotfix. Keine Änderung an Build-BAT, Electron-Version, Signierung, GitHub Actions oder Connect 14.

## Erststart
- Entfernt das feste Standard-Panelset. Neue Monitorlayouts werden einmalig nach refit und Zonenmigration aus der logischen Workspace-Größe und dem effektiven Grid berechnet.
- Priorisiert Systemdesktop, Uhr und bei Platz CPU, RAM, Laufwerke sowie Task-Panel; reserviert die Dock-Zeile. Zusätzliche Monitore ohne gespeichertes Layout starten leer. Keine WebGL-Weltansicht, Prozessliste oder Kalender als automatische Standardmodule.
- Das erzeugte Layout wird gespeichert und durch die vorhandene Geometrie-Schutzlogik vor erneutem Repacking bewahrt. Task-Panel-Größe bleibt zunächst fest. Reset über die vorhandene Layout-zurücksetzen-Aktion verwendet denselben Planer. Vorhandene gespeicherte Layouts werden nicht durch ein neues Startlayout ersetzt. Extrem kleine oder ungünstig konfigurierte Skalierzonen können bewusst ohne Systemdesktop starten, wenn seine Mindestgröße nicht passt.
- Keine Auswahl verschiedener Startprofile in dieser Stufe; kein automatisches Umordnen bei späterer Änderung der Monitorauflösung.

## Dock
- Position und Abmessungen sowie Rahmenstil aus dem lokalen Monitorzustand, keine zusätzlichen globalen Saves in den Dock-Settern. Position in Add-Picker und Einstellungen > Panels & Dock.
- Festes Dock wird nicht mehr durch Grid-Snap oder Zonen-Clamp verschoben; alte Gridfelder werden bei der Geometrie-Aktualisierung entfernt. Layoutbelegung benutzt die sichtbare Dock-Geometrie. Ein reines Uhr-Layout eines Nebenmonitors wird nicht mehr als veraltete Spiegelung verworfen.
- Dock ist das Minimierungsdock; Task-Panel bleibt separat positionierbar. Der globale Uhrenfarbwert bleibt wie zuvor global.

## Uhr
- Farbwähler und gültiger HEX-Wert synchronisieren sich, auch beim change-Ereignis. Beim Speichern wird der gültige Wert verwendet; analoge Uhr übernimmt den Akzent (Sekundenzeiger bleibt orange).
- LED-Pixel werden an die tatsächliche Panel-Innenfläche angepasst, begrenzte Überläufe, kein Clock-Timer ohne sichtbares Uhrenpanel.

## Validierung
- npm test: 446 Tests, 444 bestanden, 0 fehlgeschlagen, 2 übersprungen (vorhandene plattformabhängige Tests).
- Neue Berechnungstests: 192 Kombinationen aus 6 Auflösungen, 4 DPI-Stufen, 4 Gridgrößen, 2 Dockpositionen; Grenzen, Kollisionsfreiheit und Zonen überprüft. Weitere Tests: kleines und leeres sekundäres Layout, LED-Größe, simulierte Dock-Geometrie und serialisierte Position, Farbauswahl und Save-Patch.
- Keine echte Windows-/Electron-Installation oder physischer Multi-Monitor-Test. Das vorhandene Arbeitslayout auf einem bereits eingerichteten PC muss bei Bedarf bewusst zurückgesetzt werden; vorher Preset sichern.
