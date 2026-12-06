# Unified Settings 3.2 – Desktop-Geometrievorschau mit Sicherheits-Timeout

Basis: BOCKIS-1.2.8.1-Unified-Settings3.1-Control-Center-Komplett.zip. Anwendungsversion 1.2.8.1 unverändert.

## Bedienung
In den Einstellungen des gewünschten Monitors eine Layout-Seite öffnen, z. B. Layout & Zonen → Randzone. Werte bearbeiten und in der Live-Ansicht „Auf Monitor testen“ wählen. Die Vorschau wird als modaler Vollbild-Layer im bestehenden Renderer angezeigt. Das Settings-Fenster ist für diese Zeit unsichtbar; der tatsächliche Desktop bleibt unter dem halbtransparenten Entwurf sichtbar. Der Entwurf zeigt das Raster, die Zonen, die vorgesehenen Panel-Rechtecke einschließlich Kollisionsmarkierungen und die symbolische Dock-Position. Die Ansichtsoptionen Raster/Zonen gelten auch für diese Vorschau. Im Vergleichsmodus (gespeicherter Zustand) ist die Aktion deaktiviert.

- 15 Sekunden bis zur automatischen Rückkehr. „Vorschau beenden“ oder Escape beendet sie sofort. „Entwurf bestätigen“ führt ebenfalls zurück, mit Hinweis auf den normalen Speichern-Button. Alle drei Varianten lassen die Entwurfsfelder erhalten; keine davon speichert Einstellungen.
- Änderungen an Fenstergröße oder Monitorkonfiguration, Schließen der Einstellungen, Seitenwechsel, Verbergen der Seite und Entfernen des Dialogs räumen die Sitzung auf. Ein Timer pro geöffneter Vorschau; kein permanentes Polling. Der bestehende Dialog-Mausmodus wird über das vorhandene Dialog-Ereignis informiert.
- SVG-Muster-ID ist von der In-Menü-Vorschau getrennt. Keine neuen Sensorabfragen, Prozesse, WebGL-Instanzen oder Electron-Fenster.

## Sicherheitsgrenzen
Die neue Ansicht ist eine visuelle Projektion auf den ausgewählten BOCKIS-Monitor, keine temporäre Anwendung realer Panelgrößen oder Windows-Arbeitsbereiche. Die bisherigen Panels und ihr bisheriges Hintergrundraster können unter der Projektion sichtbar bleiben. Die vorhandenen Layout-Daten, Panel-DOM-Positionen, Monitorprofile und Presets werden nicht geschrieben; es gibt daher keinen persistierten Zustand, der beim Timeout zurückgeschrieben werden müsste. Die spätere tatsächliche Anwendung erfolgt ausschließlich über den bisherigen allgemeinen Speichervorgang. Eine vollständige Reflow-Simulation, echter Live-Resize mit Windows-Rollback, separates Vorschaufenster und Preset-Miniaturen bleiben offen.

## Prüfung
`npm test`: 465 Tests, 463 bestanden, 0 Fehler, 2 übersprungen; 1079 kanonische Übersetzungsschlüssel je Sprache, Panel-Tour-Prüfung bestanden. Drei neue Regressionstests (Ablaufzeit, idempotenter Abbruch, keine Speicheraufrufe und Cleanup-Verknüpfung).
Separater Chromium-Komponententest unter Linux mit synthetischem Renderer-Zustand und simulierter Zeit: Vollbildgröße, 15/8/0 Sekunden, Escape, Bestätigen, Resize, Refresh, Dispose, Entfernen des Settings-Fensters, Erhalt von Entwurf und Zustand, eindeutige SVG-Muster-ID und Vergleichsmodus erfolgreich. Bestehende Navigation, Drag-Zonengrenzen, Großansicht und Kollisionsdiagnose ebenfalls geprüft. Kein realer Windows-/Electron-/Multi-Monitor-Test.

Build-BAT, Setup, GitHub Actions, Codesignierung, Connect 14 und Paketversion bleiben unverändert.
