extends Node3D
## Spielablauf: Herumgehen, Gewehr nehmen, schiessen, mit dem Budenbetreiber reden.

const BUDE_POS := Vector3(0, 0, -4)
const TRESEN := Vector3(0, 1.72, -0.9)
const START := Vector3(0, 1.72, 7.0)
const MAGAZIN := 6

var welt: Welt
var bude: Bude
var betreiber: Betreiber
var kamera: Camera3D
var gewehr: Node3D
var tafel: Label3D
var staende: Staende
var leben: Leben

var yaw := 0.0
var pitch := 0.03
var amGewehr := false
var redet := false
var faehrt := false
var munition := MAGAZIN
var kaliber := "4.5"
var warten := 0.0
var laden := 0.0
var rueckstoss := 0.0
var _uhr := 0.0
var _begruesst := false
var _treffer_gesagt := 0.0

var _hinweis: Label
var _untertitel: Label
var _kreuz: Label
var _menue: PanelContainer
var _klang: Dictionary = {}

func _aufloesung() -> void:
	# Auf grossen Bildschirmen die 3D-Welt mit höchstens 900 Zeilen berechnen und hochskalieren,
	# sonst wird es auf älteren Grafikkarten ruckelig. Schrift bleibt scharf.
	get_viewport().scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR
	get_viewport().scaling_3d_scale = minf(1.0, 900.0 / get_window().size.y)

func _ready() -> void:
	get_window().size_changed.connect(_aufloesung)
	_aufloesung()
	welt = Welt.new()
	add_child(welt)
	bude = Bude.new()
	bude.position = BUDE_POS
	add_child(bude)
	betreiber = Betreiber.new()
	betreiber.position = Vector3(3.25, 0, -4.7)
	add_child(betreiber)
	kamera = Camera3D.new()
	kamera.position = START
	kamera.fov = 68
	add_child(kamera)
	betreiber.blickziel = kamera
	betreiber.spricht.connect(func(text): _untertitel.text = text)
	staende = Staende.new()
	staende.kamera = kamera
	var test := Array(OS.get_cmdline_user_args()).any(func(a): return a.begins_with("--test"))
	if test:
		# Der Testlauf darf gespeicherte Antworten der Spieler nicht anfassen
		staende.speicherpfad = "user://test_antworten.json"
		DirAccess.remove_absolute(staende.speicherpfad)
	add_child(staende)
	staende.fahrt_gewuenscht.connect(func(): mitfahren(true))
	staende.untertitel.connect(func(text): _untertitel.text = text)
	leben = Leben.new()
	leben.kamera = kamera
	add_child(leben)
	leben.untertitel.connect(func(text): _untertitel.text = text)
	_gewehr_bauen()
	_tafel_bauen()
	_oberflaeche()
	_klaenge()
	bude.getroffen.connect(_bei_treffer)
	bude.verbraucht.connect(_bei_geschoss_weg)
	if test:
		var t: Node = load("res://scripts/test_lauf.gd").new()
		add_child(t)
	else:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _gewehr_bauen() -> void:
	gewehr = Node3D.new()
	kamera.add_child(gewehr)
	var holz := Welt.foto_material("brown_planks_05", Vector3(3, 3, 3))
	holz.uv1_triplanar = false
	var stahl := Welt.material(Color(0.09, 0.09, 0.1), 0.3, 0.85)
	var lauf := CylinderMesh.new()
	lauf.top_radius = 0.013
	lauf.bottom_radius = 0.015
	lauf.height = 0.62
	Welt.netz(gewehr, lauf, stahl, Vector3(0, 0.012, -0.5), Vector3(PI / 2, 0, 0))
	Welt.kasten(gewehr, Vector3(0.045, 0.055, 0.34), holz, Vector3(0, -0.025, -0.3))
	Welt.kasten(gewehr, Vector3(0.05, 0.075, 0.2), stahl, Vector3(0, -0.01, -0.05))
	Welt.kasten(gewehr, Vector3(0.055, 0.11, 0.3), holz, Vector3(0, -0.06, 0.18), Vector3(0.18, 0, 0))
	Welt.kasten(gewehr, Vector3(0.006, 0.03, 0.006), stahl, Vector3(0, 0.04, -0.79))
	gewehr.position = Vector3(0.17, -0.17, -0.12)
	gewehr.rotation = Vector3(0.012, 0.055, 0)
	gewehr.visible = false

