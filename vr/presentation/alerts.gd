class_name Alerts
extends Node3D
## Short messages ("Pulse: +2 each", "Your Lutut fell") that float in the lower
## part of your view for a few seconds, with a buzz on your brace wrist.

var rig: XRRig
var buzz_hand: Hand
var _label: Label3D
var _plate: MeshInstance3D
var _queue: Array = []
var _shown := 0.0
var _pos := Vector3.ZERO

func setup(r: XRRig, h: Hand) -> void:
	rig = r
	buzz_hand = h
	top_level = true
	_label = Label3D.new()
	_label.no_depth_test = true
	_label.render_priority = 12
	_label.font_size = 56
	_label.outline_size = 8
	_label.outline_modulate = Color(0, 0, 0, 0.9)
	_label.pixel_size = 0.00045 * 40.0 / 56.0
	_label.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	add_child(_label)
	_plate = MeshInstance3D.new()
	_plate.mesh = QuadMesh.new()
	var pm := StandardMaterial3D.new()
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm.albedo_color = Color(0.05, 0.06, 0.09, 0.8)
	pm.no_depth_test = true
	pm.render_priority = 11
	_plate.material_override = pm
	_label.add_child(_plate)
	visible = false

## kind: "info" (white), "good" (gold), "bad" (red)
func say(text: String, kind := "info") -> void:
	for q in _queue:
		if q[0] == text:
			return
	_queue.append([text, kind])
	if _queue.size() > 4:
		_queue.pop_front()

func _process(delta: float) -> void:
	if rig == null:
		return
	if _shown > 0.0:
		_shown -= delta
		if _shown <= 0.0:
			visible = false
	if _shown <= 0.0 and not _queue.is_empty():
		var q: Array = _queue.pop_front()
		_label.text = q[0]
		_label.modulate = {"good": Color(1.0, 0.88, 0.5), "bad": Color(1.0, 0.6, 0.55)}.get(q[1], Color(0.95, 0.97, 1.0))
		_shown = 2.6
		visible = true
		if buzz_hand != null:
			buzz_hand.rumble(0.35 if q[1] == "bad" else 0.2, 0.08)
	if not visible:
		return
	# lazily follow the lower middle of your view
	var head := rig.head_pos()
	var look := rig.camera.global_transform.basis * Vector3.FORWARD
	var want := head + look * 0.8 + Vector3(0, -0.28, 0)
	_pos = want if _pos == Vector3.ZERO else _pos.lerp(want, min(1.0, delta * 4.0))
	global_position = _pos
	look_at(head, Vector3.UP, true)
	var bb := _label.get_aabb()
	(_plate.mesh as QuadMesh).size = Vector2(bb.size.x + 0.03, bb.size.y + 0.02)
	_plate.position = Vector3(bb.get_center().x, bb.get_center().y, -0.001)
	_label.position.x = -bb.get_center().x
