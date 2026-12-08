class_name PlayAssist
extends Node
## The easy-play layer over a match in a headset:
##  * throwing: hold a token and point at the field: a dotted arc shows the flight
##    and a ring the landing spot. Pull the trigger to send it. The stick nudges
##    the ring, the ring snaps to useful spots (click the stick in to stop that).
##  * quick-draw: hand in the pouch, hold the trigger: the token under your fingers
##    comes out; point and let go of the trigger to send it.
##  * waking: A / X with an empty hand wakes the token you placed last. Hold A and
##    flick the stick left / right to pick another; let go of A to wake it.
##  * moving: on a big field, push the off-hand stick forward, point at a stand and
##    let go to jump there; flick left / right to hop to the next stand along.
## Presentation and input only: everything it does reaches the match as the same
## inputs (pay, throw, spawn) the hands always sent.

const NUDGE_SPEED := 320.0  # sim units per second at full stick
const SNAP_DEG := 3.0       # the ring snaps to a spot this close, in degrees from your hand
const ARC_DOTS := 22

var scene            # the match scene
var rig: XRRig
var placed: Array = []  # pouch indices in the order they landed on the field
var _arcs := {}         # key -> MultiMeshInstance3D
var _snapped := {}      # hand -> the spot it is snapped to (for a click when it changes)
var _wake_hand: Hand = null
var _wake_sel := -1
var _wake_label: Label3D
var _stand_aim := -1
var _stand_flick_ready := true
var _draw_at := {} # hand -> when the trigger went down in the pouch
const DRAW_MS := 200

func setup(match_scene) -> void:
	scene = match_scene
	rig = scene.rig
	for h in [rig.left, rig.right]:
		h.pressed.connect(_on_pressed.bind(h))
		h.released.connect(_on_released.bind(h))
		h.stick_flick.connect(_on_flick.bind(h))
	_wake_label = Label3D.new()
	_wake_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_wake_label.no_depth_test = true
	_wake_label.render_priority = 9
	_wake_label.font_size = 64
	_wake_label.outline_size = 10
	_wake_label.modulate = Color(1.0, 0.92, 0.6)
	_wake_label.visible = false
	add_child(_wake_label)

static func headset(h: Hand) -> bool:
	return h.controller != null or h.get_meta("force_aim", false)

# ------------------------------------------------------------------ buttons

func _on_pressed(action: String, h: Hand) -> void:
	if scene.phase != "play" or scene.me < 0:
		return
	if action == "trigger":
		if h.held is TokenCoin and headset(h) and not h.get_meta("quick", false):
			# a held token goes where the ring is
			if h.has_meta("aim_point"):
				h.set_meta("send_now", true)
				h.drop_held()
			else:
				Game.sfx.play("deny")
				h.rumble(0.1, 0.03)
		elif h.held == null and scene.pouch.hand_in(h) and not h.is_down("grip"):
			# quick-draw: hold the trigger a moment (trigger + grip is still a handful)
			_draw_at[h] = [Time.get_ticks_msec(), Engine.get_process_frames()]
	elif action == "primary" and h.held == null and not h.laser_on:
		if scene.pouch.hand_in(h):
			# pay for the token under your fingers without taking it out
			var i: int = scene.pouch.cursor_index()
			if i >= 0:
				scene._pay_all(i)
				h.rumble(0.4, 0.06)
		else:
			_wake_begin(h)

func _on_released(action: String, h: Hand) -> void:
	if action == "trigger" and h.get_meta("quick", false) and h.held is TokenCoin:
		if h.has_meta("aim_point"):
			h.set_meta("send_now", true)
		h.drop_held() # not aimed at the field: it goes back into the pouch
	elif action == "primary" and h == _wake_hand:
		_wake_end(true)

func _on_flick(dir: Vector2, h: Hand) -> void:
	if h == _wake_hand and dir.x != 0.0:
		_wake_cycle(int(dir.x))

# ------------------------------------------------------------------ waking with A

func _wake_candidates() -> Array:
	var out := []
	for i in placed:
		if scene.where.get(i) == "field" and scene.coins.has(i) and is_instance_valid(scene.coins[i]):
			out.append(i)
	# anything else lying on the field (placed before this match view, or by a bot)
	for i in scene.where.keys():
		if scene.where[i] == "field" and not out.has(i) and scene.coins.has(i):
			out.push_front(i)
	return out