func _tafel_bauen() -> void:
	Welt.kasten(self, Vector3(1.5, 0.95, 0.06), Welt.material(Color(0.05, 0.09, 0.07), 0.9), Vector3(-2.65, 2.15, -4.75), Vector3(0, 0.35, 0))
	tafel = Label3D.new()
	tafel.font_size = 48
	tafel.pixel_size = 0.0026
	tafel.modulate = Color(0.92, 0.95, 0.88)
	tafel.outline_size = 0
	tafel.position = Vector3(-2.638, 2.15, -4.716)
	tafel.rotation.y = 0.35
	add_child(tafel)

func _oberflaeche() -> void:
	var ebene := CanvasLayer.new()
	add_child(ebene)
	_hinweis = _text(ebene, 20, Control.PRESET_TOP_LEFT)
	_hinweis.position = Vector2(20, 14)
	_untertitel = _text(ebene, 28, Control.PRESET_BOTTOM_WIDE)
	_untertitel.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_untertitel.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_untertitel.offset_top = -130
	_untertitel.offset_left = 100
	_untertitel.offset_right = -100
	_kreuz = _text(ebene, 30, Control.PRESET_CENTER)
	_kreuz.text = "+"
	_kreuz.position -= Vector2(8, 22)
	_menue = PanelContainer.new()
	_menue.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_MINSIZE)
	_menue.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_menue.grow_vertical = Control.GROW_DIRECTION_BOTH
	var spalte := VBoxContainer.new()
	spalte.add_theme_constant_override("separation", 14)
	_menue.add_child(spalte)
	var titel := Label.new()
	titel.text = "  Pause  \n\nDie Stimme ist künstlich erzeugt (Piper, „thorsten“).  "
	titel.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	spalte.add_child(titel)
	var schalter := CheckButton.new()
	schalter.text = "Schöne Effekte (Dunst, Partikel)"
	schalter.button_pressed = true
	schalter.toggled.connect(func(an): welt.effekte(an))
	spalte.add_child(schalter)
	for eintrag in [["Weiterspielen", func(): _pause(false)], ["Spiel beenden", func(): get_tree().quit()]]:
		var knopf := Button.new()
		knopf.text = eintrag[0]
		knopf.pressed.connect(eintrag[1])
		spalte.add_child(knopf)
	_menue.visible = false
	ebene.add_child(_menue)

func _text(eltern: Node, groesse: int, anker: int) -> Label:
	var l := Label.new()
	l.set_anchors_preset(anker)
	l.add_theme_font_size_override("font_size", groesse)
	l.add_theme_color_override("font_color", Color(1, 0.95, 0.86))
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	l.add_theme_constant_override("outline_size", 8)
	eltern.add_child(l)
	return l

## Kurze selbst erzeugte Geräusche, damit keine fremden Klangdateien nötig sind.
func _klaenge() -> void:
	for eintrag in [["schuss", 0.14, 0.0, 1.0], ["ente", 0.35, 880.0, 0.15], ["holz", 0.16, 190.0, 0.5], ["ballon", 0.1, 0.0, 1.0], ["stoff", 0.2, 90.0, 0.6], ["klick", 0.04, 1500.0, 0.3]]:
		var rate := 22050
		var daten := PackedByteArray()
		var n := int(rate * eintrag[1])
		daten.resize(n * 2)
		for i in n:
			var t := float(i) / rate
			var huelle := pow(1.0 - float(i) / n, 3.0)
			var s: float = lerpf(sin(TAU * eintrag[2] * t), randf_range(-1.0, 1.0), eintrag[3]) * huelle
			daten.encode_s16(i * 2, int(clampf(s, -1.0, 1.0) * 14000))
		var w := AudioStreamWAV.new()
		w.format = AudioStreamWAV.FORMAT_16_BITS
		w.mix_rate = rate
		w.data = daten
		var p := AudioStreamPlayer.new()
		p.stream = w
		add_child(p)
		_klang[eintrag[0]] = p

