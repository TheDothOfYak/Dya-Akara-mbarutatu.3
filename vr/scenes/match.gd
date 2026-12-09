extends Node3D
## The match, played with your hands.
##
## Setup: turn the rings on your horde token to vote, then tap it against your
## opponent's token to link. The terrain hologram, both hordes, the ground-edge
## outline and the Relics appear.
## Play: rummage in the pouch on your hip, rub a token's jewels to pay in
## pieces, throw the coin onto the field, then hold grip + trigger for the
## laser, point at the coin and press A to bring the creature to life.
##
## Game.match_request (all optional):
##   seed, terrain, opponent {name, pouch, ai_skill, votes}, pouch (your tokens),
##   tournament {votes, terrain}, wager {...}, return_to (scene path), auto_link

const MATCH_SCENE := "res://scenes/match.tscn"

var req: Dictionary
var rig: XRRig
var sim: MatchSim = null
var arena: ArenaView = null
var pouch: PouchView
var phase := "setup"
var my_token: HordeToken
var their_token: HordeToken
var opponent_fig: Node3D
var hint: Label3D
var table: Node3D
var coins := {}        # pouch index -> TokenCoin (your tokens that are out of the pouch)
var enemy_coins := {}  # pouch index -> Node3D
var where := {}        # pouch index -> "pouch" | "hand" | "table" | "flying" | "field" | "alive"
var table_slots := {}
var result_panel: Node3D = null
var votes := {}
var my_pouch: Array
var bot = null
var brace: BraceView = null
var backdrop: Node3D = null
var podium_h := 0.0
var aim_marks := {}    # hand -> [marker, line]
var test_both := false # free play: you control both sides and switch between them
var side_state := {}   # team -> saved coins, where, table slots, pouch contents
var stands := []       # team -> [world position, yaw]
var tables := []
var side_label: Label3D
var minimap: MiniMap = null
var spyglass: Spyglass = null
var wrist_menu: WristMenu = null
var alerts: Alerts = null
var hints: ControlHints = null
var assist: PlayAssist = null # throwing, waking and stand hopping made easy
var creature_card: Label3D = null
var orig_req := {}
var sim_speed := 1.0
var sim_paused := false
var free_tokens := false
const SPEEDS := [0.25, 0.5, 1.0, 2.0]
var stand_list := []   # every stand: {pos (top centre), face, pad}
var cur_stand := -1
var me := 0            # which side you are (1 when you joined a friend's town; -1 when watching from the stands)
var net: NetSession = null

func _ready() -> void:
	orig_req = Game.match_request.duplicate(true)
	req = Game.match_request.duplicate()
	if not req.has("seed"):
		req["seed"] = int(Game.args.get("seed", str(randi() % 1000000 + 1)))
	test_both = req.get("test_both", false) or Game.args.has("test_both")
	if test_both:
		req["pouch"] = Starter.test_pouch(0, int(req.seed))
		req["opponent"] = {"name": "Red side", "pouch": Starter.test_pouch(1, int(req.seed)), "ai_skill": 0.0, "votes": {}}
		if not req.has("start_resources"):
			req["start_resources"] = int(Game.args.get("start_resources", "60"))
	if not req.has("pouch"):
		req["pouch"] = Starter.make_pouch(int(req.seed) * 7 + 1, 12)
	if not req.has("opponent"):
		req["opponent"] = {"name": "Practice opponent", "pouch": Starter.make_pouch(int(req.seed) * 7 + 2, 12), "ai_skill": 0.6, "votes": {}}
	my_pouch = req.pouch
	Art.light_scene(self, "day")
	backdrop = Art.backdrop(self, int(req.seed) % 97, 200.0, -0.02, true, 30)
	rig = XRRig.new()
	add_child(rig)
	rig.place(Vector3.ZERO, 0.0)
	Game.sfx.music("match")
	if req.get("net", false) and Game.net != null and Game.net.sim != null:
		net = Game.net
	_build_setup()
	if Game.args.has("fort_view"):
		var fv = load("res://tools/fort_view.gd").new()
		fv.scene = self
		add_child(fv)
	elif Game.args.has("hands_test"):
		var ht = load("res://tools/hands_test.gd").new()
		ht.scene = self
		add_child(ht)
	elif Game.args.has("desktop_test"):
		var dt = load("res://tools/desktop_test.gd").new()
		dt.scene = self
		add_child(dt)
	elif Game.args.has("vr_walkthrough"):
		var vw = load("res://tools/vr_walkthrough.gd").new()
		vw.scene = self
		add_child(vw)
	elif Game.args.has("hand_look"):
		var hl = load("res://tools/hand_look.gd").new()
		hl.scene = self
		add_child(hl)
	elif Game.args.has("token_look"):
		var tl = load("res://tools/token_look.gd").new()
		tl.scene = self
		add_child(tl)
	elif Game.args.has("assist_test"):
		var at = load("res://tools/assist_test.gd").new()
		at.scene = self
		add_child(at)
	elif Game.args.has("helpers_test"):
		var ht2 = load("res://tools/helpers_test.gd").new()
		ht2.scene = self
		add_child(ht2)
	elif Game.args.has("ease_test"):
		var et = load("res://tools/ease_test.gd").new()
		et.scene = self
		add_child(et)
	elif Game.args.has("autoplay"):
		bot = load("res://tools/match_bot.gd").new()
		bot.scene = self
		add_child(bot)
	LookBot.maybe(self, rig)
	Shots.maybe(self)

# ---------------------------------------------------------------- setup

func _build_setup() -> void:
	var f := rig.head_forward()
	var right := f.cross(Vector3.UP)
	var base := Vector3(0, rig.global_position.y, 0)
	# the opponent stands facing you, holding their horde token out
	opponent_fig = Node3D.new()
	opponent_fig.position = base + f * 1.5
	add_child(opponent_fig)
	WorldBuilder.cyl(0.2, 1.3, Vector3(0, 0.65, 0), Color(0.5, 0.35, 0.3), opponent_fig)
	WorldBuilder.ball(0.13, Vector3(0, 1.48, 0), Color(0.8, 0.65, 0.5), opponent_fig)
	WorldBuilder.label(str(req.opponent.name), Vector3(0, 2.15, 0), 0.003, opponent_fig)
	their_token = HordeToken.new()
	their_token.color = Color(0.7, 0.36, 0.36)
	add_child(their_token)
	their_token.global_position = base + f * 0.95 + Vector3(0, 1.15, 0)
	their_token.locked = true
	their_token.remove_from_group("grabbable")
	their_token.set_votes(req.opponent.get("votes", {}))
	my_token = HordeToken.new()
	add_child(my_token)
	my_token.global_position = base + f * 0.45 + right * 0.12 + Vector3(0, 1.05, 0)
	if req.has("tournament"):
		# a tournament sets the scale and settings; this replaces the vote
		my_token.set_votes(req.tournament.get("votes", {}))
		their_token.set_votes(req.tournament.get("votes", {}))
		my_token.locked = true
	hint = WorldBuilder.label("", base + f * 1.0 + Vector3(0, 1.72, 0), 0.0009, self)
	if rig.sim != null:
		hint.text = "Point at a ring's bead (hold both mouse buttons, aim, press F) to turn it.\nPoint at \"Link hordes\" and press F to start."
	else:
		hint.text = "Vote: put a fingertip on a ring's bead, squeeze the trigger and drag it round.\nThen tap your token against theirs, or point at Link hordes and let go of the trigger."
	# a fallback that works with a laser or a touch, in a headset or on a desktop
	var link_btn := PanelButton.make("Link hordes", (my_token.global_position + their_token.global_position) * 0.5 + Vector3(0, 0.16, 0), func(): if phase == "setup": _link(), 0.2, 0.001)
	link_btn.rotation.y = atan2(f.x, f.z) + PI
	link_btn.name = "LinkButton"
	add_child(link_btn)
	if req.has("wager"):
		hint.text += "\nWager: " + str(req.wager.get("text", ""))

func _physics_process(_delta: float) -> void:
	if phase == "setup":
		if net != null:
			_link()
			return
		if my_token.global_position.distance_to(their_token.global_position) < 0.1 or req.get("auto_link", false):
			_link()

