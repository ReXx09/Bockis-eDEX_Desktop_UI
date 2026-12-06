# BOCKIS 4.9.5 – Herausgeber und Installationsgröße

Basis: 1.2.14.0 / Windows Installer Hotfix. Keine Änderung der Anwendungs-ID, Version, Update-URL, Signaturprüfung, Oberfläche oder Laufzeit-Abhängigkeiten.

## Herausgeber

- `package.json`: `author` von `bananamax9113` auf `ReXx09` geändert. Electron Builder leitet daraus den Company-/Publisher-Wert des NSIS-Installers ab.
- `scripts/build-tron-installer.js`: `AssemblyCompany` aus dem Paket-Autor für den grafischen Setup-Bootstrapper.
- `hardware-monitor/BockisHardwareMonitor.csproj`: `Company` und `Authors` auf `ReXx09`.
- `NOTICE.md`: Herausgeber dieser Weiterentwicklung ergänzt; Originalprojekt, Urheber- und Lizenzhinweise bleiben erhalten.
- Keine Vorgabe eines anderen Zertifikat-Publishers (`publisherName`); dieser Wert gehört zur Signaturprüfung und muss zu einem realen Zertifikat passen.

Für die Windows-Liste der installierten Apps ist ein erneuter Build und eine Installation des korrigierten Setups notwendig. Die Änderung allein signiert keine Dateien und verändert keinen bereits installierten Registry-Eintrag.

## Größe

Die Benutzeranzeige meldet 449 MB. Ein fertiger Installer und ein Installationsordner liegen in dieser Testumgebung nicht vor. Eine genaue Aufteilung dieser 449 MB ist daher nicht möglich.

Die Paketkonfiguration enthält Electron 44.9.1 (Chromium, Node.js, DLLs, Sprachressourcen), xterm.js/node-pty und eine vollständig eigenständige, komprimierte .NET-8-win-x64-Sensor-EXE einschließlich LibreHardwareMonitorLib. Die beiden Laufzeiten sind wahrscheinliche Hauptgrößentreiber. Es wird keine separat installierte .NET-8-Runtime benötigt.

Gemessener logischer Umfang der Quellressourcen im Ausgangsarchiv: assets 9,52 MiB; src 1,96 MiB; lib 0,37 MiB; main.js und preload.js zusammen 0,18 MiB. Einschließlich package.json und nach den expliziten Ausschlüssen von Altfenstern umfassen diese ausgewählten Dateien zusammen rund 12,02 MiB. Das ist keine Messung der fertigen app.asar: generierte Schriftdateien, Abhängigkeiten, ASAR-Metadaten usw. kommen hinzu. docs (45,82 MiB) und test (12,89 MiB) sind nicht als App-Payload konfiguriert. Rainmeter und beide Windhawk-Setup-Dateien sind in den NSIS-Installer eingebettete optionale Installationsprogramme; sie sind nicht als dauerhafte BOCKIS-App-Ressourcen konfiguriert. Sie können das Setup bzw. separate Installationen vergrößern, nicht direkt den BOCKIS-Installationsordner.

## Exakte Messung auf Windows

Im Quellprojekt mit Node.js:

```powershell
npm run size:report
npm run size:report -- "C:\Pfad\zum\installierten\Bockis-eDEX Desktop UI"
npm run size:report -- --json
```

Ohne Pfadangabe wird `dist/win-unpacked` untersucht. Mit dem tatsächlichen Installationspfad ist die Messung direkt an der installierten Version möglich. Das Werkzeug ist read-only und summiert logische Dateigrößen, folgt keinen symbolischen Links/Junctions, zeigt Komponenten und die 20 größten Dateien. Es misst keine Registry-Schätzung, keine NTFS-Clusterbelegung und keine Nutzerdaten oder externen Programme außerhalb des gewählten Ordners.

## Tests

`npm test` mit Node 22.16.0: 606 Tests, 604 bestanden, 0 fehlgeschlagen, 2 übersprungen; 3 neue Tests zu Herausgeber, Größenaufschlüsselung und symbolischen Verknüpfungen. i18n und Panel-Tour-Prüfungen im pretest bestanden. Kein nativer Windows-Build in dieser Umgebung. Der zuvor gelieferte Windows-Hotfix bleibt erhalten. Die fehlenden Core-Fonts werden weiterhin über den bestehenden Build-Ablauf geprüft und nachgeladen. Keine Größenreduktion durch Entfernung von Komponenten vorgenommen; zunächst echte Größenmessung, danach gezielte Bewertung.
