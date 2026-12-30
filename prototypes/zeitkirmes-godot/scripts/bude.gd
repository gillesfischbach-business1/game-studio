class_name Bude
extends Node3D
## Schützenbude mit Zielen und fliegenden Geschossen. Die Bude steht im Ursprung, der Tresen bei z = 1,9.

signal getroffen(art: String, gefallen: bool)
signal verbraucht(traf: bool)

var ziele: Array[Dictionary] = []
var geschosse: Array[Dictionary] = []
var wind := Vector3.ZERO
var punkte := 0
var _uhr := 0.0

func _ready() -> void:
	var holz := Welt.foto_material("brown_planks_05")
	var stoff := Welt.foto_material("fabric_pattern_07", Vector3.ONE, Color(0.75, 0.16, 0.24))
	Welt.kasten(self, Vector3(8, 4.6, 0.25), holz, Vector3(0, 2.3, -4.2))
	for x in [-4.0, 4.0]:
		Welt.kasten(self, Vector3(0.25, 4.6, 6.0), holz, Vector3(x, 2.3, -1.2))
		Welt.kasten(self, Vector3(0.2, 4.6, 0.2), holz, Vector3(x, 2.3, 1.9))
	Welt.kasten(self, Vector3(8.6, 0.2, 6.8), stoff, Vector3(0, 4.75, -1.1), Vector3(0.08, 0, 0))
	Welt.kasten(self, Vector3(8.2, 1.05, 0.6), holz, Vector3(0, 0.53, 1.9))
	Welt.kasten(self, Vector3(8.3, 0.1, 0.8), Welt.material(Color(0.23, 0.11, 0.06), 0.25), Vector3(0, 1.1, 1.9))
	for p in [[2.0, -3.2, 7.6, 0.5], [1.2, -2.4, 6.6, 0.45]]:
		Welt.kasten(self, Vector3(p[2], 0.1, p[3]), holz, Vector3(0, p[0], p[1]))
	_schild()
	for i in 17:
		Welt.kugel(self, 0.06, Welt.leuchtend(Color(1, 0.78, 0.4), 4.0), Vector3(-4.0 + i * 0.5, 4.5, 2.35))
	Welt.licht(self, Vector3(0, 4.0, -1.6), Color(1.0, 0.85, 0.63), 3.0, 9.0, true)
	Welt.licht(self, Vector3(0, 3.6, 1.6), Color(1.0, 0.8, 0.6), 1.2, 6.0)
	_ziele_bauen()

func _schild() -> void:
	Welt.kasten(self, Vector3(6.4, 1.1, 0.12), Welt.material(Color(0.13, 0.02, 0.05), 0.5), Vector3(0, 5.45, 2.25))
	for y in [4.9, 6.0]:
		Welt.kasten(self, Vector3(6.5, 0.07, 0.16), Welt.leuchtend(Color(1, 0.77, 0.3), 2.0), Vector3(0, y, 2.26))
	var l := Label3D.new()
	l.text = "Schützenbude"
	l.font_size = 160
	l.pixel_size = 0.0045
	l.modulate = Color(1.0, 0.95, 0.84)
	l.outline_size = 0
	l.shaded = false
	l.position = Vector3(0, 5.45, 2.33)
	add_child(l)

func _ziel(art: String, knoten: Node3D, mitte: Vector3, radius: float, hp: float, extra := {}) -> void:
	add_child(knoten)
	var z := {"art": art, "knoten": knoten, "mitte": mitte, "radius": radius, "hp": hp, "max": hp, "unten": false, "fall": 0.0, "start": knoten.position, "tempo": Vector3.ZERO}
	z.merge(extra)
	ziele.append(z)

func _ziele_bauen() -> void:
	var blech := Welt.material(Color(1.0, 0.76, 0.12), 0.32, 0.25)
	blech.emission_enabled = true
	blech.emission = Color(0.2, 0.13, 0.0)
	for i in 5:
		var g := Node3D.new()
		g.position = Vector3(-3 + i * 1.5, 2.05, -3.2)
		var k := Welt.kugel(g, 0.22, blech, Vector3(0, 0.22, 0))
		k.scale = Vector3(1.35, 0.9, 0.35)
		var kopf := Welt.kugel(g, 0.12, blech, Vector3(0.24, 0.48, 0))
		kopf.scale.z = 0.5
		Welt.kasten(g, Vector3(0.14, 0.06, 0.05), Welt.material(Color(0.85, 0.33, 0.12)), Vector3(0.4, 0.46, 0))
		_ziel("ente", g, Vector3(0, 0.26, 0), 0.28, 0.8, {"versatz": i})
	var holz := Welt.foto_material("brown_planks_05")
	for i in 4:
		var g := Node3D.new()
		g.position = Vector3(-2.4 + i * 1.6, 1.25, -2.4)
		var scheibe := CylinderMesh.new()
		scheibe.top_radius = 0.3
		scheibe.bottom_radius = 0.3
		scheibe.height = 0.1
		Welt.netz(g, scheibe, holz, Vector3(0, 0.32, 0), Vector3(PI / 2, 0, 0))
		var ring := TorusMesh.new()
		ring.inner_radius = 0.145
		ring.outer_radius = 0.215
		Welt.netz(g, ring, Welt.material(Color(0.76, 0.18, 0.18)), Vector3(0, 0.32, 0.06), Vector3(PI / 2, 0, 0))
		_ziel("holz", g, Vector3(0, 0.32, 0), 0.3, 1.3)
	var farben := [Color(1, 0.31, 0.43), Color(0.29, 0.78, 1), Color(0.49, 1, 0.54), Color(1, 0.82, 0.24), Color(0.78, 0.49, 1)]
	for i in 7:
		var g := Node3D.new()
		g.position = Vector3(-3 + i, 3.35, -3.6)
		var b := Welt.kugel(g, 0.2, Welt.material(farben[i % 5], 0.15), Vector3.ZERO)
		b.scale.y = 1.18
		_ziel("ballon", g, Vector3.ZERO, 0.2, 0.2, {"versatz": i})
	for n in 2:
		var g := Node3D.new()
		g.position = Vector3(-3.4 if n == 0 else 3.4, 2.47, -3.6)
		var fell := Welt.material(Color(0.54, 0.35, 0.2) if n == 0 else Color(0.85, 0.63, 0.75), 1.0)
		Welt.kugel(g, 0.22, fell, Vector3(0, 0.32, 0))
		Welt.kugel(g, 0.17, fell, Vector3(0, 0.66, 0))
		for s in [-1.0, 1.0]:
			Welt.kugel(g, 0.075, fell, Vector3(s * 0.13, 0.8, 0))
			Welt.kugel(g, 0.1, fell, Vector3(s * 0.23, 0.4, 0.03))
			Welt.kugel(g, 0.11, fell, Vector3(s * 0.13, 0.09, 0.08))
			Welt.kugel(g, 0.022, Welt.material(Color(0.05, 0.05, 0.05), 0.2), Vector3(s * 0.06, 0.69, 0.16))
		_ziel("stoff", g, Vector3(0, 0.45, 0), 0.34, 0.8)
		Welt.kasten(self, Vector3(0.9, 0.1, 0.5), holz, Vector3(g.position.x, 2.42, -3.6))

