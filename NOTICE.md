# Bockis-eDEX Desktop UI: Quellen und Lizenzhinweise

## Dieses Projekt

Bockis-eDEX Desktop UI ist eine weiterentwickelte und angepasste Fassung des Projekts:

- Originalprojekt: https://github.com/bananamax9113/edex-desktop-organizer
- Herausgeber dieser Weiterentwicklung: ReXx09
- Aktuelle Quelle: https://github.com/ReXx09/Bockis-eDEX_Desktop_UI
- Lizenzangabe des Originalprojekts: GNU General Public License v3.0

Die Weiterentwicklung umfasst unter anderem Windows-Desktop-Integration, zusätzliche Panels, Rainmeter-Unterstützung, TRON-Installer- und Startabläufe sowie weitere Änderungen an Renderer, Styles und nativen Windows-Funktionen.

## eDEX-UI

Die visuelle Sprache, Themes und Teile der Panel-/CSS-Struktur basieren auf eDEX-UI:

- https://github.com/GitSquared/edex-ui
- Lizenz: GNU General Public License v3.0
- Lizenztext: https://www.gnu.org/licenses/gpl-3.0.html

## LibreHardwareMonitor und PawnIO

- LibreHardwareMonitorLib 0.9.6: MPL-2.0. Projekt und Lizenz:
  https://github.com/LibreHardwareMonitor/LibreHardwareMonitor
- Mit LibreHardwareMonitorLib ausgelieferte PawnIO-Module: LGPL-2.1. Die
  Lizenzhinweise des Upstream-Projekts stehen unter
  https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/blob/master/THIRD-PARTY-NOTICES.txt
- Der PawnIO-Kerneltreiber wird von Bockis-eDEX weder gebündelt noch installiert.
  PawnIO-Projekt und Lizenzinformationen:
  https://github.com/namazso/PawnIO

## Windhawk (Windows-Stil-Manager)

- Bockis-eDEX Setup enthält den unveränderten offiziellen Online-Installer von
  Windhawk v1.7.3. Die Installation erfolgt nur nach ausdrücklicher Zustimmung;
  eine bereits erkannte Installation wird übersprungen.
- Windhawk ist GPL-3.0-lizenziert. Quellcode, Lizenztext und Releases:
  https://github.com/ramensoftware/windhawk/tree/v1.7.3
  https://github.com/ramensoftware/windhawk/releases/tag/v1.7.3
- SHA-256 des offiziellen Installers `windhawk_setup.exe`:
  `5116cc1703384aac88b8d7a3b57f172aea5da32b6df7355fb2f8247d23813c8f`
- Bockis-eDEX installiert oder aktualisiert keine Windhawk-Mods und verändert
  keine bestehenden Mod-Einstellungen.

## Weitergabe

Dieses Projekt wird als GPL-3.0-Software weitergegeben. Bei Binärdistributionen ist der zugehörige Quellcode über die aktuelle Repository-URL verfügbar. Copyright- und Herkunftshinweise bleiben erhalten.

Die Namen eDEX-UI, eDEX Desktop Organizer und Bockis-eDEX Desktop UI werden hier nur zur Beschreibung der Herkunft und dieses Projekts verwendet. Es besteht keine offizielle Verbindung zu den ursprünglichen Autoren, sofern nicht ausdrücklich angegeben.

## Optionaler Font-Download

BOCKIS stellt nur einen optionalen Downloadmechanismus bereit. Er lädt bei ausdrücklicher Ausführung von `npm run fonts:install` SIL-OFL-Schriften aus dem offiziellen Google Fonts Repository. Die für die heruntergeladenen Fonts geltenden Lizenztexte werden in `assets/fonts/optional/licenses` abgelegt und müssen bei jeder Weitergabe entsprechender Schriftdateien erhalten bleiben.

## Required open-license fonts fetched during building

When a source checkout omits the five BOCKIS base font binaries, the interactive
builder can obtain Press Start 2P, Rajdhani (Medium/SemiBold/Bold), and Share
Tech Mono from the pinned google/fonts repository. Each binary and its per-family
SIL Open Font License are verified against the upstream Git object hash before
being placed in `assets/fonts/` and `assets/fonts/licenses/`. These font files
are not included in this source ZIP and are never installed into Windows.
See `scripts/core-fonts.js`, `scripts/ensure-core-fonts.js` and
`BUILD-WINDOWS-ANLEITUNG.md`.
