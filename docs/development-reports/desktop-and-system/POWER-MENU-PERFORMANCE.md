# BOCKIS 1.2.8.1 – Power Menu & Performance (erste Stufe)

Basis: BOCKIS-1.2.8.1-Preset-Wiederherstellung-Komplett.zip. Anwendungsversion und Touch Portal Connect 14 bleiben unverändert.

## Beenden und Presets

Power-Button und Beenden in den Einstellungen öffnen einen Dialog. Der Tray-Beenden-Auftrag wird durch den primären Renderer bearbeitet. Nur eine ausdrücklich bestätigte Aktualisierung darf ein existierendes Preset ersetzen; der bestehende Preset-IPC-Pfad einschließlich Sicherung und Revisionskontrolle wird weiterverwendet. Eine Neuerstellung ist separat möglich. Ohne Preset-Aktualisierung wird das aktuelle Layout gespeichert, dann die bisherige Shutdown-Animation ausgeführt. Ein abgelehnter oder fehlgeschlagener Speichervorgang beendet BOCKIS nicht. Der zuletzt ausdrücklich angewendete/erstellte/aktualisierte Preset-Name wird separat vom Start-Preset gespeichert; bei älteren Arbeitskonfigurationen ist die Auswahl zunächst leer. Beim Löschen wird die Referenz bereinigt. Andere Monitorfenster werden wie zuvor anhand ihrer zuletzt gespeicherten Zustände erfasst, nicht per simultaner Live-Erfassung.

## Sensoren und Rendering

- Keine starke Set-Referenz auf entfernte Hardware-DOM-Elemente. Konfigurationsänderungen ermitteln verbundene Wurzeln im Dokument.
- Im Overview-Modus werden die klassischen Kacheln nicht aufgebaut und bisherige klassische DOM-Kinder freigegeben. Unveränderte klassische Kacheln werden nicht ersetzt; der Ansichtsmodus bleibt aktualisierbar.
- Die Sensorübersicht erzeugt die Detailtexte nur bei geöffnetem Diagnoseabschnitt; beim Einklappen wird der Text entfernt. Der Sensorzähler bleibt aktiv. Native, HWiNFO- und allgemeine Zuordnungsfelder werden nur bei geöffnetem Abschnitt aufbereitet. Der Setup-Entwurf wird für offene Detailbereiche berechnet. Beim erneuten Öffnen werden die letzten Daten sofort angezeigt.
- 750-ms-Cache für erfolgreiche Hardware-Snapshots im gemeinsamen Node-Hardwaremonitor; laufende Anfragen werden weiterhin zusammengefasst. Ein manueller Scan umgeht den Cache. Fehler werden nicht gecacht. Das Intervall der sichtbaren Hardwareansicht bleibt bei 2 Sekunden.
- Touch-Portal-Rasterizer: ein exakter PNG-Cache (SVG und alle Bildparameter als Schlüssel), keine erneute Rasterisierung bei identischer Eingabe. Das Hilfsfenster wird nach 30 Sekunden ohne neue Rasterisierung freigegeben; bei neuer Bildarbeit wird es wieder erzeugt. Die bereits bestehenden Größen- und Zeitlimits bleiben erhalten.
- Tray → BOCKIS Ressourcen-Diagnose: Electron-Metriken pro Prozess als Momentaufnahme, Hardware-Helfer-PID, Pfad, letzte gemeldete Rechte-/PawnIO-Information und kumulative Anfrage-/Cache-Zähler. Keine periodische Abfrage durch dieses Diagnosefenster. CPU/RAM der nativen Hilfskomponente und des externen Touch-Portal-Plugins sind nicht in den Electron-Metriken enthalten. CPU-Prozentwerte sind Momentaufnahmen, keine Lastmessung über ein festgelegtes Zeitfenster.

## Tests

`npm test`: 421 Tests, 419 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprachprüfung 978 Schlüssel je Sprache; Panel-Tour-Prüfung bestanden. Cache/Scan, Preset-Referenz und Renderer-Freigabe wurden automatisiert geprüft. Zusätzliche Chromium-Tests (Linux, isolierte Originalfunktionen, simulierter IPC/Shutdown): Power-Dialog Abbruch, abgelehnte Überschreibung, Fehler, Update, Create und Beenden ohne Aktualisierung; Sensorübersicht auf-/zuklappen, verzögerter Aufbau der Mapping-Felder, Wechsel Overview/Klassisch. Kein echter Windows-/UAC-/Electron-Kompletttest, kein gemessener Vorher-Nachher-RAM-/CPU-Wert. Native Temperaturerfassung in diesem Schritt unverändert.

## Noch offen

Leistungsprofile, vollständige Live-Erfassung aller Monitore vor Preset-Speicherung, Soll-Ist-Vergleich/automatische Erkennung geänderter Presets im Power-Dialog, Neustart im Power-Menü, genauere native Prozessmetriken, weitere gemeinsame Systemabfragen, Messung unter Windows. Die tatsächliche CPU-/SSD-Temperatur und der Admin-Fix sind auf dem Nutzerrechner gesondert zu prüfen. Bei älteren Builds können Sensor-Diagnosen abweichen; ein Dateipfad ist kein Nachweis der kompilierten Helferversion.

Build-BOCKIS.bat, package.json, Codesignierung, GitHub Actions und Plugin-Dateien bleiben unverändert. Neues Archiv in einen leeren Projektordner entpacken und regulär bauen.
