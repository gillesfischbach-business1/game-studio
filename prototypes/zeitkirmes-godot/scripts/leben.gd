class_name Leben
extends Node3D
## Was den Platz belebt: Besuchergruppen, die sich unterhalten, der Mandelstand, Bäume, Fässer, Staub.

signal untertitel(text: String)

const MANDELSTAND := Vector3(5.4, 0, 3.2)
## Mittelpunkt der Gruppe, Figuren und welche Stimmhöhe jede hat.
const GRUPPEN := [
	{"pos": Vector3(-3.6, 0, 4.6), "leute": [["f001", 1.0], ["m006", 1.06]], "gespraech": "mandeln"},
	{"pos": Vector3(3.9, 0, 3.3), "leute": [["f004", 1.04]], "gespraech": ""},
	{"pos": Vector3(3.4, 0, 12.5), "leute": [["m009", 0.92], ["f002", 0.95], ["m004", 1.12]], "gespraech": "riesenrad"},
	{"pos": Vector3(-3.2, 0, 23.0), "leute": [["f003", 1.04], ["m009", 1.08]], "gespraech": "ente"},
	{"pos": Vector3(3.0, 0, 34.0), "leute": [["m002", 0.92], ["f005", 0.96]], "gespraech": "heim"},
	{"pos": Vector3(-2.8, 0, 45.0), "leute": [["f002", 1.06], ["f004", 0.94]], "gespraech": "wetter"},
]
## Besucher, die herumlaufen: Figur, Bewegung und die Ecken ihres Rundwegs.
const LAEUFER := [
	["f005", "gehen", [Vector2(-1.9, 14), Vector2(-1.9, 55), Vector2(-0.9, 55), Vector2(-0.9, 14)]],
	["m003", "gehen", [Vector2(1.9, 54), Vector2(1.9, 15), Vector2(0.9, 15), Vector2(0.9, 54)]],
	["f001", "schlendern", [Vector2(0.3, 24), Vector2(0.3, 49), Vector2(-0.4, 49), Vector2(-0.4, 24)]],
	["m004", "schlendern", [Vector2(1.4, 41), Vector2(1.4, 19), Vector2(0.4, 19), Vector2(0.4, 41)]],
	["f003", "schlendern", [Vector2(-1.4, 52), Vector2(-1.4, 30), Vector2(1.3, 30), Vector2(1.3, 52)]],
	["m006", "gehen", [Vector2(-2.3, 2.0), Vector2(2.3, 2.0), Vector2(2.3, 10.5), Vector2(-2.3, 10.5)]],
	["f002", "schlendern", [Vector2(1.6, 9.5), Vector2(-1.6, 9.5), Vector2(-1.6, 3.5), Vector2(1.6, 3.5)]],
	["f004", "gehen", [Vector2(-13, -14), Vector2(-13, 60), Vector2(-12, 60), Vector2(-12, -14)]],
	["m009", "gehen", [Vector2(13, 55), Vector2(13, -12), Vector2(12, -12), Vector2(12, 55)]],
]
const GESPRAECHE := {"mandeln": 4, "riesenrad": 4, "ente": 4, "heim": 4, "wetter": 4}

var kamera: Camera3D
var figuren: Array[Betreiber] = []
var _gruppen: Array[Dictionary] = []
var _laeufer: Array[Dictionary] = []
static var _szenen := {}

func _ready() -> void:
	_gruen()
	_mandelstand()
	_kram()
	Formen.verschmelzen(self)
	_gegenstaende()
	_besucher()
	_laeufer_bauen()
	for z in [6.0, 23.5, 37.5, 51.5]:
		Formen.staub(self, Vector3(0, 2.8, z), Vector3(6.0, 1.6, 4.0), 120)

func _gruen() -> void:
	var zufall := RandomNumberGenerator.new()
	zufall.seed = 7
	for z in [-22.0, -10.0, 3.0, 16.5, 30.5, 44.5, 58.0, 70.0]:
		for x in [-15.0, 15.0]:
			Formen.baum(self, Vector3(x + zufall.randf_range(-1.5, 1.5), 0, z + zufall.randf_range(-2.0, 2.0)), zufall.randf_range(4.5, 6.5), zufall)

