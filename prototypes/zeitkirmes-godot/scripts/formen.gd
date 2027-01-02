class_name Formen
## Selbst erzeugte, runde Formen: Stoffdächer, Vorhänge, Fässer, Ballons, Bäume, Partikel.

static var _cache := {}

## Körper, der durch Drehen eines Umrisses entsteht. Punkte als (Radius, Höhe), von unten nach oben.
static func drehkoerper(profil: Array, seiten := 24) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in profil.size():
		for i in seiten + 1:
			var a := TAU * i / seiten
			st.set_uv(Vector2(float(i) / seiten, float(j) / (profil.size() - 1)))
			st.add_vertex(Vector3(cos(a) * profil[j].x, profil[j].y, sin(a) * profil[j].x))
	var r := seiten + 1
	for j in profil.size() - 1:
		for i in seiten:
			for k in [j * r + i + 1, (j + 1) * r + i + 1, (j + 1) * r + i, j * r + i + 1, (j + 1) * r + i, j * r + i]:
				st.add_index(k)
	st.generate_normals()
	return st.commit()

static func _stoffmaterial() -> StandardMaterial3D:
	if not _cache.has("stoff"):
		var m := Welt.foto_material("fabric_pattern_07", Vector3(1.5, 1.5, 1.5))
		m.albedo_texture = null
		m.vertex_color_use_as_albedo = true
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		_cache["stoff"] = m
	return _cache["stoff"]

static func _flaeche(st: SurfaceTool, spalten: int, zeilen: int, punkt: Callable, farbe: Callable) -> void:
	for i in spalten:
		var c: Color = farbe.call(i)
		for j in zeilen:
			var u0 := float(i) / spalten
			var u1 := float(i + 1) / spalten
			var v0 := float(j) / zeilen
			var v1 := float(j + 1) / zeilen
			for uv in [Vector2(u0, v0), Vector2(u1, v0), Vector2(u1, v1), Vector2(u0, v0), Vector2(u1, v1), Vector2(u0, v1)]:
				st.set_color(c)
				st.add_vertex(punkt.call(uv.x, uv.y))

static func _fertig(eltern: Node3D, st: SurfaceTool, pos: Vector3) -> MeshInstance3D:
	st.generate_normals()
	return Welt.netz(eltern, st.commit(), _stoffmaterial(), pos)

## Gestreiftes, durchhängendes Stoffdach mit gewelltem Volant an der Vorderkante.
static func markise(eltern: Node3D, breite: float, tiefe: float, h_hinten: float, h_vorn: float, farbe: Color, pos := Vector3.ZERO) -> void:
	var bahnen := int(breite / 0.4)
	var streifen := func(i: int) -> Color:
		@warning_ignore("integer_division")
		return farbe if (i / 3) % 2 == 0 else Color(0.82, 0.76, 0.64)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_flaeche(st, bahnen * 3, 10, func(u: float, v: float) -> Vector3:
		var haengen := sin(v * PI) * 0.12 + absf(sin(u * PI * 3.0)) * 0.05 * sin(v * PI)
		return Vector3((u - 0.5) * breite, lerpf(h_hinten, h_vorn, v) - haengen, (v - 0.5) * tiefe), streifen)
	_flaeche(st, bahnen * 6, 1, func(u: float, v: float) -> Vector3:
		var bogen := 0.14 + 0.12 * absf(sin(u * PI * bahnen * 0.9))
		return Vector3((u - 0.5) * breite, h_vorn - v * bogen, tiefe * 0.5 + sin(u * PI * bahnen * 2.0) * 0.015),
		func(i: int) -> Color: return streifen.call(i / 2))
	_fertig(eltern, st, pos)

## Faltenwurf, z. B. als Rückwand einer Bude.
static func vorhang(eltern: Node3D, breite: float, hoehe: float, farbe: Color, pos: Vector3) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_flaeche(st, int(breite * 22), 8, func(u: float, v: float) -> Vector3:
		var falte := sin(u * breite * 13.0) * 0.06 + sin(u * breite * 5.3 + 1.0) * 0.03
		return Vector3((u - 0.5) * breite, v * hoehe, falte * (1.15 - v * 0.6)),
		func(_i: int) -> Color: return farbe)
	_fertig(eltern, st, pos)

