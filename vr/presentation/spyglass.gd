class_name Spyglass
extends Node3D
## A brass spyglass that hangs on your other hip (opposite the pouch). Grip it and
## raise it to your eye: your view through it zooms in, like a real spyglass, in
## full 3D (each eye gets its own magnified camera, a little wider apart than your
## eyes so far things keep their depth), with a dark round edge. Lower it and your
## normal view comes back. Stick up/down while holding it zooms. Let go and it goes
## back to your hip.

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
var _vp_r: SubViewport      # right eye (the left eye uses _vp)
var _cam_r: Camera3D
var _scope: MeshInstance3D  # the round magnified view in front of your eyes
var _scope_amt := 0.0
const EYE_DIST := 0.12      # eyepiece this close to your eyes: you are looking through it
const SCOPE_DIST := 0.3     # the magnified view sits this far in front of your eyes
const SCOPE_FOV := 56.0     # and covers this much of your view (degrees)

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
	_cam.near = 0.45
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
	_vp_r = SubViewport.new()
	_vp_r.size = Vector2i(1024, 1024)
	_vp_r.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(_vp_r)
	_cam_r = Camera3D.new()
	_cam_r.far = 4000.0
	_cam_r.near = 0.45 # starts past the tube, your hand and the magnified view itself
	_vp_r.add_child(_cam_r)
	_vp.size = Vector2i(1024, 1024)
	_zoom_label = WorldBuilder.label("", Vector3(0, 0.035, 0.02), 0.00035, self)
	_zoom_label.visible = false
	add_to_group("grabbable")

func _build_scope() -> void:
	if _scope != null or rig == null:
		return
	_scope = MeshInstance3D.new()
	var q := QuadMesh.new()
	var s := 2.0 * SCOPE_DIST * tan(deg_to_rad(SCOPE_FOV * 0.5))
	q.size = Vector2(s, s)
	_scope.mesh = q
	var sh := Shader.new()
	sh.code = """shader_type spatial;
render_mode unshaded, depth_test_disabled, cull_disabled, shadows_disabled;
uniform sampler2D left_eye : source_color, filter_linear;
uniform sampler2D right_eye : source_color, filter_linear;
uniform float amount = 1.0;
void fragment() {
	vec2 uv = UV;
	float d = length(uv - vec2(0.5)) * 2.0;
	vec3 c = VIEW_INDEX == VIEW_RIGHT ? texture(right_eye, uv).rgb : texture(left_eye, uv).rgb;
	float rim = 1.0 - smoothstep(0.86, 1.0, d);   // dark round edge of the glass
	ALBEDO = c * rim;
	ALPHA = (1.0 - smoothstep(0.98, 1.12, d)) * amount; // the world shows again just past the edge
}
"""
	var m := ShaderMaterial.new()
	m.shader = sh
	m.set_shader_parameter("left_eye", _vp.get_texture())
	m.set_shader_parameter("right_eye", _vp_r.get_texture())
	m.render_priority = 20
	_scope.material_override = m
	_scope.position = Vector3(0, 0, -SCOPE_DIST)
	_scope.visible = false
	rig.camera.add_child(_scope)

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
	_vp_r.render_target_update_mode = SubViewport.UPDATE_DISABLED
	(_lens.material_override as StandardMaterial3D).albedo_color = Color(0.08, 0.08, 0.1)
	_zoom_label.visible = false
	_scope_amt = 0.0
	if _scope != null:
		_scope.visible = false

func _on_flick(dir: Vector2) -> void:
	if dir.y == 0.0:
		return
	# up zooms in, down zooms out
	zoom = clampi(zoom - int(signf(dir.y)), 0, FOVS.size() - 1)
	_show_zoom()
	if holder != null:
		holder.rumble(0.2, 0.03)

func _show_zoom() -> void:
	_zoom_label.text = "%d×  (stick up/down to zoom)" % roundi(magnification())

func magnification() -> float:
	return SCOPE_FOV / FOVS[zoom]

## True while the eyepiece is up against your eyes.
func at_eye() -> bool:
	return holder != null and rig != null and to_global(Vector3(0, 0, 0.046)).distance_to(rig.camera.global_position) < EYE_DIST

func _process(_delta: float) -> void:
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
	if holder != null and at_eye():
		# looking through it: two magnified cameras where your eyes are, looking where you look
		_build_scope()
		_scope_amt = minf(1.0, _scope_amt + _delta * 7.0)
		var cb := rig.camera.global_transform.basis.orthonormalized()
		var eye := rig.camera.global_position
		var sep := 0.032 * clampf(magnification() * 0.5, 1.0, 4.0) # wider than your eyes, so depth survives the zoom
		_cam.fov = FOVS[zoom]
		_cam_r.fov = FOVS[zoom]
		_cam.global_transform = Transform3D(cb, eye - cb.x * sep)
		_cam_r.global_transform = Transform3D(cb, eye + cb.x * sep)
		_vp_r.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	else:
		_scope_amt = maxf(0.0, _scope_amt - _delta * 7.0)
		_vp_r.render_target_update_mode = SubViewport.UPDATE_DISABLED
		# held away from your eye: the small eyepiece shows what the far lens sees
		_cam.fov = FOVS[zoom]
		_cam.global_transform = Transform3D(global_transform.basis.orthonormalized(), global_transform * Vector3(0, 0, -LENGTH))
	if _scope != null:
		_scope.visible = _scope_amt > 0.01
		(_scope.material_override as ShaderMaterial).set_shader_parameter("amount", _scope_amt)
