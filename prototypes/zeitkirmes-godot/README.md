# Zeitkirmes 2026 – Windows-Fassung (Godot 4.7.2)

Festplatz bei Nacht: Schützenbude, elf Stände zu Themen des Jahres 2026, das stille Zelt und das Riesenrad.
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
- Am Riesenrad (Kasse vorne links) steht die Bilanz „Mein 2026“ und man kann eine Runde mitfahren.
- Antworten bleiben nur mit dem Haken „merken“ auf diesem PC gespeichert, sonst sind sie beim Beenden weg.
- Noch nicht dabei: Kettenkarussell, herumlaufende Besucher, Ein-Leben-Modus, Regen.
- Noch nicht mit Spielern getestet. Lizenzfragen sind nicht juristisch geprüft.
