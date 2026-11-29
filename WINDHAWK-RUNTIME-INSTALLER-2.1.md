# BOCKIS Windhawk Runtime Installer 2.1

Stand: 29.11.2026. Basiert auf BOCKIS Windhawk Integration Manager 2.0.

## Für Nutzer: keine Pflichtinstallation

BOCKIS-eDEX läuft **ohne Windhawk**. Das grafische BOCKIS-Setup bietet eine
**standardmäßig abgewählte** Windhawk-Option. Erst nach Auswahl der Komponente,
der gewünschten Version und einer abschließenden Installationsbestätigung führt
der Setup-Prozess den Drittanbieter-Installer aus.

* **Stabil 1.7.3:** Bewährte Version ohne Windhawk-2.0-CLI. Der BOCKIS-Mod-Editor
  benötigt jedoch die CLI, daher sind die integrierten Mod-Installationsfunktionen
  in dieser Konfiguration nicht verfügbar.
* **2.0.0-beta.1:** Offizielle **Vorabversion** mit CLI für die BOCKIS-Modverwaltung.
  Bei der Auswahl erscheint vor der Installation zusätzlich ein ausdrücklicher
  Beta-Warnhinweis. Die Auswahl ist freiwillig; es gibt kein automatisches Upgrade.
* **Windhawk bereits installiert:** Der Installer erkennt das und verwendet die
  vorhandene Installation, ohne sie zu ersetzen. Beim Umstieg von einer vorhandenen
  1.x-Version auf 2.0 Beta verlangt er ein **separates Upgrade-Häkchen** und die
  Beta-Warnbestätigung. Eine bereits vorhandene andere 2.x-CLI wird nicht durch
  den festgelegten älteren Beta-Build überschrieben.
* **Unbeaufsichtigter BOCKIS-Installationsweg:** Installiert Windhawk nicht.

### Mod-Installation

Nach der Einrichtung von Windhawk 2.0 Beta können Nutzer unter
**Theme Studio → Windows Style Integration** die drei unterstützten Mods
Taskbar Styler, Start Menu Styler und File Explorer Styler auswählen und über
**„Ausgewählte Mods einrichten“** nach gesonderter Zustimmung installieren.
Das grafische BOCKIS-Setup zeigt weiterhin die optionalen **Mod-Hilfeseiten**;
es behauptet nicht, diese Mods selbst automatisch zu installieren. Vorhandene
Mod-Einstellungen werden nicht ungefragt ersetzt.

## Build-Sicherheit

`npm run prepare-windhawk` lädt beim **Erstellen des Windows-Installers** zwei
festgelegte Assets **direkt aus dem offiziellen GitHub-Release**. Im fertigen
BOCKIS-Setup ist die jeweilige Setup-Datei bereits enthalten; der Nutzer muss
sie nicht manuell herunterladen. Das kleinere Windhawk-Setup kann beim Ausführen
weiterhin einen Internetzugang für zusätzliche Drittanbieterkomponenten benötigen.

| Kanal | Release | Quelldatei | SHA-256 (pinned) |
| --- | --- | --- | --- |
| stable | `v1.7.3` | `windhawk_setup.exe` | `5116cc1703384aac88b8d7a3b57f172aea5da32b6df7355fb2f8247d23813c8f` |
| beta | `2.0.0-beta.1` | `windhawk_setup.exe` | `c1b437e0a4684966aafa19a61f74994d069f72d602df273d7ebf7b6bc0fce4f4` |

Beide Release-Metadaten werden gegen den festgelegten Tag, Status, Namen,
Original-Download-URL, Umfang und GitHub-Asset-Digest geprüft; außerdem wird
der SHA-256-Hash **der heruntergeladenen Bytes** überprüft. Ein verändertes
Asset beendet den Build mit einem Fehler, statt Ersatzdateien ungeprüft zu verwenden.
Downloads verwenden HTTPS; fehlgeschlagene Downloads werden verworfen.

## Technischer Ablauf

1. `scripts/prepare-windhawk.js` lädt zwei unabhängig verifizierte Assets nach
   `build/Windhawk-Setup.exe` und `build/Windhawk-2-Beta-Setup.exe`.
2. `build/installer.nsh` bindet beide in den Windows-Build ein. Der grafische
   Bootstrapper übergibt den ausgewählten Kanal über
   `EDEX_WINDHAWK_CHANNEL=stable|beta` und die ausdrückliche Berechtigung für ein
   vorhandenes System über `EDEX_WINDHAWK_UPGRADE_APPROVED=1`.
3. Bei normalem Installer-Start ohne Windhawk-Wunsch wird keine Drittsoftware
   gestartet. Die CLI-Version wird auch nach einer Beta-Installation geprüft,
   und BOCKIS zeigt eine Warnung, falls die Integration noch nicht nutzbar ist.
4. Erst im Theme Studio kann der Nutzer separat bestimmte Mods aktivieren.

## Grenzen und ausstehende Tests

* Die C#/NSIS-Buildkette kann nur auf Windows vollständig kompiliert werden.
  Der hier durchgeführte JavaScript-Testlauf ersetzt keinen Windows-Build.
* Eine reale Installation und ein Upgrade von Windhawk 1.7.3 auf 2.0 Beta samt
  Beibehaltung sämtlicher bestehender Mods sind noch auf einem Testrechner
  bzw. einer Windows-11-VM zu prüfen.
* Die Beta kann Windows-Komponenten beeinflussen. Für einen Test mit bereits
  konfiguriertem Windhawk ist ein Windhawk-Backup empfehlenswert.
* Keine Installation von Windhawk ohne Zustimmung, keine Windows-Aktivierung
  und keine automatische Windows-Systemmanipulation beim BOCKIS-Start.

## Prüfkommandos

```sh
npm run i18n:check
npm run panel-tour:check
node --test test/windhawk-runtime-installer.test.js test/windhawk-mod-manager.test.js
npm test
npm run release:preflight
```

Der echte Build benötigt unter Windows Node.js, die .NET-/C#-Werkzeuge und
`npm run dist`. GitHub Actions verwendet die vorhandene `windows-release.yml`.
