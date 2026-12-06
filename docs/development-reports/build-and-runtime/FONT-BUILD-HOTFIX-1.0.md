# BOCKIS Font & One-Click Build Hotfix 1.0

## Ursache
Die zuvor bereitgestellte Quellcode-ZIP ohne Font-Binaries hatte die fuer
`release:preflight` erforderlichen `assets/fonts/*.ttf` nicht mitgeliefert.
Zusaetzlich waren vier originale **Installer-Quelldateien** in `build/` beim
Verpacken versehentlich ausgelassen worden. `npm run dist` kann ohne diese
Dateien nicht bis zum grafischen BOCKIS-Installer durchlaufen.

## Fix
- `Build-BOCKIS.bat` prueft unmittelbar vor `release:preflight` die fuenf
  benoetigten Basisfonts und bietet bei Bedarf einen Download mit Zustimmung an.
- `npm run fonts:core` laedt nur fehlende/ungueltige Fontdateien aus fest
  gepinnten offiziellen `google/fonts`-Quellen. Die drei familienbezogenen
  SIL-OFL-Lizenzen und die Git-Objekt-Hashes werden geprueft.
- Download erfolgt **nur in den Projektordner** `assets/fonts/`; keine
  Schriftinstallation im Betriebssystem, kein Windhawk-Setup und kein
  automatischer Start eines Installers.
- Bestehende gueltige lokale Fontdateien werden beibehalten.
- Vier notwendige Bootstrapper-Quelldateien aus dem unmittelbar vorherigen
  vollstaendigen Projektstand sind im Source-Archiv wieder vorhanden:
  `build/tron_bootstrap.cs`, `build/tron_bootstrap.manifest`,
  `build/installer.nsh`, `build/installer-language.generated.cs`.
- Die Release-Vorabpruefung meldet fehlende Installer-Quellen jetzt explizit.
- GitHub Actions laedt die fuenf verifizierten Basisfonts vor dem Preflight.
- `Install-Theme-Fonts.bat` laedt nach Zustimmung Basis- und Zusatzfonts.

## Schnellreparatur fuer das bestehende Repository
1. BOCKIS beenden und den Repository-Ordner sichern.
2. Das **Update-Paket** so in den Projekt-Hauptordner entpacken, dass
   `Build-BOCKIS.bat` ersetzt und die Ordner `scripts/`, `build/`, `.github/`
   zusammengefuehrt werden. Keine zusaetzliche verschachtelte Projektkopie
   erzeugen.
3. `Build-BOCKIS.bat` doppelklicken.
4. Bei fehlenden Fonts die angezeigte Frage zum offiziellen Download mit
   **J** bestaetigen. Dazu ist eine Internetverbindung erforderlich.
5. Der Build faehrt danach automatisch mit Vorabpruefung, `npm install`,
   Tests und `npm run dist` fort.

Alternative: Im Projekt-Hauptordner `npm run fonts:core` ausfuehren, danach
`npm run release:preflight`. Oder rechtmaessig vorhandene Originaldateien
im Verzeichnis `assets/fonts/` wiederherstellen.

Die zusaetzlichen, nur fuer neue Theme-Schriftarten benoetigten Dateien
werden weiterhin mit `npm run fonts:install` installiert.

## Voraussetzungen und bekannte Grenzen
- Win11, Node.js 22+, .NET 8 SDK, .NET Framework-C#-Compiler, Netzwerk.
- Wenn GitHub im Netz blockiert wird, schlaegt der Download fehl und der
  Preflight bleibt sicher gesperrt. Die Fontdateien aus einer legitimen
  Originalkopie lassen sich stattdessen manuell ins Projekt zurueckkopieren.
- Der Reparaturweg wurde durch Node-Tests und einen Preflight mit vorhandenen
  gueltigen Fontdateien geprueft. Ein echter Windows-11-Electron-Installerbuild
  kann in der hier verwendeten Linux-Umgebung nicht ausgefuehrt werden.
- Das komplette Source-Archiv enthaelt weiterhin **keine Font-Binaries**.
