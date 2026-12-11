# BOCKIS Windows Color & Windhawk Editor – Hotfix 2.1.1

Stand: 29. November 2026 · Ausgangspunkt: Theme Studio 2.1 / Windows-11-Vorschau

## Fehlerursache: gelbe Taskleiste statt Cyan

- Windows speichert die Explorer-`AccentPalette` als **8 × RGBA-Bytes**. Die vorherige BOCKIS-Version erzeugte hier BGRA-Bytes. Beispiel: Der zentrale Paletteneintrag für `#41D9FF` war irrtümlich `FF D9 41 00` und ist jetzt `41 D9 FF 00`.
- Der DWM-Wert `AccentColor` bleibt separat ein `REG_DWORD` und wird **nicht** als RGBA-Bytefolge serialisiert.
- `DWM\ColorizationColor` wird nicht mehr aktiv geschrieben. Windows kann diesen Wert selbst korrigieren, was zuvor zu fehlgeschlagener Rückleseprüfung und beschädigten / unvollständigen Rollbacks führte. **Ältere Sicherungen und Transaktionsjournale werden nicht heimlich verworfen.**
- Das Ergebnis hängt zusätzlich von Windows-Version, Darstellungsmodus und möglichen anderen Styling-Tools ab. Ein erfolgreiches Registry-Readback ist keine Garantie für die sichtbare Wirkung.

## Warum „Wiederherstellen“ lila werden konnte

Die alte 15-Sekunden-Testfunktion verwendete die **ursprüngliche** Windows-Sicherung, statt des unmittelbar vor dem Test sichtbaren Zustands. War das ursprüngliche Windows-Theme violett, wurde es auch nach einem Test wiederhergestellt.

Neuer Ablauf:

1. Ein Test erstellt vor jeder Änderung ein eigenes, atomar geschriebenes Journal `windows-theme-backup.json.preview.json` mit den aktuellen Werten.
2. Der Test verändert nur die vom gewählten Feature verwalteten Registry-Werte und bestätigt den Schreibvorgang per Rücklesen.
3. Nach 15 Sekunden, beim Klicken auf „Wiederherstellen“ während des Tests oder beim nächsten App-Start werden **diese Vor-Test-Werte** zurückgeschrieben. Das historische Backup wird nicht verändert.
4. Wird das Journal beschädigt oder kann Windows die Werte nicht wiederherstellen, bleibt es zur Diagnose erhalten und weitere verwaltete Änderungen werden nicht stillschweigend fortgesetzt. Beim Start wird ein entsprechender Fehler gezeigt.
5. Außerhalb eines laufenden Tests bedeutet die separate Wiederherstellungsfunktion nach wie vor: **Windows-Ursprungswerte aus der älteren Sicherung**, nicht das eDEX-Theme. Das steht jetzt im Windows-Farbmanager.

Der neue Testjournal-Mechanismus ersetzt nicht das bestehende Transaktionsjournal für dauerhafte Windows-Änderungen. Bestehende `.transaction.json`-Dateien bitte **nicht manuell löschen**. Ein fehlerhaftes altes `ColorizationColor`-Journal muss gesondert diagnostiziert werden, falls es auf dem PC noch vorhanden ist.

## Windhawk direkt im eDEX-Theme Studio

**Ort:** `Einstellungen → Theme Studio → Windows Style Integration`

- Für die **Taskleiste**, das **Startmenü** und den **Datei-Explorer** gibt es eigene einfache Farbfelder für Hintergrund, Text und Akzent-/Rahmenfarbe.
- Jeder der drei Bereiche kann entweder dem **aktuellen eDEX-Theme folgen** oder **eigene Farben** verwenden.
- „**In Windhawk öffnen**“ führt bei einer passenden nicht-portablen Windhawk-2.0-Version über das offizielle `windhawk://`-Protokoll direkt zum Mod (sonst zur offiziellen Mod-Webseite).
- Die Mod-Statusprüfung meldet, ob der jeweilige Styler-Mod installiert, aktiv und **für den Benutzer separat konfiguriert** ist.
- Nichts wird automatisch installiert, aktualisiert oder aktiviert. Die Integration muss ausdrücklich eingeschaltet werden. Die Änderungen werden erst nach einer **gesonderten Bestätigung** geschrieben.
- BOCKIS benutzt die bereits vorhandene offizielle Windhawk-CLI-Anbindung. Die Bedienung unterstützt zurzeit die geprüfte `2.0.0-beta.1`-CLI; die alte stabile **Windhawk 1.x** lässt sich weiterhin regulär über Windhawk bedienen, aber nicht direkt über diesen Editor.
- Nur **an die bisherigen Nutzerregeln angehängte** BOCKIS-Stilregeln werden editiert. Vorherige Einstellungen werden gesichert und beim Deaktivieren nach Konfliktprüfung wiederhergestellt. Eigene Windhawk-Presets und Installationen werden nicht verändert.
- Um bei zu geringem Kontrast gut lesbare Texte zu erhalten, kann ein gewählter Hintergrund vor dem Schreiben auf Schwarz bzw. Weiß wechseln. Dies wird über `contrastFallback` gemeldet.
- Der Editor ist vorerst **kein universeller Styler-Regel-Editor**, und verändert keine Shell-/Taskleisten-Mechanik, Taskleistenhöhe oder Windhawk-Mod-Quelltexte. Solche Einstellungen erfordern andere spezifische APIs und weitere Tests.

