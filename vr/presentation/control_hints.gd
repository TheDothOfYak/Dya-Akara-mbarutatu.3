class_name ControlHints
extends Node3D
## Small labels over each hand saying what its buttons do right now: in the pouch,
## holding a token, holding the spyglass or empty-handed. They retire themselves
## after you have used the controls a while (turn them back on in the wrist menu).

const RETIRE_AFTER := 60 # presses
var rig: XRRig
var scene
var _labels := {}

func setup(r: XRRig, match_scene) -> void:
	rig = r
	scene = match_scene
	for h in [r.left, r.right]:
		var l := Label3D.new()
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		l.no_depth_test = true
		l.render_priority = 8
		l.font_size = 40
		l.outline_size = 8
		l.outline_modulate = Color(0, 0, 0, 0.85)
		l.pixel_size = 0.00036
		l.modulate = Color(0.85, 0.95, 1.0, 0.9)
		l.top_level = true
		add_child(l)
		_labels[h] = l
		h.pressed.connect(func(_a): _count())

func _count() -> void:
	var n: int = int(Game.settings.get("hint_presses", 0)) + 1
	Game.settings["hint_presses"] = n
	if n == RETIRE_AFTER:
		Game.settings["hints"] = false
		Game.save_settings()

func text_for(h: Hand) -> String:
	if h.held is TokenCoin:
		var e: Dictionary = scene.sim.teams[max(scene.me, 0)].pouch[h.held.index]
		if scene.sim.entry_paid(e):
			return "Point at the field (or over the map)\nand let go of grip to place"
		return "A / X: pay all you can\ntrigger: aim anyway"
	if h.held is Spyglass:
		return "raise to your eye\nstick up/down: zoom"
	if h.held != null:
		return "let go of grip to drop"
	if scene.pouch != null and scene.pouch.hand_in(h):
		return "grip: take a token\nstick: browse  (up/down: affordable)\nB / Y: tip all onto the table"
	# empty-handed: one short line per hand, not the same text twice
	if h == rig.left:
		return "grip: grab\npalm toward you: menu"
	return "grip: grab\ntrigger: point, let go to use"

func _process(_delta: float) -> void:
	var on: bool = Game.settings.get("hints", true) and scene != null and scene.sim != null and not (scene.wrist_menu != null and scene.wrist_menu.visible)
	for h in _labels.keys():
		var l: Label3D = _labels[h]
		l.visible = on
		if not on:
			continue
		l.text = text_for(h)
		l.global_position = h.global_position + Vector3(0, 0.09, 0)
