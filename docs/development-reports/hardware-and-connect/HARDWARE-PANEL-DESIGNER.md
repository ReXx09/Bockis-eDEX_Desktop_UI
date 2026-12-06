# BOCKIS Hardware Panel Designer – Entwicklungsstand 0.9

Hardware-Monitor → Overview → Overview konfigurieren → CUSTOM.

- Modul im Raster auswählen oder über die Modulauswahl wählen.
- Per Drag-and-drop verschieben oder X/Y wählen. Breite und Höhe über Dropdowns einstellen.
- Messwert und Darstellung (Rundanzeige, Balken, Zahlenwert) auswählen.
- Module hinzufügen, entfernen oder Layout zurücksetzen. Bei vollem Raster zunächst Platz schaffen.
- Änderungen erscheinen in der lokalen Vorschau; erst „Layout übernehmen“ speichert sie.
- Optional JSON anzeigen und kopieren oder ein JSON-Array importieren; ungültige oder überlappende Layouts werden abgewiesen.
- Touch Portal übernimmt das gespeicherte Layout über die bestehende Connect API, sofern CUSTOM bzw. auto gewählt ist. Die integrierte Installationshilfe bleibt verfügbar.

Noch offen: mehrere benannte Profile, frei platzierbare Verlaufsmodule, Windows/Electron- und Touch-Portal-Praxistest. Plugin-Version 11 verwenden: CUSTOM-Layout und Connect-Verbindungsdiagnose sind dort gemeinsam enthalten.