func _link() -> void:
	phase = "linking"
	var mine: Dictionary = my_token.votes()
	if Game.args.has("scale_idx"):
		mine["scale"] = int(Game.args.scale_idx)
	# in free play both sides are you, so your rings decide everything
	votes = DyaEconomy.combine_votes(mine, mine if test_both else their_token.votes())
	Game.sfx.play("link", my_token.global_position, true)
	rig.left.rumble(0.6, 0.25)
	rig.right.rumble(0.6, 0.25)
	for h in [rig.left, rig.right]:
		if h.held == my_token:
			h.held = null
	var terrain: String = req.get("tournament", {}).get("terrain", req.get("terrain", "plains"))
	var cfg := {"seed": int(req.seed), "terrain": terrain,
		"settings": {"pulse_interval": votes.pulse_interval, "pulse_amount": votes.pulse_amount,
			"chaos_interval": votes.chaos_interval, "chaos_amount": votes.chaos_amount, "scale": votes.scale},
		"free_play": test_both,
		"teams": [
			{"name": "Gold side" if test_both else "You", "controller": "human", "pouch": my_pouch, "start_resources": int(req.get("start_resources", Game.args.get("start_resources", "0")))},
			{"name": req.opponent.name, "controller": "human" if test_both else "ai", "ai_skill": req.opponent.get("ai_skill", 0.6),
				"ai_warmup": req.opponent.get("ai_warmup", 20.0), "pouch": req.opponent.pouch,
				"start_resources": int(req.get("start_resources", Game.args.get("start_resources", "0")))}]}
	if net != null:
		# a friend's match: the host already settled the votes; every machine runs the same simulation
		sim = net.sim
		me = net.my_team
		votes = {"scale": sim.settings.scale}
		terrain = sim.cfg.get("terrain", "plains")
		if me >= 0:
			my_pouch = []
			for e in sim.teams[me].pouch:
				my_pouch.append(e.tok)
	else:
		sim = MatchSim.new(cfg, SpeciesDB.all())
	# The magic settles the field around the fixed horde spots: yours lands just in front of you.
	var f := rig.head_forward()
	var scale: float = votes.scale
	var small := MatchSim.W * scale <= 5.0
	# on big fields you stand on a raised podium behind your horde, to see over everything
	podium_h = clampf(scale * 70.0, 0.0, 8.0) if scale >= 0.029 else 0.0
	var floor_h := rig.global_position.y + (0.78 if small else -podium_h)
	var head := rig.head_pos()
	var origin := Vector3(head.x, floor_h, head.z) + f * (0.5 if small else 1.2 + podium_h * 2.4)
	if backdrop != null:
		backdrop.position.y = floor_h - 0.02
	arena = ArenaView.new()
	add_child(arena)
	if me < 0:
		# spectators sit in the stands: they cannot fly, walk onto the field or react
		arena.setup(sim, origin + f * (MatchSim.H * scale * 0.5 + 2.0), f.cross(Vector3.UP), scale, Vector2(MatchSim.W * 0.5, MatchSim.H * 0.5), terrain)
		rig.move_enabled = false
		rig.left.enabled = false
		rig.right.enabled = false
		hint.text = "You are watching from the stands."
		my_token.visible = false
		their_token.visible = false
		opponent_fig.visible = false
		phase = "play"
		return
	arena.player_team = me
	arena.setup(sim, origin, f if me == 0 else -f, scale, MatchSim.HOARDS[me], terrain)
	arena.show_edge()
	if small:
		# a plain stand under a table-sized field
		var c := arena.to_world(MatchSim.W * 0.5, MatchSim.H * 0.5)
		var stand := WorldBuilder.box(Vector3(MatchSim.W * scale * 1.1, 0.04, MatchSim.H * scale * 1.15), c - Vector3(0, 0.03, 0), Color(0.35, 0.27, 0.2), self)
		stand.rotation.y = atan2(-f.z, f.x)
		WorldBuilder.cyl(0.05, floor_h - rig.global_position.y, Vector3(c.x, rig.global_position.y + (floor_h - rig.global_position.y) * 0.5, c.z), Color(0.3, 0.23, 0.17), self)
	my_token.visible = false
	their_token.visible = false
	my_token.remove_from_group("grabbable")
	if has_node("LinkButton"):
		get_node("LinkButton").queue_free()
	for b in my_token.beads + their_token.beads:
		b.remove_from_group("laser_target")
		b.remove_from_group("touchable")
	opponent_fig.global_position = arena.to_world(MatchSim.HOARDS[1 - me].x + (90.0 if me == 0 else -90.0), MatchSim.HOARDS[1 - me].y)
	opponent_fig.global_position.y = rig.global_position.y
	opponent_fig.visible = not small
	# where each side stands: you behind your horde, and the mirror place behind the other
	var stand0 := Vector3(head.x, rig.global_position.y, head.z)
	var s0 := arena.to_sim(stand0)
	var stand1 := arena.to_world(MatchSim.W - s0.x, s0.y)
	stand1.y = rig.global_position.y
	stands = [[stand0, rig.rotation.y], [stand1, rig.rotation.y + PI]]
	if podium_h > 0.0:
		_build_stands(s0, floor_h)
		if not test_both:
			opponent_fig.global_position = stand_list[_main_stand(1)].pos
			opponent_fig.look_at(arena.to_world(MatchSim.W * 0.5, MatchSim.H * 0.5) * Vector3(1, 0, 1) + Vector3(0, opponent_fig.global_position.y, 0), Vector3.UP)
	_build_table(f)
	tables = [table]
	if test_both:
		opponent_fig.visible = false
		var t0: Node3D = table
		table = null
		_build_table(-f, stand1)
		tables.append(table)
		table = t0
		side_label = WorldBuilder.label("", Vector3(0, 1.25, 0), 0.0012, null)
		add_child(side_label)
		_update_side_label()
	brace = BraceView.new()
	brace.attach(rig.off_hand() if not Game.settings.left_handed else rig.dominant())
	pouch = PouchView.new()
	add_child(pouch)
	pouch.attach(rig)
	pouch.make_coin = _coin_from_pouch
	pouch.make_handful = _handful_from_pouch
	pouch.feel = func(i): return float(my_pouch[i].size_idx) / 4.0
	pouch.dump_all.connect(_dump_all)
	pouch.affordable = func(i): return _can_afford(i)
	var all := []
	for i in my_pouch.size():
		all.append(i)
		where[i] = "pouch"
	pouch.set_contents(all)
	if rig.sim != null:
		hint.text = "P: reach into the pouch. 2 / 4: feel the next token. Right mouse (hold): pull it out.\nWhile holding it: 1 Fti, 2 Su, 3 Eldi, 4 Ular rub a jewel to pay.\nLook where it should land and let go of the right mouse to throw.\nHold both mouse buttons, aim at the coin, press F: it comes alive."
	else:
		hint.text = "Pouch on your hip: grip to pull a token. A / X while holding it: pay all you can.\nPaid: point it at the field (a gold line shows where) and let go.\nOn the field it gets a gold ring: hold the trigger, point anywhere in the ring, let go.\nPoint at a blue pad on another stand and let go of the trigger to go there."
	hint.pixel_size = 0.0007
	hint.global_position = table.to_global(Vector3(0, 1.15, 0))
	get_tree().create_timer(60.0).timeout.connect(func(): hint.visible = false)
	if req.has("card"):
		_show_cards()
	_build_helpers()
	phase = "play"

## A raised stone podium the player stands on at big scales.
func _build_podium(top_center: Vector3, ground_y: float, f: Vector3) -> void:
	var h := top_center.y - ground_y
	var stone := Art.surface(Color(0.62, 0.6, 0.56), 0.6)
	var col := WorldBuilder.box(Vector3(3.2, h, 3.2), Vector3(top_center.x, ground_y + h * 0.5, top_center.z), Color.WHITE, self)
	col.material_override = stone
	col.rotation.y = atan2(-f.z, f.x)
	var cap := WorldBuilder.box(Vector3(3.8, 0.25, 3.8), Vector3(top_center.x, top_center.y - 0.12, top_center.z), Color.WHITE, self)
	cap.material_override = Art.surface(Color(0.52, 0.48, 0.44), 0.6)
	cap.rotation.y = col.rotation.y
	# a rail at waist height, open toward the field
	var right := f.cross(Vector3.UP).normalized()
	for side in [-1.0, 1.0]:
		var rail := WorldBuilder.box(Vector3(0.08, 0.08, 3.4), top_center + right * side * 1.75 + Vector3(0, 1.0, 0), Color(0.36, 0.28, 0.2), self)
		rail.look_at(rail.global_position + f, Vector3.UP)
		for k in 3:
			WorldBuilder.box(Vector3(0.08, 1.0, 0.08), top_center + right * side * 1.75 + f * (k - 1) * 1.5 + Vector3(0, 0.5, 0), Color(0.36, 0.28, 0.2), self)
	var back := WorldBuilder.box(Vector3(0.08, 0.08, 3.4), top_center - f * 1.75 + Vector3(0, 1.0, 0), Color(0.36, 0.28, 0.2), self)
	back.look_at(back.global_position + right, Vector3.UP)

# ---------------------------------------------------------------- helpers for VR play

