class_name Betreiber
extends Node3D
## Budenbetreiber: Microsoft-Rocketbox-Figur, steht locker da, schaut den Spieler an,
## blinzelt und bewegt beim Sprechen den Mund.

signal spricht(untertitel: String)

var blickziel: Node3D
## Vor add_child setzen: Figurdatei, Texturkürzel und Ordner der Sprachdateien.
var figur_datei := "res://assets/figur/betreiber.fbx"
var kuerzel := "m002"
var stimmen := "res://assets/stimme/"
## Ab dieser Entfernung wird die Figur weder gezeichnet noch bewegt (0 = immer).
var sichtweite := 0.0
## Leichte Färbung der Kleidung, damit gleiche Figuren verschieden aussehen.
var toenung := Color.WHITE
## Fest vorgegebene Bewegung, z. B. "gehen" für Besucher, die herumlaufen.
var bewegung := ""
var hoert_zu := false
var _spieler: AnimationPlayer
var _variante := 0
static var _bibliotheken := {}
var _skelett: Skeleton3D
var _koerper: MeshInstance3D
var _stimme: AudioStreamPlayer3D
var _texte: Dictionary
var _formen := {}
var _bus := 0
var _mund := 0.0
var _blick := 0.0
var _zeit := 0.0
var _blinzeln := 2.0

func _ready() -> void:
	_texte = load("res://data/dialog.json").data.duplicate()
	_texte.merge(load("res://data/dialog_staende.json").data)
	_texte.merge(load("res://data/dialog_besucher.json").data)
	_zeit = randf() * 20.0
	var figur: Node = load(figur_datei).instantiate()
	add_child(figur)
	_skelett = figur.find_children("*", "Skeleton3D", true, false)[0]
	_koerper = figur.find_children("*", "MeshInstance3D", true, false)[0]
	_materialien()
	for i in _koerper.mesh.get_blend_shape_count():
		_formen[String(_koerper.mesh.get_blend_shape_name(i)).trim_prefix("blendShape1.")] = i
	_bewegungen_laden(figur)
	_bus = AudioServer.bus_count
	AudioServer.add_bus(_bus)
	AudioServer.set_bus_name(_bus, "Stimme%d" % _bus)
	_stimme = AudioStreamPlayer3D.new()
	_stimme.bus = "Stimme%d" % _bus
	_stimme.position = Vector3(0, 1.62, 0.15)
	_stimme.unit_size = 6.0
	_stimme.finished.connect(func(): spricht.emit(""))
	add_child(_stimme)

func _materialien() -> void:
	var p := "res://assets/figur/%s_" % kuerzel
	for i in _koerper.mesh.get_surface_count():
		var art: String = _koerper.mesh.surface_get_material(i).resource_name.trim_prefix(kuerzel + "_")
		var m := StandardMaterial3D.new()
		if art == "opacity":
			m.albedo_texture = load(p + "opacity_color.png")
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
			m.roughness = 0.75
		else:
			m.albedo_texture = load(p + art + "_color.jpg")
			m.normal_enabled = true
			m.normal_texture = load(p + art + "_normal.jpg")
			m.roughness = 0.62 if art == "head" else 0.8
			m.metallic_specular = 0.3
			if art == "body":
				m.albedo_color = toenung
		_koerper.set_surface_override_material(i, m)

## Dreht einen Knochen um eine Achse im Raum der Figur.
func _drehe(name: String, achse: Vector3, winkel: float) -> void:
	var i := _skelett.find_bone(name)
	var eltern := _skelett.get_bone_global_pose(_skelett.get_bone_parent(i)).basis.orthonormalized()
	var jetzt := _skelett.get_bone_global_pose(i).basis.orthonormalized()
	_skelett.set_bone_pose_rotation(i, (eltern.inverse() * (Basis(achse, winkel) * jetzt)).get_rotation_quaternion())

