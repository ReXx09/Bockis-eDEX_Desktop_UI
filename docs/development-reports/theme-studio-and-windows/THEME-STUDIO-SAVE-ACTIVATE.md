# Theme Studio: Speichern / übernehmen

Basis: BOCKIS 1.2.8.1 Adaptive Startlayout, Dock & Uhr.

- Der Header-Button öffnet den bestehenden Speichern-Dialog mit drei Optionen: Speichern und übernehmen, Nur speichern, Speichern und exportieren. Abbrechen/Escape ohne Aktion; Fokus initial auf Abbrechen.
- Das Speichern und anschließende Aktivieren verwenden denselben Aktivierungspfad wie der bisherige separate Button. Aktiviert wird ausschließlich der vom Store bestätigte Name. Bei fehlgeschlagenem Speichern wird nicht aktiviert. Bei fehlgeschlagener Aktivierung bleibt das gespeicherte Theme erhalten und die Meldung unterscheidet beide Vorgänge.
- Original-Themes bleiben schreibgeschützt. Der bisherige Dialog für einen eigenen Namen und die Bestätigung beim Überschreiben eines anderen Themes bleiben erhalten. Neue Themes werden im lokalen Katalog als eigene Themes erkannt.
- Nur speichern und Export wechseln nicht die aktive Theme-Auswahl. Wird die Datei des bereits aktiven Themes aktualisiert, kann deren neuer Inhalt beim nächsten Laden sichtbar werden. Ein laufender Vorschau-Modus wird beim Aktivieren wie bisher beendet.
- Importierte Theme-Pakete können auch Desktop-Einstellungen enthalten; diese werden beim Übernehmen über den bestehenden, begrenzten Einstellungspfad angewendet. Der Dialog weist dann darauf hin. Speichern und Aktivieren sind getrennte Schritte, kein atomarer Rollback importierter Desktop-Einstellungen bei einem späteren Aktivierungsfehler.
- Gespeicherte Presets werden durch die reguläre Theme-Aktivierung nicht überschrieben; keine Änderung an main.js, Installer, Build-BAT oder Plugin.
- Dialog mit aktiven eDEX-Farbrollen im eingebetteten Studio, Standard-Fallback im separaten Fenster, Tastaturbedienung und Übersetzungen DE/EN/zh-Hant.

## Prüfung

- npm test: 453 Tests, 451 bestanden, 0 fehlgeschlagen, 2 übersprungen (Linux).
- 1004 Übersetzungsschlüssel je Sprache, Panel-Tour-Prüfung bestanden.
- 7 neue Regressionstests (Auswahl, Save-before-activate, Originalschutz, Namensabbruch, Fehler, Warnungen und importierte Desktop-Optionen).
- Chromium-Komponententest: echter HTML-Dialog mit produktivem CSS, übersetzte Texte Deutsch/Englisch, rote Theme-Farbe, drei Aktionen, Abbruch, Escape, Fokus und kleine Fenstergröße. IPC-Aufrufe separat in JavaScript-Tests simuliert.
- Nicht geprüft: vollständig installiertes Electron/Windows-System, tatsächliche Synchronisierung realer Monitorfenster, Windows-Installer-Build.
