class_name Staende
extends Node3D
## Die Gasse hinter dem Startplatz: elf Stände (schätzen, Fakten lesen, selbst entscheiden)
## und am Ende das stille Zelt. Inhalte kommen aus data/staende.json.

signal untertitel(text: String)
signal fahrt_gewuenscht

const KUERZEL := ["m002", "m003", "m004", "m006", "m009", "m011"]
const ZELT_POS := Vector3(0, 0, 62)
const REICHWEITE := 3.6
const KASSE := Vector3(-4.5, 0, 1.0)

var kamera: Camera3D
var daten: Dictionary
## Je Stand: {def, pos, betreiber, gegruesst}
var liste: Array[Dictionary] = []
## id -> {sicht: int (-1 = unentschieden), gewicht: int}
var notiert := {}
## id -> ob richtig geschätzt wurde
var geschaetzt := {}
## Nur wenn angekreuzt, bleibt der Stand nach dem Beenden auf diesem PC.
var merken := false
var speicherpfad := "user://meine_antworten.json"
var _lichtteile: Array[Node] = []
var offen := ""
var zelt_betreten := false
var kerzen := 0

var _rad: Node3D
var _tafel: PanelContainer
var _inhalt: VBoxContainer
var _rolle: ScrollContainer
var _zeltstimme: AudioStreamPlayer3D

# Nur für den automatischen Testlauf zugänglich
var regler: HSlider
var wahl: Array[Button] = []
var ergebnis := ""

func _ready() -> void:
	daten = load("res://data/staende.json").data
	var nr := 0
	for def: Dictionary in daten.staende:
		@warning_ignore("integer_division")
		var reihe := nr / 2
		var links := nr % 2 == 0
		var pos := Vector3(-8.6 if links else 8.6, 0, 20.0 + reihe * 7.0)
		_stand_bauen(def, pos, PI / 2 if links else -PI / 2, nr)
		nr += 1
	_zelt_bauen()
	_gasse_bauen()
	_kasse_bauen()
	Formen.verschmelzen(self, liste.map(func(s): return s.betreiber.get_parent()))
	_oberflaeche()
	laden()

func _schrift(eltern: Node3D, text: String, groesse: int, pixel: float, pos: Vector3, farbe := Color(1, 0.95, 0.84)) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font_size = groesse
	l.pixel_size = pixel
	l.modulate = farbe
	l.outline_size = 8
	l.shaded = false
	l.position = pos
	eltern.add_child(l)
	return l

func _licht(eltern: Node3D, pos: Vector3, farbe: Color, energie: float, reichweite: float) -> OmniLight3D:
	var l := Welt.licht(eltern, pos, farbe, energie, reichweite)
	l.distance_fade_enabled = true
	l.distance_fade_begin = 24.0
	l.distance_fade_length = 8.0
	return l

