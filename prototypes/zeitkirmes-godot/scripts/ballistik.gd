class_name Ballistik
extends RefCounted
## Flug und Treffer, übernommen aus ../zeitkirmes-2026/js/shooting.js (Spielwerte, nicht vermessen).

const KALIBER := {
	"4.5": {"name": "4,5-mm-Diabolo", "v": 62.0, "drag": 0.011, "r": 0.025, "power": 1.0, "kick": 0.035, "farbe": Color(0.85, 0.87, 0.9)},
	"6": {"name": "6-mm-Korkkugel", "v": 34.0, "drag": 0.03, "r": 0.05, "power": 1.6, "kick": 0.055, "farbe": Color(0.78, 0.61, 0.38)},
}
const WIDERSTAND := {"ballon": 0.15, "holz": 1.2, "ente": 0.7, "stoff": 0.5}
const PUNKTE := {"ballon": 10, "ente": 25, "holz": 50, "stoff": 100}

## Ein Zeitschritt. Der Luftwiderstand wirkt relativ zur bewegten Luft, so entsteht Winddrift.
static func schritt(pos: Vector3, v: Vector3, wind: Vector3, drag: float, h: float) -> Array:
	var rel := v - wind
	v += rel * (-drag * rel.length() * h)
	v.y -= 9.81 * h
	return [pos + v * h, v]

## Abstand eines Punktes zur Strecke a-b, damit schnelle Kugeln nichts überspringen.
static func abstand_strecke(p: Vector3, a: Vector3, b: Vector3) -> float:
	return p.distance_to(Geometry3D.get_closest_point_to_segment(p, a, b))