func _mandelstand() -> void:
	var n := Node3D.new()
	n.position = MANDELSTAND
	n.rotation.y = -PI / 2
	add_child(n)
	var holz := Welt.foto_material("brown_planks_05")
	Welt.kasten(n, Vector3(1.9, 0.75, 0.9), holz, Vector3(0, 0.6, 0))
	var reifen := TorusMesh.new()
	reifen.inner_radius = 0.24
	reifen.outer_radius = 0.33
	for x in [-0.75, 0.75]:
		Welt.netz(n, reifen, Welt.material(Color(0.06, 0.05, 0.04), 0.7, 0.3), Vector3(x, 0.33, 0.5), Vector3(PI / 2, 0, 0))
	for x in [-0.9, 0.9]:
		for z in [-0.4, 0.4]:
			Welt.kasten(n, Vector3(0.06, 1.5, 0.06), holz, Vector3(x, 1.7, z))
	Formen.markise(n, 2.3, 1.4, 2.65, 2.35, Color(0.6, 0.06, 0.08))
	var kupfer := Welt.material(Color(0.75, 0.38, 0.18), 0.28, 0.95)
	Welt.netz(n, Formen.drehkoerper([Vector2(0, 0.0), Vector2(0.22, 0.02), Vector2(0.33, 0.12), Vector2(0.37, 0.24), Vector2(0.34, 0.24), Vector2(0.3, 0.13), Vector2(0, 0.09)]), kupfer, Vector3(-0.4, 0.98, 0))
	var mandel := Welt.material(Color(0.32, 0.13, 0.04), 0.25, 0.1)
	var zufall := RandomNumberGenerator.new()
	zufall.seed = 3
	for i in 90:
		var a := zufall.randf() * TAU
		var r := sqrt(zufall.randf()) * 0.27
		var k := Welt.kugel(n, 0.028, mandel, Vector3(-0.4 + cos(a) * r, 1.1 + (0.27 - r) * 0.22, sin(a) * r))
		k.scale = Vector3(1.3, 0.8, 0.9)
		k.rotation.y = zufall.randf() * TAU
	for i in 5:
		var x := 0.18 + i * 0.16
		Welt.netz(n, Formen.drehkoerper([Vector2(0.005, 0), Vector2(0.065, 0.2), Vector2(0.06, 0.2)], 12), Welt.material(Color(0.85, 0.75, 0.55), 0.9), Vector3(x, 0.98, 0.2))
		Welt.kugel(n, 0.05, mandel, Vector3(x, 1.18, 0.2))
	Formen.dampf(n, Vector3(-0.4, 1.25, 0))
	Welt.licht(n, Vector3(-0.3, 1.9, 0.2), Color(1.0, 0.65, 0.3), 1.2, 3.5, true)
	var l := Label3D.new()
	l.text = "Gebrannte Mandeln"
	l.font_size = 72
	l.pixel_size = 0.0022
	l.modulate = Color(1.0, 0.9, 0.7)
	l.position = Vector3(0, 0.83, 0.47)
	n.add_child(l)
	var farben := [Color(0.9, 0.1, 0.15), Color(0.1, 0.5, 0.9), Color(0.95, 0.7, 0.1), Color(0.3, 0.75, 0.3), Color(0.6, 0.2, 0.8)]
	for i in 7:
		var spitze := Vector3(1.25 + sin(i * 2.4) * 0.28, 2.6 + (i % 3) * 0.22, cos(i * 2.4) * 0.22)
		Formen.seil(n, Vector3(0.95, 1.2, 0), spitze - Vector3(0, 0.24, 0), 0.04, 0.004, 8)
		Formen.ballon(n, 0.17, farben[i % 5], spitze)

func _kram() -> void:
	pass

## Ein fotografiertes Modell von Poly Haven aufstellen. "teil" wählt bei Sammlungen ein Stück aus.
func _modell(id: String, pos: Vector3, dreh := 0.0, gross := 1.0, teil := "", sicht := 40.0) -> Node3D:
	if not _szenen.has(id):
		_szenen[id] = load("res://assets/modelle/%s/%s_1k.gltf" % [id, id])
	var n: Node3D = _szenen[id].instantiate()
	add_child(n)
	for mi: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
		if teil != "" and mi.name != teil:
			mi.get_parent().remove_child(mi)
			mi.queue_free()
			continue
		if teil != "":
			mi.position = Vector3.ZERO
		mi.visibility_range_end = sicht
	n.position = pos
	n.rotation.y = dreh
	n.scale = Vector3.ONE * gross
	return n

