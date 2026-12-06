extends Node
## Plays a match the way a person at a desktop would, by sending the same key
## and mouse events the desktop simulator reads:
##   godot -- --scene=match --desktop_test [--shot=out.png]
## Link the hordes with the laser, reach into the pouch (P), feel for the Lutut
## (2 / 4), pull it out (right mouse), rub its jewels (1-4), look at the field and
## let go to throw, then laser + F to bring it to life. Prints DESKTOP lines.

var scene
var ds: DesktopSim
var cam: XRCamera3D

## Input events are read once per drawn frame, so the test waits in drawn frames, at human speed.
func frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame
	await get_tree().physics_frame

func key(code: Key, down: bool) -> void:
	var e := InputEventKey.new()
	e.keycode = code
	e.pressed = down
	Input.parse_input_event(e)

func tap(code: Key) -> void:
	key(code, true)
	await frames(2)
	key(code, false)
	await frames(2)

func mouse(button: MouseButton, down: bool) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = button
	e.pressed = down
	Input.parse_input_event(e)

## Turn the head to look at a point (what moving the mouse does).
func look_at_point(p: Vector3) -> void:
	var d := (p - cam.global_position).normalized()
	ds.look(atan2(-d.x, -d.z), asin(clampf(d.y, -1.0, 1.0)))
	await frames(3)

## Hold both mouse buttons for the laser, press F, let go.
func laser_press() -> void:
	mouse(MOUSE_BUTTON_RIGHT, true)
	mouse(MOUSE_BUTTON_LEFT, true)
	await frames(3)
	await tap(KEY_F)
	mouse(MOUSE_BUTTON_LEFT, false)
	ds.hands[ds.active].throw_override = Vector3.ZERO
	mouse(MOUSE_BUTTON_RIGHT, false)
	await frames(3)

func _ready() -> void:
	Game.settings["auto_wake"] = false # bots play by hand, whatever the saved setting
	Game.args.erase("desktop_test")
	Engine.time_scale = float(Game.args.get("speed", "1"))
	ds = scene.rig.sim
	cam = scene.rig.camera
	await frames(10)
	mouse(MOUSE_BUTTON_LEFT, true) # the first click only captures the mouse
	mouse(MOUSE_BUTTON_LEFT, false)
	await frames(2)
	# turn one ring by pointing at its bead, then link
	var before: Dictionary = scene.my_token.votes()
	await look_at_point(scene.my_token.beads[2].global_position)
	await laser_press()
	print("DESKTOP ring turned: ", before, " -> ", scene.my_token.votes())
	await look_at_point(scene.get_node("LinkButton").global_position)
	await laser_press()
	await frames(10)
	print("DESKTOP linked: ", scene.phase == "play", " ", scene.votes)
	if scene.phase != "play":
		get_tree().quit(1)
		return
	var sim: MatchSim = scene.sim
	var want := -1
	for i in sim.teams[0].pouch.size():
		if sim.teams[0].pouch[i].tok.species == "lutut":
			want = i
	print("DESKTOP the Lutut is pouch token ", want)
	# reach into the pouch and feel along until the fingers find it
	await look_at_point(cam.global_position + scene.rig.head_forward() * 2.0 + Vector3(0, -0.6, 0))
	await tap(KEY_P)
	await frames(3)
	var steps := 0
	while scene.pouch.contents[scene.pouch.cursor] != want and steps < 30:
		await tap(KEY_2)
		steps += 1
	mouse(MOUSE_BUTTON_RIGHT, true)
	await frames(4)
	var coin = ds.hands[ds.active].held
	print("DESKTOP pulled out: ", coin.tok.name if coin != null else "nothing", " after feeling ", steps, " tokens; haptic ticks felt: ", Game.haptic_log.size())
	if coin == null:
		get_tree().quit(1)
		return
	# rub the jewels as the resources arrive
	var e: Dictionary = sim.teams[0].pouch[want]
	var keys := {"Fti": KEY_1, "Su": KEY_2, "Eldi": KEY_3, "Ular": KEY_4}
	var waited := 0.0
	var rubs := 0
	while not sim.entry_paid(e) and waited < 240.0:
		var did := false
		for el in MatchSim.ELS:
			if e.paid[el] < e.cost[el] and sim.teams[0].resources[el] > 0:
				await tap(keys[el])
				rubs += 1
				did = true
				break
		if not did and e.extra_paid < e.deaths:
			for el in MatchSim.ELS:
				if sim.teams[0].resources[el] > 0:
					await tap(keys[el])
					did = true
					break
		if not did:
			await get_tree().create_timer(0.5).timeout
			waited += 0.5
	print("DESKTOP paid in ", rubs, " rubs: ", sim.entry_paid(e), " cost ", e.cost)
	# look at a spot on the field and let go
	var spot := Vector2(560, 500)
	await look_at_point(scene.arena.to_world(spot.x, spot.y))
	mouse(MOUSE_BUTTON_RIGHT, false)
	await get_tree().create_timer(1.8).timeout
	print("DESKTOP thrown: ", scene.where.get(want), " landed at ", Vector2(e.x, e.y), " aimed at ", spot)
	if not scene.coins.has(want):
		get_tree().quit(1)
		return
	# laser it to life
	await look_at_point(scene.coins[want].global_position)
	await laser_press()
	await frames(10)
	var lutut = null
	for c in sim.creatures:
		if c.species == "lutut" and c.team == 0 and not c.dead:
			lutut = c
	var v: CreatureView = scene.arena.views.get(lutut.id) if lutut != null else null
	print("DESKTOP spawned: ", lutut != null, " real model: ", v != null and not v.is_placeholder,
		" clip: ", v.anim_player.current_animation if v != null and v.anim_player != null else "-")
	# watch it fly and fight
	var clips := {}
	var t := 0.0
	while t < 40.0 and not sim.over and v != null and is_instance_valid(v):
		await get_tree().create_timer(0.25).timeout
		t += 0.25
		if is_instance_valid(v) and v.anim_player != null:
			clips[str(v.anim_player.current_animation)] = true
		if t > 8.0 and t < 8.3 and Game.args.has("shot") and is_instance_valid(v):
			await look_at_point(v.global_position)
			await Shots.save(scene, Game.args.shot)
	print("DESKTOP clips seen on the Lutut: ", clips.keys())
	await tap(KEY_R)
	# finish the match by conceding from the table
	var cb: Node3D = null
	for n in scene.table.get_children():
		if n is PanelButton and n.label.text == "Concede":
			cb = n
	await look_at_point(cb.global_position)
	await laser_press()
	await get_tree().create_timer(1.0).timeout
	print("DESKTOP match over: ", sim.over, " ", sim.result)
	var f := FileAccess.open("user://replays/last.replay", FileAccess.READ)
	var rep: Dictionary = f.get_var()
	f.close()
	var r := MatchSim.from_replay(rep, SpeciesDB.all())
	print("DESKTOP replay exact: ", r.run_to_end(int(rep.final_tick)) == int(rep.final_hash) and r.result == sim.result)
	get_tree().quit(0)
