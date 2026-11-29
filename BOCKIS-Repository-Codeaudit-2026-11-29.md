# BOCKIS-eDEX – Repository-Codeaudit (29.11.2026)

**Geprüfte Quelle:** die vom Nutzer hochgeladene Datei `Bockis-eDEX_Desktop_UI-master(2).zip` (296 ZIP-Einträge, 25,6 MB komprimiert). Keine Remote-Repository-Aussagen ohne Vergleich mit GitHub. Quell-ZIP unverändert.

## Kurzfazit

Der Code enthält bereits ein robustes Registry-Backup mit Transaktionsjournal, individualisierte Panel-Touren samt Rücknahme temporärer Vorschauen, 435 Sprachschlüssel in allen drei JSON-Sprachen und die fünf zuvor fehlenden Schriftdateien. Allerdings gibt es bestätigte Inkonsistenzen in den generierten Sprachmodulen, eine fehlende GitHub-Workflow-Datei im ZIP, asynchrone Layout-Speicherrisiken und unzureichend aussagekräftige Statusmeldungen der Windows-Theme-Integration. Der vorliegende Stand ist nicht als zuverlässig veröffentlichter Windows-11-Installer validiert.

## Befunde und Empfehlungen (priorisiert)

| Nr. | Priorität | Befund / Beleg | Änderungsempfehlung |
|---|---|---|---|
| 1 | P0: Buildblocker | `npm run i18n:check` schlägt im unveränderten ZIP für `en.js`, `de.js`, `zh-Hant.js` fehl. JSON und generierte Browsermodule enthalten verschiedene Texte. Beispiel `studio.activate`: JSON „Activate Theme“, generiertes JS „Save & apply“. `scripts/i18n-check.js:23-25`, `src/locales/*.json` vs. `.js`. | `npm run i18n:build`, generierte Dateien versionieren, `i18n:check` zwingend vor Test und Release. Der Neuaufbau in der separaten Prüfkopie ließ den Validator bestehen. |
| 2 | P0/P1: Speicherzuverlässigkeit | `src/renderer.js:3118-3126` ruft `persistLayout()` mehrfach ohne `await` oder `.catch()` auf. `edex:panel-setup-saved` wird bereits in Zeile 3128 ausgelöst, danach wird das Fenster geschlossen. Persistenzfehler können so nach einer Erfolgsmeldung eintreten und mehrere Schreibvorgänge konkurrieren miteinander. | Layout einmal nach Abschluss aller Änderungen und mit `await` speichern; bei Fehlern Formular offenlassen, Fehler anzeigen und In-Memory-Layout zurückrollen bzw. konsistent wiederherstellen. Test mit absichtlich abgelehntem `persistLayout()`. |
| 3 | P1: Release-Pipeline fehlt in der ZIP | `docs/GITHUB-RELEASE-PIPELINE.md:5` und `README.md:162` beschreiben `.github/workflows/windows-release.yml` / GitHub Actions. In der ZIP existiert **kein** `.github/workflows/`-Verzeichnis. | Workflow-Datei tatsächlich ins Repository aufnehmen, mit `workflow_dispatch` und Versions-Tag-Release-Entwurf. Erfolg auf Windows-Runner nachweisen. Ohne Remotevergleich nur Befund zur ZIP. |
| 4 | P1: Erfolgsmeldung Windows-Theme | `main.js:1187-1193`, `1252-1263`, `1292-1300`, `1323-1350`: Registry-Schreibtransaktion plus `rundll32` wird als `applied:true` gemeldet; visuelle Übernahme durch Windows wird nicht kontrolliert. `lib/windows-theme-registry.js:128-135` prüft nur das Ergebnis des Schreibadapters, nicht per Read-back. | Pro Schalter Rückleseprüfung nach Registry-Schreiben; Resultate `edexApplied`, `registryWritten`, `registryVerified`, `visibleEffect:unverified`, `error`; keine definitive visuelle Erfolgsmeldung ohne Bestätigung. Sichtwirkung ist nicht in allen Fällen automatisiert erkennbar. |
| 5 | P1: Windows-11-Eignung der Einstellungen | `lib/windows-theme-manager.js:23-52`: Taskleistenfarbe, Titelakzent und `TaskbarSi` werden als einfache Registry-Schalter angeboten; `taskbarSize` zwar als `experimental` gekennzeichnet, aber keine Windows-Build- oder Abhängigkeitsprüfung zu sehen. | Feature-Capability-Layer je Windows-Version/Edition; experimentelle Werte mit Grenzen und Auswirkungen kennzeichnen; eDEX-eigene Gestaltung als verlässlichen Pfad vom optionalen nativen Windows-Styling trennen. Keine Umgehung der Windows-Aktivierung anstreben. |
| 6 | P1: „Testen“ nicht temporär | `src/theme-studio.js:453-475` ruft `action:'test'` auf; `main.js:1292-1300` setzt Registry-Werte dauerhaft bis zur manuellen „Wiederherstellen“-Aktion. | Im UI klar „Windows-Wert vorübergehend ändern“ nennen, Restore-Dialog bzw. explizite Bestätigung; optional zeitgesteuertes Zurücksetzen mit belastbarer Recovery. Backup-Prozedur erhalten. |
| 7 | P1/P2: Tourstart ohne vorhandenes Panel | `src/renderer.js:6918-6947` bietet Tourstart für alle `PANEL_META`-Typen, selbst wenn das Panel nicht auf dem Bildschirm existiert. `startPanelTour()` verwendet ein möglicherweise leeres Ziel (`:2762-2770`); `panel-tour.js:54-57` startet trotzdem, und `ensureSetup()` kann `openPanelSetup(null)` aufrufen (`:186-205`). `panelSetupId(null)` wird zu `"panel"` (`renderer.js:2653-2657`). | Start-Schaltfläche für nicht platzierte Panels deaktivieren oder vorgeschaltetes „Panel hinzufügen“ anbieten; `show()` nur starten, wenn ein reales Ziel existiert, und nicht aus Versehen Setup für die ungültige ID `panel` öffnen. |
| 8 | P2: Live-Vorschau des Theme Studios inkonsistent | Bei Theme-Eingaben wird `updatePreview()` (Studio-intern) aufgerufen, etwa `src/theme-studio.js:823-830`. Die Vorschau auf dem tatsächlichen eDEX-Desktop ist hingegen an den separaten Button `themeStudioPreview(theme)` gebunden (`:1032-1035`). | Zwischen „Studio-Vorschau“ und „Desktop-Testvorschau“ klar unterscheiden; optional nach aktivierter Desktop-Vorschau weitere Eingabeänderungen entprellt übertragen und bei Abbruch zurücksetzen. |
| 9 | P2: Übersetzungsabdeckung inkonsistent | `src/theme-studio.js:400-412`, `:465-475`, `src/renderer.js:2854-2888`, `:3454-3469`: weiterhin diverse hartkodierte deutsche und einzelne chinesische Texte trotz drei verfügbaren Sprachen. | UI-Texte systematisch über `window.edexI18n` führen, Übersetzungsschlüssel und DOM-Texte in Tests abdecken. |
| 10 | P2: Testumgebung und plattformabhängige Pfade | `node --test test/*.test.js` auf Linux: 190 Tests, 180 erfolgreich, 2 fehlgeschlagen, 6 abgebrochen, 2 übersprungen. `test/hardware-monitor.test.js:52` erwartet Windows-Backslashes, bekommt gemischte Trenner; `test/organizer.test.js` kann wegen fehlendem `electron`-Paket in dieser nicht installierten Laufzeit nicht starten. | Pfadtest mit `path.win32` oder plattformneutraler Normalisierung; Electron in isolierten Unit-Tests mocken bzw. CI-Abhängigkeiten installieren; Windows-E2E separat. Die sechs Abbrüche liegen im Hardware-Testbereich. Ohne weitere Isolierung ist nicht nachgewiesen, ob sie Folgefehler oder eigenständige Testprobleme sind. |
| 11 | P2: Doku/Release-Härtung | `docs/GITHUB-RELEASE-PIPELINE.md:11` erklärt Schriftdateien als fehlend, obwohl alle fünf in dieser ZIP enthalten sind. `:25` nennt `v1.2.7.8`, `package.json` enthält `1.2.7.9`. `package.json` setzt `forceCodeSigning:false` und `verifyUpdateCodeSignature:false`; Selbstupdate ist nicht nachgewiesen. | Doku aktualisieren und Buildvorbedingungen verifizieren, signierten Bootstrapper als Release-Ziel prüfen, Updates nur nach validierter Signatur und kontrollierter Benutzerzustimmung anbieten. |
| 12 | P3: Quellcode-Redundanz | `src/panel-tour/panel-tour.js:22-23` setzt `interaction: "move-panel"` durch zwei identische Spread-Ausdrücke. | Duplikat entfernen und den Common-Step-Generator kompakter machen; kosmetisch, kein nachgewiesener Laufzeitfehler. |

