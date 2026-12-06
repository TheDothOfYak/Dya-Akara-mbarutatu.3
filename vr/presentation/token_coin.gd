class_name TokenCoin
extends Node3D
## A physical token: a coin you can hold, turn over, rub, throw and set down.
## Its cost and type are readable on its face: a ring of jewels, one per
## resource owed, in the resource's colour and shape. Each jewel shows one of
## three states at a glance:
##   paid       bright, glowing, with a white spark in its heart, standing proud
##   ready      unpaid, and you have that resource now: full colour, gently breathing
##   missing    unpaid, and you have none of it: dark and dull
## Rub a jewel by touching it with a fingertip of your other hand (in your hand,
## on your brace or on the table), or flick the thumbstick toward its resource.

signal grabbed(coin: TokenCoin, hand: Hand)
signal let_go(coin: TokenCoin, hand: Hand, velocity: Vector3)
signal touched(coin: TokenCoin, hand: Hand)
signal lasered(coin: TokenCoin, hand: Hand)
signal flicked(coin: TokenCoin, el: String)
signal woke(coin: TokenCoin, hand: Hand)
signal jewel_rubbed(coin: TokenCoin, el: String, hand: Hand)

const RADIUS := 0.03
const THICK := 0.005
const FLICK_EL := {Vector2(0, 1): "Fti", Vector2(1, 0): "Su", Vector2(0, -1): "Eldi", Vector2(-1, 0): "Ular"}

var tok: Dictionary
var sp: Dictionary
var index := -1
var grab_radius := 0.07
var touch_radius := 0.0 # the coin itself is not rubbed: its jewels are
var holder: Hand = null
var mode := "loose"
var show_cost := true
var jewels: Array = []
var _jewel_root: Node3D
var _beacon: MeshInstance3D = null
var _fly: Dictionary = {}
var _t := 0.0

static func make(token: Dictionary, species: Dictionary, idx := -1, with_cost := true) -> TokenCoin:
	var c := TokenCoin.new()
	c.tok = token
	c.sp = species
	c.index = idx
	c.show_cost = with_cost
	c._build()
	return c

func _build() -> void:
	var el_col := Look.el_color(sp.element)
	var disc := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = RADIUS
	cm.bottom_radius = RADIUS
	cm.height = THICK
	cm.radial_segments = 32
	disc.mesh = cm
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.78, 0.66, 0.4)
	m.metallic = 0.75
	m.roughness = 0.35
	disc.material_override = m
	add_child(disc)
	# a dark enamel face so the writing stands out
	var face := MeshInstance3D.new()
	var fm := CylinderMesh.new()
	fm.top_radius = RADIUS * 0.72
	fm.bottom_radius = RADIUS * 0.72
	fm.height = THICK + 0.0006
	fm.radial_segments = 32
	face.mesh = fm
	var fmat := StandardMaterial3D.new()
	fmat.albedo_color = Color(0.07, 0.07, 0.09)
	fmat.roughness = 0.6
	face.material_override = fmat
	add_child(face)
	var rim := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = RADIUS * 0.72
	tm.outer_radius = RADIUS * 0.78
	tm.rings = 32
	tm.ring_segments = 6
	rim.mesh = tm
	rim.scale.y = 0.4
	rim.position.y = THICK * 0.5
	var rm := StandardMaterial3D.new()
	rm.albedo_color = el_col
	rm.emission_enabled = true
	rm.emission = el_col
	rm.emission_energy_multiplier = 0.4
	rim.material_override = rm
	add_child(rim)
	# generated face: the creature's name, rarity and size (a drop-in face.png replaces it)
	var face_path: String = sp.get("folder", "") + "/face.png"
	if sp.has("folder") and ResourceLoader.exists(face_path):
		var spr := Sprite3D.new()
		spr.texture = load(face_path)
		spr.pixel_size = RADIUS * 1.4 / max(1, spr.texture.get_width())
		spr.rotation.x = -PI / 2
		spr.position.y = THICK * 0.5 + 0.0008
		add_child(spr)
	else:
		var nm: String = tok.get("name", sp.name)
		var l := Label3D.new()
		l.text = nm
		l.font_size = 72
		l.outline_size = 14
		l.outline_modulate = Color(0, 0, 0)
		l.pixel_size = clampf(0.042 / max(1.0, nm.length() * 72.0 * 0.56), 0.00004, 0.00012)
		l.width = 1000
		l.autowrap_mode = TextServer.AUTOWRAP_OFF
		l.rotation.x = -PI / 2
		l.position = Vector3(0, THICK * 0.5 + 0.0009, -0.003)
		l.double_sided = false
		l.no_depth_test = false
		add_child(l)
		var l2 := Label3D.new()
		l2.text = "%s · %s" % [DyaEconomy.RARITIES[tok.rarity], DyaEconomy.SIZES[tok.size_idx]]
		l2.font_size = 48
		l2.outline_size = 10
		l2.outline_modulate = Color(0, 0, 0)
		l2.modulate = el_col.lightened(0.3)
		l2.pixel_size = 0.00007
		l2.rotation.x = -PI / 2
		l2.position = Vector3(0, THICK * 0.5 + 0.0009, 0.0085)
		l2.double_sided = false
		add_child(l2)
	_jewel_root = Node3D.new()
	add_child(_jewel_root)
	add_to_group("grabbable")
	if show_cost:
		set_cost(tok.cost, {"Fti": 0, "Su": 0, "Eldi": 0, "Ular": 0}, 0, 0)