func _build_helpers() -> void:
	assist = PlayAssist.new()
	add_child(assist)
	assist.setup(self)
	var off: Hand = brace.hand if brace != null else rig.off_hand()
	spyglass = Spyglass.new()
	add_child(spyglass)
	spyglass.attach(rig)
	alerts = Alerts.new()
	add_child(alerts)
	alerts.setup(rig, off)
	hints = ControlHints.new()
	add_child(hints)
	hints.setup(rig, self)
	wrist_menu = WristMenu.new()
	add_child(wrist_menu)
	var items := [
		[func(): return "Wake on landing: " + ("ON" if Game.settings.get("auto_wake", false) else "off"), _toggle_auto_wake],
		[func(): return "Coin markers: " + ("ON" if Game.settings.get("coin_markers", true) else "off"), func():
			Game.settings["coin_markers"] = not Game.settings.get("coin_markers", true)
			Game.save_settings()],
		[func(): return "Hints: " + ("ON" if Game.settings.get("hints", true) else "off"), func():
			Game.settings["hints"] = not Game.settings.get("hints", true)
			Game.settings["hint_presses"] = 0
			Game.save_settings()],
		[func(): return "Seated: " + ("ON" if Game.settings.seated else "off"), func():
			Game.settings["seated"] = not Game.settings.seated
			Game.save_settings()
			_recenter()],
		[func(): return "Turning: " + ("smooth" if Game.settings.turn == "smooth" else "snap %d°" % int(Game.settings.get("snap_deg", 30))), func():
			# snap 30° -> snap 45° -> smooth -> snap 30°
			if Game.settings.turn == "smooth":
				Game.settings["turn"] = "snap"
				Game.settings["snap_deg"] = 30
			elif int(Game.settings.get("snap_deg", 30)) == 30:
				Game.settings["snap_deg"] = 45
			else:
				Game.settings["turn"] = "smooth"
			Game.save_settings()],
		[func(): return "Teleport fade: " + ("ON" if Game.settings.get("tp_fade", true) else "off"), func():
			Game.settings["tp_fade"] = not Game.settings.get("tp_fade", true)
			Game.save_settings()],
		[func(): return "Aim snapping: " + ("ON" if Game.settings.get("aim_snap", true) else "off"), func():
			Game.settings["aim_snap"] = not Game.settings.get("aim_snap", true)
			Game.save_settings()],
		[func(): return "Re-centre view", _recenter],
		[func(): return "Restart match", _restart],
	]
	if net == null:
		items.insert(1, [func(): return "Paused" if sim_paused else "Pause", _toggle_pause])
		items.insert(2, [func(): return "Speed: %s×" % _speed_txt(), _cycle_speed])
	if test_both:
		items.insert(3, [func(): return "Free tokens: " + ("ON" if free_tokens else "off"), _toggle_free])
	wrist_menu.build(rig, off, items)
	_place_minimap()
	alerts.say("Turn round: a map of the field is behind you. Palm toward you: menu.", "info")

func _speed_txt() -> String:
	return {0.25: "¼", 0.5: "½", 1.0: "1", 2.0: "2"}.get(sim_speed, str(sim_speed)).replace("¼", "1/4").replace("½", "1/2")

func _toggle_auto_wake() -> void:
	Game.settings["auto_wake"] = not Game.settings.get("auto_wake", false)
	Game.save_settings()
	_refresh_buttons()

func _toggle_pause() -> void:
	sim_paused = not sim_paused
	if alerts != null:
		alerts.say("Paused" if sim_paused else "Playing", "info")
	_refresh_buttons()

func _cycle_speed() -> void:
	var k := SPEEDS.find(sim_speed)
	sim_speed = SPEEDS[(k + 1) % SPEEDS.size()]
	if alerts != null:
		alerts.say("Speed: %s×" % _speed_txt(), "info")
	_refresh_buttons()

func _toggle_free() -> void:
	free_tokens = not free_tokens
	if free_tokens:
		for i in coins.keys():
			_free_pay(i)
	if alerts != null:
		alerts.say("Free tokens: " + ("ON, tokens cost nothing" if free_tokens else "off"), "info")
	_refresh_buttons()

func _free_pay(i: int) -> void:
	if free_tokens and test_both and i >= 0 and not sim.entry_paid(sim.teams[max(me, 0)].pouch[i]):
		_send({"type": "pay_free", "i": i})

func _restart() -> void:
	Game.match_request = orig_req.duplicate(true)
	Game.goto(MATCH_SCENE)

func _recenter() -> void:
	if not stand_list.is_empty() and cur_stand >= 0:
		var s: Dictionary = stand_list[cur_stand]
		rig.place(s.pos, atan2(-s.face.x, -s.face.z))
	elif not stands.is_empty():
		rig.place(stands[max(me, 0)][0], stands[max(me, 0)][1])

var _table_buttons := {}

func _refresh_buttons() -> void:
	for k in _table_buttons.keys():
		var b: PanelButton = _table_buttons[k][0]
		if is_instance_valid(b):
			b.set_text(_table_buttons[k][1].call())
	if wrist_menu != null:
		wrist_menu.refresh()

## The map stands behind you, at whichever stand you are on (big fields only).
func _place_minimap() -> void:
	if stand_list.is_empty() or cur_stand < 0:
		return
	if minimap != null:
		minimap.queue_free()
	var s: Dictionary = stand_list[cur_stand]
	minimap = MiniMap.new()
	add_child(minimap)
	minimap.build(self, max(me, 0), s.pos - s.face * 0.8 + Vector3(0, 1.05, 0), s.face)

## Point the laser at a creature: a card about it.
func _update_creature_card() -> void:
	var best = null
	var bd := INF
	var h_used: Hand = null
	for h in [rig.left, rig.right]:
		if not h.laser_on or h.laser_target != null:
			continue
		var o: Vector3 = h.global_position
		var d: Vector3 = -h.global_transform.basis.z.normalized()
		for c in sim.creatures:
			if c.dead or c.removed:
				continue
			var w := arena.to_world(c.x, c.y, c.z + c.radius)
			var along: float = (w - o).dot(d)
			if along <= 0.0:
				continue
			var off: float = (o + d * along).distance_to(w)
			if off < max(c.radius * arena.unit * 1.6, along * 0.035) and along < bd:
				bd = along
				best = c
				h_used = h
	if creature_card == null:
		creature_card = _new_card()
	if best == null:
		creature_card.visible = false
		return
	var c2: Dictionary = best
	var side := "Gold side" if c2.team == 0 else "Red side"
	if not test_both:
		side = "yours" if c2.team == me else "opponent's"
	var lines := ["%s  (%s)" % [c2.name, side], "Health %d / %d" % [roundi(c2.hp), roundi(c2.max_hp)], "Doing: %s" % str(c2.state)]
	if c2.get("mounted_on", null) != null and c2.mounted_on is int and c2.mounted_on >= 0:
		var m = sim.creature_by_id(c2.mounted_on)
		if m != null:
			lines.append("Riding: %s" % m.name)
	if c2.get("rider", null) != null and c2.rider is int and c2.rider >= 0:
		var r = sim.creature_by_id(c2.rider)
		if r != null:
			lines.append("Ridden by: %s" % r.name)
	if c2.carrying_relic:
		lines.append("Carrying a relic!")
	creature_card.text = "\n".join(lines)
	creature_card.modulate = Color(1.0, 0.88, 0.55) if c2.team == 0 else Color(1.0, 0.65, 0.6)
	creature_card.visible = true
	var head := rig.head_pos()
	var look := rig.camera.global_transform.basis * Vector3.FORWARD
	_place_card(creature_card, head + look * 0.6 + Vector3(0, 0.12, 0), 0.3 / 1000.0 * 40.0 / 64.0)
	if h_used != null and sim.tick % 20 == 0:
		h_used.rumble(0.05, 0.01)

func _new_card() -> Label3D:
	var l := Label3D.new()
	l.no_depth_test = true
	l.render_priority = 10
	l.font_size = 64
	l.outline_size = 8
	l.outline_modulate = Color(0, 0, 0, 0.9)
	l.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	var plate := MeshInstance3D.new()
	plate.name = "Plate"
	plate.mesh = QuadMesh.new()
	var pm := StandardMaterial3D.new()
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm.albedo_color = Color(0.05, 0.06, 0.09, 0.82)
	pm.no_depth_test = true
	pm.render_priority = 9
	plate.material_override = pm
	l.add_child(plate)
	add_child(l)
	return l

func _place_card(l: Label3D, at: Vector3, px: float) -> void:
	var head := rig.head_pos()
	l.pixel_size = px
	l.global_position = at
	l.look_at(head, Vector3.UP, true)
	var bb := l.get_aabb()
	var plate: MeshInstance3D = l.get_node("Plate")
	(plate.mesh as QuadMesh).size = Vector2(bb.size.x + 0.02, bb.size.y + 0.016)
	plate.position = Vector3(bb.get_center().x, bb.get_center().y, -0.001)
	l.global_position -= l.global_basis.x * bb.get_center().x

