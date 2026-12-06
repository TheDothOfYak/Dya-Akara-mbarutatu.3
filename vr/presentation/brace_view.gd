class_name BraceView
extends Node3D
## The Dya'Akara brace: worn on the forearm opposite the pouch. Tokens sit on it
## face up, the way they sit on the table, ready to grab, and you can rub their
## jewels with your other hand while they stay on your arm.

const SLOTS := 5
var slots: Array = []      # slot index -> TokenCoin or null
var hand: Hand

func attach(h: Hand) -> void:
	hand = h
	h.add_child(self)
	# along the top of the forearm, behind the wrist (the forearm runs toward +Z)
	position = Vector3(0, 0.032, 0.115)
	var leather := StandardMaterial3D.new()
	leather.albedo_color = Color(0.36, 0.24, 0.15)
	leather.roughness = 0.8
	var band := MeshInstance3D.new()
	var bm := CylinderMesh.new()
	bm.top_radius = 0.041
	bm.bottom_radius = 0.037
	bm.height = 0.24
	bm.radial_segments = 16
	band.mesh = bm
	band.rotation.x = PI / 2
	band.position = Vector3(0, -0.032, 0.03)
	band.material_override = leather
	add_child(band)
	var brass := StandardMaterial3D.new()
	brass.albedo_color = Color(0.78, 0.62, 0.32)
	brass.metallic = 0.8
	brass.roughness = 0.35
	for i in SLOTS:
		var cup := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = TokenCoin.RADIUS + 0.003
		cm.bottom_radius = TokenCoin.RADIUS + 0.001
		cm.height = 0.004
		cm.radial_segments = 20
		cup.mesh = cm
		cup.material_override = brass
		cup.position = slot_pos(i) - Vector3(0, 0.004, 0)
		add_child(cup)
		slots.append(null)

func slot_pos(i: int) -> Vector3:
	# staggered so all five fit on a forearm
	return Vector3(0.012 * (1 if i % 2 == 0 else -1), 0.0, -0.065 + i * 0.045)

func free_slot_near(world: Vector3, reach := 0.12) -> int:
	var best := -1
	var bd := reach
	for i in SLOTS:
		if slots[i] != null:
			continue
		var d := to_global(slot_pos(i)).distance_to(world)
		if d < bd:
			bd = d
			best = i
	return best

func first_free() -> int:
	for i in SLOTS:
		if slots[i] == null:
			return i
	return -1

func place(coin: TokenCoin, slot: int) -> void:
	slots[slot] = coin
	var xf := coin.global_transform
	if coin.get_parent() != null:
		coin.get_parent().remove_child(coin)
	add_child(coin)
	coin.global_transform = xf
	coin.position = slot_pos(slot)
	coin.rotation = Vector3(0, PI, 0) # face up, read from the wrist
	coin.mode = "brace"

func take(coin: TokenCoin) -> void:
	for i in SLOTS:
		if slots[i] == coin:
			slots[i] = null