func _stand_bauen(def: Dictionary, pos: Vector3, dreh: float, nr: int) -> void:
	var n := Node3D.new()
	n.position = pos
	n.rotation.y = dreh
	add_child(n)
	var zahl := int(def.color)
	var farbe := Color8((zahl >> 16) & 255, (zahl >> 8) & 255, zahl & 255)
	var holz := Welt.foto_material("brown_planks_05")
	Welt.kasten(n, Vector3(4.4, 1.05, 0.5), holz, Vector3(0, 0.53, 1.2))
	Welt.kasten(n, Vector3(4.5, 0.08, 0.7), Welt.material(Color(0.23, 0.11, 0.06), 0.3), Vector3(0, 1.09, 1.2))
	Welt.kasten(n, Vector3(4.4, 3.3, 0.2), holz, Vector3(0, 1.65, -1.3))
	for x in [-2.15, 2.15]:
		Welt.kasten(n, Vector3(0.12, 3.3, 0.12), holz, Vector3(x, 1.65, 1.35))
	Formen.markise(n, 4.9, 3.3, 3.55, 3.22, farbe.darkened(0.15))
	Formen.vorhang(n, 4.1, 3.1, farbe.darkened(0.5), Vector3(0, 0.1, -1.1))
	_auslage(n, nr, farbe)
	Welt.kasten(n, Vector3(4.6, 0.75, 0.1), Welt.material(Color(0.07, 0.05, 0.1), 0.5), Vector3(0, 3.75, 1.65))
	for y in [3.36, 4.14]:
		Welt.kasten(n, Vector3(4.7, 0.05, 0.14), Welt.leuchtend(farbe, 2.0), Vector3(0, y, 1.66))
	var name_text := _schrift(n, str(def.name), 96, 0.0032, Vector3(0, 3.85, 1.72))
	var breite := ThemeDB.fallback_font.get_string_size(name_text.text, HORIZONTAL_ALIGNMENT_LEFT, -1, 96).x
	name_text.pixel_size = minf(0.0032, 4.3 / maxf(breite, 1.0))
	_schrift(n, str(def.topic), 56, 0.0028, Vector3(0, 3.53, 1.72), farbe.lightened(0.45))
	for i in 12:
		Welt.kugel(n, 0.05, Welt.leuchtend(farbe.lightened(0.4), 4.0), Vector3(-2.2 + i * 0.4, 3.2, 1.7))
	var lampe := _licht(n, Vector3(0, 2.8, 0.7), farbe.lerp(Color(1, 0.88, 0.72), 0.7), 2.0, 5.5)
	_requisit(n, str(def.id), farbe)

	var b := Betreiber.new()
	b.kuerzel = KUERZEL[(nr + 1) % KUERZEL.size()]
	if b.kuerzel != "m002":
		b.figur_datei = "res://assets/figur/%s.fbx" % b.kuerzel
	b.stimmen = "res://assets/stimme/staende/"
	b.sichtweite = 22.0
	b.position = Vector3(0, 0, 0.35)
	b.blickziel = kamera
	n.add_child(b)
	b.spricht.connect(func(t): untertitel.emit(t))
	Formen.verschmelzen(n, [_rad] if _rad else [])
	liste.append({"def": def, "pos": pos, "betreiber": b, "gegruesst": false})

## Regal mit Preisen an der Rückwand und Gläser auf dem Tresen.
func _auslage(n: Node3D, nr: int, farbe: Color) -> void:
	var holz := Welt.foto_material("brown_planks_05", Vector3(2, 2, 2))
	var zufall := RandomNumberGenerator.new()
	zufall.seed = 100 + nr
	var pelze := [Color(0.5, 0.32, 0.18), Color(0.8, 0.55, 0.65), Color(0.75, 0.68, 0.55), Color(0.35, 0.5, 0.75)]
	for y in [1.55, 2.25]:
		Welt.kasten(n, Vector3(2.5, 0.06, 0.32), holz, Vector3(-0.75, y, -0.9))
		for i in 5:
			var x := -1.8 + i * 0.52
			if zufall.randf() < 0.55:
				var t := Node3D.new()
				t.position = Vector3(x, y + 0.03, -0.9)
				t.scale = Vector3.ONE * zufall.randf_range(0.42, 0.55)
				t.rotation.y = zufall.randf_range(-0.4, 0.4)
				n.add_child(t)
				Formen.teddy(t, pelze[zufall.randi() % pelze.size()])
			else:
				var glas := Welt.material(Color.from_hsv(zufall.randf(), 0.7, 0.8), 0.06, 0.2)
				Welt.netz(n, Formen.drehkoerper([Vector2(0, 0), Vector2(0.09, 0.01), Vector2(0.1, 0.22), Vector2(0.035, 0.3), Vector2(0.032, 0.4), Vector2(0, 0.41)], 16), glas, Vector3(x, y + 0.03, -0.9))
	for x in [-1.75, -1.45, 1.6]:
		Welt.netz(n, Formen.drehkoerper([Vector2(0, 0), Vector2(0.075, 0.01), Vector2(0.095, 0.11), Vector2(0.06, 0.18), Vector2(0.065, 0.2), Vector2(0, 0.2)], 16), Welt.material(farbe.lightened(0.2), 0.08, 0.4), Vector3(x, 1.13, 1.2))