func _wake_begin(h: Hand) -> void:
	var cand := _wake_candidates()
	if cand.is_empty():
		Game.sfx.play("deny")
		h.rumble(0.1, 0.03)
		return
	_wake_hand = h
	h.stick_captured = true
	_wake_sel = cand[cand.size() - 1] # the one you placed last
	_wake_show()

func _wake_cycle(step: int) -> void:
	var cand := _wake_candidates()
	if cand.is_empty():
		return
	var k := cand.find(_wake_sel)
	_wake_select(cand[posmod(k + step, cand.size())])

func _wake_select(i: int) -> void:
	if _wake_sel >= 0 and scene.coins.has(_wake_sel) and is_instance_valid(scene.coins[_wake_sel]):
		scene.coins[_wake_sel].on_laser_hover(_wake_hand, false)
	_wake_sel = i
	_wake_show()

func _wake_show() -> void:
	if _wake_sel < 0 or not scene.coins.has(_wake_sel):
		return
	var c: TokenCoin = scene.coins[_wake_sel]
	c.on_laser_hover(_wake_hand, true)
	_wake_hand.rumble(0.3, 0.04)
	var e: Dictionary = scene.sim.teams[max(scene.me, 0)].pouch[_wake_sel]
	var ready: bool = scene.sim.entry_paid(e)
	_wake_label.text = "%s\n%s" % [e.tok.get("name", e.sp.name), "let go of A to wake" if ready else "let go of A: pay and wake"]
	_wake_label.visible = true

func _wake_end(fire: bool) -> void:
	var h := _wake_hand
	_wake_hand = null
	_wake_label.visible = false
	if h != null and not (h.held is TokenCoin):
		h.stick_captured = scene.pouch.hand_in(h)
	var i := _wake_sel
	_wake_sel = -1
	if i < 0 or not scene.coins.has(i) or not is_instance_valid(scene.coins[i]):
		return
	scene.coins[i].on_laser_hover(h, false)
	if not fire or scene.where.get(i) != "field":
		return
	var e: Dictionary = scene.sim.teams[max(scene.me, 0)].pouch[i]
	if not scene.sim.entry_paid(e):
		if scene._shortfall(i) != "":
			Game.sfx.play("deny")
			scene.alerts.say("Not enough to wake it: short " + scene._shortfall(i), "info")
			return
		scene._pay_all(i)
	scene._send({"type": "spawn", "i": i})
	if h != null:
		h.rumble(0.6, 0.08)

# ------------------------------------------------------------------ aiming a held token

## Where a held token would land, after smoothing, snapping and the stick nudge;
## null when the hand is not pointing at the field.
func aim(h: Hand, c: TokenCoin, delta: float):
	var near_stuff: bool = c.global_position.distance_to(scene.table.to_global(Vector3(0, 0.85, 0))) < 0.45 \
		or scene.pouch.contains_point(c.global_position) \
		or (scene.brace != null and h != scene.brace.hand and scene.brace.free_slot_near(c.global_position) >= 0)
	var o := h.tip()
	var d := -h.global_transform.basis.z
	var arena: ArenaView = scene.arena
	var fy := arena.floor_y()
	if near_stuff or d.y > -0.03:
		return null
	var raw := arena.to_sim(o + d * ((fy - o.y) / d.y))
	var W := float(MatchSim.W)
	var H := float(MatchSim.H)
	if raw.x < -60.0 or raw.x > W + 60.0 or raw.y < -60.0 or raw.y > H + 60.0:
		return null
	# steady the aim: from a stand, 1° of hand shake moves the landing spot a long way
	if h.has_meta("aim_raw"):
		var prev: Vector2 = h.get_meta("aim_raw")
		if prev.distance_to(raw) < 250.0:
			raw = prev.lerp(raw, 0.12)
		else:
			h.set_meta("aim_nudge", Vector2.ZERO) # a big swing starts over
	h.set_meta("aim_raw", raw)
	# the stick nudges the ring: up = further from you, sideways = sideways as you see it
	var nudge: Vector2 = h.get_meta("aim_nudge", Vector2.ZERO)
	if h.stick.length() > 0.2:
		var at := arena.to_world(raw.x, raw.y)
		var fw := rig.head_forward()
		fw.y = 0.0
		fw = fw.normalized()
		var rw := fw.cross(Vector3.UP)
		var sf := (arena.to_sim(at + fw) - raw).normalized()
		var sr := (arena.to_sim(at + rw) - raw).normalized()
		nudge += (sf * h.stick.y + sr * h.stick.x) * NUDGE_SPEED * delta
		h.set_meta("aim_nudge", nudge)
	var p := raw
	var snapped = null
	if nudge == Vector2.ZERO and Game.settings.get("aim_snap", true) and not h.is_down("stick"):
		var dist_m := o.distance_to(arena.to_world(raw.x, raw.y))
		var r_snap := maxf(60.0, dist_m * tan(deg_to_rad(SNAP_DEG)) / arena.unit)
		var best := r_snap
		for s in snap_spots():
			var dd: float = s.distance_to(raw)
			if dd < best:
				best = dd
				snapped = s
		if snapped != null:
			p = snapped
	p += nudge
	var out: Vector2 = scene.sim.clamp_throw(scene.me, c.sp, p.x, p.y)
	if snapped != _snapped.get(h):
		_snapped[h] = snapped
		if snapped != null:
			h.rumble(0.25, 0.03) # a click as the ring settles on a spot
	h.set_meta("snapped", snapped != null)
	return out

