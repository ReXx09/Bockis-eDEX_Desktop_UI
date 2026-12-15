# Bockis-eDEX Desktop UI v1.2.10.3 - ElecDex-Integrationen und Stabilität

## Änderungen

- Neues AWAKE-Panel zum Verhindern von System- und Display-Schlaf.
- Windows Now Playing mit Medieninformationen und Transportsteuerung.
- Netzwerkdiagnose mit aktiven TCP-Verbindungen nach Prozess und PID.
- Plugin-Berechtigungsmodell und Layout-Preset-Vorschauen geprüft und stabilisiert.
- Brave-Fenster werden beim Start zuverlässiger in das BOCKIS-Panel eingebettet.
- Unsigned-Update-Fallback mit Integritäts- und Herkunftsprüfungen.

## Validierung

- 795 Tests, davon 794 bestanden und 1 übersprungen.
- Locale-, Panel-Tour- und JavaScript-Syntaxprüfungen erfolgreich.

# Bockis-eDEX Desktop UI v1.2.10.2 - Media Center und native Brave-Integration

- Media Center mit isolierter EasyList-/EasyPrivacy-Filterung und sichtbarer Online-Updateprüfung.
- Native Brave-Browser-Integration mit originalen Brave Shields und separatem BOCKIS-Profil.
- Neue Feature-Bundles für deklarative Discord-/YouTube-Funktionen und geprüfte Touch-Portal-Anhänge.
- Stabilerer Lifecycle für native Web-Panes, Media-Center-Layout und Discord-Login.
- 789 Tests: 788 bestanden, 1 übersprungen.

## Vorherige Version: v1.2.10.1 – Stabilisierung

Die Paketverwaltung liest den Katalog aus `ReXx09/Bockis-Package-Source` unter `main/packages/`. Panel-Vorlagen reservieren Platz für das Dock und den Systemdesktop. Windows verwendet unveränderte Hintergrundbilder weiter. Der lokale Installer-Build protokolliert Tests in `build-tests.log`.

# Bockis-eDEX Desktop UI v1.2.10.0 – Zuverlässige Updates

## Automatische Updates

- Der Update-Installer wird mit Windows-UAC gestartet und verwendet den
  bestehenden Installationsordner. Nach erfolgreicher Installation startet
  BOCKIS automatisch wieder.
- Der Installer funktioniert auch dann, wenn eine ältere BOCKIS-Version ihn
  ohne Konsolenfenster startet.
- Wird die Installation abgebrochen oder schlägt sie fehl, wird die vorhandene
  Version nach Möglichkeit erneut geöffnet.
- In **Einstellungen → Start & Updates** gibt es zusätzlich einen Link zur
  aktuellen GitHub-Release-Seite, falls die automatische Versionsprüfung nicht
  erreichbar ist.

## Versionshinweis

Die Windows-, Anzeige- und Installer-Versionen lauten v1.2.10.0; die npm-Version
ist `1.2.10`. Das Release enthält den Installer-Fix, der in v1.2.9.0 noch fehlte.

# Vorherige Version: Bockis-eDEX Desktop UI v1.2.9.0 – BOCKIS Connect & Bootscreen

# Bockis-eDEX Desktop UI v1.2.9.0 – alle Neuerungen seit v1.2.8.0

Diese Veröffentlichung bündelt die Änderungen aus v1.2.8.1, v1.2.8.2, v1.2.8.3 und v1.2.9.0. Die internen Zwischenstände sind keine zusätzlichen öffentlichen Releases.

## Einstellungen, Themes und Vorschau

