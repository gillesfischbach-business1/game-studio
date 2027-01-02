extends Node
## Automatischer Durchlauf: schiesst auf Ziele, prüft Treffer, macht Bilder.
## Aufruf: godot --path . -- --test=<Bilderordner>  (oder nur --test)

var spiel: Node
var ordner := "user://"
var fehler := 0

func _ready() -> void:
	spiel = get_parent()
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--test="):
			ordner = a.trim_prefix("--test=")
	_lauf.call_deferred()

func _warte(s: float) -> void:
	await get_tree().create_timer(s).timeout

func _bild(name: String) -> void:
	await RenderingServer.frame_post_draw
	var fehlercode := get_viewport().get_texture().get_image().save_png(ordner.path_join(name + ".png"))
	print("BILD ", name, " ", fehlercode)

func _pruefe(was: String, ok: bool) -> void:
	print(("OK     " if ok else "FEHLER ") + was)
	if not ok:
		fehler += 1

## Richtung suchen, mit der die Kugel trotz Fall und Wind den Punkt trifft.
func _zielen(punkt: Vector3, kaliber: String) -> void:
	var k: Dictionary = Ballistik.KALIBER[kaliber]
	var cam: Camera3D = spiel.kamera
	var soll := punkt
	for versuch in 8:
		var d := (soll - cam.position).normalized()
		spiel.yaw = atan2(-d.x, -d.z)
		spiel.pitch = asin(d.y)
		var r := (Basis.from_euler(Vector3(spiel.pitch, spiel.yaw, 0)) * Vector3.FORWARD)
		r = (r + Vector3(0, 0.012, 0)).normalized()
		var pos: Vector3 = cam.position + r * 0.7 + Vector3(0, -0.05, 0)
		var v: Vector3 = r * k.v
		while pos.z > punkt.z and v.z < 0.0:
			var n := Ballistik.schritt(pos, v, spiel.bude.wind, k.drag, 0.002)
			pos = n[0]
			v = n[1]
		soll += punkt - pos

func _blick(von: Vector3, auf: Vector3) -> void:
	spiel.kamera.position = von
	var d := (auf - von).normalized()
	spiel.yaw = atan2(-d.x, -d.z)
	spiel.pitch = asin(d.y)

