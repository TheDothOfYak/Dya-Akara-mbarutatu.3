class_name HordeToken
extends Node3D
## A horde token with its three rings: time between pulses, resources per pulse,
## and arena scale. Turn a ring by pinching its bead (trigger, fingertip on the
## bead) and dragging it round; it clicks into each setting. Gripping the bead
## and dragging works too, and so does the laser (one step per press). A ring at the bottom means chaos (the
## default). Tap two horde tokens together to link them.

signal changed()

const RING_OPTS := [[0, 2, 5, 8, 10, 15], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4]]
const RING_NAMES := ["Pulse every", "Per pulse", "Scale"]
const RING_R := [0.045, 0.063, 0.081]

var grab_radius := 0.09
var idx := [0, 0, 0]
var locked := false
var color := Color(0.85, 0.72, 0.48)
var beads: Array = []
var label: Label3D
var holder: Hand = null

func _ready() -> void:
	WorldBuilder.cyl(0.04, 0.008, Vector3.ZERO, color, self)
	for k in 3:
		var ring := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = RING_R[k] - 0.004
		tm.outer_radius = RING_R[k] + 0.004
		tm.rings = 24
		tm.ring_segments = 6
		ring.mesh = tm
		ring.material_override = WorldBuilder.mat(color.darkened(0.15 + 0.12 * k))
		add_child(ring)
		var bead := RingBead.new()
		bead.token = self
		bead.ring = k
		add_child(bead)
		beads.append(bead)
	label = WorldBuilder.label("", Vector3(0, 0.07, 0), 0.0006, self)
	add_to_group("grabbable")
	_refresh()

func votes() -> Dictionary:
	return {"interval": RING_OPTS[0][idx[0]], "amount": RING_OPTS[1][idx[1]], "scale": idx[2]}

func set_votes(v: Dictionary) -> void:
	idx[0] = max(0, RING_OPTS[0].find(int(v.get("interval", 0))))
	idx[1] = max(0, RING_OPTS[1].find(int(v.get("amount", 0))))
	idx[2] = clampi(int(v.get("scale", 0)), 0, 4)
	_refresh()

func step_ring(k: int, by := 1) -> void:
	if locked:
		return
	idx[k] = posmod(idx[k] + by, RING_OPTS[k].size())
	_refresh()
	Game.sfx.play("tick", global_position)
	changed.emit()

func set_ring_from_angle(k: int, angle: float) -> void:
	if locked:
		return
	var n: int = RING_OPTS[k].size()
	var i := posmod(roundi(angle / TAU * n), n)
	if i != idx[k]:
		idx[k] = i
		_refresh()
		Game.sfx.play("tick", global_position)
		changed.emit()

func _refresh() -> void:
	for k in 3:
		# index 0 sits at the bottom of the token (toward the holder)
		var a: float = TAU * idx[k] / RING_OPTS[k].size()
		beads[k].position = Vector3(sin(a) * RING_R[k], 0.006, cos(a) * RING_R[k])
	var a_txt := "chaos" if idx[0] == 0 else "%d s" % RING_OPTS[0][idx[0]]
	var b_txt := "chaos" if idx[1] == 0 else str(RING_OPTS[1][idx[1]])
	label.text = "Pulse every: %s\nPer pulse: %s\nScale: %s" % [a_txt, b_txt, DyaEconomy.SCALE_NAMES[idx[2]]]

func on_grab(hand: Hand):
	holder = hand
	return self

func on_release(_hand: Hand, _velocity: Vector3) -> void:
	holder = null

class RingBead:
	extends Node3D
	var token: HordeToken
	var ring := 0
	var pinch_radius := 0.03
	var grab_radius := 0.02
	var drag: Hand = null
	var drag_btn := "grip"
	var glow: MeshInstance3D

	func _ready() -> void:
		WorldBuilder.ball(0.008, Vector3.ZERO, Color(1.0, 0.95, 0.7), self)
		glow = WorldBuilder.ball(0.013, Vector3.ZERO, Color(1.0, 0.9, 0.5, 0.35), self)
		var gm := StandardMaterial3D.new()
		gm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		gm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		gm.albedo_color = Color(1.0, 0.9, 0.5, 0.35)
		glow.material_override = gm
		glow.visible = false
		add_to_group("pinchable")
		add_to_group("grabbable")
		add_to_group("laser_target")

	func on_pinch(hand: Hand) -> bool:
		if hand == token.holder or token.locked:
			return false
		drag = hand
		drag_btn = "trigger"
		return true

	func on_unpinch(hand: Hand) -> void:
		if drag == hand:
			drag = null

	func on_laser(_hand: Hand) -> void:
		token.step_ring(ring)

	func on_grab(hand: Hand):
		if hand == token.holder:
			return null
		drag = hand
		drag_btn = "grip"
		return null

	func _process(_delta: float) -> void:
		# glow while a fingertip is close enough to pinch, or while dragging
		var near := drag != null
		if not near:
			for h in get_tree().get_nodes_in_group("hands"):
				if h is Hand and h != token.holder and h.tip().distance_to(global_position) < pinch_radius:
					near = true
		glow.visible = near
		if drag == null:
			return
		if not drag.is_down(drag_btn):
			drag = null
			return
		var p: Vector3 = drag.tip() if drag_btn == "trigger" else drag.global_position
		var local := token.to_local(p)
		var before: int = token.idx[ring]
		token.set_ring_from_angle(ring, atan2(local.x, local.z))
		if token.idx[ring] != before:
			drag.rumble(0.25, 0.03)
