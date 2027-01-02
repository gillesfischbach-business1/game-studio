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
var _geste := 0.0
var _skelett: Skeleton3D
var _koerper: MeshInstance3D
var _stimme: AudioStreamPlayer3D
var _texte: Dictionary
var _formen := {}
var _ruhe := {}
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
	_haltung()
	for name in ["Bip01 Spine1", "Bip01 Head", "Bip01 L Forearm", "Bip01 R Forearm"]:
		var i := _skelett.find_bone(name)
		_ruhe[name] = _skelett.get_bone_pose_rotation(i)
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

## Die Figur wird mit abgespreizten Armen geliefert; hier hängen sie locker herunter.
func _haltung() -> void:
	_drehe("Bip01 L UpperArm", Vector3.BACK, deg_to_rad(-33))
	_drehe("Bip01 R UpperArm", Vector3.BACK, deg_to_rad(33))
	_drehe("Bip01 L Forearm", Vector3.RIGHT, deg_to_rad(-14))
	_drehe("Bip01 R Forearm", Vector3.RIGHT, deg_to_rad(-14))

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
	if sichtweite > 0.0 and blickziel:
		visible = global_position.distance_to(blickziel.global_position) < sichtweite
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
	# Atmen, leichtes Wiegen und Blick zum Spieler
	_skelett.set_bone_pose_rotation(_skelett.find_bone("Bip01 Spine1"), _ruhe["Bip01 Spine1"])
	_skelett.set_bone_pose_rotation(_skelett.find_bone("Bip01 Head"), _ruhe["Bip01 Head"])
	_drehe("Bip01 Spine1", Vector3.RIGHT, sin(_zeit * 1.6) * 0.012)
	_drehe("Bip01 Spine1", Vector3.BACK, sin(_zeit * 0.45) * 0.015)
	# Beim Reden bewegt sich ein Unterarm mit
	_geste = lerpf(_geste, 1.0 if _stimme.playing else 0.0, minf(1.0, delta * 3.0))
	var arm := "Bip01 R Forearm" if fmod(_zeit, 14.0) < 7.0 else "Bip01 L Forearm"
	for name in ["Bip01 L Forearm", "Bip01 R Forearm"]:
		_skelett.set_bone_pose_rotation(_skelett.find_bone(name), _ruhe[name])
	_drehe(arm, Vector3.RIGHT, -_geste * (0.75 + 0.25 * sin(_zeit * 3.1)))
	if blickziel:
		var d := to_local(blickziel.global_position)
		var soll := atan2(d.x, d.z)
		rotation.y = lerp_angle(rotation.y, rotation.y + soll * 0.5, minf(1.0, delta * 0.8))
		_blick = lerp_angle(_blick, clampf(soll * 0.7, -0.8, 0.8), minf(1.0, delta * 3.0))
		_drehe("Bip01 Head", Vector3.UP, _blick)
