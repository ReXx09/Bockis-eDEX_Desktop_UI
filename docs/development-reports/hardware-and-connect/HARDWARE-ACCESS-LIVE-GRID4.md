# BOCKIS 1.2.8.1 – Hardware Access & Live Grid 4 (erste Reparaturstufe)

Basis: BOCKIS-1.2.8.1-Connect14-Sensor-Panel-Komplett.zip. Anwendung und Plugin behalten ihre Versionsnummern; Build-BAT, GitHub Actions und Plugin unverändert.

## Live Grid
- Die Live-Belegung basiert auf den sichtbaren DOM-Karten und deren tatsächlichen Rechtecken (inklusive Skalierung des Workspace); der ausgewählte und unsichtbare/minimierte Einträge werden ausgeschlossen. Unbekannte gespeicherte Panel-IDs werden auch aus der allgemeinen gespeicherten Belegung ausgeschlossen.
- Belegte Flächen werden beschriftet. Startpunkte sind optional. Ungültige Ziele zeigen ein vollständiges Rechteck und ggf. die Namen kollidierender Karten. Automatisches Einpassen ist standardmäßig aktiv (Task-Panel ausgenommen). Die Zielauswahl klemmt an den Grenzen der Zielzone.
- Breite und Höhe lassen sich in Grid-Zellen eingeben. Explizite Größenwahl deaktiviert die Wiederverwendung gespeicherter Zonengrößen; diese lassen sich wieder aktivieren. Speichern erst nach Übernehmen. Mindestgröße und Kollisionsprüfung bleiben bestehen.
- Bestehende Randstreifen überlappen an den Ecken absichtlich weiterhin, damit bisher gültige längliche Panels nicht ausgeschlossen werden. Eine gemeinsame Überarbeitung sämtlicher Randzonenpfade ist noch offen.

## Hardware
- Hardware-Helfer fragt PawnIO-Dienststatus über Windows SCM ausschließlich lesend ab und liefert pawnIoService. Installationsstatus und Dienststatus sind getrennt. Auch ein laufender Dienst garantiert keine Sensorwerte.
- Setup: LibreHardwareMonitor -> Laufwerkstemperatur zuordnen. Manuelle Auswahl eines eindeutigen physischen Storage-Temperatursensors pro Laufwerksbuchstabe. Native Werte haben Vorrang, HWiNFO bleibt Fallback. Keine automatische Zuordnung physischer Datenträger anhand von Namen. Fehlende Messwerte werden nicht erfunden.
- SuperIO-Diagnose zählt nun den tatsächlichen Hardwaretyp statt nur den Root-Typ.
- Hardware-Diagnose.ps1 schreibt Hardware-Diagnose-Normal.txt bzw. Hardware-Diagnose-Admin.txt. Nach Neubau BOCKIS und andere Sensorprogramme möglichst für den Vergleich in gleichem Zustand halten; BOCKIS vollständig beenden. Skript einmal in normaler PowerShell im Projektordner und einmal in einer bewusst als Administrator geöffneten PowerShell ausführen:
  powershell.exe -NoProfile -File .\Hardware-Diagnose.ps1
  Die beiden Berichte vergleichen (CPU/Storage/Mainboard). Keine UAC-/Treiber-Sicherheitseinstellungen ändern. Nur vertrauenswürdigen selbst gebauten Helfer erhöht starten.
- Noch nicht umgesetzt: dauerhaft privilegierter Live-Sensorprozess, automatische physische Datenträgerzuordnung, vollständige Hardware-/HWiNFO-Fehlerdiagnose und detaillierte Connect-Renderer-Fehlerdiagnose. CPU-Temperatur auf dem Zielrechner noch nicht bestätigt.

## Tests
- npm test: 409 Tests, 407 bestanden, 0 fehlgeschlagen, 2 übersprungen; 966 Übersetzungsschlüssel je Sprache, Panel-Tour-Prüfung bestanden.
- Chromium-Test der Live-Grid-Oberfläche mit simulierter IPC-Speicherung, unsichtbaren DOM-Karten, Randzonenwechsel und Abbruch. Kein echter Windows-/Electron-/Hardwaretest. Kein .NET-SDK oder PowerShell in der Testumgebung: C# und PowerShell nicht kompiliert/ausgeführt.
