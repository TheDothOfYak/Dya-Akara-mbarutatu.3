extends Node
## Close-up pictures of the hands at headset sharpness: open, fist, pointing,
## palm up, from the back and from the side.
##   godot -- --scene=match --hand_look --test_both --shots=DIR

var scene
var ds: DesktopSim
var rig: XRRig
var S := ""

func _ready() -> void:
	rig = scene.rig
	ds = rig.sim
	ds.scripted = true
	S = Game.args.get("shots", "")
	_run()

func frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
		await get_tree().process_frame

func set_hand(i: int, grip: bool, trig: bool) -> void:
	var h := ds.hand(i)
	h.set_button("grip", grip)
	h.set_button("trigger", trig)

func _run() -> void:
	await frames(8)
	rig.camera.fov = 40.0
	ds.look(0.0, -0.25)
	await frames(3)
	var head := rig.head_pos()
	var f := rig.head_forward()
	var r := f.cross(Vector3.UP).normalized()
	var base := head + f * 0.42 + Vector3(0, -0.16, 0)
	# 1. both hands open, backs up, fingers forward
	ds.pose(0, base - r * 0.1, f)
	ds.pose(1, base + r * 0.1, f)
	set_hand(0, false, false)
	set_hand(1, false, false)
	await frames(30)
	await Shots.save(scene, S + "/hand_open.png")
	# 2. fists
	set_hand(0, true, true)
	set_hand(1, true, true)
	await frames(30)
	await Shots.save(scene, S + "/hand_fist.png")
	# 3. pointing (grip, no trigger) and a trigger pull alone
	set_hand(0, false, true)
	set_hand(1, true, false)
	await frames(30)
	await Shots.save(scene, S + "/hand_point.png")
	# 4. palms up toward you (as when opening the wrist menu)
	set_hand(0, false, false)
	set_hand(1, false, false)
	for i in 2:
		var p := base + r * (0.1 if i == 1 else -0.1)
		var to_head := (head - p).normalized()
		var y := -to_head
		var x := y.cross(Vector3.UP).normalized()
		ds.free_pose[i] = Transform3D(Basis(x, y, x.cross(y).normalized()), p)
	ds._apply()
	await frames(30)
	await Shots.save(scene, S + "/hand_palm.png")
	# 5. side view: right hand pointing left across you
	ds.pose(1, base, -r)
	ds.unpose(0)
	set_hand(1, false, false)
	await frames(30)
	await Shots.save(scene, S + "/hand_side.png")
	print("HANDLOOK DONE")
	get_tree().quit(0)
