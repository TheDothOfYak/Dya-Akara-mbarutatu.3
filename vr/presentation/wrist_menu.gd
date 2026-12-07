class_name WristMenu
extends Node3D
## Turn the palm of your brace hand toward your face and a small menu opens above
## it. Press its buttons with a fingertip of your other hand (or point and let go
## of the trigger). Each entry is [text_callable, action_callable].

var hand: Hand
var rig: XRRig
var entries: Array = []
var _buttons: Array = []
var _open := 0.0
var _title: Label3D

func build(r: XRRig, h: Hand, list: Array) -> void:
	rig = r
	hand = h
	entries = list
	top_level = true
	_title = WorldBuilder.label("Menu (palm toward you)", Vector3(0, 0.035 + 0.045 * ceili(list.size() / 2.0) * 0.5 + 0.02, 0), 0.00045, self, false)
	var rows := ceili(list.size() / 2.0)
	for k in list.size():
		var col := k % 2
		var row := k / 2
		var pos := Vector3((col - 0.5) * 0.145, (rows - 1 - row) * 0.045 - (rows - 1) * 0.0225, 0)
		var e: Array = list[k]
		var b := PanelButton.make(e[0].call(), pos, func(): _press(k), 0.135, 0.00042)
		b.scale = Vector3(1, 0.65, 1)
		add_child(b)
		_buttons.append(b)
	visible = false

func _press(k: int) -> void:
	entries[k][1].call()
	refresh()

func refresh() -> void:
	for k in _buttons.size():
		_buttons[k].set_text(entries[k][0].call())

func _process(delta: float) -> void:
	if hand == null or rig == null:
		return
	var head := rig.head_pos()
	var palm_normal := -hand.global_transform.basis.y.normalized()
	var to_head := (head - hand.global_position).normalized()
	var want := palm_normal.dot(to_head) > 0.55 and hand.held == null
	_open = clampf(_open + (delta * 6.0 if want else -delta * 6.0), 0.0, 1.0)
	visible = _open > 0.05
	if not visible:
		return
	if _open >= 1.0 and want and not has_meta("refreshed"):
		set_meta("refreshed", true)
		refresh()
	if not want:
		remove_meta("refreshed")
	# float just above the open palm, facing your eyes
	# above the hand and a little toward your eyes, so the hand never covers it
	var p := hand.global_position + palm_normal * 0.05 + Vector3(0, 0.2, 0) + to_head * 0.05
	global_position = p
	look_at(head, Vector3.UP, true)
	scale = Vector3.ONE * _open
