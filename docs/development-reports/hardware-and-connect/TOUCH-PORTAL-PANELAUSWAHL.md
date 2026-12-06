# Touch Portal: aktive BOCKIS-Panels auswählen

## Ziel

Touch-Portal-Buttons sollen verfügbare BOCKIS-Panel-Arten auswählen können. Diese Stufe bildet nur die Auswahl ab; sie erzeugt, verschiebt oder rendert keine Panel-Instanzen.

## Umsetzung

- Die authentifizierte, schreibgeschützte Connect-Antwort enthält `activePanels` als reduzierte Liste aus Panel-ID und Anzeigename.
- Die Liste entsteht aus den bekannten Panel-IDs in den gespeicherten Layouts aller Displays. Unbekannte IDs, leere Werte und ungültige Layout-Container werden ignoriert; gleiche Panel-Arten werden dedupliziert.
- Plugin-Version 15 aktualisiert die Touch-Portal-Choice-Liste dynamisch und stellt eine Aktion „Aktives BOCKIS-Panel auswählen“ bereit.
- Die Aktion akzeptiert nur einen Wert aus der aktuellen Choice-Liste. States melden verfügbare Panel-Arten sowie ID, Name und Status der letzten Auswahl. Wird eine Auswahl inaktiv, wird sie als `INACTIVE` ausgewiesen.
- Die Auswahl ist global und unterscheidet nicht zwischen gleichartigen Panels auf verschiedenen Displays.

## Geänderte Bereiche

- `lib/touch-portal-connect.js`: Panel-Katalog und reduzierte Metadaten in der API-Antwort.
- `touch-portal/BOCKIS-eDEX-Connect/entry.tp`: Auswahlaktion, Zustände und Plugin-Version 15.
- `touch-portal/BOCKIS-eDEX-Connect/plugin.js`: dynamische Choice-Updates und validierte Aktionsverarbeitung.
- Touch-Portal-Anleitungen, Connect-Manager-Einrichtungstext und Sprachkataloge.

## Prüfung

- `node --test test/touch-portal-connect.test.js`: 6 Tests bestanden.
- `npm test`: 655 bestanden, 1 übersprungen, 0 fehlgeschlagen; i18n- und Panel-Tour-Prüfungen ebenfalls erfolgreich.
- `BOCKIS-eDEX-Connect-Version15.tpp`: Version 15, alle 10 enthaltenen Plugin-Dateien stimmen mit dem Quellordner überein.
- Ein echter Touch-Portal-Editor- und Tablet-Praxistest ist separat erforderlich.
