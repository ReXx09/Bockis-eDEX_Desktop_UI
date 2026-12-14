# Live-Szenen für BOCKIS eDEX

Öffne **Einstellungen → Design → Hintergrund & Effekte**. In der Galerie stehen die drei Szenen an erster Stelle. Beim Überfahren mit der Maus zeigt die zentrale Vorschau das Motiv im Seitenverhältnis des aktuellen Monitors. Klicke auf eine Kachel, probiere **Szenen animieren** aus und bestätige mit **Einstellungen speichern**. Über **Gespeichert anzeigen** kannst du den Entwurf mit dem zuletzt gespeicherten Zustand vergleichen.

| Motiv | Standbild im Projekt | Bewegung in BOCKIS |
| --- | --- | --- |
| Lichtportal | `assets/wallpapers/gateway.png` | Gegenläufige Lichtbögen und Impulse auf den Leuchtbahnen |
| Glutspur | `assets/wallpapers/ember.png` | Funken in der Gischt, pulsierende Reflexe und Lichtspuren |
| Nebelstadt | `assets/wallpapers/citadel.png` | Wolken, fallendes Wasser und Brückenlichter |

Glutspur hat 1882 × 836 Pixel. Lichtportal und Nebelstadt haben je 1881 × 836 Pixel. Die Darstellung füllt den Bildschirm ohne Verzerrung. Bei einem schmaleren Bildschirm werden die Seiten symmetrisch beschnitten. Die vorhandenen 18 Muster bleiben erhalten. Die drei neuen Bilder haben jeweils eine eigene Farbpalette.

## Desktop und Windows

- Ein eigenes Windows-Hintergrundbild hat Vorrang. Um eine Szene zu sehen, lösche die Bildauswahl in den Einstellungen. Die Bilddatei bleibt erhalten.
- Der eigenständige Desktop unterstützt unterschiedliche Szenen je Monitor. Ein vorhandener Monitorhintergrund hat Vorrang vor der globalen Auswahl. Der Bewegungsschalter gilt gemeinsam für alle Monitore.
- Im Windows-Overlay liefert Windows das gemeinsame Standbild. Nur die dazu passenden Effekte werden darübergelegt. Dadurch bleiben die Windows-Symbole sichtbar. Verwende den eigenständigen Desktop für getrennte Szenen.
- Die Animation läuft in BOCKIS. Ausgeblendete Fenster pausieren die Effekte. Bei aktivierter Systemoption für reduzierte Bewegung bleibt das Bild statisch. Beim Beenden gelten die bisherigen Einstellungen zur Wiederherstellung des Windows-Hintergrunds.

## Eigene Motive ergänzen

Die Szenen sind im gemeinsamen Katalog `src/renderer/background-designs.js` aufgeführt. Für ein weiteres Motiv ergänze die ID, den Anzeigenamen, die Bildbreite und -höhe in Pixeln, das zugehörige PNG sowie die Namen in den drei Sprachdateien. Erzeuge anschließend die Sprachskripte mit `node scripts/i18n-build.js`.

Die Lichtquellen und Bewegungspfade in `src/renderer/scene-wallpapers.js` beziehen sich auf das gesamte Motiv mit einer Breite von 820 Koordinateneinheiten und der zum Originalbild passenden Höhe. Die Animationen in `src/renderer/scene-wallpapers.css` verwenden Deckkraft und Transformationen. Der Bildausschnitt und die Bewegungsebene teilen sich den gleichen SVG-Koordinatenraum. Beim Hinzufügen eines Motivs auch die Katalog- und Vorschautests ergänzen.

## Bildentwürfe

Die folgenden Entwurfsbeschreibungen gehören zu den drei neu erzeugten Standbildern. Die Bewegungen sind separat in der Anwendung programmiert.

<details>
<summary>Glutspur mit Lichtjet</summary>

![Detailansicht des Lichtjets](images/glutspur-jet-cover.png)

