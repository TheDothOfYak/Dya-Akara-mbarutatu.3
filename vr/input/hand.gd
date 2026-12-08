class_name Hand
extends Node3D
## One hand, whichever device drives it: an XRController3D in a headset or the
## desktop simulator. Everything else in the game talks to hands only through
## this class, so every action has a controller path and a simulator path.
##
## Actions: "grip", "trigger", "primary" (A / X), "secondary" (B / Y).
## Groups it interacts with:
##   grabbable     on_grab(hand) -> Node3D or null, on_release(hand, velocity)
##   touchable     on_touch(hand)
##   laser_target  on_laser(hand)
##   pinchable     on_pinch(hand) when the trigger closes near the fingertip;
##                 the object follows the hand until the trigger opens

signal pressed(action: String)
signal released(action: String)
signal stick_flick(dir: Vector2)

const MAGNET_DEG := 12.0 # how far off a ready token the laser still snaps onto it

var is_left := false
var buttons := {}
var stick := Vector2.ZERO
var controller: XRController3D = null
var held: Node3D = null
var velocity := Vector3.ZERO
var throw_override := Vector3.ZERO # the simulator may supply a throw
var laser_on := false
var enabled := true
var stick_captured := false
var grip_value := 0.0     # analog squeeze, 0..1
var trigger_value := 0.0
var model: HandModel
var _hist: Array = []     # recent [time, position] for a throw # true while the stick is being used on an object (pouch, coin)

var _last_pos := Vector3.ZERO
var _touching := {}
var _flicked := false
var _laser: MeshInstance3D
var _mesh: MeshInstance3D
var pinched: Node3D = null
var laser_target: Node3D = null # what the laser points at right now
var _fired := false
var _hover_grab: MeshInstance3D   # soft glow on what a squeeze would grab
var _hover_touch: MeshInstance3D  # and on the button or jewel your fingertip is about to press             # the laser already fired during this squeeze

func _ready() -> void:
	add_to_group("hands")
	model = HandModel.new()
	model.build(is_left)
	add_child(model)
	_laser = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.002
	cm.bottom_radius = 0.002
	cm.height = 1.0
	_laser.mesh = cm
	var lm := StandardMaterial3D.new()
	lm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	lm.albedo_color = Color(0.5, 0.9, 1.0)
	_laser.material_override = lm
	_laser.visible = false
	add_child(_laser)
	_last_pos = global_position
	_hover_grab = _glow_ball(Color(0.75, 0.95, 1.0, 0.22))
	_hover_touch = _glow_ball(Color(1.0, 0.95, 0.6, 0.35))