- **Unified Settings:** sechs Hauptbereiche, Standard- und Expertenmodus, verbesserte Suche und Navigation sowie ein gemeinsamer, theme-unabhängiger Live-Bereich für Layout, Panels, Themes, Windows-Integration, Presets und Connect.
- **Zonen und Raster:** Zonen lassen sich mit D-Pad, Schrittweiten sowie Pixel- und Rasterwerten präzise einstellen. Der Live-Bereich zeigt Objektmaße, Zoom und Geometrieunterschiede.
- **Theme Studio:** gemeinsame Bibliothek für Standard- und eigene Themes, Favoriten, Vorher/Nachher-Vergleich, sicherer Entwurfs- und Speichervorgang sowie getrennte Theme-Speicherung und Export.
- **Mehr Gestaltung:** 22 überarbeitete Standard-Themes, 18 Hintergrundmuster, neun Panelrahmen, sieben HUD-Layouts, vier Scrollleistenstile, Dockrahmen-Auswahl und visuelle Schriftlisten mit Fallback-Hinweisen. Eigene Themes bleiben bearbeitbar; integrierte Themes werden geschützt.
- **Vorschau:** optionale Live-Desktopvorschau für Theme-Entwürfe aktualisiert nur die eDEX-Vorschau und verändert nicht die Windows-Registry. Die aktive Auswahl bleibt mit dem Theme aus dem Start-Preset synchronisiert.
- **Windows-Design:** verbesserte Windows-11-Akzentfarbensynchronisierung und eine optionale Windhawk-Farbbrücke für unterstützte Taskleisten-, Start- und Explorer-Elemente. Die Brücke nutzt vorhandene Mods und prüft beim Zurücksetzen auf Konflikte; gleichzeitige externe Mod-Änderungen können dennoch kollidieren. Windhawk-Mods werden nicht automatisch installiert; die Integration verlangt Zustimmung.
- **Versionen und Fenster:** Panel- und Komponenten-Versionen werden in den jeweiligen Setup-Ansichten angezeigt. Eingebettete Windows-Fenster bleiben interaktiv, folgen den Dock-Grenzen und bieten Fokus-, Schließen- und Freigabesteuerung.

## Panels, Arbeitsfläche und Bedienung

- **Live Grid:** neue Panels werden im Platzierungsmodus angelegt. Freie Flächen werden hervorgehoben, die gewünschte Position kann angeklickt werden; automatische Platzierung und Abbrechen bleiben verfügbar. Für Panels aus der Randzone gibt es eine temporäre Fokusansicht in der Skalierzone, die beim Schließen die ursprüngliche Position wiederherstellt.
- **Panel-Setup:** einheitliche Seitenleiste, scrollbarer Einstellungsbereich und Live-Vorschau. Entwürfe zeigen Name, Symbol, Hintergrund und Schrift; die Uhr zeigt echte Zeit und ihre ausgewählten Darstellungsoptionen. Änderungen werden erst nach „Speichern“ angewendet.
- **Container-Auswahl:** eingebettete Windows-Fenster verdecken den Dialog nicht mehr. „Speichern und schließen“ zeigt den Speicherstatus und bietet bei Fehlern einen erneuten Versuch.
- **Drei-Punkte-Menüs:** Aktionen sind konsistent gruppiert, lange Listen bleiben begrenzt und scrollbar; das separate Snap-Grid bleibt erhalten.
- **Dialoge und Hinweise:** Bestätigungen, Eingaben und Meldungen verwenden konsistente BOCKIS-HUD-Dialoge mit Tastaturbedienung. Panel-Hinweise sind lesbar und umbrechen innerhalb des Fensters.
- **Touren und Hilfe:** zentrale Hilfeseite mit Wiederholungs- und Startoptionen, gezielten Einstellungen-Verknüpfungen, Tastaturfokus, Zurück-Navigation und interaktiven Panel-Vorschauen.
- **Mehrmonitorbetrieb:** Panel-Transfers haben Zielbestätigung, Abbruchbehandlung und Rollback, wenn das Speichern auf einer Seite fehlschlägt.

## Updates, Windows-Integration und Zuverlässigkeit

- **Updateprüfung und Installation:** neuere GitHub-Releases werden angezeigt. Der Installer wird nur über den passenden Release-Eintrag geladen und Größe sowie SHA-256 werden geprüft. Nach dem Update kann das aktuelle Layout behalten, BOCKIS Standard oder ein eigenes Preset gewählt oder die Entscheidung verschoben werden.
- **Dateien und Organizer:** Importe überschreiben keine vorhandenen Dateien; unterbrochene Dateioperationen lassen sich wiederherstellen und Undo-Verläufe bleiben erhalten. Der Windows-Ordnerimport bricht nicht mehr mit `EEXIST` ab und bereinigt fehlgeschlagene Teilkopien.
- **Einstellungen und Kalender:** atomare Speicherung, Sicherungen und Validierung schützen vor Datenverlust. Beschädigte Daten werden erhalten und gemeldet, statt still ersetzt zu werden; unveränderte Einstellungen lösen keine unnötigen Schreib- oder Neuaufbauvorgänge aus.
- **Windows-Wiederherstellung:** Wallpaper und Desktopsymbole können nach einem abrupten Beenden beim nächsten Login wiederhergestellt werden. Windows-Theme-Änderungen verwenden gesicherte Transaktionen; Registry-Prüfung und sichtbare Windows-Wirkung werden getrennt ausgewiesen.
- **Stabilität:** koordinierter Shutdown für Terminals und Hintergrundprozesse, zuverlässigere DPI-/Monitorwechsel sowie begrenzte Caches, Protokolle, Vorschauen und Updateantworten.
- **Installation:** Windows-x64-Installer mit optionalen Komponenten. Windhawk erfordert separate Zustimmung. Der Installer ist nicht signiert; Windows kann deshalb eine Sicherheitswarnung anzeigen. `latest.yml` und `SHA256SUMS.txt` sind beigefügt.

