# BOCKIS 1.2.8.1 – Hardware Responsive / Connect 12

Basis: BOCKIS-1.2.8.1-Konsolidiert-Preset-Reparatur-Komplett.zip. Anwendungsversion, Build-BOCKIS.bat, GitHub Actions, Codesignierung unverändert.

## Bedienung
Hardware-Monitor über das Zahnrad öffnen. Ansicht, HUD/GRID/CUSTOM, neun Slot-Zuweisungen, CUSTOM-Designer, GPU-Auswahl, Sensorzuordnungen, Prüfen, Sensorübersicht, Touch-Portal-Hilfe und PNG-Vorschau befinden sich im Panel-Setup. Ansicht/Layout/Sensorzuordnungen werden als Entwurf bearbeitet und erst mit Speichern übernommen. Schließen verwirft den Entwurf. Die Prüfaktion und PNG-Aktualisierung sind sofortige Diagnoseaktionen. GPU-Auswahl ist eine globale hardwareabhängige Präferenz und gehört nicht zu Presets.

HUD und GRID passen ihre Anordnung an breit/quadratisch/hoch an; ResizeObserver aktualisiert sie bei Panelgrößenänderungen. CUSTOM behält die Geometrie und wird proportional in die Fläche eingepasst. Sehr kleine Panels haben naturgemäß kleine Texte. Die klassische Detailansicht darf weiterhin scrollen. Native Overview-Vorschau und PNG-Dateivorschau sind getrennt.

## Touch Portal
Plugin-Version 12 importieren. Save local preview = on. Overview image format = square / landscape / portrait. Overview refresh trigger als Ereignis und OVERVIEW hardware panel visual (PNG) als Icon-Aktion wählen (Pro). Alternativ Keep Button Icon The Same As External File mit overview-preview.png. Details in touch-portal/README.md. PNG-Datei wird aus dem bekannten Plugin-Verzeichnis gelesen, ohne beliebige Dateipfade aus dem Renderer zu akzeptieren. Bildstatus zeigt erzeugte Bytes, nicht bestätigten Empfang. Vorhandener Token bleibt erhalten, wenn Touch Portal die Plugin-Einstellungen beibehält.

## Tests / Grenzen
374 Node-Tests: 372 bestanden, 0 fehlgeschlagen, 2 übersprungen. 922 Sprachschlüssel je Sprache; Panel-Tour-Prüfung bestanden. Separater Chromium-Test mit echten Panel-Skripten und CSS bei 930×370, 500×500, 250×550, 160×120 und 1000×150: keine Overview-Scrollbalken; Entwurf, CUSTOM-Änderung, Sensor-/GPU-Auswahl, Verwerfen und Übernahme getestet. Testumgebung simuliert Sensoren, nicht die gesamte Electron-Anwendung. Plugin-Pairing und PNG-Übertragung wurden mit simuliertem Touch Portal geprüft. Windows-Build und echter Touch-Portal-4.7-Editor/Tablet-Test stehen aus. Release-Preflight meldet fünf fehlende Kernschriften, die der vorhandene Build-Prozess bereitstellt. Keine Schriftdateien oder npm-Abhängigkeiten im Archiv.

Die Screenshots zeigen 0/35 CPU-Temperatursensoren mit Werten, 0/0 Storage-Temperatursensoren und Elevated: no. Das ist ein getrenntes Problem der Hardwareerfassung. Die neue Darstellung erzeugt keine Ersatztemperaturen. Administrator-Test und Hardware-Diagnose bleiben erforderlich.