func clear_aim(h: Hand) -> void:
	for k in ["aim_point", "aim_raw", "aim_nudge", "snapped"]:
		if h.has_meta(k):
			h.remove_meta(k)
	_snapped.erase(h)
	hide_arc(h)

## Useful places to put a token: just in front of your horde, along the middle
## line, beside the nearest enemies (on your side of them) and beside your own.
func snap_spots() -> Array:
	var me: int = max(scene.me, 0)
	var sim: MatchSim = scene.sim
	var mine: Vector2 = MatchSim.HOARDS[me]
	var theirs: Vector2 = MatchSim.HOARDS[1 - me]
	var toward := (theirs - mine).normalized()
	var side := Vector2(-toward.y, toward.x)
	var out := []
	var front := mine + toward * (MatchSim.HOARD_R + 70.0)
	out.append(front)
	out.append(front + side * 160.0)
	out.append(front - side * 160.0)
	var mid := (mine + theirs) * 0.5
	for k in [-1.0, 0.0, 1.0]:
		out.append(mid + side * (MatchSim.H * 0.3 * k))
	for c in sim.creatures:
		if c.dead or c.removed:
			continue
		var cp := Vector2(c.x, c.y)
		if c.team == me:
			out.append(cp + side * (c.radius * 2.0 + 30.0))
			out.append(cp - side * (c.radius * 2.0 + 30.0))
		else:
			out.append(cp - toward * (c.radius * 2.0 + 40.0))
	return out

## A dotted arc from `from` to `to` (world), in `col`. Dots grow with distance so
## they stay visible all the way out.
func show_arc(key, from: Vector3, to: Vector3, col: Color) -> void:
	var mmi: MultiMeshInstance3D = _arcs.get(key)
	if mmi == null:
		mmi = MultiMeshInstance3D.new()
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		var sm := SphereMesh.new()
		sm.radius = 1.0
		sm.height = 2.0
		sm.radial_segments = 8
		sm.rings = 4
		mm.mesh = sm
		mm.instance_count = ARC_DOTS
		mmi.multimesh = mm
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.no_depth_test = true # seen through hordes, trees and your own hand
		m.render_priority = 6
		mmi.material_override = m
		mmi.top_level = true
		add_child(mmi)
		_arcs[key] = mmi
	mmi.visible = true
	(mmi.material_override as StandardMaterial3D).albedo_color = col
	var head := rig.head_pos()
	var dist := from.distance_to(to)
	var ctrl := (from + to) * 0.5 + Vector3(0, dist * 0.16, 0)
	for k in ARC_DOTS:
		var t := float(k + 1) / float(ARC_DOTS + 1)
		var p := from.lerp(ctrl, t).lerp(ctrl.lerp(to, t), t)
		var r := maxf(0.004, p.distance_to(head) * 0.0065)
		mmi.multimesh.set_instance_transform(k, Transform3D(Basis().scaled(Vector3.ONE * r), p))

func hide_arc(key) -> void:
	if _arcs.has(key):
		_arcs[key].visible = false

