# Unified Live Grid – erster integrierter Stand

Basis: BOCKIS-1.2.8.1-Weltansicht-Reparatur-Komplett.zip, Connect 12. App-Version unverändert.

## Quellcodeaudit
- `renderer/desktop-layout.js` trennt Rand- und Skalierzone beim normalen Drag/Snap; vorhandene Rechteck-Kollisionserkennung ist wiederverwendbar. Die bisherige Snap-Auswahl zeigt nur Halb-/Viertelpositionen und markiert Belegung, bietet aber keinen Zonenwechsel. Die Randzone nutzt stattdessen den temporären Fokus.
- `renderer.js` besitzt bereits monitorbezogene Layoutzustände und `persistLayout`; `save-display-layout` in main.js speichert nur das Layout des absendenden Monitors. Die neue Auswahl verwendet diesen Pfad und keinen Preset-Update-Auftrag.

## Bedienung
- Panel entsperren. In der Skalierzone: Raster-Symbol → Live Grid · alle Zonen. Alternativ für alle Panels: Drei-Punkte-Menü → Live Grid · alle Zonen. Die Fokus-Schaltfläche der Randzone bleibt unverändert.
- Grün/Gold: gültige Startzellen für die gesamte Panelgröße in Skalier-/Randzone; Grau: belegt; Blau: bisherige Position; Grün umrandet: Zielrechteck; Rot: ungültige Zeigerposition. Die Zonenwahl kann die Suche einschränken. Pfeiltasten wählen verfügbare Ziele.
- Automatisch einpassen ist optional und verkleinert die Panelgröße bis zur jeweiligen Zonenbreite/-höhe; es verkleinert nicht zusätzlich zur Umgehung belegter Teilflächen. Taskdock wird nicht automatisch verkleinert, analoge Uhr berücksichtigt Mindestgröße.
- Zielzelle anklicken, anschließend Übernehmen. Esc/Abbrechen verwirft die Auswahl. Belegung wird alle 500 ms auf Änderungen geprüft und unmittelbar vor Speicherung erneut validiert. Ein fehlgeschlagener Speichervorgang stellt die bisherige Arbeitskonfiguration im Renderer wieder her.
- Bei deaktivierter Randzone gibt es keine Randziele; im Vollbild-Grid ist die gesamte gerasterte Monitorfläche nutzbar. Andere Monitorprofile und Preset-Snapshots werden nicht direkt geändert.

## Tests
`npm test`: 384 Tests, 382 bestanden, 0 fehlgeschlagen, 2 übersprungen. 947 Übersetzungsschlüssel je Sprache. Zusätzlicher Chromium-Test mit tatsächlicher Auswahl-UI und simuliertem IPC: Abbruch ohne Speicherung, Aktualisierung belegter Ziele, Fehler-Rollback, beide Zonenwechsel, Erhalt individueller Paneloptionen und Bereinigung. Kein vollständiger Windows/Electron-Praxistest.

## Grenzen
Live Grid ist zunächst ein bewusst aufrufbarer Auswahlmodus; direkter zonenübergreifender Titel-Drag, automatische Live-Einblendung beim normalen Drag, separate dauerhafte Grid-Setup-Optionen, letzte Zonengröße und Undo nach erfolgreichem Speichern bleiben offen. Bestehende Monitortransfers bleiben unverändert. Keine Änderung an Build-BAT, GitHub Actions, Codesignierung oder Touch-Portal-Plugin.


