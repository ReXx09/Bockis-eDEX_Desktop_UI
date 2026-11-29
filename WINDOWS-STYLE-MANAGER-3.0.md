# BOCKIS Windows Style Manager 3.0

## Ziel und Einstieg

`Einstellungen → Theme Studio → Windows Style Integration` zeigt die Taskleiste, das Startmenü und den Datei-Explorer als getrennt bearbeitbare Elemente. Alle Farbregler und die illustrative Live-Vorschau funktionieren **ohne** Windhawk. Die Vorschau schreibt keine Windows-Registrywerte, verändert keine eDEX-Themes und führt keine Windhawk-Aktion aus.

Im einfachen Modus stehen pro Element zwei Farbquellen zur Wahl:
- „eDEX-Theme“ folgt den aktuellen Theme-Farben.
- „Eigene Farben“ erlaubt separate Akzent-, Hintergrund- und Textfarben.

Entwürfe werden im aktuellen Studiofenster und nach Möglichkeit lokal gespeichert, **nicht** als angewandte Windows-Stile. „Entwurf verwerfen“ stellt die zuletzt bestätigten BOCKIS-Windhawk-Präferenzen wieder her. Die vorhandenen fortgeschrittenen Windhawk-Funktionen sind in „Erweiterte Windhawk-Einstellungen und Mod-Status“ eingeklappt.

## Anwenden – bewusste Zustimmung in jeder Stufe

Die Schaltfläche „Dieses Windows-Element anwenden“ öffnet zunächst nur einen Einrichtungsdialog. Der Dialog verwendet den Status der ausgewählten Komponente und handelt ausschließlich nach einer weiteren Benutzeraktion:

1. **Windows nicht verfügbar**: keine Installation oder Änderung.
2. **Windhawk 2.0 Beta fehlt**: „Verifizierten Windhawk-Installer öffnen“ – Download nur nach Bestätigung. Der Release-Installer ist auf die offizielle GitHub-Version `2.0.0-beta.1`, Dateigröße und SHA-256-Prüfsumme festgelegt. HTTPS-Weiterleitungen sind auf erlaubte offizielle GitHub-Release-Hosts beschränkt. Ein bereits vorhandenes Windhawk 1.x darf nur nach einer **separaten Upgrade-Bestätigung** verändert werden. BOCKIS startet den geprüften Installer sichtbar, führt ihn aber nicht silent aus und umgeht keine Windows-Bestätigungen.
3. **Passender Styler fehlt oder ist deaktiviert**: BOCKIS bietet ausschließlich das ausgewählte Modul zur Einrichtung über die offiziell unterstützte Windhawk-2.0-CLI an. Bei nicht unterstützter Modulversion wird Windhawk geöffnet; kein ungefragtes Upgrade.
4. **Alles bereit**: Nach nochmaliger ausdrücklicher Bestätigung wird ausschließlich das ausgewählte Windows-Element mit BOCKIS-eigenen Farbregeln gestaltet. Nicht ausgewählte Mods und ihre gespeicherten Präferenzen bleiben unverändert.

Nach Abschluss des Windhawk-Setups kann der Nutzer „Erneut prüfen“ drücken. Es gibt keinen automatischen Download und keine Hintergrundinstallation beim Öffnen des Theme Studios. „Später/Abbrechen“ und Escape schließen den Einrichtungsdialog und erhalten den aktuellen Entwurf.

## Technische Integration

- `src/theme-studio.js` – neue, jederzeit bearbeitbare Oberfläche, Mini-Vorschau, Draft-Status und Einrichtungsdialog
- `src/theme-studio.css` – Darstellung und responsive Bedienung
- `src/windows-style-flow.js` – reine, getestete Zustandsauswahl für Runtime / Mod / Anwenden
- `lib/windhawk-runtime-on-demand.js` – SHA-256-geprüfter On-Demand-Installer, HTTPS-Host-Validierung, Größenlimit, sicherer temporärer Download
- `main.js` – vertrauenswürdige IPC-Endpunkte, Zustimmungs- und Besitzprüfungen
- `preload.js` – eingeschränkte, explizite Aktionen
- `lib/windhawk-color-sync.js` – Mod-spezifische Transaktionen, Sicherung und Wiederherstellung bestehender Regeln
- `test/windows-style-manager-3.test.js` – Entscheidungsbaum, Installer-Schutz, Mod-Isolation und UI-/IPC-Regression
- `src/locales/{en,de,zh-Hant}.json` – Texte in allen unterstützten Sprachen

Die im vorherigen Projekt verfügbare alternative Windhawk-Farbsynchronisierung (alle drei Mods) bleibt im erweiterten Bereich erhalten. Der neue einfache Editor braucht dagegen nur den aktuell gewählten Styler. Die Wiederherstellungsfunktion bleibt auch für teilweise verwaltete Mod-Gruppen verfügbar.

## Wichtige Grenzen

Windhawk 2.0.0-beta.1 ist eine **Vorabversion**. Es gibt noch keinen abgeschlossenen Windows-11-End-to-End-Test für den Download, den Windhawk-Installationsdialog, die CLI-Mod-Einrichtung und den tatsächlichen Explorer-/Taskleisten-Effekt. Windhawk kann je nach Build und vorhandenen Mods nicht alle XAML-Elemente modifizieren. Die Vorschau ist eine Modellansicht, kein Livebild echter Windows-Fenster. Nicht aktiviertes Windows wird weder aktiviert noch umgangen.

Das vorhandene Farbbackup und die Konfliktprüfung sind weiterhin aktiv; fremde Regeln werden nicht absichtlich überschrieben. Bei vorhandenen Windhawk-Mod-Konflikten muss die Wiederherstellung vor weiteren Änderungen geprüft werden. BOCKIS führt **keine automatische Deinstallation** von Windhawk oder seinen Mods durch.

## Windows-11-Handtest

1. Ohne Windhawk: Regler und Vorschau nutzen; „Abbrechen“ testen; prüfen, dass keine Installation gestartet wurde.
2. Erst beim Klick auf „Anwenden“ muss die Windhawk-2.0-Beta mit eigener Zustimmung angeboten werden.
3. Mit Windhawk 1.7.3: Upgrade ausdrücklich ablehnen; die alte Version muss unverändert bleiben.
4. Beta installieren, dann „Erneut prüfen“; nur Taskbar Styler auswählen und einrichten.
5. Taskleistenfarbe speichern. Startmenü/Explorer dürfen weder installiert noch verändert werden.
6. Einen zweiten Styler einzeln nachrüsten; vorhandene Taskleisten-Stile müssen erhalten bleiben.
7. BOCKIS-eigene Stile über den erweiterten Bereich deaktivieren und wiederherstellen.
8. Farbe editieren, Einrichtung abbrechen, Studio schließen/öffnen: Entwurf prüfen.
9. Unter Windows 11 Home/Pro und mit vorhandenen Windhawk-Mods die tatsächliche Darstellung und Wiederherstellung überprüfen.