## Rebuild the jewels: one per resource owed; `extra` are the any-resource jewels after defeats.
## `have` is how much of each resource you hold now (marks unpaid jewels ready or missing).
func set_cost(cost: Dictionary, paid: Dictionary, extra: int, extra_paid: int, have: Dictionary = {}) -> void:
	for j in jewels:
		j.queue_free()
	jewels.clear()
	var list := []
	var left := have.duplicate()
	for el in DyaEconomy.ELS:
		for k in int(cost[el]):
			var is_paid: bool = k < int(paid[el])
			var st := "paid" if is_paid else "missing"
			if not is_paid and int(left.get(el, 0)) > 0:
				st = "ready"
				left[el] = int(left[el]) - 1
			list.append([el, st])
	var any := 0
	for el in DyaEconomy.ELS:
		any += int(left.get(el, 0))
	for k in extra:
		var st2 := "paid" if k < extra_paid else ("ready" if any > 0 else "missing")
		list.append(["", st2])
	var n := list.size()
	var ring_r := RADIUS + 0.0035
	for i in n:
		var a: float = TAU * i / max(1, n) - PI / 2
		var j := Jewel.new()
		j.coin = self
		j.el = list[i][0]
		j.state = list[i][1]
		j.position = Vector3(cos(a) * ring_r, THICK * 0.5 + 0.0015, sin(a) * ring_r)
		_jewel_root.add_child(j)
		jewels.append(j)

func count_state(st: String) -> int:
	var n := 0
	for j in jewels:
		if j.state == st:
			n += 1
	return n

## Where the coin sits while held: just above the palm, face turned to your eyes,
## so the name and every jewel can be read without twisting your wrist.
func held_pose(hand: Hand) -> Transform3D:
	var p := hand.palm_point()
	var head := Game.rig.head_pos() if Game.rig != null else p + Vector3(0, 0.3, 0.4)
	var up := (head - p).normalized()
	var fwd := -hand.global_transform.basis.z
	var right := fwd.cross(up)
	if right.length() < 0.01:
		right = hand.global_transform.basis.x
	right = right.normalized()
	var z := right.cross(up).normalized()
	return Transform3D(Basis(right, up, -z), p)

func on_grab(hand: Hand):
	if mode == "flying":
		return null
	holder = hand
	hand.stick_captured = true
	if not hand.stick_flick.is_connected(_on_flick):
		hand.stick_flick.connect(_on_flick)
	if not hand.pressed.is_connected(_on_press):
		hand.pressed.connect(_on_press)
	set_beacon(false)
	mode = "hand"
	grabbed.emit(self, hand)
	return self

func on_release(hand: Hand, velocity: Vector3) -> void:
	_unhook(hand)
	holder = null
	mode = "loose"
	let_go.emit(self, hand, velocity)

func _unhook(hand: Hand) -> void:
	hand.stick_captured = false
	if hand.stick_flick.is_connected(_on_flick):
		hand.stick_flick.disconnect(_on_flick)
	if hand.pressed.is_connected(_on_press):
		hand.pressed.disconnect(_on_press)

func _exit_tree() -> void:
	if not is_queued_for_deletion():
		return # only moving to another parent
	if holder != null and is_instance_valid(holder):
		_unhook(holder)
		if holder.held == self:
			holder.held = null