func _glow_ball(col: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 1.0
	sm.height = 2.0
	sm.radial_segments = 16
	sm.rings = 8
	mi.mesh = sm
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = col
	m.no_depth_test = false
	mi.material_override = m
	mi.top_level = true
	mi.visible = false
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	return mi

## What a squeeze of grip would take right now (the same choice _try_grab makes).
func grab_candidate() -> Node3D:
	var best: Node3D = null
	var bd := INF
	for g in get_tree().get_nodes_in_group("grabbable"):
		if not g.is_visible_in_tree():
			continue
		var r: float = g.get("grab_radius") if g.get("grab_radius") != null else 0.1
		var d: float = g.global_position.distance_to(global_position)
		if d < r and d < bd:
			bd = d
			best = g
	return best

func _update_hover() -> void:
	var g: Node3D = null
	if enabled and held == null and pinched == null:
		g = grab_candidate()
	_hover_grab.visible = g != null
	if g != null:
		var r: float = g.get("grab_radius") if g.get("grab_radius") != null else 0.1
		var size := clampf(r * 0.55, 0.035, 0.09)
		_hover_grab.global_transform = Transform3D(Basis().scaled(Vector3.ONE * size), g.global_position)
	# the nearest button, jewel or pin just short of the fingertip
	var t: Node3D = null
	var td := INF
	if enabled and held == null:
		var p := tip()
		for n in get_tree().get_nodes_in_group("touchable"):
			if not n.is_visible_in_tree() or n is TokenCoin:
				continue
			var r2: float = n.get("touch_radius") if n.get("touch_radius") != null else 0.03
			if r2 <= 0.0:
				continue
			var d2: float = n.global_position.distance_to(p)
			if d2 < r2 * 2.2 and d2 < td:
				td = d2
				t = n
	_hover_touch.visible = t != null
	if t != null:
		var r3: float = t.get("touch_radius") if t.get("touch_radius") != null else 0.03
		_hover_touch.global_transform = Transform3D(Basis().scaled(Vector3.ONE * clampf(r3 * 0.45, 0.008, 0.03)), t.global_position)

func is_down(action: String) -> bool:
	return buttons.get(action, false)

## Analog squeeze from the controller (0..1). Buttons still fire on their own clicks.
func set_axis(action: String, v: float) -> void:
	if action == "grip": grip_value = v
	elif action == "trigger": trigger_value = v

func set_button(action: String, down: bool) -> void:
	if buttons.get(action, false) == down:
		return
	buttons[action] = down
	if controller == null:
		# no analog axes (desktop simulator): a press is a full squeeze
		if action == "grip": grip_value = 1.0 if down else 0.0
		elif action == "trigger": trigger_value = 1.0 if down else 0.0
	if not enabled:
		return
	if down:
		pressed.emit(action)
		if action == "grip": _try_grab()
		elif action == "trigger":
			_fired = false
			if held == null and not is_down("grip"): _try_pinch()
		elif action == "primary" and laser_on: _fire_laser()
	else:
		released.emit(action)
		if action == "grip": _release()
		elif action == "trigger" and pinched == null and held == null and not _fired and laser_target != null and is_instance_valid(laser_target):
			# point and let go: the laser fires at what it was on
			_fire_laser()
			_set_target(null)
		elif action == "trigger" and pinched != null:
			if is_instance_valid(pinched) and pinched.has_method("on_unpinch"):
				pinched.on_unpinch(self)
			pinched = null

func set_stick(v: Vector2) -> void:
	stick = v
	if v.length() > 0.7:
		if not _flicked:
			_flicked = true
			var d := Vector2(signf(v.x), 0) if absf(v.x) > absf(v.y) else Vector2(0, signf(v.y))
			stick_flick.emit(d)
	elif v.length() < 0.3:
		_flicked = false

func rumble(amplitude: float, seconds: float) -> void:
	if controller != null:
		controller.trigger_haptic_pulse("haptic", 0.0, clampf(amplitude, 0.0, 1.0), seconds, 0.0)
	Game.haptic_log.append({"left": is_left, "amp": amplitude, "sec": seconds})
	if Game.haptic_log.size() > 64:
		Game.haptic_log.pop_front()

## The tip of the index finger: what touches jewels, buttons and beads.
func tip() -> Vector3:
	if model != null and model.index_tip != null:
		return model.index_tip.global_position
	return global_position - global_transform.basis.z * 0.06

## A point just above the palm, where a held coin rests.
func palm_point() -> Vector3:
	var b := global_transform.basis
	return global_position - b.z * 0.03 + b.y * -0.035

## Throw velocity: the fastest the hand moved in the last tenth of a second, not
## a smoothed average, so a real arm swing counts in full.
func throw_velocity() -> Vector3:
	var best := velocity
	var now := Time.get_ticks_msec() / 1000.0
	for i in range(1, _hist.size()):
		var a: Array = _hist[i - 1]
		var b: Array = _hist[i]
		if now - float(b[0]) > 0.12 or float(b[0]) - float(a[0]) <= 0.0:
			continue
		var v: Vector3 = (b[1] - a[1]) / (float(b[0]) - float(a[0]))
		if v.length() > best.length():
			best = v
	return best

func _physics_process(delta: float) -> void:
	var p := global_position
	if delta > 0.0:
		velocity = velocity.lerp((p - _last_pos) / delta, 0.5)
	_last_pos = p
	var now := Time.get_ticks_msec() / 1000.0
	_hist.append([now, p])
	while _hist.size() > 12:
		_hist.pop_front()
	if model != null:
		model.set_ghost(held is TokenCoin)
		model.set_curl(max(grip_value, 0.85 if held != null else 0.0), trigger_value, 1.0 if (held != null or is_down("primary") or is_down("secondary")) else 0.3)
	if held != null and is_instance_valid(held):
		if held.has_method("held_pose"):
			held.global_transform = held.held_pose(self)
		else:
			held.global_transform = Transform3D(global_transform.basis.orthonormalized(), p - global_transform.basis.z * 0.05)
	elif held != null:
		held = null
	laser_on = enabled and held == null and pinched == null and is_down("trigger")
	_laser.visible = laser_on
	if laser_on:
		var hit := _laser_pick()
		_set_target(hit)
		var length := 30.0
		if hit != null:
			length = global_position.distance_to(hit.get_meta("laser_point", hit.global_position))
		_laser.scale = Vector3(1, length, 1)
		_laser.position = Vector3(0, 0, -length * 0.5) + to_local(tip()) * Vector3(1, 1, 0)
		_laser.rotation = Vector3(PI * 0.5, 0, 0)
	elif laser_target != null:
		_set_target(null)
	if enabled:
		_check_touch()
	_update_hover()

func _try_grab() -> void:
	if held != null or is_down("trigger") and false:
		return
	var best: Node3D = null
	var bd := INF
	for g in get_tree().get_nodes_in_group("grabbable"):
		if not g.is_visible_in_tree():
			continue
		var r: float = g.get("grab_radius") if g.get("grab_radius") != null else 0.1
		var d: float = g.global_position.distance_to(global_position)
		if d < r and d < bd:
			bd = d
			best = g
	if best != null:
		var got = best.on_grab(self)
		if got != null:
			held = got

## Pinch: close the trigger with the fingertip near something small (a ring bead).
func _try_pinch() -> void:
	var p := tip()
	var best: Node3D = null
	var bd := INF
	for g in get_tree().get_nodes_in_group("pinchable"):
		if not g.is_visible_in_tree():
			continue
		var r: float = g.get("pinch_radius") if g.get("pinch_radius") != null else 0.03
		var d: float = g.global_position.distance_to(p)
		if d < r and d < bd:
			bd = d
			best = g
	if best != null and best.on_pinch(self):
		pinched = best
		rumble(0.3, 0.04)

## Let go of whatever the hand holds, as if grip were released (the trigger sends
## a token, and a token drawn from the pouch with the trigger leaves this way).
func drop_held() -> void:
	_release()

func _release() -> void:
	if held == null:
		return
	var h := held
	held = null
	var v := throw_override if throw_override != Vector3.ZERO else throw_velocity()
	throw_override = Vector3.ZERO
	if is_instance_valid(h) and h.has_method("on_release"):
		h.on_release(self, v)

func _set_target(t: Node3D) -> void:
	if t == laser_target:
		return
	if laser_target != null and is_instance_valid(laser_target) and laser_target.has_method("on_laser_hover"):
		laser_target.on_laser_hover(self, false)
	laser_target = t
	if t != null:
		if t.get("magnet") == true:
			rumble(0.45, 0.06) # locked on to a ready token
		else:
			rumble(0.15, 0.02)
		if t.has_method("on_laser_hover"):
			t.on_laser_hover(self, true)

func _laser_pick() -> Node3D:
	var origin := global_position
	var dir := -global_transform.basis.z.normalized()
	var best: Node3D = null
	var ba := deg_to_rad(7.0) # forgiving cone
	# targets with an area (a ring on the ground, a stand's pad) are hit anywhere inside it
	var best_area: Node3D = null
	var bd := INF
	for t in get_tree().get_nodes_in_group("laser_target"):
		if not t.is_visible_in_tree() or not t.has_method("laser_area_hit"):
			continue
		var d: float = t.laser_area_hit(origin, dir)
		if d >= 0.0 and d < bd:
			bd = d
			best_area = t
	for t in get_tree().get_nodes_in_group("laser_target"):
		if not t.is_visible_in_tree():
			continue
		var to: Vector3 = t.global_position - origin
		if to.length() < 0.05:
			continue
		var ang := dir.angle_to(to.normalized())
		if ang < ba:
			ba = ang
			best = t
	# a ready token on the field pulls the laser onto it from a wide cone (magnet)
	if best_area != null and best_area.get("magnet") == true:
		return best_area
	var mag: Node3D = null
	var ma := deg_to_rad(MAGNET_DEG)
	for t in get_tree().get_nodes_in_group("laser_target"):
		if t.get("magnet") != true or not t.is_visible_in_tree():
			continue
		var to2: Vector3 = t.global_position - origin
		var ang2 := dir.angle_to(to2.normalized())
		if ang2 < ma:
			ma = ang2
			mag = t
	if mag != null:
		return mag
	if best_area != null and (best == null or bd < origin.distance_to(best.global_position)):
		return best_area
	return best

func _fire_laser() -> void:
	var t := _laser_pick()
	if t != null:
		_fired = true
		rumble(0.4, 0.05)
		t.on_laser(self)

func _check_touch() -> void:
	var p := tip()
	for t in get_tree().get_nodes_in_group("touchable"):
		if not t.is_visible_in_tree() or t == held:
			_touching.erase(t)
			continue
		var r: float = t.get("touch_radius") if t.get("touch_radius") != null else 0.03
		var inside: bool = t.global_position.distance_to(p) < r
		if inside and not _touching.has(t):
			_touching[t] = true
			t.on_touch(self)
		elif not inside and _touching.has(t):
			_touching.erase(t)
	for k in _touching.keys():
		if not is_instance_valid(k):
			_touching.erase(k)
