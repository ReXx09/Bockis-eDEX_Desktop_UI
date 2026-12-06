# Connect 14 – Sensor Panel Studio, erste Ausbaustufe

Basis: Connect 13 & HWiNFO. Die Desktop-Anwendung bleibt auf Version 1.2.8.1. Die neuen Vorlagen sind zunächst ausschließlich im Connect-Export verfügbar; der Desktop-Designer ist unverändert.

## Einrichtung (Touch Portal 4.7)

- BOCKIS aktualisieren, Plugin Version 14 importieren, Touch Portal neu starten.
- Overview rendering: Independent layout.
- Overview template: TRON oder ADVANCED.
- Overview image format: 16:9 Landscape oder 4:3 Tablet (nach Gerät).
- Overview quality: Standard (800 px), HD (1280 px), Full HD (1920 px). Bei Custom resolution bleiben die expliziten Maße (200–1600 je Achse) maßgeblich.
- Overview canvas: Square compatibility canvas für quadratisch erwartete Button-Bilder, sonst Native display format. Das eigentliche Bild wird proportional zentriert; Balken außerhalb des Inhalts sind möglich.
- Overview history: Schalter für TRON-Verläufe; bis zu 121 reale Samples in den letzten zwei Minuten. Fehlende Messwerte erzeugen Lücken. Die Historie beginnt beim Abruf und wird nicht gespeichert.
- Save local preview: on; Connect Live-Vorschau im BOCKIS-Tray zeigt die tatsächlich übertragene PNG-Datei.
- Interval (ms): zunächst 2000, bei ausreichend Leistung 1000.

TRON zeigt CPU/GPU-Temperatur, Lastverläufe, RAM und CPU-Lüfter. ADVANCED zeigt CPU/GPU-Last, Takt, Leistung, Lüfter, RAM/VRAM, Netzwerk und bis zu acht Laufwerke (freier Speicher und Temperatur). Die Anordnung ist fest, die neun Slot-Overrides betreffen weiterhin HUD/GRID. Fehlende Daten werden als N/V angezeigt. HWiNFO-Sensorzuordnungen und LHM-Fallback bleiben wie in Connect 13.

Die PNG-Größe bleibt auf maximal 2,8 Millionen Base64-Zeichen begrenzt. Bei Ausfall des gemeinsamen Renderers verwendet das Plugin die bisherige HUD-Fallback-Grafik; bei TRON/ADVANCED wird dies im Overview PNG status kenntlich gemacht. Full HD wurde in Chromium mit Testdaten geprüft, nicht auf einem realen Touch-Portal-Gerät. Bei Problemen HD/Standard oder native Zeichenfläche ausprobieren.

Nicht enthalten: vollständiger separater Studio-Editor, neue Desktop-Vorlagen, freie Instrumentenanordnung für TRON/ADVANCED, importierbare Touch-Portal-Seiten, native Live-Vorschau im Touch-Portal-PC-Editor, Theme-Schrift-Einbettung, 4K. Keine Änderungen an Windows-Treibern, Signierung, Build-BAT oder GitHub Actions.
