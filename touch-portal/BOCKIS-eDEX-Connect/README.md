> **Plugin-Version 16:** [CONNECT-REPARATUR.md](CONNECT-REPARATUR.md) enthält die Diagnose und Einrichtung. Die aktive Panel-Auswahl und Live-Gauges sind in den Abschnitten unten beschrieben.

# BOCKIS eDEX Connect – Installation und Live-Anzeigen (Windows)

## Voraussetzungen und Verbindung

1. Touch Portal Desktop 4.3+ und Node.js 22+ auf demselben PC installieren. Node muss im PATH verfügbar sein (`node --version`). Grafische Plugin-Anzeigen benötigen das Pro Upgrade.
2. Die mitgelieferte `BOCKIS-eDEX-Connect-Version16.tpp` über die Plugin-Importfunktion importieren. Plugin aktivieren und gegebenenfalls Touch Portal neu starten.
3. BOCKIS starten, im Tray-Menü **Touch Portal Connect** aktivieren und **Connect-Token kopieren** wählen.
4. In den Touch-Portal-Plugin-Einstellungen von BOCKIS eDEX Connect den Token einfügen und speichern. Der Token bleibt nach Neustart und erneuter Aktivierung erhalten. Token nicht weitergeben.
5. Tablet wie gewohnt mit Touch Portal Desktop verbinden. Keine Ports freigeben.

## Live-Dashboard als Button

1. Einen Button öffnen, **On Event** wählen.
2. Links nach **When Plug-in State Changes** (When Plugin Value Changes) suchen und das Ereignis hinzufügen, bevor eine Aktion hinzugefügt wird.
3. State **Overview refresh trigger** unter BOCKIS Hardware / eDEX Visuals auswählen. Bedingung **does not change to** wählen und `NEVER_MATCH` eingeben. Dieser Platzhalter wird vom Aktualisierungstrigger nie gesendet.
4. Innerhalb des Ereignisses **Change Visuals By Plug-in State** hinzufügen. Erstes Dropdown: **Icon** (nicht Text Color oder Background Color). Zweites Dropdown: **OVERVIEW hardware panel visual (PNG)** (nicht den Aktualisierungstrigger).
5. Button speichern. Die Aktion wird bei jeder neuen Abfrage ausgelöst, auch wenn der Bildinhalt unverändert bleibt. Optional dieselbe Aktion unter **On Pressed** einrichten, um das aktuelle Bild manuell abzurufen. 

In anderen Plugin-Versionen können die Anzeigenamen abweichen. Wenn der Bildstate dort tatsächlich Dashboard-Bild (Base64) heißt, muss derselbe State in beiden Dropdowns verwendet werden. Für die Overview-Anzeige mit Version 12 gilt die oben beschriebene getrennte Trigger- und Bildauswahl. Im mitgelieferten BOCKIS-Plugin lautet die Bild-ID `com.bockis.edex.connect.visual.overview`.

## Diagnose

Im BOCKIS-Tray Connect Manager / Status öffnen. Der State Connect diagnostic zeigt OK, TOKEN_MISSING, HTTP 401 oder andere Verbindungsfehler. Save local preview = on schreibt overview-preview.png in den Plugin-Ordner. Siehe CONNECT-REPARATUR.md.

## Weitere Anzeigen

Für CPU, GPU, RAM, VRAM, NETWORK, Overview Modules und Live History jeweils einen Button mit dem passenden PNG-State einrichten. Immer denselben State im Ereignis und in der Aktion verwenden. Text-States wie CPU temperature (°C) sind keine Bilder. Visual accent und Overview template auf `auto` setzen, um der BOCKIS-Konfiguration zu folgen.

## Aktive BOCKIS-Panels auswählen (seit Plugin-Version 15)

- Unter **BOCKIS Hardware** die Aktion **Aktives BOCKIS-Panel auswählen** hinzufügen. Das Dropdown wird aus den gespeicherten Panel-Layouts aller Displays befüllt und bei der nächsten API-Abfrage aktualisiert.
- Die States **Panel selected by a Touch Portal button**, **Selected BOCKIS panel ID** und **Panel selection status** zeigen die zuletzt gewählte Panel-Art an. **Active BOCKIS panels** und **Active BOCKIS panel count** zeigen die aktuell verfügbaren Panel-Arten.
- Die Auswahl ist vorerst nur ein globaler Touch-Portal-Zustand. Sie erzeugt, verschiebt oder rendert keine einzelnen BOCKIS-Panels. Dieselbe Panel-Art kann auf mehreren Displays aktiviert sein; die Auswahl unterscheidet diese Instanzen noch nicht.
- `INACTIVE` bedeutet, dass die Auswahl nicht in der aktuellen Panel-Liste enthalten ist; `NO_SELECTION` bedeutet, dass kein Dropdown-Wert übermittelt wurde.

## Live-Gauges (Plugin-Version 16)

- Die Gruppe **Live Gauges** enthält 21 zusätzliche PNG-States für numerische Messwerte. Die vorhandenen Text-States bleiben erhalten.
- Grafiken gibt es für CPU und GPU (Last, Temperatur, Takt, Leistung, Lüfter), Board-Temperatur, RAM und VRAM (Last, Takt, genutzt, gesamt) sowie Netzwerk-Upload und -Download.
- Jede Grafik ist ein eigenes 256 × 256-PNG und wird zusammen mit den übrigen Plugin-States aktualisiert. Fehlende Messwerte werden als `N/V` angezeigt.
- Für einen Button unter **On Event** **When Plug-in State Changes** hinzufügen und den gewünschten **Live Gauges**-State wählen. Danach **Change Visuals By Plug-in State** > **Icon** > denselben State auswählen. Pro Button kann ein anderer Messwert angezeigt werden.