## Gemeinsame Bewegungen je Figur, mit der Hüfte auf deren Körpergrösse eingestellt.
func _bewegungen_laden(figur: Node) -> void:
	if not _bibliotheken.has(kuerzel):
		var roh: AnimationLibrary = load("res://assets/bewegung/%s.res" % ("f" if kuerzel.begins_with("f") else "m"))
		var eigene := AnimationLibrary.new()
		var hoehe := _skelett.get_bone_rest(_skelett.find_bone("Bip01")).origin.y
		var vorlage := roh.get_animation("stehen")
		var unterschied := hoehe - (vorlage.track_get_key_value(vorlage.find_track(^"Skeleton3D:Bip01", Animation.TYPE_POSITION_3D), 0) as Vector3).y
		for name in roh.get_animation_list():
			var a: Animation = roh.get_animation(name).duplicate(true)
			var spur := a.find_track(^"Skeleton3D:Bip01", Animation.TYPE_POSITION_3D)
			for k in a.track_get_key_count(spur):
				a.track_set_key_value(spur, k, a.track_get_key_value(spur, k) + Vector3(0, unterschied, 0))
			eigene.add_animation(name, a)
		_bibliotheken[kuerzel] = eigene
	_spieler = AnimationPlayer.new()
	_spieler.add_animation_library("", _bibliotheken[kuerzel])
	_spieler.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	figur.add_child(_spieler)
	_variante = randi() % 2
	_spieler.play("stehen" if _variante == 0 else "warten")
	_spieler.seek(randf() * _spieler.current_animation_length, true)

## Wie schnell die Figur bei dieser Gehbewegung vorankommt (Meter je Sekunde).
func gehtempo(name: String) -> float:
	return float(_spieler.get_animation(name).get_meta("tempo", 1.0))

func stimmhoehe(h: float) -> void:
	_stimme.pitch_scale = h
	_stimme.unit_size = 3.0

func spricht_gerade() -> bool:
	return _stimme.playing

## Sagt einen Satz. Ohne Vorrang wird ein laufender Satz nicht unterbrochen.
func sage(id: String, vorrang := false) -> bool:
	if _stimme.playing and not vorrang:
		return false
	_stimme.stream = load(stimmen + "%s.wav" % id)
	_stimme.play()
	spricht.emit(_texte[id])
	return true

func _forme(name: String, wert: float) -> void:
	if _formen.has(name):
		_koerper.set_blend_shape_value(_formen[name], clampf(wert, 0.0, 1.0))

func _process(delta: float) -> void:
	var auge := get_viewport().get_camera_3d()
	if sichtweite > 0.0 and auge:
		visible = global_position.distance_to(auge.global_position) < sichtweite
		if not visible:
			return
	_zeit += delta
	# Mund: Öffnung nach Lautstärke, Lippenform wechselt laufend (keine echte Lauterkennung)
	var laut := 0.0
	if _stimme.playing:
		laut = clampf(db_to_linear(AudioServer.get_bus_peak_volume_left_db(_bus, 0)) * 3.0, 0.0, 1.0)
	_mund = lerpf(_mund, laut, minf(1.0, delta * 18.0))
	var lippen := ["AA_VI_10_aa", "AA_VI_13_O", "AA_VI_11_E", "AA_VI_12_I", "AA_VI_04_DD"]
	var nr := int(_zeit * 9.0) % lippen.size()
	for i in lippen.size():
		_forme(lippen[i], _mund * 0.7 if i == nr else 0.0)
	_forme("AK_25_JawOpen", _mund * 0.25)
	_forme("AK_44_MouthSmileLeft", 0.18)
	_forme("AK_45_MouthSmileRight", 0.18)
	# Blinzeln
	_blinzeln -= delta
	var lid := 1.0 if _blinzeln < 0.0 else 0.0
	if _blinzeln < -0.12:
		_blinzeln = randf_range(2.0, 5.5)
	_forme("AK_09_EyeBlinkLeft", lid)
	_forme("AK_10_EyeBlinkRight", lid)
	# Körperbewegung: Gehen, Reden, Zuhören oder Stehen
	var soll_bewegung := bewegung
	if soll_bewegung == "":
		if _stimme.playing:
			soll_bewegung = "reden" if _variante == 0 else "erzaehlen"
		elif hoert_zu:
			soll_bewegung = "zuhoeren"
		else:
			soll_bewegung = "stehen" if _variante == 0 else "warten"
	if _spieler.current_animation != soll_bewegung:
		_spieler.play(soll_bewegung, 0.45)
	var kopf := _skelett.find_bone("Bip01 Head")
	_skelett.set_bone_pose_rotation(kopf, _skelett.get_bone_rest(kopf).basis.get_rotation_quaternion())
	_spieler.advance(delta)
	# Blick zum Gegenüber: der Körper dreht sich etwas, der Kopf den Rest
	var soll := 0.0
	if blickziel:
		var d := to_local(blickziel.global_position)
		soll = atan2(d.x, d.z)
		rotation.y = lerp_angle(rotation.y, rotation.y + soll * 0.5, minf(1.0, delta * 0.8))
	_blick = lerp_angle(_blick, clampf(soll * 0.7, -0.8, 0.8), minf(1.0, delta * 3.0))
	if absf(_blick) > 0.01:
		_drehe("Bip01 Head", Vector3.UP, _blick)
