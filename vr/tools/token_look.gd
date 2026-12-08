extends Node
## Looks at the tokens the way a player does and saves pictures at about headset
## sharpness (20 pixels per degree, like the middle of a Quest 3 view):
## a token held up to read, tokens on the table, a token on the field from the stand.
## Prints how tall each line of writing is in headset pixels.
##   godot -- --scene=match --token_look --test_both --scale_idx=4 --shots=DIR

var scene
var ds: DesktopSim
var rig: XRRig
var S := ""
const PX_PER_DEG := 20.0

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

func shot(name: String) -> void:
	await frames(3)
	await Shots.save(scene, "%s/t_%s.png" % [S, name])

func look_at_point(p: Vector3) -> void:
	var d := (p - rig.head_pos()).normalized()
	ds.look(atan2(-d.x, -d.z), asin(clampf(d.y, -1, 1)))
	await frames(2)

func px(l: Label3D) -> float:
	var cap := l.font_size * l.pixel_size * 0.7 * l.global_basis.get_scale().y
	var d := l.global_position.distance_to(rig.head_pos())
	return rad_to_deg(2.0 * atan(cap * 0.5 / d)) * PX_PER_DEG

func report(where: String, c: TokenCoin) -> void:
	for ch in c.get_children():
		if ch is Label3D:
			print("LOOK %s: '%s' %.0f px tall (%.2f m away)" % [where, ch.text, px(ch), ch.global_position.distance_to(rig.head_pos())])

func _run() -> void:
	await frames(5)
	scene._link()
	await frames(5)
	# a headset's sharpness: narrow the 1280×720 picture to 20 px per degree
	rig.camera.fov = 720.0 / PX_PER_DEG
	var h := ds.hand(1)
	# 1. hold one up to read, at a natural distance
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	h.set_button("grip", true)
	await frames(6)
	var c: TokenCoin = h.held
	ds.pose(1, rig.head_pos() + rig.head_forward() * 0.35 + Vector3(0.0, -0.12, 0))
	await frames(4)
	await look_at_point(c.global_position)
	report("held", c)
	scene.card.visible = false
	scene.set_process(false)
	await shot("held")
	scene.set_process(true)
	await frames(2)
	await shot("held_with_card")
	h.set_button("grip", false)
	await frames(4)
	# 2. tip everything onto the table and look down at it
	ds.pose(1, scene.pouch.global_position)
	await frames(3)
	h.set_button("secondary", true)
	await frames(2)
	h.set_button("secondary", false)
	await frames(4)
	ds.unpose(1)
	await frames(2)
	var tc: TokenCoin = null
	for k in scene.coins.keys():
		if scene.where.get(k) == "table":
			tc = scene.coins[k]
			break
	if tc != null:
		report("on the table", tc)
		await look_at_point(tc.global_position)
		scene.card.visible = false
		scene.set_process(false)
		await shot("table")
		scene.set_process(true)
		await frames(3)
		print("LOOK gaze card on the table token: ", scene.card.visible)
		await shot("table_card")
	print("LOOK DONE")
	get_tree().quit(0)
