# BOCKIS Theme Studio 2.0.1 – Desktop-Vorschau und Farbkonsistenz

**Stand:** 29.11.2026  
**Ausgangsbasis:** `Bockis-eDEX_Desktop_UI-master (2)(1).zip`  
**Anlass:** Im Theme Studio blieb die Studio-Vorschau cyan, während der tatsächlich aktive Desktop rote/orange Rahmen verwendete. Ein Klick auf **Desktop-Vorschau anzeigen** änderte die Desktop-Farben zu cyan.

## Ursachen und Korrekturen

1. **Nicht identische Theme-Quellen:** `theme-studio-list` las das globale `settings.theme`, obwohl `src/renderer.js` beim Start das `startupPreset.settings.theme` übernehmen kann. `lib/themes.js` stellt jetzt `resolveDisplayedThemeName()` bereit, und die Liste liefert das effektive Start-Theme. **Wichtig:** Dieser reproduzierbare Codepfad erklärt eine mögliche Ursache der Screenshots; der Inhalt der auf dem Nutzer-PC gespeicherten benutzerdefinierten `blade-rexx`-Datei ist nicht im hochgeladenen Archiv enthalten und konnte nicht direkt geprüft werden.
2. **Aktiver Desktop vs. gespeicherte Theme-Datei:** Das eingebettete Studio erhält jetzt den tatsächlichen Laufzeit-Theme-Namen und die aktuellen Theme-Farben vom Desktop. Unter der Vorschau wird **Aktiver Desktop / Studio-Entwurf / Akzent** angezeigt. Wenn die Akzentfarbe bei demselben Theme-Namen voneinander abweicht, zeigt das Studio die Abweichung an. Es bietet **Aktuelle Desktop-Farben in den Entwurf übernehmen** (ohne automatisches Speichern). Bei **Desktop-Vorschau anzeigen** wird eine ausdrücklich bestätigte Vorschau verlangt, falls Laufzeitfarbe und Entwurf voneinander abweichen.
3. **Asynchrone Vorschau:** Die neue `src/theme-preview-queue.js` serialisiert Vorschau und Rücknahme, kopiert die Entwurfsdaten bei Auftragserstellung und verwirft veraltete, noch nicht gesendete Vorschauen. Beim Wechseln des geladenen Themes, Deaktivieren der Live-Vorschau, Zurücksetzen und Schließen wird die vorherige Vorschau zurückgenommen. Ein `MutationObserver` am Dokument erkennt auch das Entfernen übergeordneter Einstellungscontainer.
4. **Mehrere Studiofenster:** Der Main-Prozess merkt sich, aus welchem vertrauenswürdigen Fenster die aktive Vorschau stammt. Das Schließen oder Zurücksetzen eines anderen Studios kann die fremde Vorschau nicht mehr unabsichtlich zurücksetzen. Beim Schließen des Besitzers wird zurückgesetzt.
5. **Aktivieren bei einem Start-Preset:** Wenn das aktive Start-Preset ausdrücklich eine Theme-Auswahl enthält, wird diese beim Klick auf **Theme aktivieren** passend aktualisiert. Andere Einstellungen des Presets bleiben erhalten; so wird das neue Theme nicht beim nächsten Neustart durch eine alte Preset-Theme-Auswahl ersetzt.
6. **Übersetzungen:** Neue UI-Meldungen in Englisch, Deutsch und traditionellem Chinesisch. 567 Schlüssel je Sprache.

## Wichtige Dateien

- `src/theme-studio.js` – Lade-/Anzeigeverhalten, Laufzeit-Farbvergleich, Bedienung, Cleanup.
- `src/theme-preview-queue.js` – Reihenfolge und Zurücksetzen.
- `src/renderer.js` – Übergabe des Laufzeitthemes und geregeltes Cleanup beim Schließen.
- `lib/themes.js` – Effektive Theme-Auswahl mit Start-Preset.
- `main.js` – Studio-Liste, Preview-Besitzer, Preset-Konsistenz.
- `src/index.html`, `src/theme-studio.html`, `src/theme-studio.css` – Script und UI.
- `src/locales/{en,de,zh-Hant}.{json,js}` – UI-Texte.
- `test/theme-studio-preview-reliability.test.js` – Neue Regressionstests.

## Windows-11-Testanleitung

1. eDEX mit einem aktiven Start-Preset öffnen, dessen Theme sich von den globalen Einstellungen unterscheidet. In **Theme Studio → Live-Vorschau** kontrollieren, ob **Aktiver Desktop** und die Vorauswahl stimmen.
2. Ein bereits laufendes Desktop-Theme mit anderen Akzentwerten als die entsprechende gespeicherte Datei testen. Die Warnung und **Aktuelle Desktop-Farben in den Entwurf übernehmen** prüfen.
3. **Desktop-Vorschau anzeigen** klicken: Bei absichtlichen Abweichungen muss eine Bestätigungsabfrage erscheinen; Abbrechen darf keine Farben ändern. Bestätigen zeigt ausschließlich eine *temporäre eDEX*-Vorschau.
4. **Vorschau zurücksetzen** klicken: Die zuvor auf dem Desktop angezeigten Farben müssen zurückkehren.
5. **Live-Desktop-Vorschau** einschalten, eine Farbe mehrmals schnell ändern und sofort **Schließen** oder **Escape** verwenden. Keine veraltete Vorschau darf nach dem Schließen wieder auftauchen.
6. Den Studio-Popup-Editor öffnen, den eingebetteten Editor schließen und umgekehrt. Das Schließen eines inaktiven Editors darf die aktive Vorschau des anderen nicht zurücksetzen.
7. Ein Theme unter einem Start-Preset aktivieren und eDEX neu starten. Das aktivierte Theme muss aktiv bleiben.
8. Auf zwei Monitoren prüfen, ob beide korrekt reagieren und beim Zurücksetzen den vorherigen Zustand wiederherstellen.

## Teststatus und Grenzen

- `npm test`: **226 Tests**, davon **224 bestanden, 0 fehlgeschlagen, 2 übersprungen**.
- `npm run i18n:check` / Panel-Tour-Validator: bestanden.
- `npm run release:preflight`: bestanden; alle 5 Schriftdateien vorhanden.
- JavaScript-Syntax: **98 Dateien**, keine Syntaxfehler.
- **Kein** vollständiger Electron-Windows-11-GUI-Test, kein Windows-Installer-Build.
- Die Funktion umgeht **keine** Windows-Aktivierung; die Desktop-Vorschau ändert keine nativen Windows-Registrywerte.
- Vorher im Audit festgestellte Risiken bei Windows-Theme-Test-Rollback und Monitortransfers werden durch diesen gezielten Theme-Studio-Fix **nicht** behoben.