## Ein kleines Erkennungszeichen je Thema, seitlich neben dem Betreiber.
func _requisit(n: Node3D, id: String, farbe: Color) -> void:
	var dunkel := Welt.material(Color(0.08, 0.08, 0.1), 0.4, 0.7)
	var bunt := Welt.material(farbe, 0.4, 0.2)
	var hell := Welt.leuchtend(farbe, 2.0)
	var p := Node3D.new()
	p.position = Vector3(1.45, 0, -0.7)
	n.add_child(p)
	match id:
		"klima":
			Welt.kasten(p, Vector3(0.22, 2.6, 0.12), dunkel, Vector3(0, 1.3, 0))
			Welt.kasten(p, Vector3(0.1, 2.2, 0.06), Welt.leuchtend(Color(1, 0.3, 0.15), 2.5), Vector3(0, 1.3, 0.08))
			Welt.kugel(p, 0.2, Welt.material(Color(0.8, 0.65, 0.2), 0.25, 0.9), Vector3(0, 2.75, 0))
		"ki":
			var spiegel := Welt.material(Color(0.6, 0.75, 0.9), 0.05, 1.0)
			for i in 3:
				Welt.kasten(p, Vector3(0.42, 1.7, 0.05), spiegel, Vector3(-0.5 + i * 0.47, 1.7, -0.1 + absf(i - 1) * 0.12), Vector3(0, (1 - i) * 0.35, 0))
		"social":
			Welt.kasten(p, Vector3(0.85, 1.6, 0.1), dunkel, Vector3(0, 1.9, 0))
			Welt.kasten(p, Vector3(0.72, 1.4, 0.02), Welt.leuchtend(Color(0.35, 0.6, 1.0), 1.2), Vector3(0, 1.9, 0.07))
		"energie":
			for v in [Vector3(-0.35, 0.45, 0), Vector3(0.35, 0.45, 0), Vector3(0, 1.35, 0)]:
				var fass := CylinderMesh.new()
				fass.top_radius = 0.3
				fass.bottom_radius = 0.3
				fass.height = 0.88
				Welt.netz(p, fass, Welt.material(farbe.darkened(0.4), 0.35, 0.7), v)
		"handel":
			var dose := CylinderMesh.new()
			dose.top_radius = 0.1
			dose.bottom_radius = 0.1
			dose.height = 0.26
			for reihe in 4:
				for i in 4 - reihe:
					Welt.netz(p, dose, Welt.material(Color(0.75, 0.77, 0.8), 0.25, 0.9), Vector3(-0.33 + i * 0.22 + reihe * 0.11, 1.28 + reihe * 0.27, 0.5))
			Welt.kasten(p, Vector3(1.1, 0.08, 0.4), dunkel, Vector3(0, 1.11, 0.5))
		"wahlen":
			_rad = Node3D.new()
			_rad.position = Vector3(0, 1.9, 0)
			p.add_child(_rad)
			for i in 8:
				var feld := Welt.kasten(_rad, Vector3(0.7, 0.2, 0.06), Welt.material(Color.from_hsv(i / 8.0, 0.65, 0.9), 0.4), Vector3(cos(TAU * i / 8.0), sin(TAU * i / 8.0), 0) * 0.38)
				feld.rotation.z = TAU * i / 8.0
			Welt.kugel(_rad, 0.12, Welt.material(Color(0.8, 0.65, 0.2), 0.25, 0.9), Vector3(0, 0, 0.08))
		"jugend":
			for i in 3:
				Welt.kasten(p, Vector3(1.2, 0.35 * (i + 1), 0.35), bunt, Vector3(0, 0.175 * (i + 1), 0.3 - i * 0.36))
		"raum":
			var rumpf := CylinderMesh.new()
			rumpf.top_radius = 0.22
			rumpf.bottom_radius = 0.22
			rumpf.height = 1.4
			Welt.netz(p, rumpf, Welt.material(Color(0.9, 0.9, 0.95), 0.3, 0.6), Vector3(0, 1.6, 0))
			var spitze := CylinderMesh.new()
			spitze.top_radius = 0.0
			spitze.bottom_radius = 0.22
			spitze.height = 0.5
			Welt.netz(p, spitze, bunt, Vector3(0, 2.55, 0))
			for x in [-0.25, 0.25]:
				Welt.kasten(p, Vector3(0.18, 0.45, 0.06), bunt, Vector3(x, 1.0, 0), Vector3(0, 0, x * 1.6))
			Welt.kugel(p, 0.14, Welt.leuchtend(Color(1, 0.55, 0.15), 5.0), Vector3(0, 0.8, 0))
		"sport":
			Welt.kasten(p, Vector3(1.3, 1.5, 0.08), Welt.material(Color(0.1, 0.45, 0.2), 0.7), Vector3(0, 1.75, 0))
			for v in [Vector3(-0.3, 2.15, 0.05), Vector3(0.3, 1.35, 0.05)]:
				Welt.kugel(p, 0.2, dunkel, v).scale = Vector3(1, 1, 0.15)
			Welt.kugel(p, 0.17, Welt.material(Color(0.95, 0.95, 0.95), 0.35), Vector3(-0.3, 1.28, 0.55))
		"migration":
			for x in [-0.6, 0.6]:
				Welt.kasten(p, Vector3(0.14, 2.2, 0.14), dunkel, Vector3(x, 1.1, 0))
			Welt.kasten(p, Vector3(1.5, 0.14, 0.14), bunt, Vector3(0, 2.2, 0))
			Welt.kasten(p, Vector3(1.1, 0.1, 0.06), hell, Vector3(0, 1.2, 0))
		"lux":
			var farben := [Color(0.93, 0.16, 0.22), Color(0.95, 0.95, 0.95), Color(0.0, 0.64, 0.88)]
			for i in 3:
				Welt.kasten(p, Vector3(1.2, 0.3, 0.05), Welt.material(farben[i], 0.6), Vector3(0, 2.3 - i * 0.3, -0.45))

