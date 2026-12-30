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
- `js/scene.js` – 3D-Welt (three.js WebGPU, Rückfall auf WebGL)
- `js/app.js` – Steuerung, Panels, Bilanz, Speicherung im Browser
- `js/sound.js` – selbst erzeugte Musik und Geräusche
- `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt`

## Stand
Geprüft in Chromium ohne Grafikkarte (WebGL): Start, Stände, Meinung speichern und löschen,
Handygrösse. **Offen:** Test auf echter Hardware mit WebGPU, Bildrate, Klang (nicht angehört),
Screenreader, Test mit Spielern, juristische Prüfung der Lizenz.
Screenshots: `production/qa/evidence/zeitkirmes-2026/`.