### Voraussetzungen zur direkten Bearbeitung

1. Windhawk 2.0.0-beta.1 aus offizieller Quelle freiwillig installiert (CLI `windhawk-cli.exe` verfügbar).
2. Die drei offiziellen Module `windows-11-taskbar-styler`, `windows-11-start-menu-styler`, `windows-11-file-explorer-styler` sind vom Benutzer installiert und aktiviert.
3. Für jedes Modul ist **per-user mod configuration** in Windhawk aktiv. BOCKIS berührt keine globalen Mod-Einstellungen.
4. Nutzer aktiviert die optionale BOCKIS-Farbsynchronisierung. Danach kann er Farbquellen und Farben in eDEX separat auswählen und ausdrücklich anwenden.
5. „Deaktivieren und wiederherstellen“ setzt die von BOCKIS angelegten Styles konfliktgeprüft zurück; die gespeicherte persönliche Farbauswahl bleibt für ein späteres Aktivieren erhalten.

## Wichtige Grenzen / offene Tests

- **Nicht auf Windows 11 live getestet.** Regressionstests verwenden simulierte Windows-Registry- und Windhawk-CLI-Adapter. Es ist offen, ob die interne Windhawk-Styler-Selektorliste auf der jeweiligen Windows-Version unverändert funktioniert.
- Windhawk 1.x bietet nicht die verwendete CLI. Die eDEX-Einstellungen sind dort nicht direkt schreibbar. Es erfolgt bewusst kein Registry-Hack zur Umgehung.
- Der Benutzer kann Windhawk parallel ändern. Stellt BOCKIS ein Konflikt fest, stoppt es und behält seine Sicherung; es überschreibt solche fremden Änderungen nicht ungefragt.
- **Alte Windows-Testjournale** aus vorherigen Versionen und unverifizierte DWM-Werte müssen bei Problemen möglicherweise separat wiederhergestellt werden.
- Die Windows-Aktivierung wird weder geändert noch umgangen.
- Für die erste reale Windows-Prüfung: Registry-Backup anlegen, `#41D9FF` testweise anwenden, unmittelbar zurücknehmen, Taskleiste fotografieren, eDEX schließen/neustarten und anschließend die drei Windhawk-Farbfelder einzeln testen.

## Geänderte Dateien

- `lib/windows-theme-manager.js`: RGBA-Akzentpalette; problematischer DWM-Schreibzugriff entfernt.
- `lib/windows-theme-registry.js`: atomare, unabhängige, wiederaufnehmbare Test-Snapshots und Rücknahme.
- `main.js`: Windows-Farbtest und Wiederherstellung; Windhawk Mod-Status, direkte Bearbeitung, offizielles Mod-Protokoll.
- `lib/windhawk-color-sync.js`: separate Farbauswahl je Mod; Sicherung und Konfliktschutz.
- `preload.js`: feste, klar abgegrenzte neue IPC-Funktionen.
- `src/theme-studio.js`, `src/theme-studio.css`: einfache Windhawk-Farbsteuerung und verständlichere Windows-Wiederherstellung.
- `src/locales/{en,de,zh-Hant}.json` und generierte `.js`: Übersetzungen.
- `test/windows-theme-registry.test.js`, `test/windows-color-windhawk-hotfix.test.js`, `package.json`: Regressionstests.

## Quellen (öffentliche Projekt-/API-Dokumentation)