func _zelt_bauen() -> void:
	var n := Node3D.new()
	n.position = ZELT_POS
	n.rotation.y = PI
	add_child(n)
	var tuch := Welt.foto_material("fabric_pattern_07", Vector3.ONE, Color(0.13, 0.14, 0.2))
	Welt.kasten(n, Vector3(7, 3.4, 0.15), tuch, Vector3(0, 1.7, -2.6))
	for x in [-3.45, 3.45]:
		Welt.kasten(n, Vector3(0.15, 3.4, 5.2), tuch, Vector3(x, 1.7, 0))
	for seite in [-1.0, 1.0]:
		Welt.kasten(n, Vector3(4.0, 0.12, 5.6), tuch, Vector3(seite * 1.8, 4.0, 0), Vector3(0, 0, -seite * 0.38))
	var giebel := PrismMesh.new()
	giebel.size = Vector3(7.0, 1.4, 0.15)
	Welt.netz(n, giebel, tuch, Vector3(0, 4.05, -2.6))
	_schrift(n, str(daten.stilles_zelt.name), 110, 0.0035, Vector3(0, 3.0, 2.75), Color(1, 0.9, 0.66))
	_licht(n, Vector3(0, 2.4, -0.8), Color(1.0, 0.76, 0.45), 0.8, 5.0)
	Welt.kasten(n, Vector3(2.6, 0.9, 0.7), Welt.foto_material("brown_planks_05"), Vector3(0, 0.45, -1.7))
	_zeltstimme = AudioStreamPlayer3D.new()
	_zeltstimme.stream = load("res://assets/stimme/staende/stilles_zelt.wav")
	_zeltstimme.position = Vector3(0, 1.7, 1.5)
	_zeltstimme.finished.connect(func(): untertitel.emit(""))
	n.add_child(_zeltstimme)

func _gasse_bauen() -> void:
	var mast := Welt.material(Color(0.08, 0.08, 0.09), 0.4, 0.8)
	for z in [16.5, 23.5, 30.5, 37.5, 44.5, 51.5]:
		var farben := [Color(1, 0.78, 0.35), Color(1, 0.35, 0.3), Color(0.4, 0.8, 1), Color(0.55, 1, 0.55)]
		Formen.seil(self, Vector3(-6.6, 4.66, z), Vector3(6.6, 4.66, z), 0.4, 0.01, 20)
		for i in 20:
			var t := i / 19.0
			Welt.kugel(self, 0.05, Welt.leuchtend(farben[i % 4], 4.0), Vector3(lerpf(-6.6, 6.6, t), 4.6 - sin(t * PI) * 0.4, z))
		for x in [-6.6, 6.6]:
			Welt.kasten(self, Vector3(0.12, 4.7, 0.12), mast, Vector3(x, 2.35, z))
		_licht(self, Vector3(0, 3.8, z), Color(1.0, 0.72, 0.42), 0.9, 9.0)
	var schild := _schrift(self, "Zu den elf Ständen\nund zum stillen Zelt", 80, 0.0035, Vector3(0, 3.4, 14.5))
	schild.rotation.y = PI

