# Zeitkirmes 2026 – Windows-Fassung (Godot 4.7.2)

Festplatz bei Nacht: Schützenbude, elf Stände zu Themen des Jahres 2026 und das stille Zelt.
Die Gasse mit den Ständen liegt vom Start aus hinter dir.
Die Browser-Fassung in `../zeitkirmes-2026/` bleibt die Vorlage für Texte und Regeln.

## Spielen und bauen
- Starten: diesen Ordner mit Godot 4.7.2 öffnen und F5 drücken.
- EXE bauen: `godot --headless --path . --export-release Windows ../../../build/Zeitkirmes.exe`
- Testen: `godot --path . -- --test=<Bilderordner>` (schiesst selbst und prüft die Treffer)
- Stimmen neu erzeugen: `werkzeuge/stimmen_erzeugen.py <piper.exe> <thorsten-Stimme v1.0.0>`

## Steuerung
WASD gehen · Maus umsehen · E Gewehr nehmen · Linke Maustaste schiessen · R nachladen ·
Q Kaliber wechseln · F reden (dann 1–3) · E an einem Stand mitmachen · Esc zurück / Pause

## Stand und Grenzen
- Der Mund bewegt sich nach der Lautstärke, nicht nach den einzelnen Lauten.
- Automatischer Testlauf (30.12.2026, GTX 770): alle Stände, Stempel und das Zelt ohne Fehler,
  je nach Lauf 37 bis 62 Bilder pro Sekunde in der Gasse. Bedienung mit Maus und Tastatur ist noch nicht von Hand geprüft.
  Im Testlauf gab es kein Audiogerät, der Klang ist also ungehört.
- Stempel und Ansichten werden nicht gespeichert; beim Beenden sind sie weg.
- Noch nicht dabei: Fahrten, Ein-Leben-Modus, Speichern, Regen.
- Noch nicht mit Spielern getestet. Lizenzfragen sind nicht juristisch geprüft.
