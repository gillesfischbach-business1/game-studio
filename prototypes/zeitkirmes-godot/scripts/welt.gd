class_name Welt
extends Node3D
## Festplatz bei Nacht: Himmel, Boden, Lichterketten, Riesenrad, Nachbarbuden.

const STERNENHIMMEL := """
shader_type sky;

float zufall(vec3 p) {
	return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55);
}

void sky() {
	float hoehe = clamp(EYEDIR.y, 0.0, 1.0);
	vec3 farbe = mix(vec3(0.075, 0.055, 0.11), vec3(0.008, 0.012, 0.045), pow(hoehe, 0.45));
	vec3 zelle = floor(EYEDIR * 220.0);
	float stern = step(0.9965, zufall(zelle));
	float rund = smoothstep(0.5, 0.1, length(fract(EYEDIR * 220.0) - 0.5));
	COLOR = farbe + vec3(0.9, 0.93, 1.0) * stern * rund * zufall(zelle + 1.0) * smoothstep(0.02, 0.2, hoehe);
}
"""

var rad: Node3D
var umgebung: Environment
var _gondeln: Array[Node3D] = []
var _tempo := 0.08
var _gefahren := 0.0
var _sitz: Node3D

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
	s.radial_segments = 8 if radius < 0.1 else 16
	s.rings = 4 if radius < 0.1 else 8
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
	var pflaster := foto_material("cobblestone_floor_08", Vector3(0.35, 0.35, 0.35), Color(0.72, 0.72, 0.77))
	pflaster.roughness = 0.6 # leicht feucht: die Lampen spiegeln sich
	kasten(self, Vector3(240, 0.2, 300), pflaster, Vector3(0, -0.1, 20))
	_riesenrad(Vector3(9, 0, -34))
	_haeuser()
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
	Formen.verschmelzen(self, [rad])
	Formen.verschmelzen(rad, _gondeln)

func _himmel() -> void:
	var code := Shader.new()
	code.code = STERNENHIMMEL
	var himmel := ShaderMaterial.new()
	himmel.shader = code
	var sky := Sky.new()
	sky.sky_material = himmel
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.22, 0.27, 0.45)
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.glow_enabled = true
	env.glow_intensity = 0.7
	env.glow_bloom = 0.06
	env.ssao_enabled = true
	env.ssao_radius = 0.9
	env.ssao_intensity = 3.0
	env.ssao_power = 1.8
	env.ssil_enabled = false # kostet auf älteren Grafikkarten zu viel
	env.ssil_intensity = 1.2
	env.volumetric_fog_enabled = true
	env.volumetric_fog_density = 0.014
	env.volumetric_fog_albedo = Color(0.75, 0.72, 0.8)
	env.volumetric_fog_length = 48.0
	env.volumetric_fog_sky_affect = 0.0
	RenderingServer.environment_set_volumetric_fog_volume_size(48, 48)
	umgebung = env
	env.fog_enabled = true
	env.fog_light_color = Color(0.09, 0.08, 0.16)
	env.fog_density = 0.004
	env.fog_sky_affect = 0.1
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var mond := DirectionalLight3D.new()
	mond.rotation_degrees = Vector3(-50, 35, 0)
	mond.light_color = Color(0.55, 0.65, 1.0)
	mond.light_energy = 0.4
	mond.shadow_enabled = true
	mond.light_angular_distance = 1.5
	add_child(mond)