static func _eisen() -> StandardMaterial3D:
	if not _cache.has("eisen"):
		_cache["eisen"] = Welt.material(Color(0.12, 0.11, 0.11), 0.45, 0.8)
	return _cache["eisen"]

static func fass(eltern: Node3D, pos: Vector3, gross := 1.0) -> void:
	var n := Node3D.new()
	n.position = pos
	n.scale = Vector3.ONE * gross
	eltern.add_child(n)
	var holz := Welt.foto_material("brown_planks_05", Vector3(1.2, 1.2, 1.2))
	Welt.netz(n, drehkoerper([Vector2(0, 0), Vector2(0.27, 0), Vector2(0.33, 0.18), Vector2(0.36, 0.45), Vector2(0.33, 0.72), Vector2(0.27, 0.9), Vector2(0.25, 0.86), Vector2(0, 0.86)]), holz, Vector3.ZERO)
	for ring in [[0.313, 0.12], [0.353, 0.33], [0.353, 0.57], [0.313, 0.78]]:
		var t := TorusMesh.new()
		t.inner_radius = ring[0] - 0.006
		t.outer_radius = ring[0] + 0.016
		Welt.netz(n, t, _eisen(), Vector3(0, ring[1], 0))

## Seil oder Kabel zwischen zwei Punkten, mit Durchhang.
static func seil(eltern: Node3D, a: Vector3, b: Vector3, durchhang: float, dicke := 0.012, stuecke := 14) -> void:
	var alt := a
	for i in range(1, stuecke + 1):
		var t := float(i) / stuecke
		var neu := a.lerp(b, t) - Vector3(0, sin(t * PI) * durchhang, 0)
		var z := CylinderMesh.new()
		z.top_radius = dicke
		z.bottom_radius = dicke
		z.height = alt.distance_to(neu)
		z.radial_segments = 5
		z.rings = 1
		var mi := Welt.netz(eltern, z, _eisen(), (alt + neu) * 0.5)
		mi.quaternion = Quaternion(Vector3.UP, (neu - alt).normalized())
		alt = neu

## Luftballon in Eiform mit Knoten; Ursprung in der Mitte.
static func ballon(eltern: Node3D, radius: float, farbe: Color, pos: Vector3) -> Node3D:
	var n := Node3D.new()
	n.position = pos
	eltern.add_child(n)
	var haut := Welt.material(farbe, 0.08, 0.1)
	haut.rim_enabled = true
	haut.rim = 0.6
	haut.clearcoat_enabled = true
	var profil := []
	for i in 13:
		var w := PI * i / 12.0
		var y := -cos(w)
		profil.append(Vector2(sin(w) * radius * (1.0 if y > 0.0 else 1.0 + y * 0.18), y * radius * (1.2 if y > 0.0 else 1.35)))
	Welt.netz(n, drehkoerper(profil), haut, Vector3.ZERO)
	Welt.netz(n, drehkoerper([Vector2(0.0, -radius * 1.5), Vector2(radius * 0.13, -radius * 1.48), Vector2(0.012, -radius * 1.33)], 10), haut, Vector3.ZERO)
	return n

static func _extrudiert(punkte: PackedVector2Array, tiefe: float) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ecken := Geometry2D.triangulate_polygon(punkte)
	for seite in [1.0, -1.0]:
		for i in range(0, ecken.size(), 3):
			for k in ([0, 1, 2] if seite > 0.0 else [0, 2, 1]):
				var p := punkte[ecken[i + k]]
				st.add_vertex(Vector3(p.x, p.y, seite * tiefe * 0.5))
	for i in punkte.size():
		var a := punkte[i]
		var b := punkte[(i + 1) % punkte.size()]
		var v := [Vector3(a.x, a.y, tiefe * 0.5), Vector3(b.x, b.y, tiefe * 0.5), Vector3(b.x, b.y, -tiefe * 0.5), Vector3(a.x, a.y, -tiefe * 0.5)]
		for k in [0, 1, 2, 0, 2, 3]:
			st.add_vertex(v[k])
	st.generate_normals()
	return st.commit()

