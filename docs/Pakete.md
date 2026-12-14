# Paketverwaltung

Bockis-eDEX kann optionale Inhalte als deklarative `.bockis-pack`-Pakete laden. Ein Paket enthält Daten, Bilder und Layoutwerte. Es enthält keinen JavaScript-, CSS- oder ausführbaren Code.

## Unterstützte Pakettypen

- `themes` enthält Farben, Rahmenstil und die Darstellung im Theme Studio.
- `icons` enthält feste Icon-Slots für Systemdesktop und File-Browser.
- `wallpapers` enthält PNG-Szenen mit den Bewegungsprofilen `still`, `jet-fire` und `jet-ice`.
- `panels` enthält Anordnungen vorhandener Panels und wird über die Preset-Verwaltung angewendet.

Panel-Pakete erzeugen keine neuen Systemprozesse. Sie verwenden ausschließlich Paneltypen, die bereits in der Anwendung registriert sind.

## Paketquellen

Die Paketverwaltung hat drei bewusst getrennte Wege.

1. Mitgelieferte Standardinhalte liegen in der Anwendung.
2. Der offizielle Katalog wird auf ausdrückliche Anforderung aus den GitHub-Releases von `ReXx09/Bockis-eDEX-Packs` geladen.
3. Ein lokaler `catalog.json`-Katalog oder eine einzelne `.bockis-pack`-Datei kann offline geöffnet werden.

Beim Online-Katalog werden Paketgröße, Version, Inhalt und SHA-256-Prüfsumme verglichen. Ein Paket aus dem Katalog wird erst nach einer sichtbaren Bestätigung installiert. Es gibt keinen automatischen Download beim Start.

## Bedienung

Unter `Einstellungen > Verwaltung > Pakete` kann der Nutzer einen Katalog öffnen, den GitHub-Katalog laden oder installierte Pakete verwalten. Die zentrale Live-Vorschau zeigt je nach Typ die Szene, Farben, Icons oder die Panel-Anordnung. `Im Entwurf öffnen` übergibt die Auswahl an den vorhandenen Editor. Die Änderung wird erst mit dem jeweiligen Speichern übernommen.

Ein Paket kann nicht entfernt werden, solange es von einem aktiven Desktop, einem Monitorlayout oder einem Preset verwendet wird.

## Eigenes Paket erstellen

Der Autor legt eine Manifestdatei und die dazugehörigen PNG-Dateien in einem Verzeichnis ab. Die vorhandenen Werkzeuge bauen daraus ein Paket und einen Katalog.

```text
node scripts/build-content-pack.js manifest.json ausgabe/
node scripts/build-pack-catalog.js ausgabe/ v1.0.0
```

Die Werkzeuge sind für geprüfte Autorpakete gedacht. PNG-Dateien müssen von einer nachvollziehbaren Quelle stammen und eine passende Lizenz besitzen. Der Katalog wird zusammen mit den `.bockis-pack`-Dateien als GitHub-Release-Assets veröffentlicht.

## Sicherheits- und Pflegehinweise

- Paket-IDs und Inhaltsschlüssel bleiben kurz und stabil, damit Updates zuverlässig zugeordnet werden.
- Bilder werden beim Einlesen dekodiert und auf Größe, Dimensionen und PNG-Struktur geprüft.
- Pfade, externe URLs, Skripte und Styles aus einem Paket werden verworfen.
- Für den Stable-Kanal sollte jedes Paket eine Lizenz, einen Autor, ein Vorschaubild und eine unterstützte App-Version angeben.
- Beta-Pakete sollten in einem getrennten Katalog erscheinen und nicht automatisch in Stable-Auswahlen übernommen werden.
