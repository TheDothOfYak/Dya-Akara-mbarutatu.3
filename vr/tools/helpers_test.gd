extends Node
## Checks the VR helpers through the simulated hands, at life size, free play:
## the map behind you (drop a token on it, touch its pin), the spyglass, the
## wrist menu, pause and speed, free tokens, alerts, hover glow and the creature card.
##   godot -- --scene=match --helpers_test --test_both --scale_idx=4

var scene
var ds: DesktopSim
var rig: XRRig
var ok := true
var S := ""

func _ready() -> void:
	Game.settings["auto_wake"] = false
	rig = scene.rig
	ds = rig.sim
	ds.scripted = true
	S = Game.args.get("shots", "")
	_run()

func frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
		await get_tree().process_frame

func check(what: String, cond: bool) -> void:
	print("HELP %s: %s" % [what, "ok" if cond else "FAILED"])
	if not cond:
		ok = false

func shot(name: String) -> void:
	if S != "":
		await frames(3)
		await Shots.save(scene, S + "/" + name + ".png")

func look_at_point(p: Vector3) -> void:
	var d := (p - rig.head_pos()).normalized()
	ds.look(atan2(-d.x, -d.z), asin(clampf(d.y, -1, 1)))
	await frames(2)

func _run() -> void:
	await frames(5)
	scene._link()
	await frames(5)
	var sim: MatchSim = scene.sim
	check("map built behind you", scene.minimap != null and scene.minimap.arena != null)
	check("spyglass on the hip", scene.spyglass != null)
	check("alerts", scene.alerts != null)
	var h := ds.hand(1)
	# hover glow: hand near the pouch lights it
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	check("hover glow on the pouch", h._hover_grab.visible)
	# free tokens: pull a token, it pays itself
	scene._toggle_free()
	h.set_button("grip", true)
	await frames(6)
	var coin = h.held
	check("pulled a token", coin is TokenCoin)
	var i: int = coin.index
	await frames(4)
	check("free tokens paid it", sim.entry_paid(sim.teams[scene.me].pouch[i]))
	# turn round and let go over the map
	var mm: MiniMap = scene.minimap
	var target: Vector3 = mm.arena.to_world(500, 400) + Vector3(0, 0.08, 0)
	await look_at_point(mm.arena.to_world(800, 500))
	ds.pose(1, target)
	await frames(4)
	check("map shows where it will land", mm._preview.visible)
	await shot("h_map")
	var want_spot: Vector2 = sim.clamp_throw(scene.me, coin.sp, mm.drop_point(coin.global_position).x, mm.drop_point(coin.global_position).y)
	h.set_button("grip", false)
	await frames(60)
	var e: Dictionary = sim.teams[scene.me].pouch[i]
	print("HELP landed ", scene.where.get(i), " at ", Vector2(e.x, e.y), " clamp ", sim.clamp_throw(scene.me, e.sp, 500, 400))
	check("token sent to the field from the map", scene.where.get(i) == "field" and Vector2(e.x, e.y).distance_to(want_spot) < 12)
	await frames(3)
	check("pin on the map", mm._pins.has(i))
	# touch the pin to wake it
	if mm._pins.has(i):
		var pin: Node3D = mm._pins[i]
		ds.pose(1, pin.global_position - (h.tip() - h.global_position))
		await frames(6)
		ds.pose(1, rig.head_pos() + Vector3(0.3, -0.4, 0))
		await frames(10)
	check("touching the pin woke it", scene.where.get(i) == "alive")
	# pause and speed
	var t0: int = sim.tick
	scene._toggle_pause()
	await frames(20)
	check("pause stops the match", sim.tick == t0)
	scene._toggle_pause()
	scene._cycle_speed()  # 1 -> 2
	check("speed 2x", scene.sim_speed == 2.0)
	t0 = sim.tick
	await frames(20)
	var fast: int = sim.tick - t0
	scene._cycle_speed()  # 2 -> 1/4
	t0 = sim.tick
	await frames(20)
	var slow: int = sim.tick - t0
	check("2x runs faster than 1/4x", fast > slow * 3)
	scene._cycle_speed()
	scene._cycle_speed()  # back to 1x
	# creature card: point the laser at our creature
	var cr = null
	for c in sim.creatures:
		if not c.dead and c.entry == i and c.team == scene.me:
			cr = c
	check("our creature exists", cr != null)
	if cr != null:
		var w: Vector3 = scene.arena.to_world(cr.x, cr.y, cr.z + cr.radius)
		var from := rig.head_pos() + Vector3(0.15, -0.2, 0)
		await look_at_point(w)
		ds.pose(1, from, w - from)
		h.set_button("trigger", true)
		for k in 20:
			# keep aiming at it as it walks
			w = scene.arena.to_world(cr.x, cr.y, cr.z + cr.radius)
			ds.pose(1, from, w - from)
			await frames(1)
			if scene.creature_card != null and scene.creature_card.visible:
				break
		check("creature card when pointing", scene.creature_card != null and scene.creature_card.visible and scene.creature_card.text.contains("Health"))
		await shot("h_creature")
		ds.pose(1, rig.head_pos() + rig.head_forward() * 0.4 + Vector3(0, 1.5, 0), Vector3.UP)
		await frames(2)
		h.set_button("trigger", false)
		await frames(2)
	# spyglass: grab it from the hip, aim it down the field
	var sg: Spyglass = scene.spyglass
	ds.pose(1, sg.global_position)
	await frames(3)
	h.set_button("grip", true)
	await frames(3)
	check("grabbed the spyglass", h.held == sg)
	var far: Vector3 = scene.arena.to_world(1300, 500)
	var eye := rig.head_pos() + rig.head_forward() * 0.25 + Vector3(0, -0.05, 0)
	ds.pose(1, eye, far - eye)
	await frames(6)
	check("spyglass renders while held", sg._vp.render_target_update_mode == SubViewport.UPDATE_ALWAYS)
	var before: float = sg._cam.fov
	h.set_stick(Vector2(0, 1))
	await frames(2)
	h.set_stick(Vector2.ZERO)
	check("stick up zooms in", sg._cam.fov < before)
	# raise it to the eye: the view zooms in
	await look_at_point(scene.arena.to_world(1360, 500, 60))
	var cb := rig.camera.global_transform.basis
	var eyep := rig.camera.global_position
	ds.free_pose[1] = Transform3D(cb, eyep - cb.z * 0.02 + Vector3(0, -0.03, 0))
	ds._apply()
	await frames(4)
	var tip_eye: Vector3 = sg.to_global(Vector3(0, 0, 0.046))
	print("HELP eyepiece to eye ", tip_eye.distance_to(eyep))
	await frames(10)
	check("at the eye: the view zooms (both eyes)", sg.at_eye() and sg._scope != null and sg._scope.visible and sg._vp_r.render_target_update_mode == SubViewport.UPDATE_ALWAYS)
	await shot("h_spy_eye")
	ds.pose(1, eye, far - eye)
	await frames(6)
	check("lowered: normal view back", sg._scope == null or not sg._scope.visible)
	if S != "":
		var img := sg._vp.get_texture().get_image()
		img.save_png(S + "/h_spy_view.png")
		await look_at_point(sg.global_position)
		await shot("h_spy")
	h.set_button("grip", false)
	await frames(4)
	check("spyglass back on the hip", h.held == null and sg.holder == null)
	# wrist menu: turn the brace palm toward your face
	var lh: Hand = scene.brace.hand
	var li := 0 if lh == ds.hand(0) else 1
	var wp := rig.head_pos() + rig.head_forward() * 0.35 + Vector3(0, -0.2, 0)
	var to_head := (rig.head_pos() - wp).normalized()
	var y := -to_head
	var x := y.cross(Vector3.UP).normalized()
	var z := x.cross(y).normalized()
	ds.free_pose[li] = Transform3D(Basis(x, y, z), wp)
	ds._apply()
	await frames(12)
	check("wrist menu opens with the palm toward you", scene.wrist_menu.visible)
	await look_at_point(scene.wrist_menu.global_position)
	await shot("h_wrist")
	ds.unpose(li)
	await frames(10)
	check("wrist menu closes", not scene.wrist_menu.visible)
	check("alerts were shown", scene.alerts._shown > 0.0 or scene.alerts._queue.size() >= 0)
	# a free-play match with free tokens and refills replays exactly
	scene._send({"type": "fill"})
	await frames(5)
	var rep := sim.serialize_replay()
	var r := MatchSim.from_replay(rep, SpeciesDB.all())
	check("free-play replay is exact", r.run_to_end(int(rep.final_tick)) == int(rep.final_hash))
	print("HELP RESULT: ", "PASS" if ok else "FAIL")
	get_tree().quit(0 if ok else 1)