## Lackierte Blechente, wie in einer echten Schiessbude. Ursprung unten in der Mitte.
static func blechente(eltern: Node3D, lack: Material) -> void:
	var doppelt := lack.duplicate() as StandardMaterial3D
	doppelt.cull_mode = BaseMaterial3D.CULL_DISABLED
	var umriss := PackedVector2Array([Vector2(-0.31, 0.31), Vector2(-0.23, 0.15), Vector2(-0.11, 0.04), Vector2(0.09, 0.02), Vector2(0.23, 0.09), Vector2(0.27, 0.22), Vector2(0.21, 0.33), Vector2(0.19, 0.38), Vector2(0.27, 0.43), Vector2(0.28, 0.52), Vector2(0.22, 0.59), Vector2(0.14, 0.59), Vector2(0.08, 0.53), Vector2(0.08, 0.44), Vector2(0.11, 0.36), Vector2(0.02, 0.32), Vector2(-0.12, 0.31), Vector2(-0.22, 0.34)])
	Welt.netz(eltern, _extrudiert(umriss, 0.07), doppelt, Vector3.ZERO)
	var fluegel := Welt.material(Color(0.85, 0.55, 0.05), 0.3, 0.4)
	fluegel.cull_mode = BaseMaterial3D.CULL_DISABLED
	var form := PackedVector2Array([Vector2(-0.18, 0.22), Vector2(-0.06, 0.11), Vector2(0.08, 0.11), Vector2(0.14, 0.19), Vector2(0.06, 0.25), Vector2(-0.06, 0.24)])
	Welt.netz(eltern, _extrudiert(form, 0.1), fluegel, Vector3.ZERO)
	var rot := Welt.material(Color(0.85, 0.28, 0.06), 0.3, 0.2)
	rot.cull_mode = BaseMaterial3D.CULL_DISABLED
	var schnabel := PackedVector2Array([Vector2(0.27, 0.51), Vector2(0.40, 0.485), Vector2(0.40, 0.46), Vector2(0.27, 0.45)])
	Welt.netz(eltern, _extrudiert(schnabel, 0.05), rot, Vector3.ZERO)
	Welt.kugel(eltern, 0.022, Welt.material(Color(0.03, 0.03, 0.03), 0.1), Vector3(0.2, 0.52, 0.04))

static func fell(farbe: Color) -> StandardMaterial3D:
	if not _cache.has("fellnormale"):
		var rauschen := FastNoiseLite.new()
		rauschen.frequency = 0.12
		var t := NoiseTexture2D.new()
		t.noise = rauschen
		t.seamless = true
		t.as_normal_map = true
		t.bump_strength = 9.0
		_cache["fellnormale"] = t
	var m := Welt.material(farbe, 1.0)
	m.normal_enabled = true
	m.normal_texture = _cache["fellnormale"]
	m.normal_scale = 1.4
	m.uv1_triplanar = true
	m.uv1_scale = Vector3(4, 4, 4)
	m.rim_enabled = true
	m.rim = 0.12
	return m