## Touch Portal Connect v16

- Die Aktion **Aktives BOCKIS-Panel auswählen** listet Panel-Arten aus den gespeicherten Layouts aller Displays auf und liefert Auswahl-, Status- und Anzahl-States. Die Auswahl ist global; sie erstellt, verschiebt oder rendert keine einzelnen Panels und unterscheidet gleichartige Panel-Instanzen nicht.
- **Live Gauges** ergänzt 21 eigene 256 × 256-PNG-States für CPU/GPU-Auslastung, Temperatur, Takt, Leistung und Lüfter, Board-Temperatur, RAM/VRAM und Netzwerk. Fehlende Werte erscheinen als `N/V`; bestehende Text-States bleiben erhalten.
- Voraussetzungen für grafische States: Touch Portal Desktop 4.3+, Node.js 22+ auf demselben PC und Touch Portal Pro. Das Plugin v16 muss separat importiert werden.

## Bootscreen und Versionskompatibilität

Die installierte App-Version wird dynamisch im Bootscreen und im Abschlussbild angezeigt. Die npm-Version lautet `1.2.9`; Windows-Anzeige, Installer und GitHub-Tag verwenden `1.2.9.0` (`v1.2.9.0`). Ältere Installationen wie v1.2.8.0 bis v1.2.8.3 können das Update finden. Interne Testbuilds `1.2.9.0` haben dieselbe Versionsnummer und erhalten keine Update-Meldung; höhere Builds `1.2.10.0` bis `1.2.19.0` werden nicht automatisch zurückgestuft. Vor einer manuellen Installation über einen gleich hohen oder höheren Build die Konfiguration sichern.

