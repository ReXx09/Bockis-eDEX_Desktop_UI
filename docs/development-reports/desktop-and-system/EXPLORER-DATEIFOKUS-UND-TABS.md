# Dateifokus, Eigenschaften und Tabs im eDEX-Explorer

## Änderungsverlauf

| Datum | Änderung |
| --- | --- |
| 07.12.2026 | Ausführliche Hover-Eigenschaften in das Rechtsklickmenü verlagert und vollständige Namen an der Kachel hervorgehoben. |
| 07.12.2026 | Namensanzeige in die Kopfzeile des Systemdesktops integriert. |
| 07.12.2026 | Explorer-Kopf und Eingabefelder vergrößert, Tabs visuell und per Tastatur verbessert. |

## Ursache und Lösung

Die dichte Kachelansicht kürzte lange Namen. Beim Überfahren verdeckte der mehrzeilige Eigenschaftenblock umliegende Elemente. Der Systemdesktop verwendet jetzt eine kompakte Namensanzeige in der Kopfzeile. Reicht die verfügbare Breite nicht aus, zeigt eine an der Kachel verankerte Anzeige den vollständigen Namen. Sie schließt beim Verlassen, Scrollen und Öffnen des Kontextmenüs.

**Rechtsklick → Eigenschaften** öffnet einen Dialog mit Name, Typ, Endung, Größe, Zeitstempeln, Kategorie, Pfad und gegebenenfalls Verknüpfungsziel. Der Dateizugriff erfolgt beim Öffnen über den Hauptprozess und dessen Pfadprüfung.

Der Explorer hat eine höhere Tab-Leiste, Ordnersymbole, größere Schließen-Schaltflächen und eine hervorgehobene Auswahl. Pfeiltasten sowie Pos1 und Ende wechseln zwischen Tabs. Der aktive Tab scrollt in den sichtbaren Bereich. Die größere Suche und der markierbare Ordnerpfad stehen in breiten Panels nebeneinander. In schmalen Panels können sie umbrechen.

## Betroffene Dateien

- [Renderer](../../../src/renderer.js) und [Explorer-CSS](../../../src/organizer.css) für Namensanzeige, Kopfzeile und Tabs.
- [Ordner-Panel](../../../src/renderer/folder-panel.js), [Preload](../../../preload.js) und [Hauptprozess](../../../main.js) für Dateieigenschaften.
- [Sprachkataloge](../../../src/locales/) für Deutsch, Englisch und traditionelles Chinesisch.

## Prüfung

- Ein separates Electron-Testfenster bestätigte den vollständigen Namen, die Anzeige bei breitem und schmalem Panel, das Ausblenden beim Scrollen und die Eigenschaften anhand echter Windows-Dateien.
- Die Explorer-Oberfläche wurde bei 1120 und 355 Pixeln Panelbreite geprüft. Die Suche reagierte auf Eingaben, der Pfad ließ sich markieren und der Tab-Fokus blieb beim Wechsel und Schließen nutzbar.
- `npm test` im Projektstand `2ed8a59` meldete 676 bestandene Tests, einen übersprungenen Test und keinen fehlgeschlagenen Test.
