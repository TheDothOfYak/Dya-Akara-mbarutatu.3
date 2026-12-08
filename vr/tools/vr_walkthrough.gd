extends Node
## Plays a match as a person in a headset would: headset field of view (100°),
## hands at natural places (never further than an arm's reach from the shoulder),
## the headset aiming path (as if controllers were tracked), and looks around
## between steps. Measures what the player sees and reaches, and saves a picture
## at each step. Prints WALK lines: things that are fine, and PROBLEM lines.
##   godot -- --scene=match --vr_walkthrough --test_both --scale_idx=4 --shots=DIR

var scene
var ds: DesktopSim
var rig: XRRig
var S := ""
var problems := []
var step := 0
const ARM := 0.68        # comfortable reach from the shoulder, metres
const PX_PER_DEG := 20.0 # roughly what a Quest 2/3 shows per degree
const READ_PX := 12.0    # a capital letter needs about this many pixels to read easily

func _ready() -> void:
	Game.settings["auto_wake"] = false
	Game.settings["hints"] = true
	rig = scene.rig
	ds = rig.sim
	ds.scripted = true
	rig.camera.fov = 100.0
	S = Game.args.get("shots", "")
	_run()

func frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
		await get_tree().process_frame

func note(t: String) -> void:
	print("WALK ", t)

func problem(t: String) -> void:
	print("PROBLEM ", t)
	problems.append(t)

func shot(name: String) -> void:
	step += 1
	if S != "":
		await frames(3)
		await Shots.save(scene, "%s/w%02d_%s.png" % [S, step, name])

func look_at_point(p: Vector3) -> void:
	var d := (p - rig.head_pos()).normalized()
	ds.look(atan2(-d.x, -d.z), asin(clampf(d.y, -1, 1)))
	await frames(2)

func shoulder(i: int) -> Vector3:
	var right := rig.head_forward().cross(Vector3.UP).normalized()
	return rig.head_pos() + Vector3(0, -0.22, 0) + right * (0.19 if i == 1 else -0.19)

## Angular size in degrees of something `size` metres across at `dist` metres.
func deg(size: float, dist: float) -> float:
	return rad_to_deg(2.0 * atan(size * 0.5 / max(0.001, dist)))

## How many pixels tall a capital letter of a Label3D is, seen from your eyes.
func label_px(l: Label3D) -> float:
	var cap := l.font_size * l.pixel_size * 0.7 * l.global_basis.get_scale().y
	return deg(cap, l.global_position.distance_to(rig.head_pos())) * PX_PER_DEG

func check_reach(what: String, p: Vector3) -> void:
	var d := minf(p.distance_to(shoulder(0)), p.distance_to(shoulder(1)))
	if d > ARM:
		problem("%s is %.2f m from your nearer shoulder (comfortable reach is about %.2f m)" % [what, d, ARM])
	else:
		note("%s in reach (%.2f m from the shoulder)" % [what, d])

func check_text(what: String, l: Label3D) -> void:
	if l == null or not l.is_visible_in_tree():
		return
	var px := label_px(l)
	if px < READ_PX:
		problem("%s text is about %.0f px tall in the headset (needs %.0f+ to read easily)" % [what, px, READ_PX])
	else:
		note("%s text readable (about %.0f px tall)" % [what, px])

func in_view(p: Vector3) -> bool:
	var cam := rig.camera
	var to := (p - cam.global_position).normalized()
	return (cam.global_transform.basis * Vector3.FORWARD).angle_to(to) < deg_to_rad(45.0)

