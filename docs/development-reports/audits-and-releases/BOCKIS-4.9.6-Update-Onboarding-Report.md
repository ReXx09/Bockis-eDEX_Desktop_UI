# BOCKIS 1.2.15.0 / Unified Settings 4.9.6 – Update Onboarding

Basis: BOCKIS 1.2.14.0, 4.9.5 ReXx09 Edition inklusive Windows-Dateivorschau-Hotfix. Keine Änderung der Clean-Settings-Kategorien, keine zusätzliche Vorschau.

## Befund

`lib/settings-store.js` speichert `firstRun.completed` dauerhaft. `src/renderer.js` öffnet den Einrichtungsassistenten nur bei `completed === false` auf dem Hauptmonitor. Die vorherige Version hatte keinen Versionsvergleich für diese Entscheidung; das NSIS-Paket verwendet `deleteAppDataOnUninstall: false`. Updates sollten die Benutzerdaten behalten, lösten aber keinen erneuten Erststart aus. Ein explizit konfiguriertes Start-Preset konnte bereits beim Start die Arbeitskonfiguration ersetzen.

## Neuer Startablauf

- Neue bzw. noch nicht eingerichtete Profile: ursprünglicher Erststart-Assistent; Version wird registriert, Benutzerentscheidungen bleiben getrennt.
- Bereits eingerichtetes Profil ohne Versionsmarkierung (Migration von 4.9.5) oder höhere Anwendungsversion: nativer Auswahl-Dialog vor dem Start-Preset und vor dem Erstellen der Monitorfenster. `Aktuelle Arbeitskonfiguration behalten` ist vorausgewählt, `BOCKIS Standard` verlangt eine weitere Bestätigung, `Eigenes Preset` zeigt die vorhandenen Presets seitenweise. Ohne Benutzer-Presets wird diese Option nicht angezeigt. Abbrechen/später entscheiden lässt die Auswahl für den nächsten Start offen. In diesem Start wird kein altes automatisches Start-Preset angewendet.
- Bestätigte Auswahl: Sicherung `organizer-settings.before-preset-release-<Version>.json` (pro Version einmalig), dann atomarer Settings-Schreibvorgang mit neuer Version und `tourPending:true`. Bei Schreibfehler bleibt die alte Datei bestehen. Die explizite Auswahl stellt den nächsten Start auf die letzte Arbeitskonfiguration; dies wird im Dialog angekündigt. Ein Benutzer kann später wieder bewusst ein Start-Preset festlegen.
- Normaler Neustart derselben Version bzw. Downgrade: kein neuer Auswahl-Dialog. Nach erfolgreicher Auswahl startet die Update-Tour nur auf dem Hauptmonitor. Abschluss, Überspringen, Escape oder Übergabe an ein Einstellungsmenü bestätigen die Tour für diese Version. Bei einem Abbruch des Prozesses oder fehlgeschlagener Bestätigung bleibt die Tour offen. Die ursprüngliche Einrichtung und Panel-Tour-Einstellungen werden nicht zurückgesetzt. Eine noch offene Tour der höheren Version wird bei einem Downgrade nicht angezeigt.

## Geschütztes Standard-Preset

`lib/release-onboarding.js` erstellt bei jedem Laden eine unabhängige Arbeitskopie der mitgelieferten `DEFAULTS` (Preset-Scope). Es gibt keinen veränderbaren Standard-Datensatz in der Benutzer-Preset-Liste. Die IPC-Operation `apply-standard` akzeptiert keine mitgelieferten Werte; allgemeine Renderer-Patches können weder die Benutzer-Preset-Liste noch die Versionsmarkierung direkt überschreiben. Unter Verwaltung → Presets steht eine separate Aktion „BOCKIS Standard laden (schreibgeschützt)“. Vor manueller Anwendung werden die bisherige Arbeitskonfiguration gesichert und alle Monitor-Layouts durch das adaptive Standard-Layout ersetzt. Der Layout-Revisionszähler wird erhöht, sodass veraltete Layout-Schreibvorgänge abgewiesen werden. TRON, Standardraster, Standardzonen und Dock-Einstellungen werden geladen. Die vorhandene adaptive Planung ermittelt die Panelanordnung für jeden Monitor. Der Benutzer darf anschließend die Arbeitskopie verändern und als eigenes Preset speichern.

