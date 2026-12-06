extends Node
## Renders a life-size match with both sides' builders at work, an Eikar and a Su Naga
## for scale:  godot -- --scene=match --fort_view --shot=out.png
var scene

func _ready() -> void:
	Game.args.erase("fort_view")
	var ds: DesktopSim = scene.rig.sim
	ds.scripted = true
	await get_tree().process_frame
	scene.my_token.set_votes({"scale": 4})
	scene.their_token.set_votes({"scale": 4})
	var db := SpeciesDB.all()
	var rng := DyaRng.new(3)
	var extra := ["builder_keilia", "builder_keilia", "archer_eikar", "spear_eikar", "su_naga", "sword_eikar"]
	for id in extra:
		scene.req.pouch.append(DyaToken.mint(db[id], rng))
		scene.req.opponent.pouch.append(DyaToken.mint(db[id], rng))
	scene.my_pouch = scene.req.pouch
	scene._link()
	await get_tree().process_frame
	var sim: MatchSim = scene.sim
	for team in 2:
		var T: Dictionary = sim.teams[team]
		var n: int = T.pouch.size()
		for k in range(n - extra.size(), n):
			var e: Dictionary = T.pouch[k]
			e.state = "field"
			var x: float = T.hoard.x + (60.0 if team == 0 else -60.0) + (k % 3) * 20.0
			var c := sim.spawn_creature(e.tok, e.sp, team, x, T.hoard.y + ((k % 5) - 2) * 40.0)
			c.entry = k
	sim.teams[1].controller = "human"
	for i in 3600:
		sim.do_tick()
	sim.events.clear()
	print("FORT structures: ", sim.structures.size(), " creatures: ", sim.creatures.size())
	ds.look(scene.rig.rotation.y, -0.32)
	await get_tree().create_timer(2.5).timeout
	await Shots.save(scene, Game.args.shot)
	# and a view from the field, beside one of the towers
	var tw = null
	for s in sim.structures:
		if s.team == 0 and s.kind == "tower": tw = s
	if tw != null:
		var p: Vector3 = scene.arena.to_world(tw.x + 40.0, tw.y + 60.0)
		scene.rig.place(p, scene.rig.rotation.y + PI * 0.8)
		scene.rig.global_position.y = p.y
		ds.look(scene.rig.rotation.y, 0.25)
		await get_tree().create_timer(1.5).timeout
		await Shots.save(scene, Game.args.shot.replace(".png", "_ground.png"))
	get_tree().quit()