func _pause(an: bool) -> void:
	_menue.visible = an
	get_tree().paused = an
	process_mode = Node.PROCESS_MODE_ALWAYS
	for kind in get_children():
		if kind is Welt or kind is Bude or kind is Betreiber or kind is Staende or kind is Leben:
			kind.process_mode = Node.PROCESS_MODE_PAUSABLE
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if an else Input.MOUSE_MODE_CAPTURED

func mitfahren(an: bool, tempo := 0.2) -> void:
	faehrt = an
	redet = false
	if an:
		welt.einsteigen(tempo)
		yaw = PI
		pitch = -0.2
	else:
		welt.aussteigen()
		kamera.position = Vector3(Staende.KASSE.x, START.y, Staende.KASSE.z + 2.0)
		yaw = 0.0
		pitch = 0.05

func gewehr_nehmen(an: bool) -> void:
	amGewehr = an
	redet = false
	gewehr.visible = an
	if an:
		kamera.position = TRESEN
		yaw = 0.0
		pitch = 0.04
		munition = MAGAZIN
		bude.punkte = 0
		bude.neu_aufstellen()
		betreiber.sage("start", true)

func _nah_am_tresen() -> bool:
	return Vector2(kamera.position.x, kamera.position.z - TRESEN.z).length() < 2.6

func feuern() -> void:
	if not amGewehr or warten > 0.0 or laden > 0.0:
		return
	if munition == 0:
		_klang.klick.play()
		betreiber.sage("leer")
		return
	var richtung := -kamera.global_basis.z
	richtung.y += 0.012
	richtung = richtung.normalized()
	bude.schiessen(kamera.global_position + richtung * 0.7 + Vector3(0, -0.05, 0), richtung, kaliber)
	munition -= 1
	warten = 0.35
	Formen.stoss(self, kamera.global_position + richtung * 0.9 + Vector3(0, -0.12, 0), Color(0.8, 0.8, 0.85, 0.2), false, 0.07, 0.25)
	var k: float = Ballistik.KALIBER[kaliber].kick
	pitch += k
	yaw += randf_range(-0.5, 0.5) * k
	rueckstoss += k * 0.35
	gewehr.position.z = -0.07
	_klang.schuss.play()

func nachladen() -> void:
	if amGewehr and munition < MAGAZIN and laden <= 0.0:
		laden = 1.4
		_klang.klick.play()

func _bei_treffer(art: String, gefallen: bool) -> void:
	_klang[art].play()
	if gefallen and (art == "stoff" or _uhr - _treffer_gesagt > 6.0):
		if betreiber.sage(art, art == "stoff"):
			_treffer_gesagt = _uhr

func _bei_geschoss_weg(traf: bool) -> void:
	if not traf and amGewehr and randf() < 0.45:
		betreiber.sage("daneben_%d" % (1 if randf() < 0.5 else 2))

func fragen(nr: int) -> void:
	var thema: String = ["bude", "kirmes", "stimme"][nr]
	redet = false
	betreiber.sage("antwort_" + thema, true)

func _unhandled_input(e: InputEvent) -> void:
	if get_tree().paused:
		if e.is_action_pressed("ui_cancel"):
			_pause(false)
		return
	# Solange ein Stand offen ist, gehört die Eingabe dem Bedienfeld
	if staende.offen != "":
		if e.is_action_pressed("ui_cancel"):
			staende.schliessen()
		return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var f := 0.0012 if amGewehr else 0.0025
		yaw -= e.relative.x * f
		pitch = clampf(pitch - e.relative.y * f, -0.9, 0.9)
	elif faehrt:
		if e.is_action_pressed("ui_cancel"):
			mitfahren(false)
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		feuern()
	elif e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_ESCAPE:
				if redet:
					redet = false
				elif amGewehr:
					gewehr_nehmen(false)
					betreiber.sage("tschuess", true)
				else:
					_pause(true)
			KEY_E:
				if not amGewehr and _nah_am_tresen():
					gewehr_nehmen(true)
				elif not amGewehr and staende.nah() != "":
					redet = false
					staende.oeffnen(staende.nah())
			KEY_R:
				nachladen()
			KEY_Q:
				if amGewehr:
					kaliber = "6" if kaliber == "4.5" else "4.5"
					betreiber.sage("kork" if kaliber == "6" else "diabolo", true)
			KEY_F:
				if kamera.position.distance_to(betreiber.position + Vector3(0, 1.7, 0)) < 9.0:
					redet = not redet
			KEY_1, KEY_2, KEY_3:
				if redet:
					fragen(e.physical_keycode - KEY_1)