func _staende_pruefen() -> void:
	var st: Staende = spiel.staende
	_pruefe("11 Stände (sind %d)" % st.liste.size(), st.liste.size() == 11)
	var fehlend := []
	for id in load("res://data/dialog_staende.json").data:
		if not ResourceLoader.exists("res://assets/stimme/staende/%s.wav" % id):
			fehlend.append(id)
	_pruefe("Alle Sprachdateien da %s" % [fehlend], fehlend.is_empty())
	_blick(Vector3(0, 1.72, 13.0), Vector3(0, 2.0, 30.0))
	await _warte(1.0)
	await _bild("06_gasse")
	var nr := 0
	for s in st.liste:
		var id: String = s.def.id
		var vor := 1.0 if s.pos.x < 0.0 else -1.0
		_blick(Vector3(s.pos.x + vor * 4.6, 1.72, s.pos.z - 1.2), s.pos + Vector3(0, 2.3, 0))
		await _warte(0.7)
		if nr < 3 or id == "lux":
			await _bild("07_stand_" + id)
		_blick(Vector3(s.pos.x + vor * 3.0, 1.72, s.pos.z), s.pos + Vector3(0, 1.6, 0))
		await _warte(0.2)
		_pruefe("%s: in Reichweite" % id, st.nah() == id)
		st.oeffnen(id)
		st.regler.value = float(s.def.guess.value)
		if nr == 0:
			await _warte(0.5)
			await _bild("08_frage")
		st.schaetzen(id)
		_pruefe("%s: richtiger Tipp wird erkannt" % id, st.ergebnis == "richtig")
		if nr == 0:
			await _warte(0.5)
			await _bild("09_fakten")
		st._sichtweisen(s)
		_pruefe("%s: %d Sichtweisen und unentschieden" % [id, s.def.views.size()], st.wahl.size() == s.def.views.size() + 1)
		_pruefe("%s: nichts vorausgewählt" % id, not st.wahl.any(func(c): return c.button_pressed))
		st.notieren(id, 3)
		_pruefe("%s: ohne Auswahl kein Stempel" % id, not st.notiert.has(id))
		st.wahl[nr % st.wahl.size()].button_pressed = true
		st.notieren(id, 4)
		_pruefe("%s: notiert" % id, st.notiert.has(id))
		if nr == 0:
			await _warte(0.5)
			await _bild("10_sichtweisen")
		st.schliessen()
		nr += 1
	_pruefe("11 Stempel", st.notiert.size() == 11)
	_blick(Vector3(0, 1.72, 55.0), Vector3(0, 2.0, 62.0))
	await _warte(1.0)
	await _bild("11_stilles_zelt")
	_blick(Vector3(0, 1.72, 58.0), Vector3(0, 1.4, 63.0))
	_pruefe("Stilles Zelt in Reichweite", st.nah() == "zelt")
	st.oeffnen("zelt")
	await _warte(0.5)
	await _bild("12_zelt_text")
	for i in 5:
		st.anzuenden()
	st.schliessen()
	_pruefe("5 Lichter brennen", st.kerzen == 5)
	await _warte(0.5)
	await _bild("13_lichter")
	await _rad_pruefen()
	var leben: Leben = spiel.leben
	_pruefe("Besucher auf dem Platz (%d)" % leben.figuren.size(), leben.figuren.size() >= 12)
	_blick(Vector3(1.3, 1.72, 9.6), Vector3(3.4, 1.3, 12.5))
	var tiefste := 9.0
	var hoechste := -9.0
	for f in leben.figuren:
		var skelett: Skeleton3D = f.find_children("*", "Skeleton3D", true, false)[0]
		var fuss := 9.0
		for knochen in ["Bip01 L Toe0", "Bip01 R Toe0"]:
			fuss = minf(fuss, (skelett.global_transform * skelett.get_bone_global_pose(skelett.find_bone(knochen))).origin.y)
		if f.visible:
			tiefste = minf(tiefste, fuss)
			hoechste = maxf(hoechste, fuss)
	_pruefe("Füsse am Boden (Zehen %.2f bis %.2f m)" % [tiefste, hoechste], tiefste > -0.06 and hoechste < 0.12)
	var start := leben.figuren.map(func(f): return f.position)
	await _warte(1.0)
	_pruefe("Besucher laufen herum", range(leben.figuren.size()).filter(func(i): return leben.figuren[i].position.distance_to(start[i]) > 0.3).size() >= 5)
	leben.neu_beginnen()
	await _warte(1.2)
	_pruefe("Besucher unterhalten sich", leben.figuren.any(func(f): return f.spricht_gerade()))
	await _bild("17_besucher")
	_blick(Vector3(2.4, 1.72, 5.4), Vector3(5.4, 1.3, 3.2))
	await _warte(1.5)
	await _bild("18_mandeln")
	# Bildrate ohne gleichzeitiges Speichern von Bildern messen
	for ort in [["Start_Gasse", 13.0, 30.0], ["Mitte_Gasse", 30.0, 50.0], ["Zelt", 55.0, 62.0]]:
		_blick(Vector3(0, 1.72, ort[1]), Vector3(0, 2.0, ort[2]))
		await _warte(4.0)
		print("BILDRATE_", ort[0], " ", Engine.get_frames_per_second())

func _rad_pruefen() -> void:
	var st: Staende = spiel.staende
	_blick(Vector3(Staende.KASSE.x, 1.72, Staende.KASSE.z + 2.0), Staende.KASSE + Vector3(0, 1.7, 0))
	await _warte(0.5)
	await _bild("14_kasse")
	_pruefe("Riesenrad-Kasse in Reichweite", st.nah() == "rad")
	st.oeffnen("rad")
	await _warte(0.5)
	await _bild("15_bilanz")
	_pruefe("Bilanz nennt 11 Themen", st.bilanz_text().split("\n").size() == 11)
	_pruefe("Ohne Haken wird nichts gespeichert", not FileAccess.file_exists(st.speicherpfad))
	st.merken_setzen(true)
	_pruefe("Mit Haken wird gespeichert", FileAccess.file_exists(st.speicherpfad))
	var vorher := st.bilanz_text()
	st.notiert.clear()
	st.laden()
	_pruefe("Laden stellt Bilanz und Lichter wieder her", st.bilanz_text() == vorher and st.kerzen >= 5)
	st.alles_loeschen()
	_pruefe("Löschen entfernt alles", st.notiert.is_empty() and st.kerzen == 0 and not FileAccess.file_exists(st.speicherpfad))
	st.schliessen()
	spiel.mitfahren(true, 1.0)
	await _warte(3.1)
	_pruefe("Gondel ist oben (Höhe %.0f m)" % spiel.kamera.position.y, spiel.kamera.position.y > 18.0)
	await _bild("16_riesenrad")
	await _warte(4.0)
	_pruefe("Fahrt endet nach einer Runde am Boden", not spiel.faehrt and spiel.kamera.position.y < 2.0)