Das Titelbild zeigt eine separat erstellte Nahaufnahme. Auf dem Desktop und in der Live-Vorschau erscheint das ausgewählte Panorama mit dem Piloten vor der roten Stadt. Die breiten Flügel tragen rote Leuchtstreifen. Die Gischt steigt hinter der rechten Flügelspitze auf. Die gespeicherte Szenen-ID bleibt `ember`.

</details>

<details>
<summary>Nebelstadt</summary>

Create a single original cinematic science fiction desktop wallpaper. Wide horizontal panoramic 2.25:1 composition at the highest supported landscape resolution, edge-to-edge image, no letterboxing. Live-action blockbuster environment cinematography, physically plausible high-end VFX, architectural scale, very fine surface micro-detail, controlled highlights, filmic high dynamic range, exquisite atmospheric depth. Elegant retrofuturist digital world with minimalist luminous seams like the design language of Tron Legacy and Ares, but invent a completely new location and composition. This will sit behind desktop panels. Keep the left and right edges deep and calm, put the focal action near the middle third of the width and close to mid-height, make it crop well for both 16:9 and ultrawide. No text, graphics, interface, lettering, title, watermark, people or logos, no recognizable characters or film location. No multiple panels. An ethereal teal-blue cyber metropolis emerging from an ocean of low fog in a vast crystalline mountain basin at dawn. High aerial oblique view. At the middle of the image, a dense and varied island city built upon enormous stepped obsidian hexagonal platforms, flanked by impossibly tall thin glass spires, each with a few exquisitely fine icy cyan glowing edge strips, cascading waterfalls of vapor. Suspended luminous transit bridges lead in from the dark lower corners across the chasm, countless small city lights; near the edges angular precipices partly obscured by moving mist. Multiple layers of distant mountains and monumental dark towers fading into mist. Behind the skyline a narrow break of soft, opalescent pale gold daylight streaming through low clouds from the right contrasting against a dark petrol-teal storm, long volumetric sun rays, restrained deep navy palette with electric turquoise architectural circuitry. Moody film quality, monumental, mysterious, ravishingly beautiful.

</details>

<details>
<summary>Lichtportal</summary>

Create a single original cinematic science fiction desktop wallpaper. Wide horizontal panoramic 2.25:1 composition at the highest supported landscape resolution, edge-to-edge image, no letterboxing. Live-action blockbuster environment cinematography, physically plausible high-end VFX, architectural scale, very fine surface micro-detail, controlled highlights, filmic high dynamic range, exquisite atmospheric depth. Elegant retrofuturist digital world with minimalist luminous seams like the design language of Tron Legacy and Ares, but invent a completely new location and composition. This will sit behind desktop panels. Keep the left and right edges deep and calm, put the focal action near the middle third of the width and close to mid-height, make it crop well for both 16:9 and ultrawide. No text, graphics, interface, lettering, title, watermark, people or logos, no recognizable characters or film location. No multiple panels. A magnificent freestanding luminous energy ring framed by two pairs of dark, off-axis, angled black obelisks in an infinite mirror-black technological plain. Perfectly frontal wide-angle symmetrical composition. The open nearly circular hoop at the vanishing point centered at x=50%, y=42%, occupying about 49% of the total image HEIGHT, fully visible and surrounded by negative space. Its rim is suspended, very fine and bright, ice cyan, with small traces of molten peach-orange plasma running along the right-hand rim, scattered sparks, a deep dark cosmos visible inside. Broken wisps of cyan low ground fog at base. A cold indigo and midnight blue night sky with sparse stars, subtle nebula filaments, faint distant mountains and a sliver of rose on the horizon. Hard architectural industrial deck surfaces, polished bevels, wet reflections, precision etched circuit patterns with stunning delicate long cyan and a few fine orange illuminated power lines in extreme perspective leading from bottom foreground to ring. Clear geometry and hard-surface precision, tranquil awe. No city buildings in the middle.

</details>