func neu_aufstellen() -> void:
	for z in ziele:
		z.hp = z.max
		z.unten = false
		z.fall = 0.0
		z.tempo = Vector3.ZERO
		z.knoten.visible = true
		z.knoten.position = z.start
		z.knoten.rotation = Vector3.ZERO

func alle_unten() -> bool:
	return ziele.all(func(z): return z.unten)

func mitte_von(z: Dictionary) -> Vector3:
	return z.knoten.position + z.mitte

## Schuss in Weltkoordinaten abgeben.
func schiessen(ursprung: Vector3, richtung: Vector3, kaliber: String) -> void:
	var k: Dictionary = Ballistik.KALIBER[kaliber]
	var pos := to_local(ursprung)
	var mesh := Welt.kugel(self, k.r, Welt.leuchtend(k.farbe, 2.0), pos)
	var v: Vector3 = global_basis.inverse() * richtung.normalized() * k.v
	geschosse.append({"mesh": mesh, "k": k, "pos": pos, "v": v, "power": k.power, "alter": 0.0, "getroffen": [], "traf": false})

func _physics_process(delta: float) -> void:
	_uhr += delta
	for z in ziele:
		_bewegen(z, delta)
	for i in range(geschosse.size() - 1, -1, -1):
		var g: Dictionary = geschosse[i]
		if not _fliegen(g, delta):
			g.mesh.queue_free()
			geschosse.remove_at(i)
			verbraucht.emit(g.traf)

func _bewegen(z: Dictionary, delta: float) -> void:
	var n: Node3D = z.knoten
	if not z.unten:
		if z.art == "ente":
			n.position.x = fmod(z.versatz * 1.5 + _uhr * 0.7, 7.4) - 3.7
		elif z.art == "ballon":
			n.position.x = z.start.x + sin(_uhr * 1.3 + z.versatz) * 0.12 + wind.x * 0.08
			n.position.y = z.start.y + sin(_uhr * 2.0 + z.versatz * 2.0) * 0.06
	elif z.art == "stoff":
		z.tempo.y -= 9.81 * delta
		n.position += z.tempo * delta
		n.position.z = maxf(n.position.z, -3.95)
		if n.position.y > 0.1:
			n.rotation.x -= delta * 3.5
		else:
			n.position.y = 0.1
			z.tempo = Vector3.ZERO
	elif z.art != "ballon":
		z.fall = minf(1.0, z.fall + delta * 3.0)
		n.rotation.x = -z.fall * 1.5

## Gibt false zurück, sobald das Geschoss weg ist.
func _fliegen(g: Dictionary, delta: float) -> bool:
	g.alter += delta
	if g.alter > 2.0:
		return false
	var h := delta / 8.0
	for s in 8:
		var alt: Vector3 = g.pos
		var neu := Ballistik.schritt(g.pos, g.v, wind, g.k.drag, h)
		g.pos = neu[0]
		g.v = neu[1]
		for i in ziele.size():
			var z := ziele[i]
			if z.unten or i in g.getroffen:
				continue
			if Ballistik.abstand_strecke(mitte_von(z), alt, g.pos) > z.radius + g.k.r:
				continue
			g.getroffen.append(i)
			g.traf = true
			z.hp -= g.power * g.v.length() / g.k.v
			var durch: bool = g.power > Ballistik.WIDERSTAND[z.art]
			if z.hp <= 0.0:
				z.unten = true
				punkte += Ballistik.PUNKTE[z.art]
				if z.art == "ballon":
					z.knoten.visible = false
				elif z.art == "stoff":
					z.tempo = g.v * 0.04 + Vector3(0, 1.2, 0)
			getroffen.emit(z.art, z.unten)
			if not durch:
				return false
			g.power -= Ballistik.WIDERSTAND[z.art]
			g.v *= 0.7
		if g.pos.z < -4.05 or g.pos.y < 0.03 or absf(g.pos.x) > 4.0:
			return false
	g.mesh.position = g.pos
	return true