func _on_flick(dir: Vector2) -> void:
	if FLICK_EL.has(dir):
		flicked.emit(self, FLICK_EL[dir])

func _on_press(action: String) -> void:
	if action == "primary" and holder != null:
		woke.emit(self, holder)

func on_touch(hand: Hand) -> void:
	if hand != holder:
		touched.emit(self, hand)

func on_laser(hand: Hand) -> void:
	lasered.emit(self, hand)

## A light pillar over a coin lying on a big field, so it can be seen and pointed at.
func set_beacon(on: bool, height := 0.3) -> void:
	if on and _beacon == null:
		_beacon = MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.004
		cm.bottom_radius = 0.004
		cm.height = 1.0
		_beacon.mesh = cm
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = Color(1, 0.9, 0.5, 0.5)
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_beacon.material_override = m
		add_child(_beacon)
	if _beacon != null:
		_beacon.visible = on
		_beacon.scale = Vector3(max(1.0, height * 2.0), height, max(1.0, height * 2.0))
		_beacon.position.y = height * 0.5
	if on: add_to_group("laser_target")
	elif is_in_group("laser_target"): remove_from_group("laser_target")

## Fly along an arc to `target` (world), then call `done`.
func fly_to(target: Vector3, seconds: float, arc: float, done: Callable = Callable()) -> void:
	mode = "flying"
	_fly = {"from": global_position, "to": target, "t": 0.0, "dur": max(0.05, seconds), "arc": arc, "done": done}

func _process(delta: float) -> void:
	_t += delta
	if _fly.is_empty():
		return
	_fly.t += delta / _fly.dur
	var t: float = min(1.0, _fly.t)
	var p: Vector3 = _fly.from.lerp(_fly.to, t)
	p.y += sin(t * PI) * _fly.arc
	global_position = p
	rotate_object_local(Vector3.RIGHT, delta * 18.0)
	if t >= 1.0:
		var done: Callable = _fly.done
		_fly = {}
		mode = "loose"
		global_rotation = Vector3.ZERO
		if done.is_valid():
			done.call()

class Jewel:
	extends Node3D
	## One jewel on a coin's rim. Touch it with a fingertip of the hand that is not holding the coin to rub it.
	var coin: TokenCoin
	var el := ""
	var state := "missing"
	var touch_radius := 0.011
	var _mi: MeshInstance3D
	var _mat: StandardMaterial3D
	var _spark: MeshInstance3D = null

	func _ready() -> void:
		_mi = MeshInstance3D.new()
		_mi.mesh = Look.el_mesh(el if el != "" else "Su")
		var col := Look.el_color(el) if el != "" else Color(0.92, 0.92, 0.95)
		_mat = StandardMaterial3D.new()
		_mat.roughness = 0.2
		_mat.metallic = 0.1
		match state:
			"paid":
				_mat.albedo_color = col.lightened(0.25)
				_mat.emission_enabled = true
				_mat.emission = col
				_mat.emission_energy_multiplier = 2.6
				_mi.scale = Vector3.ONE * 0.0078
				_mi.position.y = 0.0018
				_spark = MeshInstance3D.new()
				var sm := SphereMesh.new()
				sm.radius = 0.0016
				sm.height = 0.0032
				sm.radial_segments = 8
				sm.rings = 4
				_spark.mesh = sm
				_spark.material_override = Art.glow(Color(1, 1, 1), 4.0)
				_spark.position.y = 0.0062
				add_child(_spark)
			"ready":
				_mat.albedo_color = col
				_mat.emission_enabled = true
				_mat.emission = col
				_mat.emission_energy_multiplier = 0.5
				_mi.scale = Vector3.ONE * 0.0068
			_:
				_mat.albedo_color = col.darkened(0.78)
				_mat.roughness = 0.9
				_mi.scale = Vector3.ONE * 0.0062
		_mi.material_override = _mat
		add_child(_mi)
		add_to_group("touchable")

	func _process(_delta: float) -> void:
		if state == "ready":
			_mat.emission_energy_multiplier = 0.35 + 0.35 * (0.5 + 0.5 * sin(Time.get_ticks_msec() * 0.004 + position.x * 300.0))

	func on_touch(hand: Hand) -> void:
		if coin == null or hand == coin.holder or state == "paid":
			return
		coin.jewel_rubbed.emit(coin, el, hand)
