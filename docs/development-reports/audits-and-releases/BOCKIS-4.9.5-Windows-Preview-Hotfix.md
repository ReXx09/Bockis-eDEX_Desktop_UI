# BOCKIS 4.9.5 / 1.2.14.0 – Windows-Installer-Hotfix

## Befund

Der Windows-Build bricht in `test/core-security494.test.js` (Tests ab Zeilen 53 und 59) bei `lib/file-preview.js` ab: `Datei wurde ersetzt` statt erfolgreicher Vorschau bzw. `zu groß`. Windows/Node/libuv kann für pfadbasiertes `lstat` die Gerätekennung 0 melden, während `fstat` eine gültige Volumenkennung liefert. Das ist eine plausible und durch Simulation reproduzierte Erklärung für den konkreten Screenshot; keine Messung der tatsächlichen Windows-Dateimetadaten des Anwenders.

## Reparatur

- Nur unter Windows ist eine fehlende Volumenkennung (0) zulässig, sofern eine übereinstimmende, nicht nullwertige Datei-ID und ein übereinstimmender, positiver Erstellungszeitstempel vorliegen. Bekannte unterschiedliche Volumenkennungen werden weiterhin abgelehnt.
- Im Ausnahmefall wird der ursprüngliche Pfad nach dem Öffnen erneut per lstat geprüft. Geänderte Identität und symbolische Verknüpfungen werden abgelehnt.
- Auf anderen Plattformen bleibt der ursprüngliche dev/ino-Vergleich erhalten. Die Größenbegrenzung (2 MiB), Dateitypprüfung, begrenzte Leseoperation und Handle-Freigabe bleiben unverändert.
- Die Ausnahme ist keine vollständige native Windows-Dateiidentitätsgarantie bei konkurrierenden externen Änderungen; Dateisysteme ohne verwertbare Datei-ID/Erstellungszeit werden im Ausnahmefall weiterhin abgewiesen.
- Keine Tests abgeschaltet, kein Installer-Bypass, keine Änderungen an Settings oder Build-Version. Der unveröffentlichte RC4 bleibt 1.2.14.0 / 4.9.5; das Archiv trägt den Zusatz Windows-Installer-Hotfix.

## Prüfung

Node 22.16.0 unter Linux: 22/22 gezielte Tests bestanden, vollständiges `npm test`: 603 Tests, davon 601 bestanden, 0 fehlgeschlagen, 2 übersprungen. Sieben neue Regressionstests, inklusive Windows-Metadaten-Simulation, tatsächlicher Dateiinhalte und wachsender Datei, abweichender Datei-ID, bekannter unterschiedlicher Volumenkennungen und nachträglich ersetztem Pfad. Die beiden ursprünglichen Tests bleiben unverändert. Ein zusätzlicher GitHub-Actions-Workflow für Windows/Node 22 und 24 ist enthalten, wurde hier nicht ausgeführt.

## Lokaler Windows-Build

Kleinen Hotfix in den bestehenden Projektordner entpacken (den Ordner mit `Build-BOCKIS.bat`, `lib` und `test`); Dateien ersetzen, keine bestehenden Fonts oder anderen Daten löschen. Alternativ vollständiges Quellarchiv neu entpacken. Im Projektordner zuerst:

```bat
node --test test\core-security494.test.js test\windows-preview-hotfix.test.js
npm test
```

Wenn beide Prüfungen erfolgreich sind, `Build-BOCKIS.bat` normal erneut starten. Die vorhandene Font-Wiederherstellung bleibt aktiv. Native Windows-Tests und Installer-Erstellung sind hier nicht ausgeführt worden. Der vollständige Quellstand enthält weiterhin nicht alle erforderlichen Schriftdateien; bei Bedarf wie bisher `npm run fonts:core` verwenden. Dieser Fix ist keine Freigabe eines fertigen Installers.