func _process(delta: float) -> void:
	if _rad:
		_rad.rotation.z += delta * 0.6
	if not kamera:
		return
	for s in liste:
		if not s.gegruesst and _abstand(s.pos) < 5.0:
			s.gegruesst = true
			s.betreiber.sage(str(s.def.id) + "_gruss")
	if not zelt_betreten and _abstand(ZELT_POS) < 7.0:
		zelt_betreten = true
		_zeltstimme.play()
		untertitel.emit(str(load("res://data/dialog_staende.json").data.stilles_zelt))

func _abstand(p: Vector3) -> float:
	return Vector2(kamera.position.x - p.x, kamera.position.z - p.z).length()

## Id des Stands (oder "zelt"), an dem man gerade steht, sonst "".
func nah() -> String:
	for s in liste:
		if _abstand(s.pos) < REICHWEITE:
			return str(s.def.id)
	if _abstand(KASSE) < 2.4:
		return "rad"
	return "zelt" if _abstand(ZELT_POS) < 5.0 else ""

func stand(id: String) -> Dictionary:
	for s in liste:
		if s.def.id == id:
			return s
	return {}

# ---------------------------------------------------------------- Bedienfeld

func _oberflaeche() -> void:
	var ebene := CanvasLayer.new()
	ebene.layer = 2
	add_child(ebene)
	_tafel = PanelContainer.new()
	_tafel.anchor_left = 0.2
	_tafel.anchor_right = 0.8
	_tafel.anchor_top = 0.03
	_tafel.anchor_bottom = 0.84
	var kasten := StyleBoxFlat.new()
	kasten.bg_color = Color(0.05, 0.04, 0.09, 0.94)
	kasten.set_corner_radius_all(14)
	kasten.set_content_margin_all(24)
	kasten.border_color = Color(1, 0.77, 0.3, 0.7)
	kasten.set_border_width_all(2)
	_tafel.add_theme_stylebox_override("panel", kasten)
	_rolle = ScrollContainer.new()
	_rolle.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_tafel.add_child(_rolle)
	_inhalt = VBoxContainer.new()
	_inhalt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_inhalt.add_theme_constant_override("separation", 12)
	_rolle.add_child(_inhalt)
	_tafel.visible = false
	ebene.add_child(_tafel)

func _zeile(text: String, groesse := 20, farbe := Color(0.95, 0.93, 0.9)) -> Label:
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_size_override("font_size", groesse)
	l.add_theme_color_override("font_color", farbe)
	_inhalt.add_child(l)
	return l

func _knopf(text: String, tun: Callable) -> Button:
	var k := Button.new()
	k.text = text
	k.add_theme_font_size_override("font_size", 20)
	k.pressed.connect(tun)
	_inhalt.add_child(k)
	return k

func _quelle(quelle: Array) -> void:
	var l := LinkButton.new()
	l.text = "Quelle: %s (öffnet den Browser)" % quelle[0]
	l.tooltip_text = str(quelle[1])
	l.pressed.connect(func(): OS.shell_open(str(quelle[1])))
	_inhalt.add_child(l)

func _leeren() -> void:
	for k in _inhalt.get_children():
		_inhalt.remove_child(k)
		k.queue_free()
	wahl.clear()
	_rolle.scroll_vertical = 0

func _zahl(wert: float, guess: Dictionary) -> String:
	var t := ("%.1f" % wert).replace(".", ",") if float(guess.step) < 1.0 else str(int(roundf(wert)))
	return t + str(guess.unit)

func oeffnen(id: String) -> void:
	offen = id
	_tafel.visible = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if id == "zelt":
		_zelt_zeigen()
	elif id == "rad":
		_bilanz_zeigen()
	elif notiert.has(id):
		_sichtweisen(stand(id))
	else:
		_frage(stand(id))

