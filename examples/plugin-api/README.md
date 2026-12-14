# BOCKIS Plugin-API v1

Diese Entwicklervorschau verbindet externe Programme mit dem lokalen BOCKIS-Desktop. Die App startet keine Programme aus dem Manifest. Die Paketverwaltung für Themes, Panels, Hintergründe und Icons bleibt unverändert. Für dieses Beispiel brauchst du eine Desktop-Version mit Plugin-API und Node.js ab 20.

## Statusbeispiel ausprobieren

1. Öffne in BOCKIS mit Strg + Umschalt + P die Aktion „Plugin API“. Sie führt zu Touch Portal Connect. Aktiviere Connect.
2. Füge den Inhalt der Datei `manifest.json` in den Bereich „Plugin-API v1“ ein. Klicke auf „Rechte prüfen“. Das Beispiel liest Hardwaredaten, Panelnamen und Themes.
3. Klicke auf „Freigeben und Schlüssel kopieren“. Der Schlüssel steht einmalig in der Zwischenablage. Gib ihn nur dem ausgewählten Programm. Name und Version sind Selbstauskünfte des Plugins.
4. Öffne PowerShell im Ordner dieses Beispiels und führe den folgenden Block aus. Er liest den Schlüssel aus der Zwischenablage und entfernt ihn nach dem Test aus der Prozessumgebung.

```powershell
$env:BOCKIS_PLUGIN_TOKEN = (Get-Clipboard -Raw).Trim()
Set-Clipboard -Value ""
try { node ./status.mjs }
finally { Remove-Item Env:BOCKIS_PLUGIN_TOKEN }
```

Der Zwischenablageverlauf kann Kopien enthalten. Widerrufe den Testzugang nach Gebrauch. Bei Verlust oder geänderten Rechten widerrufe die alte ID und erteile eine neue Freigabe. Connect anhalten pausiert alle Zugriffe. Ein Neustart erhält die Freigaben. BOCKIS speichert nur den SHA-256-Hash des zufälligen Schlüssels in `plugin-access-v1.json` im App-Datenverzeichnis.

## Schnittstelle

Basisadresse `http://127.0.0.1:8765/v1/plugin`. Authentifizierung über `Authorization: Bearer <Plugin-Schlüssel>`. Nur lokale Clients ohne Origin-Header. Der bestehende Touch-Portal-Zugang bleibt auf `/v1/hardware` beschränkt. Keine Portfreigabe einrichten.

| Methode und Pfad relativ zur Basis | Berechtigung | Ergebnis |
| --- | --- | --- |
| GET (Basis ohne abschließenden Schrägstrich) | gültiger Schlüssel | API-Version, App-Version, ID und Rechte |
| GET /hardware | hardware.read | Zustand, Messzeit, CPU, GPU, RAM und VRAM, sofern verfügbar |
| GET /panels | panels.read | Gespeicherte Paneltypen aller Monitore, zusammengefasst mit ID und Bezeichnung |
| GET /themes | themes.read | Aktives Theme und verfügbare Namen |
| POST /themes | themes.control | Aktiviert ein installiertes Theme global, z. B. `{"name":"tron"}` |
| GET /audio | audio.read | Windows-Sitzungen des Standardausgangs mit ID, App-Name, PID, Lautstärke und Stummschaltung |
| POST /audio | audio.control | Setzt für eine Sitzung `{"id":"…","action":"volume","value":35}` oder `{"id":"…","action":"mute","value":true}` |

POST verwendet `application/json` mit maximal 4096 Byte. Lautstärke ist ganzzahlig von 0 bis 100. Sitzungs-IDs können nach einem Neustart einer Audio-App wechseln. Lies deshalb vor einer Änderung die aktuelle Liste. Die Leserechte sind separat zu beantragen. Der Beispielclient schreibt keine Werte.

HTTP 400 bezeichnet ungültige Daten, 401 einen fehlenden oder ungültigen Zugang, 403 fehlende Rechte, 404 eine unbekannte Route, 413 zu große Daten, 415 einen falschen Medientyp, 429 einen beschäftigten Mixer und 503 eine nicht verfügbare Funktion.

## Manifest

Die fünf Felder aus `manifest.json` sind Pflicht. Die ID beginnt mit einem Kleinbuchstaben und enthält 2 bis 48 Kleinbuchstaben, Ziffern oder Bindestriche. Die Versionsnummer enthält drei numerische Komponenten. Rechte aus der Tabelle dürfen jeweils einmal vorkommen. Zusätzliche Felder, URLs oder Skripte werden nicht als Plugin-Code geladen. Die Prüfung kontrolliert das Format, sie bestätigt keine Herausgeberidentität.