func _gegenstaende() -> void:
	var zufall := RandomNumberGenerator.new()
	zufall.seed = 11
	# Fässer und Kisten neben den Buden
	for ort in [Vector3(-4.7, 0, -2.2), Vector3(4.7, 0, -2.2), Vector3(-7.4, 0, 16.6), Vector3(7.4, 0, 23.4), Vector3(-7.4, 0, 30.6), Vector3(7.4, 0, 37.4), Vector3(-7.4, 0, 44.6), Vector3(7.4, 0, 51.4)]:
		_modell("wine_barrel_01", ort, zufall.randf() * TAU, zufall.randf_range(0.95, 1.15))
		_modell("wooden_crate_02", ort + Vector3(0, 0, -0.95), zufall.randf_range(-0.3, 0.3))
		_modell("wooden_crate_01", ort + Vector3(0, 0.45, -0.95), zufall.randf_range(-0.6, 0.6))
		_modell("wooden_bucket_01", ort + Vector3(0.55 * signf(-ort.x), 0, 0.5), zufall.randf() * TAU, 1.0, "", 25.0)
	# Strassenlaternen am Rand, ein paar davon leuchten wirklich
	var nr := 0
	for z in [-12.0, 2.0, 16.0, 30.0, 44.0, 58.0]:
		for x in [-11.4, 11.4]:
			_modell("street_lamp_01", Vector3(x, 0, z), PI / 2 if x < 0 else -PI / 2, 1.15, "", 70.0)
			Welt.kugel(self, 0.09, Welt.leuchtend(Color(1.0, 0.72, 0.4), 5.0), Vector3(x, 3.85, z))
			if nr % 2 == 0:
				var l := Welt.licht(self, Vector3(x, 3.7, z), Color(1.0, 0.7, 0.4), 1.6, 9.0)
				l.distance_fade_enabled = true
				l.distance_fade_begin = 30.0
			nr += 1
	# Sitzecken abseits der Gasse
	for ort in [Vector3(-13.0, 0, 8.0), Vector3(13.0, 0, 12.0), Vector3(-13.5, 0, 37.0), Vector3(13.5, 0, 45.0)]:
		_modell("wooden_picnic_table", ort, zufall.randf_range(-0.3, 0.3))
		_modell("vintage_oil_lamp", ort + Vector3(0, 0.75, 0), 0.0, 0.8, "", 25.0)
		_modell("wooden_stool_01", ort + Vector3(1.6, 0, 0.6), zufall.randf() * TAU)
	for z in [5.0, 20.0, 40.0]:
		_modell("painted_wooden_bench", Vector3(-9.9, 0, z + 3.5), PI / 2)
		_modell("painted_wooden_bench", Vector3(9.9, 0, z + 3.5), -PI / 2)
		_modell("metal_trash_can", Vector3(9.9, 0, z + 5.0), zufall.randf() * TAU, 1.0, "metal_trash_can")
	# Laternen auf den Tresen, Blumen vor der Schiessbude, Äpfel am Mandelstand
	for x in [-3.6, 3.6]:
		_modell("wooden_lantern_01", Vector3(x, 1.15, -2.1), 0.3 * x, 1.0, "", 20.0)
		Welt.kugel(self, 0.035, Welt.leuchtend(Color(1.0, 0.65, 0.25), 6.0), Vector3(x, 1.31, -2.1))
		_modell("planter_box_01", Vector3(x * 1.2, 0, -1.4), 0.0)
	for z in [20.0, 34.0, 48.0]:
		for x in [-7.35, 7.35]:
			_modell("potted_plant_04", Vector3(x, 1.13, z - 0.5), zufall.randf() * TAU, 1.6, "", 18.0)
	var korb := MANDELSTAND + Vector3(-0.15, 0.98, 0.62)
	_modell("wicker_basket_01", korb, PI / 2, 1.0, "", 20.0)
	for i in 7:
		_modell("food_apple_01", korb + Vector3((i % 2) * 0.09 - 0.045, 0.05 + (i / 6) * 0.06, (i % 3) * 0.09 - 0.09), zufall.randf() * TAU, 0.95, "", 14.0)

func _figur(kuerzel: String, nr: int) -> Betreiber:
	var b := Betreiber.new()
	b.kuerzel = kuerzel
	if kuerzel != "m002":
		b.figur_datei = "res://assets/figur/%s.fbx" % kuerzel
	b.stimmen = "res://assets/stimme/besucher/"
	b.sichtweite = 32.0
	b.scale = Vector3.ONE * (0.95 + fposmod(nr * 0.037, 0.08))
	b.toenung = [Color.WHITE, Color(0.75, 0.85, 1.0), Color(1.0, 0.8, 0.72), Color(0.8, 1.0, 0.82), Color(0.72, 0.72, 0.75)][nr % 5]
	add_child(b)
	figuren.append(b)
	return b

