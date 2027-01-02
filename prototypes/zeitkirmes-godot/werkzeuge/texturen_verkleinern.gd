extends SceneTree
## Wandelt die grossen TGA-Texturen der Figur in kleinere Dateien für das Spiel um.
## Aufruf: godot --headless -s texturen_verkleinern.gd -- <TGA-Ordner> <Zielordner>

func _init() -> void:
	var a := OS.get_cmdline_user_args()
	for datei in DirAccess.get_files_at(a[0]):
		if not datei.ends_with(".tga"):
			continue
		var bild := Image.load_from_file(a[0].path_join(datei))
		if bild.get_width() > 1024:
			bild.resize(1024, 1024, Image.INTERPOLATE_LANCZOS)
		var name := datei.get_basename()
		var fehler: int
		if name.ends_with("opacity_color"):
			fehler = bild.save_png(a[1].path_join(name + ".png"))
		else:
			fehler = bild.save_jpg(a[1].path_join(name + ".jpg"), 0.92)
		print(name, " ", fehler)
	quit()
