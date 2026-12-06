# BOCKIS 1.2.8.1 – Unified Settings 4.2: Skalierzonen-Steuerkreuz

Basis: Unified Settings 4.1 – Live-Fokus. Keine Änderung der Anwendungsversion, Installer, Build-Dateien oder gespeicherten Settings-Struktur.

## Bedienung

- Unter Layout & Zonen → Skalierzone oder Randzone steht ein gemeinsames Steuerkreuz direkt im Einstellungsbereich. In der Großansicht wird dasselbe Steuerelement in die Live-Vorschau verschoben.
- Standardmodus: Vergrößern. Die gewählte Richtung reduziert den entsprechenden Randabstand, die Nutzfläche wächst zur gewählten Seite. Verkleinern erhöht den Randabstand und reduziert die Nutzfläche auf dieser Seite. Die Pfeile bezeichnen die Seite, nicht die tatsächliche Bewegungsrichtung im Verkleinern-Modus.
- Schrittweite: 1, 2 oder 5 Rasterzellen. Der effektive Pixelschritt (lokales Monitor-Raster) wird angezeigt. Jede Seite zeigt ihren konfigurierten Rasterabstand in Pixeln und Zellen; die Mitte zeigt die resultierende Nutzfläche in Pixeln. Ein nicht rasterfüllender Rest am rechten/unteren Monitorrand ist kein zusätzlicher eingestellter Rasterabstand.
- Die Pfeile sind bei Erreichen einer Grenze deaktiviert. Die jeweils gegenüberliegende Grenze bleibt unverändert. Verkleinern hält mindestens zwei Rasterzellen in der jeweiligen Achse frei; der vorhandene Höchstwert von 45 Zellen pro Rand bleibt erhalten. Bereits ungültige Entwürfe können schrittweise vergrößert werden; die Nutzfläche wird dann erst nach gültiger Geometrie wieder als Maß angezeigt.
- Mausgriffe und bisherige Zahlenfelder unter Randzone bleiben nutzbar. D-Pad schreibt ausschließlich in dieselben Zahlenfelder und löst den bestehenden Input-/Entwurfsweg aus. Kein Auto-Speichern, keine zusätzliche IPC-Schnittstelle, kein zusätzlicher dauerhafter Einstellungswert.
- Gespeicherter Vergleich, ausgeblendete Zonen und deaktivierte Skalierzone: Steuerkreuz ist schreibgeschützt. Menüwechsel blendet es außerhalb der beiden Zonenseiten aus. Separate native Vorschau folgt der vorhandenen Geometrieübertragung, enthält aber selbst kein Steuerkreuz.
- Bedienung über Mausklick sowie Tab/Enter/Leertaste; Texte in Deutsch, Englisch und traditionellem Chinesisch.

## Prüfung

- `npm test`: 503 Tests, 501 bestanden, 0 fehlgeschlagen, 2 übersprungen; i18n und Panel-Tour-Prüfung erfolgreich. Zwei neue Tests für Richtung, effektives Raster, Schrittweite, Grenzwerte und Korrektur ungültiger Entwürfe.
- Syntaxprüfung für `src/renderer.js` und `src/renderer/settings-layout-preview.js` erfolgreich.
- Chromium-Komponententest mit echten Layout-/Vorschaufunktionen und Test-Monitorzustand: Klicks aktualisieren Originalfelder und Geometrie, Schrittweiten-/Moduswechsel, gespeicherter Vergleich, ausgeblendete/deaktivierte Zonen, Menüwechsel, Großansicht und Grenzwerte erfolgreich.
- Keine echte Windows-/Electron-Laufzeit, DPI-/Monitorwechsel auf dem Zielgerät oder Installer-Erstellung geprüft. Die Pixelangaben verwenden das vorhandene effektive Renderer-Raster, nicht eine neue physische DPI-Umrechnung.