func _besucher() -> void:
	var nr := 0
	for g in GRUPPEN:
		var gruppe := {"pos": g.pos, "leute": [], "thema": g.gespraech, "zeile": 0, "warten": 1.5}
		var anzahl: int = g.leute.size()
		for i in anzahl:
			var b := _figur(g.leute[i][0], nr)
			var w := TAU * i / maxi(anzahl, 2) + 0.4 + nr
			b.position = g.pos + Vector3(cos(w), 0, sin(w)) * (0.6 if anzahl > 1 else 0.0)
			b.rotation.y = atan2(g.pos.x - b.position.x, g.pos.z - b.position.z) if anzahl > 1 else PI / 2
			b.stimmhoehe(g.leute[i][1])
			var kopf := Marker3D.new()
			kopf.position = Vector3(0, 1.65, 0)
			b.add_child(kopf)
			gruppe.leute.append({"figur": b, "kopf": kopf})
			b.spricht.connect(func(t):
				if kamera and b.global_position.distance_to(kamera.global_position) < 7.0:
					untertitel.emit(t))
			nr += 1
		_gruppen.append(gruppe)

func _process(delta: float) -> void:
	if not kamera:
		return
	_gehen_lassen(delta)
	for g in _gruppen:
		var abstand := Vector2(kamera.position.x - g.pos.x, kamera.position.z - g.pos.z).length()
		var n: int = g.leute.size()
		var sprecher: int = g.zeile % n
		for i in n:
			var f: Betreiber = g.leute[i].figur
			f.hoert_zu = n > 1 and i != sprecher and g.leute[sprecher].figur.spricht_gerade()
			# Kommt man ganz nah, schauen sie den Spieler an, sonst einander
			if abstand < 2.4:
				f.blickziel = kamera
			elif n > 1:
				f.blickziel = g.leute[sprecher if i != sprecher else (sprecher + 1) % n].kopf
			else:
				f.blickziel = null if abstand > 8.0 else kamera
		if g.thema == "" or abstand > 12.0:
			continue
		if g.leute.any(func(l): return l.figur.spricht_gerade()):
			continue
		g.warten -= delta
		if g.warten > 0.0:
			continue
		var fertig: bool = g.zeile >= GESPRAECHE[g.thema]
		if fertig:
			g.zeile = 0
			g.warten = 25.0
			continue
		g.leute[sprecher].figur.sage("%s_%d" % [g.thema, g.zeile + 1], true)
		g.zeile += 1
		g.warten = 0.6

## Alle Gespräche fangen wieder von vorne an (für den Testlauf).
func neu_beginnen() -> void:
	for g in _gruppen:
		g.zeile = 0
		g.warten = 0.2

func _laeufer_bauen() -> void:
	var nr := 0
	for d in LAEUFER:
		var b := _figur(d[0], nr)
		var ecken: Array = d[2]
		b.position = Vector3(ecken[0].x, 0, ecken[0].y).lerp(Vector3(ecken[1].x, 0, ecken[1].y), fposmod(nr * 0.31, 0.9))
		b.bewegung = d[1]
		_laeufer.append({"figur": b, "ecken": ecken, "ziel": 1, "art": d[1]})
		nr += 1

func _gehen_lassen(delta: float) -> void:
	for l in _laeufer:
		var f: Betreiber = l.figur
		var ecke: Vector2 = l.ecken[l.ziel]
		var weg := Vector3(ecke.x, 0, ecke.y) - f.position
		if weg.length() < 0.15:
			l.ziel = (l.ziel + 1) % l.ecken.size()
			continue
		var richtung := weg.normalized()
		# Steht der Spieler im Weg, bleibt die Figur stehen und schaut ihn an
		var zum_spieler := Vector3(kamera.position.x - f.position.x, 0, kamera.position.z - f.position.z)
		var wartet := zum_spieler.length() < 1.3 and richtung.dot(zum_spieler.normalized()) > 0.4
		f.bewegung = "" if wartet else l.art
		f.blickziel = kamera if wartet else null
		if not wartet:
			f.rotation.y = lerp_angle(f.rotation.y, atan2(richtung.x, richtung.z), minf(1.0, delta * 4.0))
			f.position += richtung * f.gehtempo(l.art) * f.scale.x * delta

## Schiebt die Kamera aus Figuren heraus, damit man nicht durch sie hindurchläuft.
func ausweichen(p: Vector3) -> Vector3:
	for f in figuren:
		var d := Vector2(p.x - f.position.x, p.z - f.position.z)
		if d.length() < 0.6:
			d = (d.normalized() if d.length() > 0.001 else Vector2.RIGHT) * 0.6
			p.x = f.position.x + d.x
			p.z = f.position.z + d.y
	return p