## Stands around the field (big fields only): 5 across each end, the middle one
## of yours being your main stand behind your horde, and 4 down each long side,
## each a different height. Point at a stand's glowing pad and let go of the
## trigger (or press A) to go there.
const END_H := [0.6, 1.3, 1.0, 1.6, 0.8]   # times the main stand's height; index 2 is the main stand
const SIDE_H := [0.5, 0.9, 1.4, 2.0]

func _build_stands(s0: Vector2, floor_h: float) -> void:
	var centre := arena.to_world(MatchSim.W * 0.5, MatchSim.H * 0.5)
	var spots := [] # [sim position, height multiplier]
	var ys := [MatchSim.H * 0.1, MatchSim.H * 0.3, s0.y, MatchSim.H * 0.7, MatchSim.H * 0.9]
	for end in 2:
		var x: float = s0.x if end == 0 else MatchSim.W - s0.x
		for k in 5:
			spots.append([Vector2(x, ys[k]), END_H[k] if end == 0 else END_H[4 - k]])
	var m := 80.0
	for side in 2:
		var y: float = -m if side == 0 else MatchSim.H + m
		for k in 4:
			var hk: int = k if side == 0 else 3 - k
			spots.append([Vector2(MatchSim.W * (0.2 + 0.2 * k), y), SIDE_H[hk]])
	for sp in spots:
		var h: float = max(1.5, podium_h * float(sp[1]))
		var top := arena.to_world(sp[0].x, sp[0].y)
		top.y = floor_h + h
		var face := centre - top
		face.y = 0
		face = face.normalized()
		_build_podium(top, floor_h, face)
		var pad := StandPad.new()
		pad.scene = self
		pad.index = stand_list.size()
		add_child(pad)
		pad.global_position = top + Vector3(0, 0.02, 0)
		stand_list.append({"pos": top, "face": face, "pad": pad})
	cur_stand = _main_stand(me)
	_mark_current_stand()

func _main_stand(team: int) -> int:
	return 2 if team == 0 else 7

func _mark_current_stand() -> void:
	for k in stand_list.size():
		stand_list[k].pad.visible = k != cur_stand

func go_to_stand(k: int) -> void:
	for h in [rig.left, rig.right]:
		if h.held != null:
			Game.sfx.play("deny")
			return
	var s: Dictionary = stand_list[k]
	cur_stand = k
	var f: Vector3 = s.face
	rig.place(s.pos, atan2(-f.x, -f.z))
	rig.jumped()
	_place_table(s.pos, f)
	_mark_current_stand()
	_place_minimap()
	Game.sfx.play("link", null, true)
	_update_side_label()

## The table stands a little higher than a kitchen table, so its buttons are in easy reach.
const TABLE_LIFT := 0.12

func _place_table(base: Vector3, f: Vector3) -> void:
	var right := f.cross(Vector3.UP)
	var side := 1.0 if Game.settings.left_handed else -1.0
	table.global_position = base + right * 0.42 * side + f * 0.05 + Vector3(0, TABLE_LIFT, 0)
	table.rotation.y = atan2(-f.z, f.x) - PI / 2
	for k in table_slots.keys():
		var i: int = table_slots[k]
		if coins.has(i) and is_instance_valid(coins[i]):
			coins[i].global_transform = _table_xform(k)
	if hint != null:
		hint.global_position = table.to_global(Vector3(0, 1.15, 0))

class StandPad:
	extends Node3D
	## A glowing pad on top of a stand: point the laser at it to go there.
	var scene
	var index := 0
	var radius := 1.5
	var _mat: StandardMaterial3D

	func _ready() -> void:
		var mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = radius
		cm.bottom_radius = radius
		cm.height = 0.04
		cm.radial_segments = 32
		mi.mesh = cm
		_mat = StandardMaterial3D.new()
		_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_mat.albedo_color = Color(0.45, 0.85, 1.0, 0.35)
		mi.material_override = _mat
		add_child(mi)
		var beam := MeshInstance3D.new()
		var bm := CylinderMesh.new()
		bm.top_radius = 0.05
		bm.bottom_radius = 0.25
		bm.height = 3.0
		beam.mesh = bm
		beam.position.y = 1.5
		beam.material_override = _mat
		add_child(beam)
		add_to_group("laser_target")

	func laser_area_hit(origin: Vector3, dir: Vector3) -> float:
		if absf(dir.y) < 0.001:
			return -1.0
		var t := (global_position.y - origin.y) / dir.y
		if t <= 0.0:
			return -1.0
		var p := origin + dir * t
		if Vector2(p.x - global_position.x, p.z - global_position.z).length() <= radius * 1.3:
			set_meta("laser_point", p)
			return t
		return -1.0

	func on_laser_hover(_hand, on: bool) -> void:
		_mat.albedo_color = Color(0.45, 0.85, 1.0, 0.8 if on else 0.35)

	func on_laser(_hand) -> void:
		scene.go_to_stand(index)

func _build_table(f: Vector3, at = null) -> void:
	# A table behind your horde, for tokens you have pulled out or readied but not thrown.
	var right := f.cross(Vector3.UP)
	var side := 1.0 if Game.settings.left_handed else -1.0
	table = Node3D.new()
	add_child(table)
	var head := rig.head_pos()
	var base: Vector3 = at if at != null else Vector3(head.x, rig.global_position.y, head.z)
	table.global_position = base + right * 0.42 * side + f * 0.05 + Vector3(0, TABLE_LIFT, 0)
	table.rotation.y = atan2(-f.z, f.x) - PI / 2
	WorldBuilder.box(Vector3(0.5, 0.03, 0.4), Vector3(0, 0.8, 0), Color(0.4, 0.3, 0.2), table)
	WorldBuilder.cyl(0.03, 0.8 + TABLE_LIFT, Vector3(0, (0.8 - TABLE_LIFT) * 0.5, 0), Color(0.3, 0.22, 0.15), table)
	var concede := PanelButton.make("Concede", Vector3(0.18, 0.9, 0.17), func(): if phase == "play": _send({"type": "concede"}), 0.14, 0.0008)
	concede.rotation.x = -0.6
	table.add_child(concede)
	# a back row of small buttons: settings and (for testing) time control
	var row := [[func(): return "Wake on landing: " + ("ON" if Game.settings.get("auto_wake", false) else "off"), _toggle_auto_wake]]
	if net == null:
		row.append([func(): return "Paused" if sim_paused else "Pause", _toggle_pause])
		row.append([func(): return "Speed: %s×" % _speed_txt(), _cycle_speed])
	var row2 := [[func(): return "Restart", _restart]]
	if test_both:
		row2.push_front([func(): return "Free tokens: " + ("ON" if free_tokens else "off"), _toggle_free])
	for r in [[row, 0.97, 0.12], [row2, 1.04, 0.07]]:
		var items: Array = r[0]
		for k in items.size():
			var it: Array = items[k]
			var x := (k - (items.size() - 1) * 0.5) * 0.16
			var b := PanelButton.make(it[0].call(), Vector3(x, r[1], r[2]), it[1], 0.15, 0.0006)
			b.rotation.x = -0.6
			table.add_child(b)
			_table_buttons[b.get_instance_id()] = [b, it[0]]
	if test_both:
		var sw := PanelButton.make("Switch side", Vector3(-0.15, 0.9, 0.17), _switch_side, 0.16, 0.0008)
		sw.rotation.x = -0.6
		table.add_child(sw)
		var fill := PanelButton.make("+10 each", Vector3(0.02, 0.9, 0.17), func(): if phase == "play": _send({"type": "fill"}), 0.13, 0.0008)
		fill.rotation.x = -0.6
		table.add_child(fill)

## Tournament cards: each player's details and every creature in their pouch with key info.
## Casual matches have no cards.
func _show_cards() -> void:
	var c: Dictionary = req.card
	var lines := ["%s\n%s · %s · %s · level %d %s" % [req.tournament.get("name", "Tournament"), c.name, c.planet, c.rank, int(c.level), c.get("title", "")]]
	for t in my_pouch:
		lines.append("%s · %s · %s · cost %d" % [t.name, t.element, DyaEconomy.SIZES[t.size_idx], DyaToken.cost_sum(t.cost)])
	var l := WorldBuilder.label("\n".join(lines), table.to_global(Vector3(-0.1, 0.95, 0.15)), 0.00035, self, false)
	l.rotation.y = table.rotation.y
	var o: Dictionary = req.opponent
	var lines2 := ["%s · Xikia · level %d" % [o.name, int(o.get("level", 1))]]
	for t in o.pouch:
		lines2.append("%s · %s · %s · cost %d" % [t.name, t.element, DyaEconomy.SIZES[t.size_idx], DyaToken.cost_sum(t.cost)])
	var l2 := WorldBuilder.label("\n".join(lines2), table.to_global(Vector3(0.18, 0.95, 0.15)), 0.00035, self, false)
	l2.rotation.y = table.rotation.y

