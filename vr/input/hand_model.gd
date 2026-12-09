class_name HandModel
extends Node3D
## A hand you can recognise as a hand: a rounded palm, four fingers of three
## joints each and a thumb, built from smooth shapes. The fingers follow the
## controller: grip curls the middle, ring and little fingers, trigger curls the
## index finger, and the thumb comes down when you touch the face buttons or
## hold anything. Local space: the hand points along -Z (fingers), the back of
## the hand faces +Y, the thumb is on +X for a left hand and -X for a right hand
## (mirrored by `is_left`). The origin is the middle of the palm.

var is_left := false
var grip := 0.0
var trigger := 0.0
var thumb := 0.0
var _fingers: Array = [] # [[joint nodes], curl_scale]
var _thumb: Array = []
var _cur := {"grip": 0.0, "trigger": 0.0, "thumb": 0.0}
var _skin: StandardMaterial3D
var index_tip: Node3D

# A clean, pale, glassy-smooth hand, in the style of minimalist VR action games:
# no skin tone, no sleeve, soft rim light so it reads against any background.
const SKIN := Color(0.93, 0.94, 0.97)

func build(left: bool) -> void:
	is_left = left
	_make_skin()
	# the sculpted, rigged hand (Godot XR Tools hands, CC0); --hand_model=shapes keeps the old one
	if Game.args.get("hand_model", "") != "shapes" and _build_rigged():
		return
	_build_shapes()

func _make_skin() -> void:
	_skin = StandardMaterial3D.new()
	_skin.albedo_color = SKIN
	_skin.roughness = 0.45
	_skin.metallic_specular = 0.4
	_skin.rim_enabled = true
	_skin.rim = 0.45
	_skin.rim_tint = 0.0
	_skin.emission_enabled = true
	_skin.emission = Color(0.8, 0.8, 0.82)
	_skin.emission_energy_multiplier = 0.18

# ------------------------------------------------------------------ the rigged hand

const RIG_PATH := "res://presentation/hands/Hand_low_%s.gltf"
const POSE_PATH := "res://presentation/hands/%s/%s.res"
var _sk: Skeleton3D = null
var _open := {}    # bone index -> Quaternion, fingers relaxed
var _closed := {}  # bone index -> Quaternion, a full fist
var _kind := {}    # bone index -> "index", "thumb" or "grip"

func _build_rigged() -> bool:
	var tag := "L" if is_left else "R"
	var side_dir := "left" if is_left else "right"
	if not ResourceLoader.exists(RIG_PATH % tag):
		return false
	var inst: Node3D = (load(RIG_PATH % tag) as PackedScene).instantiate()
	var sk: Skeleton3D = inst.find_child("Skeleton3D", true, false)
	var open_a: Animation = load(POSE_PATH % [side_dir, "Grip 5"]) if ResourceLoader.exists(POSE_PATH % [side_dir, "Grip 5"]) else null
	var closed_a: Animation = load(POSE_PATH % [side_dir, "Grip"]) if ResourceLoader.exists(POSE_PATH % [side_dir, "Grip"]) else null
	if sk == null or open_a == null or closed_a == null:
		inst.free()
		return false
	_open = _pose_of(open_a, sk)
	_closed = _pose_of(closed_a, sk)
	for b in sk.get_bone_count():
		var n := sk.get_bone_name(b)
		_kind[b] = "index" if n.begins_with("Index") else ("thumb" if n.begins_with("Thumb") else "grip")
	# where the skeleton sits inside the model
	var sk_xf := Transform3D.IDENTITY
	var nd: Node = sk
	while nd != inst and nd != null:
		sk_xf = (nd as Node3D).transform * sk_xf
		nd = nd.get_parent()
	var rest := func(name: String, pose: Dictionary) -> Vector3:
		return sk_xf * _bone_global(sk, sk.find_bone(name + "_" + tag), pose).origin
	# work out the hand's own directions from its bones (never guessed, so it cannot come out mirrored)
	var wrist: Vector3 = rest.call("Wrist", {})
	var mid_tip: Vector3 = rest.call("Middle_Tip", {})
	var fingers := (mid_tip - wrist).normalized()
	var curled: Vector3 = rest.call("Middle_Tip", _closed)
	var palm_side := curled - mid_tip
	palm_side = (palm_side - fingers * palm_side.dot(fingers)).normalized()
	var oz := -fingers                 # ours: fingers along -Z
	var oy := -palm_side               # ours: back of the hand up (+Y)
	oy = (oy - oz * oy.dot(oz)).normalized()
	var ox := oy.cross(oz)
	inst.basis = Basis(ox, oy, oz).transposed()
	# the middle of the palm is our origin
	var prox := Vector3.ZERO
	for f in ["Index", "Middle", "Ring", "Little"]:
		prox += rest.call(f + "_Proximal", {})
	var palm := (wrist + prox / 4.0) * 0.5
	inst.position = -(inst.basis * palm)
	add_child(inst)
	_rig_mat = ShaderMaterial.new()
	_rig_mat.shader = _rig_shader()
	for mi in inst.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).material_override = _rig_mat
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var tip_att := BoneAttachment3D.new()
	tip_att.bone_name = "Index_Tip_" + tag
	sk.add_child(tip_att)
	index_tip = tip_att
	_sk = sk
	_apply_pose(0.0, 0.0, 0.0)
	return true

