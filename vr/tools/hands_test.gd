extends Node
## Tests the hand mechanics on a life-size field, with scripted hand poses:
##   godot -- --scene=match --hands_test --start_resources=40
## handful from the pouch onto the brace, rub a jewel on the brace with a fingertip,
## grab a coin from the brace, laser placement from the podium, bring it to life.

var scene
var ds: DesktopSim
var shots := {}

func frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame
	await get_tree().physics_frame

func _ready() -> void:
	Game.args.erase("hands_test")
	ds = scene.rig.sim
	ds.scripted = true
	await frames(5)
	scene.my_token.set_votes({"scale": 4})
	scene.their_token.set_votes({"scale": 4})
	scene._link()
	await frames(10)
	var sim: MatchSim = scene.sim
	print("HANDS life-size: scale ", sim.settings.scale, " podium ", snappedf(scene.podium_h, 0.1), " m, field floor ", snappedf(scene.arena.floor_y(), 0.1), " m, player at ", snappedf(scene.rig.global_position.y, 0.1))
	var su = null
	for c in sim.creatures: su = c
	var R: Hand = ds.hand(1)
	var Lh: Hand = ds.hand(0)
	# grip + trigger in the pouch: a handful
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	R.set_button("trigger", true)
	await frames(2)
	R.set_button("grip", true)
	await frames(3)
	var hf = R.held
	print("HANDS handful: ", hf is Handful, " coins ", hf.coins.size() if hf is Handful else 0)
	R.set_button("trigger", false)
	# put them on the brace on the other forearm
	var bpos: Vector3 = scene.brace.to_global(scene.brace.slot_pos(2))
	ds.pose(1, bpos + Vector3(0, 0.03, 0))
	await frames(3)
	R.set_button("grip", false)
	await frames(4)
	var on_brace := 0
	for s in scene.brace.slots:
		if s != null: on_brace += 1
	print("HANDS on the brace: ", on_brace)
	if Game.args.has("shot"):
		ds.look(scene.rig.rotation.y, -0.75)
		ds.pose(0, scene.rig.head_pos() + scene.rig.head_forward() * 0.33 + Vector3(-0.05, -0.2, 0), scene.rig.head_forward() + Vector3(0.6, -0.2, 0))
		ds.unpose(1)
		await frames(6)
		await Shots.save(scene, Game.args.shot.replace(".png", "_brace.png"))
	# rub one jewel of a coin on the brace with the right index finger
	var coin: TokenCoin = null
	for s in scene.brace.slots:
		if s != null: coin = s; break
	var e: Dictionary = sim.teams[0].pouch[coin.index]
	var paid0 := 0
	for el in MatchSim.ELS: paid0 += e.paid[el]
	var jel := ""
	R.set_button("grip", false)
	ds.pose(1, scene.rig.head_pos() + Vector3(0.2, -0.3, -0.3))
	await frames(3)
	# move the hand so its index fingertip lands on a ready jewel (jewels are rebuilt as resources change: find it fresh)
	for k in 3:
		var jw = null
		for j in coin.jewels:
			if is_instance_valid(j) and j.state == "ready": jw = j; break
		if jw == null: break
		jel = jw.el
		var off: Vector3 = R.tip() - R.global_position
		ds.pose(1, jw.global_position - off, -R.global_transform.basis.z)
		await frames(2)
		var p1 := 0
		for el in MatchSim.ELS: p1 += e.paid[el]
		if p1 > paid0: break
	var paid1 := 0
	for el in MatchSim.ELS: paid1 += e.paid[el]
	print("HANDS rubbed a ", jel, " jewel on the brace: paid ", paid0, " -> ", paid1)
	# pay the rest by flicking, then grab it from the brace
	ds.pose(1, coin.global_position)
	await frames(3)
	R.set_button("grip", true)
	await frames(3)
	print("HANDS grabbed from the brace: ", R.held == coin)
	var dirs := {"Fti": Vector2(0, 1), "Su": Vector2(1, 0), "Eldi": Vector2(0, -1), "Ular": Vector2(-1, 0)}
	for k in 30:
		var did := false
		for el in MatchSim.ELS:
			if e.paid[el] < e.cost[el] and sim.teams[0].resources[el] > 0:
				R.set_stick(dirs[el]); await frames(2); R.set_stick(Vector2.ZERO); await frames(2)
				did = true
				break
		if not did: break
	print("HANDS paid in full: ", sim.entry_paid(e))
	# laser placement: trigger while holding, point at the middle of the field, let go
	R.set_meta("force_aim", true)
	var target := Vector2(800, 500)
	var tw: Vector3 = scene.arena.to_world(target.x, target.y)
	var from: Vector3 = scene.rig.head_pos() + Vector3(0.25, -0.3, 0)
	ds.pose(1, from, tw - from)
	await frames(6)
	var ap = R.get_meta("aim_point") if R.has_meta("aim_point") else null
	print("HANDS aiming at ", ap, " (wanted ", target, ", the creature's reach may cut it short)")
	if Game.args.has("shot"):
		ds.look(scene.rig.rotation.y, -0.35)
		await frames(4)
		await Shots.save(scene, Game.args.shot.replace(".png", "_aim.png"))
	R.set_button("trigger", true) # the trigger sends it
	await frames(2)
	R.set_button("trigger", false)
	R.set_button("grip", false)
	await get_tree().create_timer(2.0).timeout
	print("HANDS placed: ", scene.where.get(coin.index), " at ", Vector2(e.x, e.y), " ", Vector2(e.x, e.y).distance_to(ap) < 2.0 if ap != null else false)
	# bring it to life with the laser
	R.remove_meta("force_aim")
	var ci: int = coin.index
	var cw: Vector3 = scene.coins[ci].global_position
	ds.pose(1, from, cw - from)
	await frames(2)
	R.set_button("grip", true); R.set_button("trigger", true)
	await frames(4)
	R.set_button("primary", true); await frames(2); R.set_button("primary", false)
	R.set_button("grip", false); R.set_button("trigger", false)
	await frames(10)
	var cr = null
	for c in sim.creatures:
		if c.team == 0 and c.entry == ci: cr = c
	if cr != null:
		print("HANDS alive: ", cr.name, " radius ", snappedf(cr.radius * sim.settings.scale, 0.01), " m in the world (true size ", cr.sp.get("life", {}).get("radius_m", 0), " m at its largest)")
	else:
		print("HANDS alive: none")
	if Game.args.has("shot") and cr != null:
		await get_tree().create_timer(3.0).timeout
		ds.look(scene.rig.rotation.y, -0.3)
		await frames(4)
		await Shots.save(scene, Game.args.shot)
	get_tree().quit(0)