- Windhawk CLI, Backup und Modkonfiguration: https://github.com/ramensoftware/windhawk/releases
- Windhawk 2 Mod Settings und Benutzerkonfiguration: https://github.com/ramensoftware/windhawk/wiki/Creating-a-new-mod
- Windows AccentPalette (Einträge in RGBA-Reihenfolge): https://stackoverflow.com/questions/62335152/what-is-the-registry-key-for-the-taskbars-color

## Erweiterte Farbregeln am 09.12.2026

- Die Taskleiste erhält Farben für das Suchfeld, die kompakte Suchschaltfläche, aktive Programme und die Schaltflächen bei Mauszeigerkontakt oder Auswahl. Der Regelsatz umfasst neun Einträge. [Windhawk-Leitfaden zur Taskleiste](https://github.com/ramensoftware/windows-11-taskbar-styling-guide)
- Im Startmenü erhalten Hauptfläche und Smartphone-Bereich getrennte Ziele. Elf Regeln decken außerdem App-Kacheln, Kategorien, Ordner und die Suchleiste ab. Die klassische Hauptfläche hat ein eigenes Selektorziel innerhalb derselben Regel. [Windhawk-Leitfaden zum Startmenü](https://github.com/ramensoftware/windows-11-start-menu-styling-guide)
- Elf Explorer-Regeln decken die Kopfzeile mit Adress- und Suchfeld, Befehlsleiste, Startseite, Galerie und Detailbereich ab. Dateiliste, Seitenleiste und Statusleiste benötigen eine separate Integration. Der Fensterrahmen gehört zur Windows-Akzentintegration. [Windhawk-Leitfaden zum Datei-Explorer](https://github.com/ramensoftware/windows-11-file-explorer-styling-guide)
- Die Migration prüft Benutzerprofil und bisherigen Regelbestand. Sie vermerkt zusätzliche BOCKIS-Schlüssel vor dem Windhawk-Schreibvorgang im Backup. Das ursprüngliche Backup bleibt die Grundlage der Wiederherstellung. Ein belegter neuer Platz mit einer zwischenzeitlich hinzugefügten Benutzerregel stoppt die Migration.
- Die Oberfläche meldet die bestätigte Speicherung der Regeln und verweist zur Sichtprüfung auf das gewählte Windows-Element. Der Windows-11-Trockenlauf mit Windhawk `2.0.0-beta.1` meldete für die Taskleiste 58 geplante Einstellungsänderungen. Ein erneuter Abruf bestätigte den vorherigen Stand. Startmenü- und Explorer-Styler waren lokal nicht installiert. Die sichtbare Wirkung wurde in diesem Durchlauf noch nicht geprüft. Die Projekttestsuite meldete 731 bestandene und einen übersprungenen Test.

## Startmenü-Glyphen, Tastaturfokus und Mod-Status am 09.12.2026

- Die erweiterten Startmenü-Regeln färben die Hintergründe und Beschriftungen angehefteter und empfohlener Apps sowie die Zustände für Mauszeigerkontakt, Auswahl und Tastaturfokus. Die Kacheln verwenden die Original-Logos der Apps. Klassische App-Listen haben eigene Ziele. [Windhawk-Leitfaden zum Startmenü](https://github.com/ramensoftware/windows-11-start-menu-styling-guide)
- Für das Suchfeld verwendet BOCKIS die vorgesehene Schrift-Glyphe. Die Lupe und das Ein/Aus-Symbol erhalten eine kontrastgeprüfte Farbe. Der Tastaturfokus nutzt das Windows-Fokusvisual mit einem kontrastierenden Rand. [Microsoft-Dokumentation zu Fokusvisuals](https://learn.microsoft.com/en-us/windows/apps/design/style/reveal-focus)
- Das Theme Studio zeigt für installierte Mods Version, Aktivierung und Zustand der privaten Benutzerkonfiguration. Ein Prüffehler der Benutzerkonfiguration lässt Version und Aktivierung sichtbar und sperrt die Einrichtung bis zur erneuten Prüfung.
- Tests migrieren sowohl Backups mit fünf als auch mit elf Startmenü-Regeln auf die jetzt 19 Regeln. Die simulierte Abnahme wendet zwei unterschiedliche Projektthemes auf alle drei Elemente einzeln an und stellt anschließend die ursprünglichen Einstellungen wieder her. Ein isolierter Electron-Test überprüfte die Statuszeile auf Deutsch, Englisch und traditionellem Chinesisch. Die Projekttestsuite meldete 734 bestandene und einen übersprungenen Test.
- Der installierte Taskleisten-Styler bestätigte die Regelimporte für TRON und Interstellar jeweils im Trockenlauf. Die Sichtprüfung steht aus. Für Startmenü und Explorer fehlen die jeweiligen Styler auf dem Testrechner.

## Fehler beim automatischen Theme-Wechsel am 09.12.2026

Ein automatischer Theme-Wechsel aktualisiert jeden verwalteten Styler einzeln. Fällt ein Styler aus, bearbeiten die übrigen Styler das neue Theme weiter. Eine teilweise geschriebene Änderung wird nur beim betroffenen Styler auf dessen vorherige Farben zurückgesetzt. Schlägt die Rücknahme fehl oder erkennt BOCKIS einen Konflikt, bleibt der betroffene Sicherungseintrag für die Wiederherstellung erhalten. Die Synchronisierung bleibt aktiv, und die Meldung nennt die fehlgeschlagenen Mods.

Die Regressionstests simulieren einen fehlenden Taskleisten-Styler, einen Fehler nach dem Schreiben und eine vorübergehend fehlgeschlagene Rücknahme. Das Startmenü übernimmt jeweils den Theme-Wechsel. Beim erneuten Wechsel auf dasselbe Theme lädt BOCKIS den wieder verfügbaren Taskleisten-Styler nach, wenn dessen vorheriger Stand bestätigt ist.

## Windows-Styling-Arbeitsbereich am 09.12.2026

- Die Einstellungen öffnen den Arbeitsbereich mit dem Startmenü. Die Reiter Taskleiste, Startmenü, Explorer und Weitere Mods wechseln die Vorschau und die zugehörigen Bedienelemente gemeinsam. Farbentwürfe bleiben pro Bereich auch beim erneuten Öffnen erhalten. Gespeichert und Entwurf lassen sich per Tastatur vergleichen.
- Die Simulation und der Windhawk-Regelgenerator verwenden dieselbe Palettenberechnung. Das Startmenü zeigt Suche, Kategorien, Kacheln, Auswahl, Tastaturfokus und den Smartphone-Bereich. Die Taskleiste zeigt die Suche und aktive Apps. Der Explorer zeigt Tabs, Adressfeld, Suche und Befehlsleiste.
- Neben der Simulation stehen der zuständige Styler, sein Status und ein aufklappbares Theme-Beispiel. Die Vorschau bleibt beim Öffnen sichtbar. Beispielbilder werden erst beim Aufklappen geladen. [Fluent2Inspired](https://github.com/ramensoftware/windows-11-start-menu-styling-guide/tree/main/Themes/Fluent2Inspired), [CleanSlate](https://github.com/ramensoftware/windows-11-taskbar-styling-guide/tree/main/Themes/CleanSlate), [MicaBar](https://github.com/ramensoftware/windows-11-file-explorer-styling-guide/tree/main/Themes/MicaBar)
- Die Aktion des gewählten Bereichs führt bei Bedarf zur Einrichtung. Nach der Einrichtung kehrt der Nutzer zu seinem Entwurf zurück. Das anschließende Anwenden speichert nur den gewählten Bereich und verweist zur Sichtprüfung auf das Windows-Element. Benachrichtigungscenter und Schnelleinstellungen sind mit Beispielen und dem zuständigen Windhawk-Styler im Katalog verlinkt. [WindowGlass](https://github.com/ramensoftware/windows-11-notification-center-styling-guide/tree/main/Themes/WindowGlass)
- Der Electron-Test mit simulierter Windhawk-Schnittstelle prüfte den Ablauf vom Farbentwurf über den Vergleich und das Laden des Startmenü-Beispiels bis zur Einrichtung und gezielten Speicherung. Die eingebettete Ansicht, die Darstellung bei geringer Breite und der Zugriff auf die Windows-Grundfunktionen wurden ebenfalls geprüft. Die Projekttestsuite meldete 736 bestandene und einen übersprungenen Test. Die sichtbare Wirkung an den nativen Windows-Elementen steht für diesen Arbeitsablauf noch zur Abnahme aus.

## Sicherheit

Es werden keine Windows-Aktivierungssperren umgangen. Es werden ausschließlich die explizit gewählten, derzeit unterstützten Einstellungen des Benutzerprofils geändert, soweit dies über die Betriebssystem- bzw. Windhawk-Schnittstellen möglich ist.