func _run() -> void:
	await frames(8)
	var sim: MatchSim
	# ---- 1. the start: vote and link
	await look_at_point(scene.my_token.global_position)
	await shot("start")
	check_reach("Your horde token", scene.my_token.global_position)
	check_text("Start hint", scene.hint)
	var bead: Node3D = scene.my_token.beads[2]
	check_reach("Scale bead", bead.global_position)
	note("bead is %.1f° wide from your eyes (a fingertip is ~1.5°)" % deg(0.016, bead.global_position.distance_to(rig.head_pos())))
	# drag the scale ring all the way round with a pinch, as a person would
	var hl := ds.hand(0)
	ds.pose(0, bead.global_position, Vector3.FORWARD)
	await frames(2)
	ds.pose(0, bead.global_position - (hl.tip() - hl.global_position), Vector3.FORWARD)
	await frames(3)
	hl.set_button("trigger", true)
	await frames(2)
	for s in 13:
		var a := TAU * 4.0 / 5.0 * s / 12.0
		var lp := Vector3(sin(a) * HordeToken.RING_R[2], 0.006, cos(a) * HordeToken.RING_R[2])
		ds.pose(0, scene.my_token.to_global(lp) - (hl.tip() - hl.global_position), Vector3.FORWARD)
		await frames(4)
	hl.set_button("trigger", false)
	await frames(2)
	if scene.my_token.idx[2] != 4:
		problem("dragging the scale ring round did not reach life size (got step %d)" % scene.my_token.idx[2])
	else:
		note("pinch-drag set life size")
	ds.unpose(0)
	# link: tap the tokens together
	var hr := ds.hand(1)
	var tok: HordeToken = scene.my_token
	ds.pose(1, tok.global_position)
	await frames(3)
	hr.set_button("grip", true)
	await frames(3)
	ds.pose(1, scene.their_token.global_position + Vector3(0, 0, 0.04))
	await frames(6)
	hr.set_button("grip", false)
	await frames(10)
	if scene.phase != "play":
		problem("tapping the horde tokens together did not link; linking by laser instead")
		scene._link()
		await frames(5)
	sim = scene.sim
	note("linked at %s" % str(scene.votes.get("scale", 0)))
	# ---- 2. the stand: what can you see?
	ds.unpose(0)
	ds.unpose(1)
	await look_at_point(scene.arena.to_world(800, 500))
	await shot("stand_view")
	var stand_h: float = rig.head_pos().y - scene.arena.floor_y()
	var far_end: Vector3 = scene.arena.to_world(1360, 500)
	var mid: Vector3 = scene.arena.to_world(800, 500)
	note("eyes %.1f m above the field; far horde %.0f m away; middle %.0f m" % [stand_h, far_end.distance_to(rig.head_pos()), mid.distance_to(rig.head_pos())])
	# a Spear Eikar (about 2 m tall) in the middle and at the far end
	for where in [["middle", mid], ["far end", far_end]]:
		var px: float = deg(2.0, where[1].distance_to(rig.head_pos())) * PX_PER_DEG
		if px < 20.0:
			problem("a 2 m Eikar in the %s is only about %.0f px tall in the headset" % [where[0], px])
		else:
			note("a 2 m Eikar in the %s is about %.0f px tall" % [where[0], px])
	check_reach("Table", scene.table.to_global(Vector3(0, 0.82, 0)))
	await look_at_point(scene.table.to_global(Vector3(0, 0.9, 0)))
	await shot("table")
	for b in scene.table.get_children():
		if b is PanelButton:
			check_text("Table button '%s'" % b.label.text, b.label)
			check_reach("Table button '%s'" % b.label.text, b.global_position)
	# ---- 3. pull a token: the pouch is at your hip, you do not look at it
	await look_at_point(scene.arena.to_world(800, 500))
	check_reach("Pouch", scene.pouch.global_position)
	if in_view(scene.pouch.global_position):
		note("pouch is in view while looking at the field")
	else:
		note("pouch is out of view while looking at the field (by feel, as intended)")
	ds.pose(1, scene.pouch.global_position)
	await frames(4)
	if scene.card.visible:
		check_text("Pouch card", scene.card)
		if not in_view(scene.card.global_position):
			problem("the pouch card is out of view when looking at the field")
	await shot("pouch_peek")
	# jump to something you can afford, then take it
	hr.set_stick(Vector2(0, 1))
	await frames(2)
	hr.set_stick(Vector2.ZERO)
	await frames(2)
	hr.set_button("grip", true)
	await frames(4)
	var coin = hr.held
	if not coin is TokenCoin:
		problem("could not pull a token from the pouch")
		_finish()
		return
	var i: int = coin.index
	# bring it up to look at it, at a natural holding distance
	ds.pose(1, rig.head_pos() + rig.head_forward() * 0.38 + Vector3(0.08, -0.22, 0))
	await frames(3)
	await look_at_point(coin.global_position)
	await shot("holding")
	# the coin face writing
	for ch in coin.get_children():
		if ch is Label3D:
			check_text("Coin face '%s'" % ch.text, ch)
	check_text("Token card", scene.card)
	if scene.card.visible and scene.card.global_position.distance_to(coin.global_position) < 0.05:
		problem("the token card overlaps the coin")
	# pay all with A
	hr.set_button("primary", true)
	await frames(2)
	hr.set_button("primary", false)
	await frames(6)
	var e: Dictionary = sim.teams[scene.me].pouch[i]
	if not sim.entry_paid(e):
		problem("A did not pay the token in full (short: %s)" % scene._shortfall(i))
	else:
		note("A paid it in one press")
	# ---- 4. place it by pointing at a spot 40% up the field
	hr.set_meta("force_aim", true)
	var spot := Vector2(MatchSim.HOARDS[scene.me].x + (MatchSim.HOARDS[1 - scene.me].x - MatchSim.HOARDS[scene.me].x) * 0.4, 380)
	var target: Vector3 = scene.arena.to_world(spot.x, spot.y)
	await look_at_point(target)
	var from: Vector3 = shoulder(1) + (target - shoulder(1)).normalized() * 0.5
	ds.pose(1, from, target - from)
	await frames(30)
	if not hr.has_meta("aim_point"):
		problem("pointing a paid token at the field did not show the aim")
	else:
		var ap: Vector2 = hr.get_meta("aim_point")
		note("aim lands %.0f units from where the hand points (%s)" % [ap.distance_to(spot), "clamped by throw reach" if ap.distance_to(spot) > 20 else "on target"])
		# how much does a 1° hand wobble move the landing spot?
		var d1 := -hr.global_transform.basis.z
		var o := hr.tip()
		var fy: float = scene.arena.floor_y()
		var hit0: Vector3 = o + d1 * ((fy - o.y) / d1.y)
		var d2 := d1.rotated(rig.head_forward().cross(Vector3.UP).normalized(), deg_to_rad(1.0))
		var hit1: Vector3 = o + d2 * ((fy - o.y) / d2.y)
		var wob: float = hit0.distance_to(hit1)
		note("a 1° wobble of your hand moves the landing spot %.1f m (%.0f field units)" % [wob, wob / scene.arena.unit])
		if wob / scene.arena.unit > 40.0:
			problem("aiming is twitchy at this distance: 1° of hand wobble = %.0f field units" % (wob / scene.arena.unit))
	await shot("aiming")
	hr.set_button("trigger", true)
	await frames(2)
	hr.set_button("trigger", false)
	hr.set_button("grip", false)
	await frames(70)
	hr.remove_meta("force_aim")
	if scene.where.get(i) != "field":
		problem("the token did not land on the field (where: %s)" % str(scene.where.get(i)))
		_finish()
		return
	# ---- 5. wake it: the ring as seen from your stand
	var c: TokenCoin = scene.coins[i]
	var dist := c.global_position.distance_to(rig.head_pos())
	var ring_deg := deg(c._ring_r * 2.0, dist)
	note("the wake ring is %.1f° across from your stand (%.0f m away)" % [ring_deg, dist])
	if ring_deg < 3.0:
		problem("the wake ring is only %.1f° across from the stand: hard to point at" % ring_deg)
	await look_at_point(c.global_position)
	await shot("field_ring")
	var from2 := shoulder(1) + (c.global_position - shoulder(1)).normalized() * 0.5
	ds.pose(1, from2, c.global_position + Vector3(c._ring_r * 0.7, 0, 0) - from2)
	hr.set_button("trigger", true)
	await frames(4)
	hr.set_button("trigger", false)
	await frames(10)
	if scene.where.get(i) != "alive":
		problem("pointing inside the ring's edge and letting go did not wake it")
	else:
		note("woke it by pointing at the ring's edge")
	ds.unpose(1)
	# ---- 6. the map behind you
	if scene.minimap != null:
		await look_at_point(scene.minimap.global_position)
		var mtop: Vector3 = scene.minimap.arena.to_world(800, 500)
		await look_at_point(mtop)
		await shot("map")
		check_reach("Map centre", mtop)
		check_reach("Map far end", scene.minimap.arena.to_world(1500, 500))
		check_reach("Map near end", scene.minimap.arena.to_world(100, 500))
		for ch in scene.minimap.get_children():
			if ch is Label3D:
				check_text("Map title", ch)
		var dots: Dictionary = scene.minimap._dots
		if not dots.is_empty():
			var d0: MeshInstance3D = dots.values()[0]
			var px := deg(d0.scale.x * 2.0, d0.global_position.distance_to(rig.head_pos())) * PX_PER_DEG
			if px < 8.0:
				problem("creature dots on the map are only about %.0f px across" % px)
			else:
				note("creature dots on the map about %.0f px across" % px)
	# ---- 7. what is going on: point at creatures, watch a while
	await look_at_point(scene.arena.to_world(800, 500))
	Engine.time_scale = 4.0
	await get_tree().create_timer(20.0).timeout
	Engine.time_scale = 1.0
	await shot("battle")
	var alive := 0
	for cr in sim.creatures:
		if not cr.dead:
			alive += 1
	note("after a while: %d creatures alive; alerts queued %d" % [alive, scene.alerts._queue.size()])
	check_text("Alert", scene.alerts._label)
	check_text("Wrist readout", scene.wrist)
	# ---- 8. the wrist menu
	var lh: Hand = scene.brace.hand
	var li := 0 if lh == ds.hand(0) else 1
	var wp := shoulder(li) + rig.head_forward() * 0.3 + Vector3(0, 0.0, 0)
	var to_head := (rig.head_pos() - wp).normalized()
	var y := -to_head
	var x := y.cross(Vector3.UP).normalized()
	ds.free_pose[li] = Transform3D(Basis(x, y, x.cross(y).normalized()), wp)
	ds._apply()
	await frames(12)
	if scene.wrist_menu.visible:
		await look_at_point(scene.wrist_menu.global_position)
		await shot("wrist_menu")
		for b in scene.wrist_menu._buttons:
			check_text("Menu '%s'" % b.label.text, b.label)
			break
		check_reach("Wrist menu (for the other hand)", scene.wrist_menu.global_position)
	else:
		problem("the wrist menu did not open with the palm toward the face")
	ds.unpose(li)
	_finish()

func _finish() -> void:
	print("WALK DONE: %d problems" % problems.size())
	for p in problems:
		print("  - ", p)
	get_tree().quit(0)