## Was bereits gut gelöst ist

- `lib/windows-theme-registry.js:185-285` bietet ein transaktionsbasiertes Backup, Wiederherstellung und Recovery statt ungesicherten Registry-Manipulationen.
- `scripts/panel-tour-build.js --check` validiert das Tour-Profil; für 21 platzierbare Panels gibt es individualisierte Touren.
- `src/panel-tour/panel-tour.js:66-86`, `:120-156` nimmt temporäre Vorschauwerte zurück und speichert bestätigte Änderungen über das bestehende Panel-Setup.
- Die fünf Schriftdateien aus `scripts/release-tools.js:10-16` sind in der ZIP vorhanden, und `npm run release:preflight` meldet Erfolg.

## Reproduzierbare Prüfungen

- ZIP-Integrität `zipfile.testzip()`: OK (296 Einträge).
- `npm run i18n:check` (Originalzustand): **fehlgeschlagen** – drei veraltete Browser-Sprachmodule. Nach `npm run i18n:build` **nur in der separaten Prüfkopie**: OK, 435 Schlüssel pro Sprache.
- `npm run panel-tour:check`: OK.
- `npm run release:preflight`: OK (Version 1.2.7.9, fünf Font-Dateien).
- `node --check` für 96 JS-Dateien: OK.
- Gezielte Tests (Windows Theme, Settings, Theme Studio, Tour, Release): 95 gesamt, 94 bestanden, 1 übersprungen.
- Alle Testdateien auf Linux ohne npm-installierte Abhängigkeiten: 190 gesamt, 180 bestanden, 2 fehlgeschlagen, 6 abgebrochen, 2 übersprungen.
- Kein ausführbarer Electron-/Windows-11-GUI-Test, kein `npm run dist`, kein vollständiger Windows-Installer-Test, kein echter Nachweis einer sichtbaren Windows-Theme-Änderung.

## Empfohlene Reihenfolge

1. Sprachmodule neu generieren und Build reproduzierbar machen.
2. Panel-Layout-Speicherung transaktionssicher machen; ungültige Tourziele blockieren.
3. GitHub-Workflow wieder in den ZIP-/Repository-Stand aufnehmen und Windows-Runner ausführen.
4. Windows-Theme-Ergebnisstatus präzisieren, Registry-Read-back und OS-Capabilities einführen.
5. Theme- und Panel-Touren auf Windows 11 (aktiviert und nicht aktiviert) mit mehreren Monitoren, Maus-Click-Through und Abbruch/Recovery testen.
6. UI-Übersetzungen, Doku, Installer-Signierung und Updater schrittweise bereinigen.

**Bewertung:** Die ZIP ist eine brauchbare Entwicklungsbasis mit durchdachtem Recovery-System, aber aktuell **nicht release-ready**. Aus fehlender Windows-Aktivierung folgt nicht automatisch, dass eDEX keine Farben ändern kann; der Code belegt vor allem, dass seine bisherige native Windows-Theme-Erfolgsmeldung zu optimistisch ist. Eine rechtmäßige Windows-Lizenz wird durch eDEX nicht ersetzt.
