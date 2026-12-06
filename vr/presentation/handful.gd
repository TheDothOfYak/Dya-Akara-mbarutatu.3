class_name Handful
extends Node3D
## A handful of tokens pulled from the pouch with grip and trigger together:
## up to three coins fanned in the hand so all their faces show.

signal released(handful: Handful, hand: Hand, velocity: Vector3)
var coins: Array = []
var holder: Hand = null

func add(coin: TokenCoin) -> void:
	coins.append(coin)
	if coin.get_parent() != null:
		coin.get_parent().remove_child(coin)
	add_child(coin)
	coin.mode = "handful"
	_fan()

func remove(coin: TokenCoin) -> void:
	coins.erase(coin)
	_fan()

func _fan() -> void:
	var n := coins.size()
	for k in n:
		var c: TokenCoin = coins[k]
		var off := (k - (n - 1) * 0.5)
		c.position = Vector3(off * TokenCoin.RADIUS * 1.6, k * 0.003, -abs(off) * 0.01)
		c.rotation = Vector3(0, 0, -off * 0.15)

func held_pose(hand: Hand) -> Transform3D:
	if coins.is_empty():
		return hand.global_transform
	return coins[0].held_pose(hand) if false else _pose(hand)

func _pose(hand: Hand) -> Transform3D:
	var p := hand.palm_point()
	var head := Game.rig.head_pos() if Game.rig != null else p + Vector3(0, 0.3, 0.4)
	var up := (head - p).normalized()
	var fwd := -hand.global_transform.basis.z
	var right := fwd.cross(up)
	if right.length() < 0.01:
		right = hand.global_transform.basis.x
	right = right.normalized()
	return Transform3D(Basis(right, up, -right.cross(up).normalized()), p)

func on_release(hand: Hand, velocity: Vector3) -> void:
	holder = null
	released.emit(self, hand, velocity)
