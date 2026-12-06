@echo off
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js not found in PATH>>"%~dp0connect.log"
  exit /b 1
)
node "%~dp0plugin.js"