## White and softly glowing, brighter at the edges, fading out just before the
## wrist so the hand ends cleanly instead of in a cut-off stump.
var _rig_mat: ShaderMaterial = null
static var _shader_cache: Shader = null
static func _rig_shader() -> Shader:
	if _shader_cache != null:
		return _shader_cache
	var sh := Shader.new()
	sh.code = """
shader_type spatial;
render_mode blend_mix, depth_draw_always, cull_back, unshaded;
uniform float ghost = 1.0;
uniform float wrist_z = 0.024;
uniform float fade_len = 0.03;
varying float vz;
void vertex() { vz = VERTEX.z; }
void fragment() {
	// its own soft light: white, a touch brighter on top, a pale rim at the edges
	vec3 up_v = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
	float top = clamp(dot(NORMAL, up_v) * 0.5 + 0.5, 0.0, 1.0);
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.5);
	vec3 base = vec3(1.0, 1.0, 1.03);
	float side = clamp(dot(NORMAL, normalize(vec3(0.4, 0.3, 0.8))), 0.0, 1.0);
	ALBEDO = base * (0.6 + 0.25 * top + 0.15 * side) + vec3(fres * 0.3);
	ALPHA = (1.0 - smoothstep(wrist_z - fade_len, wrist_z, vz)) * ghost;
}
"""
	_shader_cache = sh
	return sh

## A pose from one of the hand animations: bone index -> rotation.
static func _pose_of(a: Animation, sk: Skeleton3D) -> Dictionary:
	var out := {}
	for t in a.get_track_count():
		if a.track_get_type(t) != Animation.TYPE_ROTATION_3D or a.track_get_key_count(t) == 0:
			continue
		var path := String(a.track_get_path(t))
		var b := sk.find_bone(path.get_slice(":", 1))
		if b >= 0:
			out[b] = a.track_get_key_value(t, 0)
	return out

## A bone's transform in skeleton space, with `pose` rotations in place of the rest ones.
static func _bone_global(sk: Skeleton3D, b: int, pose: Dictionary) -> Transform3D:
	if b < 0:
		return Transform3D.IDENTITY
	var r := sk.get_bone_rest(b)
	if pose.has(b):
		r.basis = Basis(pose[b] as Quaternion).scaled(r.basis.get_scale())
	var p := sk.get_bone_parent(b)
	return r if p < 0 else _bone_global(sk, p, pose) * r

func _apply_pose(g: float, t: float, th: float) -> void:
	for b in _open.keys():
		if not _closed.has(b):
			continue
		var w: float = t if _kind[b] == "index" else (maxf(g, th) if _kind[b] == "thumb" else g)
		var q: Quaternion = (_open[b] as Quaternion).slerp(_closed[b], clampf(w, 0.0, 1.0))
		_sk.set_bone_pose_rotation(b, q)

# ------------------------------------------------------------------ the old hand built from shapes