func schliessen() -> void:
	offen = ""
	_tafel.visible = false
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _kopf(def: Dictionary) -> void:
	_zeile(str(def.name), 32, Color(1, 0.86, 0.5))
	_zeile("%s · Stand der Angaben: %s" % [def.topic, daten.stand], 16, Color(0.7, 0.7, 0.8))

func _frage(s: Dictionary) -> void:
	var def: Dictionary = s.def
	var g: Dictionary = def.guess
	_leeren()
	_kopf(def)
	_zeile("Schätz mal", 24)
	_zeile(str(g.q))
	regler = HSlider.new()
	regler.min_value = float(g.min)
	regler.max_value = float(g.max)
	regler.step = float(g.step)
	regler.value = snappedf((float(g.min) + float(g.max)) / 2.0, float(g.step))
	regler.custom_minimum_size.y = 28
	_inhalt.add_child(regler)
	var zahl := _zeile(_zahl(regler.value, g), 36)
	regler.value_changed.connect(func(w): zahl.text = _zahl(w, g))
	_knopf("Schätzen", func(): schaetzen(offen))
	_knopf("Schliessen (Esc)", schliessen)
	s.betreiber.sage(str(def.id) + "_schaetzen", true)

func schaetzen(id: String) -> void:
	var s := stand(id)
	var def: Dictionary = s.def
	var g: Dictionary = def.guess
	var tipp := regler.value
	var gut := absf(tipp - float(g.value)) <= float(g.tol) + 0.0001
	ergebnis = "richtig" if gut else "daneben"
	geschaetzt[id] = gut
	speichern()
	_leeren()
	_kopf(def)
	_zeile("Gut geschätzt!" if gut else "Nicht ganz.", 28)
	_zeile("Dein Tipp: %s · Tatsächlich: %s" % [_zahl(tipp, g), _zahl(float(g.value), g)])
	_zeile("Was passiert ist", 24)
	for fakt in def.facts:
		_zeile("• " + str(fakt))
	for q in def.sources:
		_quelle(q)
	_knopf("Weiter zu den Sichtweisen", func(): _sichtweisen(stand(offen)))
	s.betreiber.sage(ergebnis, true)

func _sichtweisen(s: Dictionary) -> void:
	var def: Dictionary = s.def
	var bisher: Dictionary = notiert.get(def.id, {})
	_leeren()
	_kopf(def)
	_zeile(str(def.ask), 24)
	_zeile("Alle Sichtweisen stehen gleichberechtigt da. Es gibt keine richtige Antwort.", 16, Color(0.7, 0.7, 0.8))
	var gruppe := ButtonGroup.new()
	var texte: Array = def.views.map(func(v): return "%s: %s" % [v[0], v[1]])
	texte.append("Ich bin noch unentschieden.")
	for i in texte.size():
		var c := Button.new()
		c.toggle_mode = true
		c.button_group = gruppe
		c.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		c.alignment = HORIZONTAL_ALIGNMENT_LEFT
		c.add_theme_font_size_override("font_size", 20)
		c.add_theme_stylebox_override("normal", _auswahlrahmen(false))
		c.add_theme_stylebox_override("hover", _auswahlrahmen(false))
		c.add_theme_stylebox_override("pressed", _auswahlrahmen(true))
		c.add_theme_stylebox_override("hover_pressed", _auswahlrahmen(true))
		var text: String = texte[i]
		var an: bool = not bisher.is_empty() and bisher.sicht == (-1 if i == def.views.size() else i)
		c.toggled.connect(func(ein): c.text = ("●  " if ein else "○  ") + text)
		c.text = "○  " + text
		c.button_pressed = an
		_inhalt.add_child(c)
		wahl.append(c)
	_zeile("Wie wichtig ist dir das Thema? (1 = wenig, 5 = sehr)")
	var gewicht := SpinBox.new()
	gewicht.min_value = 1
	gewicht.max_value = 5
	gewicht.value = bisher.get("gewicht", 3)
	var zeile := HBoxContainer.new()
	zeile.add_theme_constant_override("separation", 16)
	_inhalt.add_child(zeile)
	gewicht.custom_minimum_size.x = 110
	zeile.add_child(gewicht)
	var meldung := _zeile("Bereits notiert." if not bisher.is_empty() else "", 18, Color(0.6, 1, 0.65))
	var ok := _knopf("Notieren", func(): notieren(offen, int(gewicht.value), meldung))
	_inhalt.remove_child(ok)
	ok.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	zeile.add_child(ok)
	_knopf("Schliessen (Esc)", schliessen)
	if bisher.is_empty():
		s.betreiber.sage(str(def.id) + "_meinung", true)