## Ausbaustufe 2 – Direktes Live Grid
- Umschalt + linke Maustaste am Titel startet die zonenübergreifende Live-Vorschau. Beim Loslassen wird nur ein gültiges Ziel gespeichert. Escape, ungültiges Ziel, Pointer-Abbruch oder Fokusverlust beenden den Vorgang ohne Speicherung. Normales Ziehen bleibt für die vorhandenen Monitortransfers unverändert.
- Direktes Ziehen verwendet automatisch die zonenweise Einpassung (Taskdock ausgenommen). Der bisherige Auswahlmodus mit ausdrücklicher Bestätigung bleibt verfügbar.
- Die Option „Letzte Zonengröße“ verwendet je Skalierzone bzw. Randseite eine in Grid-Zellen gespeicherte Größe. Aktuelle manuelle Größenänderungen haben Vorrang. Die Größen werden bei bestätigten Live-Grid-Transfers gespeichert; bei deaktivierter Option werden die gespeicherten Maße nicht angewandt.
- Im Drei-Punkte-Menü lässt sich die letzte Live-Grid-Verschiebung pro Panel und Monitor innerhalb der laufenden Renderer-Sitzung rückgängig machen, wenn die aktuelle Geometrie unverändert und die ursprüngliche Fläche noch frei ist. Andere Panel-Einstellungen bleiben unverändert.
- Direkter Drag und Undo speichern über den bestehenden monitorbezogenen Layout-IPC; Fehler führen zur Wiederherstellung des vorherigen Renderer-Zustands.
- npm test: 388 Tests, 386 bestanden, 0 fehlgeschlagen, 2 übersprungen; 951 Übersetzungsschlüssel je Sprache. Chromium-Harness mit simuliertem IPC: Direkt-Drag, Escape, Kollision, beide Richtungen, Größenwiederherstellung, blockiertes Undo, Undo-Speicherfehler, gültiges Undo und bisherige Auswahl erfolgreich.
- Noch offen: automatisches Live-Overlay beim normalen Drag ohne Umschalttaste, globale Grid-Setup-Optionen, zusätzliche Verkleinerung bei teilweise belegten Zonen, Windows/Electron-Praxistest.

## Ausbaustufe 3 – Freiflächen und Bedienung (Screenshot-Audit)
- Der Screenshot zeigte eine Verwechslung von freien Zellen und gültigen Startzellen: Die bisherige Darstellung markierte nur Startkoordinaten, nicht alle freien Zellen. Die ausgewählte Karte wird bei der Belegung absichtlich ausgenommen.
- Freie Zellen erhalten jetzt eine dezente grüne/goldene Flächenfüllung; nur gültige Startkoordinaten bekommen einen hellen Punkt. Belegte Bereiche bleiben grau, der Ursprung ist blau gestrichelt, die gültige Vorschau grün umrandet und ungültige Zeigerpositionen rot. Die Zielvorschau rechts im Screenshot war ein gültiges Auto-Fit-Rechteck; der Screenshot allein belegt keinen Überlauf. Overlay und Zeigerkoordinaten orientieren sich jetzt am tatsächlichen Workspace-Rechteck.
- Neue optionale Teilflächenanpassung (nur mit Auto-Fit): Der Planer bestimmt für jede Startzelle das größte zulässige achsenparallele Rechteck bis zur Wunschgröße, ohne belegte Zellen oder Zonengrenzen zu überschreiten. Mindestgrößen und Taskdock-Schutz bleiben erhalten. Bei direktem Drag wird unter passenden Ankern innerhalb einer Region die größte Variante bevorzugt.
- Die Live-Grid-Leiste hat einen Deckkraftregler, eine Legende und einen Schalter oben/unten, damit darunterliegende Zielzellen zugänglich bleiben.
- Unter Einstellungen bei der Rastergröße: Live Grid beim normalen Ziehen (standardmäßig aus), Deckkraft 15–80 %, kleinere Freiflächen nutzen (standardmäßig aus). Diese Optionen werden monitorbezogen gespeichert. Mit aktivierter Option: normales Ziehen = Live Grid, Alt + Ziehen = alter Verschiebe-/Monitortransferpfad; Umschalt + Ziehen bleibt Live Grid. Ohne aktivierte Option bleibt die alte Standardbedienung erhalten. Teilflächenanpassung im normalen Live-Drag ist opt-in. Beim manuellen Auswahlmodus muss zusätzlich Auto-Fit aktiv sein.
- Keine Änderung am Preset-Speicherpfad, an Build-BAT, GitHub Actions, Codesignierung oder Touch-Portal-Plugin.
- npm test: 392 Tests, 390 bestanden, 0 fehlgeschlagen, 2 übersprungen; 957 Übersetzungsschlüssel je Sprache, Panel-Tour-Prüfung bestanden. Zusätzliche Chromium-Harness-Tests mit simulierter IPC: bestehende Drag-/Undo-Pfade, freie Zellfarbe vs. Startpunkt, Teilflächenanpassung und Mindestgröße, Overlay-Ausrichtung, Leistenposition, Deckkraftregler. Kein Windows/Electron-Praxistest; neuer normale-Drag-Modus und Alt-Monitortransfer müssen dort praktisch bestätigt werden.