# ---------------------------------------------------------------- tokens in your hands

func _new_coin(i: int) -> TokenCoin:
	var e: Dictionary = sim.teams[max(me, 0)].pouch[i]
	var c := TokenCoin.make(e.tok, e.sp, i)
	add_child(c)
	c.set_cost(e.cost, e.paid, e.deaths, e.extra_paid, sim.teams[max(me, 0)].resources)
	c.jewel_rubbed.connect(_jewel_rubbed)
	c.grabbed.connect(_coin_grabbed)
	c.let_go.connect(_coin_released)
	c.touched.connect(_coin_touched)
	c.flicked.connect(_coin_flicked)
	c.lasered.connect(_coin_lasered)
	c.woke.connect(func(cc, _h): _pay_all(cc.index))
	coins[i] = c
	if free_tokens:
		_free_pay.call_deferred(i)
	return c

## Redraw a coin's jewels: paid, ready (you have that resource) or missing.
func _refresh_coin(i: int) -> void:
	if not coins.has(i) or not is_instance_valid(coins[i]):
		return
	var e: Dictionary = sim.teams[max(me, 0)].pouch[i]
	coins[i].set_cost(e.cost, e.paid, e.deaths, e.extra_paid, sim.teams[max(me, 0)].resources)
	if where.get(i) == "field":
		_field_marker(i)

## A coin on the field: a ring around it and a pillar of light, gold once fully paid.
## The ring is wide enough to hit with the laser from your stand.
func _field_marker(i: int) -> void:
	if not coins.has(i) or not is_instance_valid(coins[i]):
		return
	var c: TokenCoin = coins[i]
	var e: Dictionary = sim.teams[max(me, 0)].pouch[i]
	var body: float = c.sp.get("life", {}).get("radius_m", 1.0) * arena.unit / DyaEconomy.LIFE_UNIT
	var r: float = max(max(body * 1.3, arena.unit * 25.0), 0.035)
	c.set_beacon(true, clampf(arena.unit * 120.0, 0.08, 14.0), r, sim.entry_paid(e))
	if Game.settings.get("auto_wake", false) and sim.entry_paid(e) and not c.has_meta("woke_sent"):
		c.set_meta("woke_sent", true)
		_send({"type": "spawn", "i": i})

## Pay everything you can for one token (A / X while holding it).
func _pay_all(i: int) -> void:
	var e: Dictionary = sim.teams[max(me, 0)].pouch[i]
	var res: Dictionary = sim.teams[max(me, 0)].resources.duplicate()
	var n := 0
	for el in MatchSim.ELS:
		var owe: int = int(e.cost[el]) - int(e.paid[el])
		for k in min(owe, int(res[el])):
			_pay(i, el)
			res[el] -= 1
			n += 1
	for k in int(e.deaths) - int(e.extra_paid):
		var best := ""
		for el in MatchSim.ELS:
			if res[el] > 0 and (best == "" or res[el] > res[best]):
				best = el
		if best == "":
			break
		_pay(i, best)
		res[best] -= 1
		n += 1
	var h := _holding_hand(i)
	if n == 0:
		Game.sfx.play("deny")
	elif h != null:
		h.rumble(0.5, 0.08)

func _refresh_all_coins() -> void:
	for i in coins.keys():
		_refresh_coin(i)

## Touching a jewel with the other hand rubs it: pays one of that resource.
## An any-resource jewel (after a defeat) takes whichever you have most of.
func _jewel_rubbed(c: TokenCoin, el: String, hand: Hand) -> void:
	if el == "":
		var res: Dictionary = sim.teams[max(me, 0)].resources
		for k in MatchSim.ELS:
			if el == "" or res[k] > res[el]:
				el = k
	hand.rumble(0.3, 0.03)
	_pay(c.index, el)

func _handful_from_pouch(list: Array) -> Node3D:
	var hf := Handful.new()
	add_child(hf)
	for i in list:
		where[i] = "hand"
		hf.add(_new_coin(i))
	hf.released.connect(_handful_released)
	return hf

## Letting go of a handful: on the table or brace they are set down; anywhere else they go back in the pouch.
func _handful_released(hf: Handful, _hand: Hand, _velocity: Vector3) -> void:
	var p := hf.global_position
	var near_table := p.distance_to(table.to_global(Vector3(0, 0.85, 0))) < 0.45
	for c in hf.coins.duplicate():
		hf.remove(c)
		var xf: Transform3D = c.global_transform
		hf.remove_child(c)
		add_child(c)
		c.global_transform = xf
		var slot := brace.free_slot_near(p, 0.16) if brace != null else -1
		if slot >= 0:
			brace.place(c, slot)
			where[c.index] = "brace"
		elif near_table:
			_rest_on_table(c)
		else:
			_back_to_pouch(c.index)
	hf.queue_free()

func _coin_from_pouch(i: int) -> Node3D:
	where[i] = "hand"
	return _new_coin(i)

func _dump_all() -> void:
	for i in pouch.contents.duplicate():
		pouch.remove(i)
		var c := _new_coin(i)
		_rest_on_table(c)
	Game.sfx.play("coin", pouch.global_position)

func _rest_on_table(c: TokenCoin) -> void:
	var slot := 0
	while table_slots.has(slot):
		slot += 1
	table_slots[slot] = c.index
	where[c.index] = "table"
	c.mode = "table"
	c.global_transform = _table_xform(slot)

## A token resting on the table: in its slot, turned so its writing reads the right
## way up from where you stand, and tipped up toward you like a coin on a stand.
func _table_xform(slot: int) -> Transform3D:
	var p := table.to_global(Vector3(-0.2 + 0.05 * (slot % 9), 0.83, -0.15 + 0.06 * int(slot / 9.0)))
	var to_you := rig.head_pos() - p
	to_you.y = 0.0
	if to_you.length() < 0.01:
		to_you = Vector3.BACK
	var z := to_you.normalized()
	var x := Vector3.UP.cross(z).normalized()
	var b := Basis(x, Vector3.UP, z).rotated(x, deg_to_rad(40.0))
	return Transform3D(b, p)

func _free_slot(i: int) -> void:
	for k in table_slots.keys():
		if table_slots[k] == i:
			table_slots.erase(k)

func _coin_grabbed(c: TokenCoin, _hand: Hand) -> void:
	_free_slot(c.index)
	if brace != null:
		brace.take(c)
	var par := c.get_parent()
	if par is Handful:
		par.remove(c)
	if par != self:
		var xf := c.global_transform
		par.remove_child(c)
		add_child(c)
		c.global_transform = xf
	if where.get(c.index) == "field":
		# walked onto the field and picked the coin back up
		_send({"type": "recall", "i": c.index})
	where[c.index] = "hand"

func _coin_released(c: TokenCoin, hand: Hand, velocity: Vector3) -> void:
	var i := c.index
	if hand.has_meta("quick"):
		hand.remove_meta("quick")
	if hand.get_meta("send_now", false):
		# the trigger sent it to the ring
		hand.remove_meta("send_now")
		var sp: Vector2 = hand.get_meta("aim_point")
		assist.clear_aim(hand)
		_hide_aim(hand)
		_throw(c, hand, velocity, sp)
		return
	if assist != null and PlayAssist.headset(hand):
		assist.clear_aim(hand)
		_hide_aim(hand)
	if pouch.contains_point(c.global_position) and not hand.has_meta("aim_ray"):
		_back_to_pouch(i)
		return
	if minimap != null:
		var dp = minimap.drop_point(c.global_position)
		if dp != null:
			# let go over the map: it flies to that spot on the field
			if hand.has_meta("aim_point"):
				hand.remove_meta("aim_point")
			_hide_aim(hand)
			_throw(c, hand, velocity, dp)
			return
	var near_table := c.global_position.distance_to(table.to_global(Vector3(0, 0.85, 0))) < 0.4
	if brace != null and hand != brace.hand:
		var slot := brace.free_slot_near(c.global_position)
		if slot >= 0:
			brace.place(c, slot)
			where[i] = "brace"
			Game.sfx.play("coin", c.global_position)
			return
	if PlayAssist.headset(hand):
		# in a headset only the trigger sends a token: letting go of grip never throws it
		if near_table:
			_rest_on_table(c)
		else:
			_back_to_pouch(i)
		return
	if hand.has_meta("aim_ray"):
		# desktop simulator: the coin goes to the spot you are looking at
		var ray: Array = hand.get_meta("aim_ray")
		hand.remove_meta("aim_ray")
		var o: Vector3 = ray[0]
		var d: Vector3 = ray[1]
		if d.y < -0.01:
			var t := (arena.floor_y() - o.y) / d.y
			_throw(c, hand, velocity, arena.to_sim(o + d * t))
		else:
			_throw(c, hand, velocity)
		return
	if velocity.length() > 1.2 and not near_table:
		_throw(c, hand, velocity)
	elif near_table:
		_rest_on_table(c)
	else:
		_back_to_pouch(i) # a token let go of in mid-air drops back into the pouch

