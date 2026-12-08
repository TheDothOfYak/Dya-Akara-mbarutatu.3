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
