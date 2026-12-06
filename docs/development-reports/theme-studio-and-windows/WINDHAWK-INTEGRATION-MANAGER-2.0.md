# BOCKIS Windhawk Integration Manager 2.0

**Stand:** 29.11.2026 · basiert auf Windows Color & Windhawk 2.1.1.

## Ziel

BOCKIS-eDEX kann **ohne Windhawk** installiert und verwendet werden. Eine manuelle
Auswahl von Windhawk oder einzelnen Mods darf keine Voraussetzung für die Installation
von BOCKIS-eDEX sein. Im Theme Studio lassen sich drei unterstützte Windows-11-Mods
über die **offizielle Windhawk-CLI** auf ausdrücklichen Wunsch einrichten.

## Änderungen im Installer

- Die Windhawk-Checkbox ist auch bei bestehender Installation standardmäßig **aus**.
- Es gibt kein Windhawk-Pflichtfeld mehr im grafischen Bootstrapper.
- Auch `build/installer.nsh` akzeptiert einen ausdrücklich windhawk-freien Lauf.
- Ein nicht erfolgreich installierter optionaler Windhawk-Bestandteil stoppt den
  eDEX-Installer nicht mehr; stattdessen erscheint eine Warnung.
- Unbeaufsichtigte Installationen wählen **keine** zusätzliche Drittsoftware.
- Wenn Windhawk freiwillig ausgewählt wird, lädt `scripts/prepare-windhawk.js`
  im **Build** den verifizierten offiziellen stabilen Installer **1.7.3**. Der
  Benutzer entscheidet im BOCKIS-Setup, ob er ausgeführt wird.
- Die vorhandenen Mod-Auswahlfelder im Bootstrapper öffnen nach der Installation
  **Hilfeseiten**, sie installieren dort noch keine Mods. Das ist ausdrücklich
  so beschriftet, damit keine unbewiesene Automatisierung versprochen wird.

## Neue Bedienung im Theme Studio

`Einstellungen → Theme Studio → Windows Style Integration → Optionale Mods einrichten`

1. Nach dem Öffnen **nur Status lesen** – es gibt keine Hintergrundinstallation.
2. Falls Windhawk 2.0 Beta CLI nicht verfügbar ist, die offizielle Beta-Release-Seite
   zur **eigenständigen Prüfung und bewussten Installation** öffnen.
3. Die drei einzeln wählbaren Mods sind:
   - Windows 11 Taskbar Styler (`windows-11-taskbar-styler`)
   - Windows 11 Start Menu Styler (`windows-11-start-menu-styler`)
   - Windows 11 File Explorer Styler (`windows-11-file-explorer-styler`)
4. Gewünschte fehlende oder noch nicht aktivierte Mods **ankreuzen** und
   „Ausgewählte Mods einrichten“ anklicken.
5. Explizite Sicherheitsabfrage bestätigen. eDEX verwendet dann die offizielle
   `windhawk-cli.exe mod install <id>` – **kein selbst heruntergeladener Mod-Code**.
6. Für die ausgewählten Mods wird eine persönliche Benutzerkonfiguration aktiviert
   und ein deaktivierter Mod aktiviert; der Status wird danach neu eingelesen.
7. Für eigentliche Farb-Anpassungen die bereits vorhandene separate
   „Farbsynchronisierung aktivieren“-Funktion verwenden; sie sichert und
   verwaltet ausschließlich BOCKIS-eigene Style-Regeln.

## Versionen und Grenzen

- Die **stabile** Windhawk-Version 1.7.3 hat nicht die hier benötigte CLI.
  Für die direkte Mod-Einrichtung ist zunächst die **geprüfte Vorabversion
  2.0.0-beta.1** erforderlich. Sie ist nicht automatisch im BOCKIS-Setup
  enthalten, wird nicht ungefragt installiert oder als stabil dargestellt.
- Die bereitgestellte Windhawk-2.0-CLI-Funktion basiert auf der offiziellen
  dokumentierten Befehlsschnittstelle. Ein echter Test mit dem Beta-Installer
  und allen drei Mods **unter Windows 11 steht aus**.
- Bestehende Mods werden nicht neu installiert, gelöscht oder automatisch aktualisiert.
- Auf Wunsch installierte Drittanbieter-Mods bleiben installiert, auch wenn
  die BOCKIS-Farbsynchronisierung deaktiviert wird. Das ist beabsichtigt, damit
  BOCKIS nicht ungefragt vom Nutzer inzwischen bearbeitete Mods löscht.
- Beim Aktivieren einer persönlichen Benutzerkonfiguration oder eines bisher
  deaktivierten Mods wird **nur das ausdrücklich ausgewählte Mod** verändert.
  Diese Zustandsänderung ist aktuell nicht automatisch umkehrbar; sie kann
  über Windhawk selbst rückgängig gemacht werden.
- Für die BOCKIS-Farbregeln gibt es weiterhin das bestehende, geprüfte
  Backup-/Rollback-System mit Konfliktprüfung.
- Die Auswahl ist eng auf drei geprüfte Mod-IDs beschränkt. Keine
  beliebigen CLI-Befehle, Pfade oder Mods können per UI an den Hauptprozess
  übergeben werden.
- Die Windhawk-CLI kann längere Download-/Kompiliervorgänge ausführen.
  Fehler werden für jedes ausgewählte Mod einzeln angezeigt.
- Das **nicht aktivierte Windows** wird dadurch nicht aktiviert; es gibt keine
  Aktivierungsumgehung.

## Technische Dateien

- `build/tron_bootstrap.cs`, `build/installer.nsh` – freiwillige Auswahl
- `lib/windhawk-mod-manager.js` – abgesicherter Einrichtungsablauf
- `lib/windhawk-color-sync.js` – offizieller CLI-Adapter, Status, Setup-Aktionen
- `lib/windows-style-integration.js` – Whitelist und offizielle Release-Links
- `main.js`, `preload.js` – bestätigungspflichtiger IPC-Zugang
- `src/theme-studio.js`, `src/theme-studio.css` – Manager-Oberfläche
- `src/locales/*` – Übersetzungen Englisch, Deutsch, traditionelles Chinesisch
- `test/windhawk-mod-manager.test.js` – Regressionstests

## Prüfen

```shell
npm run i18n:check
npm run panel-tour:check
npm test
npm run release:preflight
```

**Noch erforderlich für Release-Freigabe:** Windows-11-Praxistest des grafischen
und des NSIS-Installers mit und ohne Windhawk, Windhawk-2.0-Beta-CLI-Test,
Sicherung der Nutzerkonfiguration und Kontrolle der Mod-Hooks. Auf Windows
wird kein mit fremder Software signierter oder ausgeführter Installer in dieser
Linux-basierten Prüfungsumgebung gestartet.

**Offizielle Quellen:**
- https://github.com/ramensoftware/windhawk/releases/tag/2.0.0-beta.1
- https://github.com/ramensoftware/windhawk/blob/main/src/windhawk-core/cli/src/commands/mods/mod.rs