func _process(delta: float) -> void:
	if get_tree().paused:
		return
	_uhr += delta
	warten -= delta
	if laden > 0.0:
		laden -= delta
		if laden <= 0.0:
			munition = MAGAZIN
			_klang.klick.play()
	if rueckstoss > 0.0:
		var s := minf(rueckstoss, delta * 0.12)
		pitch -= s
		rueckstoss -= s
	gewehr.position.z = lerpf(gewehr.position.z, -0.12, delta * 10.0)
	bude.wind = Vector3(sin(_uhr * 0.13) * 1.4 + sin(_uhr * 0.37) * 0.5, 0, 0)
	if faehrt:
		kamera.position = welt.sitzplatz()
		if welt.fahrt_fertig():
			mitfahren(false)
	elif not amGewehr and staende.offen == "":
		_gehen(delta)
	if not _begruesst and kamera.position.distance_to(TRESEN) < 6.0:
		_begruesst = betreiber.sage("gruss_%d" % (1 if randf() < 0.5 else 2))
	if amGewehr and bude.alle_unten():
		bude.neu_aufstellen()
		betreiber.sage("abgeraeumt", true)
	kamera.rotation = Vector3(pitch, yaw, 0)
	kamera.fov = lerpf(kamera.fov, 52.0 if amGewehr else 68.0, delta * 5.0)
	_anzeigen()

func _ziel_hinweis() -> String:
	if _nah_am_tresen():
		return "\nE: Gewehr nehmen"
	var id := staende.nah()
	if id == "rad":
		return "\nE: Riesenrad: Mein 2026"
	if id == "zelt":
		return "\nE: Das stille Zelt betreten"
	if id != "":
		return "\nE: %s" % staende.stand(id).def.name
	return "\nVorn: die Schützenbude. Hinter dir: die elf Stände und das stille Zelt."

func _gehen(delta: float) -> void:
	var e := Vector2(
		float(Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_A)),
		float(Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_W)))
	if e == Vector2.ZERO:
		return
	var tempo := 6.0 if Input.is_physical_key_pressed(KEY_SHIFT) else 3.2
	var schritt := Basis(Vector3.UP, yaw) * Vector3(e.x, 0, e.y).normalized() * tempo * delta
	kamera.position.x = clampf(kamera.position.x + schritt.x, -7.0, 7.0)
	kamera.position.z = clampf(kamera.position.z + schritt.z, TRESEN.z, 60.0)
	kamera.position = leben.ausweichen(kamera.position)

func _anzeigen() -> void:
	_kreuz.visible = amGewehr
	_hinweis.visible = staende.offen == ""
	var w := bude.wind.x
	var wind := "%.1f m/s %s" % [absf(w), "nach rechts" if w > 0.0 else "nach links"]
	var mag := "lädt …" if laden > 0.0 else "%d von %d" % [munition, MAGAZIN]
	tafel.text = "Punkte: %d\nKugeln: %s\n%s\nWind: %s" % [bude.punkte, mag, Ballistik.KALIBER[kaliber].name, wind]
	if faehrt:
		_hinweis.text = "Maus: umsehen · Esc: aussteigen"
	elif redet:
		_hinweis.text = "Frag den Budenbetreiber:\n1  Wie funktioniert die Bude?\n2  Was ist das für eine Kirmes?\n3  Bist du ein echter Mensch?\nF  Schliessen"
	elif amGewehr:
		_hinweis.text = "Linke Maustaste: schiessen · R: nachladen · Q: Kaliber wechseln\nF: reden · Esc: Gewehr hinlegen"
	else:
		_hinweis.text = "WASD: gehen · Maus: umsehen · F: reden · Esc: Pause" + _ziel_hinweis() + "\nStempel: %d von %d" % [staende.notiert.size(), staende.liste.size()]
