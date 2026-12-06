# Touch Portal: Live-Gauge-PNGs für Messwerte

## Ziel

Numerische Text-States sollen ergänzende, direkt als Button-Icon nutzbare Gauge-PNGs erhalten. Die bestehenden Textwerte und übrigen Plugin-Ausgaben bleiben unverändert.

## Umsetzung

- Plugin-Version 16 stellt 21 zusätzliche Gauge-States bereit: CPU/GPU (Last, Temperatur, Takt, Leistung und Lüfter), Board-Temperatur, RAM/VRAM (Last, Takt, genutzt und gesamt) sowie Netzwerk-Upload und -Download.
- Jede Grafik ist ein eigenes 256 × 256-PNG und wird vom bestehenden Visual-State-Update zusammen mit den Textwerten erneuert.
- Last-Gauges verwenden eine 0–100-Skala; Temperatur-Gauges eine 0–120-Skala. Andere Einheiten erhalten eine lesbare, an den Messwert angepasste Skala; RAM-/VRAM-Belegung bezieht sich auf die gemeldete Gesamtkapazität.
- Fehlende Werte erscheinen als `N/V`; `LIVE`/`OFFLINE` zeigt den Verbindungsstatus. Numerische Text-States bleiben als auslesbare Alternativen erhalten.
- Es wurden keine zusätzlichen Actions oder Events eingeführt. Für jeden Gauge-Button kann in Touch Portal der passende State als Icon aktualisiert werden.

## Geänderte Bereiche

- `touch-portal/BOCKIS-eDEX-Connect/visuals.js`: PNG-Rendering je numerischem Messwert.
- `touch-portal/BOCKIS-eDEX-Connect/entry.tp`: Live-Gauges-Gruppe, 21 PNG-States und Plugin-Version 16.
- `test/touch-portal-visuals.test.js`, `test/touch-portal-connect.test.js`: Gauge-Rendering und vollständige State-Deklarationen.
- Touch-Portal-Anleitungen, Connect-Manager-Texte und Sprachkataloge.

## Prüfung

- Gezielte Renderer- und Plugin-Tests: 18 bestanden.
- `npm test`: 656 bestanden, 1 übersprungen, 0 fehlgeschlagen; i18n- und Panel-Tour-Prüfungen ebenfalls erfolgreich.
- `BOCKIS-eDEX-Connect-Version16.tpp`: Version 16, 81 States einschließlich 21 Live-Gauges; alle 10 Plugin-Dateien stimmen mit dem Quellordner überein.
- Ein echter Touch-Portal-Editor- und Tablet-Praxistest ist separat erforderlich.
