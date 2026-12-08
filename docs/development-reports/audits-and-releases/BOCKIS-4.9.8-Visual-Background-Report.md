# BOCKIS 1.2.17.0 – Unified Settings 4.9.8 / Visual Background Studio

Basis: 1.2.16.0 (4.9.7 Visual Focus). Herausgeber ReXx09. Keine neuen Hauptmenüs, kein zweiter Vorschaucontainer, keine Änderungen am geschützten Standard-Preset oder an der allgemeinen Speichertransaktion.

## Umsetzung

- Katalog: sechs vorhandene Hintergrund-IDs bleiben erhalten; zwölf statische Muster ergänzt (`circuit`, `cyber-grid`, `dots`, `radar`, `blueprint`, `carbon`, `wave`, `stars`, `network`, `diagonal`, `triangles`, `energy`). Die Settings-Validierung übernimmt die Liste aus dem gemeinsamen Katalog. Standard bleibt `grid`.
- `src/renderer/background-designs.js`: gemeinsamer deterministischer, theme-farbiger Muster-Painter für die Windows-BMP-Erzeugung und Browser-Miniaturen. Die zentrale Vorschau nutzt ihn für die Muster außer dem geometrischen Originalraster (dessen exakte Rasterausrichtung weiterhin schematisch berechnet wird). Bestehende Windows-Raster-Optimierung und Original-IDs bleiben erhalten. Keine mitgelieferten großen Bilddateien, zusätzlichen Prozesse, Sensorabfragen oder npm-Abhängigkeiten. Miniaturen werden bei Bedarf erzeugt; maximal 32 PNG-Daten-URLs im Cache. Flächenabdeckung bei dünnen Rasterlinien vermeidet vollständiges Verschwinden durch Abtastung. Keine Animation der Muster oder Kacheln außer dem kurzen visuellen Hover-Übergang; Reduced Motion respektiert.
- `src/renderer/settings-design-picker.js`: wiederverwendbare visuelle Auswahl auf Basis des bereits vorhandenen Select-Feldes. Standardmäßig eingeklappt. Die Bilder werden erst beim Ausklappen erzeugt. Hover/Fokus 300 ms: nur temporäre Vorschau, kein Entwurfsschreibzugriff; bei Leave/Blur, Einklappen, Menüwechsel und Schließen zurück zum Entwurf. Klick oder Tastaturaktivierung aktualisiert das bestehende Select und löst dessen Input-/Change-Ereignisse aus. Ausgewählte Kachel ist markiert. Bestehende Draft-/Reset-/Save-Logik bleibt autoritativ; gespeicherter Vergleich ignoriert Hover. Native Controls bleiben Fallback, wenn das Pickermodul fehlt.
- Dieselbe visuelle Auswahl ist für Dock-Rahmen (abgerundet, Trapez, rechteckig) umgesetzt, einschließlich Hover und deaktiviertem Dock. Die Dock-Miniaturen sind schematische CSS-Formen.
- Gemeinsamer gelber Vorschaucontainer bleibt unverändert. Update-Tourguide verweist auf Hintergrund & Effekte; Texte Deutsch, Englisch, traditionelles Chinesisch.

## Prüfung weiterer Bereiche

Theme Studio besitzt bereits eine visuelle Theme-Bibliothek (`renderThemeLibrary`). Keine zweite Bibliothek nötig. `panelStyle` bietet neun Formen (eckig, abgerundet, Glas, abgeschrägt, Doppelrahmen, Eckmarker, Minimal-Linien, Neon-Glow, Terminal Heavy); diese eignen sich als nächste visuelle Auswahl. `scrollbarVariant` besitzt vier Formen; kompakte visuelle Streifen wären hilfreich. `frameLayout` ist ebenfalls visuell darstellbar. Für Presets besteht schon eine zentrale Layout-Vorschau; kleine Kacheln könnten diese ergänzen, nicht ersetzen. Farbauswahl und Windows-Style besitzen bereits Farb-/Designsimulationen. Numerische Werte, Diagnose, Berechtigungen und Systemaktionen bleiben normale Eingaben. In diesem Release bewusst keine neue Parametergruppe für Deckkraft, Mustergröße oder Leuchteffekt; dafür wäre eine konsistente Persistenz und native Windows-Renderanbindung erforderlich.

## Verifikation

- `npm test`: 624 Tests, davon 622 bestanden, 0 Fehler, 2 übersprungen (6 zusätzliche Tests). i18n- und Panel-Tour-Prüfung bestanden; 1.409 kanonische Übersetzungsschlüssel.
- Node-Tests: Katalog, Settings-Roundtrip aller 18 IDs, Ablehnung unbekannter IDs, 12 unterschiedliche deterministische Muster, Theme-Farbwechsel, gespeicherter Vergleich und tatsächliche 2560×1440-BMP-Erzeugung mit simulierten Windows-Schnittstellen. Gezielte Tests: 24/24 bestanden.
- Chromium-Komponentenprüfung mit dem realen Picker, Vorschau, CSS und dem aus `renderer.js` übernommenen Integrationsblock: 18 unterschiedliche Miniaturen, Hover/Leave, keine Change-Ereignisse während Hover, Auswahl, Tastatur, Escape, Rücksetzen, gespeicherter Zustand, Theme-Farben, Dock-Hover, deaktiviertes Dock, kompakte Ansicht 1024×768, ein gelber Vorschaucontainer, keine JS-Laufzeitfehler. Testfixture enthält repräsentative Einstellungen und simulierte IPC; dies ist keine vollständige Electron- oder Windows-UI-Abnahme. Optional reproduzierbar mit Python Playwright und Chromium: `python scripts/test-visual-background-browser.py` (ggf. `CHROMIUM_PATH` setzen).
- `release-tools.js preflight`: weiterhin blockiert durch fünf fehlende Originalfonts und drei Lizenzdateien, keine Sicherheitsprüfung umgangen. Der kleine Patch enthält keine Fonts und erhält bereits lokal vorhandene Dateien.

## Grenzen

Die neuen Designs sind statisch. Die vorhandene globale Windows-Hintergrundlogik und das Verhalten bei einem ausgewählten eigenen Windows-Hintergrundbild bleiben unverändert; ein benutzerdefiniertes Bild hat weiterhin Vorrang. Individuelle Monitor-Wallpapers werden in der Vorschau wie bisher berücksichtigt, aber diese Version baut die native globale Windows-Anwendung nicht zu einer neuen monitorindividuellen Renderpipeline um. Miniaturen und Geometrie sind Simulationen; die native Windows-Skalierung und tatsächliche Hintergrunddarstellung sind auf dem Zielgerät zu prüfen. Keine Aussagen zu realen CPU-/RAM-Einsparungen. Installer nicht gebaut, native Windows-/Electron-Abnahme steht aus.

## 08.12.2026 · Kachelraster in Hintergrund & Effekte

Die feste Höhe normaler Dialogschaltflächen begrenzte die Zeilen der Hintergrundgalerie. Die gewachsenen Miniaturen ragten deshalb aus ihren Kacheln bis in die nächste Zeile und den Bereich **Windows-Hintergrundbild**. Die Kachelhöhe richtet sich jetzt nach Miniatur, Innenabstand und Titel.

Ein separates Electron-Testfenster reproduzierte den Überlauf mit dem bisherigen Stylesheet und prüfte die korrigierten 18 Kacheln in einem Raster mit einer, zwei und drei Spalten. Mausvorschau und Auswahl wurden mit dem vorhandenen Picker getestet. Die Projekttestsuite meldete 700 bestandene und einen übersprungenen Test.
