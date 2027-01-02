extends SceneTree
## Packt die Rocketbox-Bewegungen (MIT) in eine kleine Datei: nur Knochendrehungen und die Hüfthöhe.
## Aufruf: godot --headless --path . -s werkzeuge/bewegungen_bauen.gd -- <Ordner mit den .max.fbx>

const NAMEN := {"stehen": "idle_neutral_01", "warten": "idle_neutral_02", "reden": "gestic_talk_neutral_01",
	"erzaehlen": "gestic_talk_neutral_02", "zuhoeren": "gestic_listen_neutral_01", "gehen": "walk_neutral_01", "schlendern": "walk_stroll_01"}

func _init() -> void:
	var ordner := OS.get_cmdline_user_args()[0]
	for g in ["m", "f"]:
		var bibliothek := AnimationLibrary.new()
		for name in NAMEN:
			var dok := FBXDocument.new()
			var zustand := FBXState.new()
			var fehler := dok.append_from_file(ordner.path_join("%s_%s.max.fbx" % [g, NAMEN[name]]), zustand)
			assert(fehler == OK)
			var szene: Node = dok.generate_scene(zustand, 30.0)
			var spieler: AnimationPlayer = szene.find_children("*", "AnimationPlayer", true, false)[0]
			var a: Animation = spieler.get_animation(spieler.get_animation_list()[0]).duplicate(true)
			var tempo := 0.0
			for i in range(a.get_track_count() - 1, -1, -1):
				var ist_huefte := str(a.track_get_path(i)) == "Skeleton3D:Bip01"
				if a.track_get_type(i) != Animation.TYPE_ROTATION_3D and not (ist_huefte and a.track_get_type(i) == Animation.TYPE_POSITION_3D):
					a.remove_track(i)
				elif a.track_get_type(i) == Animation.TYPE_POSITION_3D:
					var n := a.track_get_key_count(i)
					tempo = (a.track_get_key_value(i, n - 1).z - a.track_get_key_value(i, 0).z) / a.length
					# Auf der Stelle gehen: vorwärts bewegt das Spiel die Figur selbst
					for k in n:
						a.track_set_key_value(i, k, Vector3(0, a.track_get_key_value(i, k).y, 0))
			a.loop_mode = Animation.LOOP_LINEAR
			a.set_meta("tempo", tempo)
			a.optimize()
			bibliothek.add_animation(name, a)
			print(g, " ", name, " ", snappedf(a.length, 0.1), " s, Tempo ", snappedf(tempo, 0.01))
			szene.free()
		DirAccess.make_dir_recursive_absolute("res://assets/bewegung")
		print("gespeichert ", ResourceSaver.save(bibliothek, "res://assets/bewegung/%s.res" % g, ResourceSaver.FLAG_COMPRESS))
	quit()
