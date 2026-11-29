# BOCKIS Hardware-Monitor 2.0 – Theme, Ansichten und Netzwerkauswahl

## Änderungen

- Hardware-Kacheln beziehen ihre Hintergrundfarbe jetzt aus der aktuellen eDEX-Paneloberfläche (`--card-bg` / `--panel-bg`) mit nur 5 % Akzentbeimischung. Linien, Diagramme und Messbalken folgen der Theme-Akzentfarbe; der Text folgt der Theme-Textfarbe. Die eigene weinrote Einfärbung bei roten Akzenten wurde entfernt.
- CSS-Containerabfragen und ein dichtes 12-Spalten-Raster verteilen sichtbare Kacheln dynamisch auf breite, mittlere und schmale Panelgrößen. Kleine Panels können weiterhin vertikal scrollen; Werte werden nicht zum Vergrößern des gesamten Panels gezwungen.
- Im **Panelmenü → Setup** für den **Hardware-Monitor** stehen für CPU, GPU, RAM, VRAM, Laufwerke, Netzwerk und Lüfter drei Ansichten bereit: **Detailliert**, **Kompakt**, **Ausblenden**. Diese Optionen sind unabhängig voneinander und wirken nach **Speichern**.
- Der Netzwerkbereich zeigt **nur einen** Adapter: automatisch den mit den aktuell höchsten verfügbaren Übertragungswerten oder einen im Setup ausgewählten Adapter. Ist ein manuell ausgewählter Adapter nicht mehr vorhanden, wird temporär der aktivste verfügbare Adapter angezeigt; die gespeicherte Auswahl bleibt erhalten.
- Das Hardware-Monitor-Setup ist dreisprachig (Deutsch, Englisch, traditionelles Chinesisch). Der gespeicherte Konfigurationsblock `hardwareDashboard` ist Bestandteil der normalen `organizer-settings.json` und bleibt über Neustarts erhalten.
- Vorhandene GPU-Auswahl im Hardware-Monitor und automatische Sensor-Aktualisierung bleiben bestehen.

## Technik

`src/panels/hardware-dashboard-options.js` stellt gemeinsam für Renderer und Settings-Store einen Validierer und die Netzwerkauswahl bereit. `src/panels/hardware-dashboard.js` rendert ausschließlich sichtbare Abschnitte, behandelt die kompakten Modi und hält Snapshot-Daten für Neurendern nach Setup-Änderungen bereit. `assets/css/mod_hardwareInspector.css` enthält die responsiven Tile-Styles. Die Setup-Bedienung und Anwendung gespeicherter Optionen liegen in `src/renderer.js`.

## Manuelle Prüfschritte unter Windows 11

1. Hardware-Monitor mit einem Theme öffnen, das eine abweichende Hintergrund- und Akzentfarbe nutzt. Panels und Messanzeigen sollten diese Farben übernehmen.
2. Im Setup CPU=Kompakt, GPU=Detailliert, Laufwerke=Ausblenden, Netzwerk=Kompakt einstellen, speichern. Prüfen, ob alle Abschnitte richtig reagieren und keine leeren Lücken bleiben.
3. Im Setup Automatisch als Netzwerkverbindung wählen: Das Panel sollte genau einen Adapter zeigen. Danach eine erkannte Ethernet-/WLAN-Verbindung direkt auswählen.
4. Panel schmaler und breiter ziehen. Bei schmalem Panel müssen die Kacheln umbrechen und scrollbar bleiben; Gauge und Bedienelemente dürfen nicht horizontal aus dem Panel ragen.
5. eDEX neu starten und gespeicherte Einstellungen, Mehrmonitor-Darstellung sowie das Umschalten der GPU prüfen.

## Einschränkungen

Die bevorzugte Verbindung wird über die aktuell gemessene Netzwerkaktivität gewählt. Eine sichere Unterscheidung zwischen physisch verbundenen, virtuellen und VPN-Adaptern ist anhand der bisherigen Sensordaten nicht immer möglich. Darum existiert die manuelle Adapterauswahl. Sensorwerte stehen weiterhin nur zur Verfügung, wenn die Hardware-Monitor-Hilfskomponente Zugriff hat.

Ein vollständiger visueller Electron-/Windows-Laufzeittest ist in der vorliegenden Linux-Prüfungsumgebung nicht möglich.

## Übernahme in dein Repository

Empfohlen ist `Bockis-eDEX-Hardware-Monitor-2.0-Update.zip`: Direkt in den vorhandenen Projekt-Hauptordner entpacken und vorhandene Dateien ersetzen. Das Paket ändert nur die oben genannten Quellcodedateien. Es enthält keine binären Schriften; bereits vorhandene `assets/fonts/*.ttf` bleiben bei der Update-Installation unangetastet.

Das separate Gesamtprojektarchiv enthält den übrigen Quellcode, aber ebenfalls keine binären Font-Dateien. Bei einem frisch entpackten Gesamtprojekt müssen die bereits rechtmäßig vorhandenen Schriftdateien aus deiner ursprünglichen Repository-Kopie in `assets/fonts/` übernommen werden, bevor die Release-Vorabprüfung und `npm run dist` erfolgreich sind.