func _back_to_pouch(i: int) -> void:
	if coins.has(i):
		coins[i].queue_free()
		coins.erase(i)
	_free_slot(i)
	where[i] = "pouch"
	pouch.put_back(i)

## Physics-based throw with forgiving aim: where the coin would land, carried
## further on big fields so reach scales with the arena.
func predict_landing(from: Vector3, velocity: Vector3, sp: Dictionary) -> Vector2:
	var y0 := arena.floor_y()
	var g := 9.8
	var vy := velocity.y
	var disc: float = vy * vy + 2.0 * g * max(0.0, from.y - y0)
	var t := (vy + sqrt(disc)) / g
	var horiz := Vector3(velocity.x, 0, velocity.z) * t
	var reach_m: float = float(sp.get("throw_reach", 650)) * arena.unit
	var natural := 4.0
	if reach_m > natural:
		horiz *= reach_m / natural
	return arena.to_sim(Vector3(from.x, y0, from.z) + horiz)

func _throw(c: TokenCoin, hand: Hand, velocity: Vector3, aimed = null) -> void:
	var i := c.index
	var land: Vector2 = aimed if aimed != null else predict_landing(c.global_position, velocity, c.sp)
	var p := sim.clamp_throw(me, c.sp, land.x, land.y)
	_send({"type": "throw", "i": i, "x": p.x, "y": p.y})
	where[i] = "flying"
	hand.rumble(0.5, 0.04) # the click as the coin leaves your hand
	Game.sfx.play("throw", c.global_position)
	var target := arena.to_world(roundf(p.x), roundf(p.y)) + Vector3(0, 0.004, 0)
	var dist := c.global_position.distance_to(target)
	c.fly_to(target, clampf(dist / 9.0, 0.25, 1.4), max(0.15, dist * 0.2), func():
		if where.get(i) == "flying":
			where[i] = "field"
			if assist != null:
				assist.placed.erase(i)
				assist.placed.append(i)
			c.mode = "field"
			_field_marker(i)
			Game.sfx.play("land", target, false, arena.unit * 100.0)
			rig.left.rumble(0.3, 0.06)
			rig.right.rumble(0.3, 0.06))

func _send(input: Dictionary) -> void:
	if me < 0:
		return
	if net != null:
		net.send_input(input)
	else:
		sim.queue_input(me, input)

func _pay(i: int, el: String) -> void:
	_send({"type": "pay", "i": i, "el": el})

func _coin_flicked(c: TokenCoin, el: String) -> void:
	_pay(c.index, el)

## A touch from the other hand rubs the next jewel you can afford.
func _coin_touched(c: TokenCoin, _hand: Hand) -> void:
	var e: Dictionary = sim.teams[max(me, 0)].pouch[c.index]
	var res: Dictionary = sim.teams[max(me, 0)].resources
	for el in MatchSim.ELS:
		if e.paid[el] < e.cost[el] and res[el] > 0:
			_pay(c.index, el)
			return
	if e.extra_paid < e.deaths:
		for el in MatchSim.ELS:
			if res[el] > 0:
				_pay(c.index, el)
				return
	_pay(c.index, MatchSim.ELS[0]) # nothing to pay with: the simulation answers with a refusal

func _coin_lasered(c: TokenCoin, _hand: Hand) -> void:
	if where.get(c.index) == "field":
		_send({"type": "spawn", "i": c.index})

# ---------------------------------------------------------------- the match itself

func _process(delta: float) -> void:
	if sim == null or phase == "end_shown":
		return
	if phase == "play" and me >= 0:
		for h in [rig.left, rig.right]:
			_update_aim(h)
		_update_card()
		_update_wrist()
		_update_creature_card()
	if net != null:
		net.pump(delta)
	else:
		sim.step(0.0 if sim_paused else delta * sim_speed)
	for ev in sim.events:
		_on_event(ev)
	sim.events.clear()

## Holding a token in a headset and pointing at the field: a dotted arc and a ring
## show where it lands (as far as that creature can be thrown). Pull the trigger to
## send it. See PlayAssist for the snapping and the stick nudge.
func _update_aim(h: Hand) -> void:
	var c = h.held
	var p = null
	if c is TokenCoin and assist != null and PlayAssist.headset(h):
		p = assist.aim(h, c, get_process_delta_time())
	if p == null:
		if h.has_meta("aim_point") or h.has_meta("aim_raw"):
			assist.clear_aim(h)
		_hide_aim(h)
		return
	h.set_meta("aim_point", p)
	var o := h.tip()
	var land := arena.to_world(p.x, p.y)
	if not aim_marks.has(h):
		var ring := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = 0.9
		tm.outer_radius = 1.0
		tm.rings = 32
		tm.ring_segments = 4
		ring.mesh = tm
		var rm: Material = Art.glow(Color(1.0, 0.85, 0.4), 2.0).duplicate()
		if rm is BaseMaterial3D:
			rm.no_depth_test = true # the landing ring shows even behind your horde
			rm.render_priority = 6
		ring.material_override = rm
		add_child(ring)
		aim_marks[h] = [ring]
	var ring2: MeshInstance3D = aim_marks[h][0]
	ring2.visible = true
	var paid: bool = sim.entry_paid(sim.teams[max(me, 0)].pouch[c.index])
	var col := Color(1.0, 0.85, 0.4) if paid else Color(0.85, 0.9, 1.0)
	var r: float = max(0.04, c.sp.get("life", {}).get("radius_m", 1.0) * arena.unit / DyaEconomy.LIFE_UNIT)
	# never smaller than about two degrees across, so you can see it from your stand
	r = max(r, land.distance_to(rig.head_pos()) * 0.018)
	if h.get_meta("snapped", false):
		r *= 1.15
	ring2.global_position = land + Vector3(0, 0.01, 0)
	ring2.scale = Vector3(r, r, r)
	assist.show_arc(h, o, land, Color(col.r, col.g, col.b, 0.85))

## A big card floating over the token in (or near) your hand, drawn on top of
## everything so hands and arms never hide it: name, and each resource as
## paid / needed with what you hold.
var card: Label3D = null
var wrist: Label3D = null

## On the inside of your brace wrist: what you hold and when the next pulse comes.
func _update_wrist() -> void:
	if brace == null or brace.hand == null:
		return
	if wrist == null:
		wrist = Label3D.new()
		wrist.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		wrist.no_depth_test = true
		wrist.render_priority = 9
		wrist.font_size = 36
		wrist.outline_size = 10
		wrist.outline_modulate = Color(0, 0, 0, 0.9)
		wrist.pixel_size = 0.0004
		add_child(wrist)
	var h: Hand = brace.hand
	var head := rig.head_pos()
	if wrist_menu != null and wrist_menu.visible:
		wrist.visible = false
		return
	# only while you look at your wrist, so it never clutters the view
	var to_wrist := (h.global_position - head).normalized()
	wrist.visible = rig.head_forward().dot(to_wrist) > 0.8 or (rig.camera.global_transform.basis * Vector3.FORWARD).dot(to_wrist) > 0.85
	var res: Dictionary = sim.teams[max(me, 0)].resources
	var secs := maxf(0.0, sim.next_pulse_at - sim.time)
	wrist.text = "Fti %d   Su %d   Eldi %d   Ular %d\nnext pulse in %d s" % [res.Fti, res.Su, res.Eldi, res.Ular, ceili(secs)]
	wrist.global_position = h.global_position + Vector3(0, 0.07, 0) + (head - h.global_position).normalized() * 0.03