## Teddybär; Ursprung unten, etwa 0,85 m hoch bei gross = 1.
static func teddy(eltern: Node3D, farbe: Color) -> void:
	var pelz := fell(farbe)
	var hell := fell(farbe.lightened(0.35))
	var schwarz := Welt.material(Color(0.03, 0.02, 0.02), 0.12)
	var rumpf := Welt.kugel(eltern, 0.22, pelz, Vector3(0, 0.3, 0))
	rumpf.scale = Vector3(1.0, 1.15, 0.9)
	Welt.kugel(eltern, 0.15, hell, Vector3(0, 0.28, 0.1)).scale = Vector3(0.9, 1.1, 0.7)
	Welt.kugel(eltern, 0.17, pelz, Vector3(0, 0.65, 0))
	Welt.kugel(eltern, 0.08, hell, Vector3(0, 0.61, 0.14)).scale = Vector3(1.1, 0.8, 0.9)
	Welt.kugel(eltern, 0.026, schwarz, Vector3(0, 0.64, 0.215))
	for s in [-1.0, 1.0]:
		Welt.kugel(eltern, 0.075, pelz, Vector3(s * 0.135, 0.79, 0)).scale.z = 0.6
		Welt.kugel(eltern, 0.045, hell, Vector3(s * 0.135, 0.79, 0.035)).scale.z = 0.5
		Welt.kugel(eltern, 0.022, schwarz, Vector3(s * 0.062, 0.7, 0.15))
		for glied in [[Vector3(s * 0.23, 0.35, 0.05), Vector3(-0.5, 0, s * 0.7), 0.075, 0.3], [Vector3(s * 0.14, 0.1, 0.16), Vector3(-1.35, -s * 0.3, 0), 0.095, 0.32]]:
			var k := CapsuleMesh.new()
			k.radius = glied[2]
			k.height = glied[3]
			Welt.netz(eltern, k, pelz, glied[0], glied[1])
		Welt.kugel(eltern, 0.065, hell, Vector3(s * 0.185, 0.115, 0.29)).scale.z = 0.4
	var schleife := Welt.material(Color(0.7, 0.05, 0.1), 0.35)
	for s in [-1.0, 1.0]:
		Welt.netz(eltern, drehkoerper([Vector2(0.0, -0.06), Vector2(0.04, 0.05), Vector2(0.0, 0.06)], 8), schleife, Vector3(s * 0.055, 0.49, 0.17), Vector3(0, 0, s * PI / 2))

## Baum aus Stamm, Ästen und vielen einzelnen Blättern.
static func baum(eltern: Node3D, pos: Vector3, hoehe: float, zufall: RandomNumberGenerator) -> void:
	var n := Node3D.new()
	n.position = pos
	eltern.add_child(n)
	if not _cache.has("rinde"):
		_cache["rinde"] = Welt.material(Color(0.09, 0.06, 0.04), 1.0)
		var blatt := Welt.material(Color(0.1, 0.17, 0.07), 0.9)
		blatt.cull_mode = BaseMaterial3D.CULL_DISABLED
		blatt.backlight_enabled = true
		blatt.backlight = Color(0.12, 0.15, 0.05)
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for v in [Vector3(-0.16, 0, 0), Vector3(0, 0, -0.09), Vector3(0.16, 0, 0), Vector3(-0.16, 0, 0), Vector3(0.16, 0, 0), Vector3(0, 0, 0.09)]:
			st.add_vertex(v)
		st.generate_normals()
		_cache["blatt"] = st.commit()
		_cache["blattmat"] = blatt
	var rinde: Material = _cache["rinde"]
	Welt.netz(n, drehkoerper([Vector2(0.28, 0), Vector2(0.17, 0.3), Vector2(0.13, hoehe * 0.45), Vector2(0.05, hoehe * 0.75)], 10), rinde, Vector3.ZERO)
	var krone := Vector3(0, hoehe * 0.72, 0)
	for i in 7:
		var ende := krone + Vector3(zufall.randf_range(-1.4, 1.4), zufall.randf_range(-0.4, 1.2), zufall.randf_range(-1.4, 1.4))
		seil(n, Vector3(0, hoehe * zufall.randf_range(0.35, 0.55), 0), ende, -0.15, 0.035, 3)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = _cache["blatt"]
	mm.instance_count = 900
	for i in mm.instance_count:
		var r := Vector3(zufall.randfn(0, 1), zufall.randfn(0, 1), zufall.randfn(0, 1)).normalized() * pow(zufall.randf(), 0.35)
		var b := Basis.from_euler(Vector3(zufall.randf_range(-0.9, 0.9), zufall.randf() * TAU, zufall.randf_range(-0.9, 0.9)))
		mm.set_instance_transform(i, Transform3D(b, krone + r * Vector3(1.9, 1.5, 1.9) + Vector3(0, 0.3, 0)))
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = _cache["blattmat"]
	n.add_child(mmi)

