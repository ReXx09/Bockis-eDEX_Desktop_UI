@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BOCKIS - Basis- und optionale Schriften installieren
cd /d "%~dp0"
if errorlevel 1 goto :failed
where node >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Node.js fehlt. Download: https://nodejs.org/
    goto :failed
)
where npm >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] npm fehlt. Bitte Node.js mit npm installieren.
    goto :failed
)
echo BOCKIS laedt benoetigte und optionale SIL-OFL-Schriften aus dem offiziellen Google Fonts Repository.
echo Die Fontdateien und Lizenzen werden nur in diesem Projektordner gespeichert.
echo Es werden keine Windows-Systemfonts installiert.
echo.
choice /C JN /N /M "Schriften jetzt herunterladen? (J/N): "
if errorlevel 2 exit /b 0
call npm run fonts:core
if errorlevel 1 goto :failed
call npm run fonts:install
if errorlevel 1 goto :failed
echo.
echo [OK] Fontpaket bereit. Starte nun Build-BOCKIS.bat fuer den Windows-Installer.
pause
exit /b 0
:failed
echo.
echo [FEHLER] Der Font-Download konnte nicht abgeschlossen werden.
echo Die fuenf Basis-Schriftdateien muessen vor dem Build vorhanden sein.
pause
exit /b 1
