# Medien-Center im Entwicklungsstand

## Navidrome verbinden

1. Im **Medien-Center** den Reiter **Navidrome** wählen.
2. Die Basisadresse eintragen, etwa `https://musik.example.org` oder `https://example.org/music` bei einem Unterpfad. Die Adresse endet vor `/app`, `/rest` oder einem Link zu einem Titel.
3. Bei HTTPS den persönlichen Navidrome-API-Schlüssel ins Passwortfeld einfügen und den Benutzernamen leer lassen. Wenn der Server keine API-Schlüssel unterstützt, Benutzername und Passwort eintragen.
4. **Verbinden** wählen. Nach der Anmeldung lädt die erste Seite der Bibliothek. Eine leere Suche führt wieder zur Titelliste.
5. Nach Titel, Künstler oder Album suchen. Auf einen Titel klicken, um ihn abzuspielen. Der Player wechselt am Titelende zum nächsten Eintrag auf derselben Ergebnisseite. Manche transkodierten Streams unterstützen kein Springen im Titel.

Der Mixer kann die Serveradresse für das Medien-Center vormerken. Die Anmeldung erfolgt im Medien-Center. Beim Wechsel zu YouTube pausiert die Musik. Beim Start eines Navidrome-Titels beendet BOCKIS ein geladenes Video im Link-Player und pausiert hörbare YouTube-Wiedergabe.

### Anmeldung und Datenschutz

BOCKIS speichert die Basisadresse lokal. Zugangsdaten bleiben im Arbeitsspeicher der Sitzung. **Trennen** oder Schließen des Panels beendet die Sitzung. Minimieren erhält sie. Der Audioplayer verwendet eine temporäre lokale Adresse, die beim Titelwechsel oder Trennen ungültig wird.

HTTPS wird empfohlen. Für eine private IPv4-Adresse wie `http://192.168.1.20:4533` oder localhost lässt sich HTTP ausdrücklich zulassen. Das überträgt die Musik, Metadaten und den Anmeldenachweis unverschlüsselt. Diese Option nur im vertrauenswürdigen Netz mit Benutzername und Passwort verwenden. API-Schlüssel erfordern HTTPS.

Falls die Verbindung fehlschlägt, die endgültige Adresse ohne Weiterleitung und das Zertifikat prüfen. Der Server oder Reverse Proxy muss die [Subsonic-Schnittstelle von Navidrome](https://www.navidrome.org/docs/developers/subsonic-api/) mit POST-Anfragen unter `/rest` unterstützen.

## Musik-Mixer mit Wave Link und EarTrumpet

- Unter **Ausgang** das Wiedergabegerät wählen, an das Windows oder EarTrumpet die Musik schickt. Bei Wave Link ist das häufig **Music (Elgato Virtual Audio)**. Die Kanalregler steuern die Windows-Sitzungen dieses Ausgangs. BOCKIS speichert die Auswahl lokal.
- **Automatisch** bevorzugt einen aktiven Elgato-Musikkanal und nutzt sonst das Standardgerät. Bei kurzen Pausen bleibt der Musikkanal ausgewählt.
- **Eingang** auf **Aus – Ausgang messen** lassen, um das Spektrum des ausgewählten Ausgangs zu sehen. Für ein Summensignal stattdessen beispielsweise **Stream Mix** oder **Monitor Mix** wählen. Dann zeigt das Spektrum diesen Eingang, während die Kanalregler beim gewählten Ausgang bleiben.
- Ein Eingang wird erst nach Auswahl aktiviert. Das Spektrum verarbeitet die Audiodaten im Arbeitsspeicher. Beim Ausblenden des Mixers wird die Messung angehalten. Die Eingangswahl wird nicht auf der Festplatte gespeichert.

Die Auswahllisten ändern keine Standardgeräte und keine App-Zuordnungen. Die Windows-Titelanzeige kann auch dann einen Titel zeigen, wenn das gewählte Gerät keinen Ton ausgibt.

## Discord

Im Discord-Panel unter **⋯ → Panel-Setup öffnen → Allgemein → Gerätezugriff** Mikrofon und Kamera getrennt auswählen und speichern. Beide Freigaben sind anfangs ausgeschaltet. Sie gelten für die Hauptseite von `https://discord.com` im jeweiligen Panel. Beim Entziehen einer Freigabe lädt BOCKIS Discord neu und beendet einen aktiven Anruf. Beim Schließen des Panels verfallen die Gerätefreigaben. Der Anmeldestatus bleibt davon unabhängig.

## Überlagerungen

Während ein Menü eine eingebettete Ansicht verdeckt, zeigt BOCKIS ein als **Standbild** gekennzeichnetes Bild. Falls das Fenster kein Bild liefert, erscheint ein Hinweis. Schließen des Menüs stellt die interaktive Ansicht wieder her. BOCKIS speichert diese Vorschau nicht als Datei.