Der Windows-x64-Release-Workflow, der Installer-Build und die Paketprüfung sind erfolgreich durchgelaufen. Der vollständige technische Verlauf einschließlich weiterer Fehlerbehebungen steht im [CHANGELOG](https://github.com/ReXx09/Bockis-eDEX_Desktop_UI/blob/v1.2.9.0/CHANGELOG.md).

---

# Vorherige Version: Bockis-eDEX Desktop UI v1.2.8.3 – Konsistente Panel-Menüs

## Was ist neu?

- Drei-Punkte-Menüs zeigen häufige Aktionen direkt. Anordnungsoptionen, Größen, Monitorwechsel und Panel-spezifische Aktionen sind thematisch gruppiert und bei Bedarf aufklappbar.
- Die Menüs haben ein gemeinsames, begrenztes Layout mit Scrollen bei langen Listen. Das separate Snap-Grid für die schnelle Fensteranordnung bleibt erhalten.

## Versionshinweis

Die Windows-, Anzeige- und Installer-Versionen lauten v1.2.8.3; die npm-Paketmetadaten verwenden `1.2.8+3`. Interne Testbuilds 1.2.9.0 bis 1.2.19.0 haben weiterhin höhere Versionsnummern und werden durch das Update-System nicht automatisch auf diese Version zurückgestuft.

---

# Vorherige Version: Bockis-eDEX Desktop UI v1.2.8.2 – Unified Settings 4.9.10

Dieses Release bündelt die Entwicklung seit v1.2.8.1. Herausgeber: ReXx09.

## Was ist neu?

- Aufgeräumte Settings mit sechs Hauptkategorien, Standard- und Expertenmodus sowie einer zentralen gelb umrahmten Live-Vorschau für Layout, Theme, Windows-Design, Presets und Connect.
- Skalier- und Randzonen mit Pixelwerten, Plus/Minus, D-Pad und interaktiver Geometrievorschau.
- 22 überarbeitete Standard-Themes, 18 Hintergrundmuster und visuelle Auswahl für Dock, Panelrahmen, HUD, Scrollleisten und Schriftarten. Unverbindliche Hover-Vorschau ohne Speichern.
- Update-Dialog mit Auswahl der aktuellen Konfiguration, des geschützten Standard-Presets oder eines eigenen Presets sowie Update-Tourguide. Eigene Presets und Themes bleiben erhalten.
- Verbesserter Schutz von Dateien, Kalender und Settings; Wiederherstellung unterbrochener Dateioperationen, stabilere Terminal-/Monitor- und Hintergrundprozesse.
- Windows-Installer-Hotfix und Diagnose der Installationsgröße (`npm run size:report`).

## Installation und bekannte Einschränkungen

Upgrade von v1.2.8.1: Versionsprüfung erkennt v1.2.8.2 als neuer. Interne Testbuilds 1.2.9.0 bis 1.2.19.0 haben hingegen höhere Versionsnummern und werden nicht automatisch auf dieses Release aktualisiert. Vor einer manuellen Installation über einen solchen Build Konfiguration sichern; der Update-Tourguide wird dabei nicht automatisch als Upgrade ausgelöst.

Dieses Archiv enthält den Quellcode, keinen fertig gebauten oder signierten Installer. Native Windows-Abnahme, Online-Abhängigkeitsprüfung und Build stehen noch aus; die fehlenden Core-Fonts und Lizenzen müssen wie bisher bezogen werden. Weitere technische Grenzen stehen im Changelog und den Entwicklungsberichten.

---

## Historische interne Entwicklungsnotizen

# Interner Entwicklungsstand v1.2.19.0 – Visual Theme Studio

Unified Settings 4.9.10: visuelle Kacheln für Rahmen, HUD und Scrollleisten sowie typografische Dropdowns. Keine zusätzlichen Vorschaufenster. Siehe [Visual Theme Studio 4.9.10](docs/development-reports/audits-and-releases/BOCKIS-DESIGN-UND-ONBOARDING-4.9.md#visual-theme-studio-4910). Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.18.0 – Standard Theme Refresh

Unified Settings 4.9.9: 22 überarbeitete Standard-Themes, individuelle Akzent- und Textfarben, verschiedene Schriftkombinationen, Panelrahmen, HUD-Layouts und Scrollleisten. Benutzer-Themes und Hintergrund-Einstellungen bleiben erhalten. Siehe [Standard Themes 4.9.9](docs/development-reports/audits-and-releases/BOCKIS-DESIGN-UND-ONBOARDING-4.9.md#standard-themes-499). Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.17.0 – Visual Background Studio

Unified Settings 4.9.8: 18 statische Hintergrunddesigns, ausklappbare Kachelauswahl mit unverbindlicher Hover-Vorschau, visuelle Dock-Rahmen-Auswahl, gemeinsamer Muster-Renderer für Windows-BMP und Design-Vorschau, aktualisierte Update-Tour. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.8-Visual-Background-Report.md`. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.16.0 – Visual Focus Polish

Unified Settings 4.9.7: Größere gelbe Überschrift und feiner theme-unabhängiger Rahmen der zentralen Live-Vorschau. Keine neuen Menüs. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.15.0 – Update Onboarding

Unified Settings 4.9.6: Versionsabhängiger Update-Start, geschütztes Standard-Preset, Auswahl bestehender Presets und Update-Tourguide. Siehe [Onboarding 4.9.6](docs/development-reports/audits-and-releases/BOCKIS-DESIGN-UND-ONBOARDING-4.9.md#onboarding-496). Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.14.0 – Herausgeberwechsel und Größenanalyse

Herausgeber ReXx09; `npm run size:report` analysiert die Installation ohne Änderungen. Originale Urheberhinweise bleiben erhalten. Siehe [Herausgeber und Installationsgröße 4.9.5](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#herausgeber-495).

---

# Interner Entwicklungsstand v1.2.14.0 – RC4 Windows Installer Hotfix

Unified Settings 4.9.5: Windows-kompatible Datei-Vorschauprüfung; siehe [Windows-Dateivorschau 4.9.5](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#windows-dateivorschau-495). Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.14.0 – Core Architecture / RC4

Atomare gemeinsame Speicherung von Settings, Layout und Leistungsprofil, Konfliktprüfung und begrenzte Log-Verarbeitung. Siehe [Core Architecture 4.9.5](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#core-architecture-495).

---

# Interner Entwicklungsstand v1.2.13.0 – Core Cleanup & Security / Source RC3

Unified Settings 4.9.4: Pfad-, IPC-, Datei- und Update-Härtung; keine neue Settings-Oberfläche. Details in [Core Security 4.9.4](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#core-security-494). Kein fertig gebauter oder signierter Windows-Installer in diesem Quellarchiv.

---

# Interner Entwicklungsstand v1.2.12.0 – RC2

Begrenzte Caches, Terminal-Ressourcen und korrigierte Monitor-/DPI-Ereignisse. Siehe [RC2 4.9.3](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#rc2-493).

---

# Interner Entwicklungsstand v1.2.11.0 – Source Release Candidate 1

Unified Settings 4.9.2: Laufzeit- und Shutdown-Stabilisierung ohne neue Settings-Bedienelemente. Details und Abnahmegrenzen in [RC1 4.9.2](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#rc1-492). Kein fertig gebauter oder signierter Windows-Installer in diesem Quellarchiv.

---

# Interner Entwicklungsstand v1.2.10.0 – Reliability Hotfix

Unified Settings 4.9.1: keine neue Settings-Oberfläche. Verbesserungen bei
Datei-Umbenennung, Ordnererstellung, Selbstimport, Standardwerten und Prüfung
von Update-Metadaten. Details und verbleibende Build-Blocker in
[Reliability 4.9.1](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#reliability-491). Kein fertig gebauter oder signierter
Windows-Installer in diesem Quellarchiv.

---

# Interner Entwicklungsstand v1.2.9.0 – Stability & Reliability

Datei- und Kalender-Datenintegrität, Wiederherstellung, Validierung und zentrale Connect-Vorschau. Siehe [Stabilisierung 4.9](docs/development-reports/audits-and-releases/BOCKIS-STABILITAETSARCHIV-4.8-4.9.5.md#stabilisierung-49).

---

# Interne Meilensteine 4.0–4.8 (1.2.8.1)

Konsolidierung, Live-Fokus, D-Pad, zentrale Vorschau, eDEX-Oberfläche, Pixelsteuerung, Control Center, Objektinspektor und Clean Settings mit sechs Hauptkategorien. Die einzelnen Schritte stehen im Changelog und in den verlinkten Entwicklungsberichten.

---

Historische Release-Notizen (Stand 1.2.7.6):

# Bockis-eDEX Desktop UI v1.2.7.6

## Überblick

Der Patchstand 1.2.7.6 ergänzt das theme-konforme Hardware-Dashboard mit
CPU/GPU-Rundanzeigen, RAM/VRAM, Laufwerksbelegung, Netzwerk und Lüftern.
Kleine Panels wechseln automatisch in eine gestapelte Ansicht; fehlende Werte
werden als nicht verfügbar angezeigt. Die Startprüfung verwendet jetzt die
volle Arbeitsfläche, damit unten gespeicherte Task-Panels nicht nach oben
verschoben werden.

Die Sensoranbindung aus 1.2.7.5 über LibreHardwareMonitor und PawnIO bleibt
enthalten. Der Installer prüft, ob PawnIO vorhanden ist, und bietet bei Bedarf
die offizielle Downloadseite an; der Treiber wird nicht automatisch installiert.

Version 1.2.7 erweitert Bockis-eDEX Desktop UI um eine interaktivere
Arbeitsumgebung, verbesserte Mehrmonitor- und Rasterunterstützung, zusätzliche
Datei- und Terminalfunktionen sowie ein integriertes Theme Studio.

Die Version enthält alle Funktionen aus v1.2.6 und führt diese Änderungen
weiter:

- v1.2.6: Datei-Navigation, Suche, Vorschau, Dateieigenschaften,
  Kontextmenüaktionen und Drag-and-drop.
- v1.2.7: SSH-Terminals, CPU-Rail-Interaktion, Favoriten, Rasterkorrekturen,
  Theme Studio und Updateprüfung.

## Neue Funktionen

### Theme Studio

- Theme Studio direkt in den Einstellungen.
- Dasselbe Studio kann in einem eigenen Fenster geöffnet werden.
- Farbpalette mit Farbwähler und Hex-Eingabefeldern.
- Eigene Themes können erstellt, geladen, gespeichert und gelöscht werden.
- Integrierte Themes bleiben schreibgeschützt.
- Überschriebene oder gelöschte eigene Themes werden automatisch gesichert.
- Live-Vorschau auf den geöffneten eDEX-Monitoren.
- Preview-Reset stellt das aktive Theme wieder her.
- Theme-Aktivierung über den Editor.
- Modulare Windows-Synchronisierung mit unabhängig schaltbarer Akzentfarbe,
  Hell-/Dunkelmodus, Taskleisten- und Fensteroptionen sowie Transparenz.
- Jede Anpassung kann einzeln getestet und aus ihrem gesicherten Originalwert
  wiederhergestellt werden.
- Theme Studio 2.0 mit Bereichen für eDEX-Design, Windows, Desktop und Profile.
- Theme-Paket-Import/-Export, Vorher-Nachher-Vergleich, Backups und Änderungsprotokoll.
- Desktop-Wallpaper pro Monitor, Raster-/Verlaufsstil sowie Icon- und Cursor-Presets.
- Bewahrung zusätzlicher Theme-Eigenschaften beim Bearbeiten; Windows-`.theme`-Import ohne Änderungen an Windows.
- Dauerhaftes Registry-Transaktionsjournal mit Startprüfung, Recovery-Status und manueller Wiederherstellung.
- Taskleisten-Größe als experimentelle Windows-Option gekennzeichnet.
- BOCKIS Windows Style Integration 1.0 mit bestätigungspflichtigem Windhawk-Setup, Runtime-Erkennung und Links zu den Pilot-Mods; Mod-Einstellungen bleiben in Windhawk manuell.

### Version und Updates

- Anzeige der installierten Anwendungsversion in den Einstellungen.
- Updateprüfung über GitHub-Releases.
- Prüfung beim Start.
- Manuelle Prüfung über **Einstellungen → Jetzt prüfen**.
- Periodische Prüfung alle sechs Stunden.
- Benachrichtigung, wenn eine neuere Release-Version verfügbar ist.
- Versionsvergleich mit Schutz gegen ungültige Release-Tags.
- Netzwerkfehler und Zeitüberschreitungen werden sichtbar gemeldet.

Die aktuelle Updatefunktion informiert zunächst nur über verfügbare Releases.
Ein automatischer Download und eine Installation sind nicht aktiviert.

### SSH und Terminal

- OpenSSH-Sitzungen direkt in Terminal-Panes.
- SSH-Modus zusätzlich zum normalen SHELL-Modus.
- Gespeicherte SSH-Profile mit Host, Benutzer, Port und optionaler
  Identitätsdatei.
- Remote-Dateibrowser für SSH-Sitzungen.
- Bis zu vier unabhängig verwaltete Terminal-Panes im 2×2-Raster.
- Geordnete Bereinigung aktiver ConPTY-, PowerShell- und SSH-Sitzungen beim
  Beenden.

### Desktop und Datei-Management

- Ordner, Dateien und Programme können als Favoriten markiert werden.
- Favoritenfilter in der Desktop-Ansicht.
- Favoritenstatus wird pro Display-Layout gespeichert.
- Favoriten funktionieren auch für Programmverknüpfungen und virtuelle
  Programm-Einträge.
- Laufwerke, „Dieser PC“ und Papierkorb bleiben vom Favoritensystem
  ausgeschlossen.
- Verbesserte Tooltips mit Typ, Größe, Änderungsdatum, Kategorie und Pfad.
- Verbesserte Aktivierung von „Dieser PC“ und Papierkorb.
- Zentrale Datei-Tag-Farben werden über IPC an den Renderer geliefert.

## Raster- und Mehrmonitor-Verbesserungen

- Skalierzonen verwenden Rastereinheiten statt Prozentwerte.
- Jeder Einstellungswert entspricht genau einer logischen Rasterzelle.
- Zonenkanten werden auf vollständige Rasterzellen ausgerichtet.
- Rechte und untere Kanten enden zuverlässig auf Rasterlinien.
- Alte Prozentwerte werden beim ersten Start in Rasterwerte migriert.
- Panel-Layouts werden beim Start erneut auf Überschneidungen geprüft.
- Korrigierte Panel-Positionen werden automatisch gespeichert.
- Per-Monitor-Skalierung und Layout-Presets bleiben erhalten.
- Snap-Layout-Berechnung berücksichtigt belegte und angrenzende Rasterzellen.

## CPU-Rail und Systemüberwachung

- Interaktion mit einzelnen CPU-Kernen per Hover und Klick.
- Live-Auslastung pro Kern.
- Lastabhängiges Pulsieren aktiver Kerne.
- CPU-abhängiger Chip-Glow.
- Steuerung von Pause, Geschwindigkeit und Intensität.
- Manueller Refresh.
- Top-Prozesse-Anzeige.
- Temperatur- und Cache-Anzeige, sofern das System entsprechende Werte
  liefert.
- Live-Wellenform und Diagnose-Scanlinie.
- Lichtpunkte entlang der Leiterbahnen.
- Einzelne Effekte können über das Kontextmenü aktiviert oder deaktiviert
  werden.
- CPU-Effekt-Einstellungen werden gespeichert.
- Fehlende Sensorwerte werden neutral als nicht verfügbar angezeigt und nicht
  künstlich simuliert.

## Benutzeroberfläche und Systemintegration

- Verbesserte Menü-Hover-Kontraste im dunklen Theme.
- Verbessertes Boot-Branding mit transparentem WebP-Logo.
- Mehrauflösendes Windows-Anwendungssymbol.
- Anwendungssymbol wird in die gepackte EXE eingebettet.
- Verbesserte Wiederherstellung ausgeblendeter Windows-Desktopsymbole.
- Erkennung und Bereinigung veralteter Zustände ausgeblendeter Symbole.
- Optionale Rainmeter-Konfiguration über Tastatursteuerung.
- GPL-3.0-Lizenzdatei im Repository.
- Laufzeit-Assets sind zentral unter `assets/` organisiert.

## Behobene Probleme

- Panel-Überlappungen nach dem Start mit gespeicherten Layouts.
- Skalierzonen, die beim Wechsel einzelner Werte mehrere Rasterzellen
  übersprangen.
- Skalierzonen, die nicht exakt auf rechten oder unteren Rasterlinien endeten.
- Falsch verkleinerte Weltansicht nach der Umstellung von Prozent- auf
  Rasterwerte.
- Unlesbare Schriftfarbe beim Überfahren bestimmter Menüs.
- Favoritenaktionen, die für Dateien, Ordner und Programmverknüpfungen nicht
  angeboten wurden.
- Live-Theme-Vorschauen, die beim Zurücksetzen das aktive Theme überschreiben
  konnten.

## Speicherung

Eigene Themes werden im Electron-`userData`-Verzeichnis gespeichert:

```text
custom-themes\
custom-themes-backups\
```

Die konkreten Pfade hängen vom Windows-Benutzer und vom Electron-App-Namen ab.
Einstellungen, Layouts, Favoriten und Theme-Änderungen werden weiterhin
persistent gespeichert.

## Bekannte Einschränkungen

- Die Updatefunktion benachrichtigt derzeit nur; Download und Installation
  erfolgen noch nicht automatisch.
- Für Updateprüfungen muss eine GitHub-Release mit einem gültigen Tag wie
  `v1.2.8` vorhanden sein.
- SSH benötigt eine funktionierende lokale Windows-OpenSSH-Installation sowie
  ein funktionierendes natives `node-pty`-Modul.
- SSH-Passwörter und Passphrasen werden nicht von der Anwendung gespeichert.
- Host-Key-Prüfung und `known_hosts` werden durch OpenSSH verwaltet.
- Theme Studio bearbeitet derzeit hauptsächlich die Farbpalette. Zusätzliche
  Theme-Felder wie individuelle Fonts oder Cursor-Einstellungen besitzen noch
  keine eigenen Editoren.
- Windows-Synchronisierung betrifft unterstützte Akzentfarben und den
  Dark-Mode. Windows-Systemdateien werden nicht verändert.
- Rainmeter bleibt optional und ist für die normale eDEX-Oberfläche nicht
  erforderlich.
- Die Systemdesktop-Ansicht wird nur auf dem primären Monitor angezeigt.
- Datei-Vorschauen sind auf unterstützte Dateitypen und Dateien bis 2 MB
  begrenzt.

## Validierung

- JavaScript-Syntaxprüfungen für die geänderten Laufzeitdateien erfolgreich.
- `npm test` erfolgreich:
  - 7 Tests bestanden
  - 0 Tests fehlgeschlagen
- Tests für Theme-Speicherung, Backup-Verhalten, Pfadschutz,
  Farbnormalisierung und Versionsvergleich enthalten.
- `git diff --check` ohne Whitespace-Fehler.
- Windows-x64-NSIS-Build ist für die Version vorgesehen; ein finaler
  Release-Build sollte vor der Veröffentlichung erneut erstellt werden.
