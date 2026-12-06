# BOCKIS Typografie & Rahmenpaket 1.0

## Neue Rahmenstile

`panelStyle`: `square`, `rounded`, `glass` (bestehend) sowie `chamfer`, `double`, `brackets`, `minimal`, `glow`, `heavy` (neu). Ausgewählte Rahmen wirken auf Desktop-Karten, nicht auf Windows, Windhawk oder modale Dialoge. Der Preview-Bereich im Theme Studio zeigt den Rahmen sofort, vor dem Speichern.

**Hinweis:** Beim abgeschnittenen Rahmenstil `chamfer` wird die Form von Panel-Karten per `clip-path` angepasst. Die äußersten 12 px werden abgeschnitten. Bitte auf Windows vor allem Popup-Menüs, Griffleisten und kleine Panels kontrollieren.

## Typografie

Die Panel-Schrift wird jetzt auch für `--font_main_light` gesetzt, damit die Modulbeschriftung konsistent bleibt. Der Terminal-Font bleibt unabhängig. Schriftart und Rahmen werden in der Theme-Datei gespeichert. Bereits vorhandene benutzerdefinierte Schriftfamilien bleiben beim Laden im Auswahlfeld erhalten.

Bestehende Projektfonts: Rajdhani, Share Tech Mono, Press Start 2P. Windows-Systemschriften wie Segoe UI, Cascadia Mono oder Consolas werden nur benutzt, wenn sie auf dem Gerät vorhanden sind.

### Optionales, offen lizenziertes Font-Paket

Der **Quellcode-ZIP liegen keine neuen Schriftdateien bei**. Wer mehr Schriften offline verwenden möchte, kann einmalig im Quellprojekt `npm run fonts:install` ausführen (alternativ unter Windows `Install-Theme-Fonts.bat` doppelklicken). Der Befehl lädt 11 ausdrücklich ausgewählte Schriftfamilien (Orbitron, Oxanium, Exo 2, Chakra Petch, Electrolize, Titillium Web, Fira Mono, JetBrains Mono, IBM Plex Mono, Source Code Pro, Space Mono) aus dem offiziellen Google-Fonts-GitHub-Repository zum festgelegten Revisionsstand herunter und speichert die jeweilige OFL-Lizenz unter `assets/fonts/optional/licenses/`. Er wird **nicht automatisch** mit `npm install` oder `npm run dist` ausgeführt. Der offizielle GitHub-Actions-Workflow führt den opt-in Download jedoch ausdrücklich vor dem öffentlichen Windows-Build aus, sodass Release-Installer das kuratierte Fontpaket zusammen mit den zugehörigen Lizenzen enthalten können. Heruntergeladene Schriftdateien werden nicht ins Git-Repository committed. Ein lokal gebauter Installer kann die lokal vorhandenen optionalen Fontdateien enthalten, sofern sie beim Build vorhanden sind. Die Lizenzen müssen bei einer Weitergabe mitgeliefert werden.

Ohne optionale Fontdateien zeigen die neuen Auswahlfelder Namen an, aber Electron verwendet eine lokale Ersatzschrift, bis die Schrift auf Windows installiert oder im optionalen Paket vorhanden ist. Dies gilt auch für die Live-Vorschau. Der Download benötigt eine Internetverbindung und Zugriff auf GitHub.

## Tests unter Windows 11

1. Ein bestehendes Theme öffnen, ohne es zu überschreiben.
2. Jeden Rahmenstil wählen; direkt unter den Eingabefeldern und in der Live-Vorschau prüfen.
3. `chamfer` und `brackets` mit geöffneter Panel-Menüleiste testen.
4. Panel- und Terminal-Font unabhängig ändern, danach unter einem neuen Theme-Namen speichern, neu laden und eDEX-Desktop-Vorschau zurücksetzen.
5. Optional Font-Pack installieren und nach Neustart die gerenderten Schriftfamilien prüfen.
6. Bestehende Themes ohne `panelStyle` und eigene lokale Schriftfamilien prüfen.

Kein Windows-11-/Electron-GUI-Laufzeittest in der Prüfungsumgebung durchgeführt.
