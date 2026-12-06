# Connect 13 und HWiNFO – Installations- und Diagnosehinweise

Basis: Unified Live Grid 3.0, Anwendung 1.2.8.1. Build-BAT und GitHub Actions unverändert.

## Installation

1. BOCKIS und Touch Portal beenden; Projekt und Benutzereinstellungen sichern.
2. Komplett-ZIP in leeren Ordner entpacken, Build-BOCKIS.bat ausführen (der C#-Helfer muss neu gebaut werden).
3. Setup.exe installieren; Plugin Version 13 aus touch-portal importieren, Touch Portal neu starten. Token prüfen.
4. Overview rendering = Mirror BOCKIS design, Overview template = Automatic (BOCKIS), Overview image format = 4:3 Tablet (oder passendes Geräteformat), Save local preview einschalten.
5. Tray > Connect Live-Vorschau. Der State Overview PNG status sollte shared-svg melden; fallback bedeutet Ersatzgrafik.

## HWiNFO

HWiNFO Sensorfenster geöffnet lassen; Configure Sensors > HWiNFO Gadget > Enable reporting to Gadget; gewünschte Temperatursensoren mit Report value in Gadget freigeben. Namen nicht ändern. Registry nur lesend verwendet: HKCU/HKLM SOFTWARE\HWiNFO64\VSB.

Hardware-Monitor > Zahnrad > HWiNFO · Sensorzuordnung. CPU, Mainboard und jeden gewünschten Laufwerksbuchstaben anhand von Gerätename und Sensorlabel zuordnen. Speichern übernimmt; Schließen verwirft den Entwurf. Keine automatische Zuordnung physischer SSDs zu Buchstaben, keine Änderung an WigiDash. LibreHardwareMonitor und seine manuellen Zuordnungen haben Vorrang. Bei fehlender eindeutiger Zuordnung bleibt N/V. Zwei Partitionen derselben SSD können bewusst denselben Sensor verwenden.

Diagnose: not-configured (kein Registry-Schlüssel), stale (älter als 15 Sekunden), updating (Änderung während Abfrage), no-matching-temperature (keine eindeutigen gültigen Celsiuswerte), unavailable (kein Zugriff), ready (eindeutige Temperaturwerte). Sensor-IDs werden aus Registry-Hive, Sensorname und Label gebildet; bei Umbenennung neu zuordnen. Mehrdeutige Namen werden nicht angeboten.

Windows-Eingabeaufforderung: reg query HKCU\SOFTWARE\HWiNFO64\VSB (alternativ HKLM). Kein Shared-Memory-Lizenzlimit wird umgangen.

## Testgrenzen

Node-Tests mit simulierten Registry-Daten und Touch-Portal-Empfänger; kein echter Windows-Hardwarezugriff, kein C#-Build (dotnet fehlt), keine echte Touch-Portal-4.7-Installation. Die Temperaturursache am konkreten PC ist noch nicht bestätigt. Die gemeinsame SVG-Ausgabe verwendet Arial als Fallback; keine garantierte Pixelidentität.

Referenzen: https://www.touch-portal.com/api/index.php?section=description_file_settings und https://docs.rainmeter.net/tips/hwinfo/
