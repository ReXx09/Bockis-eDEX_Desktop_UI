# BOCKIS 1.2.8.2 – Presets laden: Neuladen und veraltete Preset-Sitzungen

Stand: 6. Dezember 2026 · Bereich: Presets / Desktop-Layout

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 06.12.2026 | `will-navigate`-Schutz erlaubt das Neuladen des eigenen Dokuments |
| 06.12.2026 | Fenster mit veraltetem Preset-Layout lädt sich einmal selbst neu |

## Problem

- Beim Laden von „BOCKIS Standard“ oder eines Benutzer-Presets blieb das alte Layout sichtbar, auch nach einem Neustart. Es wirkte, als sei das Standard-Preset schreibgeschützt und würde nicht übernommen.
- Danach meldete das Speichern einen Fehler. Im Log stand wiederholt „Layout gehört zu einer älteren Preset-Sitzung“ (`save-display-layout` / `save-settings`).

## Ursache

1. Das Preset wurde korrekt gespeichert, und der Hauptprozess erhöhte `presetLayoutRevision`. Anschließend sollten alle Renderer per `location.reload()` neu laden.
2. Der `will-navigate`-Schutz des Overlay-Fensters blockierte aber **jede** Navigation, auch das Neuladen des eigenen Dokuments. Das alte Layout blieb deshalb im Fenster.
3. Beim nächsten Speichern schickte dieses Fenster sein Layout mit der alten Revisionsnummer. Der Hauptprozess lehnt das absichtlich ab, damit ein veraltetes Fenster das neue Preset nicht überschreibt. Daraus entstanden der Speicherfehler und die Log-Einträge. Beim Beenden wurde dann das alte Layout wieder gesichert.

Das Standard-Preset selbst ist schreibgeschützt, das Laden war davon aber nicht betroffen.

## Lösung

- `lib/ipc-trust.js`: neue Funktion `isDocumentUrl`.
- `main.js`: Der `will-navigate`-Handler erlaubt nur noch die Navigation zum eigenen `src/index.html`. Damit funktioniert das Neuladen, fremde Dokumente bleiben gesperrt.
- `src/renderer/desktop-layout.js`: Lehnt der Hauptprozess ein Layout wegen einer älteren Preset-Sitzung ab, protokolliert `persistLayout()` das einmal als `layout.stale_reload` und lädt das Fenster genau einmal neu. Statt eines Fehlers liefert es dann `false`. Andere Speicherfehler werden weiterhin gemeldet.

## Log-Befund vom 06.12.2026

- Die Fehler „ältere Preset-Sitzung“ traten nur zwischen 17:00 und 17:04 Uhr auf. Zu dieser Zeit lief noch der alte installierte Build, der das Neuladen blockierte.
- Im neuen Build ab 17:08 Uhr traten sie nicht mehr auf.

## Betroffene Dateien

- `lib/ipc-trust.js`
- `main.js`
- `src/renderer/desktop-layout.js`
- `test/core-security494.test.js`
- `test/desktop-layout.test.js`

## Tests

- „overlay navigation allows reload of its own document only“: Das eigene Dokument ist erlaubt; fremde Dateien und Webseiten bleiben blockiert.
- „stale preset-session layout save reloads the window once instead of rejecting repeatedly“: Bei zwei Fehlversuchen wird nur einmal neu geladen und nur einmal geloggt. Andere Fehler werden weitergereicht.
- `npm test` (Gesamtstand 06.12.2026): 651 Tests, 650 bestanden, 1 übersprungen.

## Windows-Praxistest

1. Neuen Build installieren. Ein Panel bewusst überlappend verschieben.
2. Einstellungen › Presets › „BOCKIS Standard laden“. Alle Monitore laden neu und zeigen das Standard-Layout.
3. Ein Panel verschieben und speichern. Es erscheint keine Fehlermeldung.
4. BOCKIS beenden und neu starten. Das zuletzt gespeicherte Layout bleibt erhalten.
5. Im Log nach `layout.stale_reload` suchen. Der Eintrag sollte höchstens einmal nach einem Preset-Wechsel auftauchen.

## Grenzen

- Der Fix wirkt erst nach einem Build und einer Neuinstallation. Der alte installierte Build zeigt das Problem weiterhin.
- Kein vollständiger Electron-Laufzeittest mit mehreren Monitoren.