## Fehlerbehebung

- AN EVENT IS REQUIRED: zuerst das Ereignis hinzufügen, dann die Aktion.
- Keine Grafik: Icon statt Text Color wählen; Bildstate prüfen. On Pressed zum manuellen Test verwenden. Pro Upgrade und Plugin-Aktivierung prüfen.
- BOCKIS-States fehlen: Plugin-Version 16 prüfen, Node im PATH prüfen, Touch Portal neu starten. 
- offline: BOCKIS Connect aktivieren und aktuellen Token einfügen. N/V bedeutet kein verfügbarer Messwert; 0 kann ein echter Messwert sein.
- Keine Aktualisierung: Ereignisbedingung und korrekte Trigger-/Bildstate-Auswahl kontrollieren. Einzelgrafiken können weiterhin auf Änderungen ihres eigenen Bildstates reagieren.

Die Schnittstelle ist lokal (127.0.0.1:8765), authentifiziert und schreibgeschützt. Kein Portforwarding. Windows-Praxistest weiterhin offen.

CUSTOM: In BOCKIS Hardware-Monitor > Zahnrad > Panel-Setup > Overview konfigurieren, CUSTOM wählen. Im grafischen Raster ein Modul auswählen oder auf eine freie Position ziehen. Messwert, Anzeigeart und Größe per Dropdown ändern. Bei vollständig belegtem Raster zuerst ein Modul entfernen oder verkleinern. Mit „Layout übernehmen“ den Entwurf bestätigen und mit „Speichern“ im Panel-Setup speichern; JSON-Import und Kopieren bleiben optional. Raster 4 × 3, x/y ab 0, w/h ab 1, Typ dial/bar/number, metric z. B. cpu.temperature. Keine Überlappungen. Touch Portal übernimmt das Layout bei Overview template = auto oder custom.

## Offizielle Dokumentation

- https://www.touch-portal.com/docs/state_values/
- https://www.touch-portal.com/api/index.php?section=description_file_states

Plugin lokal packen: Ordner BOCKIS-eDEX-Connect als ZIP mit diesem Stammordner packen und Dateiendung .tpp verwenden. Node.js ist nicht enthalten.

## Version 12 – PNG-Vorschau und Format

- In den Plugin-Einstellungen: Overview image format = `square` (800 × 800), `landscape` (800 × 450) oder `portrait` (450 × 800). HUD und GRID werden in den schmaleren Formaten neu angeordnet. CUSTOM bleibt proportional erhalten; freie Ränder sind möglich.
- Save local preview = `on` (bei bestehenden Installationen gegebenenfalls manuell setzen). In BOCKIS Hardware-Monitor > Zahnrad > Panel-Setup > Touch Portal · PNG erscheint die zuletzt exportierte Datei und deren Zeitstempel. Sie wird bei geöffnetem Abschnitt regelmäßig gelesen.
- Alternative in Touch Portal 4.7: On Event > Keep Button Icon The Same As External File; die existierende Datei `%APPDATA%\TouchPortal\plugins\BOCKIS-eDEX-Connect\overview-preview.png` auswählen. Diese Methode benötigt keine Base64-Zuordnung.
- Die native Desktop-Editor-Vorschau ist nicht garantiert; auf dem verbundenen Gerät und mit On Pressed testen. Overview PNG status meldet die erzeugte Bildgröße und Bytezahl, keine Empfangsbestätigung.
- Für das gesamte Display: 1 × 1 Grid, Maximize button space an, Group buttons aus, Margin und Spacing auf 0, soweit Touch Portal es zulässt.

## Version 13 – Overview-Konfiguration

- Overview rendering: **Mirror BOCKIS design** übernimmt die BOCKIS-Vorlage und erhält ihre Anordnung in allen Bildformaten. **Adapt layout to screen** ordnet die Instrumente bei Bedarf um. **Independent layout** verwendet die Plugin-Auswahl für Vorlage, Instrumente und Akzent.
- Overview image format: **4:3 Tablet**, **16:9 Landscape**, **1:1 Square**, **9:16 Portrait** oder **Custom resolution**. Benutzerdefinierte Breite/Höhe jeweils 200–1600 px.
- Save local preview einschalten. Das Tray-Menü **Connect Live-Vorschau** zeigt das exportierte PNG unabhängig vom Touch-Portal-Editor.
- Overview PNG status meldet `shared-svg` (gemeinsamer Renderer) oder `fallback` (Plugin-Ersatzgrafik). Die native Editor-Vorschau ist nicht garantiert.
- Für Einstellungen und HWiNFO siehe ../../docs/development-reports/hardware-and-connect/CONNECT13-HWINFO.md im Repository.

### Connect 14 – TRON / ADVANCED
Select **Independent layout**, then **TRON** or **ADVANCED** in Overview template. Choose Overview quality (800/1280/1920 px) and Overview canvas (native or square compatibility). The square canvas pads the dashboard without stretching it. Overview history controls the TRON load charts. The existing PNG state and preview path remain unchanged. If shared rendering fails, the status reports the fallback HUD. Start at 2000 ms; check the image status before increasing resolution/rate. See ../../docs/development-reports/hardware-and-connect/CONNECT14-SENSOR-PANEL.md in the repository for limitations.
