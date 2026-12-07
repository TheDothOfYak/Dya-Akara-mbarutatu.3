class_name Spyglass
extends Node3D
## A brass spyglass that hangs on your other hip (opposite the pouch). Grip it,
## raise it to your eye and look through it: the eyepiece shows the far end of the
## field close up. Push the thumbstick up or down while holding it to zoom. Let go
## and it goes back to your hip.

const LENGTH := 0.24
const FOVS := [3.0, 5.0, 8.0, 12.0, 18.0]
var grab_radius := 0.1
var rig: XRRig
var holder: Hand = null
var zoom := 2
var _vp: SubViewport
var _cam: Camera3D
var _lens: MeshInstance3D
var _zoom_label: Label3D

func attach(r: XRRig) -> void:
	rig = r

func _ready() -> void:
	var brass := StandardMaterial3D.new()
	brass.albedo_color = Color(0.8, 0.62, 0.3)
	brass.metallic = 0.85
	brass.roughness = 0.3
	var leather := StandardMaterial3D.new()
	leather.albedo_color = Color(0.3, 0.2, 0.12)
	leather.roughness = 0.8
	# three telescoping sections, wide at the far end; the tube runs along -Z
	var secs := [[0.018, 0.09, 0.0], [0.022, 0.09, -0.08], [0.027, 0.08, -0.165]]
	for s in secs:
		var mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = s[0]
		cm.bottom_radius = s[0]
		cm.height = s[1]
		cm.radial_segments = 20
		mi.mesh = cm
		mi.rotation.x = PI / 2
		mi.position.z = s[2]
		mi.material_override = brass if s != secs[1] else leather
		add_child(mi)
	_vp = SubViewport.new()
	_vp.size = Vector2i(512, 512)
	_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_vp)
	_cam = Camera3D.new()
	_cam.fov = FOVS[zoom]
	_cam.far = 4000.0
	_vp.add_child(_cam)
	# the eyepiece: a round window showing what the far lens sees
	_lens = MeshInstance3D.new()
	var disc := CylinderMesh.new()
	disc.top_radius = 0.0165
	disc.bottom_radius = 0.0165
	disc.height = 0.001
	disc.radial_segments = 32
	_lens.mesh = disc
	_lens.rotation.x = PI / 2
	_lens.position.z = 0.046
	var lm := StandardMaterial3D.new()
	lm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	lm.albedo_texture = _vp.get_texture()
	lm.albedo_color = Color(0.08, 0.08, 0.1)
	_lens.material_override = lm
	add_child(_lens)
	_zoom_label = WorldBuilder.label("", Vector3(0, 0.035, 0.02), 0.00035, self)
	_zoom_label.visible = false
	add_to_group("grabbable")

func held_pose(hand: Hand) -> Transform3D:
	var b := hand.global_transform.basis.orthonormalized()
	return Transform3D(b, hand.global_position - b.z * 0.02 + b.y * 0.03)

func on_grab(hand: Hand):
	holder = hand
	hand.stick_captured = true
	if not hand.stick_flick.is_connected(_on_flick):
		hand.stick_flick.connect(_on_flick)
	_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	(_lens.material_override as StandardMaterial3D).albedo_color = Color.WHITE
	_zoom_label.visible = true
	_show_zoom()
	Game.sfx.play("tick", global_position)
	return self

func on_release(hand: Hand, _velocity: Vector3) -> void:
	hand.stick_captured = false
	if hand.stick_flick.is_connected(_on_flick):
		hand.stick_flick.disconnect(_on_flick)
	holder = null
	_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	(_lens.material_override as StandardMaterial3D).albedo_color = Color(0.08, 0.08, 0.1)
	_zoom_label.visible = false

func _on_flick(dir: Vector2) -> void:
	if dir.y == 0.0:
		return
	# up zooms in, down zooms out
	zoom = clampi(zoom - int(signf(dir.y)), 0, FOVS.size() - 1)
	_cam.fov = FOVS[zoom]
	_show_zoom()
	if holder != null:
		holder.rumble(0.2, 0.03)

func _show_zoom() -> void:
	_zoom_label.text = "%d×  (stick up/down to zoom)" % roundi(60.0 / FOVS[zoom])

func _physics_process(_delta: float) -> void:
	if rig == null:
		return
	if holder == null:
		# hang on the hip opposite the pouch, pointing down
		var head := rig.head_pos()
		var f := rig.head_forward()
		var right := f.cross(Vector3.UP).normalized()
		var side := 1.0 if Game.settings.left_handed else -1.0
		var floor_y := rig.global_position.y
		var hip := Vector3(head.x, floor_y + (head.y - floor_y) * 0.56, head.z) + right * 0.24 * side + f * 0.06
		global_transform = Transform3D(Basis.looking_at(Vector3.DOWN + f * 0.25, f), hip)
	# the far lens looks the way the tube points
	_cam.global_transform = Transform3D(global_transform.basis.orthonormalized(), global_transform * Vector3(0, 0, -LENGTH))