func notieren(id: String, gewicht: int, meldung: Label = null) -> void:
	for i in wahl.size():
		if wahl[i].button_pressed:
			notiert[id] = {"sicht": -1 if i == wahl.size() - 1 else i, "gewicht": gewicht}
			speichern()
			if meldung:
				meldung.text = "Notiert. Stempel %d von %d." % [notiert.size(), liste.size()]
			stand(id).betreiber.sage("notiert", true)
			return
	if meldung:
		meldung.text = "Bitte zuerst etwas auswählen."

func _auswahlrahmen(gewaehlt: bool) -> StyleBoxFlat:
	var k := StyleBoxFlat.new()
	k.bg_color = Color(0.28, 0.2, 0.06) if gewaehlt else Color(0.13, 0.12, 0.2)
	k.border_color = Color(1, 0.77, 0.3) if gewaehlt else Color(0.4, 0.38, 0.5)
	k.set_border_width_all(2)
	k.set_corner_radius_all(8)
	k.set_content_margin_all(12)
	return k

func _zelt_zeigen() -> void:
	var zelt: Dictionary = daten.stilles_zelt
	_leeren()
	_zeile(str(zelt.name), 32, Color(1, 0.9, 0.66))
	_zeile(str(zelt.topic), 16, Color(0.7, 0.7, 0.8))
	_zeile(str(zelt.intro))
	_zeile("Inhaltshinweis: Es geht um Krieg, Krankheit und Tod. Mit Esc kannst du jederzeit gehen.", 18, Color(1, 0.75, 0.55))
	for eintrag in zelt.entries:
		_zeile(str(eintrag[0]), 24)
		_zeile(str(eintrag[1]))
		_quelle(eintrag[2])
	_knopf("Ein Licht anzünden", anzuenden)
	_knopf("Schliessen (Esc)", schliessen)

func anzuenden() -> void:
	if kerzen >= 24:
		return
	var x := -1.1 + (kerzen % 12) * 0.2
	@warning_ignore("integer_division")
	var tiefe := 1.6 + (kerzen / 12) * 0.25
	var p := ZELT_POS + Vector3(x, 0.98, tiefe)
	_lichtteile.append(Welt.kasten(self, Vector3(0.06, 0.14, 0.06), Welt.material(Color(0.9, 0.86, 0.75), 0.6), p))
	_lichtteile.append(Welt.kugel(self, 0.028, Welt.leuchtend(Color(1.0, 0.65, 0.2), 6.0), p + Vector3(0, 0.11, 0)))
	if kerzen % 4 == 0:
		_lichtteile.append(_licht(self, p + Vector3(0, 0.3, -0.2), Color(1.0, 0.65, 0.3), 0.5, 3.0))
	kerzen += 1
	speichern()

# ---------------------------------------------------------------- Riesenrad und Speichern

func _kasse_bauen() -> void:
	var holz := Welt.foto_material("brown_planks_05")
	Welt.kasten(self, Vector3(1.3, 1.05, 0.6), holz, KASSE + Vector3(0, 0.53, 0))
	for x in [-0.6, 0.6]:
		Welt.kasten(self, Vector3(0.08, 2.5, 0.08), holz, KASSE + Vector3(x, 1.25, -0.2))
	Welt.kasten(self, Vector3(1.6, 0.6, 0.08), Welt.material(Color(0.07, 0.05, 0.1), 0.5), KASSE + Vector3(0, 2.3, -0.14))
	for y in [1.98, 2.62]:
		Welt.kasten(self, Vector3(1.65, 0.04, 0.1), Welt.leuchtend(Color(0.6, 0.45, 1.0), 2.5), KASSE + Vector3(0, y, -0.14))
	_schrift(self, "Riesenrad", 96, 0.0026, KASSE + Vector3(0, 2.4, -0.08))
	_schrift(self, "Mein 2026", 64, 0.0024, KASSE + Vector3(0, 2.13, -0.08), Color(0.8, 0.72, 1.0))
	_licht(self, KASSE + Vector3(0, 2.0, 0.7), Color(0.85, 0.75, 1.0), 0.8, 3.5)