# ---------------------------------------------------------------- Zusammenfassen

## Fasst alle unbeweglichen Teile unter einem Knoten zu einem Netz je Material zusammen.
## Das spart der Grafikkarte Tausende einzelne Zeichenaufträge. Bewegte Teile werden ausgelassen.
static func verschmelzen(wurzel: Node3D, ausser: Array = []) -> void:
	var gruppen := {}
	_sammeln(wurzel, Transform3D.IDENTITY, ausser, gruppen)
	for g in gruppen.values():
		if g.teile.size() < 2:
			continue
		var punkte := PackedVector3Array()
		var normalen := PackedVector3Array()
		var farben := PackedColorArray()
		var uvs := PackedVector2Array()
		var ecken := PackedInt32Array()
		for teil in g.teile:
			var mi: MeshInstance3D = teil[0]
			var lage: Transform3D = teil[1]
			var dreh := lage.basis.inverse().transposed()
			for s in mi.mesh.get_surface_count():
				var a := mi.mesh.surface_get_arrays(s)
				var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
				var anfang := punkte.size()
				for i in v.size():
					punkte.append(lage * v[i])
					normalen.append((dreh * a[Mesh.ARRAY_NORMAL][i]).normalized())
					farben.append(a[Mesh.ARRAY_COLOR][i] if a[Mesh.ARRAY_COLOR] != null and a[Mesh.ARRAY_COLOR].size() else Color.WHITE)
					uvs.append(a[Mesh.ARRAY_TEX_UV][i] if a[Mesh.ARRAY_TEX_UV] != null and a[Mesh.ARRAY_TEX_UV].size() else Vector2.ZERO)
				if a[Mesh.ARRAY_INDEX] != null and a[Mesh.ARRAY_INDEX].size():
					for i in a[Mesh.ARRAY_INDEX]:
						ecken.append(anfang + i)
				else:
					for i in v.size():
						ecken.append(anfang + i)
			mi.get_parent().remove_child(mi)
		var daten := []
		daten.resize(Mesh.ARRAY_MAX)
		daten[Mesh.ARRAY_VERTEX] = punkte
		daten[Mesh.ARRAY_NORMAL] = normalen
		daten[Mesh.ARRAY_COLOR] = farben
		daten[Mesh.ARRAY_TEX_UV] = uvs
		daten[Mesh.ARRAY_INDEX] = ecken
		var netz := ArrayMesh.new()
		netz.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, daten)
		Welt.netz(wurzel, netz, g.material, Vector3.ZERO)
		for teil in g.teile:
			# Teile, an denen noch etwas hängt, bleiben als leere Knoten erhalten
			if teil[0].get_child_count() == 0:
				teil[0].free()
			else:
				teil[0].mesh = null
				g.halter.append(teil)
		for teil in g.halter:
			teil[2].add_child(teil[0])

static func _sammeln(knoten: Node, lage: Transform3D, ausser: Array, gruppen: Dictionary) -> void:
	for kind in knoten.get_children():
		if not kind is Node3D or kind in ausser or kind is Betreiber:
			continue
		var l: Transform3D = lage * kind.transform
		if kind is MeshInstance3D and kind.mesh and kind.material_override:
			var schluessel := _schluessel(kind.material_override)
			if not gruppen.has(schluessel):
				gruppen[schluessel] = {"material": kind.material_override, "teile": [], "halter": []}
			gruppen[schluessel].teile.append([kind, l, kind.get_parent()])
		_sammeln(kind, l, ausser, gruppen)

## Gleich aussehende Materialien bekommen denselben Schlüssel.
static func _schluessel(m: Material) -> String:
	if not m is StandardMaterial3D:
		return str(m.get_instance_id())
	var werte := []
	for e in m.get_property_list():
		if e.usage & PROPERTY_USAGE_STORAGE and not String(e.name).begins_with("resource_"):
			werte.append(m.get(e.name))
	return str(werte)

