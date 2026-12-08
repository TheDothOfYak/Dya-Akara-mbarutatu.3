class_name MiniMap
extends Node3D
## A little live map of the battlefield on a pedestal behind you. Turn round to
## use it: your horde is the end nearest you, laid out just as you see the field
## when you face it. Let go of a token over the map to send it to that spot on the
## field. Tokens lying on the field show as pins: touch a pin with a fingertip
## (or point at it and let go of the trigger) to bring that token to life.

const WIDTH := 1.0          # metres across the long side
const DROP_HEIGHT := 0.25   # a token let go of this close above the map lands on it

var scene                   # the match scene
var arena: ArenaView
var _pins := {}             # pouch index -> MapPin
var _preview: MeshInstance3D
var _top_y := 0.0
var _dots := {}             # creature id -> MeshInstance3D
var _dot_mats := []

func build(match_scene, team: int, top: Vector3, toward_field: Vector3) -> void:
	scene = match_scene
	_top_y = top.y
	global_position = Vector3.ZERO
	# pedestal and a dark slab under the map
	var stone := WorldBuilder.box(Vector3(0.18, top.y - match_scene.rig.global_position.y - 0.03, 0.18), Vector3(top.x, (top.y + match_scene.rig.global_position.y) * 0.5, top.z), Color(0.45, 0.42, 0.4), self)
	stone.rotation.y = atan2(-toward_field.z, toward_field.x)
	var slab := WorldBuilder.box(Vector3(WIDTH * 1.08, 0.025, WIDTH * MatchSim.H / MatchSim.W * 1.1), top - Vector3(0, 0.014, 0), Color(0.12, 0.13, 0.17), self)
	slab.rotation.y = atan2(-toward_field.z, toward_field.x)
	arena = ArenaView.new()
	arena.bare = true
	arena.no_creatures = true
	add_child(arena)
	# your horde nearest you as you face the map: the map's "forward" is away from the field
	var fwd := -toward_field if team == 0 else toward_field
	arena.setup(match_scene.sim, top, fwd, WIDTH / MatchSim.W, Vector2(MatchSim.W * 0.5, MatchSim.H * 0.5), "")
	arena.player_team = team
	arena.show_edge()
	var title := WorldBuilder.label("MAP  ·  let go of a token over it to send it there  ·  touch a pin to wake it", top + Vector3(0, 0.28, 0), 0.0009, self)
	title.modulate = Color(0.85, 0.92, 1.0)
	for t in 2:
		var dm := StandardMaterial3D.new()
		dm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		dm.albedo_color = Color(1.0, 0.8, 0.3) if t == 0 else Color(1.0, 0.35, 0.3)
		_dot_mats.append(dm)
		# each horde: a ring in its colour
		var hr := MeshInstance3D.new()
		var htm := TorusMesh.new()
		htm.inner_radius = 0.9
		htm.outer_radius = 1.0
		htm.rings = 32
		htm.ring_segments = 4
		hr.mesh = htm
		hr.material_override = dm
		add_child(hr)
		var hp: Vector2 = MatchSim.HOARDS[t]
		hr.global_position = arena.to_world(hp.x, hp.y) + Vector3(0, 0.003, 0)
		hr.scale = Vector3.ONE * MatchSim.HOARD_R * WIDTH / MatchSim.W
	_preview = MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.8
	tm.outer_radius = 1.0
	tm.rings = 24
	tm.ring_segments = 4
	_preview.mesh = tm
	_preview.material_override = Art.glow(Color(1.0, 0.85, 0.4), 2.0)
	_preview.scale = Vector3.ONE * 0.02
	_preview.visible = false
	add_child(_preview)

## The field spot under a point, or null if the point is not over (and close above) the map.
func drop_point(world: Vector3):
	if arena == null:
		return null
	if world.y < _top_y - 0.05 or world.y > _top_y + DROP_HEIGHT:
		return null
	var p := arena.to_sim(world)
	if p.x < -20.0 or p.x > MatchSim.W + 20.0 or p.y < -20.0 or p.y > MatchSim.H + 20.0:
		return null
	return Vector2(clampf(p.x, 0.0, MatchSim.W), clampf(p.y, 0.0, MatchSim.H))