## Häuserzeilen rund um den Platz, damit er auch vom Riesenrad aus in einer Stadt liegt.
func _haeuser() -> void:
	var zufall := RandomNumberGenerator.new()
	zufall.seed = 2026
	var putz: Array = [["red_brick_plaster_patch_02", Color(0.55, 0.45, 0.45)], ["painted_plaster_wall", Color(0.42, 0.45, 0.6)],
		["yellow_plaster", Color(0.55, 0.47, 0.36)], ["brick_wall_001", Color(0.5, 0.4, 0.4)]].map(func(p): return foto_material(p[0], Vector3(0.4, 0.4, 0.4), p[1]))
	var daecher: Array = ["grey_roof_tiles", "clay_roof_tiles_02"].map(func(n): return foto_material(n, Vector3(0.5, 0.5, 0.5), Color(0.45, 0.4, 0.42)))
	var rahmen := material(Color(0.32, 0.3, 0.28), 0.6)
	var fenster: Array = [Color(1.0, 0.75, 0.4), Color(1.0, 0.86, 0.6), Color(0.55, 0.7, 1.0)].map(func(f): return leuchtend(f, 0.9))
	var dunkel := material(Color(0.04, 0.05, 0.08), 0.2, 0.4)
	# Anfang, Richtung der Zeile, Länge, Drehung (die Vorderseite zeigt zum Platz)
	for zeile in [[Vector3(-34, 0, -55), Vector3.BACK, 140.0, PI / 2], [Vector3(34, 0, -55), Vector3.BACK, 140.0, -PI / 2],
			[Vector3(-34, 0, -55), Vector3.RIGHT, 68.0, 0.0], [Vector3(-34, 0, 85), Vector3.RIGHT, 68.0, PI]]:
		var weg := 0.0
		while weg < zeile[2]:
			var breite := zufall.randf_range(6.0, 11.0)
			var hoehe := zufall.randf_range(6.0, 12.0)
			var n := Node3D.new()
			n.position = zeile[0] + zeile[1] * (weg + breite / 2.0)
			n.rotation.y = zeile[3]
			add_child(n)
			kasten(n, Vector3(breite - 0.15, hoehe, 7.0), putz[zufall.randi() % putz.size()], Vector3(0, hoehe / 2.0, -3.5))
			var giebel := PrismMesh.new()
			giebel.size = Vector3(breite - 0.15, 2.4, 7.0)
			netz(n, giebel, daecher[zufall.randi() % daecher.size()], Vector3(0, hoehe + 1.2, -3.5))
			kasten(n, Vector3(breite, 0.18, 7.3), rahmen, Vector3(0, hoehe, -3.5))
			kasten(n, Vector3(0.6, 1.3, 0.6), putz[3], Vector3(breite * 0.25, hoehe + 2.2, -3.5))
			kasten(n, Vector3(1.1, 2.2, 0.08), material(Color(0.07, 0.04, 0.03), 0.5), Vector3(-breite * 0.3, 1.1, 0.03))
			for stock in int((hoehe - 1.5) / 2.6):
				for i in int(breite / 2.2):
					var mat: Material = fenster[zufall.randi() % fenster.size()] if zufall.randf() < 0.3 else dunkel
					var mitte := Vector3((i - (int(breite / 2.2) - 1) / 2.0) * 2.1, 2.7 + stock * 2.6, 0.02)
					if mitte.y + 0.9 > hoehe:
						continue
					kasten(n, Vector3(0.9, 1.35, 0.05), mat, mitte)
					kasten(n, Vector3(0.05, 1.35, 0.08), rahmen, mitte)
					for y in [-0.72, 0.72]:
						kasten(n, Vector3(1.08, 0.1, 0.16), rahmen, mitte + Vector3(0, y, 0.02))
					for x in [-0.49, 0.49]:
						kasten(n, Vector3(0.1, 1.45, 0.1), rahmen, mitte + Vector3(x, 0, 0.01))
			weg += breite

func lichterkette(a: Vector3, b: Vector3, anzahl: int) -> void:
	var farben := [Color(1, 0.78, 0.35), Color(1, 0.35, 0.3), Color(0.4, 0.8, 1), Color(0.55, 1, 0.55)]
	var mats: Array = farben.map(func(f): return leuchtend(f, 4.0))
	Formen.seil(self, a + Vector3(0, 0.06, 0), b + Vector3(0, 0.06, 0), 0.45, 0.01, 20)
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
	kasten(n, Vector3(4, 1.1, 0.5), holz, Vector3(0, 0.55, 1.2))
	kasten(n, Vector3(4, 3.2, 0.2), holz, Vector3(0, 1.6, -1.2))
	for x in [-1.95, 1.95]:
		kasten(n, Vector3(0.12, 3.2, 0.12), holz, Vector3(x, 1.6, 1.3))
	Formen.markise(n, 4.5, 3.2, 3.45, 3.1, farbe)
	Formen.vorhang(n, 3.8, 3.0, farbe.darkened(0.35), Vector3(0, 0.1, -1.0))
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

## Steigt in die unterste Gondel. Eine Fahrt ist eine ganze Umdrehung.
func einsteigen(tempo := 0.2) -> void:
	_sitz = _gondeln[0]
	for g in _gondeln:
		if g.global_position.y < _sitz.global_position.y:
			_sitz = g
	_tempo = tempo
	_gefahren = 0.0

func aussteigen() -> void:
	_sitz = null
	_tempo = 0.08

func fahrt_fertig() -> bool:
	return _gefahren >= TAU

## Wo die Augen beim Mitfahren sind: vorne an der Gondel, mit Blick über den Platz.
func sitzplatz() -> Vector3:
	return _sitz.global_position + Vector3(0, -0.35, 1.0)

func _process(delta: float) -> void:
	rad.rotation.z = fposmod(rad.rotation.z + delta * _tempo, TAU)
	_gefahren += delta * _tempo
	for g in _gondeln:
		g.rotation.z = -rad.rotation.z

## Aufwendige Effekte ein- oder ausschalten (für langsamere Computer).
func effekte(an: bool) -> void:
	umgebung.ssao_enabled = an
	umgebung.volumetric_fog_enabled = an
	umgebung.fog_density = 0.004 if an else 0.008
	for p in get_tree().get_nodes_in_group("partikel"):
		p.visible = an

