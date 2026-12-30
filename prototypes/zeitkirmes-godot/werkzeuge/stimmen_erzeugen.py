"""Erzeugt aus data/dialog.json die Sprachdateien mit Piper.

Aufruf: python stimmen_erzeugen.py <piper.exe> <stimme.onnx>
"""
import json
import pathlib
import subprocess
import sys

projekt = pathlib.Path(__file__).resolve().parent.parent
piper, stimme = sys.argv[1], sys.argv[2]
ziel = projekt / "assets" / "stimme"
ziel.mkdir(parents=True, exist_ok=True)
texte = json.loads((projekt / "data" / "dialog.json").read_text(encoding="utf-8"))
for name, text in texte.items():
    if name.startswith("frage_"):
        continue  # Fragen stellt der Spieler, sie werden nicht vertont
    subprocess.run([piper, "--model", stimme, "--output_file", str(ziel / f"{name}.wav")],
                   input=text.encode("utf-8"), check=True, capture_output=True)
    print(name, (ziel / f"{name}.wav").stat().st_size)
