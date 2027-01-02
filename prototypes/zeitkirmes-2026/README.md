# Prototyp: Zeitkirmes 2026

## Hypothese
Ein Jahrmarkt als Jahresrückblick (schätzen, nachlesen, Sichtweisen vergleichen, eigene Haltung
notieren) regt stärker zum Nachdenken an als eine reine Liste von Ereignissen. **Noch nicht mit
Spielern getestet.**

## Starten
Im Ordner `python3 -m http.server` ausführen und `http://localhost:8000` öffnen.
`?webgl` erzwingt WebGL, `?low` schaltet Schatten und Bloom ab.

## Aufbau
- `js/content.js` – alle Inhalte und Quellen (Stand 30.12.2026)
- `js/scene.js` – 3D-Welt (three.js WebGPU, Rückfall auf WebGL), Wetter, Fahrten
- `js/people.js` – Besucher mit Bewegungsaufnahmen und Ragdoll
- `js/shooting.js` – Schützenbude mit Ballistik
- `js/diegetic.js` – Uhr, Stempelkarte, Gewehr und Kreidetafel als Gegenstände
- `js/pathtrace.js` – kleiner Pathtracer im KI-Spiegelkabinett
- `js/app.js` – Steuerung, Panels, Bilanz, Speicherung im Browser
- `js/sound.js` – selbst erzeugter räumlicher Klang
- `assets/` Texturen, Modelle, Bewegungsdaten · `vendor/` three.js (selbst gehostet)
- `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt`

## Gewünschte Eigenschaften und was davon wirklich drin ist
| Wunsch | Umsetzung | Grenze |
|---|---|---|
| Fotorealismus | Foto-Materialien, Nachthimmel als Lichtquelle, Bloom | kein Filmniveau; Figuren und Buden sind einfache Formen |
| Photogrammetrie | gescannte Texturen und Requisiten von Poly Haven | die Buden selbst sind nicht gescannt |
| Raytracing/Pathtracing | Spiegelungen im nassen Boden; echter Pathtracer im Spiegelkabinett | kein Pathtracing der ganzen Welt |
| Motion Capture | Besucher bewegen sich nach CMU-Aufnahmen | 16 Gelenke, keine Gesichter/Finger |
| Ragdoll | angerempelte Besucher und getroffene Stofftiere | vereinfachte Verlet-Physik |
| Ballistik | Fall, Wind, Widerstand, zwei Kaliber, Durchschlag | Spielwerte, nicht vermessen |
| Permadeath | freiwilliger Ein-Leben-Modus löscht Preise und Rekord | Meinungen bleiben immer |
| Time-to-Kill | Ziele fallen meist nach einem Treffer, Zeit wird angezeigt | nur Schiessbude, nie Menschen |
| Recoil | Gewehr zieht hoch, man muss nachführen | – |
| Diegetisches UI | Uhr, Stempelkarte, Magazin, Kreidetafel | oben bleiben Knöpfe (ausblendbar mit H) |
| Immersion / Emergent | räumlicher Klang, Wind und Regen wirken auf Geschosse, Ballons, Glut | – |
| Uncanny Valley | bewusst stilisierte Figuren | – |

## Stand
Geprüft in Chromium ohne Grafikkarte (WebGL): Start, Schiessen und Treffer, Ein-Leben-Modus,
Fahrten, Sturz beim Anrempeln, Speichern (Sitzung als Standard), Pathtracer, Handygrösse,
keine Abrufe von fremden Servern. **Offen:** echte Hardware mit WebGPU, Bildrate, Klang (nicht
angehört), Screenreader, Test mit Spielern, Impressum/Datenschutz ausfüllen, juristische Prüfung.
Screenshots: `production/qa/evidence/zeitkirmes-2026/`.