func sicht_name(def: Dictionary, sicht: int) -> String:
	return "Noch unentschieden" if sicht < 0 or sicht >= def.views.size() else str(def.views[sicht][0])

## Die notierten Themen als Text, das wichtigste zuerst.
func bilanz_text() -> String:
	var themen := liste.filter(func(s): return notiert.has(s.def.id))
	themen.sort_custom(func(a, b): return notiert[a.def.id].gewicht > notiert[b.def.id].gewicht)
	var zeilen := themen.map(func(s): return "%s: %s (Wichtigkeit %d von 5)" % [s.def.topic, sicht_name(s.def, notiert[s.def.id].sicht), notiert[s.def.id].gewicht])
	return "\n".join(zeilen)

func _bilanz_zeigen() -> void:
	_leeren()
	_zeile("Mein 2026", 32, Color(1, 0.86, 0.5))
	var text := bilanz_text()
	if text == "":
		_zeile("Dein Rückblick ist noch leer. Besuch ein paar Stände und komm dann wieder.")
	else:
		_zeile("Du hast dir zu %d von %d Themen eine Haltung notiert und %d Mal richtig geschätzt. Oben steht, was dir am wichtigsten ist." % [notiert.size(), liste.size(), geschaetzt.values().count(true)])
		_zeile(text, 22)
		_zeile("Frag dich selbst: Welches Thema hat dich überrascht? Wo würdest du heute anders antworten als vor dem Lesen?", 18, Color(0.7, 0.7, 0.8))
		var kopieren := _knopf("Bilanz kopieren", func(): DisplayServer.clipboard_set("Mein 2026 auf der Zeitkirmes\n\n" + bilanz_text()))
		kopieren.pressed.connect(func(): kopieren.text = "Kopiert")
	_knopf("Mitfahren", func():
		schliessen()
		fahrt_gewuenscht.emit())
	var haken := CheckBox.new()
	haken.text = "Meine Antworten auf diesem PC merken"
	haken.add_theme_font_size_override("font_size", 20)
	haken.button_pressed = merken
	haken.toggled.connect(merken_setzen)
	_inhalt.add_child(haken)
	_zeile("Ohne Haken ist beim Beenden alles weg. Deine Antworten können politische Meinungen zeigen: Merke sie nicht auf einem PC, den andere mitbenutzen. Nichts wird verschickt.", 16, Color(0.7, 0.7, 0.8))
	var loeschen := _knopf("Meine Antworten löschen", func(): pass)
	loeschen.pressed.connect(func():
		if loeschen.text.begins_with("Wirklich"):
			alles_loeschen()
			_bilanz_zeigen()
		else:
			loeschen.text = "Wirklich löschen? Nochmals klicken")
	_knopf("Schliessen (Esc)", schliessen)

func merken_setzen(an: bool) -> void:
	merken = an
	if an:
		speichern()
	else:
		DirAccess.remove_absolute(speicherpfad)

func speichern() -> void:
	if not merken:
		return
	var f := FileAccess.open(speicherpfad, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"notiert": notiert, "geschaetzt": geschaetzt, "kerzen": kerzen}))

func laden() -> void:
	if not FileAccess.file_exists(speicherpfad):
		return
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(speicherpfad))
	if not d is Dictionary:
		return
	for id in d.get("notiert", {}):
		if not stand(id).is_empty():
			notiert[id] = {"sicht": int(d.notiert[id].sicht), "gewicht": int(d.notiert[id].gewicht)}
	geschaetzt = d.get("geschaetzt", {})
	for i in int(d.get("kerzen", 0)):
		anzuenden()
	merken = true
	speichern()

func alles_loeschen() -> void:
	merken_setzen(false)
	notiert.clear()
	geschaetzt.clear()
	for teil in _lichtteile:
		teil.queue_free()
	_lichtteile.clear()
	kerzen = 0
