class_name Leben
extends Node3D
## Was den Platz belebt: Besuchergruppen, die sich unterhalten, der Mandelstand, Bäume, Fässer, Staub.

signal untertitel(text: String)

const MANDELSTAND := Vector3(5.4, 0, 3.2)
## Mittelpunkt der Gruppe, Figuren und welche Stimmhöhe jede hat.
const GRUPPEN := [
	{"pos": Vector3(-3.6, 0, 4.6), "leute": [["m003", 0.94], ["m006", 1.08]], "gespraech": "mandeln"},
	{"pos": Vector3(3.9, 0, 3.3), "leute": [["m004", 1.04]], "gespraech": ""},
	{"pos": Vector3(3.4, 0, 12.5), "leute": [["m009", 0.9], ["m002", 1.06], ["m004", 1.14]], "gespraech": "riesenrad"},
	{"pos": Vector3(-3.2, 0, 23.0), "leute": [["m006", 0.96], ["m009", 1.1]], "gespraech": "ente"},
	{"pos": Vector3(3.0, 0, 34.0), "leute": [["m002", 0.92], ["m003", 1.05]], "gespraech": "heim"},
	{"pos": Vector3(-2.8, 0, 45.0), "leute": [["m004", 0.95], ["m006", 1.12]], "gespraech": "wetter"},
]
const GESPRAECHE := {"mandeln": 4, "riesenrad": 4, "ente": 4, "heim": 4, "wetter": 4}

var kamera: Camera3D
var figuren: Array[Betreiber] = []
var _gruppen: Array[Dictionary] = []

func _ready() -> void:
	_gruen()
	_mandelstand()
	_kram()
	Formen.verschmelzen(self)
	_besucher()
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
	var holz := Welt.foto_material("brown_planks_05", Vector3(1.5, 1.5, 1.5))
	var zufall := RandomNumberGenerator.new()
	zufall.seed = 11
	for ort in [Vector3(-4.7, 0, -2.2), Vector3(4.7, 0, -2.2), Vector3(-7.4, 0, 16.6), Vector3(7.4, 0, 23.4), Vector3(-7.4, 0, 30.6), Vector3(7.4, 0, 37.4), Vector3(-7.4, 0, 44.6), Vector3(7.4, 0, 51.4)]:
		Formen.fass(self, ort, zufall.randf_range(0.9, 1.1))
		Formen.fass(self, ort + Vector3(0.2 * signf(-ort.x), 0, 0.72), zufall.randf_range(0.7, 0.9))
		for i in 2:
			var s := zufall.randf_range(0.38, 0.52)
			var kiste := Welt.kasten(self, Vector3(s, s, s), holz, ort + Vector3(0, s / 2.0 + i * 0.46, -0.72))
			kiste.rotation.y = zufall.randf_range(-0.5, 0.5)
			for y in [-0.46, 0.46]:
				Welt.kasten(kiste, Vector3(s + 0.03, 0.05, s + 0.03), holz, Vector3(0, y * s, 0))

func _besucher() -> void:
	var nr := 0
	for g in GRUPPEN:
		var gruppe := {"pos": g.pos, "leute": [], "thema": g.gespraech, "zeile": 0, "warten": 1.5}
		var anzahl: int = g.leute.size()
		for i in anzahl:
			var b := Betreiber.new()
			b.kuerzel = g.leute[i][0]
			if b.kuerzel != "m002":
				b.figur_datei = "res://assets/figur/%s.fbx" % b.kuerzel
			b.stimmen = "res://assets/stimme/besucher/"
			b.sichtweite = 24.0
			var w := TAU * i / maxi(anzahl, 2) + 0.4 + nr
			b.position = g.pos + Vector3(cos(w), 0, sin(w)) * (0.6 if anzahl > 1 else 0.0)
			b.rotation.y = atan2(g.pos.x - b.position.x, g.pos.z - b.position.z) if anzahl > 1 else PI / 2
			b.scale = Vector3.ONE * (0.95 + fposmod(nr * 0.037, 0.08))
			b.toenung = [Color.WHITE, Color(0.75, 0.85, 1.0), Color(1.0, 0.8, 0.72), Color(0.8, 1.0, 0.82), Color(0.72, 0.72, 0.75)][nr % 5]
			add_child(b)
			b.stimmhoehe(g.leute[i][1])
			var kopf := Marker3D.new()
			kopf.position = Vector3(0, 1.65, 0)
			b.add_child(kopf)
			figuren.append(b)
			gruppe.leute.append({"figur": b, "kopf": kopf})
			b.spricht.connect(func(t):
				if kamera and b.global_position.distance_to(kamera.global_position) < 7.0:
					untertitel.emit(t))
			nr += 1
		_gruppen.append(gruppe)

func _process(delta: float) -> void:
	if not kamera:
		return
	for g in _gruppen:
		var abstand := Vector2(kamera.position.x - g.pos.x, kamera.position.z - g.pos.z).length()
		var n: int = g.leute.size()
		var sprecher: int = g.zeile % n
		for i in n:
			var f: Betreiber = g.leute[i].figur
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

## Schiebt die Kamera aus Figuren heraus, damit man nicht durch sie hindurchläuft.
func ausweichen(p: Vector3) -> Vector3:
	for f in figuren:
		var d := Vector2(p.x - f.position.x, p.z - f.position.z)
		if d.length() < 0.6:
			d = (d.normalized() if d.length() > 0.001 else Vector2.RIGHT) * 0.6
			p.x = f.position.x + d.x
			p.z = f.position.z + d.y
	return p