func _process(_delta: float) -> void:
	if scene == null or scene.sim == null:
		return
	# a token held over the map: a ring shows where it would land (as far as it can be thrown)
	_preview.visible = false
	for h in [scene.rig.left, scene.rig.right]:
		if h.held is TokenCoin:
			var dp = drop_point(h.held.global_position)
			if dp != null:
				var team: int = max(scene.me, 0)
				var cp: Vector2 = scene.sim.clamp_throw(team, h.held.sp, dp.x, dp.y)
				_preview.global_position = arena.to_world(cp.x, cp.y) + Vector3(0, 0.004, 0)
				_preview.visible = true
	# every creature as a dot in its side's colour (bigger creatures, bigger dots; flyers ride higher)
	var alive := {}
	for c in scene.sim.creatures:
		if c.dead or c.removed:
			continue
		alive[c.id] = true
		var d: MeshInstance3D = _dots.get(c.id)
		if d == null:
			d = MeshInstance3D.new()
			var sm := SphereMesh.new()
			sm.radius = 1.0
			sm.height = 2.0
			sm.radial_segments = 10
			sm.rings = 5
			d.mesh = sm
			d.material_override = _dot_mats[clampi(c.team, 0, 1)]
			add_child(d)
			if c.flyer:
				var wing := MeshInstance3D.new()
				var tm := TorusMesh.new()
				tm.inner_radius = 1.4
				tm.outer_radius = 1.8
				tm.rings = 12
				tm.ring_segments = 3
				wing.mesh = tm
				var wm := StandardMaterial3D.new()
				wm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
				wm.albedo_color = Color(1, 1, 1)
				wing.material_override = wm
				d.add_child(wing)
			_dots[c.id] = d
		var r := clampf(c.radius * WIDTH / MatchSim.W, 0.005, 0.03)
		d.scale = Vector3.ONE * r
		d.global_position = arena.to_world(c.x, c.y) + Vector3(0, r + (0.03 if c.flyer and c.z > c.radius else 0.0), 0)
	for id in _dots.keys():
		if not alive.has(id):
			_dots[id].queue_free()
			_dots.erase(id)
	# pins for your tokens lying on the field
	var seen := {}
	for i in scene.coins.keys():
		if scene.where.get(i) != "field":
			continue
		var c = scene.coins[i]
		if not is_instance_valid(c) or not c.visible:
			continue
		seen[i] = true
		var pin: MapPin = _pins.get(i)
		if pin == null:
			pin = MapPin.new()
			pin.scene = scene
			pin.index = i
			add_child(pin)
			_pins[i] = pin
		var e: Dictionary = scene.sim.teams[max(scene.me, 0)].pouch[i]
		pin.global_position = arena.to_world(e.x, e.y) + Vector3(0, 0.065, 0) # the pin's head
		pin.set_ready(scene.sim.entry_paid(e))
	for i in _pins.keys():
		if not seen.has(i):
			_pins[i].queue_free()
			_pins.erase(i)

class MapPin:
	extends Node3D
	## A pin on the map for a token lying on the field. Touch it to wake that token.
	var scene
	var index := -1
	var touch_radius := 0.035
	var _mat: StandardMaterial3D
	var _ready_now := false

	func _ready() -> void:
		_mat = StandardMaterial3D.new()
		_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		var stick := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.0025
		cm.bottom_radius = 0.0025
		cm.height = 0.06
		stick.mesh = cm
		stick.position.y = -0.035
		stick.material_override = _mat
		add_child(stick)
		var head := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.011
		sm.height = 0.022
		head.mesh = sm
		head.position.y = 0.0
		head.material_override = _mat
		add_child(head)
		add_to_group("touchable")
		add_to_group("laser_target")
		set_ready(false)

	func set_ready(on: bool) -> void:
		_ready_now = on
		_mat.albedo_color = Color(1.0, 0.82, 0.3) if on else Color(0.6, 0.7, 0.85)

	func on_touch(hand) -> void:
		_wake(hand)

	func on_laser(hand) -> void:
		_wake(hand)

	func _wake(hand) -> void:
		if scene == null or scene.where.get(index) != "field":
			return
		if hand != null:
			hand.rumble(0.4, 0.05)
		scene._send({"type": "spawn", "i": index})
