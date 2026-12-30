class_name Welt
extends Node3D
## Festplatz bei Nacht: Himmel, Boden, Lichterketten, Riesenrad, Nachbarbuden.

var rad: Node3D
var _gondeln: Array[Node3D] = []
var _zeit := 0.0

static func material(farbe: Color, rauh := 0.7, metall := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = farbe
	m.roughness = rauh
	m.metallic = metall
	return m

static func foto_material(name: String, kacheln := Vector3.ONE, farbe := Color.WHITE) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	var p := "res://assets/tex/%s_" % name
	m.albedo_texture = load(p + "diff.jpg")
	m.albedo_color = farbe
	m.normal_enabled = true
	m.normal_texture = load(p + "nor.jpg")
	m.roughness_texture = load(p + "rough.jpg")
	m.uv1_triplanar = true
	m.uv1_scale = kacheln
	return m

static func leuchtend(farbe: Color, staerke := 3.0) -> StandardMaterial3D:
	var m := material(farbe)
	m.emission_enabled = true
	m.emission = farbe
	m.emission_energy_multiplier = staerke
	return m

static func netz(eltern: Node3D, form: Mesh, mat: Material, pos: Vector3, dreh := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = form
	mi.material_override = mat
	mi.position = pos
	mi.rotation = dreh
	eltern.add_child(mi)
	return mi

static func kasten(eltern: Node3D, groesse: Vector3, mat: Material, pos: Vector3, dreh := Vector3.ZERO) -> MeshInstance3D:
	var b := BoxMesh.new()
	b.size = groesse
	return netz(eltern, b, mat, pos, dreh)

static func kugel(eltern: Node3D, radius: float, mat: Material, pos: Vector3) -> MeshInstance3D:
	var s := SphereMesh.new()
	s.radius = radius
	s.height = radius * 2.0
	s.radial_segments = 20
	s.rings = 12
	return netz(eltern, s, mat, pos)

static func licht(eltern: Node3D, pos: Vector3, farbe: Color, energie: float, reichweite: float, schatten := false) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.position = pos
	l.light_color = farbe
	l.light_energy = energie
	l.omni_range = reichweite
	l.shadow_enabled = schatten
	eltern.add_child(l)
	return l

func _ready() -> void:
	_himmel()
	kasten(self, Vector3(90, 0.2, 140), foto_material("cobblestone_floor_08", Vector3(0.35, 0.35, 0.35), Color(0.75, 0.75, 0.8)), Vector3(0, -0.1, 20))
	_riesenrad(Vector3(9, 0, -34))
	_bude(Vector3(-10, 0, -6), 0.9, Color(0.16, 0.45, 0.62))
	_bude(Vector3(10, 0, -5), -0.9, Color(0.55, 0.38, 0.1))
	_bude(Vector3(-11, 0, 4), 1.5, Color(0.3, 0.18, 0.5))
	_bude(Vector3(11, 0, 5), -1.5, Color(0.12, 0.45, 0.25))
	for z in [3.0, 9.0]:
		lichterkette(Vector3(-8, 4.6, z), Vector3(8, 4.6, z), 22)
		licht(self, Vector3(0, 3.8, z), Color(1.0, 0.72, 0.42), 1.4, 11.0)
	for x in [-8.0, 8.0]:
		for z in [3.0, 9.0]:
			kasten(self, Vector3(0.14, 4.7, 0.14), material(Color(0.08, 0.08, 0.09), 0.4, 0.8), Vector3(x, 2.35, z))

func _himmel() -> void:
	var pan := PanoramaSkyMaterial.new()
	pan.panorama = load("res://assets/tex/night.jpg")
	var sky := Sky.new()
	sky.sky_material = pan
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.background_energy_multiplier = 0.7
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.22, 0.27, 0.45)
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.glow_enabled = true
	env.glow_intensity = 0.7
	env.glow_bloom = 0.06
	env.ssao_enabled = true
	env.fog_enabled = true
	env.fog_light_color = Color(0.09, 0.08, 0.16)
	env.fog_density = 0.008
	env.fog_sky_affect = 0.1
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var mond := DirectionalLight3D.new()
	mond.rotation_degrees = Vector3(-50, 35, 0)
	mond.light_color = Color(0.55, 0.65, 1.0)
	mond.light_energy = 0.25
	mond.shadow_enabled = true
	add_child(mond)

func lichterkette(a: Vector3, b: Vector3, anzahl: int) -> void:
	var farben := [Color(1, 0.78, 0.35), Color(1, 0.35, 0.3), Color(0.4, 0.8, 1), Color(0.55, 1, 0.55)]
	var mats: Array = farben.map(func(f): return leuchtend(f, 4.0))
	for i in anzahl:
		var t := float(i) / float(anzahl - 1)
		var p := a.lerp(b, t)
		p.y -= sin(t * PI) * 0.45
		kugel(self, 0.055, mats[i % mats.size()], p)

func _bude(pos: Vector3, dreh: float, farbe: Color) -> void:
	var n := Node3D.new()
	n.position = pos
	n.rotation.y = dreh
	add_child(n)
	var holz := foto_material("brown_planks_05")
	var stoff := foto_material("fabric_pattern_07", Vector3.ONE, farbe)
	kasten(n, Vector3(4, 1.1, 0.5), holz, Vector3(0, 0.55, 1.2))
	kasten(n, Vector3(4, 3.2, 0.2), holz, Vector3(0, 1.6, -1.2))
	for x in [-1.95, 1.95]:
		kasten(n, Vector3(0.12, 3.2, 0.12), holz, Vector3(x, 1.6, 1.3))
	kasten(n, Vector3(4.4, 0.15, 3.2), stoff, Vector3(0, 3.25, 0), Vector3(0.1, 0, 0))
	for i in 13:
		kugel(n, 0.05, leuchtend(Color(1, 0.8, 0.45), 4.0), Vector3(-2.1 + i * 0.35, 3.0, 1.65))
	licht(n, Vector3(0, 2.6, 0.6), farbe.lightened(0.5), 1.6, 6.0)

func _riesenrad(pos: Vector3) -> void:
	var stahl := material(Color(0.25, 0.26, 0.32), 0.4, 0.8)
	for x in [-4.0, 4.0]:
		kasten(self, Vector3(0.5, 15.0, 0.5), stahl, pos + Vector3(x * 0.5, 6.9, -0.6), Vector3(0, 0, x * 0.07))
	rad = Node3D.new()
	rad.position = pos + Vector3(0, 13.5, 0)
	add_child(rad)
	var reif := TorusMesh.new()
	reif.inner_radius = 10.8
	reif.outer_radius = 11.0
	netz(rad, reif, leuchtend(Color(0.5, 0.35, 1.0), 1.6), Vector3.ZERO, Vector3(PI / 2, 0, 0))
	var farben := [Color(1, 0.35, 0.4), Color(1, 0.75, 0.25), Color(0.3, 0.85, 1), Color(0.45, 1, 0.6)]
	for i in 12:
		var w := TAU * i / 12.0
		var speiche := kasten(rad, Vector3(11.0, 0.1, 0.1), stahl, Vector3(cos(w), sin(w), 0) * 5.5)
		speiche.rotation.z = w
		for k in range(1, 9):
			kugel(rad, 0.09, leuchtend(farben[i % 4], 5.0), Vector3(cos(w), sin(w), 0) * (k * 1.3) + Vector3(0, 0, 0.12))
		var g := Node3D.new()
		g.position = Vector3(cos(w), sin(w), 0) * 11.0
		rad.add_child(g)
		kasten(g, Vector3(1.2, 1.0, 1.0), material(farben[i % 4], 0.35, 0.3), Vector3(0, -0.8, 0))
		_gondeln.append(g)

func _process(delta: float) -> void:
	_zeit += delta
	rad.rotation.z = _zeit * 0.08
	for g in _gondeln:
		g.rotation.z = -rad.rotation.z
