extends Node
## Checks the easier VR controls through the simulated hands, at life size:
## stands and teleport pads, pay-all (A), auto-aim for a paid token, and
## bringing a token to life by pointing anywhere inside its ring.
##   godot -- --scene=match --ease_test --test_both --scale_idx=4

var scene
var ds: DesktopSim
var rig: XRRig
var ok := true

func _ready() -> void:
	rig = scene.rig
	ds = rig.sim
	ds.scripted = true
	_run()

func frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
		await get_tree().process_frame

func check(what: String, cond: bool) -> void:
	print("EASE %s: %s" % [what, "ok" if cond else "FAILED"])
	if not cond:
		ok = false

func point_and_release(hi: int, at: Vector3) -> void:
	var h := ds.hand(hi)
	var from := rig.head_pos() + Vector3(0.15 if hi == 1 else -0.15, -0.25, 0)
	ds.pose(hi, from, at - from)
	await frames(2)
	h.set_button("trigger", true)
	await frames(4)
	h.set_button("trigger", false)
	await frames(4)

func _run() -> void:
	await frames(5)
	scene._link()
	await frames(5)
	check("18 stands", scene.stand_list.size() == 18)
	var main: int = scene.cur_stand
	var side_pad: Node3D = scene.stand_list[12].pad
	await point_and_release(1, side_pad.global_position + Vector3(0.8, 0, 0.4))
	check("teleport to a side stand", scene.cur_stand == 12 and rig.head_pos().distance_to(scene.stand_list[12].pos) < 2.5)
	if Game.args.has("shot_stand"):
		ds.look(rig.rotation.y, -0.35)
		await frames(3)
		await Shots.save(scene, Game.args.shot_stand)
	await point_and_release(1, scene.stand_list[main].pad.global_position)
	check("back to the main stand", scene.cur_stand == main)
	# pull a token and pay all with A
	var h := ds.hand(1)
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	h.set_button("grip", true)
	await frames(3)
	var coin = h.held
	check("pulled a token", coin is TokenCoin)
	if not coin is TokenCoin:
		get_tree().quit(1)
		return
	ds.pose(1, rig.head_pos() + rig.head_forward() * 0.35 + Vector3(0.1, -0.2, 0))
	await frames(3)
	check("card shows the token", scene.card != null and scene.card.visible and scene.card.text.contains("pay all"))
	h.set_button("primary", true)
	await frames(2)
	h.set_button("primary", false)
	await frames(6)
	var e: Dictionary = scene.sim.teams[scene.me].pouch[coin.index]
	check("A paid it all", scene.sim.entry_paid(e))
	check("card says ready", scene.card.text.contains("READY"))
	if Game.args.has("shot_card"):
		ds.look(rig.rotation.y, -0.3)
		await frames(3)
		await Shots.save(scene, Game.args.shot_card)
	# point down at the field: a paid token aims by itself; let go to place it
	h.set_meta("force_aim", true)
	var target: Vector3 = scene.arena.to_world(520, 420)
	var from := rig.head_pos() + Vector3(0.2, -0.3, 0)
	ds.pose(1, from, target - from)
	await frames(4)
	check("auto-aim without the trigger", h.has_meta("aim_point"))
	h.set_button("grip", false)
	await frames(60)
	var i: int = coin.index
	check("token landed on the field", scene.where.get(i) == "field")
	var c: TokenCoin = scene.coins[i]
	check("ring and pillar shown, gold", c._ring != null and c._ring.visible and c._ready_look and c._beacon.visible)
	print("EASE pillar ", c._beacon.global_transform, " ring r ", c._ring_r, " coin ", c.global_transform.basis.get_scale())
	if Game.args.has("shot_ring"):
		ds.unpose(1)
		ds.look(rig.rotation.y, -0.45)
		await frames(3)
		await Shots.save(scene, Game.args.shot_ring)
	# point at the ground inside the ring, off centre, and let go of the trigger
	var off: Vector3 = c.global_position + Vector3(c._ring_r * 0.6, 0, c._ring_r * 0.3)
	h.remove_meta("force_aim")
	await point_and_release(1, off)
	await frames(10)
	check("brought to life from the ring's edge", scene.where.get(i) == "alive")
	print("EASE RESULT: ", "PASS" if ok else "FAIL")
	get_tree().quit(0 if ok else 1)
