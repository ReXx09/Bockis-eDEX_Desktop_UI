# Bockis-eDEX Desktop UI v1.2.9 – BOCKIS Connect & Bootscreen

## Neuerungen

### Versionsanzeige beim Start

Die installierte App-Version erscheint jetzt dynamisch im Bootscreen und im abschließenden Startbild.

### Touch Portal Connect v16

- Die Aktion **Aktives BOCKIS-Panel auswählen** bietet die Panel-Arten an, die in den gespeicherten Layouts aller Displays aktiv sind. Touch Portal zeigt die Auswahl und ihren Status als States an.
- Die Auswahl ist zunächst ein globaler Touch-Portal-Zustand: Sie erstellt, verschiebt oder rendert keine einzelnen BOCKIS-Panels. Wenn dieselbe Panel-Art mehrfach aktiv ist, unterscheidet die Auswahl diese Instanzen nicht.
- Die Gruppe **Live Gauges** ergänzt 21 eigene 256 × 256-PNG-States für CPU- und GPU-Auslastung, Temperatur, Takt, Leistung und Lüfter, Board-Temperatur, RAM/VRAM sowie Netzwerk-Upload und -Download. Fehlende Messwerte werden als `N/V` angezeigt; vorhandene Text-States bleiben erhalten.
- Grafische Touch-Portal-States benötigen Touch Portal Desktop 4.3+, Node.js 22+ auf demselben PC und das Touch-Portal-Pro-Upgrade. Das Plugin der Version 16 muss separat in Touch Portal importiert werden.

### Zuverlässiger Ordnerimport unter Windows

Ordnerimporte brechen nicht mehr mit `EEXIST` ab, wenn das Ziel für einen Import reserviert wurde. Bei einem fehlgeschlagenen Kopiervorgang werden unvollständige Importdaten bereinigt; vorhandene Zielordner bleiben erhalten.

## Installation und Release-Dateien

- Der Installer ist für Windows x64. `latest.yml` und `SHA256SUMS.txt` sind dem Release beigefügt; die Prüfsumme des Installers kann damit kontrolliert werden.
- Der Installer ist nicht signiert. Windows kann daher eine Sicherheitswarnung anzeigen.
- Eine optionale Windhawk-Integration erfordert eine separate Zustimmung. Der Installer kann ohne Aktivierung dieser Integration verwendet werden.

## Version und Update-Kompatibilität

Die öffentliche npm-Version lautet `1.2.9`; Windows-Anzeige, Installer-Datei und GitHub-Tag verwenden `1.2.9.0` (`v1.2.9.0`). Interne Testbuilds `1.2.9.0` haben dieselbe Versionsnummer und lösen daher keine Update-Meldung aus. Builds von `1.2.10.0` bis `1.2.19.0` sind höher und werden nicht automatisch zurückgestuft. Vor einer manuellen Installation über einen gleich hohen oder höheren Build die Konfiguration sichern.

## Prüfung

Der Windows-x64-Release-Workflow mit Tests, Installer-Build und Paketprüfung ist erfolgreich durchgelaufen.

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

Unified Settings 4.9.10: visuelle Kacheln für Rahmen, HUD und Scrollleisten sowie typografische Dropdowns. Keine zusätzlichen Vorschaufenster. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.10-Visual-Theme-Studio-Report.md`. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.18.0 – Standard Theme Refresh

Unified Settings 4.9.9: 22 überarbeitete Standard-Themes, individuelle Akzent- und Textfarben, verschiedene Schriftkombinationen, Panelrahmen, HUD-Layouts und Scrollleisten. Benutzer-Themes und Hintergrund-Einstellungen bleiben erhalten. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.9-Standard-Theme-Report.md`. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.17.0 – Visual Background Studio

Unified Settings 4.9.8: 18 statische Hintergrunddesigns, ausklappbare Kachelauswahl mit unverbindlicher Hover-Vorschau, visuelle Dock-Rahmen-Auswahl, gemeinsamer Muster-Renderer für Windows-BMP und Design-Vorschau, aktualisierte Update-Tour. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.8-Visual-Background-Report.md`. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.16.0 – Visual Focus Polish

Unified Settings 4.9.7: Größere gelbe Überschrift und feiner theme-unabhängiger Rahmen der zentralen Live-Vorschau. Keine neuen Menüs. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.15.0 – Update Onboarding

Unified Settings 4.9.6: Versionsabhängiger Update-Start, geschütztes Standard-Preset, Auswahl bestehender Presets und Update-Tourguide. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.6-Update-Onboarding-Report.md`. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.14.0 – Herausgeberwechsel und Größenanalyse

Herausgeber ReXx09; `npm run size:report` analysiert die Installation ohne Änderungen. Originale Urheberhinweise bleiben erhalten. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.5-Publisher-Size-Report.md`.

---

# Interner Entwicklungsstand v1.2.14.0 – RC4 Windows Installer Hotfix

Unified Settings 4.9.5: Windows-kompatible Datei-Vorschauprüfung; siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.5-Windows-Preview-Hotfix.md`. Kein fertig gebauter Windows-Installer.

---

# Interner Entwicklungsstand v1.2.14.0 – Core Architecture / RC4

Atomare gemeinsame Speicherung von Settings, Layout und Leistungsprofil, Konfliktprüfung und begrenzte Log-Verarbeitung. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.5-Core-Architecture-Report.md`.

---

# Interner Entwicklungsstand v1.2.13.0 – Core Cleanup & Security / Source RC3

Unified Settings 4.9.4: Pfad-, IPC-, Datei- und Update-Härtung; keine neue Settings-Oberfläche. Details in `docs/development-reports/audits-and-releases/BOCKIS-4.9.4-Core-Security-Report.md`. Kein fertig gebauter oder signierter Windows-Installer in diesem Quellarchiv.

---

# Interner Entwicklungsstand v1.2.12.0 – RC2

Begrenzte Caches, Terminal-Ressourcen und korrigierte Monitor-/DPI-Ereignisse. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9.3-RC2-Report.md`.

---

# Interner Entwicklungsstand v1.2.11.0 – Source Release Candidate 1

Unified Settings 4.9.2: Laufzeit- und Shutdown-Stabilisierung ohne neue Settings-Bedienelemente. Details und Abnahmegrenzen in `docs/development-reports/audits-and-releases/BOCKIS-4.9.2-RC1-Report.md`. Kein fertig gebauter oder signierter Windows-Installer in diesem Quellarchiv.

---

# Interner Entwicklungsstand v1.2.10.0 – Reliability Hotfix

Unified Settings 4.9.1: keine neue Settings-Oberfläche. Verbesserungen bei
Datei-Umbenennung, Ordnererstellung, Selbstimport, Standardwerten und Prüfung
von Update-Metadaten. Details und verbleibende Build-Blocker in
`docs/development-reports/audits-and-releases/BOCKIS-4.9.1-Reliability-Report.md`. Kein fertig gebauter oder signierter
Windows-Installer in diesem Quellarchiv.

---

# Interner Entwicklungsstand v1.2.9.0 – Stability & Reliability

Datei- und Kalender-Datenintegrität, Wiederherstellung, Validierung und zentrale Connect-Vorschau. Siehe `docs/development-reports/audits-and-releases/BOCKIS-4.9-Stability-Report.md`.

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
