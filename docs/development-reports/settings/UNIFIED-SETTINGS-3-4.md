# Unified Settings 3.0 bis 4.8

Die Entwicklungsstände dokumentieren den Aufbau der zentralen Einstellungen von Phase 1 bis Clean Settings. Bedienung und Testnachweise beziehen sich auf den jeweiligen Stand.

| Stand | Thema |
| --- | --- |
| [Settings 3.0](#settings-30) | Erste zusammengeführte Einstellungen |
| [Settings 3.1](#settings-31) | Control Center und Layout-Diagnose |
| [Settings 3.2](#settings-32) | Geometrievorschau mit Sicherheits-Timeout |
| [Settings 3.3](#settings-33) | Panel-Ansicht und Preset-Miniaturen |
| [Settings 3.4](#settings-34) | Monitorübergreifender Preset-Vergleich |
| [Settings 3.5](#settings-35) | Performance Manager |
| [Settings 3.6](#settings-36) | Connect Manager 15 |
| [Settings 3.7](#settings-37) | Natives Vorschaufenster |
| [Settings 4.0](#settings-40) | Konsolidierung |
| [Settings 4.1](#settings-41) | Live-Vorschau und Menüfokus |
| [Settings 4.2](#settings-42) | Steuerkreuz für die Skalierzone |
| [Settings 4.3](#settings-43) | Zentrale Vorschau |
| [Settings 4.4](#settings-44) | eDEX-Oberfläche und Vorschau |
| [Settings 4.5](#settings-45) | Bedienung, Entwürfe und Live-Vorschau |
| [Settings 4.6](#settings-46) | Smart Control Center |
| [Settings 4.7](#settings-47) | Interaktive Vorschau |
| [Settings 4.8](#settings-48) | Clean Settings |

## Settings 3.0

### Unified Settings 3.0 – Phase 1 (BOCKIS 1.2.8.1)

Basis: BOCKIS-1.2.8.1-Theme-Speichern-Uebernehmen-Komplett.zip.

#### Änderungen
- Eigene Navigationsgruppe Layout & Zonen, separate Seiten für Layout-Modus, Skalierzone, Randzone, Raster und Live Grid. Eigene Gruppen für Presets, Integrationen, Hilfe; Dock und Bedienoberfläche separat. Alle vorhandenen Eingaben behalten ihre IDs und werden in der bisherigen gemeinsamen Speicheroperation verarbeitet. Nicht zugeordnete Eingaben landen sichtbar unter Weitere Einstellungen, nicht unter Start & Updates. Bestehende Tour-Ziele bleiben erreichbar.
- Monitorwähler im gemeinsamen Kopfbereich. Der vorhandene Button öffnet weiterhin die Einstellungen auf dem gewählten Monitor; keine Bearbeitung eines anderen Monitors in derselben Instanz. Bestehende Bestätigung beim Monitorwechsel bleibt erhalten.
- SVG-Vorschau der Panelgeometrie des aktuellen Monitors inkl. Desktop und Dateicontainern. Raster- und Zonenberechnung aus effektiver Grid-Größe und gemeinsamer centralZoneRect-Funktion. Die Zahlenfelder und Ziehpunkte bearbeiten denselben Entwurf. Die Vorschau stellt potenziell ungültige Positionen rot dar, ist jedoch kein vollständiger Kollisions-/Reflow-Simulator. Dock ist symbolisch dargestellt. UI-Skalierung verändert die Vorschau-Beschriftung. Vergleich mit dem aktuellen gespeicherten Zustand; Raster/Zonen ein- und ausblendbar. Keine zusätzliche Sensorabfrage, kein WebGL, kein zusätzlicher Timer. Responsive Vorschau nur auf layoutrelevanten Seiten.
- Native Desktop: Rasterhintergrund als CSS mit --grid-size und Ursprung 0,0. Alter Overlay-Modus bleibt transparent; übrige Wallpaper-Varianten bleiben unverändert. Display-Änderungen und Resize aktualisieren UI-Metriken. Tatsächlich verwendet layoutFitScale die relative Größe zum Hauptmonitor; kein generell festes 0,75 für Full HD.
- Allgemeine UI-, Dock-, Regen- und Suchschrift-Änderungen werden nicht mehr vor dem Speichern auf den Desktop geschrieben. Theme Studio erst bei Öffnen einer Studio-Seite initialisiert. Initialisierung markiert nicht pauschal Änderungen als ungespeichert. Settings-Fenstergrößen-Funktionsaufruf korrigiert. Monitorbezogene Einstellungen nach erfolgreichem Speichern erneut aus dem effektiven Monitorprofil übernehmen. Preset-Geometrie beim Speichern ohne relevante Layout-Änderung nicht automatisch snapen.
- Neue Sprachschlüssel in Deutsch, Englisch und traditionellem Chinesisch.

#### Tests
- npm test: 458 Tests, 456 bestanden, 0 Fehler, 2 übersprungen; 1033 Übersetzungsschlüssel je Sprache und Panel-Tour-Prüfung.
- Neue Tests: eigene Navigation, Suche, Lazy Theme Studio, gemeinsame Geometrieberechnung, Entwurfszustand, CSS-Raster.
- Separater Chromium-Komponententest (Linux, synthetische Paneldaten): Ziehen der Zonengrenzen, Vorschau-Raster, Vergleich, sichtbare Panelanzahl, natives Hintergrundraster und transparenter Overlay-Fallback, responsive Containerbreite. Kein Windows/Electron-Integrationstest.

#### Noch offen
Control-Center-Übersicht, eigenständiges Vorschaufenster, echte temporäre Anwendung auf Monitor mit sicherer automatischer Rücksetzung, vollständige Reflow-/Kollisionssimulation, Preset-Vorschau/-Import/-Export, weitere Integrations-/Performance-Seiten. Windows-Praxistest für Desktop-Z-Order, mehrere Monitore und Installer erforderlich. Keine Änderungen an Build-BAT, Setup, GitHub Actions, Version oder Connect-Plugin.

## Settings 3.1

### Unified Settings 3.1 – Control Center & Layout-Diagnose

Basis: BOCKIS-1.2.8.1-Unified-Settings3-Live-Ansicht-Komplett.zip. Anwendungsversion 1.2.8.1 unverändert.

#### Neu
- Übersicht als Standardseite der Einstellungen; explizite Navigation (z. B. Panel-Touren) bleibt unverändert. Schnellzugriff zu Randzone, Raster, Anzeige, Dock, Presets und Theme-Bibliothek.
- Status aus lokalem Renderer-Zustand: Monitorindex und Anzahl, logische Arbeitsfläche, effektive Rastergröße, Anzahl der in der Geometrievorschau berücksichtigten sichtbaren Panels inkl. Systemdesktop und Dateicontainern, aktives Theme, aktives (nicht Start-)Preset, Zonen und monitorbezogene Dock-Position. Werte werden beim Aufrufen der Übersicht gelesen; keine zusätzliche Hardware-/Prozessabfrage.
- Großansicht innerhalb des Settings-Fensters: dieselbe SVG-Instanz, dasselbe Entwurfsmodell und dieselben Controls; die Navigation und der gemeinsame Footer bleiben zugänglich. Beim Seitenwechsel kehrt die Vorschau zur kompakten Darstellung zurück. Kein separates Electron-Fenster.
- Vorschau meldet sich überschneidende Panel-Rechtecke paarweise mit Namen, inklusive Tooltips und roter Markierung. Auch ungültige Zonenpositionen werden namentlich aufgeführt. Berührende Kanten sind erlaubt (inkl. Float-Toleranz). Minimierte Panels und das symbolische Dock werden nicht als Kollisionspartner gewertet. Randabstände, die weniger als zwei Rasterzellen für die Skalierzone lassen, werden als ungültig erkannt.
- Vorschau bleibt schreibfrei, keine automatische Verschiebung, keine Veränderung an Layout-/Preset-Speicherung, kein neuer Timer. Bestehende Desktop-Hintergrund-Synchronisierung bleibt unverändert.
- 35 neue Übersetzungsschlüssel je Sprache (DE/EN/zh-Hant).

#### Prüfung
`npm test`: 462 Tests, 460 bestanden, 0 Fehler, 2 übersprungen; 1068 kanonische Übersetzungsschlüssel je Sprache, Panel-Tour-Manifest validiert. Vier neue Tests für Kollisionspaare, Mindestzonenfläche, Monitorstatus und Rundungsfehler; bestehender Navigationstest auf neue Startseite angepasst.
Separater Chromium-Komponententest unter Linux mit synthetischem Renderer-Zustand: bestehende Ziehgrenzen, Raster und Vergleich, native Hintergrunddarstellung, responsive Darstellung, Großansicht, Rückwechsel, Erhalt des Entwurfs, Kollisionsmeldung mit Namen, Übersichtswerte und Schnellzugriff erfolgreich. Kein Windows/Electron-Integrationstest.

#### Grenzen / nächste Schritte
- Großansicht innerhalb des Menüs, kein separates Fenster. Keine echte temporäre Anwendung auf einem Monitor; dazu sind ein vollständiger Rollback inkl. IPC, Fenstergrenzen, Layout und Windows-Zonen sowie Windows-Tests notwendig.
- Kollisionsdiagnose prüft geometrische Überlappungen der Vorschau, nicht eine vollständige Reflow-Simulation oder das symbolische Dock; beabsichtigte Überlagerungen werden ebenfalls gemeldet. Keine automatische Kollisionskorrektur.
- Preset-Vorschau, Live-Desktop-Timeout und separate Vorschaufenster bleiben offen. Übersicht liest keine Hardware-Sensoren oder Touch-Portal-Verbindung aktiv aus.
- Build-BAT, Setup, GitHub Actions, Codesignierung, Connect-Plugin unverändert. Windows-Build und reale Multi-Monitor-Konfiguration noch zu prüfen.

## Settings 3.2

### Unified Settings 3.2 – Desktop-Geometrievorschau mit Sicherheits-Timeout

Basis: BOCKIS-1.2.8.1-Unified-Settings3.1-Control-Center-Komplett.zip. Anwendungsversion 1.2.8.1 unverändert.

#### Bedienung
In den Einstellungen des gewünschten Monitors eine Layout-Seite öffnen, z. B. Layout & Zonen → Randzone. Werte bearbeiten und in der Live-Ansicht „Auf Monitor testen“ wählen. Die Vorschau wird als modaler Vollbild-Layer im bestehenden Renderer angezeigt. Das Settings-Fenster ist für diese Zeit unsichtbar; der tatsächliche Desktop bleibt unter dem halbtransparenten Entwurf sichtbar. Der Entwurf zeigt das Raster, die Zonen, die vorgesehenen Panel-Rechtecke einschließlich Kollisionsmarkierungen und die symbolische Dock-Position. Die Ansichtsoptionen Raster/Zonen gelten auch für diese Vorschau. Im Vergleichsmodus (gespeicherter Zustand) ist die Aktion deaktiviert.

- 15 Sekunden bis zur automatischen Rückkehr. „Vorschau beenden“ oder Escape beendet sie sofort. „Entwurf bestätigen“ führt ebenfalls zurück, mit Hinweis auf den normalen Speichern-Button. Alle drei Varianten lassen die Entwurfsfelder erhalten; keine davon speichert Einstellungen.
- Änderungen an Fenstergröße oder Monitorkonfiguration, Schließen der Einstellungen, Seitenwechsel, Verbergen der Seite und Entfernen des Dialogs räumen die Sitzung auf. Ein Timer pro geöffneter Vorschau; kein permanentes Polling. Der bestehende Dialog-Mausmodus wird über das vorhandene Dialog-Ereignis informiert.
- SVG-Muster-ID ist von der In-Menü-Vorschau getrennt. Keine neuen Sensorabfragen, Prozesse, WebGL-Instanzen oder Electron-Fenster.

#### Sicherheitsgrenzen
Die neue Ansicht ist eine visuelle Projektion auf den ausgewählten BOCKIS-Monitor, keine temporäre Anwendung realer Panelgrößen oder Windows-Arbeitsbereiche. Die bisherigen Panels und ihr bisheriges Hintergrundraster können unter der Projektion sichtbar bleiben. Die vorhandenen Layout-Daten, Panel-DOM-Positionen, Monitorprofile und Presets werden nicht geschrieben; es gibt daher keinen persistierten Zustand, der beim Timeout zurückgeschrieben werden müsste. Die spätere tatsächliche Anwendung erfolgt ausschließlich über den bisherigen allgemeinen Speichervorgang. Eine vollständige Reflow-Simulation, echter Live-Resize mit Windows-Rollback, separates Vorschaufenster und Preset-Miniaturen bleiben offen.

#### Prüfung
`npm test`: 465 Tests, 463 bestanden, 0 Fehler, 2 übersprungen; 1079 kanonische Übersetzungsschlüssel je Sprache, Panel-Tour-Prüfung bestanden. Drei neue Regressionstests (Ablaufzeit, idempotenter Abbruch, keine Speicheraufrufe und Cleanup-Verknüpfung).
Separater Chromium-Komponententest unter Linux mit synthetischem Renderer-Zustand und simulierter Zeit: Vollbildgröße, 15/8/0 Sekunden, Escape, Bestätigen, Resize, Refresh, Dispose, Entfernen des Settings-Fensters, Erhalt von Entwurf und Zustand, eindeutige SVG-Muster-ID und Vergleichsmodus erfolgreich. Bestehende Navigation, Drag-Zonengrenzen, Großansicht und Kollisionsdiagnose ebenfalls geprüft. Kein realer Windows-/Electron-/Multi-Monitor-Test.

Build-BAT, Setup, GitHub Actions, Codesignierung, Connect 14 und Paketversion bleiben unverändert.

## Settings 3.3

### Unified Settings 3.3 – Echte Panel-Ansicht und Preset-Miniaturen

Basis: BOCKIS-1.2.8.1-Unified-Settings3.2-Desktop-Vorschau-Komplett.zip. Anwendungsversion 1.2.8.1 bleibt unverändert.

#### Bedienung
In Layout & Zonen oder einer anderen Seite mit Live-Ansicht bleibt „Auf Monitor testen“ als reine Geometrieprojektion verfügbar. „Echte Panels testen“ zeigt zusätzlich die tatsächlich vorhandenen Panel-Inhalte, optisch auf die Entwurfsrechtecke transformiert. Die Panel-Elemente werden nicht dupliziert. Der Modus ist bei Vergleich mit dem gespeicherten Zustand, ungültigen Zonengrenzen oder leerer Panelliste deaktiviert. Zurück, Escape, Bestätigung und Ablauf nach 15 Sekunden entfernen die Transformation; der Entwurf bleibt erhalten. Auch beim Entfernen eines beteiligten Panels, Schließen der Einstellungen und Änderungen der Monitorgröße wird beendet. Bestätigung speichert nicht; der reguläre Speichern-Button bleibt notwendig.

Die Umsetzung nutzt temporäre CSS-Translation und -Skalierung der vorhandenen Elemente. Inline-Geometrie, Rasterkoordinaten, Presets und Monitorprofile werden nicht geändert. Task-Panel-Autogrößenmessungen werden während der visuellen Transformation ausgesetzt, da transformierte Messwerte sonst in das Arbeitslayout gelangen könnten. Keine zusätzliche Sensorabfrage, Fensterinstanz oder dauerhafter Timer. Die Darstellung ist eine optische Skalierung, noch kein echter responsiver Resize/Reflow der Inhalte. Die UI-Skalierung, Windows-Arbeitsfläche, nativen eingebetteten Fenster, tatsächliche Dock-Geometrie und automatische Layout-Korrektur sind keine Bestandteile des Tests. Zonenänderungen werden als Geometrie/Markierungen gezeigt, nicht als automatisches Umräumen.

Unter Presets zeigt die Auswahl eine Miniatur für den aktuellen Monitor. Gespeicherte Bildschirmgröße und Raster aus `presetViewport` werden bevorzugt. Panelrechtecke, Systemdesktop (nur Hauptmonitor), sichtbare Dateicontainer und symbolisches Dock werden gezeigt. Alte Presets ohne Viewport oder Rasterkoordinaten werden ausdrücklich als angenähert gekennzeichnet. Bei fehlendem Monitorlayout wird keine fremde Monitoranordnung als Ersatz angezeigt. Legacy-Einzelmonitor-Presets gehören zum Hauptmonitor. Die Auswahl der Miniatur ist rein lesend; Laden, Aktualisieren, Speichern und Löschen bleiben separate bestehende Aktionen.

#### Prüfung
`npm test`: 469 Tests, 467 bestanden, 0 Fehler, 2 übersprungen; 1086 kanonische Übersetzungsschlüssel je Sprache und Panel-Tour-Prüfung bestanden. Vier neue Tests für Transformationsmathematik, gespeicherten Monitor-Viewport, Legacy- und fehlende Monitorlayouts sowie schreibfreie Vorschau und Schutz der Task-Panel-Messung.

Chromium-Komponententest unter Linux mit synthetischem Renderer-Zustand und tatsächlichen HTML-Testkarten: visuelle Skalierung 288→360 px, unveränderte Inline-Geometrie und offsetWidth, Rücksetzung nach Timeout, Escape und Bestätigung, Cleanup bei entferntem Panel, unveränderter Zustand, Preset-Miniatur und fehlendes Monitorlayout. Bestehende Navigation, Countdown, Vergleich, Kollisionsdiagnose und Übersicht erneut erfolgreich. Kein Windows-/Electron-/Multi-Monitor-Praxistest. Kein Windows-Installer gebaut.

Build-BAT, Setup, GitHub Actions, Codesignierung, Touch Portal Connect 14 und Paketversion unverändert.

## Settings 3.4

### Unified Settings 3.4 – Monitorübergreifender Preset-Vergleich

Basis: BOCKIS-1.2.8.1-Unified-Settings3.3-Panel-Preset-Vorschau-Komplett.zip. Anwendungsversion 1.2.8.1 unverändert.

#### Bedienung
In Einstellungen → Presets ein gespeichertes Preset auswählen und unter der bisherigen Miniatur „Alle Monitore & Vergleich“ öffnen. Ein großer thematisierter Dialog im vorhandenen Renderer zeigt pro Monitor das Original-Preset und das Arbeitslayout nebeneinander (bei schmalem Fenster untereinander). Monitor-ID, Hauptmonitor, logische Bildschirmfläche und Raster sind sichtbar. Gespeicherte Einträge nicht angeschlossener Monitore werden getrennt angezeigt. Die Zuordnung erfolgt nach exakter Monitor-ID; Legacy-Presets ohne Monitorzuordnung gehören entsprechend der bestehenden Preset-Anwendung zum Hauptmonitor. Keine Zuordnung anhand einer ähnlichen Auflösung. Fehlende Layouts oder fehlende verlässliche Bildschirmdaten werden ausgewiesen, nicht durch fremde Monitorlayouts ersetzt.

Die linke Miniatur zeigt gespeicherte Rastergeometrie; rechts werden beim lokalen Monitor die aktuellen Renderer-Layoutdaten und bei anderen Monitoren die zuletzt im Renderer verfügbaren gespeicherten Arbeitslayouts dargestellt. Es erfolgt keine neue Live-Abfrage anderer Renderer. Die Diagnose unterscheidet im Arbeitslayout fehlende, zusätzliche und in Position/Größe geänderte sichtbare Panels, einschließlich Systemdesktop und Dateicontainern. Ein geometrischer Vergleich erfolgt nur bei gleicher logischer Bildschirmfläche und hinreichend vollständigen Rasterdaten. Warnungen bei abweichenden logischen Flächen sowie abweichender symbolischer Dock-Position/Ein-Aus-Zustand. Die Vorschau zeigt die Zonen aus den jeweiligen vorhandenen Profilen; alte Prozentwerte werden für die Vorschau näherungsweise in Rasterzellen umgerechnet. Bei fehlenden Profildaten anderer Monitore werden Zonen als unbekannt ausgewiesen, statt lokale Werte zu übernehmen. Gelb/Orange markiert Unterschiede, Grün die Skalierzone, Gold die Randzone (falls aktiv). Dock ist symbolisch, kein Vergleich der tatsächlichen Dock-Abmessungen.

Der Vergleich bleibt schreibfrei, ohne Laden, Aktualisieren, Speichern, IPC-Schreibzugriff oder Änderung von Presets. Die vorhandenen separaten Preset-Aktionen bleiben erhalten. Schließen, Escape, Entfernen der Settings und Seitenende räumen den Dialog auf. Keine zusätzlichen Electron-Fenster, permanenten Timer, Sensorabfragen oder Hintergrundprozesse. Das vergrößerte Vorschaufenster ist ein modaler HTML-Dialog, kein separat verschiebbares natives Fenster. Monitorprofile, Preset-Speicherformat und bisherige Live-Desktop-Vorschau sind unverändert.

#### Prüfung
`npm test`: 473 Tests, 471 bestanden, 0 Fehler, 2 übersprungen; 1119 kanonische Übersetzungsschlüssel je Sprache, Panel-Tour-Prüfung bestanden. Vier neue Tests für exakte Monitor-ID-Zuordnung (auch Offline/fehlende Profile), Legacy-Hauptmonitor und logische Bildschirmgrößen, Panel-Differenzen, profilbezogene Zonen und alte Prozentwerte. Die gesamte bestehende Suite bleibt erhalten.

Chromium-Komponententest unter Linux mit synthetischen Renderer-Daten: Gesamtansicht mit mehreren angeschlossenen und nicht angeschlossenen Monitoren, Original/Arbeitslayout, fehlende/zusätzliche/verschobene Panels, Dock- und Zonenanzeige, Auflösungswarnung, Legacy-Hauptmonitor, responsiver Dialog, Escape und Bereinigung beim Entfernen des Settings-Hosts, unveränderter Zustand. Zusätzlich bisherige Chromium-Vorschautests aus 3.3 erfolgreich erneut ausgeführt. Kein vollständiger Windows-/Electron-/Multi-Monitor-Praxistest und kein Windows-Installer gebaut.

Build-BAT, Setup, GitHub Actions, Codesignierung, Touch Portal Connect 14 und Paketversion unverändert.

## Settings 3.5

### Unified Settings 3.5 – Performance Manager

Basis: BOCKIS 1.2.8.1 – Unified Settings 3.4 (Preset-Gesamtvergleich). Die Anwendungsversion bleibt 1.2.8.1. Build-Skripte, Installer, GitHub Actions, Signierung und Touch Portal Connect 14 wurden nicht geändert.

#### Bedienung

- Control Center → Performance Manager oder System & Sicherheit → Performance Manager. Die Einstellungen gelten für den Monitor, dessen Settings-Fenster geöffnet ist; bei einem anderen Monitor dessen Einstellungen über den Monitorwähler öffnen.
- Standard verwendet exakt die bisherigen Intervalle. Ausgewogen und Sparsam sind optionale Vorgaben; alle vier Parameter können einzeln geändert werden. Vor dem Speichern zeigt die Tabelle den aktuellen und den geplanten Wert an.
- **Leistungsprofil speichern** übernimmt nur diese Einstellungen, ohne das Arbeitslayout neu aufzubauen. Der allgemeine Settings-Speichern-Button bleibt getrennt. Ungespeicherte Profiländerungen können verworfen werden; beim Verlassen wird nachgefragt. Während der Profil-Speicherung wird das Verlassen blockiert.
- Die Ressourcen-Diagnose erfasst alle Electron-Prozesse der Anwendung (PID, Typ, CPU, Working Set in MiB). Die Summen sind keine eindeutige physische Speicherbelegung, da gemeinsame Speicherbereiche mehrfach gezählt werden können. Fehlende Messwerte werden als unbekannt ausgewiesen, nicht als Null. Erste CPU-Messwerte können Null sein. Native Hilfsprogramme und Touch Portal sind in den Summen nicht enthalten; ihre verfügbaren Statusinformationen werden separat angezeigt. Es werden weder Zugangstokens noch Helper-Pfade an die Seite übertragen. GPU-Prozessdaten sind keine GPU-Auslastungsmessung.
- Beim Aufrufen der Seite wird eine Momentaufnahme geladen. Manuelle Aktualisierung und optionale automatische Aktualisierung im 3-Sekunden-Abstand (nach Abschluss des vorherigen Aufrufs) sind möglich. Kein zusätzlicher Diagnosetimer, wenn die Seite geschlossen, verlassen, unsichtbar oder die Automatik ausgeschaltet ist. Kein neuer Hardware-Sensorabruf durch die Diagnose.

#### Leistungsprofile

| Parameter | Standard | Ausgewogen | Sparsam |
|---|---:|---:|---:|
| Hardware-Sensoren des Renderers | 2 s | 4 s | 6 s |
| CPU/RAM-Telemetrie | 5 s | 10 s | 15 s |
| Netzwerkstatus / Systemstatus | 12 s | 24 s | 36 s |
| Netzwerkverkehr | 6 s | 12 s | 18 s |
| Hardware-Info | 30 s | 60 s | 90 s |
| Prozessliste | 15 s | 30 s | 45 s |
| Globus (Ziel-Obergrenze) | 5 FPS | 3 FPS | 2 FPS |
| Code-Regen (ungefähr) | 7 FPS | 5 FPS | 3 FPS |

Der Standard-Code-Regen behält seine bisherige 140-ms-Drosselung. Die tatsächliche Bildrate hängt vom Renderer ab. Globus-Verbindungsabfragen, manuelle Hardware-Abfragen, Touch Portal, Uhr, Dock-/Rahmenanimationen und andere spezialisierte Panel-Timer werden in dieser Ausbaustufe nicht verändert. Aktive Timer werden bei einer Profiländerung ersetzt, nicht dupliziert. Die Globus-/Regen-Schleifen lesen die neuen Grenzwerte ohne Neuinitialisierung. Profile bleiben unabhängig von der Preset- und Theme-Auswahl.

#### Technik

- `src/renderer/performance-profile.js`: gemeinsamer validierter Profil- und Intervallvertrag für Main und Renderer.
- `lib/resource-status.js`: Projektion vorhandener Electron-Metriken und Hilfsdienst-Status in eine begrenzte Antwort.
- `main.js`, `preload.js`: zwei schmale, vertrauensgeprüfte IPC-Endpunkte. Profiländerungen werden serverseitig anhand des aufrufenden Monitorfensters zugeordnet. Allgemeines `save-settings` ignoriert eine mitgelieferte vollständige Profilkarte. Kein globaler Layout-Broadcast durch das Profil-Speichern.
- `lib/settings-store.js`: persistente, normalisierte `displayPerformanceProfiles`, pro Monitor-ID. Keine Änderungen am Preset-Snapshot-Vertrag.
- `src/edex-effects.js`: verwaltete bestehende Polling-Timer; dynamische Bildratenlimits.
- `src/renderer/performance-manager.js`, `src/renderer.js`, `src/organizer.css`, `src/index.html`: thematisierte Seite, Schnellzugriff, getrennte Entwurf-/Speicherlogik, tabellarische Intervalle und Prozessdaten.
- Übersetzungen: de, en, zh-Hant (1175 kanonische Schlüssel).

#### Prüfungen

- `npm test`: 478 Tests, 476 bestanden, 0 fehlgeschlagen, 2 übersprungen; 5 zusätzliche Tests in `test/performance-manager.test.js`.
- Node-Tests: bisherige Defaults, ungültige Profilwerte, Persistenz je Monitor, unveränderte Layouts und Presets, begrenzte Metrikantwort, Timerwechsel ohne Duplikate, IPC-Vertragsprüfung.
- Chromium/Playwright unter Linux mit simuliertem IPC und Testmetriken: Prozessübersicht, Entwurf/Vergleich, Speichern und Speicherfehler, Verwerfen, Bestätigung, automatische Aktualisierung, Seitenwechsel, Beenden, schmaler Viewport. Keine Browserfehler im Test.
- Keine realen Windows-/Electron-Prozessmessungen, kein Windows-Installer-Build oder Multi-Monitor-Praxistest in dieser Umgebung. Daher keine gemessenen CPU-/RAM-Einsparungswerte und keine Zusicherung der tatsächlichen FPS. Test auf Windows: Standard-/Sparprofil auf verschiedenen Monitoren speichern, Neustart, Profiltrennung und Task-Manager-Werte prüfen.

## Settings 3.6

### Unified Settings 3.6 – Connect Manager 15

Basis: BOCKIS 1.2.8.1 Unified Settings 3.5 Performance Manager. Anwendungsversion, Build, Installer, Signierung, GitHub Actions und Touch-Portal-Plugin Version 14 bleiben unverändert. Connect Manager 15 ist die neue BOCKIS-seitige Verwaltungsoberfläche, keine neue Plugin-Protokollversion.

#### Bedienung
- Einstellungen → Integrationen → Touch Portal Connect; ebenfalls Schnellzugriff im Control Center.
- Aktivieren/Deaktivieren wirkt global und wird unmittelbar separat in connect-private.json gespeichert. Tray und Einstellungen benutzen denselben Manager. Der vorhandene Token und seine bisherige Speicherung bleiben erhalten; beim Kopieren wird er ausschließlich vom Hauptprozess in die Zwischenablage geschrieben, nicht über IPC an den Renderer geliefert. Die Zwischenablage ist kein sicherer Tresor. Kein neuer Token und keine Rotation.
- Anzeige von laufender API und gespeicherter Autostart-Einstellung, erfolgreichen Abfragen, HTTP 401/503, letztem Erfolg und Sensorstatus. Zähler beziehen sich auf die aktuelle Serverlaufzeit und schließen Selbsttests ein. Eine API-Antwort ist keine Empfangsbestätigung von Touch Portal bzw. Tablet.
- API-Test: echter authentifizierter GET auf http://127.0.0.1:8765/v1/hardware mit 5 Sekunden Zeitlimit und 1 MiB maximalem erfolgreichen Antwortkörper. Keine konfigurierbare Zieladresse, keine Freigabe ins Netzwerk. Fehlercodes ohne Token oder rohen Antworttext. Selbsttest kann eine Hardwareabfrage auslösen; reguläres Statuspolling nicht.
- Hardware-Kurzansicht zeigt die letzte erfolgreiche API-Antwort (CPU/GPU Last und Temperatur, RAM Last, Anzahl Laufwerke, Messzeit). Fehlende Werte werden als Strich angezeigt, Null bleibt Null. Die PNG-Vorschau verwendet die vorhandene lokale Datei mit Zeitstempel; manuell aktualisieren. Kein garantierter Empfang am Tablet.
- Status automatisch alle drei Sekunden nur bei sichtbarer Seite, optional abschaltbar. Kein zusätzlicher permanenter Hintergrundtimer. Vorhandenes Tray-Menü bleibt verfügbar.
- Einrichtungshilfe in Deutsch, Englisch und traditionellem Chinesisch.

#### Sicherheit und Tests
Nur vertrauenswürdige Hauptframes der Monitorrenderer dürfen die neuen IPC-Methoden verwenden. Bestehende HTTP-Authentifizierung und Loopback-Bindung bleiben unverändert. Aktivierungswechsel sind serialisiert; bei Speicherfehler wird der vorherige Laufzustand wiederhergestellt, soweit möglich; ein Fehler wird gemeldet. Keine Änderung der Theme-/Preset-Daten.

Sieben neue Node-Regressionstests (Manager, konkurrierende Aktionen, Portfehler, Rollback, echter HTTP-Test, Zeitlimit/Antwortvalidierung, Datenminimierung und IPC-/UI-Anbindung; mehrere Prüfungen pro Test). Chromium-Komponententest unter Linux mit simuliertem IPC: Ein/Aus, Selbsttest, Kopieren, Nullwerte, schmaler Viewport, Polling-Stopp bei Seitenwechsel und Entsorgung. Kein Windows-/Electron-/Touch-Portal-Praxistest und keine echte Tablet-Verbindung geprüft. Plugin bleibt Version 14 und benötigt wegen dieses Managers keine Neuinstallation. Token-Datei nutzt unverändert die vorhandene lokale Speicherung, keine neue Verschlüsselung oder Rotation.

## Settings 3.7

### Unified Settings 3.7 – Natives Vorschaufenster und responsive Panels

Basis: BOCKIS 1.2.8.1 Unified Settings 3.6 Connect Manager 15. Anwendungsversion, Build-BOCKIS.bat, Installer, Signierung, GitHub Actions und Touch-Portal-Plugin 14 bleiben unverändert.

#### Bedienung
- In Einstellungen → Layout & Zonen (auch auf anderen Seiten mit Layout-Live-Ansicht) öffnet „Vorschaufenster öffnen“ ein eigenes normal verschiebbares und skalierbares Electron-Fenster. Es startet auf dem Ursprungsmonitor und folgt dem Einstellungsentwurf, inklusive Raster, Zonen, Panels, Warnfarben und symbolischem Dock. Die Auswahl der Quelldaten bleibt beim ursprünglichen Settings-Monitor, auch wenn das Fenster auf einen anderen Monitor verschoben wird. Es ist eine Geometrieansicht, kein zweiter Desktop. Das Fenster wird beim Verlassen der Vorschauseiten bzw. Schließen der Einstellungen oder des Quellrenderers beendet. Keine Sensorabfrage, kein Polling. Der bestehende interne Preset-Vergleich bleibt unverändert.
- „Responsive Panels testen“ setzt für Uhr, CPU, RAM und Hardware-Monitor temporär tatsächliche CSS-Layoutabmessungen und -positionen, nicht Transform-Skalierung. Die Uhr wird beim Ein- und Ausschalten neu berechnet; die übrigen Inhalte nutzen ihre vorhandene responsive CSS-/Observer-Logik. Die Darstellung einzelner Spezialansichten kann weiterhin feste Größen verwenden. Nicht freigegebene Panels (einschließlich Terminal, Task-Panel, native Fenster, Systemdesktop und Dateicontainer) bleiben in diesem Modus unverändert. Die bestehende rein visuelle Vorschau bleibt verfügbar.
- 15-Sekunden-Countdown, Escape, Bestätigung, Abbruch, Monitor-/Fenstergrößenänderung, Einstellungsänderung aus anderem Renderer und Entfernen der betroffenen Panels beenden die Projektion. Das temporäre Stylesheet wird entfernt, ursprüngliche Attribute werden wiederhergestellt. Das Arbeitslayout basiert weiterhin auf dem unveränderten State. Entwurf bestätigen speichert nicht. Dock, Windows-Arbeitsfläche und native eingebettete Fenster werden nicht in den responsiven Größenwechsel einbezogen.

#### Sicherheit
Nur vertrauenswürdige Monitor-Hauptframes öffnen/aktualisieren/schließen das zu ihrer Sitzung gehörende Fenster. Das separate Fenster ist ein Utility-Fenster, von Desktop-Z-Order und Click-Through-Routinen ausgenommen. Es erhält nur begrenzte numerische Geometrie, Texte und geprüfte Farben; keine HTML- oder URL-Inhalte. Eigenes Sandbox-Preload mit ausschließlich eingehender Datenverbindung, keine Settings-/Datei-/System-IPC. Navigation und neue Fenster werden blockiert. Ein Fenster pro Quellrenderer, kein Hintergrundtimer. Das separate Fenster ist keine native Preset-Gesamtvorschau und enthält keine echten Sensorwerte.

#### Validierung
Node: 489 Tests, 487 bestanden, 0 fehlgeschlagen, 2 übersprungen; vier neue Regressionstests (Datenvalidierung, Fensterbesitz/Updates, Lebenszyklus, responsive CSS-Regel). 1.231 i18n-Schlüssel pro Sprache. Chromium-Komponententest unter Linux: CSS-Layout eines HTML-Testpanels von 240 × 120 auf 360 × 180, innere Grid-Anordnung ändert sich, exakte Wiederherstellung, Terminal unverändert. Separater HTML-Renderer mit simuliertem IPC: dynamische Raster- und Panelwerte, Label als Text, kleiner Viewport. Direkte Datei-Navigation in diesem Chromium ist durch Umgebungsrichtlinien blockiert; Renderer-Komponenten wurden daher in eine Testseite eingebunden. Kein echter Electron-Fenster-/Windows-/Multi-Monitor-Praxistest und kein Windows-Installer-Build. Tests bestätigen nicht die vollständige Reflow-Funktion aller realen Panels.

## Settings 4.0

### BOCKIS 1.2.8.1 – Unified Settings 4.0 / Konsolidierung

Basis: Unified Settings 3.7 Native & Responsive Vorschau. Die Anwendungsversion, Build-BOCKIS.bat, Installer, Signierung, GitHub Actions und das Touch-Portal-Plugin bleiben unverändert. Connect Manager bleibt 15, Plugin 14.

#### Befunde und Korrekturen

- Allgemeine Einstellungen: Änderungsindikator vergleicht die tatsächlichen Eingaben mit der Ausgangsbasis, nicht bloß Eingabeereignisse. Vorschauoptionen und Presetauswahl sind keine allgemeinen Änderungen. Schließen fragt bei ungespeichertem Entwurf nach; es stellt keine veralteten Laufzeit-Skalierungswerte wieder her. Theme-Auswahl, verzögerte Autostart-Abfrage und Dateiauswahl berücksichtigen den Entwurf.
- Monitorprofile: Die IPC-Speicherrückgabe ist bereits monitorbezogen. Keine Änderung der Hauptprozess-Speicherschnittstelle erforderlich. Relevante externe Änderungen seit Öffnen der Einstellungen blockieren einen veralteten Speicherversuch konservativ; nach Prüfung muss der Dialog neu geöffnet werden. Keine atomare Versionsprüfung im Hauptprozess.
- Layout: Allgemeines Speichern löst nicht mehr grundsätzlich ein erneutes Einrasten aus. Unkritische Änderungen aus einer eng begrenzten Liste vermeiden den lokalen Workspace-Neuaufbau. Neu geänderte zu kleine Skalierzonen (weniger als zwei Rasterzellen je Dimension) werden vor Übernahme abgelehnt; bei Übernahme für alle Monitore werden auch verfügbare physische Monitorabmessungen berücksichtigt. Dock-Laufzeitbindung wird nicht schon bei der Vorbereitung eines Speicheraufrufs verändert.
- Desktop-Neuaufbau: geöffneter Settings-Dialog bleibt als derselbe DOM-Knoten erhalten; aktive Projektion wird beendet. Doppelte Initialisierungen im Rebuild entfernt, Vorschau und Presetansicht aktualisiert.
- Presets: Startpreset-Auswahl bleibt getrennt vom allgemeinen Entwurf; unveränderte Auswahl wird nach Preset-Aktion mit dem gespeicherten Zustand synchronisiert. Die Vorschau anderer Monitore bevorzugt die physischen Renderer-Abmessungen (physicalSize, alternativ bounds × scaleFactor). Die Anwendung nutzt bewusst einen physischen Electron-Renderer-Maßstab; DIP allein ist hier keine vergleichbare Einheit. Die produktive Grid-/Layout-Fit-Berechnung wurde nicht ersetzt.
- Natives Vorschaufenster: Renderer-Absturz und verspätete Ladefehler betreffen nur die jeweils zugehörige Fensterinstanz, nicht ein inzwischen neu geöffnetes Fenster.
- Menü: Geltungsbereich der Raster-, Referenzauflösungs- und Dock-Optionen sowie der monitorübergreifenden Übernahme deutlicher beschriftet. Deutsch, Englisch und traditionelles Chinesisch ergänzt. Keine neue Speicherarchitektur.

#### Prüfungen

Ausgangsstand: 489 Tests, 487 bestanden, 2 übersprungen. Neuer Stand: 498 Tests, 496 bestanden, 0 fehlgeschlagen, 2 übersprungen. Syntaxprüfung renderer.js erfolgreich. Linux-Chromium: echte Rendering-Funktionen mit ersetzten Panelinhalten und IPC; Preset TEST → B → TEST bei DPR 1 und 1,5 mit identischen Rechtecken und unverändertem Settings-Entwurf; keine automatischen Schreib-/Repack-Vorgänge. Responsive Testgeometrie 240 × 120 → 360 × 180 → Ausgangsgröße; separater Vorschau-Renderer mit simuliertem IPC geprüft. Keine echte Electron-/Windows-Messung.

#### Offene Punkte und Grenzen

- Theme Studio enthält weiterhin Raster-/Hintergrundoptionen; ein vollständiger Abbau aller doppelten Einstellungsorte und die Vereinheitlichung sämtlicher Panel-Setup-Dialoge sowie Einführungstouren stehen aus.
- Native Desktop-CSS-Rasterbindung bleibt erhalten. Der transparente Windows-Overlay-Modus nutzt weiterhin die separate BMP-Erzeugung; deren globale Rasterlogik ist nicht in dieser Stufe vereinheitlicht. Live-Grid-Ursprung auf echten Monitoren nachprüfen.
- Responsive Vorschau weiterhin nur für ausgewählte Panels; native Fenster, Terminals und Dateicontainer nicht pauschal verändern.
- Keine realen CPU/GPU-Benchmarks, keine echte Windows-Installer-Erstellung, kein Tablet-Praxistest. Die konservative Entwurfsprüfung schützt nicht gegen sämtliche möglichen zeitgleichen Schreibkonflikte.

#### Windows-Freigabecheckliste (noch auszuführen)

- [ ] Bestehende Benutzerdaten und Presets sichern; vorhandene Installation aktualisieren und separate frische Installation prüfen.
- [ ] Zwei Full-HD-Monitore bei 100 %; Erststart, Dock oben/unten, Uhrfarbe, Skalierzone, Randzone und Hintergrundraster gegen Live Grid abgleichen.
- [ ] Gemischte DPI (100/125/150 %), QHD/4K, Hochformat, Monitor-Hotplug und Auflösungswechsel prüfen.
- [ ] Settings-Suche, Monitorwahl, Entwurfsindikator, Schließen/Verwerfen, allgemeines Speichern ohne Positionsänderungen und Übernahme für alle Monitore testen.
- [ ] Zu kleine Zonen ablehnen; parallel geänderte Einstellungen nicht still überschreiben; Dock-Einstellungen je Monitor prüfen.
- [ ] Geometrie-, optische und responsive Vorschau: Escape, 15 Sekunden, Bestätigen, native Fenster öffnen/verschieben/schließen; anschließend exakte Rücksetzung prüfen.
- [ ] Presets TEST → B → TEST, Original-/Arbeitslayoutvergleich, Startpreset, fehlende Monitorprofile, ältere Presets und Wiederherstellung testen.
- [ ] Theme speichern/übernehmen, Hintergrund und Overlay-Modus, Panel-Setup und Übersetzungen prüfen.
- [ ] Performance Manager: Profilwechsel, tatsächliche Prozesslast, Diagnose beenden; Connect 15: API, Token, PNG, Plugin 14 und Tablet prüfen.
- [ ] Build-BOCKIS.bat unter Windows ausführen, Setup.exe installieren und deinstallieren, Neustart und Autostart prüfen. Erst nach bestandener Praxisprüfung zur Veröffentlichung freigeben.

## Settings 4.1

### BOCKIS 1.2.8.1 – Live-Vorschau: Menüfokus

Basis: Unified Settings 4.0 / Konsolidierung. Die Anwendungsversion 1.2.8.1, Build-BOCKIS.bat, Installer und Speicherlogik bleiben unverändert.

#### Funktion

- Der aktive Einstellungsbereich steuert den rein visuellen Vorschaufokus. Cyanfarbene gestrichelte Konturen unterscheiden den Fokus von grüner Skalierzone, goldener Randzone und roten Positionswarnungen.
- Skalierzone: kräftigere grüne Fläche, Kontur und vorhandene Ziehgriffe. Randzone: goldener äußerer Bereich (ohne Überlagerung der zentralen Fläche), äußere und innere Kontur. Raster: kräftigere Rasterlinien und Bildschirmrahmen. Live Grid: Raster und gültige sichtbare Panelpositionen. Panels: gültige sichtbare Panelrahmen. Dock: symbolische Dockposition. Layout-Modus / Auflösung & Skalierung: Monitorrahmen. Übersicht: neutral.
- Der aktuelle Menüname steht oberhalb der Vorschau. Deaktivierte oder ausgeblendete Elemente erhalten einen Hinweis. Im gespeicherten Vergleich bleibt der Fokus sichtbar, die Ziehgriffe sind wie bisher nicht verfügbar. Ungültige Panels bleiben rot.
- Die Fokuslogik gilt für kompakte und große Vorschau, die vorhandene Desktop-Projektion und das separate Vorschaufenster. Das native Fenster erhält eine begrenzte Fokuskennung und Klartext über die vorhandene IPC-Verbindung. Keine zusätzliche Sensorabfrage, kein automatisches Speichern und kein neuer Einstellungswert.
- Neue Texte in Deutsch, Englisch und traditionellem Chinesisch.

#### Prüfung

- `npm test`: 501 Tests, 499 bestanden, 0 fehlgeschlagen, 2 übersprungen (einschließlich i18n- und Tour-Prüfung). Drei neue Regressionstests für Fokuszuordnung, SVG-Fokus und native IPC-Validierung.
- Syntaxprüfung der geänderten JS-Einstiegspunkte erfolgreich.
- Chromium-Test mit realer Vorschaufunktion, Testgeometrie und simuliertem IPC: Wechsel zwischen Bereichen, Eingabewertänderung, gespeicherter Vergleich, ausgeblendetes Raster, Dockposition und deaktiviertes Dock, Positionswarnung, Fokusreset und separater Vorschau-Renderer erfolgreich. Native HTML/JS im Test mit manuell geladenen Skripten (kein echter Electron-/CSP-Integrationstest).

#### Grenzen / Windows-Abnahme

Die Vorschau bleibt eine Geometrieansicht und bildet nicht jeden Designparameter, jede Hardwareeinstellung oder externe Integration pixelgenau ab. Bereiche ohne vorhandene Layout-Vorschau erhalten keine künstliche Monitorvorschau. Echte Windows-/Electron-Laufzeit, Monitorwechsel, Ziehgriffe per Maus und Installer-Build müssen auf dem Zielsystem geprüft werden.

## Settings 4.2

### BOCKIS 1.2.8.1 – Unified Settings 4.2: Skalierzonen-Steuerkreuz

Basis: Unified Settings 4.1 – Live-Fokus. Keine Änderung der Anwendungsversion, Installer, Build-Dateien oder gespeicherten Settings-Struktur.

#### Bedienung

- Unter Layout & Zonen → Skalierzone oder Randzone steht ein gemeinsames Steuerkreuz direkt im Einstellungsbereich. In der Großansicht wird dasselbe Steuerelement in die Live-Vorschau verschoben.
- Standardmodus: Vergrößern. Die gewählte Richtung reduziert den entsprechenden Randabstand, die Nutzfläche wächst zur gewählten Seite. Verkleinern erhöht den Randabstand und reduziert die Nutzfläche auf dieser Seite. Die Pfeile bezeichnen die Seite, nicht die tatsächliche Bewegungsrichtung im Verkleinern-Modus.
- Schrittweite: 1, 2 oder 5 Rasterzellen. Der effektive Pixelschritt (lokales Monitor-Raster) wird angezeigt. Jede Seite zeigt ihren konfigurierten Rasterabstand in Pixeln und Zellen; die Mitte zeigt die resultierende Nutzfläche in Pixeln. Ein nicht rasterfüllender Rest am rechten/unteren Monitorrand ist kein zusätzlicher eingestellter Rasterabstand.
- Die Pfeile sind bei Erreichen einer Grenze deaktiviert. Die jeweils gegenüberliegende Grenze bleibt unverändert. Verkleinern hält mindestens zwei Rasterzellen in der jeweiligen Achse frei; der vorhandene Höchstwert von 45 Zellen pro Rand bleibt erhalten. Bereits ungültige Entwürfe können schrittweise vergrößert werden; die Nutzfläche wird dann erst nach gültiger Geometrie wieder als Maß angezeigt.
- Mausgriffe und bisherige Zahlenfelder unter Randzone bleiben nutzbar. D-Pad schreibt ausschließlich in dieselben Zahlenfelder und löst den bestehenden Input-/Entwurfsweg aus. Kein Auto-Speichern, keine zusätzliche IPC-Schnittstelle, kein zusätzlicher dauerhafter Einstellungswert.
- Gespeicherter Vergleich, ausgeblendete Zonen und deaktivierte Skalierzone: Steuerkreuz ist schreibgeschützt. Menüwechsel blendet es außerhalb der beiden Zonenseiten aus. Separate native Vorschau folgt der vorhandenen Geometrieübertragung, enthält aber selbst kein Steuerkreuz.
- Bedienung über Mausklick sowie Tab/Enter/Leertaste; Texte in Deutsch, Englisch und traditionellem Chinesisch.

#### Prüfung

- `npm test`: 503 Tests, 501 bestanden, 0 fehlgeschlagen, 2 übersprungen; i18n und Panel-Tour-Prüfung erfolgreich. Zwei neue Tests für Richtung, effektives Raster, Schrittweite, Grenzwerte und Korrektur ungültiger Entwürfe.
- Syntaxprüfung für `src/renderer.js` und `src/renderer/settings-layout-preview.js` erfolgreich.
- Chromium-Komponententest mit echten Layout-/Vorschaufunktionen und Test-Monitorzustand: Klicks aktualisieren Originalfelder und Geometrie, Schrittweiten-/Moduswechsel, gespeicherter Vergleich, ausgeblendete/deaktivierte Zonen, Menüwechsel, Großansicht und Grenzwerte erfolgreich.
- Keine echte Windows-/Electron-Laufzeit, DPI-/Monitorwechsel auf dem Zielgerät oder Installer-Erstellung geprüft. Die Pixelangaben verwenden das vorhandene effektive Renderer-Raster, nicht eine neue physische DPI-Umrechnung.

## Settings 4.3

### BOCKIS 1.2.8.1 – Unified Settings 4.3

#### Ziel und Architektur

Ein einziger Vorschaucontainer pro geöffnetem Einstellungsdialog. Der Container bleibt beim Menüwechsel erhalten; genau ein Inhaltsbereich ist aktiv. Layout, Theme Studio, Windows-Simulation, Presets, Connect und Ressourcenstatus werden dort eingebettet. Menüs ohne sinnvolle grafische Vorschau zeigen einen neutralen Hinweis. Die Großansicht vergrößert denselben Container. Breite und Höhe beziehen sich auf die zentrale Vorschau. Mit Settings 4.3 entfiel die IPC-/Preload-Anbindung des externen Vorschaufensters. Die alten Implementierungsdateien und ihre Tests blieben zunächst im Repository. Der eigenständige Theme-Editor außerhalb der Settings bleibt erhalten. Explizite, zeitlich begrenzte Tests auf dem echten Desktop bleiben bewusst möglich; sie sind keine zusätzlichen Settings-Vorschaufenster.

**Bereinigung am 08.12.2026.** Die fünf Dateien des früheren nativen Fensters, die zugehörigen nativen Tests und die Packaging-Ausnahmen wurden entfernt. Der Test für responsive Panelgrößen liegt jetzt beim [Test der zentralen Vorschau](../../../test/settings-layout-preview.test.js). Vor dem Entfernen bestanden in einer Kopie ohne die Altdateien 73 Regressionstests. Ein isoliertes Electron-Fenster mit simulierten Systemschnittstellen nutzte beim Wechsel durch 25 Untermenüs und in der Großansicht denselben Vorschaucontainer.

#### Menüprüfung

Alle folgenden 24 Untermenüs wurden im Chromium-Browser mit den tatsächlichen Renderer-Funktionen, CSS und deutscher Sprachdatei geöffnet. Geprüft wurden eindeutige aktive Navigation, sichtbarer Detailbereich, Identität des zentralen Vorschaucontainers, genau ein sichtbarer Inhaltsbereich und JavaScript-Laufzeitfehler. Die Electron-/Windows-Schnittstellen sind im Browser simuliert.

| Menü-ID | Zentrale Ansicht | Zusätzlich geprüft |
|---|---|---|
| overview | Geometrie | vorhandene Layout-Modelltests |
| language | Hinweis | Navigation, deutsche Sprachdatei geladen |
| interface | Hinweis | Navigation |
| startup | Hinweis | Updateprüfung mit simuliertem Ergebnis |
| display-info | Geometrie | Navigation, Layout-Modelltests |
| layout | Geometrie | Layout-Modelltests |
| scale-zone | Geometrie | D-Pad-Klick ändert Entwurfswert |
| edge-zone | Geometrie | Navigation, Zonen-Modelltests |
| grid | Geometrie | Raster-Modelltests |
| live-grid | Geometrie | Layout-Modelltests |
| panels | Geometrie | Navigation, Layout-Modelltests |
| dock | Geometrie | Layout-Modelltests |
| presets | Preset-Vergleich | Auswahl und Vergleich inline ohne Dialog |
| background | Geometrie | Navigation; keine fotorealistische Hintergrundsimulation |
| theme-library | Theme | Navigation, Theme geladen |
| studio-colors | Theme | Akzentänderung im Vorschau-Sample |
| studio-panels | Theme | Navigation, Panel-Vorschau |
| connect | PNG | simulierte PNG-Anzeige und Ausblenden beim Wechsel |
| extensions | Hinweis | Navigation |
| windows-style | Windows-Simulation | Anzeige der Simulation |
| performance | Ressourcenstatus | Navigation, simulierte Statusschnittstelle |
| windows-sync | Hinweis | Navigation, Zugang zum Windows-Farbmanager |
| profiles | Hinweis | Navigation |
| tours | Hinweis | Navigation |

#### Korrekturen

- Theme-Studio-Initialisierung überschreibt nicht mehr den gewählten Unterpunkt.
- Wechsel zurück zu Connect während einer laufenden Anfrage berücksichtigt erneuten Eintritt.
- Preset-Vergleich wird im zentralen Container statt in einem eigenen Dialog angezeigt.
- Windows-Manager-Link in der Simulation öffnet/scrollt zum entsprechenden Einstellungsabschnitt.
- Explizite deaktivierte Windows-Dark-Mode-Werte werden als solche übernommen.
- Fehler bei Updateprüfung und Hintergrundauswahl werden abgefangen.
- Entfernte externe Settings-Preview-IPC-Aufrufe; zentrale Moduszuordnung mit Regressionstests abgesichert.

#### Tests und Grenzen

`npm test`: 505 Tests, 503 bestanden, 0 fehlgeschlagen, 2 übersprungen.
`python scripts/settings-central-browser-check.py`: 24 Untermenüs, keine unbehandelten JavaScript-Fehler im geprüften Ablauf. Erfordert Python Playwright und Chromium (optional CHROMIUM_PATH, BOCKIS_SCREENSHOT).

Keine echte Windows-/Electron-Sitzung, keine tatsächlichen Registry-Änderungen, echten Update-Downloads, Rainmeter-/Windhawk-Installationen, Hardware-Sensoren oder Mehrmonitor-Hardware geprüft. Die Prüfung deckt nicht jeden möglichen Button und jede Kombination ab. Der unveränderte native Funktionsumfang muss unter Windows abgenommen werden. Anwendungsversion 1.2.8.1 bleibt bestehen. Kein neues Speicherformat.

## Settings 4.4

### BOCKIS · Unified Settings 4.4 — eDEX UI & zentrale Live-Vorschau

Basis: vollständiges Projekt Unified Settings 4.3. Anwendungsversion 1.2.8.1 unverändert.

#### Umsetzung
- Einstellungsgruppen anstelle enger dreispaltiger Tabellen, bestehende Formulare und IDs beibehalten; verbesserte Hierarchie, Navigation und Tastaturfokus. Beschriftungen und Hilfetexte allgemeiner Felder werden für Assistenztechnologien verknüpft.
- Ein zentraler Vorschaucontainer für alle 24 Settings-Untermenüs. Fester Vorschaukopf mit Modus und aktivem Menüpunkt, Geometrie-Entwurf vs. gespeicherter Stand, farbige Legende. Großansicht bleibt beim Wechsel zwischen visuellen Menüs erhalten; bei reinen Informationsseiten Rückkehr zur Einstellungsansicht. Monitortests sind in einem aufklappbaren Abschnitt und müssen bewusst ausgelöst werden.
- Theme Studio: Panel-Design-Muster rückt im entsprechenden Menü nach oben. Der alte IPC-Einstieg öffnet die Theme-Bibliothek im bestehenden Monitor-Settings-Dialog anstelle eines eigenen BrowserWindow. Die alte Standalone-Datei bleibt als ungenutzter Altbestand enthalten; keine aktive Route zu ihr. Echte Desktop-Tests bleiben separate zeitlich begrenzte Aktionen.
- Geometrievorschau zeigt abgerundeten, trapezförmigen oder rechteckigen Dock-Rahmen sowie den eingestellten Live-Grid-Deckkraftwert. Es handelt sich um eine schematische Darstellung, nicht um eine pixelgenaue Simulation.
- D-Pad bleibt bei ausgeblendeter Zonenanzeige editierbar, gesicherte Vergleichsansicht bleibt schreibgeschützt. Pfeilrichtung folgt Vergrößern/Verkleinern.
- Suche berücksichtigt Theme-Studio-Schlüsselbegriffe (Deutsch/Englisch/Traditionelles Chinesisch), zeigt Trefferzahl und Rückmeldung bei Nulltreffern. Kein ungefragtes Mounten des Studios für reine Indexierung.
- Leistungsprofil-Entwurf erscheint in globalem Änderungsstatus zusammen mit allgemeinen und Theme-Änderungen. Speichervorgänge bleiben getrennt; Hinweise machen dies sichtbar.
- Neue UI-Texte in de, en und zh-Hant.

#### Nachweis
`npm test`: 507 Tests, 505 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfungen erfolgreich.
Optionaler Browser-Smoke-Test: `python test/manual/settings-ux44-smoke.py` (Python Playwright + Chromium erforderlich, CHROMIUM_PATH optional). Geprüft: alle 24 Menüs, ein identischer sichtbarer Preview-Container, Theme-Farbänderung, D-Pad mit ausgeblendeten Zonen, gespeicherter Vergleich, Dock-Form, Rasterdeckkraft, Suche, Leistungsprofil-Status, Großansicht-Wechsel und Wiedereinstieg in die vorhandene Settings-Oberfläche. Keine JS-Laufzeitfehler. Screenshots mit isoliertem Renderer-Harness und nachgebildeten Theme-CSS-Variablen; kein natives Windows-Fenster.

#### Grenzen
Keine vollständige gemeinsame Speichertransaktion, keine vollständige Neuordnung der 24 Menüs, keine pixelgenaue Wallpaper-/Code-Regen-Simulation. Die bisherige Hintergrund-Geometrieansicht weist auf ihre Beschränkung hin. Native Windows-/Electron-Funktionstests (echte Monitore, Registry, Windhawk, Rainmeter, Hardware-Sensoren) stehen aus. Keine Installer-Neuerstellung. Die zentralen Vorschau-Anbieter nutzen weiterhin ihre spezialisierten Renderfunktionen; der gemeinsame Container ist keine vollständig neu geschriebene Render-Engine.

## Settings 4.5

### BOCKIS · Unified Settings 4.5 — Bedienung, Entwürfe und Live-Vorschau

Basis: vollständiges Projekt Unified Settings 4.4; Anwendungsversion 1.2.8.1 unverändert.

#### Umsetzung
- Ein unveränderter zentraler Vorschaucontainer für alle 24 vorhandenen Untermenüs, mit eigenem Hintergrund-Simulationsmodus. Sechs eDEX-Muster (Grid, Solid, Scanlines, Radial, Hex, Gradient) als SVG-Schema. Theme-Farbwahl wird bei Bedarf asynchron über die vorhandene Lese-IPC geladen; veraltete Antworten werden ignoriert. Monitor-Wallpaper-Overrides werden respektiert. Raster/Zonen sind im Hintergrundmodus zunächst ausgeblendet und die ursprünglichen Overlay-Einstellungen werden beim Verlassen wiederhergestellt. Der gespeicherte Vergleich benutzt gespeicherte Werte.
- Isoliertes animiertes Code-Regen-Muster mit Schriftgröße und Geschwindigkeit aus dem Entwurf; keine zusätzlichen Sensorabfragen, keine neue JavaScript-Animationsschleife. `prefers-reduced-motion` wird berücksichtigt. Inaktive Vorschauen sind ausgeblendet. Das Muster ist ausdrücklich keine native oder FPS-genaue Simulation. Das ausgewählte Windows-Hintergrundbild wird als Dateiauswahlstatus angezeigt, nicht als lokales Bild geladen.
- D-Pad bleibt erhalten; auf beiden Zonenseiten und in Großansicht zusätzlich ein aufklappbarer Pixel-Editor mit Plus/Minus je Seite. Werte werden auf die effektive Rastergröße gerundet und gegen die gegenüberliegende Grenze geprüft. Alle Eingabewege verwenden die bereits vorhandenen vier Rasterfelder, keine zusätzliche Speicherung. Gespeicherter Vergleich bleibt schreibgeschützt.
- Windows Style und Windows-Synchronisierung in neuer gemeinsamer Kategorie Windows-Integration. Panel-Untermenü und Leistungsseite verständlicher benannt. Suchsynonyme, Bereichshinweise (Monitor/Anwendung/gemischt) und neue UI-Texte in de, en und zh-Hant.
- Globaler Speicherbutton: Theme-Entwurf wird nicht mehr zum Verwerfen angeboten, sondern öffnet den vorhandenen ausdrücklichen Theme-Speicherdialog. Benutzer entscheidet zwischen Speichern, Aktivieren und Exportieren; Abbrechen erhält alle Entwürfe. Danach erneut global speichern. Bei zwei gleichzeitig geänderten Theme-Auswahlen wird auf den Konflikt hingewiesen. Während laufender Theme- oder Profilaktionen kein paralleles globales Speichern.
- Allgemeine Einstellungen und Leistungsprofil werden über den globalen Speicherbutton nacheinander gespeichert. Profil-only speichert keine allgemeinen Einstellungen. Bei Profilfehler bleibt das Fenster offen; ein bereits erfolgreicher allgemeiner Commit wird beim Retry ohne weitere Änderungen nicht wiederholt. Native Systemaktionen bleiben explizit und getrennt. Es handelt sich nicht um eine atomare Transaktion; bereits erfolgreiche Teilschritte werden nicht zurückgerollt. Schutz vor veralteten allgemeinen Entwürfen bleibt erhalten.
- Code-Regen-Geschwindigkeit akzeptiert Dezimalkomma oder Dezimalpunkt; geänderte ungültige Werte werden mit Fehlerhinweis vor Speicherung zurückgewiesen.

#### Nachweis
- `npm test`: 513 Tests, 511 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfung erfolgreich.
- `python test/manual/settings-ux45-smoke.py`: 24/24 Untermenüs, ein identischer sichtbarer Preview-Container; D-Pad, Pixel-Rundung, Plus/Minus, Schreibschutz, sechs Hintergrundvarianten, Code-Regen-Werte, Wiederherstellung der Overlay-Optionen, gespeicherter Vergleich, Suche, Dock/Raster, Theme-Farbänderung, Wechsel der Großansicht, Theme-Dialog-Abbruch und Theme-Speichern sowie anschließender allgemeiner und Profil-Commit. 0 unbehandelte JS-Laufzeitfehler. Viewports 1600 × 1000 und 1024 × 768. Isolierter Renderer mit simulierten IPC-/Systemschnittstellen; kein natives Windows-Fenster.
- Neue Regressionstests für Theme-Entwurf, Teilfehler und Retry, Profil-only, Dezimalkomma, Hintergrundmodell und Pixelgrenzen; vorhandene Navigationserwartungen auf neue Gruppen aktualisiert.

#### Grenzen
Keine vollständige gemeinsame atomare Speichertransaktion, keine vollständige Neuordnung oder Zusammenlegung aller Menügruppen, keine Vorschau beliebiger Windows-Bilddateien oder pixelgenaue Effekt-Simulation. Die zentrale Vorschau nutzt weiterhin spezialisierte Renderer. Native Windows-/Electron-Funktionstests (echte Monitore, Registry, Windhawk, Rainmeter, Hardware-Sensoren) stehen aus. Keine Installer-Neuerstellung.

## Settings 4.6

### BOCKIS · Unified Settings 4.6 — Smart Control Center

Basis: vollständiges Projekt Unified Settings 4.5; Anwendungsversion 1.2.8.1 unverändert.

#### Umsetzung
- Control Center zeigt offene Entwürfe oberhalb des gespeicherten Arbeitszustands. Anklickbare Bereiche führen direkt zur zuständigen Seite. Zählung anhand der vorhandenen kanonischen Formularfelder; Theme und Leistungsprofil werden getrennt angezeigt. Keine zusätzlichen Abfragen oder Speicherung. Die Schnellzugriffskarten besitzen nun flexible Höhen und größere, lesbare Flächen (bisherige HUD-Festhöhen führten zu überlappenden Texten).
- Gelbe Entwurfsmarkierung in Untermenüs und Kategorien; zugängliche Menübeschriftung mit Entwurfsstatus. Control-Center-Rücksprung in den Seitenkopf integriert.
- Bereichsweises Rücksetzen mit Bestätigung: stellt die Werte des aktuellen allgemeinen Entwurfs auf dessen bestätigte Baseline zurück; andere Bereiche bleiben unverändert. Layout-Modus, Skalierzone, Randzone und die Auswahl für alle Monitore werden wegen gemeinsamer Abhängigkeiten gemeinsam zurückgesetzt. Dock-Abhängigkeiten, Vorschau, Größenregler und Änderungsstatus werden synchronisiert. Kein Werksreset, kein Systemaufruf. Theme- und Leistungsprofil-Entwürfe behalten ihre eigenen bestehenden Verwerfen-/Speicherwege.
- Kontextbezogene Vorschauhilfe erklärt die dargestellten Inhalte (Geometrie, Theme-/Windows-Simulation, Preset-Vergleich, Connect-Export, Messwerte). „Entwurf bearbeiten“ führt aus der Großansicht zurück in den Einstellungsbereich und wechselt bei Geometrie vom gespeicherten Vergleich zum Entwurf. Tastaturfokus auf den Seitenkopf. Derselbe zentrale Container bleibt erhalten. Kompakte Monitoransicht mit platzsparenderem Vorschaukopf.
- Suche: Enter öffnet einen passenden Treffer, Escape leert die Suche. Dynamische Übersichtsinhalte erzeugen keine falschen Suchtreffer. Neue Texte in Deutsch, Englisch und traditionellem Chinesisch.

#### Prüfung
- `npm test`: 515 Tests, 513 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfung erfolgreich.
- `python test/manual/settings-smart46-smoke.py`: 24 Untermenüs; identischer zentraler Vorschaucontainer; offene allgemeine/Theme-/Profilentwürfe, Bereichswechsel, abgebrochenes und bestätigtes Rücksetzen, Dock-Abhängigkeiten, gemeinsames Zonen-Rücksetzen, keine Speicheraufrufe beim Reset, Tastaturfokus, Suchbedienung und Karten-Textgrenzen. Enthält auch die bisherigen 4.5-Regressionsprüfungen (D-Pad, Pixelwerte, Hintergründe, Code-Regen, Theme-Speichern, allgemeine und Profil-Speicherung). Viewports 1600 × 1000 und 1024 × 768. 0 unbehandelte JavaScript-Laufzeitfehler. Isolierter Renderer mit simulierten IPC-/Systemschnittstellen.

#### Grenzen
Keine vollständige gemeinsame atomare Speichertransaktion, kein Werksreset und keine automatische Rücknahme bereits gespeicherter Änderungen. Theme- und Leistungsprofilentwürfe bleiben getrennte Manager. Hintergrund-/Windows-Simulationen weiterhin schematisch; eigene Windows-Bilddateien werden nicht als Bild geladen. Native Windows-/Electron-Funktionstests und Installer-Neuerstellung stehen weiterhin aus.

## Settings 4.7

### BOCKIS · Unified Settings 4.7 — Interactive Live Preview

Basis: vollständiges Projekt Unified Settings 4.6; Anwendungsversion 1.2.8.1 unverändert.

#### Umsetzung
- Ein unveränderter zentraler Vorschaucontainer für alle 24 Untermenüs. In der Geometrieansicht sind Panel-, Dock- und Zonenobjekte anklickbar; sie öffnen das zuständige Settings-Menü. Die zusätzliche Objektauswahl per Liste ist auch mit Tastatur bedienbar. Panelobjekte führen zur allgemeinen Panel-Seite (kein zusätzlicher individueller Panel-Editor). Auswahl allein verändert keine Entwurfs- oder gespeicherten Werte.
- Objektinspektor zeigt X/Y und Breite/Höhe in Pixeln des Geometriemodells, Randabstände sowie ggf. Positionskonflikte. Dock-Maße sind ausdrücklich als symbolisch gekennzeichnet. Aktives Objekt und fokussierte Zonenseite werden im Monitor hervorgehoben. Die roten Konfliktmarkierungen bleiben erhalten.
- Zoom: Einpassen sowie 125/150/200 % der Vorschau-Breite, mit scrollbarem Ausschnitt. Keine Änderung von Raster, Layout, Panelpositionen oder Projektionsgeometrie. Einpassmodus und Großansicht sind in der Höhe begrenzt, damit das gesamte Monitorschema unter dem Kopf sichtbar bleibt; zusätzliche Bedienfelder können per Scrollen erreicht werden.
- Ausklappbarer Geometrievergleich zeigt ausschließlich Unterschiede zwischen bestätigter und aktueller Entwurfskonfiguration (Arbeitsfläche, vier Randabstände, Raster, Dockposition/Rahmen, Zonenaktivierung, UI-Skalierung). Der bisherige Gespeichert-/Entwurf-Umschalter bleibt der einzige Zustandsumschalter; gespeicherte Geometrie bleibt schreibgeschützt. Kein zweiter Vorschaucontainer und keine zusätzliche Speicherung.
- Eigene Windows-Hintergrundbilder werden als separate Miniatur im Hintergrundbereich gezeigt, ohne das eDEX-Hintergrundmuster zu ersetzen. IPC verlangt ein vertrauenswürdiges Fenster; zulässig sind nur der gespeicherte Pfad oder die letzte native Bildauswahl dieses Fensters. Dateigröße bis 16 MiB, nach Dekodierung maximal 40 MP, Miniatur maximal 640 × 360 px; PNG-Daten statt beliebiger Datei-URLs. Ladefehler ändern keine Settings; überholte Antworten werden ignoriert. Keine Änderung des tatsächlichen Windows-Hintergrunds durch die Vorschau.
- Texte in Deutsch, Englisch und traditionellem Chinesisch.

#### Prüfung
- `npm test`: 519 Tests, 517 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfungen erfolgreich.
- `python test/manual/settings-smart46-smoke.py`: bestehende 4.6-Regressionsprüfungen erfolgreich (alle 24 Menüs, ein Container, Entwurfs-/Speicherabläufe, D-Pad, Theme, Hintergrund, kompakte Darstellung), 0 JavaScript-Laufzeitfehler.
- `python test/manual/settings-interactive47-smoke.py`: alle 24 Untermenüs, echte SVG-Klicks, Auswahl per Liste, Rand-Fokus, Zoom ohne Wertänderungen, Vergleich/Schreibschutz, verspätete Miniaturantwort, Entfernen der Miniatur und kompakter Viewport geprüft. 0 unbehandelte JavaScript-Laufzeitfehler. Chromium mit simulierten IPC-/Systemschnittstellen; Dateifreigabe und Miniaturgrößen separat per Node-Tests mit simuliertem nativeImage geprüft.

#### Grenzen
Keine individuelle Panel-Konfiguration in der Vorschau, kein Drag-and-drop für Panels; vorhandene Zonen-Maussteuerung bleibt. Zoom/Objektinspektor beziehen sich auf die Geometrieansicht; Theme-, Windows-, Connect-, Preset- und Leistungsansichten nutzen weiterhin eigene Darstellungsfunktionen im selben Container. Kein atomarer globaler Speichercommit. Native Windows-/Electron-Funktionstests (einschließlich tatsächlicher Bilddekodierung, Hardware, mehrere Monitore) und Installer-Neuerstellung stehen weiterhin aus.

## Settings 4.8

### BOCKIS · Unified Settings 4.8 — Clean Settings

Basis: vollständiges Projekt 4.7; Anwendungsversion 1.2.8.1 unverändert. Kein neuer Visual Layout Editor.

#### Änderungen
- Sechs Hauptkategorien: Allgemein, Arbeitsfläche, Panels & Dock, Design, System, Verwaltung. Die bisherigen 24 Routen bleiben erhalten; im Standardmodus erscheinen 23, da beide Zonenseiten zusammengefasst sind. Suche, Schnellzugriffe und direkte alte Aufrufe bleiben funktionsfähig. Der Randzonen-Aufruf führt im Standardmodus zur gemeinsamen Seite.
- Standardmodus bei jedem Öffnen. Beide Zonenschalter und vier direkt editierbare Pixelwerte mit Plus/Minus auf derselben Seite. Die ursprünglichen Rasterfelder werden nicht dupliziert: derselbe DOM-Tabellenknoten wird beim Moduswechsel verschoben; Feldzuordnung und Änderungsstatus bleiben kanonisch. Pixelwerte werden wie bisher ans Raster gerundet.
- Expertenmodus schaltet D-Pad, Rasterfelder, Mausgriffe, Zoom, Ebenenschalter, Objektinspektor, Vergleich, Monitortests, manuelle Vorschaugröße und Programmbeenden wieder frei. Im Standardmodus werden die Maße eines angeklickten Objekts weiterhin angezeigt. Beim Zurückwechseln wird die Ansicht (Zoom, Ebenen, Schrittweite) auf Standard zurückgesetzt, keine Einstellungswerte.
- Eine zentrale Vorschau mit automatischer Flächenverteilung, ohne seitlich leeren SVG-Rahmen. Auf breiten und üblichen Laptop-Fenstern nebeneinander; darunter gestapelt. Vorschaugrößenfelder sind für die Expertenansicht vorgesehen; die Standardansicht passt sich automatisch an den verfügbaren Platz an. Die Monitorauflösung, Nutzfläche, Rastergröße, Konflikte und der Entwurf-/Gespeichert-Status bleiben sichtbar.
- Weniger Rahmen und Wiederholungen, neutrale Textakzente, kompakte Übersicht, keine zusätzliche Fensterlogik. Fußleiste mit Schließen/Speichern; Programmbeenden bleibt im Expertenmodus verfügbar.
- Theme Studio bleibt eingebettet, sämtliche bisherigen Darstellungsfunktionen und Speicherabläufe bleiben erhalten. Keine neue IPC- oder Build-Schnittstelle.

#### Prüfung
- npm test: 520 Tests, 518 bestanden, 0 fehlgeschlagen, 2 übersprungen; Sprach- und Tourprüfungen erfolgreich.
- test/manual/settings-clean48-smoke.py: 23 sichtbare Seiten im Standardmodus; kombinierte Zonen, Pixelbearbeitung, Änderungsmarker, Schreibschutz im Vergleich, Moduswechsel mit erhaltenem Entwurf, Suche, Theme Studio, derselbe Vorschaucontainer, 1600 × 1000 und 1024 × 768. Keine unbehandelten JavaScript-Laufzeitfehler.
- test/manual/settings-interactive47-smoke.py und settings-smart46-smoke.py: im Expertenmodus alle 24 Routen, bisherige Vorschau-/Speicherfunktionen erfolgreich; keine unbehandelten JS-Laufzeitfehler. Ältere Navigationstests an die neue Gruppierung angepasst, ältere Browsertests wählen bei Bedarf den Expertenmodus.

#### Grenzen
Chromium-Harness mit simulierten IPC-/Windows-Schnittstellen, keine native Windows-/Electron-Abnahme. Kein neuer Installer, keine atomare globale Speichertransaktion, keine neuen Panel-Drag-and-drop-Funktionen. Hintergrund- und Theme-Darstellungen bleiben Simulationen. Keine Nutzerstudie; visuelle Bewertung anhand der Testansichten.
