extends Node
## Checks the easy-play layer (PlayAssist) through the simulated hands, life size,
## free play: trigger sends a held token, letting go of grip puts it back, the
## stick nudges the ring, the ring snaps, quick-draw from the pouch, A wakes the
## last token (and cycles), the laser magnet, hopping between stands, the fade.
##   godot -- --scene=match --assist_test --test_both --scale_idx=4

var scene
var ds: DesktopSim
var rig: XRRig
var ok := true

func _ready() -> void:
	Game.settings["auto_wake"] = false
	Game.settings["aim_snap"] = true
	rig = scene.rig
	ds = rig.sim
	ds.scripted = true
	_run()

func frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
		await get_tree().process_frame

func check(what: String, cond: bool) -> void:
	print("ASSIST %s: %s" % [what, "ok" if cond else "FAILED"])
	if not cond:
		ok = false

## Point hand 1 from beside your head at a spot on the field (sim units).
func point_at(sp: Vector2) -> void:
	var t: Vector3 = scene.arena.to_world(sp.x, sp.y)
	var from := rig.head_pos() + Vector3(0.2, -0.3, 0)
	ds.pose(1, from, t - from)

func grab_from_pouch(h: Hand) -> TokenCoin:
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	h.set_button("grip", true)
	await frames(6)
	return h.held as TokenCoin

func _run() -> void:
	await frames(5)
	scene._link()
	await frames(5)
	scene._toggle_free() # every token pays for itself
	var h := ds.hand(1)
	h.set_meta("force_aim", true)
	var me: int = scene.me
	var mine: Vector2 = MatchSim.HOARDS[me]
	var theirs: Vector2 = MatchSim.HOARDS[1 - me]
	var toward := (theirs - mine).normalized()
	# --- letting go of grip never throws
	var c := await grab_from_pouch(h)
	check("pulled a token", c != null)
	var i0 := c.index
	await frames(4)
	point_at(mine + toward * 400.0)
	await frames(6)
	check("aim shows while pointing at the field", h.has_meta("aim_point"))
	check("dotted arc shown", scene.assist._arcs.has(h) and scene.assist._arcs[h].visible)
	h.set_button("grip", false)
	await frames(6)
	check("grip let go: back in the pouch, not thrown", scene.where.get(i0) == "pouch")
	# --- snapping: point close to the spot just in front of your horde
	c = await grab_from_pouch(h)
	var front := mine + toward * (MatchSim.HOARD_R + 70.0)
	point_at(front + Vector2(25, 15))
	await frames(40)
	var ap: Vector2 = h.get_meta("aim_point", Vector2(-999, -999))
	check("ring snapped to the front of the horde (%s vs %s)" % [ap, front], h.get_meta("snapped", false) and ap.distance_to(front) < 3.0)
	# --- the stick nudges it, and nudging stops the snapping
	h.set_stick(Vector2(0, 1))
	await frames(20)
	h.set_stick(Vector2.ZERO)
	await frames(2)
	var ap2: Vector2 = h.get_meta("aim_point", Vector2.ZERO)
	var moved := (ap2 - ap).dot(toward)
	check("stick up nudged the ring away from you (%.0f units)" % moved, moved > 20.0 and not h.get_meta("snapped", true))
	# --- the trigger sends it
	var i1 := c.index
	h.set_button("trigger", true)
	await frames(2)
	h.set_button("trigger", false)
	h.set_button("grip", false)
	check("trigger sent it", scene.where.get(i1) == "flying")
	await frames(70)
	check("landed on the field", scene.where.get(i1) == "field")
	var e1: Dictionary = scene.sim.teams[me].pouch[i1]
	check("landed where the ring was", Vector2(e1.x, e1.y).distance_to(ap2) < 3.0)
	# --- quick-draw: hold the trigger in the pouch, point, let go of the trigger
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	h.set_button("trigger", true)
	await frames(16)
	check("quick-draw: a token came out on the trigger", h.held is TokenCoin and h.get_meta("quick", false))
	var i2: int = h.held.index if h.held is TokenCoin else -1
	await frames(4) # free tokens pay themselves
	point_at(mine + toward * 500.0 + Vector2(-toward.y, toward.x) * 200.0)
	await frames(8)
	h.set_button("trigger", false)
	await frames(70)
	check("quick-draw: let go of the trigger to send it", i2 >= 0 and scene.where.get(i2) == "field")
	# --- A wakes the last one placed; flick to the other first
	ds.pose(1, rig.head_pos() + rig.head_forward() * 0.4 + Vector3(0.15, -0.25, 0), rig.head_forward())
	await frames(4)
	h.set_button("primary", true)
	await frames(3)
	check("A picks the last token placed", scene.assist._wake_sel == i2 and scene.assist._wake_label.visible)
	h.set_stick(Vector2(1, 0))
	await frames(2)
	h.set_stick(Vector2.ZERO)
	await frames(2)
	check("flick picks the other one", scene.assist._wake_sel == i1)
	h.set_button("primary", false)
	await frames(8)
	check("let go of A: it wakes", scene.where.get(i1) == "alive")
	# --- laser magnet: point well outside the ring of the one still waiting
	var cw: Vector3 = scene.coins[i2].global_position
	var head := rig.head_pos()
	var dir := (cw - head).normalized()
	var off_dir := dir.rotated(Vector3.UP, deg_to_rad(7.0))
	ds.pose(1, head + Vector3(0.0, -0.2, 0), off_dir)
	h.set_button("trigger", true)
	await frames(4)
	check("laser snaps onto the ready token from 7° off", h.laser_target == scene.coins[i2])
	h.set_button("trigger", false)
	await frames(8)
	check("and wakes it", scene.where.get(i2) == "alive")
	ds.unpose(1)
	# --- stands: flick the off-hand stick sideways, then push forward and point
	var off := rig.off_hand()
	var s0: int = scene.cur_stand
	var j0 := rig.jumps
	off.set_stick(Vector2(1, 0))
	await frames(3)
	off.set_stick(Vector2.ZERO)
	await frames(3)
	check("flick: hopped to the next stand (%d -> %d)" % [s0, scene.cur_stand], scene.cur_stand != s0 and scene.cur_stand >= 0)
	check("fade from black after the jump", rig._fade != null and rig.jumps == j0 + 1)
	var target_k: int = scene._main_stand(me)
	var oi := 0 if off == ds.hand(0) else 1
	var pad: Vector3 = scene.stand_list[target_k].pad.global_position
	ds.pose(oi, rig.head_pos() + Vector3(-0.2, -0.3, 0), pad - (rig.head_pos() + Vector3(-0.2, -0.3, 0)))
	await frames(3)
	off.set_stick(Vector2(0, 1))
	await frames(4)
	check("stick forward: the arc points at that stand", scene.assist._stand_aim == target_k)
	off.set_stick(Vector2.ZERO)
	await frames(4)
	check("let go: jumped there", scene.cur_stand == target_k)
	ds.unpose(oi)
	print("ASSIST RESULT: ", "PASS" if ok else "FAIL")
	get_tree().quit(0 if ok else 1)
