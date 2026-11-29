# BOCKIS Desktop-Kategorien, Kachelgestaltung & Backup 1.0

## Wozu?

Der Systemdesktop kann eigene Kategorien wie **Games**, **Launcher**, **Streaming** oder **Tools** anzeigen. Dateien und Verknüpfungen bleiben physisch an ihrem Windows-Speicherort. Neben den bisherigen Dateitypfiltern und Favoriten stehen pro Kachel eine eigene Farbe, ein Emoji oder eine **eigene Bilddatei** zur Verfügung.

## Bedienung

1. **Systemdesktop → „Kategorien verwalten“:** Kategorie erstellen, Namen/Farbe/Symbol auswählen. Der Kategorie erscheint als Filterreiter. Ein Klick auf den Reiter zeigt zugeordnete Elemente. Die Filter „Alle“, „Favoriten“, „Ordner“, „Symbole“, „Anwendungen“ usw. bleiben erhalten.
2. **Rechtsklick auf Desktop-Kachel → „Desktop-Kachel gestalten“:** Kategorie zuordnen, Kachelfarbe einschalten und wählen, Emoji oder eigenes Icon laden. Ein „Zurücksetzen“-Button entfernt nur das benutzerdefinierte Erscheinungsbild der Kachel, **nicht** die Datei.
3. Eigene Icons: `.png`, `.jpg`, `.jpeg`, `.webp` oder `.ico` bis **512 KB**. SVGs und externe Icon-URLs werden aus Sicherheitsgründen abgelehnt. Gewählte Bilder werden als Data-URL in der Desktop-Konfiguration eingebettet und können im Backup mitgenommen werden.
4. Im **gruppierten** Desktop erscheinen kategorisierte Dateien unter ihrer eigenen Kategorie, statt zusätzlich nach Dateityp einsortiert zu werden. Einzelne Dateitypfilter funktionieren unabhängig davon weiter.

## Speicherung, Wiederherstellung und Neuinstallation

Standardpfad: `app.getPath('userData')/desktop-customizations.json`. Das ist die Electron-Benutzerdatenablage von BOCKIS; **nicht** der Windows-Desktopordner. Die Datei enthält Kategorien, Kachel-Metadaten und eine portable Sicherung der Favoriten. Die bisherigen Favoriten werden aus Kompatibilitätsgründen zusätzlich weiterhin in `organizer-settings.json` gespeichert und bei Änderungen synchronisiert.

- Unter **„Kategorien verwalten → Speicherordner auswählen …“** kann ein eigener Ordner (z.B. ein synchronisierter Backup-Ordner oder ein Datenlaufwerk) angegeben werden. Wenn dort bereits `desktop-customizations.json` vorhanden ist, wird diese bestehende Konfiguration geladen; sonst wird die bisherige Konfiguration dorthin kopiert. Der gewählte Pfad wird in den eDEX-Einstellungen gemerkt.
- **„Sicherung exportieren …“** erstellt eine portable JSON-Datei mit Kategorien, Designs, eingebetteten Icons und Favoriten.
- **„Sicherung importieren …“** stellt diese Metadaten nach expliziter Bestätigung wieder her und ersetzt die derzeitigen Kachel- und Favoritenzuordnungen.
- Nach einer Neuinstallation kann man entweder die exportierte JSON-Sicherung importieren oder erneut den bisherigen externen Speicherordner auswählen. Eine Neuinstallation entfernt dann nicht die separate Backup-Datei.
- Dateien direkt im Windows-Benutzerdesktop werden relativ zum Desktopordner referenziert und können dadurch auch bei einem geänderten Windows-Benutzernamen zugeordnet werden, sofern ihre relativen Dateinamen unverändert sind. Dateien außerhalb dieses Ordners verwenden weiter absolute Pfade; bei verschobenen/umbenannten Dateien muss die Zuordnung erneut vorgenommen werden.
- Ist der externe Ordner nicht verfügbar, zeigt eDEX eine Fehlermeldung an. Es überschreibt den fehlenden Datenträger nicht automatisch.

**Wichtig:** Dieses Backup enthält **keine echten Spiele, Anwendungen, Spielstände oder Desktop-Verknüpfungen**. Für eine vollständige Wiederherstellung müssen die Dateien selbst separat gesichert sein. Auch andere eDEX-Einstellungen, Layouts und Themes liegen weiterhin an ihren bisherigen Speicherorten und sind nicht Bestandteil dieser speziellen Desktop-Gestaltungs-Sicherung.

## Technische Integration

- `lib/desktop-customization-store.js`: Validierung, sichere Speicherung über temporäre Datei und `rename`, Größenbegrenzungen und Transfer zwischen Speicherorten.
- `main.js` / `preload.js`: IPC nur für vertrauenswürdige Fenster und ausschließlich native Datei-/Ordnerdialoge. Kein ungeprüfter Dateipfad vom Renderer.
- `src/renderer/desktop-customizations.js` und `.css`: Kategorien- und Kachel-Editor, Icon-Auswahl, Backup-Verwaltung.
- `src/renderer.js`, `src/renderer/folder-panel.js`, `src/renderer/desktop-layout.js`: Integration in Filterleiste, Rechtsklickmenü und gruppierte Ansicht.
- `src/locales/{en,de,zh-Hant}.json`: alle neuen Texte.

## Grenzen und manuelle Windows-Prüfung

Unter Windows 11 prüfen: Kategorien und Icons im Grid- und Listenmodus; Rechte-Maustaste auf `.lnk`, `.url`, Ordner und Dateien; neu gestartete Anwendung; Speicherordner auf anderem Laufwerk; Import nach Neuinstallation; Entfernen/Korrigieren von Kategorien; Favoritenübernahme; Auswahl größerer oder beschädigter Bilddateien. Ein visueller Electron/Windows-Test steht aus.
