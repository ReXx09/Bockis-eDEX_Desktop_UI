@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BOCKIS-eDEX - Windows EXE Builder

rem Double-click build helper. All commands run inside the folder containing this file.
cd /d "%~dp0"
if errorlevel 1 (
    echo [FEHLER] Das Projektverzeichnis konnte nicht geoeffnet werden.
    goto :failed
)

set "STEP=Voraussetzungen pruefen"
set "CSC_IDENTITY_AUTO_DISCOVERY=false"

echo.
echo ==============================================================
echo             BOCKIS-eDEX - WINDOWS INSTALLER BUILD
echo ==============================================================
echo.
echo Projekt: %CD%
echo Der Vorgang installiert nur BUILD-Abhaengigkeiten und erzeugt
echo eine Setup-EXE. Windhawk wird NICHT auf diesem PC installiert.
echo.

if not exist "package.json" (
    echo [FEHLER] package.json nicht gefunden.
    echo Lege diese BAT-Datei in den Hauptordner des Projekts.
    goto :failed
)
if not exist "package-lock.json" (
    echo [FEHLER] package-lock.json fehlt.
    echo Bitte ein vollstaendiges BOCKIS-Quellprojekt verwenden.
    goto :failed
)

where node >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Node.js ist nicht installiert oder nicht im PATH.
    echo Offizielle Downloadseite: https://nodejs.org/
    echo Installiere Node.js 22 LTS oder neuer und starte die BAT neu.
    goto :failed
)
where npm >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] npm wurde nicht gefunden.
    echo Bitte Node.js inklusive npm installieren.
    goto :failed
)

set "NODE_MAJOR="
for /f "delims=" %%V in ('node -p "process.versions.node.split('.')[0]"') do set "NODE_MAJOR=%%V"
if not defined NODE_MAJOR (
    echo [FEHLER] Node.js-Version konnte nicht gelesen werden.
    goto :failed
)
if %NODE_MAJOR% LSS 22 (
    echo [FEHLER] Node.js %NODE_MAJOR% ist zu alt. Benoetigt: 22 oder neuer.
    goto :failed
)

where dotnet >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Das .NET 8 SDK fehlt.
    echo Download: https://dotnet.microsoft.com/download/dotnet/8.0
    goto :failed
)
dotnet --list-sdks | findstr /R /B "^8\." >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Das .NET 8 SDK wurde nicht gefunden.
    echo Der BOCKIS-Hardware-Monitor benoetigt das .NET 8 SDK.
    echo Download: https://dotnet.microsoft.com/download/dotnet/8.0
    goto :failed
)

if not exist "%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" if not exist "%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe" (
    echo [FEHLER] csc.exe aus dem .NET Framework 4.x fehlt.
    echo Der grafische BOCKIS-Bootstrapper benoetigt diesen Compiler.
    echo Bitte das .NET Framework 4.x unter Windows aktivieren/reparieren.
    goto :failed
)

echo [OK] Node.js:
node --version
echo [OK] npm:
call npm --version
echo [OK] .NET 8 SDK und .NET Framework C#-Compiler gefunden.
echo.

set "STEP=Erforderliche Schriften pruefen"
echo [0/5] Erforderliche eDEX-Schriften pruefen ...
node scripts/ensure-core-fonts.js check >nul 2>&1
if errorlevel 1 (
    echo.
    echo [HINWEIS] Einige fuer den Build notwendige Schriftdateien fehlen.
    node scripts/ensure-core-fonts.js check
    echo.
    echo BOCKIS kann die originalen OFL-Schriften aus dem offiziellen
    echo Google-Fonts-Repository laden und im Projektordner ablegen.
    echo Es werden keine Windows-Systemschriften installiert.
    choice /C JN /N /M "Fehlende Schriften jetzt herunterladen? (J/N): "
    if errorlevel 2 goto :failed
    node scripts/ensure-core-fonts.js install
    if errorlevel 1 goto :failed
    node scripts/ensure-core-fonts.js check
    if errorlevel 1 goto :failed
)
echo [OK] Alle erforderlichen Schriften vorhanden.
echo.

set "STEP=Projekt-Vorabpruefung"
echo [1/5] Quelldateien und Version pruefen ...
call npm run release:preflight
if errorlevel 1 goto :failed

set "STEP=npm install"
echo.
echo [2/5] npm install - Abhaengigkeiten installieren ...
call npm install
if errorlevel 1 goto :failed

set "STEP=Automatische Tests"
echo.
echo [3/5] Projekt- und Sprachtests ausfuehren ...
call npm test
if errorlevel 1 goto :failed

set "STEP=Windows EXE erstellen"
echo.
echo [4/5] npm run dist - NSIS und grafischen BOCKIS-Installer bauen ...
echo Hinweis: Fuer optionale Installer-Komponenten sind Downloads noetig.
call npm run dist -- --publish never
if errorlevel 1 goto :failed

set "STEP=Installer verifizieren"
echo.
echo [5/5] Ergebnis pruefen und SHA-256-Pruefsummen erstellen ...
call npm run release:verify
if errorlevel 1 goto :failed
call npm run release:checksums
if errorlevel 1 goto :failed

if not exist "dist\Bockis-eDEX-Desktop-UI-Setup-*.exe" (
    echo [FEHLER] Es wurde keine BOCKIS-Setup-EXE im dist-Ordner gefunden.
    goto :failed
)

echo.
echo ==============================================================
echo                  BUILD ERFOLGREICH
echo ==============================================================
echo.
echo Fertiger Windows-Installer:
for %%F in ("%CD%\dist\Bockis-eDEX-Desktop-UI-Setup-*.exe") do if exist "%%~fF" echo   %%~fF
echo.
echo Pruefsummen: %CD%\dist\SHA256SUMS.txt
echo Der Installer wurde erstellt, aber NICHT automatisch ausgefuehrt.
echo.
start "" "%CD%\dist"
echo Beliebige Taste druecken, um das Fenster zu schliessen.
pause >nul
exit /b 0

:failed
echo.
echo ==============================================================
echo                       BUILD FEHLER
echo ==============================================================
echo.
echo Fehlgeschlagener Schritt: %STEP%
echo Lies die Fehlermeldung direkt ueber dieser Zeile.
echo Dieses Fenster bleibt offen, damit du den Fehler lesen kannst.
echo.
pause
exit /b 1
