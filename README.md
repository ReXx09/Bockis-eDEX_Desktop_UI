# Bockis-eDEX Desktop UI

Ein auf [eDEX-UI](https://github.com/GitSquared/edex-ui) basierendes **Windows-Desktop-UI für mehrere Monitore**.
Es übernimmt die futuristische Terminal- und Hacker-Ästhetik von eDEX (fast schwarzer Hintergrund, Cyan-Weiß-Farben, Raster-Hintergrund und HUD-Container) und macht aus der ursprünglichen Vollbildoberfläche eine dauerhaft über dem Systemdesktop nutzbare Arbeitsoberfläche.

## Release-Trailer und Screenshot

Die aktuelle Oberfläche kombiniert Terminal, Systemdesktop, Überwachungs-Panels,
Laufwerke, Datei-Container und Plugin-Module in einer frei anpassbaren
Mehrmonitor-Ansicht.

[![Bockis-eDEX Desktop UI – Release-Trailer ansehen](docs/screenshots/Screenshot%20Display-UI.png)](https://www.youtube.com/watch?v=cxLP28Qogw8)

**[▶ Release-Trailer v1.2.8.2 auf YouTube ansehen](https://www.youtube.com/watch?v=cxLP28Qogw8)**

## Medien-Center im Entwicklungsstand

[Navidrome einrichten, Musik abspielen und Discord-Geräte freigeben](docs/Medien-Center.md)

## Plugin-API v1 · Entwicklervorschau

[Lokale Plugins freigeben, Rechte verwalten und den Node.js-Beispielclient testen](examples/plugin-api/README.md)

## Version 1.2.10.3 – ElecDex-Integrationen und Stabilität

Das Release `v1.2.10.3` ergänzt das AWAKE-Panel, Windows Now Playing,
Netzwerkdiagnose nach Prozess und Verbesserungen für Brave-Docking,
Plugin-Berechtigungen und Layout-Presets. Details stehen in den
[Release-Hinweisen](release-notes.md) und im [Changelog](CHANGELOG.md).

## Version 1.2.10.2 – Media Center und Brave

Das Release `v1.2.10.2` ergänzt eine isolierte EasyList-/EasyPrivacy-Filterung
für das Media Center sowie eine native Einbettung des echten Brave Browsers
mit originalen Brave Shields. Die vollständigen Änderungen stehen in den
[Release-Hinweisen](release-notes.md) und im [Changelog](CHANGELOG.md).

## Version 1.2.10.1 - Stabilisierung

Die Paketverwaltung liest den Katalog aus `ReXx09/Bockis-Package-Source` unter `main/packages/`. Panel-Vorlagen reservieren Platz für das Dock und den Systemdesktop. Windows verwendet unveränderte Hintergrundbilder weiter. Der lokale Installer-Build protokolliert Tests in `build-tests.log`.

## Version 1.2.10.0 – Updates und Bootscreen

Das öffentliche Release `v1.2.10.0` verbessert die Update-Prüfung und zeigt ihre Phasen im Bootscreen. Die Windows- und Installer-Version lautet `1.2.10.0`. Details stehen in den [Release-Hinweisen](release-notes.md) und im [Changelog](CHANGELOG.md).

In `v1.2.9.0` kamen die dynamische Versionsanzeige im Bootscreen und auswählbare Panels mit Live-Gauges für Touch Portal hinzu. `v1.2.8.3` vereinheitlichte die Drei-Punkte-Menüs.

## Windows-Installer per Doppelklick erstellen

Im Projekt-Hauptordner **`Build-BOCKIS.bat` doppelt anklicken**. Das Skript prüft Node.js (mindestens 22.12), das .NET 8 SDK, Python, C++-Build-Tools, das Windows SDK und den C#-Compiler von .NET Framework. Fehlende Build-Werkzeuge können nach Zustimmung über WinGet installiert werden. Danach führt es den Release-Preflight, `npm ci`, `npm test` und den lokalen Windows-Build aus. Nach erfolgreicher Prüfung der Setup-EXE samt SHA-256-Prüfsumme öffnet sich `dist/`. Beim ersten Build ist Internetzugang erforderlich. Der Build lädt Windhawk als optionale Installer-Komponente.

**Build aus dem Quellarchiv.** `npm run dist` lädt die fünf Basis-Schriften mitsamt OFL-Lizenzen vor dem Preflight. Wer nur `npm run release:preflight` ausführt, lädt die Dateien einmal vorher mit `npm run fonts:core`. `Build-BOCKIS.bat` fragt bei fehlenden Dateien nach Zustimmung, und GitHub Actions lädt sie vor der Vorabprüfung. Die Downloads stammen aus einer festgelegten Google-Fonts-Revision, werden gegen feste Hashes geprüft und im Projekt gespeichert.

Eine Schritt-fuer-Schritt-Anleitung und Voraussetzungen findest du in [`BUILD-WINDOWS-ANLEITUNG.md`](BUILD-WINDOWS-ANLEITUNG.md). Alternativ bleibt der Build im Terminal mit `npm ci` und `npm run dist` moeglich.

## Randzonen-Panels: Fokus statt Snap-Grid

Panels mit der Positionierungszone **Randzone** verwenden das ½-/¼-Snap-Grid nicht mehr, da es ihre Randposition überschreiben konnte. Die bisherige Snap-Schaltfläche **⤢** öffnet bei diesen Panels eine **temporäre Fokusansicht in der Skalierzone**. Mit **⤡**, Escape oder einem Klick außerhalb kehrt das Panel unverändert zur ursprünglichen Randposition zurück. Die normale Snap-Grid-Funktion bleibt bei Panels in der Skalierzone verfügbar. Details: [`EDGE-PANEL-FOCUS-1.0.md`](docs/development-reports/desktop-and-system/EDGE-PANEL-FOCUS-1.0.md).

## BOCKIS Windows Style Manager 3.0 – zuerst gestalten, dann einrichten

Unter **Theme Studio → Windows Style Integration** lassen sich Taskleiste, Startmenü und Datei-Explorer unabhängig voneinander gestalten und simulieren – auch ohne Windhawk. Erst wenn du ein Element anwenden möchtest, prüft BOCKIS die Voraussetzungen, bietet gegebenenfalls den SHA-256-geprüften Installer für Windhawk 2.0 Beta und anschließend **nur** das benötigte Styler-Mod an. Installation, Upgrades und Übernahme erfolgen ausschließlich nach ausdrücklicher Zustimmung; Abbrechen lässt den Entwurf erhalten. Die erweiterte Windhawk-Verwaltung bleibt separat zugänglich. Details: [`WINDOWS-STYLE-MANAGER-3.0.md`](docs/development-reports/theme-studio-and-windows/WINDOWS-STYLE-MANAGER-3.0.md).

## Projektbeschreibung

Dieses Projekt ist kein Terminal-Emulator wie das originale eDEX, sondern:

1. **Übernimmt die visuelle Sprache und die Panel-Struktur von eDEX**
   Theme-Farben, Schriftarten, Rahmen, Globus, Code-Regen sowie CPU-, Speicher- und Netzwerk-Überwachung stammen aus den eDEX-Themes und den Modul-CSS-Dateien.
2. **Erweitert eDEX zu einer Desktop-UI-Oberfläche**
   Transparente Overlay-Fenster bedecken jeden Monitor, blenden die Windows-Desktopsymbole aus und bieten stattdessen Container für Dateien, Verknüpfungen, Laufwerke und Kalenderfunktionen.
3. **Bietet einen durchgängigen Hacker-Desktop-Stil**
   Dunkler Raster-Hintergrund, kantige Rahmen, Monospace- und Sci-Fi-Schriften sowie halbtransparente Panel-Ebenen erzeugen eine terminalartige Desktop-Atmosphäre.

| eDEX-Grundidee | Umsetzung in diesem Tool |
| --- | --- |
| SYSTEM-Seitenleiste | Container für Uhr, Prozessor, Speicher, Prozesse und Netzwerkverkehr |
| Zentrale TERMINAL-Fläche | Systemdesktop und Pfad-Container mit Datei-Raster oder Listenansicht |
| NETWORK-Seitenleiste | Lokale Laufwerke, Globusansicht, Code-Regen und Taschenrechner |
| FILESYSTEM / KEYBOARD | Schnellsuche, Kalendereinträge, Container-Menüs und Einstellungen |

## Hauptfunktionen

- **Mehrmonitor-Unterstützung**: Eigenes Fenster pro Monitor; der **Systemdesktop wird nur auf dem Hauptmonitor angezeigt**. Die UI-Skalierung kann über F10 bzw. Ctrl+Shift+S auf jedem Monitor separat eingestellt und gespeichert werden.
- **Per-Monitor-Layout und Wallpaper**: Layouts, Raster und Wallpaper werden pro Display berücksichtigt; beim Beenden werden Windows-Desktop und Symbolsichtbarkeit wiederhergestellt.
- **Container-System**: Verschieben, Skalieren, Sperren und Hintergrundfarbe ändern; neue Container lassen sich nacheinander hinzufügen und suchen automatisch freie Rasterzellen.
- **Container hinzufügen**: Der Dialog nutzt wie die Einstellungen eine durchsuchbare Seitennavigation mit einzeln aufklappbaren Kategorien. Panels, Desktop-Container und Ordner-Container werden automatisch platziert und im aktuellen Monitor-Layout gespeichert. DDJ-1000, Cockpit, CPU-Versorgung und Musikkassette befinden sich auf der Seite „Animierte Panels“.
- **Panel-Setup**: Jedes Panel kann über das Zahnrad eigene Einstellungen, Hintergrundfarbe und Panel-Icon erhalten.
- **Systemdesktop**: Filter, Tabs, Kontextmenü für „Inhalt aktualisieren“ und „Automatisch sortieren“, schnelle Aktualisierung nach externem Drag-and-drop.
- **Pfad-Container**: Ordner als eigenständige Browserbereiche hinzufügen; neue Ordner werden nach Eingabe eines Namens erstellt.
- **Plugins**: Taschenrechner, Musik-Kassette, Cockpit, CPU-Versorgungspfad, Code-Regen, Kalender und weitere.
- **Erweiterte Datei-Darstellung**: Zentrale Datei-Markierungen über IPC, transparente Datei- und Ordner-Icons sowie Raster- und Listenansichten.
- **Kalendereinträge**: Datum doppelt anklicken, um Einträge zu bearbeiten; Einträge können nach WeChat kopiert werden.
- **Schnellsuche**: Dateinamensuche auf lokalen Laufwerken und in zusätzlichen Stammverzeichnissen.
- **Wetter-Panel**: Ortsbasierte aktuelle Wetterdaten und 4-Tage-Prognose über Open-Meteo, ohne API-Key; der Ort kann direkt im Panel gesucht werden.
- **Media Center und Discord-Panel**: YouTube-Videos werden datensparsam über `youtube-nocookie.com` eingebettet. Discord läuft als separate, isolierte Electron-Web-App mit persistenter Anmeldesitzung und HTTPS-Allowlist.
- **Theme-Hintergründe**: eDEX-Theme-JSON-Dateien sowie Raster-, Scanline- und weitere Hintergrundstile.
- **Task-Dock**: Angeheftete Windows-Taskleisten-Apps werden dynamisch mit ihren Original-Icons übernommen und können direkt aus dem Dock gestartet werden.
- **Autostart-Panel**: Windows-Autostart-Einträge werden dynamisch aus der Startup-Konfiguration gelesen und mit Name, Quelle, Benutzer und Startbefehl angezeigt.
- **Hardware-Monitor**: Live-Sensorwerte kommen direkt aus LibreHardwareMonitor; HWiNFO und CSV-Logging sind nicht erforderlich. Für erweiterte Sensorzugriffe muss PawnIO separat installiert sein.
- **Log-Panel**: Das JSON-Lines-Fehlerprotokoll kann als Panel mit Level-Filtern und automatischer Aktualisierung geöffnet werden.
- **Bootloader und Branding**: Transparenter, komprimierter WebP-Bootscreen sowie ein mehrstufiges Windows-ICO für Anwendung, Installer und Verknüpfungen.
- **Persistente Einstellungen**: Theme-, Layout-, Display-, Dock- und Desktop-Einstellungen werden gespeichert und beim Start wieder geladen.
- **Einstellungsnavigation**: Kategorien lassen sich auf- und zuklappen; beim Öffnen einer Kategorie schließt sich die vorherige, ohne die ausgewählte Einstellungsseite zu wechseln. Die Suche zeigt passende Kategorien auch im zugeklappten Zustand.
- **Start-Preset**: Ein gespeichertes Preset kann ausgewählt werden, das beim Programmstart automatisch geladen wird; per-Monitor-Layouts und UI-Skalierungen werden dabei berücksichtigt.

## Terminal

Das Grid-Terminal verwendet unter Windows eine echte interaktive PowerShell-Sitzung über **ConPTY** (`node-pty`). Die Ausgabe wird mit **xterm.js** gerendert; dadurch funktionieren ANSI-Farben, Cursor, History, Tabulator, Pfeiltasten und interaktive PowerShell-Kommandos korrekt. Jede Terminal-Pane kann separat gestartet, geschlossen und skaliert werden.

Zusätzlich stehen im Terminal-Panel zur Verfügung:

- **FILES**: Kann in jeder einzelnen Pane unabhängig zugeschaltet werden und zeigt den Datei-Browser neben SHELL oder SSH an. Bei SSH wird der entfernte Arbeitsordner über die aktive Sitzung gelesen und navigiert; bei SHELL bleibt der lokale Windows-Dateibaum aktiv.
- **SSH**: Startet eine OpenSSH-Sitzung direkt in der xterm.js-/ConPTY-Pane. Host, Benutzer, Port und optional eine private Schlüsseldatei können beim Verbinden angegeben werden.
- **Bis zu vier parallele Grids**: Jede Pane kann unabhängig als SHELL oder SSH betrieben werden. Das 2×2-Layout zeigt vier Sitzungen gleichzeitig; Sitzungen können über `+` hinzugefügt und einzeln geschlossen werden.

Die Terminal-Ausgabe wird ereignisbasiert an den Renderer übertragen. Die übrigen HUD-Panels liefern ihre Live-Systemdaten unabhängig davon.

SSH-Passwörter und Passphrasen werden nicht von Bockis-eDEX gespeichert. Die
Host-Key-Prüfung und die Datei `known_hosts` werden von der lokalen
OpenSSH-Installation verwaltet. Terminaldaten und Zugangsdaten werden nicht
in das Anwendungslog geschrieben.

### Hardware-Monitor und PawnIO

Das Hardware-Monitor-Panel liest Sensoren über LibreHardwareMonitor in einem
gebündelten, eigenständigen .NET-Helferprozess. Es prüft den PawnIO-Status und
zeigt verfügbare Werte direkt an; HWiNFO und ein CSV-Protokoll werden nicht
benötigt. Der PawnIO-Kerneltreiber wird nicht automatisch installiert. Falls
er fehlt, installiere ihn über das [offizielle PawnIO-Projekt](https://github.com/namazso/PawnIO)
und starte das Panel erneut. Der NSIS-Installer prüft PawnIO und kann bei
fehlender Installation die offizielle Downloadseite öffnen; installiert wird
der Treiber nur durch dich. Welche Sensoren verfügbar sind, hängt von CPU,
Grafikkarte und Mainboard ab; einzelne Sensoren können erhöhte Rechte erfordern.
Das Dashboard zeigt CPU/GPU-Auslastung und Temperaturen als Rundanzeigen sowie
Takt, Leistung, RAM/VRAM, Netzwerk und Lüfter. Es übernimmt die Theme-Farben und
Panel-Schriftgröße und wechselt bei schmalen Panels in eine gestapelte Ansicht.
Bei mehreren GPUs kann die Grafikkarte im Dashboard gewählt werden.
Fehlende Messwerte erscheinen als „Nicht verfügbar“ (N/V), nicht als Null.
Laufwerksbelegung und freie Kapazität stammen aus Windows; physische
Datenträger-Temperaturen werden separat angezeigt, da eine sichere Zuordnung
zu Laufwerksbuchstaben nicht immer möglich ist. Balkenskalen für Takt, Leistung,
Netzwerk und Lüfter sind Anzeigeskalen (Tooltip), keine Hardware-Grenzwerte.
Die LibreHardwareMonitor-Lizenz und Drittanbieterhinweise liegen im
Installationsordner unter `resources\hardware-monitor`.

### Vertrauensgrenze und Windows-Sicherheit

Das Terminal ist absichtlich eine echte interaktive PowerShell- bzw. CMD-Sitzung und kann beliebige Befehle im Benutzerkontext ausführen. Die Anwendung darf deshalb nur lokale, unveränderte Renderer-Inhalte laden. Das Discord-Panel ist die einzige ausdrücklich isolierte Ausnahme für fremde Web-Inhalte; es akzeptiert nur HTTPS-Adressen von Discord, nutzt eine eigene Electron-Sitzung und stellt keine Node- oder Renderer-APIs bereit.

Dateioperationen werden über den Electron-Main-Prozess ausgeführt. Organizer-Verschiebungen prüfen Root-Grenzen und lehnen symbolische Pfadkomponenten ab. PowerShell-Hilfsskripte werden mit `RemoteSigned` gestartet. Die Anwendung ersetzt keine Windows-Code-Signatur; veröffentlichte Installer sollten vor dem Verteilen signiert und ihre Prüfsumme dokumentiert werden.

## Optionale Rainmeter-Integration

Der TRON-Terminal-Installer enthält optional Rainmeter. Im nativen
Terminalmenü kann die Rainmeter-Installation mit den Pfeiltasten und der
Leertaste aktiviert oder abgewählt werden. Die Hinweise zu den transparenten
Overlay-Fenstern und die enthaltenen Komponenten werden dort vor der Auswahl
angezeigt. Eine separate grafische Seite **Hinweise und Abhängigkeiten** wird
nicht mehr verwendet.

Der Build lädt dafür den offiziellen Rainmeter-Installer herunter und bettet ihn
in das NSIS-Paket ein. Die Skin liegt unter
`%USERPROFILE%\\Documents\\Rainmeter\\Skins\\Bockis-eDEX`. Wird die Option
deaktiviert oder die Anwendung beendet, wird die Skin ausgeblendet. Ohne
installierte Rainmeter-Anwendung bleibt die eDEX-Oberfläche vollständig
funktionsfähig.

Der Build verwendet eine festgelegte Rainmeter-Version und prüft den SHA-256-Hash des Installers. Ein abweichendes oder unvollständiges Artefakt wird nicht in das Paket übernommen.

## Ausführen

```powershell
npm install
npm start
```

### Windows-Desktop nach einem Absturz

Während eDEX läuft, wird ein separater Windows-Anmeldeeintrag für die
Desktop-Wiederherstellung angelegt. Nach einem Absturz stellt er bei der
nächsten Anmeldung den gesicherten Hintergrund und die Symbolsichtbarkeit
wieder her, ohne die eDEX-Oberfläche zu starten. Nach erfolgreicher
Wiederherstellung – auch beim regulären Beenden – wird der Eintrag entfernt; die
Einstellung „Mit Windows starten“ bleibt davon unabhängig. Die Wiederherstellung
setzt voraus, dass die Anwendung noch installiert und der Eintrag in Windows
nicht deaktiviert ist.

Fehlerhafte oder fehlende Sicherungen werden gemeldet statt durch erfundene
Einstellungen ersetzt. Die Hintergrundsicherung erfasst derzeit ein Bild oder
einen leeren Hintergrund, aber keine unterschiedlichen Bilder je Monitor oder
eine Diashow.

## Fehlerprotokoll

Die Anwendung schreibt Aktionen und Fehler als JSON-Zeilen in `%APPDATA%\\Bockis-eDEX Desktop UI\\logs\\edex-ui.log`. Das Log wird bei einer Größe von 5 MB automatisch rotiert. Renderer-Fehler, unbehandelte Promise-Fehler, App-Start und Einstellungsänderungen werden erfasst; Terminal-Eingaben, Befehle und Geheimnisse werden nicht protokolliert.

Das Log kann direkt in der UI geöffnet werden: Im zentralen Menü **Plugin-Panels** öffnen, **Log** hinzufügen und anschließend das Log-Panel anzeigen. Dort stehen die Level-Filter **ALLE**, **ERROR**, **WARN** und **INFO** sowie eine Aktualisieren-Schaltfläche zur Verfügung. Die Datei kann zusätzlich im Windows-Explorer über den oben genannten Pfad geöffnet werden.

Das **Autostart-Panel** wird ebenfalls über **Plugin-Panels** hinzugefügt. Es aktualisiert die Windows-Autostart-Einträge automatisch und kann über die Aktualisieren-Schaltfläche sofort neu geladen werden. Das **Task-Dock** übernimmt angeheftete Windows-Apps automatisch; ein Klick auf ein Icon startet die jeweilige Verknüpfung.

## Download für Windows-Nutzer (ohne npm)

**Fertige Installationsdatei:** [GitHub Releases](https://github.com/ReXx09/Bockis-eDEX_Desktop_UI/releases/latest).

1. Unter **Assets** die Datei `Bockis-eDEX-Desktop-UI-Setup-<version>.exe` herunterladen.
2. Die SHA-256-Prüfsumme bei Bedarf mit `SHA256SUMS.txt` vergleichen.
3. Die EXE starten. Windhawk ist für die Windows Style Integration erforderlich und wird nur nach ausdrücklicher Bestätigung installiert; eine vorhandene Installation wird weiterverwendet.
4. Beim ersten Start hilft die optionale Ersteinrichtung bei Sprache, Monitoren und Theme-Auswahl. Während sie geöffnet ist, bleibt der Desktop im Hintergrund gesperrt. Mit **Weiter** durchläufst du die Schritte; mit **Einrichtung überspringen** beendest du sie sofort.

**Kein Node.js, npm oder Quellcode-Download erforderlich.** Falls noch kein öffentlicher Release vorhanden ist, ist der Link vorerst leer. Nicht signierte EXE-Dateien können eine Windows-SmartScreen-Warnung auslösen; Herausgeber und Prüfsumme vor dem Ausführen prüfen.

Für Entwickler: GitHub Actions erzeugt nach Tests zunächst nur einen **Release-Entwurf**. Er muss auf GitHub manuell freigegeben werden. Details: [Release-Anleitung](docs/GITHUB-RELEASE-PIPELINE.md).

## Windows-Installer erstellen

Für die native ConPTY-Komponente `node-pty` benötigt der Rechner, auf dem der Installer gebaut wird, die **Visual Studio Build Tools** mit der Workload **Desktopentwicklung mit C++**. Diese Werkzeuge werden nicht auf dem Zielrechner benötigt.

```powershell
npm install
npm run rebuild-native
npm run dist
```

`npm run dist` führt den nativen Rebuild über den `predist`-Hook automatisch aus. `xterm.js`, das Fit-Addon und `node-pty` werden in die Electron-App und damit in den NSIS-Installer aufgenommen. Der installierte Endanwender benötigt kein Node.js, npm oder Visual Studio.

Ergebnis: `dist/Bockis-eDEX-Desktop-UI-Setup-<version>.exe` (NSIS-Installer, Installationsverzeichnis kann geändert werden).

Nach der Installation starten die Desktop- und Startmenü-Verknüpfungen über
die TRON-Systemkonsole. Sie spielt beim Start kurze Systemtöne, zeigt den
Bootvorgang an und bleibt geöffnet, solange die eDEX-GUI läuft. Beim Beenden
der GUI schließt sich auch die Konsole. Der direkte Start ist weiterhin über
die installierte EXE möglich.

### TRON-Terminal-Installation

Für eine retroartige Installation kann danach `install-tron.cmd` per Doppelklick
gestartet werden. Das Script findet den neuesten Installer unter `dist\` und
startet anschließend den nativen TRON-Installer mit Administratorrechten.
Dieser zeigt zunächst Hinweise und enthaltene Komponenten an und bietet danach
ein tastaturgesteuertes Menü für Installationspfad und Rainmeter-HUD.
Mit Pfeil hoch/runter wird navigiert, mit der Leertaste wird Rainmeter
aktiviert oder deaktiviert und mit Enter wird bestätigt. Alternativ:

```powershell
.\install-tron.ps1
```

Mit einem expliziten Installer-Pfad kann auch eine Release-Datei außerhalb des
Projekts verwendet werden:

```powershell
.\install-tron.ps1 -InstallerPath "C:\Downloads\Bockis-eDEX-Desktop-UI-Setup-1.2.7.6.exe"
```

Für einen entpackten Test-Build:

```powershell
npm run dist:dir
```

## Tests

```powershell
npm test
```

## Veröffentlichung

- Repository: https://github.com/ReXx09/Bockis-eDEX_Desktop_UI
- Releases: https://github.com/ReXx09/Bockis-eDEX_Desktop_UI/releases
- Verfügbare veröffentlichte Versionen sind unter **Releases** einsehbar (kein fest codierter Aktualitätsstand).

## Lizenz und Quellen

- Dieses Tool ist eine GPL-3.0-Weiterentwicklung auf Basis von [eDEX Desktop Organizer](https://github.com/bananamax9113/edex-desktop-organizer).
- Die visuelle Gestaltung und Teile der Frontend-Ressourcen stammen aus eDEX-UI: https://github.com/GitSquared/edex-ui
- Themes und Modul-Stile liegen unter `assets` und orientieren sich am originalen eDEX-CSS.
- Ergänzende Informationen zur Farbgestaltung stehen in [`tron-theme.md`](tron-theme.md).
- Vollständige Quellen- und Lizenzhinweise stehen in [`NOTICE.md`](NOTICE.md).

### Windows-Farbtest und Windhawk direkt in BOCKIS bearbeiten (Hotfix 2.1.1)

Im **Theme Studio → Windows-Farbmanager** nutzt die Akzentpalette jetzt die korrekte RGBA-Reihenfolge. Der 15-Sekunden-Test sichert den unmittelbar vorherigen Windows-Zustand getrennt vom ursprünglichen Registry-Backup; eine unterbrochene Vorschau wird beim nächsten Start zurückgenommen, soweit Windows die Werte akzeptiert.

Unter **Theme Studio → Windows Style Integration** gibt es einen einfachen Editor für Taskleisten-, Startmenü- und Explorer-Farben (Hintergrund, Text, Rahmen/Akzent; eDEX-Farben übernehmen oder eigene Farben festlegen). Dies setzt eine vom Nutzer selbst installierte Windhawk-2.0.0-beta.1-CLI, die drei aktiven Styler-Mods und eine eigene Benutzerkonfiguration voraus. Es werden keine Mods ohne Zustimmung installiert, und bestehende fremde Windhawk-Regeln bleiben erhalten. Windhawk 1.x wird nicht direkt bearbeitet.

Details, Risiken, Tests und Wiederherstellung: [`BOCKIS-WINDOWS-COLOR-WINDHAWK-HOTFIX.md`](docs/development-reports/theme-studio-and-windows/BOCKIS-WINDOWS-COLOR-WINDHAWK-HOTFIX.md).

## Windhawk-Mods freiwillig direkt in eDEX einrichten

BOCKIS-eDEX lässt sich **ohne Windhawk** installieren. Im Theme Studio unter
**Windows Style Integration** können Nutzer gezielt Taskbar Styler, Start Menu
Styler oder File Explorer Styler auswählen und nach Bestätigung mit der
offiziellen **Windhawk 2.0 Beta CLI** einrichten. Windhawk 1.7.3 ist optional
im BOCKIS-Installer enthalten, unterstützt die direkte Mod-Einrichtung aber
noch nicht. Keine automatische Umstellung von 1.x auf die Beta.

Details, Sicherheitshinweise und aktuelle Grenzen:
[WINDHAWK-INTEGRATION-MANAGER-2.0.md](docs/development-reports/theme-studio-and-windows/WINDHAWK-INTEGRATION-MANAGER-2.0.md).


### Windhawk im BOCKIS-Installer (freiwillig)

Der grafische BOCKIS-Installer kann nun neben der stabilen **Windhawk 1.7.3**
auch die offizielle **Windhawk 2.0.0-beta.1** mit CLI anbieten. Beide Setups
werden beim Windows-Build aus festgelegten offiziellen Releases geladen und
über SHA-256-Prüfwerte kontrolliert. Im Nutzer-Setup ist Windhawk **standardmäßig
deaktiviert**. Ein Upgrade einer bestehenden Windhawk-Installation auf die
Vorabversion erfordert eine **zusätzliche ausdrückliche Zustimmung**. Der
Beta-Installer ist keine stabile Veröffentlichung.

Der integrierte BOCKIS-Mod-Editor benötigt die passende 2.0-CLI; Mods werden
weiterhin nur nach separater Bestätigung im Theme Studio installiert.
Details: [Windhawk Runtime Installer 2.1](docs/development-reports/theme-studio-and-windows/WINDHAWK-RUNTIME-INSTALLER-2.1.md).

## Typografie und Rahmenpaket 1.0

Im **Theme Studio → Fenster & Panels** stehen sechs zusätzliche Sci-Fi-Rahmen (`Abgeschrägt`, `Doppelrahmen`, `Eckmarker`, `Minimal-Linien`, `Neon-Glow`, `Terminal Heavy`) und weitere Schriften für Panels und Terminal zur Auswahl. Die Vorschau erscheint direkt unter den Auswahlfeldern; die Einstellungen lassen sich im eigenen Theme speichern. Bereits vorhandene Themes bleiben kompatibel.

Zusätzliche Open-Source-Fontdateien sind **nicht automatisch mitgeliefert**. Wer die optionalen Schriftfamilien lokal/offline bereitstellen möchte, kann **vor dem Erstellen der EXE** einmalig `npm run fonts:install` ausführen (alternativ unter Windows `Install-Theme-Fonts.bat` doppelklicken). Das Skript lädt ausschließlich die festgelegten Google-Fonts-Quellen samt SIL-OFL-Lizenztexten. Ohne diesen Schritt werden lokal verfügbare Schriftarten beziehungsweise gut lesbare Ersatzschriften verwendet. Die GitHub-Release-Pipeline führt diesen Schritt ausdrücklich aus, um das optionale Fontpaket für fertige Installer einzubinden. Siehe [TYPOGRAFIE-RAHMENPAKET-1.0.md](docs/development-reports/theme-studio-and-windows/TYPOGRAFIE-RAHMENPAKET-1.0.md).



### HUD-Innenrahmen (Rahmenpaket 1.1)

Im Theme Studio unter **Fenster & Panels** sind Außenrahmen und Innenlayout jetzt getrennt einstellbar. Verfügbar sind HUD Divider, Tactical Grid, Instrument Panel, Terminal Divider, Scale/Ruler sowie eine paneltypabhängige Automatik. Alle Details in [`RAHMENPAKET-1.1-HUD-INNENLAYOUTS.md`](docs/development-reports/theme-studio-and-windows/RAHMENPAKET-1.1-HUD-INNENLAYOUTS.md). Alte Themes behalten die bisherige Darstellung.


### Desktop-Kategorien, Games-/Launcher-Filter und Kachelgestaltung

Im **Systemdesktop** können unter **„Kategorien verwalten“** eigene Filter (z.B. *Games* und *Launcher*) angelegt werden. Per Rechtsklick auf eine Kachel lassen sich Kategorie, Hintergrundfarbe und eigenes Emoji/PNG/JPEG/WebP/ICO-Symbol festlegen. Die angezeigten Windows-Desktopdateien werden dabei nicht verschoben oder umbenannt.

**Eigene Einstellungen sichern:** Im Kategorien-Dialog kann der Speicherordner der Datei `desktop-customizations.json` geändert werden. Über **Sicherung exportieren / importieren** können Kategorien, Icon-Bilder, Kachelfarben und Favoriten nach einer Neuinstallation wiederhergestellt werden. Normale Windows-Dateien, Spielstände, eDEX-Themes und Monitorlayouts sind **nicht** Bestandteil dieser speziellen Sicherung. Mehr Informationen: [`DESKTOP-KATEGORIEN-KACHELN-BACKUP-1.0.md`](docs/development-reports/desktop-and-system/DESKTOP-KATEGORIEN-KACHELN-BACKUP-1.0.md).
