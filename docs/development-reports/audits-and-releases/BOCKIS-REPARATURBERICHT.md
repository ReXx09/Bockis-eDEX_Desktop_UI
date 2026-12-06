# Reparaturstand 1.2.8.1

- Paneltransfer: Wiederherstellung vor Fensterstart, source-committed berücksichtigt, unklare Zustände erhalten; Journaländerungen bei Schreibfehler zurückgesetzt. Empfangsbestätigung und Timeout behandeln Journalfehler ohne unkontrollierten Ausnahmeabbruch.
- Theme Studio: aktualisierte Regressionstests; defekte Backups blockieren die Liste nicht; Protokollfehler nach erfolgreicher Änderung führen nicht zu einer falschen Fehlermeldung.
- Sicherheit: IPC-Hauptframe-Prüfung, Navigation gesperrt, Pfadprüfung für externe Alias-Pfade verschärft.
- Build: automatische Testerkennung, Electron-Skriptfreigabe korrigiert; vorhandener lokaler Build und GitHub-Workflow unverändert.
- Prüfung: Node.js 22.16.0 unter Linux, 325 Tests (323 bestanden, 2 übersprungen, 0 fehlgeschlagen), Release-Preflight und JS-Syntaxprüfung. Keine echte Windows-Ausführung, kein Installer-Build und kein Online-Abhängigkeitsaudit.
- Windows: Build-BOCKIS.bat aus dem entpackten Projekt starten. Alternativ npm ci, npm test, npm run dist -- --publish never; anschließend npm run release:verify und npm run release:checksums. GitHub Actions ist nicht erforderlich.
- Versionsnummer absichtlich unverändert; vor einem neuen öffentlichen Release separat erhöhen.