# ---------------------------------------------------------------- Partikel

static func _punktbild() -> Texture2D:
	if not _cache.has("punkt"):
		var g := Gradient.new()
		g.set_color(0, Color(1, 1, 1, 1))
		g.set_color(1, Color(1, 1, 1, 0))
		var t := GradientTexture2D.new()
		t.gradient = g
		t.fill = GradientTexture2D.FILL_RADIAL
		t.fill_from = Vector2(0.5, 0.5)
		t.fill_to = Vector2(0.5, 0.0)
		_cache["punkt"] = t
	return _cache["punkt"]

static func _wolke(eltern: Node3D, pos: Vector3, anzahl: int, dauer: float, groesse: float, farbe: Color, leuchtet: bool) -> GPUParticles3D:
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_texture = _punktbild()
	m.vertex_color_use_as_albedo = true
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.billboard_keep_scale = true
	if leuchtet:
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	var q := QuadMesh.new()
	q.size = Vector2(groesse, groesse)
	q.material = m
	var verlauf := Gradient.new()
	verlauf.set_color(0, Color(farbe, 0.0))
	verlauf.add_point(0.15, farbe)
	verlauf.set_color(verlauf.get_point_count() - 1, Color(farbe, 0.0))
	var rampe := GradientTexture1D.new()
	rampe.gradient = verlauf
	var pm := ParticleProcessMaterial.new()
	pm.color_ramp = rampe
	var p := GPUParticles3D.new()
	p.amount = anzahl
	p.lifetime = dauer
	p.process_material = pm
	p.draw_pass_1 = q
	p.position = pos
	p.add_to_group("partikel")
	eltern.add_child(p)
	return p

## Warmer Dampf, der über einem Topf aufsteigt.
static func dampf(eltern: Node3D, pos: Vector3) -> void:
	var p := _wolke(eltern, pos, 40, 3.5, 0.35, Color(0.9, 0.85, 0.8, 0.16), false)
	var pm: ParticleProcessMaterial = p.process_material
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = 0.15
	pm.direction = Vector3.UP
	pm.spread = 12.0
	pm.initial_velocity_min = 0.25
	pm.initial_velocity_max = 0.45
	pm.gravity = Vector3(0.06, 0.08, 0)
	pm.scale_min = 0.6
	pm.scale_max = 1.8
	p.preprocess = 3.5

## Feine Staubkörnchen, die im Lampenlicht schweben.
static func staub(eltern: Node3D, pos: Vector3, halb: Vector3, anzahl: int) -> void:
	var p := _wolke(eltern, pos, anzahl, 9.0, 0.025, Color(1.0, 0.82, 0.5, 0.55), true)
	var pm: ParticleProcessMaterial = p.process_material
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = halb
	pm.initial_velocity_min = 0.02
	pm.initial_velocity_max = 0.1
	pm.spread = 180.0
	pm.gravity = Vector3.ZERO
	p.preprocess = 9.0
	p.visibility_aabb = AABB(-halb - Vector3.ONE, halb * 2.0 + Vector3.ONE * 2.0)

## Kurzer Stoss beim Treffer (Splitter, Funken, Ballonfetzen) oder Rauch an der Mündung.
static func stoss(eltern: Node3D, pos: Vector3, farbe: Color, leuchtet: bool, groesse := 0.06, fall := -6.0) -> void:
	var p := _wolke(eltern, pos, 24, 0.7, groesse, farbe, leuchtet)
	var pm: ParticleProcessMaterial = p.process_material
	pm.spread = 180.0
	pm.initial_velocity_min = 0.4
	pm.initial_velocity_max = 2.2 if fall < 0.0 else 0.6
	pm.gravity = Vector3(0, fall, 0)
	p.one_shot = true
	p.explosiveness = 0.95
	p.finished.connect(p.queue_free)