# ------------------------------------------------------------------ hopping between stands

func _process(_delta: float) -> void:
	if scene == null or scene.sim == null:
		return
	if _wake_hand != null:
		if _wake_sel >= 0 and scene.coins.has(_wake_sel) and is_instance_valid(scene.coins[_wake_sel]):
			var cp: Vector3 = scene.coins[_wake_sel].global_position
			var dh := cp.distance_to(rig.head_pos())
			_wake_label.pixel_size = dh * 0.00045
			_wake_label.global_position = cp + Vector3(0, dh * 0.08, 0)
		if not _wake_hand.is_down("primary"):
			_wake_end(false)
	_update_stands()
	for h in _draw_at.keys():
		if not h.is_down("trigger") or h.is_down("grip") or h.held != null or not scene.pouch.hand_in(h):
			_draw_at.erase(h)
		elif Time.get_ticks_msec() - int(_draw_at[h][0]) >= DRAW_MS and Engine.get_process_frames() - int(_draw_at[h][1]) >= 10:
			_draw_at.erase(h)
			var c = scene.pouch.take_one(h)
			if c != null:
				h.held = c
				h.set_meta("quick", true)
				h.rumble(0.4, 0.05)

func _update_stands() -> void:
	var on: bool = not scene.stand_list.is_empty() and scene.phase == "play"
	rig.stand_mode = on
	if not on:
		return
	var h := rig.off_hand()
	var st := Vector2.ZERO if h.stick_captured or h.held != null else h.stick
	# flick left / right: the next stand along that way
	if absf(st.x) > 0.75 and absf(st.y) < 0.5:
		if _stand_flick_ready:
			_stand_flick_ready = false
			var k := neighbour_stand(int(signf(st.x)))
			if k >= 0:
				scene.go_to_stand(k)
	elif st.length() < 0.3:
		_stand_flick_ready = true
	# push forward and point: an arc to the stand you point at; let go to jump
	if st.y > 0.6:
		var k2 := pointed_stand(h)
		if k2 != _stand_aim:
			_set_stand_aim(k2, h)
		if k2 >= 0:
			var pad: Node3D = scene.stand_list[k2].pad
			show_arc("stand", h.tip(), pad.global_position, Color(0.55, 0.85, 1.0, 0.85))
		else:
			hide_arc("stand")
	elif _stand_aim >= 0 or (_arcs.has("stand") and _arcs["stand"].visible):
		var go := _stand_aim
		_set_stand_aim(-1, h)
		hide_arc("stand")
		if go >= 0 and st.length() < 0.3:
			scene.go_to_stand(go)

func _set_stand_aim(k: int, h: Hand) -> void:
	if _stand_aim >= 0 and _stand_aim < scene.stand_list.size():
		var old: Node3D = scene.stand_list[_stand_aim].pad
		if old.has_method("on_laser_hover"):
			old.on_laser_hover(h, false)
	_stand_aim = k
	if k >= 0:
		var pad: Node3D = scene.stand_list[k].pad
		if pad.has_method("on_laser_hover"):
			pad.on_laser_hover(h, true)
		h.rumble(0.2, 0.03)

## The stand nearest to where the hand points (any distance, within 25°).
func pointed_stand(h: Hand) -> int:
	var o := h.global_position
	var d := -h.global_transform.basis.z
	var best := -1
	var ba := deg_to_rad(25.0)
	for k in scene.stand_list.size():
		if k == scene.cur_stand:
			continue
		var a := d.angle_to((scene.stand_list[k].pos - o).normalized())
		if a < ba:
			ba = a
			best = k
	return best

## The next stand round the field to your left (-1) or right (+1).
func neighbour_stand(dir: int) -> int:
	if scene.cur_stand < 0:
		return -1
	var cur: Dictionary = scene.stand_list[scene.cur_stand]
	var right: Vector3 = cur.face.cross(Vector3.UP)
	var best := -1
	var bd := INF
	for k in scene.stand_list.size():
		if k == scene.cur_stand:
			continue
		var to: Vector3 = scene.stand_list[k].pos - cur.pos
		to.y = 0.0
		if signf(to.dot(right)) != float(dir):
			continue
		var dd := to.length()
		if dd < bd:
			bd = dd
			best = k
	return best
