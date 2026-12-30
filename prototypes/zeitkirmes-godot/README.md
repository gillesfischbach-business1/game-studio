# Zeitkirmes 2026 – Windows-Fassung (Godot 4.7.2)

Erster spielbarer Ausschnitt: Festplatz bei Nacht, Schützenbude und ein Budenbetreiber, der spricht.
Die Browser-Fassung in `../zeitkirmes-2026/` bleibt die Vorlage für Texte und Regeln.

## Spielen und bauen
- Starten: diesen Ordner mit Godot 4.7.2 öffnen und F5 drücken.
- EXE bauen: `godot --headless --path . --export-release Windows ../../../build/Zeitkirmes.exe`
- Testen: `godot --path . -- --test=<Bilderordner>` (schiesst selbst und prüft die Treffer)
- Stimmen neu erzeugen: `werkzeuge/stimmen_erzeugen.py <piper.exe> <thorsten-Stimme v1.0.0>`

## Steuerung
WASD gehen · Maus umsehen · E Gewehr nehmen · Linke Maustaste schiessen · R nachladen ·
Q Kaliber wechseln · F reden (dann 1–3) · Esc zurück / Pause

## Stand und Grenzen
- Gemessen auf GeForce GTX 770, 4K-Bildschirm: rund 46 Bilder pro Sekunde im Testlauf.
- Der Mund bewegt sich nach der Lautstärke, nicht nach den einzelnen Lauten.
- Noch nicht dabei: die elf Stände, das stille Zelt, Fahrten, Ein-Leben-Modus, Speichern, Regen.
- Noch nicht mit Spielern getestet. Lizenzfragen sind nicht juristisch geprüft.