func _build_shapes() -> void:
	var side := 1.0 if is_left else -1.0
	# palm: a softly rounded slab, a little wider at the knuckles
	var palm := _part(self, _sphere(0.5), Vector3(0, 0, -0.004))
	palm.scale = Vector3(0.074, 0.02, 0.084)
	var knuckles := _part(self, _sphere(0.5), Vector3(0, 0.001, -0.036))
	knuckles.scale = Vector3(0.074, 0.018, 0.024)
	# a cuff of sleeve at the wrist
	var cuff := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.027
	cm.bottom_radius = 0.03
	cm.height = 0.03
	cm.radial_segments = 14
	cuff.mesh = cm
	cuff.rotation.x = PI / 2
	cuff.position = Vector3(0, 0.0, 0.07)
	var wrist := _part(self, _capsule(0.016, 0.034), Vector3(0, -0.001, 0.042), Vector3(PI / 2, 0, 0))
	wrist.scale = Vector3(1.25, 0.75, 1.0)
	var cloth := StandardMaterial3D.new()
	cloth.albedo_color = Color(0.32, 0.24, 0.18)
	cloth.roughness = 0.95
	cuff.material_override = cloth
	cuff.queue_free() # no sleeve: it hid the tokens
	# the forearm in its sleeve, running back toward the elbow
	var arm := MeshInstance3D.new()
	var am := CylinderMesh.new()
	am.top_radius = 0.034
	am.bottom_radius = 0.029
	am.height = 0.2
	am.radial_segments = 14
	arm.mesh = am
	arm.rotation.x = PI / 2
	arm.position = Vector3(0, 0.0, 0.18)
	arm.material_override = cloth
	# no forearm: it hid the tokens and their costs (Yak's headset feedback)
	arm.queue_free()
	# four fingers: index, middle, ring, little
	var xs := [0.027, 0.009, -0.009, -0.026]
	var lens := [[0.026, 0.017, 0.014], [0.029, 0.019, 0.015], [0.027, 0.018, 0.014], [0.021, 0.014, 0.012]]
	var radii := [0.0082, 0.0085, 0.008, 0.007]
	for f in 4:
		var root := Node3D.new()
		root.position = Vector3(xs[f] * side, 0.0, -0.043) # index nearest the thumb
		add_child(root)
		var joints := []
		var parent := root
		for s in 3:
			var j := Node3D.new()
			parent.add_child(j)
			if s > 0:
				j.position = Vector3(0, 0, -lens[f][s - 1])
			_part(j, _capsule(radii[f] * (1.0 - s * 0.12), lens[f][s] + radii[f] * 1.2), Vector3(0, 0, -lens[f][s] * 0.5), Vector3(PI / 2, 0, 0))
			joints.append(j)
			parent = j
		var tip := Node3D.new()
		tip.position = Vector3(0, 0, -lens[f][2])
		parent.add_child(tip)
		if f == 0:
			index_tip = tip
		# fingers splay very slightly
		root.rotation.y = (f - 1.5) * 0.05 * side
		_fingers.append(joints)
	# the thumb: from the side of the palm, angled in
	var troot := Node3D.new()
	troot.position = Vector3(0.03 * side, -0.006, 0.012)
	troot.rotation = Vector3(0.1, 0.75 * side, -0.35 * side)
	add_child(troot)
	var tparent := troot
	var tl := [0.026, 0.02, 0.017]
	for s in 3:
		var j2 := Node3D.new()
		tparent.add_child(j2)
		if s > 0:
			j2.position = Vector3(0, 0, -tl[s - 1])
		_part(j2, _capsule(0.0098 * (1.0 - s * 0.1), tl[s] + 0.011), Vector3(0, 0, -tl[s] * 0.5), Vector3(PI / 2, 0, 0))
		_thumb.append(j2)
		tparent = j2

func _part(parent: Node3D, mesh: Mesh, pos: Vector3, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _skin
	mi.position = pos
	mi.rotation = rot
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	parent.add_child(mi)
	return mi

static func _sphere(r: float) -> SphereMesh:
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = 24
	s.rings = 12
	return s

static func _capsule(r: float, h: float) -> CapsuleMesh:
	var c := CapsuleMesh.new()
	c.radius = r
	c.height = max(h, r * 2.0 + 0.001)
	c.radial_segments = 16
	c.rings = 6
	return c

## A box with rounded edges, made from a squashed capsule pair.
static func _rounded(hw: float, hh: float, hd: float) -> Mesh:
	var c := CapsuleMesh.new()
	c.radius = hh
	c.height = hw * 2.0
	c.radial_segments = 12
	c.rings = 4
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# lay several capsules side by side across the palm's depth for a soft slab
	var rows := 4
	for i in rows:
		var z := lerpf(-hd, hd, float(i) / (rows - 1))
		var xf := Transform3D(Basis(Vector3(0, 0, 1), PI / 2), Vector3(0, 0, z))
		st.append_from(c, 0, xf)
	return st.commit()

## See-through while the hand holds a token, so your fingers never hide its writing.
var _ghost := false
func set_ghost(on: bool) -> void:
	if on == _ghost or _skin == null:
		return
	_ghost = on
	if _rig_mat != null:
		_rig_mat.set_shader_parameter("ghost", 0.28 if on else 1.0)
	_skin.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA if on else BaseMaterial3D.TRANSPARENCY_DISABLED
	_skin.albedo_color.a = 0.28 if on else 1.0

func set_curl(g: float, t: float, th: float) -> void:
	grip = g
	trigger = t
	thumb = th

func _process(delta: float) -> void:
	var k := 1.0 - exp(-18.0 * delta)
	_cur.grip = lerpf(_cur.grip, grip, k)
	_cur.trigger = lerpf(_cur.trigger, trigger, k)
	_cur.thumb = lerpf(_cur.thumb, thumb, k)
	if _sk != null:
		_apply_pose(_cur.grip, _cur.trigger, _cur.thumb)
		return
	for f in _fingers.size():
		var c: float = _cur.trigger if f == 0 else _cur.grip
		var rest := 0.12 + f * 0.04 # fingers rest slightly curled
		var joints: Array = _fingers[f]
		joints[0].rotation.x = -(rest + c * 1.35)
		joints[1].rotation.x = -(rest * 1.2 + c * 1.6)
		joints[2].rotation.x = -(rest + c * 1.1)
	var side := 1.0 if is_left else -1.0
	_thumb[0].rotation.y = -_cur.thumb * 0.5 * side
	_thumb[1].rotation.x = -(0.15 + _cur.thumb * 0.7)
	_thumb[2].rotation.x = -(0.1 + _cur.thumb * 0.6)