## Bildrate in der Gasse, während jeweils ein Effekt ausgeschaltet ist.
func _messen() -> void:
	var env: Environment = spiel.welt.umgebung
	_blick(Vector3(0, 1.72, 30.0), Vector3(0, 2.0, 50.0))
	var schritte := [["alles_an", func(): pass], ["ohne_ssil", func(): env.ssil_enabled = false],
		["ohne_dunst", func(): env.volumetric_fog_enabled = false], ["ohne_ssao", func(): env.ssao_enabled = false],
		["ohne_glow", func(): env.glow_enabled = false],
		["ohne_partikel", func(): get_tree().call_group("partikel", "hide")],
		["ohne_figuren", func():
			for f in spiel.leben.figuren: f.process_mode = Node.PROCESS_MODE_DISABLED; f.hide()],
		["ohne_baeume", func():
			for m in spiel.leben.find_children("*", "MultiMeshInstance3D", true, false): m.hide()]]
	for s in schritte:
		s[1].call()
		await _warte(3.0)
		print("BILDRATE_", s[0], " ", Engine.get_frames_per_second(), " Zeichenaufträge ", Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))

func _lauf() -> void:
	await _warte(2.0)
	await _bild("01_festplatz")
	spiel.gewehr_nehmen(true)
	await _warte(2.0)
	await _bild("02_am_tresen")
	_pruefe("Gewehr in der Hand, 6 Kugeln", spiel.amGewehr and spiel.munition == 6)

	spiel.kaliber = "6"
	var bude: Bude = spiel.bude
	var geprueft := 0
	for art in ["holz", "stoff", "holz"]:
		for z in bude.ziele:
			if z.art != art or z.unten:
				continue
			_zielen(bude.to_global(bude.mitte_von(z)), "6")
			await _warte(0.1)
			spiel.feuern()
			await _warte(1.0)
			_pruefe("%s getroffen und gefallen" % art, z.unten)
			geprueft += 1
			break
	await _bild("03_nach_treffern")
	_pruefe("Punkte = 200 (ist %d)" % bude.punkte, bude.punkte >= 200)
	_pruefe("Magazin 3 (ist %d)" % spiel.munition, spiel.munition == 6 - geprueft)
	spiel.nachladen()
	await _warte(1.7)
	_pruefe("Nachgeladen", spiel.munition == 6)

	spiel.kaliber = "4.5"
	spiel.pitch = 0.6
	spiel.yaw = 0.0
	await _warte(0.1)
	var vorher := bude.punkte
	spiel.feuern()
	await _warte(2.3)
	_pruefe("Schuss in die Luft zählt nicht", bude.punkte == vorher and bude.geschosse.is_empty())

	spiel.gewehr_nehmen(false)
	var b: Betreiber = spiel.betreiber
	spiel.kamera.position = b.position + Vector3(-0.55, 1.62, 1.35)
	var d: Vector3 = (b.position + Vector3(0, 1.45, 0) - spiel.kamera.position).normalized()
	spiel.yaw = atan2(-d.x, -d.z)
	spiel.pitch = asin(d.y)
	b.sage("antwort_kirmes", true)
	await _warte(1.3)
	_pruefe("Betreiber spricht", b.spricht_gerade())
	await _bild("04_budenbetreiber")
	spiel.kamera.position = Vector3(1.5, 1.72, 4.0)
	spiel.yaw = 0.15
	spiel.pitch = 0.12
	await _warte(2.0)
	await _bild("05_uebersicht")
	print("BILDRATE ", Engine.get_frames_per_second())
	await _staende_pruefen()
	if OS.get_cmdline_user_args().has("--messen"):
		await _messen()
	print("ERGEBNIS Fehler: ", fehler)
	get_tree().quit(1 if fehler > 0 else 0)