func _update_card() -> void:
	var idx := -1
	var at := Vector3.ZERO
	var in_pouch := false
	for h in [rig.dominant(), rig.off_hand()]:
		if h.held is TokenCoin:
			idx = h.held.index
			at = h.held.global_position
			break
	if idx < 0:
		# a hand in the pouch: show the token your fingers are on
		for h in [rig.dominant(), rig.off_hand()]:
			if pouch.hand_in(h) and not pouch.contents.is_empty():
				idx = pouch.contents[clampi(pouch.cursor, 0, pouch.contents.size() - 1)]
				at = h.global_position + Vector3(0, 0.12, 0)
				in_pouch = true
				break
	if idx < 0:
		# a token on the table or brace you are looking straight at
		var look := rig.camera.global_transform.basis * Vector3.FORWARD
		var head0 := rig.head_pos()
		var ba := deg_to_rad(4.0)
		for k in coins.keys():
			var cg = coins[k]
			if not is_instance_valid(cg) or not cg.visible or not (where.get(k) in ["table", "brace"]):
				continue
			var to: Vector3 = cg.global_position - head0
			if to.length() > 1.6:
				continue
			var a := look.angle_to(to.normalized())
			if a < ba:
				ba = a
				idx = k
				at = cg.global_position
	if idx < 0:
		var bd := 0.12
		for h in [rig.left, rig.right]:
			for k in coins.keys():
				var cc = coins[k]
				if is_instance_valid(cc) and cc.visible and where.get(k) in ["table", "brace", "hand"]:
					var d: float = cc.global_position.distance_to(h.tip())
					if d < bd:
						bd = d
						idx = k
						at = cc.global_position
	if card == null:
		card = Label3D.new()
		card.no_depth_test = true
		card.render_priority = 10
		card.font_size = 64
		card.outline_size = 8
		card.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		# a dark rounded-looking plate behind the words, so they read against sky and grass
		var plate := MeshInstance3D.new()
		plate.name = "Plate"
		plate.mesh = QuadMesh.new()
		var pm := StandardMaterial3D.new()
		pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		pm.albedo_color = Color(0.05, 0.06, 0.09, 0.82)
		pm.no_depth_test = true
		pm.render_priority = 9
		plate.material_override = pm
		card.add_child(plate)
		card.outline_modulate = Color(0, 0, 0, 0.9)
		card.pixel_size = 0.00042
		card.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		add_child(card)
	if idx < 0 or idx >= sim.teams[max(me, 0)].pouch.size():
		card.visible = false
		return
	var e: Dictionary = sim.teams[max(me, 0)].pouch[idx]
	var res: Dictionary = sim.teams[max(me, 0)].resources
	var lines := ["[ %s ]  %s · %s" % [e.tok.get("name", e.sp.name), DyaEconomy.RARITIES[e.tok.rarity], DyaEconomy.SIZES[e.tok.size_idx]]]
	if in_pouch:
		lines[0] = "In the pouch %d of %d:  %s" % [pouch.cursor + 1, pouch.contents.size(), lines[0]]
	for el in MatchSim.ELS:
		if int(e.cost[el]) > 0:
			var dots := ""
			for k in int(e.cost[el]):
				dots += "#" if k < int(e.paid[el]) else "-"
			lines.append("%-5s [%s]  %d/%d   (you have %d)" % [el, dots, int(e.paid[el]), int(e.cost[el]), int(res[el])])
	if int(e.deaths) > 0:
		lines.append("Any   %d/%d (after defeats)" % [int(e.extra_paid), int(e.deaths)])
	var short := _shortfall(idx)
	var resting: bool = not in_pouch and where.get(idx) in ["table", "brace"]
	if resting:
		lines.append(("READY. " if sim.entry_paid(e) else ("You can pay for this now. " if short == "" else "Short: %s. " % short)) + "Grip: pick it up")
		card.modulate = Color(1.0, 0.9, 0.55) if sim.entry_paid(e) else Color(0.92, 0.95, 1.0)
	elif sim.entry_paid(e):
		lines.append("READY: point at the field, pull the trigger to send")
		card.modulate = Color(1.0, 0.9, 0.55)
	elif in_pouch:
		lines.append("You can pay for this now" if short == "" else "Short: " + short)
		lines.append("Stick left/right: next   up/down: next you can afford\nA: pay   grip: take it   hold trigger: quick-draw")
		card.modulate = Color(0.75, 1.0, 0.75) if short == "" else Color(0.92, 0.95, 1.0)
	else:
		lines.append("A / X: pay all you can" + ("" if short == "" else "   (short: %s)" % short) + "\ntrigger: send it anyway (pay on the field)")
		card.modulate = Color(0.92, 0.95, 1.0)
	card.text = "\n".join(lines)
	card.visible = true
	var head := rig.head_pos()
	if in_pouch:
		# you do not look at your hip while rummaging: the card floats in front of you
		var look := rig.camera.global_transform.basis * Vector3.FORWARD
		card.pixel_size = 0.6 / 1000.0 * 40.0 / 64.0
		card.global_position = head + look * 0.55 + Vector3(0, -0.1, 0)
	else:
		card.pixel_size = 0.34 / 1000.0 * 40.0 / 64.0
		card.global_position = at + Vector3(0, 0.13, 0) + (head - at).normalized() * 0.04
	# face your eyes (a Label3D reads along its +Z), with the plate fitted behind the words
	card.look_at(head, Vector3.UP, true)
	var bb := card.get_aabb()
	var plate: MeshInstance3D = card.get_node("Plate")
	(plate.mesh as QuadMesh).size = Vector2(bb.size.x + 0.02, bb.size.y + 0.016)
	plate.position = Vector3(bb.get_center().x, bb.get_center().y, -0.001)
	# centre the whole card on its spot
	card.global_position -= card.global_basis.x * bb.get_center().x

## What you still lack to pay a token in full, like "2 Eldi, 1 Any"; "" when you can pay it all.
func _shortfall(i: int) -> String:
	var e: Dictionary = sim.teams[max(me, 0)].pouch[i]
	var res: Dictionary = sim.teams[max(me, 0)].resources
	var parts := []
	var spare := 0
	for el in MatchSim.ELS:
		var owe: int = int(e.cost[el]) - int(e.paid[el])
		if owe > int(res[el]):
			parts.append("%d %s" % [owe - int(res[el]), el])
		else:
			spare += int(res[el]) - owe
	var any: int = int(e.deaths) - int(e.extra_paid)
	if any > spare:
		parts.append("%d Any" % (any - spare))
	return ", ".join(parts)

func _can_afford(i: int) -> bool:
	return _shortfall(i) == ""

func _hide_aim(h: Hand) -> void:
	if aim_marks.has(h):
		for n in aim_marks[h]:
			n.visible = false
	if assist != null:
		assist.hide_arc(h)

## Free play: hand over to the other side. Your coins stay where they are (hidden),
## the pouch fills with the other side's tokens, and you move to that side's stand.
func _switch_side() -> void:
	if not test_both or phase != "play":
		return
	for h in [rig.left, rig.right]:
		if h.held != null:
			Game.sfx.play("deny")
			return # let go of what you are holding first
	side_state[me] = {"coins": coins, "where": where, "table_slots": table_slots, "contents": pouch.contents.duplicate(), "brace": brace.slots.duplicate()}
	for c in coins.values():
		if is_instance_valid(c):
			c.visible = false
			c.remove_from_group("grabbable")
			c.set_beacon(false)
	for k in brace.slots.size():
		brace.slots[k] = null
	me = 1 - me
	arena.player_team = me
	my_pouch = []
	for e in sim.teams[me].pouch:
		my_pouch.append(e.tok)
	if side_state.has(me):
		var st: Dictionary = side_state[me]
		coins = st.coins
		where = st.where
		table_slots = st.table_slots
		pouch.contents = st.contents
		for k in st.brace.size():
			brace.slots[k] = st.brace[k]
		for i in coins.keys():
			var c2 = coins[i]
			if is_instance_valid(c2):
				c2.visible = true
				c2.add_to_group("grabbable")
				if where.get(i) == "field":
					_field_marker(i)
				_refresh_coin(i)
	else:
		coins = {}
		where = {}
		table_slots = {}
		var all := []
		for i in sim.teams[me].pouch.size():
			if sim.teams[me].pouch[i].state == "pouch":
				all.append(i)
				where[i] = "pouch"
		pouch.set_contents(all)
	pouch.cursor = 0
	table = tables[me]
	if not stand_list.is_empty():
		cur_stand = _main_stand(me)
		var s: Dictionary = stand_list[cur_stand]
		rig.place(s.pos, atan2(-s.face.x, -s.face.z))
		_place_table(s.pos, s.face)
		_mark_current_stand()
		_place_minimap()
	else:
		rig.place(stands[me][0], stands[me][1])
	Game.sfx.play("link", null, true)
	_update_side_label()

func _update_side_label() -> void:
	if side_label == null:
		return
	side_label.text = "Playing for: %s" % ("Gold side" if me == 0 else "Red side")
	side_label.modulate = Color(0.95, 0.8, 0.4) if me == 0 else Color(0.95, 0.45, 0.4)
	side_label.global_position = table.to_global(Vector3(0, 1.36, 0))

func _holding_hand(i: int) -> Hand:
	for h in [rig.left, rig.right]:
		if coins.has(i) and h.held == coins[i]:
			return h
	return null