Nicht Teil des Standard-Presets: Benutzer-Presets, Sprachwahl, SSH-Verbindungsprofile, Autostart, Windows-Theme-/Integrationszustand, Leistungsprofile, Favoriten, Sensorzuordnungen und Kalenderdaten. Keine System-Installationsaktionen durch die Auswahl. Die vorhandenen Benutzer-Presets behalten ihren bisherigen Umfang und ihre bisherige Mehrmonitor-Semantik.

## Tourguide und Release-Pflege

`src/first-run/first-run.js` verwendet den bestehenden Spotlight-Tourguide mit vier Update-Schritten: neuer Versionsstart, geschütztes Standard-Preset, zentrale Settings, Touren und Hilfe. Deutsch, Englisch und traditionelles Chinesisch sind vollständig. Für künftige Releases muss bei jeder Änderung von `displayVersion` auch der Update-Tourinhalt gepflegt werden; die Anwendung kann nicht selbstständig aus beliebigen Quellcodeänderungen neue Erklärungen generieren. Kein Download fremder Update-Inhalte.

## Prüfung

- `npm test`: 614 bestanden, 0 fehlgeschlagen, 2 übersprungen (616 insgesamt).
- 10 neue Regressionstests für Versionswechsel, Neuinstallation, Erhalt von Benutzer-Presets und Maschinenwerten, Standard-Preset, dialogische Auswahl inklusive Abbruch und Seitenwechsel, atomare Fehlerbehandlung, IPC-Schutz und Tour-Verknüpfung.
- Chromium-Komponententest mit echten Tourguide-JavaScript/CSS und simuliertem IPC: deutscher Update-Titel, Vor/Zurück, vier Schritte, Abschluss, direkter Sprung zu Presets, ursprüngliche Tour und Escape erfolgreich. Kein JS-Laufzeitfehler in diesem Test. Keine vollständige Settings-/Windows-End-to-End-Prüfung in diesem Lauf.
- 1.389 kanonische Übersetzungsschlüssel vollständig; Panel-Tour-Manifest gültig.
- Paket- und Windows-Version konsistent: 1.2.15 / 1.2.15.0; Publisher weiterhin ReXx09.
- Release-Preflight blockiert weiterhin die fünf fehlenden Originalschriftarten und drei Font-Lizenzen im Quellarchiv. Keine Prüfung deaktiviert. Kein kompilierter/signierter Installer geliefert.

## Native Windows-Abnahme

1. Den bestehenden 4.9.5-Profilordner sichern; ein Benutzer-Preset anlegen und die Arbeitskonfiguration davon unterscheiden.
2. 1.2.15.0 neu bauen (oder den Quellpatch in den bestehenden Projektordner übernehmen) und über die bestehende Installation installieren. Prüfen, ob die Benutzerdaten erhalten bleiben.
3. Beim ersten Start „Behalten“ wählen; Layout bleibt erhalten. Tour beenden, neu starten: keine erneute Auswahl. Mit Kopie des alten Profils erneut „Standard“ bzw. „Eigenes Preset“ und „Später“ testen.
4. Zwei Monitore mit unterschiedlichen Auflösungen prüfen; Standard-Layout wird pro Monitor adaptiv erzeugt, Update-Tour erscheint nur auf dem Hauptmonitor.
5. Prüfen, ob vorhandene Presets unverändert sind und der Standard nicht über Update/Löschen geändert werden kann. Backup-Datei vor der Anwendung überprüfen.
6. Beim nächsten höheren Release mit gepflegtem Tourinhalt muss der Dialog erneut erscheinen.

Sicherungen enthalten die bisherige Settings-Datei einschließlich privater Konfigurationen. Sie bleiben im lokalen Benutzerprofil. Vor einer manuellen Wiederherstellung BOCKIS beenden und zuerst den aktuellen Zustand sichern; keine Sicherungen öffentlich teilen.
