# Design und Update-Onboarding in Unified Settings 4.9

Die Abschnitte halten die damaligen Entwicklungs- und Teststände fest. Die Weiterentwicklung der Hintergrundgalerie ist im [Bericht zu Visual Background Studio 4.9.8](BOCKIS-4.9.8-Visual-Background-Report.md) dokumentiert. Die öffentlichen Versionen stehen im [CHANGELOG](../../../CHANGELOG.md).

| Stand | Thema |
| --- | --- |
| [Onboarding 4.9.6](#onboarding-496) | Update-Auswahl und Standard-Preset |
| [Visual Focus 4.9.7](#visual-focus-497) | Visuelle Überarbeitung der Einstellungen |
| [Standard Themes 4.9.9](#standard-themes-499) | Standard-Themes und Designprofile |
| [Visual Theme Studio 4.9.10](#visual-theme-studio-4910) | Kachelauswahl und Schriftvorschau |

## Onboarding 4.9.6

### BOCKIS 1.2.15.0 / Unified Settings 4.9.6 – Update Onboarding

Basis: BOCKIS 1.2.14.0, 4.9.5 ReXx09 Edition inklusive Windows-Dateivorschau-Hotfix. Keine Änderung der Clean-Settings-Kategorien, keine zusätzliche Vorschau.

#### Befund

`lib/settings-store.js` speichert `firstRun.completed` dauerhaft. `src/renderer.js` öffnet den Einrichtungsassistenten nur bei `completed === false` auf dem Hauptmonitor. Die vorherige Version hatte keinen Versionsvergleich für diese Entscheidung; das NSIS-Paket verwendet `deleteAppDataOnUninstall: false`. Updates sollten die Benutzerdaten behalten, lösten aber keinen erneuten Erststart aus. Ein explizit konfiguriertes Start-Preset konnte bereits beim Start die Arbeitskonfiguration ersetzen.

#### Neuer Startablauf

- Neue bzw. noch nicht eingerichtete Profile: ursprünglicher Erststart-Assistent; Version wird registriert, Benutzerentscheidungen bleiben getrennt.
- Bereits eingerichtetes Profil ohne Versionsmarkierung (Migration von 4.9.5) oder höhere Anwendungsversion: nativer Auswahl-Dialog vor dem Start-Preset und vor dem Erstellen der Monitorfenster. `Aktuelle Arbeitskonfiguration behalten` ist vorausgewählt, `BOCKIS Standard` verlangt eine weitere Bestätigung, `Eigenes Preset` zeigt die vorhandenen Presets seitenweise. Ohne Benutzer-Presets wird diese Option nicht angezeigt. Abbrechen/später entscheiden lässt die Auswahl für den nächsten Start offen. In diesem Start wird kein altes automatisches Start-Preset angewendet.
- Bestätigte Auswahl: Sicherung `organizer-settings.before-preset-release-<Version>.json` (pro Version einmalig), dann atomarer Settings-Schreibvorgang mit neuer Version und `tourPending:true`. Bei Schreibfehler bleibt die alte Datei bestehen. Die explizite Auswahl stellt den nächsten Start auf die letzte Arbeitskonfiguration; dies wird im Dialog angekündigt. Ein Benutzer kann später wieder bewusst ein Start-Preset festlegen.
- Normaler Neustart derselben Version bzw. Downgrade: kein neuer Auswahl-Dialog. Nach erfolgreicher Auswahl startet die Update-Tour nur auf dem Hauptmonitor. Abschluss, Überspringen, Escape oder Übergabe an ein Einstellungsmenü bestätigen die Tour für diese Version. Bei einem Abbruch des Prozesses oder fehlgeschlagener Bestätigung bleibt die Tour offen. Die ursprüngliche Einrichtung und Panel-Tour-Einstellungen werden nicht zurückgesetzt. Eine noch offene Tour der höheren Version wird bei einem Downgrade nicht angezeigt.

#### Geschütztes Standard-Preset

`lib/release-onboarding.js` erstellt bei jedem Laden eine unabhängige Arbeitskopie der mitgelieferten `DEFAULTS` (Preset-Scope). Es gibt keinen veränderbaren Standard-Datensatz in der Benutzer-Preset-Liste. Die IPC-Operation `apply-standard` akzeptiert keine mitgelieferten Werte; allgemeine Renderer-Patches können weder die Benutzer-Preset-Liste noch die Versionsmarkierung direkt überschreiben. Unter Verwaltung → Presets steht eine separate Aktion „BOCKIS Standard laden (schreibgeschützt)“. Vor manueller Anwendung werden die bisherige Arbeitskonfiguration gesichert und alle Monitor-Layouts durch das adaptive Standard-Layout ersetzt. Der Layout-Revisionszähler wird erhöht, sodass veraltete Layout-Schreibvorgänge abgewiesen werden. TRON, Standardraster, Standardzonen und Dock-Einstellungen werden geladen. Die vorhandene adaptive Planung ermittelt die Panelanordnung für jeden Monitor. Der Benutzer darf anschließend die Arbeitskopie verändern und als eigenes Preset speichern.

Nicht Teil des Standard-Presets: Benutzer-Presets, Sprachwahl, SSH-Verbindungsprofile, Autostart, Windows-Theme-/Integrationszustand, Leistungsprofile, Favoriten, Sensorzuordnungen und Kalenderdaten. Keine System-Installationsaktionen durch die Auswahl. Die vorhandenen Benutzer-Presets behalten ihren bisherigen Umfang und ihre bisherige Mehrmonitor-Semantik.

#### Tourguide und Release-Pflege

`src/first-run/first-run.js` verwendet den bestehenden Spotlight-Tourguide mit vier Update-Schritten: neuer Versionsstart, geschütztes Standard-Preset, zentrale Settings, Touren und Hilfe. Deutsch, Englisch und traditionelles Chinesisch sind vollständig. Für künftige Releases muss bei jeder Änderung von `displayVersion` auch der Update-Tourinhalt gepflegt werden; die Anwendung kann nicht selbstständig aus beliebigen Quellcodeänderungen neue Erklärungen generieren. Kein Download fremder Update-Inhalte.

#### Prüfung

- `npm test`: 614 bestanden, 0 fehlgeschlagen, 2 übersprungen (616 insgesamt).
- 10 neue Regressionstests für Versionswechsel, Neuinstallation, Erhalt von Benutzer-Presets und Maschinenwerten, Standard-Preset, dialogische Auswahl inklusive Abbruch und Seitenwechsel, atomare Fehlerbehandlung, IPC-Schutz und Tour-Verknüpfung.
- Chromium-Komponententest mit echten Tourguide-JavaScript/CSS und simuliertem IPC: deutscher Update-Titel, Vor/Zurück, vier Schritte, Abschluss, direkter Sprung zu Presets, ursprüngliche Tour und Escape erfolgreich. Kein JS-Laufzeitfehler in diesem Test. Keine vollständige Settings-/Windows-End-to-End-Prüfung in diesem Lauf.
- 1.389 kanonische Übersetzungsschlüssel vollständig; Panel-Tour-Manifest gültig.
- Paket- und Windows-Version konsistent: 1.2.15 / 1.2.15.0; Publisher weiterhin ReXx09.
- Release-Preflight blockiert weiterhin die fünf fehlenden Originalschriftarten und drei Font-Lizenzen im Quellarchiv. Keine Prüfung deaktiviert. Kein kompilierter/signierter Installer geliefert.

#### Native Windows-Abnahme

1. Den bestehenden 4.9.5-Profilordner sichern; ein Benutzer-Preset anlegen und die Arbeitskonfiguration davon unterscheiden.
2. 1.2.15.0 neu bauen (oder den Quellpatch in den bestehenden Projektordner übernehmen) und über die bestehende Installation installieren. Prüfen, ob die Benutzerdaten erhalten bleiben.
3. Beim ersten Start „Behalten“ wählen; Layout bleibt erhalten. Tour beenden, neu starten: keine erneute Auswahl. Mit Kopie des alten Profils erneut „Standard“ bzw. „Eigenes Preset“ und „Später“ testen.
4. Zwei Monitore mit unterschiedlichen Auflösungen prüfen; Standard-Layout wird pro Monitor adaptiv erzeugt, Update-Tour erscheint nur auf dem Hauptmonitor.
5. Prüfen, ob vorhandene Presets unverändert sind und der Standard nicht über Update/Löschen geändert werden kann. Backup-Datei vor der Anwendung überprüfen.
6. Beim nächsten höheren Release mit gepflegtem Tourinhalt muss der Dialog erneut erscheinen.

Sicherungen enthalten die bisherige Settings-Datei einschließlich privater Konfigurationen. Sie bleiben im lokalen Benutzerprofil. Vor einer manuellen Wiederherstellung BOCKIS beenden und zuerst den aktuellen Zustand sichern; keine Sicherungen öffentlich teilen.

## Visual Focus 4.9.7

### BOCKIS 4.9.7 – Visual Focus Polish

Basis: 1.2.15.0 / Settings 4.9.6 Update Onboarding. Neue Version: 1.2.16.0 (npm 1.2.16). Herausgeber ReXx09 bleibt erhalten.

#### Änderungen
- `src/organizer.css`: ausschließlich der zentrale Vorschaucontainer erhält einen 1 px starken, theme-unabhängigen Amber-Rahmen (#f2cb62), eine dezente innere Leuchtkante und eine gelbe Überschrift mit 1.17 rem (mindestens 16 px). Der dunkle Vorschaukopf sorgt für Lesbarkeit. Status und Performance verwenden einen gedämpften Rahmen (#a38a48). Keine zusätzlichen Animationen.
- Alle inneren SVG-, Zonen-, Raster-, Fokus- und Konfliktfarben sowie Bedienfunktionen bleiben unverändert. Kein zweiter Vorschaucontainer, keine Einstellungsoptionen hinzugefügt.
- Der vorhandene Update-Tourguide erläutert die neue Kennzeichnung in Deutsch, Englisch und traditionellem Chinesisch. Versionsmetadaten und Release-Notizen synchronisiert.

#### Prüfung
- `npm test`: 618 Tests, 616 bestanden, 0 fehlgeschlagen, 2 übersprungen (einschließlich i18n- und Panel-Tour-Prüfung); zwei neue Regressionstests.
- Chromium: tatsächliches Modul `settings-layout-preview.js` und `organizer.css` in einer isolierten Settings-Testumgebung mit simulierten Monitor- und Theme-Daten. Alle sieben Vorschau-Modi, drei wechselnde Theme-Akzentfarben, 1435×753 und 1024×768, Standard-/Expertenmodus, Großansicht und unveränderte Zonen-/Konfliktfarben geprüft. Keine JS-Laufzeitfehler.
- Der Screenshot zeigt diese Testumgebung, keine native Windows-Installation.
- Native Electron-/Windows-Prüfung und Installer-Build nicht durchgeführt. Das vollständige Archiv übernimmt die bereits bestehenden Build-Voraussetzungen (fehlende Core-Fonts und Lizenzen gegebenenfalls über `npm run fonts:core` wiederherstellen). Der Patch ist für den Stand 1.2.15.0 / 4.9.6 vorgesehen und enthält keine Benutzerdaten.

## Standard Themes 4.9.9

### BOCKIS 4.9.9 – Standard Theme Refresh

Anwendung 1.2.18.0 / Unified Settings 4.9.9 · Herausgeber ReXx09

#### Umfang

Basis: BOCKIS 1.2.17.0 / Settings 4.9.8 (Visual Background Studio). Alle 22 bestehenden eingebauten Themes wurden in `assets/themes/` überarbeitet. Keine neuen Theme-IDs und keine Änderungen an gespeicherten Nutzer-Themes, Presets, Monitorlayouts oder Hintergrund-Einstellungen. Ein Benutzer, der bereits ein eingebautes Theme nutzt, sieht mit der neuen Version das überarbeitete Design unter demselben Namen. Die historischen `injectCSS`-Einträge und vorhandenen ANSI-Farbfelder bleiben erhalten, abgesehen von den neu definierten Warn-/Hinweisfarben. TRON behält seinen bekannten Basisakzent. Interstellar bleibt hell.

Alle Profile definieren Haupt-, Überschriften-, Sekundär- und Button-Textfarbe, Hintergrund und Oberfläche, Akzent, Warn-/Hinweisfarbe, Panel-Schrift, Terminal-Schrift und Cursor, Außenrahmen, HUD-Innenlayout, Markierungsdichte, Trennlinien, Scrollleistenform und Farbe. Die vier Hauptschriftfamilien sind Rajdhani, Share Tech Mono, Segoe UI und Consolas; die ersten beiden gehören zum bestehenden Basis-Fontpaket. Für die bisherigen Fira-Code- und Cascadia-Mono-Auswahlen gilt weiterhin ein Fallback, falls die Schrift auf dem System fehlt. Keine neue verpflichtende Schriftdatei, kein neuer npm-Paketbedarf. Optional installierte Schriften sind weiterhin über das Theme Studio verfügbar. Die tatsächliche Schrift-Darstellung hängt vom Windows-System und dem vorhandenen Fontpaket ab; die Linux-Komponentenprüfung kann diese nicht garantieren.

#### Designprofile

Die Hintergrundempfehlungen sind bewusst nur Empfehlungen, keine automatischen Änderungen an den gespeicherten Hintergrundwerten.

| Theme | Akzent | UI / Terminal | Rahmen / HUD | Empfohlener Hintergrund |
|---|---|---|---|---|
| apollo-notype | `#bbc9df` | Segoe UI / Cascadia Mono | rounded / hud-divider | Dot Matrix |
| apollo | `#d4dce6` | Segoe UI / Consolas | minimal / standard | Solid |
| blade | `#ff8752` | Rajdhani / Share Tech Mono | chamfer / instrument | Cyber Grid |
| chalkboard-ligatures | `#c7a6fa` | Segoe UI / Fira Code | glass / terminal-divider | Accent Gradient |
| chalkboard-notype | `#a1dac5` | Segoe UI / Consolas | minimal / standard | Solid |
| chalkboard | `#f2d795` | Segoe UI / Consolas | rounded / standard | Dot Matrix |
| cyborg-focus | `#a9ee70` | Consolas / Consolas | minimal / terminal-divider | Data Network |
| cyborg | `#35e1ca` | Rajdhani / Share Tech Mono | brackets / tactical-grid | Circuit Board |
| fluorescent | `#d9fa41` | Rajdhani / Share Tech Mono | glow / scale-ruler | Hex Field |
| interstellar | `#0065a3` | Segoe UI / Consolas | rounded / instrument | Blueprint |
| matrix | `#40dd65` | Share Tech Mono / Share Tech Mono | heavy / terminal-divider | Scanlines |
| navy-disrupted | `#a1b6ff` | Consolas / Consolas | double / tactical-grid | Triangular Mesh |
| navy-notype | `#68d2eb` | Segoe UI / Consolas | rounded / hud-divider | Digital Wave |
| navy | `#64aaff` | Rajdhani / Consolas | square / instrument | Blueprint |
| nord | `#88c0d0` | Segoe UI / Consolas | rounded / standard | Digital Wave |
| red | `#ff536e` | Rajdhani / Consolas | double / tactical-grid | Diagonal Lines |
| tron-colorfilter | `#a9a0ff` | Rajdhani / Share Tech Mono | glass / scale-ruler | Energy Core |
| tron-disrupted | `#5dc8f6` | Consolas / Consolas | chamfer / tactical-grid | Triangular Mesh |
| tron-fulltype | `#70f0d7` | Share Tech Mono / Share Tech Mono | heavy / terminal-divider | Scanlines |
| tron-notype | `#9ac9eb` | Segoe UI / Consolas | minimal / standard | Solid |
| tron-typeleft | `#ffb35b` | Share Tech Mono / Share Tech Mono | brackets / instrument | Circuit Board |
| tron | `#aacfd1` | Rajdhani / Share Tech Mono | square / hud-divider | Original Grid |

#### Bedienung und Integrationsdetails

- Bestehende Theme-Bibliothek unter Design verwenden. Kein neues Menü oder eigenes Vorschaufenster.
- Theme Studio: Auswahlmöglichkeiten für Share Tech Mono als UI-Schrift und Fira Code als Terminal-Schrift ergänzt, damit vorhandene Profile korrekt auswählbar bleiben. Die vorhandene Speichern-/Aktivieren-Logik bleibt unverändert. Eingebaute Themes können nicht über das Theme Studio überschrieben oder gelöscht werden; als Benutzer-Theme speichern ist weiterhin möglich.
- Hell/Dunkel-Wechsel: Kennzeichnung des aktuellen Oberflächentyps für lesbare Navigation bei Interstellar. Gelber Vorschaukopf und Rahmen bleiben erhalten; die dunkle Kopfzeile erhält weiterhin helle Beschriftungen.
- Update-Tour in DE/EN/zh-Hant erklärt die 22 überarbeiteten Themes und führt zur vorhandenen Theme-Bibliothek. Versionsmetadaten konsistent auf 1.2.18.0 / 4.9.9 aktualisiert.
- Keine zusätzliche Hintergrundanimation, kein neues Sensorintervall, kein automatisches Windows-Styling und keine neue Abhängigkeit eingeführt. Bestehende Windows-Synchronisierungsfunktionen sind unverändert.

#### Prüfung

- `npm test`: 630 Tests, 628 bestanden, 0 fehlgeschlagen, 2 übersprungen (6 neue Regressionstests).
- Alle 22 Theme-Dateien normalisieren sich verlustfrei; 22 unterschiedliche Akzente. Kontrastprüfung: Text-, Überschriften-, Sekundär-, Button-, Warn- und Hinweisfarben mindestens 4,5:1 auf beiden definierten Theme-Flächen, Akzent mindestens 3:1. Dies ist eine Prüfung der Grundfarben, keine vollständige WCAG-Abnahme aller UI-Zustände oder überlagerter/transparent dargestellter Elemente.
- Schutz eingebauter Themes, Benutzer-Theme-Speicherung, Auswahl der Schriftoptionen und reale Renderer-Farbvariablen getestet.
- `scripts/test-theme-refresh-browser.py`: Alle 22 Themes über die vorhandene Bibliothek geladen, tatsächliche Theme-Studio-Vorschauwerte, Rahmen, Schriften, HUD und Scrollleisten kontrolliert. Ein zentraler gelber Vorschaucontainer, keine persistierten Entwurfsänderungen, heller/dunkler Renderer-Wechsel, keine Browser-Laufzeitfehler. Grafische Gesamtübersicht separat aus diesem Komponenten-Test erzeugt; Font-Fallbacks sind möglich.
- `test/manual/settings-clean48-smoke.py`: Standard-/Expertenmodus, Navigation, Zonen und Design bestanden.
- `scripts/test-visual-background-browser.py`: 18 Hintergrundbilder, Hover, Rückkehr zum Entwurf, Tastatur, gespeicherter Vergleich, Dock-Formen und Kompaktansicht bestanden.
- `npm run release:preflight`: blockiert weiterhin korrekt, weil fünf Core-Fontdateien und drei Fontlizenzen im Quellarchiv fehlen. Der native Windows-Installer und die Windows-/Electron-Font-/Layout-Abnahme wurden nicht ausgeführt. Vor dem Windows-Build die vorhandenen Fonts im Projektordner behalten oder über das bestehende Build-Skript beziehen.

#### Installation

Vollständiges Quellprojekt oder den Patch über den exakten Stand 4.9.8 (1.2.17.0) entpacken; vorhandene Dateien ersetzen lassen. `Build-BOCKIS.bat` starten. Einmalige Update-Preset-Auswahl und Tour wie bisher. Benutzerkonfiguration nicht ungefragt zurücksetzen. Die neue Version ersetzt die mitgelieferten Designs, nicht die benutzereigenen Theme-Dateien. Die alte 4.9.8 bleibt als separate Quellbasis verfügbar.

## Visual Theme Studio 4.9.10

### BOCKIS 1.2.19.0 / Unified Settings 4.9.10 – Visual Theme Studio

Basis: 1.2.18.0 / 4.9.9 Standard Theme Refresh. Neue Versionsnummer, weil 4.9.9 bereits vergeben ist. Herausgeber ReXx09. Alle 22 Standard-Themes bleiben unverändert und schreibgeschützt.

#### Umsetzung
- Gemeinsame Komponente `src/renderer/settings-design-picker.js` für bisherige Hintergrund- und Dock-Auswahl sowie fünf Theme-Studio-Felder.
- 9 Panel-Rahmen, 7 HUD-Innenlayouts (einschließlich Auto-Profil) und 4 Scrollleistenstile. Die statischen Miniaturen verwenden die Studio-Rahmen- und HUD-CSS-Regeln bzw. dieselben Scrollleistenvariablen. Sie folgen den Entwurfsfarben; Auto wird anhand des CPU-Musterpanels dargestellt.
- Panel- und Terminal-Schrift: ausklappbare, scrollbare Liste mit Schriftname und Aa 0123 in der jeweiligen Schriftfamilie. Bei nicht verfügbaren Schriften greifen die bestehenden Ersatzschriften; ein Hinweis erklärt dies. Eigene Fontnamen aus Theme-Dateien werden weiterhin berücksichtigt.
- Jeweils nur eine Auswahl geöffnet. Schriftenliste schließt nach Auswahl, Escape oder Klick außerhalb; Pfeiltasten, Home/End und Enter verfügbar. Kacheln unterstützen Tab, Enter, Escape sowie reduzierten Bewegungsmodus.
- Hover nach 300 ms verwendet eine separate Vorschaukopie. Kein Ändern der eigentlichen Select-Werte, des Theme-Entwurfs, des Änderungsstatus oder des Desktop-IPC. Verlassen, Einklappen und Navigation stellen den Entwurf wieder her. Ein bestehender Vorher/Nachher-Vergleich wird nicht durch Hover verändert.
- Der Klick nutzt weiterhin die bestehende Change-Verarbeitung. Speichern und Aktivieren bleiben explizite Aktionen. Keine neue Vorschauinstanz, keine neuen Abhängigkeiten oder Bilddateien.
- Update-Tour in DE/EN/zh-Hant angepasst, Version und Lockfile konsistent.

#### Verifikation in der Linux-Testumgebung
- `npm test`: 633 bestanden, 0 fehlgeschlagen, 2 übersprungen (635 gesamt). Fünf neue Node-Regressionstests; bestehende Tests für die neue Preview-Variable und DOM-Testattrappe angepasst.
- i18n: 1411 kanonische Schlüssel vollständig; Panel-Tour-Prüfung bestanden.
- `scripts/test-visual-theme-studio-browser.py`: echte Settings-/Studio-Komponenten in Chromium, simulierte IPC. 9/7/4 Kacheln, sichtbare Miniaturhöhe, Hover ohne Dirty/IPC, Restore, Tastatur, Schrift-CSS, dynamische eigene Fontoption, Menüwechsel, 1024x768, ein Amber-Vorschaucontainer.
- `scripts/test-theme-refresh-browser.py`: alle 22 Standard-Themes erneut geladen; Hell-/Dunkelwechsel und zentrale Vorschau bestanden.
- `scripts/test-visual-background-browser.py`: 18 Hintergründe, Dock, Hover, gespeicherter Vergleich und kompakte Darstellung bestanden.
- `npm run release:preflight`: blockiert weiterhin korrekt wegen fünf fehlender Core-Fonts und drei Lizenzdateien. Keine neue Fontpflicht, kein Umgehen der Prüfung. Die Screenshots nutzen verfügbare Ersatzschriften; tatsächliches Schriftbild unter Windows hängt von den installierten Fonts ab.
- Native Windows-/Electron-Abnahme, Installer-Build und Online-Abhängigkeitsprüfung nicht durchgeführt. Keine Windows-Systemeinstellungen verändert.

#### Patch
Auf unveränderter 4.9.9-Basis direkt in den Ordner mit `Build-BOCKIS.bat` entpacken und Dateien ersetzen. Danach den vorhandenen Build-Prozess erneut starten. Bereits vorhandene Fonts, Abhängigkeiten und Nutzerdaten werden durch den Patch nicht gelöscht. Alternativ vollständiges Quellprojekt verwenden.
