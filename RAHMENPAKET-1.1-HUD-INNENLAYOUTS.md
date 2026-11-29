# BOCKIS Rahmenpaket 1.1 – HUD-Innenlayouts

## Bedienung

Unter **Einstellungen → Theme Studio → Fenster & Panels** lassen sich **Außenrahmen** und **Innenlayout** unabhängig voneinander auswählen. Die Innenlayouts sind:

- **Standard:** bisheriges Layout ohne zusätzliche Dekoration; alle bereits vorhandenen Themes bleiben optisch wie bisher.
- **HUD Divider:** technisch markierte Trennlinien mit Endmarken und HUD-Segmenten.
- **Tactical Grid:** feines Punktraster und Zielmarkierungen.
- **Instrument Panel:** doppelte Instrumentenlinien und umrandete Messfelder.
- **Terminal Divider:** gestrichelte Linien, Scanlines und seitliche Datenmarkierungen.
- **Scale / Ruler:** umlaufende Maßstabsstriche.
- **Automatisch nach Paneltyp:** CPU/RAM mit HUD Divider, Wetter mit Instrument Panel, Uhr mit Scale/Ruler, Terminal und Dateipfade mit Terminal Divider, Karte/Desktop mit Tactical Grid; nicht zugeordnete Panels erhalten HUD Divider.

Zusätzliche Optionen: **Dichte**, **Linienstärke**, **Trennlinien-Stil** und die Schalter **Skalenmarkierungen**, **Rasterpunkte** und **Abschnittsrahmen**. Änderungen erscheinen sofort in der Studio-Vorschau. Für die echte Desktop-Vorschau muss wie bisher ausdrücklich die eDEX-Vorschaufunktion aktiviert werden. Permanentes Übernehmen erfolgt durch Speichern/Aktivieren des Themes.

## Umsetzung

- `lib/theme-studio-store.js`: Validiert `frameLayout` und `frameDetails`; alte Themes erhalten `standard`.
- `src/frame-layouts.js`: Bestimmt Layouts, Profile und sichere CSS-Variablen ohne externe Abhängigkeiten.
- `src/frame-layouts.css`: Zeichnet die reinen HUD-Markierungen für echte Panels und die Theme-Studio-Vorschau.
- `src/renderer/desktop-layout.js` und `src/renderer.js`: Aktivieren die Styles beim Themewechsel und beim Erzeugen neuer Panels einschließlich Dateifenster.
- `src/theme-studio.js` und `src/locales/{en,de,zh-Hant}.json`: Bedienoberfläche und vollständige Übersetzungen.

Die CSS-Dekoration verwendet `pointer-events:none`; Menüschaltflächen, Scroll- und Resize-Bereiche bleiben interaktiv. Der Inhalt des Panels wird nicht umgebaut, und die ursprünglichen Modul-Styles bleiben erhalten. Bei **Uhr ohne Rahmen** und **Dock ohne Rahmen** sind die neuen Markierungen deaktiviert. Die Innenlayouts werden **nicht** auf normale Einstellungs-/Dialogfenster oder Windows angewendet.

## Datenbeispiel

```json
{
  "panelStyle": "chamfer",
  "frameLayout": "tactical-grid",
  "frameDetails": {
    "density": "normal",
    "dividerStyle": "ticks",
    "lineWidth": 1,
    "tickMarks": true,
    "gridDots": true,
    "sectionBorders": true
  }
}
```

## Prüfung und Grenzen

`node --test test/frame-layouts-11.test.js` testet Profile, Alt-Theme-Kompatibilität, ungültige Werte, Sprachmodule und Renderer-Anbindung. Der vollständige Windows-11-/Electron-Laufzeittest, insbesondere auf sehr kleinen Panels und mit eingebetteten Modulen, muss noch praktisch durchgeführt werden. Für einzelne Panels mit individuellen Trennlinien werden bewusst keine bestehenden Modulstrukturen überschrieben: die generische HUD-Dekoration ergänzt sie nur.