func _on_event(ev: Dictionary) -> void:
	arena.creature_event(ev)
	_alert_for(ev)
	var u := arena.unit * 100.0
	match ev.kind:
		"pulse":
			# no timer: you feel the pulse as new resources appear, with a tone and a ripple
			var layer: int = clampi(int(ev.esc), 1, 4)
			Game.sfx.play("pulse" if layer == 1 else "pulse%d" % layer, null, true)
			rig.left.rumble(0.25, 0.12)
			rig.right.rumble(0.25, 0.12)
			var h: Vector2 = sim.teams[max(me, 0)].hoard
			arena.puff(h.x, h.y, 40.0, Color(0.8, 0.95, 1.0), 110.0)
			_refresh_all_coins()
		"escalation":
			Game.sfx.music("escalation")
		"free_paid":
			if ev.team == me:
				_refresh_all_coins()
				if coins.has(ev.i):
					Game.sfx.play("paid", coins[ev.i].global_position)
		"pay":
			if ev.team == me and coins.has(ev.i):
				_refresh_all_coins()
				arena.gem_flight(me, ev.el, coins[ev.i].global_position)
				var hh := _holding_hand(ev.i)
				if hh != null:
					hh.rumble(0.7 if ev.done else 0.45, 0.12 if ev.done else 0.05)
				Game.sfx.play("paid" if ev.done else "pay", coins[ev.i].global_position)
		"deny":
			if ev.team == me:
				Game.sfx.play("deny")
				var hh2 := _holding_hand(ev.i)
				if hh2 != null:
					hh2.rumble(0.15, 0.03)
		"throw":
			if ev.team != me:
				var e2: Dictionary = sim.teams[1 - max(me, 0)].pouch[ev.i]
				var ec := TokenCoin.make(e2.tok, e2.sp, ev.i, false)
				ec.remove_from_group("grabbable")
				ec.remove_from_group("touchable")
				add_child(ec)
				ec.global_position = arena.to_world(sim.teams[1 - max(me, 0)].hoard.x, sim.teams[1 - max(me, 0)].hoard.y, 40.0)
				ec.fly_to(arena.to_world(ev.x, ev.y) + Vector3(0, 0.004, 0), 0.6, max(0.1, arena.unit * 120.0))
				enemy_coins[ev.i] = ec
			elif coins.has(ev.i):
				# settle exactly where the rules put it
				var c: TokenCoin = coins[ev.i]
				if c.mode != "flying":
					c.global_position = arena.to_world(ev.x, ev.y) + Vector3(0, 0.004, 0)
		"recall":
			pass
		"deploy":
			var cr = sim.creature_by_id(ev.id)
			if ev.team == me:
				if coins.has(ev.i):
					coins[ev.i].queue_free()
					coins.erase(ev.i)
				where[ev.i] = "alive"
			elif enemy_coins.has(ev.i):
				enemy_coins[ev.i].queue_free()
				enemy_coins.erase(ev.i)
			if cr != null:
				arena.puff(cr.x, cr.y, cr.z + cr.radius, Look.el_color(cr.sp.element), cr.radius * 3.0)
				Game.sfx.play("spawn", arena.to_world(cr.x, cr.y, cr.z), true, u)
		"hit":
			var t = sim.creature_by_id(ev.id)
			if t != null:
				if arena.views.has(t.id):
					arena.views[t.id].flash_hurt()
				arena.puff(t.x, t.y, t.z + t.radius, Color(1, 0.9, 0.8), t.radius * 1.2)
				if sim.tick % 3 == 0:
					Game.sfx.play("hit", arena.to_world(t.x, t.y, t.z), false, u)
		"death":
			for c2 in sim.creatures:
				if c2.id == ev.id:
					arena.puff(c2.x, c2.y, c2.z + c2.radius, Color(0.7, 0.7, 0.9), c2.radius * 3.5)
					Game.sfx.play("death", arena.to_world(c2.x, c2.y, c2.z), false, u)
			if ev.team == me and int(ev.i) >= 0 and where.get(ev.i) == "alive":
				# a defeated token returns to the pouch
				where[ev.i] = "pouch"
				pouch.put_back(ev.i)
			elif test_both and ev.team != me and int(ev.i) >= 0 and side_state.has(ev.team):
				var st: Dictionary = side_state[ev.team]
				if st.where.get(ev.i) == "alive":
					st.where[ev.i] = "pouch"
					st.contents.append(ev.i)
		"screech":
			var s = sim.creature_by_id(ev.id)
			if s != null:
				Game.sfx.play("screech", arena.to_world(s.x, s.y, s.z), false, u, true)
		"built", "stronghold":
			Game.sfx.play("link", null, false)
		"struct_down":
			Game.sfx.play("death", null, true)
		"shurgredan":
			Game.sfx.play("screech", null, true, 1.0, true)
		"steal":
			Game.sfx.play("deny" if ev.team != me else "coin")
		"relic_taken", "relic_dropped", "relic_returned", "relic_captured":
			Game.sfx.play("relic", null, true)
		"end":
			_show_result(ev)

## Short messages for what matters to you, with a buzz on your brace wrist.
func _alert_for(ev: Dictionary) -> void:
	if alerts == null or me < 0:
		return
	var mine: bool = int(ev.get("team", -9)) == me
	match ev.kind:
		"pulse":
			var units: Array = ev.units[me] if ev.units.size() > me else []
			if units.is_empty():
				return
			var n := {}
			for el in units:
				n[el] = int(n.get(el, 0)) + 1
			var parts := []
			for el in MatchSim.ELS:
				if n.has(el):
					parts.append("+%d %s" % [n[el], el])
			alerts.say("Pulse: " + ", ".join(parts), "info")
		"pay":
			if mine and ev.done:
				alerts.say("%s is paid: point at the field (or the map) and let go" % sim.teams[me].pouch[ev.i].tok.name, "good")
		"deploy":
			if mine:
				alerts.say("%s is alive" % sim.teams[me].pouch[ev.i].tok.name, "good")
		"death":
			if mine and int(ev.get("i", -1)) >= 0:
				alerts.say("Your %s fell. Its token is back in your pouch" % sim.teams[me].pouch[ev.i].tok.name, "bad")
		"relic_taken":
			alerts.say("Your side took a relic!" if mine else "Your relic was taken!", "good" if mine else "bad")
		"relic_dropped":
			alerts.say("A relic was dropped", "info")
		"relic_returned":
			alerts.say("A relic went home", "info")
		"built":
			if mine:
				var st = sim.structure_by_id(ev.get("id", ""))
				alerts.say("Built: %s" % (str(st.get("type", "a stronghold")) if st != null else "a stronghold"), "good")
		"struct_down":
			alerts.say("A stronghold fell", "info")

func _show_result(res: Dictionary) -> void:
	phase = "end"
	var won: bool = res.winner == me
	var draw: bool = res.winner < 0
	arena.set_result_glow(res.winner)
	Game.sfx.play("win" if won else "lose", null, true)
	Game.sfx.music("victory" if won else "defeat")
	# save the replay: seed + setup + input log
	var rep := sim.serialize_replay()
	DirAccess.make_dir_recursive_absolute("user://replays")
	var f := FileAccess.open("user://replays/last.replay", FileAccess.WRITE)
	if f != null:
		f.store_var(rep)
		f.close()
	Game.last_match = {"result": res.duplicate(), "request": req, "replay": rep, "stats": sim.teams[max(me, 0)].stats.duplicate(true)}
	var T: Dictionary = sim.teams[max(me, 0)]
	result_panel = Node3D.new()
	add_child(result_panel)
	var fwd := rig.head_forward()
	result_panel.global_position = rig.head_pos() + fwd * 1.1 + Vector3(0, -0.1, 0)
	var how := {"relic": "Relic carried home", "concede": "Conceded", "draw": "Draw", "time": "Time"}
	var txt := "%s\n%s  ·  %d:%02d\n\nTokens played: %d\nEliminations: %d\nResources earned: %d" % [
		"DRAW" if draw else ("VICTORY" if won else "DEFEAT"), how.get(res.how, res.how), int(res.time) / 60, int(res.time) % 60,
		T.stats.played.size(), T.stats.eliminations, T.stats.earned]
	if T.stats.relic_method != "":
		txt += "\n" + T.stats.relic_method
	if req.has("wager"):
		txt += "\n\nWager: " + str(req.wager.get("text", ""))
	WorldBuilder.label(txt, Vector3.ZERO, 0.0016, result_panel)
	var btn := PanelButton.make("Leave", Vector3(0, -0.28, 0), _leave)
	result_panel.add_child(btn)
	hint.visible = false
	if won:
		# rewards drop into a pouch beside your horde
		var h := arena.to_world(T.hoard.x - 70.0, T.hoard.y + 70.0)
		WorldBuilder.ball(0.06, h + Vector3(0, 0.06, 0), Color(0.5, 0.35, 0.2), self)

func _leave() -> void:
	if net != null:
		net.close()
		net.queue_free()
		Game.net = null
	Game.goto(req.get("return_to", MATCH_SCENE))
