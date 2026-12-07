class_name MatchSim
extends RefCounted
## The deterministic match simulation. Rules only: no nodes, no rendering, no
## input devices, no clocks. Ported from the 2D engine (js/engine/match.js) with
## the VR rule changes from the design document (section 2).
##
## - Fixed timestep (20 ticks a second). All randomness comes from the match seed.
## - Every input goes through queue_input() and is written to the input log.
##   A replay is the seed, the setup and that log, and reproduces the match exactly.
## - Positions are in simulation units on a 1600 x 1000 field; `z` is altitude.
##   The voted arena scale is visual only and never enters the rules.

const TICK := 0.05
const W := 1600.0
const H := 1000.0
const HOARD_R := 70.0
const RELIC_PICK_R := 26.0
const HOARD_KEEPOUT := 130.0
const CRUISE_Z := 120.0
const MELEE_Z := 34.0
const ELS := ["Fti", "Su", "Eldi", "Ular"]
const HOARDS := [Vector2(240, 500), Vector2(1360, 500)]

var cfg: Dictionary
var mode := "standard" # "standard" | "sandbox"
var seed_value: int
var rng: DyaRng
var species: Dictionary
var settings: Dictionary
var tick := 0
var time := 0.0
var over := false
var result := {}
var paused := false

var teams: Array = []
var creatures: Array = []
var projectiles: Array = []
var zones: Array = []
var relics: Array = []
var structures: Array = []
var pickups: Array = []
var remnants: Array = []
var pending_spawns: Array = []
var timeouts: Array = []
var api: MatchApi
var events: Array = [] # presentation feed; never read by the rules
var log: Array = []
var input_queue: Array = []
var replay_log: Array = []
var is_replay := false
var replay_ptr := 0

var pulse_index := 0
var next_pulse_at := 0.0
var last_pulse := {}
var last_combat_tick := 0
var last_esc := 1
var id_counter := 1
var seq_counter := 0
var _acc := 0.0

func _init(config: Dictionary, species_db: Dictionary) -> void:
	cfg = config
	species = species_db
	mode = cfg.get("mode", "standard")
	seed_value = int(cfg.get("seed", 1)) & 0xFFFFFFFF
	rng = DyaRng.new(seed_value)
	api = MatchApi.new(self)
	settings = {"pulse_interval": 8, "pulse_amount": 2, "chaos_interval": true, "chaos_amount": true, "scale": 0.01}
	settings.merge(cfg.get("settings", {}), true)
	if cfg.has("replay_log"):
		is_replay = true
		replay_log = cfg.replay_log
	var tcfg: Array = cfg.get("teams", [])
	for i in tcfg.size():
		var t: Dictionary = tcfg[i]
		var res := {"Fti": 0, "Su": 0, "Eldi": 0, "Ular": 0}
		for k in int(t.get("start_resources", 0)):
			res[ELS[k % 4]] += 1
		var pouch := []
		for tok in t.get("pouch", []):
			var sp: Dictionary = species[tok.species]
			pouch.append({"tok": tok, "sp": sp, "state": "pouch", "cost": DyaToken.cost_vec(tok, sp),
				"paid": {"Fti": 0, "Su": 0, "Eldi": 0, "Ular": 0}, "extra_paid": 0, "deaths": 0, "x": 0.0, "y": 0.0})
		teams.append({
			"idx": i, "name": t.get("name", "Player %d" % (i + 1)), "controller": t.get("controller", "human"),
			"ai_skill": float(t.get("ai_skill", 0.6)), "hoard": HOARDS[i], "resources": res, "pouch": pouch,
			"start_resources": int(t.get("start_resources", 0)),
			"stats": {"played": [], "eliminations": 0, "earned": 0, "relic_method": ""},
			"ai": {"next_think": 2.0 + i + float(t.get("ai_warmup", 0.0)), "focus": -1},
			"ai_rng": DyaRng.new(seed_value ^ ((i + 1) * 0x9E3779B9)),
		})
	if mode == "standard":
		for i in teams.size():
			var h: Vector2 = teams[i].hoard
			relics.append({"owner": i, "x": h.x, "y": h.y - 26.0, "home_x": h.x, "home_y": h.y - 26.0,
				"carrier": -1, "carrier_team": -1, "captured": false, "captured_by": -1})
		next_pulse_at = float(rng.pick(DyaEconomy.PULSE_INTERVALS)) if settings.chaos_interval else float(settings.pulse_interval)

# ---------------------------------------------------------------- inputs

## Inputs (all plain dictionaries so they serialise into the log):
##   {type="pay", i, el}        rub one jewel: spend one resource toward pouch token i
##   {type="throw", i, x, y}    the coin lands on the field (it may be unpaid)
##   {type="recall", i}         walk out and pick the coin back up
##   {type="spawn", i}          laser-point and press: a thrown, fully paid token comes alive
##   {type="concede"}
## Sandbox only:
##   {type="sb_place", i, team, x, y} {type="sb_move", id, x, y} {type="sb_hold", id, on} {type="sb_remove", id}
func queue_input(team: int, input: Dictionary) -> void:
	if is_replay or over:
		return
	seq_counter += 1
	input = input.duplicate()
	for k in ["x", "y"]:
		if input.has(k):
			input[k] = roundf(float(input[k])) # whole units keep saved logs exact
	input_queue.append({"tick": tick + 1, "team": team, "input": input, "seq": seq_counter})

## Networked play: the host stamps every input with the tick it applies on, so
## every machine applies the same inputs in the same order.
func schedule_input(team: int, input: Dictionary, at_tick: int, seq: int) -> void:
	input = input.duplicate()
	for k in ["x", "y"]:
		if input.has(k):
			input[k] = roundf(float(input[k]))
	input_queue.append({"tick": at_tick, "team": team, "input": input, "seq": seq})

func entry_paid(e: Dictionary) -> bool:
	for el in ELS:
		if e.paid[el] < e.cost[el]:
			return false
	return e.extra_paid >= e.deaths

func entry_due(e: Dictionary) -> int:
	var n: int = e.deaths - e.extra_paid
	for el in ELS:
		n += e.cost[el] - e.paid[el]
	return n

func clamp_throw(team: int, sp: Dictionary, x: float, y: float) -> Vector2:
	var p := Vector2(clampf(x, 20.0, W - 20.0), clampf(y, 20.0, H - 20.0))
	var own: Vector2 = teams[team].hoard
	var reach := float(sp.get("throw_reach", 650))
	if p.distance_to(own) > reach:
		p = own + (p - own).normalized() * reach
	for t in teams:
		if t.idx == team:
			continue
		var eh: Vector2 = t.hoard
		if p.distance_to(eh) < HOARD_KEEPOUT:
			var dir := (p - eh).normalized() if p.distance_to(eh) > 0.001 else Vector2(-1, 0)
			p = eh + dir * HOARD_KEEPOUT
		# a finished enemy wall ring seals the ground inside it (a Malsti Punk blinks in anyway)
		if sp.id != "malsti_punk" and not structures.is_empty():
			var enc = wall_enclosure(t.idx)
			if enc != null and p.x > enc.min_x and p.x < enc.max_x and p.y > enc.min_y and p.y < enc.max_y:
				var dl: float = p.x - enc.min_x
				var dr: float = enc.max_x - p.x
				var dt: float = p.y - enc.min_y
				var db: float = enc.max_y - p.y
				var mn: float = min(min(dl, dr), min(dt, db))
				if mn == dl: p.x = enc.min_x - 16.0
				elif mn == dr: p.x = enc.max_x + 16.0
				elif mn == dt: p.y = enc.min_y - 16.0
				else: p.y = enc.max_y + 16.0
	return p

func _apply_input(team: int, input: Dictionary) -> void:
	var T: Dictionary = teams[team]
	var type: String = input.get("type", "")
	if type == "concede":
		_finish(1 - team, "concede")
		return
	if type == "pay_free":
		# free-play testing only: a token costs nothing
		if cfg.get("free_play", false):
			var i: int = int(input.get("i", -1))
			if i >= 0 and i < T.pouch.size():
				var e: Dictionary = T.pouch[i]
				for el in ELS:
					e.paid[el] = int(e.cost[el])
				e.extra_paid = int(e.deaths)
				_ev("free_paid", {"team": team, "i": i})
		return
	if type == "fill":
		# free-play testing only: top up the side's resources
		if cfg.get("free_play", false):
			for el in ELS:
				T.resources[el] += 10
			_ev("pulse", {"index": pulse_index, "units": [[], []], "esc": 1, "fill": team})
		return
	if type.begins_with("sb_"):
		_apply_sandbox(team, input)
		return
	var i := int(input.get("i", -1))
	if i < 0 or i >= T.pouch.size():
		return
	var e: Dictionary = T.pouch[i]
	match type:
		"pay":
			if e.state == "field":
				return
			var el: String = input.get("el", "")
			if not ELS.has(el) or T.resources[el] <= 0:
				_ev("deny", {"team": team, "i": i, "why": "no_resource"})
				return
			if e.paid[el] < e.cost[el]:
				e.paid[el] += 1
			elif e.extra_paid < e.deaths:
				e.extra_paid += 1 # additional cost after a defeat: any resource
			else:
				_ev("deny", {"team": team, "i": i, "why": "not_needed"})
				return
			T.resources[el] -= 1
			_ev("pay", {"team": team, "i": i, "el": el, "done": entry_paid(e)})
		"throw":
			if e.state != "pouch":
				return
			var p := clamp_throw(team, e.sp, float(input.get("x", 0.0)), float(input.get("y", 0.0)))
			e.state = "thrown"
			e.x = p.x
			e.y = p.y
			_ev("throw", {"team": team, "i": i, "x": p.x, "y": p.y})
		"recall":
			if e.state != "thrown":
				return
			e.state = "pouch"
			_ev("recall", {"team": team, "i": i})
		"spawn":
			if e.state != "thrown":
				return
			if not entry_paid(e):
				_ev("deny", {"team": team, "i": i, "why": "unpaid"})
				return
			e.state = "field"
			T.stats.played.append(e.tok.species)
			var c := spawn_creature(e.tok, e.sp, team, e.x, e.y)
			c.entry = i
			_ev("deploy", {"team": team, "i": i, "id": c.id})

func _apply_sandbox(team: int, input: Dictionary) -> void:
	if mode != "sandbox":
		return
	match input.type:
		"sb_place":
			var side := int(input.get("team", team))
			var T: Dictionary = teams[side]
			var i := int(input.i)
			if i < 0 or i >= T.pouch.size() or T.pouch[i].state == "field":
				return
			var e: Dictionary = T.pouch[i]
			e.state = "field"
			var c := spawn_creature(e.tok, e.sp, side, float(input.x), float(input.y))
			c.entry = i
			_ev("deploy", {"team": side, "i": i, "id": c.id})
		"sb_move":
			var c = creature_by_id(int(input.id))
			if c != null:
				c.x = float(input.x)
				c.y = float(input.y)
				c.intent = {}
		"sb_hold":
			var c = creature_by_id(int(input.id))
			if c != null:
				c.held = bool(input.on)
		"sb_remove":
			var c = creature_by_id(int(input.id))
			if c != null:
				c.dead = true
				c.dead_tick = tick
				c.removed = true
				if c.entry >= 0:
					teams[c.team].pouch[c.entry].state = "pouch"
				_ev("remove", {"id": c.id})

# ---------------------------------------------------------------- stepping

## Advance by real time. Presentation calls this every frame.
func step(dt: float) -> void:
	if over or paused:
		return
	_acc += min(dt, 0.25)
	while _acc >= TICK:
		_acc -= TICK
		do_tick()
		if over:
			break

func do_tick() -> void:
	if over:
		return
	tick += 1
	time = tick * TICK

	if not input_queue.is_empty():
		var due := []
		var keep := []
		for q in input_queue:
			if q.tick <= tick:
				due.append(q)
			else:
				keep.append(q)
		input_queue = keep
		due.sort_custom(func(a, b):
			if a.tick != b.tick: return a.tick < b.tick
			if a.team != b.team: return a.team < b.team
			return a.seq < b.seq)
		for q in due:
			log.append({"t": tick, "team": q.team, "i": q.input})
			_apply_input(q.team, q.input)
			if over:
				return
	if is_replay:
		while replay_ptr < replay_log.size() and int(replay_log[replay_ptr].t) <= tick:
			var r: Dictionary = replay_log[replay_ptr]
			replay_ptr += 1
			_apply_input(int(r.team), r.i)
			if over:
				return

	if mode == "standard" and time >= next_pulse_at:
		_do_pulse()

	if mode == "standard" and not is_replay:
		for T in teams:
			if T.controller == "ai":
				MatchAI.think(self, T)

	_tick_creatures()
	_check_end()

func _do_pulse() -> void:
	pulse_index += 1
	var esc := DyaEconomy.escalation_mult(time)
	if esc != last_esc:
		last_esc = esc
		_ev("escalation", {"mult": esc})
	var interval: int = settings.pulse_interval
	var amount: int = settings.pulse_amount
	if settings.chaos_interval:
		interval = rng.pick(DyaEconomy.PULSE_INTERVALS)
	if settings.chaos_amount:
		amount = rng.pick(DyaEconomy.PULSE_AMOUNTS)
	next_pulse_at = time + interval
	# Both players always get the same number, but not always the same types.
	var n := amount * esc
	var gained := []
	var zik := zikhron()
	for T in teams:
		var units := []
		for k in n:
			units.append(rng.pick(ELS))
		# creatures that bring in resources of their own (2D rules)
		for c in creatures:
			if c.dead or c.team != T.idx:
				continue
			if c.species == "karnen":
				var hn := roundi(float(c.vars.get("harvestOutput", 1.0)) * float(c.vars.get("workEthic", 1.0)))
				for k in hn:
					units.append(rng.pick(ELS))
				c.mem["farm_pulses"] = int(c.mem.get("farm_pulses", 0)) + 1
				if int(c.mem.farm_pulses) % 2 == 0 and _free_pickups() < 12:
					pickups.append({"id": id_counter, "kind": "food", "x": clampf(c.x + rng.range_f(-34, 34), 20, W - 20), "y": clampf(c.y + rng.range_f(-30, 30), 20, H - 20), "potency": 0.25, "born": tick, "carrier": -1})
					id_counter += 1
			if c.species == "rubbermcfly" or (float(c.vars.get("resourceCount", 0)) > 0.0 and c.species != "karnen"):
				var bonus := 1 if zik and (c.species == "rubbermcfly" or c.tags.has("generator")) else 0
				var gn := roundi(float(c.vars.get("resourceCount", 0))) + bonus
				if not c.mem.has("gen_el"):
					c.mem["gen_el"] = c.sp.element if ELS.has(c.sp.element) else rng.pick(ELS)
				for k in gn:
					units.append(rng.pick(ELS) if c.picks.get("resourceTypes", "") == "multi" else c.mem.gen_el)
			if c.species == "stryx" and float(c.vars.get("absorbRate", 0.0)) > 0.2:
				units.append("Ular")
		for el in units:
			T.resources[el] += 1
		T.stats.earned += units.size()
		gained.append(units)
	last_pulse = {"index": pulse_index, "amount": n, "esc": esc}
	# pulse-driven creature systems
	for c in creatures.duplicate():
		if c.dead:
			continue
		if c.species == "big_momma_kofi" and c.phase != "mobile" and species.has("kofi"):
			var kt := DyaToken.mint(species.kofi, rng, {"origin": "spawn"})
			kt.vars["vigor"] = float(c.vars.get("kofiQuality", 0.5))
			var k2 := spawn_creature(kt, species.kofi, c.team, c.x + rng.range_f(-30, 30), c.y + rng.range_f(-30, 30))
			k2["spawned_by_pulse"] = true
		if c.species == "sprengju_shaving" and species.has("sprengju"):
			var hosts := []
			for o in creatures:
				if not o.dead and o.species == "ju_field" and dist(c, o) < float(c.vars.get("conversionRange", 120)):
					hosts.append(o)
			if not hosts.is_empty():
				var cn := roundi(2.0 * float(settings.pulse_amount) * float(c.vars.get("efficiency", 0.5)))
				for k in cn:
					var host: Dictionary = rng.pick(hosts)
					if not host.mem.has("ju_left"):
						host.mem["ju_left"] = roundi(float(host.vars.get("fieldSize", 8)))
					if int(host.mem.ju_left) <= 0:
						continue
					host.mem.ju_left = int(host.mem.ju_left) - 1
					var st := DyaToken.mint(species.sprengju, rng, {"origin": "spawn"})
					var s2 := spawn_creature(st, species.sprengju, c.team, host.x + rng.range_f(-40, 40), host.y + rng.range_f(-30, 30))
					s2["spawned_by_pulse"] = true
	for p in pending_spawns:
		p.pulses_left -= 1
	_ev("pulse", {"index": pulse_index, "units": gained, "esc": esc})
	# Naga growth on pulse-count milestones (2D July update).
	var grow_every := 3 if interval >= 4 else (4 if interval == 3 else (5 if interval == 2 else 6))
	for c in creatures:
		if c.dead or not c.naga:
			continue
		c.growth_pulses += 1
		if c.growth_pulses >= grow_every:
			c.growth_pulses = 0
			if c.heads_left < c.head_count:
				c.heads_left += 1
				c.hp = min(c.max_hp, c.hp + c.max_hp * 0.12)
				_ev("head", {"id": c.id, "heads": c.heads_left})
			elif c.head_count < 5:
				c.head_count += 1
				c.heads_left += 1
				c.max_hp = roundf(c.max_hp * 1.08)
				c.hp = min(c.max_hp, c.hp + c.max_hp * 0.1)
				_ev("head", {"id": c.id, "heads": c.heads_left})

# ---------------------------------------------------------------- creatures

# ---------------------------------------------------------------- creatures (ported from the 2D engine)

func spawn_creature(tok: Dictionary, sp: Dictionary, team: int, x: float, y: float) -> Dictionary:
	var size_idx: int = tok.size_idx
	var tags: Array = sp.get("tags", [])
	var feats = sp.get("2d_features", {})
	if typeof(feats) != TYPE_DICTIONARY:
		feats = {}
	var heads := int(tok.picks.get("headCount", 1))
	var flyer := tags.has("flyer") or bool(feats.get("hover", false))
	var c := {
		"id": id_counter, "tok": tok, "sp": sp, "species": sp.id, "name": tok.name, "team": team, "side": team,
		"x": clampf(x, 20.0, W - 20.0), "y": clampf(y, 20.0, H - 20.0), "z": CRUISE_Z if flyer else 0.0,
		"home_x": x, "home_y": y, "facing": Vector2(1 if team == 0 else -1, 0),
		"size_idx": size_idx, "radius": body_radius(sp, size_idx),
		"max_hp": float(tok.stats.hp), "hp": float(tok.stats.hp), "dmg": float(tok.stats.dmg),
		"speed": float(tok.stats.speed), "attack_range": float(sp.get("attack_range", 20)),
		"attack_cd": 0.0, "state": "idle", "vars": tok.vars.duplicate(), "picks": tok.picks, "mem": {},
		"energy": int(tok.behavior_value), "age": float(tok.age), "buffs": [],
		"dead": false, "dead_tick": 0, "removed": false, "held": false, "spawn_tick": tick, "spawn_time": time,
		"stunned_until": 0, "carrying_relic": false, "last_attacker": -1, "last_hit_tick": -9999,
		"flyer": flyer, "naga": tags.has("naga"), "sentient": tags.has("sentient"), "tags": tags, "features": feats,
		"head_count": heads, "heads_left": heads, "growth_pulses": 0,
		"tether_tol": float(sp.get("tether", 120)), "tether_frac": 0.0,
		"entry": -1, "intent": {}, "camo_until": 0, "fortified_until": 0,
		"rooted": false, "on_tower": "", "in_hut": "", "riding": false, "mounted_on": -1,
		"heat": float(tok.vars.get("heat", 0.0)), "frenzy": 0.0, "quiver": roundi(float(tok.vars.get("quiver", 0))),
		"match_xp": 0.0, "phase": "breeding" if sp.get("behavior", "") == "big_momma_kofi" else "",
		"mountable": tags.has("mount"), "rider": -1, "has_rider": false, "rider_protect": 0.0, "bond": 0, "bond_tick": 0,
	}
	if c.mountable:
		c["riderless_behavior"] = sp.get("2d_riderlessBehavior", sp.get("behavior", ""))
		c["ridden_behavior"] = sp.get("2d_riddenBehavior", "mounted_eikar")
		c["mount_base"] = {"hp": c.max_hp, "dmg": c.dmg, "range": c.attack_range, "speed": c.speed}
	# rooted kinds anchor where they land
	if bool(feats.get("rootsOnDeploy", false)) or bool(feats.get("stationary", false)) or bool(feats.get("rooted", false)) or tags.has("rooted") or ["stryx", "albali_aagac", "ju_field", "sprengju", "sprengju_shaving", "skith_grass", "albali_bud", "albali_fruit"].has(sp.id):
		c.rooted = true
		c.z = 0.0
		c.flyer = false
	if sp.get("behavior", "") == "gynge":
		c.state = "dormant"
	id_counter += 1
	creatures.append(c)
	return c

## Body radius in field units: the creature's true size (life-size metres), smaller for
## smaller size classes of its kind. Kinds with no true size use the 2D size-class radius.
static func body_radius(sp: Dictionary, size_idx: int) -> float:
	var life: Dictionary = sp.get("life", {})
	if not life.has("radius_m"):
		return float(DyaEconomy.SIZE_RADIUS[size_idx])
	var top: int = clampi(int(sp.size[1]), 0, 4)
	var rel: float = float(DyaEconomy.SIZE_RADIUS[size_idx]) / float(DyaEconomy.SIZE_RADIUS[top])
	return max(1.0, float(life.radius_m) / DyaEconomy.LIFE_UNIT * rel)

func creature_by_id(id: int):
	if id < 0:
		return null
	for c in creatures:
		if c.id == id and not c.dead:
			return c
	return null

func dist(a, b) -> float:
	return Vector2(a.x, a.y).distance_to(Vector2(b.x, b.y))

func hostile(c: Dictionary, o: Dictionary) -> bool:
	return c.side != o.side

func is_targetable(o: Dictionary) -> bool:
	return not o.dead and not o.riding and o.on_tower == "" and o.in_hut == "" and not o.tags.has("inert")

## Nearest living, targetable enemy within `range_u` that passes `pred` (optional).
func nearest_enemy(c: Dictionary, range_u: float, pred: Callable = Callable()):
	var best = null
	var bd := range_u
	for o in creatures:
		if o.side == c.side or not is_targetable(o):
			continue
		if o.camo_until > tick and dist(c, o) > 34.0:
			continue
		if pred.is_valid() and not pred.call(o):
			continue
		var d := dist(c, o)
		if d < bd:
			bd = d
			best = o
	return best

func enemies_of(team: int) -> Array:
	var out := []
	for o in creatures:
		if not o.dead and o.team != team:
			out.append(o)
	return out

func allies_of(team: int) -> Array:
	var out := []
	for o in creatures:
		if not o.dead and o.team == team:
			out.append(o)
	return out

func buff_mul(c: Dictionary, k: String) -> float:
	var m := 1.0
	for b in c.buffs:
		m *= float(b.get(k, 1.0))
	return m

func is_smart(c: Dictionary) -> bool:
	return c.sp.has("2d_eikarLayer") or c.sp.has("2d_keiliaLayer") or c.has_rider or c.sp.get("behavior", "") == "karnen" or c.species == "su_naga" or float(c.vars.get("intelligence", 0.0)) > 0.75

func zikhron() -> bool:
	return int(floor(time / 60.0)) % 5 == 4

func _tick_creatures() -> void:
	for c in creatures:
		if c.dead or c.held or c.riding and false:
			continue
		if c.stunned_until > tick:
			c.state = "hurt"
			if c.carrying_relic:
				_drop_relic(c, "stun")
			continue
		if (tick + c.id) % 6 == 0:
			c.intent = {}
			Behaviors2D.think(self, api, c)
			if c.team != -1 and not c.rooted and not c.riding and is_smart(c) and not c.tags.has("sentient"):
				_smart_relic(c)
			# a fighting flyer that a tower is shooting turns and presses the tower
			if c.mem.has("tower_aggro") and tick - int(c.mem.get("tower_aggro_at", 0)) < roundi(5.0 / TICK):
				var tw = structure_by_id(c.mem.tower_aggro)
				if tw != null:
					c.intent = {"move": {"x": tw.x, "y": tw.y, "run": true}, "state": "attack"}
				else:
					c.mem.erase("tower_aggro")
		_exec_intent(c)
	_update_mounting()
	_step_projectiles()
	_step_zones()
	_step_misc()

func _smart_relic(c: Dictionary) -> void:
	if c.carrying_relic:
		var own: Vector2 = teams[c.team].hoard
		c.intent.erase("attack_target")
		c.intent["move"] = {"x": own.x, "y": own.y, "run": true}
		return
	if c.intent.has("attack_target") or c.hp < c.max_hp * 0.4 or nearest_enemy(c, 160.0) != null:
		return
	var rl = enemy_relic(c.team)
	if rl == null or rl.carrier >= 0 or rl.captured:
		return
	var d := Vector2(c.x, c.y).distance_to(Vector2(rl.x, rl.y))
	c.intent["move"] = {"x": rl.x, "y": rl.y, "run": d < 260.0}
	if d < RELIC_PICK_R + c.radius:
		pick_relic(c)

func _exec_intent(c: Dictionary) -> void:
	var it: Dictionary = c.intent
	if c.attack_cd > 0.0:
		c.attack_cd -= TICK
	var keep := []
	for b in c.buffs:
		if int(b.until) > tick:
			keep.append(b)
	c.buffs = keep
	if c.species == "tyndael":
		c.heat = max(0.05, c.heat - TICK * 0.008 / max(0.2, float(c.vars.get("flameSustain", 1.0))))
		if tick % 20 == 0 and c.heat > 0.6:
			for o in creatures:
				if not o.dead and o.side != c.side and dist(c, o) < 46.0:
					damage(o, 1.5, c, {"no_anim": true})
	if c.frenzy > 0.0:
		c.frenzy = max(0.0, c.frenzy - TICK * 0.05)
	var target = it.get("attack_target")
	if target != null and (target.dead or not is_targetable(target)):
		target = null
	# altitude: flyers cruise, and drop to their prey to strike
	if c.flyer:
		var want_z := CRUISE_Z
		if target != null and dist(c, target) < 220.0 + c.radius:
			want_z = target.z
		if it.get("land", false):
			want_z = 0.0
		c.z = move_toward(c.z, want_z, 140.0 * (1.6 if it.get("rush", false) else 1.0) * TICK)
	var mv = it.get("move")
	var free_to_move: bool = not c.rooted and c.on_tower == "" and c.in_hut == "" and not c.riding
	if mv != null and free_to_move:
		var spd: float = c.speed * (1.45 if mv.get("run", false) else 1.0) * buff_mul(c, "speedMul")
		if c.carrying_relic or (c.rider >= 0 and _rider_carrying(c)):
			spd *= (float(c.vars.get("carrySpeed", 0.2)) / 1.5 * 5.0) if c.tags.has("thief") else 0.45
		if c.species == "mikolo_moko" and not c.carrying_relic:
			spd *= float(c.vars.get("sprint", 1.3))
		if c.species == "tyndael":
			spd *= 0.7 + c.heat * 0.6
		if c.species == "harkal":
			spd *= 1.0 + c.frenzy * 0.4
		if in_bog(c) and not c.flyer:
			spd *= 0.45
		var dx: float = float(mv.x) - c.x
		var dy: float = float(mv.y) - c.y
		var d := sqrt(dx * dx + dy * dy)
		if d > 3.0:
			c.x += dx / d * spd * TICK
			c.y += dy / d * spd * TICK
			if c.species == "malsti_punk" and d > 12.0:
				var wob := sin(time * 7.0 + c.id) * 0.85
				c.x += (-dy / d) * spd * TICK * wob
				c.y += (dx / d) * spd * TICK * wob
			_face(c, dx, dy)
			c.state = "run" if mv.get("run", false) else "walk"
		else:
			c.state = "idle"
	elif target == null:
		if it.has("state"):
			c.state = it.state
		elif c.state != "dormant" and c.state != "special":
			c.state = "idle"
	if target != null:
		var d2 := dist(c, target)
		var reach: float = c.attack_range + c.radius + target.radius
		var dz: float = absf(c.z - target.z)
		if d2 <= reach and dz <= MELEE_Z + c.radius + target.radius:
			c.state = "attack"
			_face(c, target.x - c.x, target.y - c.y)
			if c.attack_cd <= 0.0:
				c.attack_cd = 1.0 / (float(c.vars.get("tongueSpeed", 1.0)) * (1.0 + c.frenzy if c.species == "harkal" else 1.0) * buff_mul(c, "atkSpeedMul"))
				var dmg: float = c.dmg * buff_mul(c, "dmgMul") * float(it.get("dmg_mul", 1.0)) * (1.0 + min(0.2, floor(c.match_xp / 100.0) * 0.02))
				if c.species == "tyndael":
					dmg *= 0.7 + c.heat * 0.7
				if it.get("use_breath", false) and c.heads_left > 1:
					dmg *= 1.25
				damage(target, dmg, c)
				_ev("attack", {"id": c.id, "target": target.id})
				if c.species == "harkal":
					c.frenzy = min(1.0, c.frenzy + 0.15)
				if c.species == "tyndael":
					c.heat = min(1.0, c.heat + 0.05)
		elif free_to_move:
			var spd2: float = c.speed * (1.5 if it.get("rush", false) else 1.15) * buff_mul(c, "speedMul")
			if c.species == "tyndael":
				spd2 *= 0.7 + c.heat * 0.6
			if c.carrying_relic:
				spd2 *= 0.45
			c.x += (target.x - c.x) / max(0.01, d2) * spd2 * TICK
			c.y += (target.y - c.y) / max(0.01, d2) * spd2 * TICK
			_face(c, target.x - c.x, target.y - c.y)
			c.state = "run" if it.get("rush", false) else "walk"
		else:
			c.state = "idle"
	# a Domestic Punk's passive water breath brings in Su on its own rhythm
	if (c.species == "domestic_punk" or (c.species == "wild_punk" and int(c.picks.get("hasBreath", 0)) == 1)) and mode == "standard":
		if not c.mem.has("breath_at"):
			c.mem["breath_at"] = time + float(c.vars.get("breathCooldown", 12))
		if time >= float(c.mem.breath_at):
			c.mem.breath_at = time + float(c.vars.get("breathCooldown", 12))
			c.mem["breath_acc"] = float(c.mem.get("breath_acc", 0.0)) + float(c.picks.get("breathTier", 1)) * 0.5
			if c.mem.breath_acc >= 1.0:
				c.mem.breath_acc -= 1.0
				teams[c.team].resources.Su += 1
				_ev("breath_su", {"id": c.id, "team": c.team})
	# a Chemist Eikar lobs a piece of something onto the field now and then
	if c.sp.get("behavior", "") == "chemist":
		if not c.mem.has("chem_at"):
			c.mem["chem_at"] = time + 10.0
		if time >= float(c.mem.chem_at):
			c.mem.chem_at = time + 14.0
			if _free_pickups() < 12:
				pickups.append({"id": id_counter, "kind": "chem", "x": clampf(c.x + rng.range_f(-110, 110), 20, W - 20), "y": clampf(c.y + rng.range_f(-90, 90), 20, H - 20), "potency": rng.range_f(0.25, 0.5), "born": tick, "carrier": -1})
				id_counter += 1
	# Sprengju and buff-fruit: any creature that steps on one eats it
	if not c.tags.has("passive") and not c.rooted and tick % 10 == 0:
		for o in creatures:
			if o.dead or o == c or not (o.species == "sprengju" or o.features.has("fruit")):
				continue
			if dist(c, o) < c.radius + 12.0 and c.z <= MELEE_Z:
				o.dead = true
				o.dead_tick = tick
				var pot := float(o.vars.get("potency", 0.3))
				var fruit = o.features.get("fruit", "")
				if fruit == "":
					c.buffs.append({"dmgMul": 1.0 + pot, "speedMul": 1.0 + pot * 0.5, "until": tick + roundi(10.0 / TICK)})
					c.hp = min(c.max_hp, c.hp + c.max_hp * pot * 0.3)
				elif fruit == "strike": c.buffs.append({"dmgMul": 1.0 + pot * 1.4, "until": tick + roundi(12.0 / TICK)})
				elif fruit == "pace": c.buffs.append({"speedMul": 1.0 + pot * 1.3, "until": tick + roundi(12.0 / TICK)})
				elif fruit == "mend": c.hp = min(c.max_hp, c.hp + c.max_hp * (0.2 + pot * 0.5))
				elif fruit == "guard": c.buffs.append({"armorMul": max(0.55, 1.0 - pot * 1.2), "until": tick + roundi(12.0 / TICK)})
				_ev("buff", {"id": c.id})
				break
	# field morsels: eat when hungry; the smart carry food to those who need it
	if not c.tags.has("passive") and tick % 10 == 0 and not pickups.is_empty():
		_handle_pickups(c)
	if c.species == "makari_swarm":
		c.dmg = float(c.tok.stats.dmg) * max(0.15, c.hp / max(1.0, c.max_hp))

func _rider_carrying(c: Dictionary) -> bool:
	var r = creature_by_id(c.rider)
	return r != null and r.carrying_relic

func _free_pickups() -> int:
	var n := 0
	for pk in pickups:
		if pk.carrier < 0:
			n += 1
	return n

func _handle_pickups(c: Dictionary) -> void:
	var carried = null
	for pk in pickups:
		if pk.carrier == c.id:
			carried = pk
	if carried != null:
		carried.x = c.x
		carried.y = c.y
		var target = null
		for o in creatures:
			if o.dead or o == c or o.side != c.side or o.hp >= o.max_hp * 0.7 or dist(c, o) > 70.0:
				continue
			if target == null or (o.mountable and not target.mountable):
				target = o
		if target != null:
			pickups.erase(carried)
			target.hp = min(target.max_hp, target.hp + target.max_hp * float(carried.potency))
			_ev("heal", {"id": target.id})
		elif c.hp < c.max_hp * 0.6:
			pickups.erase(carried)
			c.hp = min(c.max_hp, c.hp + c.max_hp * float(carried.potency))
		return
	for pk in pickups:
		if pk.carrier >= 0 or Vector2(c.x, c.y).distance_to(Vector2(pk.x, pk.y)) > c.radius + 14.0:
			continue
		if pk.kind == "chem":
			pickups.erase(pk)
			var roll: String = rng.pick(["strike", "pace", "guard", "mend"])
			var p := float(pk.potency)
			if roll == "strike": c.buffs.append({"dmgMul": 1.0 + p * 1.4, "until": tick + roundi(12.0 / TICK)})
			elif roll == "pace": c.buffs.append({"speedMul": 1.0 + p * 1.2, "until": tick + roundi(12.0 / TICK)})
			elif roll == "guard": c.buffs.append({"armorMul": max(0.55, 1.0 - p), "until": tick + roundi(12.0 / TICK)})
			else: c.hp = min(c.max_hp, c.hp + c.max_hp * p)
			_ev("buff", {"id": c.id})
		elif c.hp < c.max_hp * 0.8:
			pickups.erase(pk)
			c.hp = min(c.max_hp, c.hp + c.max_hp * float(pk.potency))
			_ev("heal", {"id": c.id})
		elif is_smart(c):
			pk.carrier = c.id
		return

func _face(c: Dictionary, dx: float, dy: float) -> void:
	if absf(dx) + absf(dy) > 0.001:
		c.facing = Vector2(dx, dy).normalized()

func in_bog(c: Dictionary) -> bool:
	for z in zones:
		if z.kind == "bog" and z.team != c.team and Vector2(c.x, c.y).distance_to(Vector2(z.x, z.y)) < z.r:
			return true
	return false

func in_water(c: Dictionary) -> bool:
	for z in zones:
		if z.kind == "water" and Vector2(c.x, c.y).distance_to(Vector2(z.x, z.y)) < z.r:
			return true
	return false

## Damage, with the 2D game's mitigations: dodges, shells and plates, guard
## buffs, a Naga's near-invincible first head, a rider shielding its mount.
## Teammates never harm each other.
func damage(t: Dictionary, amount: float, source, opts: Dictionary = {}) -> void:
	if t.dead or over or amount <= 0.0:
		return
	if source != null and source != t and source.side == t.side:
		return
	if t.riding or t.on_tower != "" or t.in_hut != "":
		return
	var dodge := float(t.vars.get("dodge", 0.0))
	if t.species == "malsti_punk": dodge = max(dodge, 0.9)
	elif t.species == "wild_punk" and not t.vars.has("dodge"): dodge = 0.4
	if dodge > 0.0 and rng.next() < dodge:
		_ev("dodge", {"id": t.id})
		return
	last_combat_tick = tick
	var dmg := amount
	if t.vars.has("plateThickness"): dmg /= float(t.vars.plateThickness)
	if t.vars.has("shellDurability"): dmg /= float(t.vars.shellDurability)
	if t.vars.has("scarToughness"): dmg *= 1.0 - float(t.vars.scarToughness) * 0.5
	if t.vars.has("hairArmor") and source != null:
		var from_behind: bool = (source.x - t.x) * t.facing.x + (source.y - t.y) * t.facing.y < 0.0
		if from_behind: dmg *= 1.0 - float(t.vars.hairArmor)
	if t.fortified_until > tick: dmg *= 0.85
	for b in t.buffs:
		if b.has("armorMul"): dmg *= float(b.armorMul)
	if t.naga:
		if t.hp <= t.max_hp * 0.55 or t.head_count == 1:
			dmg *= 0.16 # the first head is near-invincible
	if t.has_rider and t.rider_protect > 0.0:
		dmg *= 1.0 - t.rider_protect
	dmg = max(0.2, dmg)
	t.hp -= dmg
	if source != null and not source.dead:
		source.match_xp += dmg * 0.5
	t.match_xp += dmg * 0.25
	t.last_hit_tick = tick
	t.last_attacker = source.id if source != null else -1
	if t.state != "attack":
		t.state = "hurt"
	_ev("hit", {"id": t.id, "amount": dmg, "src": source.id if source != null else -1})
	# an Albali Byrd's horn film burns whoever strikes it at close range
	if t.features.get("horns", false) and source != null and not source.dead and dist(t, source) < t.attack_range + t.radius + source.radius + 8.0:
		var film := float(t.vars.get("filmPotency", 0.0))
		if film > 0.0 and not opts.get("film", false):
			damage(source, film * 0.4, t, {"film": true, "no_anim": true})
	if t.species == "harkal":
		t.frenzy = min(1.0, t.frenzy + 0.2)
	if t.naga and t.head_count > 1:
		var per: float = t.max_hp * 0.45 / float(t.head_count - 1)
		var lost: int = mini(t.head_count - 1, int(floor((t.max_hp - max(t.hp, t.max_hp * 0.55)) / per)))
		var left: int = t.head_count - lost
		if left < t.heads_left:
			t.heads_left = left
			_ev("head", {"id": t.id, "heads": left})
	# a heavy blow (45% of its health in one hit) jars a carried Relic loose
	if t.carrying_relic and t.hp > 0.0 and dmg >= t.max_hp * 0.45:
		_drop_relic(t, "hit")
	if t.hp <= 0.0:
		kill(t, source, opts.get("cause", "combat"))

func kill(c: Dictionary, source, cause: String) -> void:
	if c.dead:
		return
	c.dead = true
	c.dead_tick = tick
	c.state = "death"
	if c.rider >= 0:
		_dismount(c, true)
	if c.mounted_on >= 0:
		var mt = creature_by_id(c.mounted_on)
		if mt != null and mt.rider == c.id:
			_dismount(mt, false)
	if source != null and source.side != c.side:
		teams[source.team].stats.eliminations += 1
		if not source.dead:
			source.match_xp += 25.0
			# a predator eats what it kills
			if cause == "combat" and (source.tags.has("carnivore") or source.tags.has("omnivore")) and not c.tags.has("inert") and not c.features.has("fruit") and c.species != "sprengju":
				source.hp = min(source.max_hp, source.hp + min(source.max_hp * 0.25, c.max_hp * 0.12))
				if source.naga:
					source.growth_pulses += 2
	_drop_relic(c, "death")
	# a defeated token returns to the pouch; playing it again costs +1 per defeat
	if mode == "standard" and c.entry >= 0 and not c.get("spawned_by_pulse", false) and not (c.species == "uff" and cause != "retribution"):
		var e: Dictionary = teams[c.team].pouch[c.entry]
		if e.state == "field":
			e.state = "pouch"
			e.deaths += 1
			e.extra_paid = 0
			e.paid = {"Fti": 0, "Su": 0, "Eldi": 0, "Ular": 0}
	# the ShurgrEdan answers anyone who kills a RubberMcFly
	if c.species == "rubbermcfly" and cause == "combat" and source != null and not source.dead:
		_ev("shurgredan", {"id": source.id, "loud": true})
		timeouts.append({"at": tick + 24, "kill": source.id})
	if c.species == "makari_swarm":
		remnants.append({"x": c.x, "y": c.y, "potency": float(c.vars.get("crushPotency", 0.3)), "at": tick})
	if c.species == "uff" and cause != "retribution":
		var pulses: int = {"Slow": 4, "Standard": 3, "Fast": 2}.get(c.picks.get("respawnTier", "Standard"), 3)
		pending_spawns.append({"tok": c.tok, "sp": c.sp, "team": c.team, "x": c.home_x, "y": c.home_y, "pulses_left": pulses, "entry": c.entry})
	c.on_tower = ""
	_ev("death", {"id": c.id, "cause": cause, "team": c.team, "i": c.entry})

func stun(c: Dictionary, seconds: float) -> void:
	c.stunned_until = max(c.stunned_until, tick + roundi(seconds / TICK))

func knockback(c: Dictionary, from_x: float, from_y: float, amount: float) -> void:
	var v := Vector2(c.x - from_x, c.y - from_y)
	if v.length() < 0.001:
		v = Vector2(1, 0)
	v = v.normalized() * amount
	c.x = clampf(c.x + v.x, 14.0, W - 14.0)
	c.y = clampf(c.y + v.y, 14.0, H - 14.0)

func add_zone(kind: String, team: int, x: float, y: float, r: float, seconds: float, potency: float, owner = null) -> void:
	zones.append({"id": id_counter, "kind": kind, "team": team, "x": x, "y": y, "r": r, "life": seconds, "potency": potency, "owner": owner.id if owner != null else -1})
	id_counter += 1
	_ev("zone", {"kind": kind, "x": x, "y": y, "r": r})

## Projectiles fly straight (2D rules) and climb or drop toward the height of what they were loosed at.
func shoot_projectile(src, x: float, y: float, z: float, tx: float, ty: float, tz: float, speed: float, dmg: float, kind: String, life: float, team: int) -> void:
	var d := Vector2(tx - x, ty - y)
	var n := d.length()
	var dir := d / n if n > 0.01 else Vector2(1, 0)
	var t_hit: float = max(0.05, n / speed)
	projectiles.append({"id": id_counter, "x": x, "y": y, "z": z, "vx": dir.x * speed, "vy": dir.y * speed, "vz": (tz - z) / t_hit,
		"team": team, "dmg": dmg, "kind": kind, "life": life, "src": src.id if src != null else -1, "x0": x, "y0": y})
	id_counter += 1
	if src != null:
		_ev("shoot", {"id": src.id, "kind": kind})

func _step_projectiles() -> void:
	var keep := []
	for p in projectiles:
		p.x += p.vx * TICK
		p.y += p.vy * TICK
		p.z = max(0.0, p.z + p.vz * TICK)
		p.life -= TICK
		var hit := false
		for c in creatures:
			if c.dead or c.side == p.team or not is_targetable(c):
				continue
			if Vector3(p.x - c.x, (p.z - c.z) * 0.6, p.y - c.y).length() < c.radius + 5.0:
				damage(c, p.dmg, creature_by_id(p.src))
				if p.kind == "jet" and c.size_idx <= 1:
					knockback(c, p.x0, p.y0, 46.0)
					stun(c, 0.8)
				hit = true
				break
		if not hit and p.life > 0.0 and p.x >= 0.0 and p.x <= W and p.y >= 0.0 and p.y <= H:
			keep.append(p)
	projectiles = keep
	if not timeouts.is_empty():
		var later := []
		for t in timeouts:
			if t.at <= tick:
				var k = creature_by_id(t.kill)
				if k != null:
					kill(k, null, "retribution")
			else:
				later.append(t)
		timeouts = later

func _step_zones() -> void:
	if tick % 10 != 0 or zones.is_empty():
		return
	var keep := []
	for z in zones:
		var owner = creature_by_id(z.owner)
		if z.kind == "bog":
			for c in creatures:
				if not c.dead and c.team != z.team and not (c.flyer and c.z > MELEE_Z) and Vector2(c.x, c.y).distance_to(Vector2(z.x, z.y)) < z.r:
					damage(c, z.potency * 0.5, owner, {"no_anim": true, "cause": "bog"})
			keep.append(z)
		elif z.kind == "fire":
			z.life -= 0.5
			for c in creatures:
				if not c.dead and c.species != "tyndael" and c.z <= MELEE_Z and Vector2(c.x, c.y).distance_to(Vector2(z.x, z.y)) < z.r:
					damage(c, 1.2, owner, {"no_anim": true, "cause": "fire"})
			if z.life > 0.0:
				keep.append(z)
		else:
			keep.append(z)
	zones = keep

func tether_out(x: float, y: float) -> float:
	var dx: float = max(0.0, max(-x, x - W))
	var dy: float = max(0.0, max(-y, y - H))
	return sqrt(dx * dx + dy * dy)

func _step_misc() -> void:
	for c in creatures:
		if c.dead or c.riding:
			continue
		# Tether: the border is the arena edge on the ground. Each creature has its own
		# tolerance and dissolves if it strays too far beyond it.
		c.tether_frac = tether_out(c.x, c.y) / max(1.0, c.tether_tol)
		if c.tether_frac >= 1.0 and not c.rooted:
			kill(c, null, "tether")
			continue
		if c.mem.has("regen") and c.hp < c.max_hp:
			c.hp = min(c.max_hp, c.hp + float(c.mem.regen) * 2.0 * TICK)
		# bodies push apart (flyers at altitude pass over walkers)
		if (tick + c.id) % 4 == 0 and not c.rooted:
			for o in creatures:
				if o == c or o.dead or o.rooted or o.riding or absf(o.z - c.z) > MELEE_Z + c.radius:
					continue
				var d := dist(c, o)
				var mn: float = (c.radius + o.radius) * 0.8
				if d < mn and d > 0.01:
					var push := (mn - d) / 2.0
					c.x += (c.x - o.x) / d * push
					c.y += (c.y - o.y) / d * push
	if not structures.is_empty():
		_step_structures()
	# Uff regrow from their roots
	var still := []
	for p in pending_spawns:
		if p.pulses_left <= 0:
			var c2 := spawn_creature(p.tok, p.sp, p.team, p.x, p.y)
			c2.entry = p.entry
			_ev("deploy", {"team": p.team, "i": p.entry, "id": c2.id})
		else:
			still.append(p)
	pending_spawns = still
	if mode != "standard":
		return
	# Relic capture. There are no take-backs: a Relic knocked loose lies where it
	# fell until a rival hauls it away.
	if tick % 5 == 0:
		for rl in relics:
			if rl.captured or rl.carrier < 0:
				continue
			var car = creature_by_id(rl.carrier)
			if car == null:
				rl.carrier = -1
				rl.carrier_team = -1
				continue
			if Vector2(car.x, car.y).distance_to(teams[car.team].hoard) < HOARD_R:
				rl.captured = true
				rl.captured_by = car.team
				rl.carrier = -1
				car.carrying_relic = false
				car.match_xp += 40.0
				rl.x = teams[car.team].hoard.x
				rl.y = teams[car.team].hoard.y - 26.0
				teams[car.team].stats.relic_method = "Carried home by " + car.name
				_ev("relic_captured", {"team": car.team, "id": car.id})
	for rl in relics:
		if rl.carrier >= 0:
			var car2 = creature_by_id(rl.carrier)
			if car2 != null:
				rl.x = car2.x
				rl.y = car2.y
	# morsels spoil after 90 seconds unless someone is carrying them
	if tick % 40 == 0 and not pickups.is_empty():
		var fresh := []
		for pk in pickups:
			if (pk.carrier >= 0 and creature_by_id(pk.carrier) != null) or tick - int(pk.born) < 1800:
				fresh.append(pk)
		pickups = fresh
		var rem := []
		for r in remnants:
			if tick - int(r.at) < 1200:
				rem.append(r)
		remnants = rem

func enemy_relic(team: int):
	for rl in relics:
		if rl.owner != team:
			return rl
	return null

func own_relic(team: int):
	for rl in relics:
		if rl.owner == team:
			return rl
	return null

func pick_relic(c: Dictionary) -> bool:
	var rl = enemy_relic(c.team)
	if rl == null or rl.captured or rl.carrier >= 0 or c.carrying_relic:
		return false
	if Vector2(c.x, c.y).distance_to(Vector2(rl.x, rl.y)) > RELIC_PICK_R + c.radius + 24.0:
		return false
	# a standing Relic Ward seals a Relic still at its owner's hoard
	for s in structures:
		if s.kind == "ward" and s.team == rl.owner and s.hp > 0.0 and Vector2(s.x, s.y).distance_to(Vector2(rl.x, rl.y)) < float(s.get("radius", 66)) + 30.0:
			return false
	rl.carrier = c.id
	rl.carrier_team = c.team
	c.carrying_relic = true
	c.match_xp += 15.0
	_ev("relic_taken", {"team": c.team, "id": c.id})
	return true

func _drop_relic(c: Dictionary, cause: String) -> void:
	if not c.carrying_relic:
		return
	c.carrying_relic = false
	for rl in relics:
		if rl.carrier == c.id:
			rl.carrier = -1
			rl.carrier_team = -1
			rl.x = c.x
			rl.y = c.y
			_ev("relic_dropped", {"team": c.team, "cause": cause})

# ---------------------------------------------------------------- mounts

## An Eikar or Keilia walks to a friendly mount (Domestic Punk, Kuni Byrd) and climbs
## on; the pair fight as one, grow stronger the longer they ride, and the rider is
## thrown clear if the mount falls.
func _update_mounting() -> void:
	for c in creatures:
		if c.dead or c.rider < 0:
			continue
		var e = creature_by_id(c.rider)
		if e == null:
			_dismount(c, false)
			continue
		e.x = c.x
		e.y = c.y
		e.z = c.z + c.radius
		e.facing = c.facing
		if tick - int(c.bond_tick) >= roundi(1.0 / TICK) and c.bond < 8:
			c.bond_tick = tick
			c.bond += 1
			_apply_mount_stats(c)
	var mounts := []
	for c in creatures:
		if c.mountable and not c.dead and c.rider < 0:
			mounts.append(c)
	if mounts.is_empty():
		return
	for e in creatures:
		if e.dead or e.riding or e.mountable or e.on_tower != "" or e.in_hut != "" or e.rooted:
			continue
		if e.sp.get("behavior", "") == "builder" or not (e.sp.has("2d_eikarLayer") or e.sp.has("2d_keiliaLayer")):
			continue
		var best = null
		var bd := 1e9
		for c in mounts:
			if c.rider >= 0 or c.team != e.team:
				continue
			var d := dist(e, c)
			if d < bd:
				bd = d
				best = c
		if best == null:
			continue
		if bd <= e.radius + best.radius + 12.0:
			_mount(e, best)
			continue
		if bd > 460.0 or e.intent.has("attack_target") or e.state == "attack" or e.state == "special":
			continue
		if nearest_enemy(e, 120.0) != null:
			continue
		var dx: float = best.x - e.x
		var dy: float = best.y - e.y
		var dd := sqrt(dx * dx + dy * dy)
		var stp: float = e.speed * (1.35 if bd > 130.0 else 1.0) * TICK
		e.x += dx / max(0.01, dd) * stp
		e.y += dy / max(0.01, dd) * stp
		_face(e, dx, dy)
		e.state = "run"

func _apply_mount_stats(c: Dictionary) -> void:
	var e = creature_by_id(c.rider)
	if e == null:
		return
	var b: Dictionary = c.mount_base
	var new_max: float = roundf(b.hp * (1.15 + c.bond * 0.02))
	c.hp = min(new_max, c.hp + max(0.0, new_max - c.max_hp))
	c.max_hp = new_max
	c.dmg = roundf(b.dmg * (1.15 + c.bond * 0.05) * 10.0) / 10.0
	c.speed = roundf(b.speed * (1.18 + c.bond * 0.03))
	c.attack_range = b.range
	c.rider_protect = clampf(float(c.vars.get("riderProtection", 0.15)) + (0.05 if e.sp.has("2d_keiliaLayer") else 0.0) + c.bond * 0.012, 0.08, 0.5)

func _mount(e: Dictionary, c: Dictionary) -> void:
	c.rider = e.id
	c.has_rider = true
	e.riding = true
	e.mounted_on = c.id
	e.intent = {}
	c.bond = 0
	c.bond_tick = tick
	_apply_mount_stats(c)
	_ev("mount", {"id": c.id, "rider": e.id})

func _dismount(c: Dictionary, thrown: bool) -> void:
	var e = creature_by_id(c.rider)
	c.rider = -1
	c.has_rider = false
	c.rider_protect = 0.0
	c.bond = 0
	if c.has("mount_base"):
		c.max_hp = c.mount_base.hp
		c.hp = min(c.hp, c.max_hp)
		c.dmg = c.mount_base.dmg
		c.attack_range = c.mount_base.range
		c.speed = c.mount_base.speed
	if e == null:
		return
	e.riding = false
	e.mounted_on = -1
	e.z = 0.0
	if thrown:
		e.x = clampf(c.x + 14.0, 14.0, W - 14.0)
		e.y = c.y
		e.state = "hurt"
		e.intent = {}
		if e.hp > e.max_hp * 0.5:
			e.hp = roundf(e.max_hp * 0.5)

# ---------------------------------------------------------------- the Builder's works (2D fortifications)

func structure_by_id(id) -> Variant:
	for s in structures:
		if s.id == id and s.hp > 0.0:
			return s
	return null

func structures_of(team: int, kind := "") -> Array:
	var out := []
	for s in structures:
		if s.team == team and s.hp > 0.0 and (kind == "" or s.kind == kind or s.type == kind):
			out.append(s)
	return out

## The best Builder in the whole pouch (or on the field) sets the blueprint.
func best_builder(team: int):
	var best = null
	var bs := -1.0
	var consider := func(vars: Dictionary, size_idx: int, picks: Dictionary):
		var sc := float(vars.get("towerQuality", 1.0)) * float(vars.get("structureQuality", 1.0)) * (1.0 + size_idx * 0.15)
		return [sc, {"vars": vars, "size_idx": size_idx, "picks": picks}]
	for e in teams[team].pouch:
		if e.sp.get("behavior", "") == "builder":
			var r = consider.call(e.tok.vars, e.tok.size_idx, e.tok.picks)
			if r[0] > bs:
				bs = r[0]
				best = r[1]
	for c in creatures:
		if not c.dead and c.team == team and c.sp.get("behavior", "") == "builder":
			var r2 = consider.call(c.vars, c.size_idx, c.picks)
			if r2[0] > bs:
				bs = r2[0]
				best = r2[1]
	return best

func builder_spec(team: int) -> Dictionary:
	var b = best_builder(team)
	var v: Dictionary = b.vars if b != null else {}
	var q := float(v.get("towerQuality", 1.0))
	var sq := float(v.get("structureQuality", 1.0))
	var size: int = b.size_idx if b != null else 2
	var close: int = clampi(roundi(46 + q * 30 + size * 4), 30, 100)
	var capacity: int = clampi(1 + int(floor((close - 40) / 28.0)), 1, 3)
	return {"q": q, "sq": sq, "size": size, "close": close, "far": close * 3, "capacity": capacity,
		"tower_hp": roundf(120 * sq * (1 + capacity * 0.3)), "wall_hp": roundf(180 * sq),
		"wall_tower_dmg": roundf(3 + sq * 4 + q * 3), "wall_tower_hp": roundf(110 * sq),
		"radius": 22 + capacity * 6 + roundi((close - 60) * 0.12), "trapped": b != null and bool(b.picks.get("trapIntegration", false))}

func fort_level(team: int) -> int:
	for s in structures:
		if s.team == team and s.get("is_hut", false) and s.hp > 0.0 and int(s.get("level", 1)) >= 2:
			return 2
	return 1

func upgrade_ready(team: int) -> bool:
	return bool(teams[team].get("upgrade_unlocked", false))

func pending_upgrades(team: int) -> Array:
	var out := []
	for s in structures:
		if s.team == team and s.hp > 0.0 and not s.upgraded and not s.get("is_hut", false) and s.kind != "ward":
			out.append(s)
	return out

## The ordered plan: tower one, the front wall line (wall, wall-tower, wall, wall-tower,
## wall), tower two, the Builder's Hut behind the hoard; at Level 2 with two spearmen,
## a rear cone tower and a closed wall ring that seals the hoard.
func builder_blueprints(team: int) -> Array:
	var sp := builder_spec(team)
	var own: Vector2 = teams[team].hoard
	var foe: Vector2 = teams[1 - team].hoard if teams.size() > 1 else own
	var dir: float = signf(foe.x - own.x)
	if dir == 0.0: dir = 1.0
	var R: float = 96.0 + sp.radius
	var spearmen := 0
	for c in creatures:
		if not c.dead and c.team == team and c.sp.get("behavior", "") == "spear_unit":
			spearmen += 1
	var cx := func(v: float) -> float: return clampf(v, 34.0, W - 34.0)
	var cy := func(v: float) -> float: return clampf(v, 44.0, H - 44.0)
	var tower_x: float = cx.call(own.x + dir * R)
	var front_x: float = cx.call(own.x + dir * (R + 50.0))
	var bp := []
	bp.append({"role": "tower1", "kind": "tower", "x": tower_x, "y": cy.call(own.y + 122.0), "spec": sp})
	var offs := [-120.0, -60.0, 0.0, 60.0, 120.0]
	for i in 5:
		var y: float = cy.call(own.y + offs[i])
		if i % 2 == 1:
			bp.append({"role": "wallTower%d" % i, "kind": "wallTower", "x": front_x, "y": y, "spec": sp})
		else:
			bp.append({"role": "wall%d" % i, "kind": "wall", "x": front_x, "y": y, "spec": sp, "vertical": true})
	bp.append({"role": "tower2", "kind": "tower", "x": tower_x, "y": cy.call(own.y - 122.0), "spec": sp})
	bp.append({"role": "hut", "kind": "hut", "x": cx.call(own.x - dir * (R + 34.0)), "y": own.y, "spec": sp})
	if fort_level(team) >= 2 and spearmen >= 2:
		var cone_spec := sp.duplicate()
		cone_spec["cone_dir"] = 0.0 if dir > 0.0 else PI
		cone_spec["cone_half"] = PI / 5.0
		cone_spec["cone_range"] = sp.far
		bp.append({"role": "towerCone", "kind": "cone", "x": cx.call(own.x - dir * (R + 16.0)), "y": own.y, "spec": cone_spec})
		var xl: float = own.x - dir * (R + 50.0)
		var xr: float = own.x + dir * (R + 50.0)
		var yt: float = own.y - 150.0
		var yb: float = own.y + 150.0
		for edge in [["ringBack", xl, yt, xl, yb, true], ["ringTop", xl, yt, xr, yt, false], ["ringBot", xl, yb, xr, yb, false]]:
			var n: int = max(2, roundi(Vector2(edge[3] - edge[1], edge[4] - edge[2]).length() / 60.0))
			for i in n + 1:
				var t := float(i) / n
				bp.append({"role": "%s%d" % [edge[0], i], "kind": "wall", "x": cx.call(lerpf(edge[1], edge[3], t)), "y": cy.call(lerpf(edge[2], edge[4], t)), "spec": sp, "vertical": edge[5]})
	return bp

func raise_structure(c: Dictionary, bp: Dictionary) -> Dictionary:
	var sp: Dictionary = bp.get("spec", builder_spec(c.team))
	var q := float(c.vars.get("structureQuality", 1.0))
	var s := {"id": "st%d" % id_counter, "type": "wall" if bp.kind == "wall" else ("ward" if bp.kind == "ward" else "tower"),
		"kind": bp.kind, "role": bp.role, "team": c.team, "x": bp.x, "y": bp.y, "occupants": [], "quality": q,
		"upgraded": false, "power_mul": 1.0, "fire_cd": 0.0, "trap_cd": 0}
	id_counter += 1
	match bp.kind:
		"wall":
			var vert: bool = bp.get("vertical", true)
			s.w = 24.0 if vert else 84.0
			s.h = 84.0 if vert else 24.0
			s.vertical = vert
			s.trapped = bool(sp.get("trapped", false))
			s.hp = sp.wall_hp
			s.max_hp = s.hp
		"ward":
			s.radius = 66.0
			s.hp = roundf(110 * q)
			s.max_hp = s.hp
		"wallTower":
			s.w = 26.0
			s.h = 46.0
			s.capacity = 0
			s.base_dmg = sp.wall_tower_dmg
			s.range = 50.0
			s.hp = sp.wall_tower_hp
			s.max_hp = s.hp
		"hut":
			s.w = 54.0
			s.h = 44.0
			s.capacity = 99
			s.is_hut = true
			s.level = 1
			s.hp = roundf(220 * q)
			s.max_hp = s.hp
		_:
			s.w = 30.0 + sp.capacity * 4.0
			s.h = 52.0
			s.capacity = sp.capacity
			s.close = float(sp.close)
			s.far = float(sp.far)
			s.radius = float(sp.radius)
			s.hp = sp.tower_hp
			s.max_hp = s.hp
			if bp.kind == "cone":
				s.cone_dir = sp.cone_dir
				s.cone_half = sp.cone_half
				s.cone_range = float(sp.cone_range)
				s.far = s.cone_range
	structures.append(s)
	if fort_level(c.team) == 2:
		upgrade_one(s)
	_ev("built", {"team": c.team, "kind": s.kind, "id": s.id})
	return s

func upgrade_one(s: Dictionary) -> bool:
	if s.hp <= 0.0 or s.upgraded or s.get("is_hut", false) or s.kind == "ward":
		return false
	s.upgraded = true
	if s.type == "wall":
		s.max_hp *= 4.0
	elif s.kind == "wallTower":
		s.power_mul = 2.0
		s.base_dmg *= 2.0
		s.range *= 2.0
		s.max_hp *= 3.0
	else:
		s.power_mul = 2.0
		s.close *= 2.0
		s.far *= 2.0
		if s.has("cone_range"):
			s.cone_range *= 2.0
		s.max_hp *= 3.0
	s.hp = s.max_hp
	if pending_upgrades(s.team).is_empty():
		for h in structures:
			if h.team == s.team and h.get("is_hut", false) and h.hp > 0.0 and int(h.level) != 2:
				h.level = 2
				_ev("stronghold", {"team": s.team})
	return true

func free_occupants(s: Dictionary) -> void:
	for id in s.get("occupants", []):
		var o = creature_by_id(id)
		if o != null:
			o.on_tower = ""
			o.mem.erase("vantage")
	s.occupants = []
	if s.get("is_hut", false):
		for o in creatures:
			if not o.dead and o.in_hut == s.id:
				o.in_hut = ""
				o.mem.erase("hut_since_pulse")

func mark_tower_aggro(c: Dictionary, s: Dictionary) -> void:
	if c.dead or not c.flyer or c.tags.has("passive") or c.dmg <= 4.0:
		return
	c.mem["tower_aggro"] = s.id
	c.mem["tower_aggro_at"] = tick

## Line of sight: enemy walls give cover.
func los_blocked(x1: float, y1: float, x2: float, y2: float, team: int) -> bool:
	var a := Vector2(x1, y1)
	var b := Vector2(x2, y2)
	for s in structures:
		if s.type != "wall" or s.hp <= 0.0 or s.team == team:
			continue
		var p := Geometry2D.get_closest_point_to_segment(Vector2(s.x, s.y), a, b)
		if absf(p.x - s.x) < float(s.w) / 2.0 + 4.0 and absf(p.y - s.y) < float(s.h) / 2.0 + 4.0:
			return true
	return false

## A wall ring seals the hoard only when it is 100% closed (flood fill from the hoard).
func wall_enclosure(team: int):
	var own: Vector2 = teams[team].hoard
	var walls := 0
	var solids := []
	for s in structures:
		if s.team != team or s.hp <= 0.0 or not s.has("w"):
			continue
		if s.type == "wall": walls += 1
		if s.type == "wall" or s.kind == "tower" or s.kind == "cone" or s.kind == "wallTower" or s.get("is_hut", false):
			solids.append(s)
	if walls < 6:
		return null
	var mnx := own.x
	var mxx := own.x
	var mny := own.y
	var mxy := own.y
	for s in solids:
		mnx = min(mnx, s.x - s.w / 2.0); mxx = max(mxx, s.x + s.w / 2.0)
		mny = min(mny, s.y - s.h / 2.0); mxy = max(mxy, s.y + s.h / 2.0)
	mnx -= 40.0; mxx += 40.0; mny -= 40.0; mxy += 40.0
	var cell := 12.0
	var cols := ceili((mxx - mnx) / cell)
	var rows := ceili((mxy - mny) / cell)
	if cols < 4 or rows < 4 or cols * rows > 40000:
		return null
	var blocked := func(ci: int, ri: int) -> bool:
		var x := mnx + ci * cell + cell / 2.0
		var y := mny + ri * cell + cell / 2.0
		for s in solids:
			if absf(x - s.x) <= s.w / 2.0 + 1.0 and absf(y - s.y) <= s.h / 2.0 + 1.0:
				return true
		return false
	var sx := int((own.x - mnx) / cell)
	var sy := int((own.y - mny) / cell)
	if blocked.call(sx, sy):
		return null
	var seen := PackedByteArray()
	seen.resize(cols * rows)
	var stack := [[sx, sy]]
	seen[sy * cols + sx] = 1
	var bmin := own
	var bmax := own
	while not stack.is_empty():
		var cur: Array = stack.pop_back()
		var wx = mnx + cur[0] * cell + cell / 2.0
		var wy = mny + cur[1] * cell + cell / 2.0
		bmin = Vector2(min(bmin.x, wx), min(bmin.y, wy))
		bmax = Vector2(max(bmax.x, wx), max(bmax.y, wy))
		for nb in [[cur[0] + 1, cur[1]], [cur[0] - 1, cur[1]], [cur[0], cur[1] + 1], [cur[0], cur[1] - 1]]:
			if nb[0] < 0 or nb[1] < 0 or nb[0] >= cols or nb[1] >= rows:
				return null # the fill reached the edge: there is a gap
			var idx: int = nb[1] * cols + nb[0]
			if seen[idx] == 1:
				continue
			seen[idx] = 1
			if blocked.call(nb[0], nb[1]):
				continue
			stack.append(nb)
	return {"min_x": bmin.x - cell, "max_x": bmax.x + cell, "min_y": bmin.y - cell, "max_y": bmax.y + cell}

func _step_structures() -> void:
	for s in structures:
		if s.hp <= 0.0:
			continue
		if s.type == "wall":
			var hw: float = s.w / 2.0
			var hh: float = s.h / 2.0
			for c in creatures:
				if c.dead or c.team == s.team or c.rooted or c.on_tower != "" or c.in_hut != "" or c.flyer:
					continue
				if c.species == "malsti_punk":
					continue # blinks through the wall via the Duat
				var dx: float = c.x - s.x
				var dy: float = c.y - s.y
				var px: float = (hw + c.radius) - absf(dx)
				var py: float = (hh + c.radius) - absf(dy)
				if px > 0.0 and py > 0.0:
					if px < py: c.x = s.x + (-1.0 if dx < 0.0 else 1.0) * (hw + c.radius)
					else: c.y = s.y + (-1.0 if dy < 0.0 else 1.0) * (hh + c.radius)
					if s.get("trapped", false) and tick >= int(s.trap_cd):
						s.trap_cd = tick + roundi(1.2 / TICK)
						c.hp -= 5.0 * float(s.quality) * (1.5 if s.upgraded else 1.0)
						c.buffs.append({"speedMul": 0.5, "until": tick + roundi(1.4 / TICK)})
						if c.hp <= 0.0:
							kill(c, null, "trap")
					# pressed against an enemy wall, it hacks at it to break through
					if c.dmg > 0.0 and not c.tags.has("passive") and not c.carrying_relic:
						c.state = "attack"
						c.intent["state"] = "attack"
						if c.attack_cd <= 0.0:
							c.attack_cd = 1.0 / float(c.vars.get("tongueSpeed", 1.0))
							s.hp -= c.dmg * 1.3
							_ev("struct_hit", {"id": s.id})
		elif s.kind == "tower" or s.kind == "cone":
			var occ := []
			for id in s.occupants:
				var o = creature_by_id(id)
				if o != null and o.on_tower == s.id:
					occ.append(id)
			s.occupants = occ
			for i in occ.size():
				var o2 = creature_by_id(occ[i])
				o2.x = s.x + (i - (s.capacity - 1) / 2.0) * 12.0
				o2.y = s.y - 18.0
				o2.z = 60.0 # up on the tower
			var aura: float = float(s.get("radius", 40)) + 46.0
			for c in creatures:
				if c.dead or dist(c, s) > aura:
					continue
				if c.team == s.team: c.fortified_until = tick + 3
				elif c.camo_until > tick and float(c.vars.get("camo", c.vars.get("stealth", 0.0))) < 0.5: c.camo_until = tick
		elif s.kind == "wallTower":
			if s.fire_cd > 0.0:
				s.fire_cd -= TICK
			else:
				var best = null
				var bd: float = float(s.range) + 1.0
				for c in creatures:
					if c.team == s.team or not is_targetable(c):
						continue
					var d := dist(s, c)
					if d < bd and not los_blocked(s.x, s.y, c.x, c.y, s.team):
						bd = d
						best = c
				if best != null:
					s.fire_cd = 1.3
					shoot_projectile(null, s.x, s.y, 40.0, best.x, best.y, best.z, 440.0, float(s.base_dmg), "arrow", float(s.range) / 440.0 + 0.05, s.team)
					mark_tower_aggro(best, s)
		# under siege: enemies pressed against a structure wear it down
		var reach: float = float(s.get("radius", max(float(s.get("w", 22)), float(s.get("h", 40))) / 2.0))
		var siege := 0.0
		for c in creatures:
			if c.dead or c.team == s.team or c.on_tower != "" or c.in_hut != "" or c.tags.has("passive") or c.dmg <= 0.0:
				continue
			if dist(c, s) < reach + c.radius + 6.0:
				siege += c.dmg
		if siege > 0.0:
			s.hp -= siege * TICK * 0.5
	# a builder that has sheltered in the Hut for a full pulse unlocks upgrading
	for c in creatures:
		if not c.dead and c.in_hut != "" and c.sp.get("behavior", "") == "builder" and c.mem.has("hut_since_pulse") and pulse_index > int(c.mem.hut_since_pulse):
			teams[c.team]["upgrade_unlocked"] = true
	var alive := []
	for s in structures:
		if s.hp <= 0.0:
			free_occupants(s)
			_ev("struct_down", {"id": s.id, "kind": s.kind})
		else:
			alive.append(s)
	structures = alive

func _check_end() -> void:
	if over or mode != "standard":
		return
	for rl in relics:
		if rl.captured:
			_finish(rl.captured_by, "relic")
			return
	# draw: every token is on the field and nothing has fought for five minutes
	var all_out := true
	for T in teams:
		for e in T.pouch:
			if e.state != "field":
				all_out = false
	if all_out and (tick - last_combat_tick) > roundi(300.0 / TICK):
		_finish(-1, "draw")
		return
	var cap := float(cfg.get("time_limit", 0.0))
	if cap > 0.0 and time >= cap:
		_finish(-1, "time")

func _finish(winner: int, how: String) -> void:
	if over:
		return
	over = true
	result = {"winner": winner, "how": how, "tick": tick, "time": time}
	_ev("end", result.duplicate())

func _ev(kind: String, data: Dictionary = {}) -> void:
	if cfg.get("quiet", false):
		return
	data["kind"] = kind
	data["t"] = tick
	events.append(data)

# ---------------------------------------------------------------- replay

## A hash of everything the rules care about. Two runs of the same match must
## agree on this at every tick.
func state_hash() -> int:
	var a := PackedFloat64Array()
	a.append(tick)
	a.append(rng.a)
	a.append(pulse_index)
	a.append(next_pulse_at)
	for T in teams:
		for el in ELS:
			a.append(T.resources[el])
		for e in T.pouch:
			a.append(e.state.hash())
			a.append(e.deaths)
			a.append(e.extra_paid)
			for el in ELS:
				a.append(e.paid[el])
			a.append(e.x)
			a.append(e.y)
	for c in creatures:
		a.append(c.id); a.append(c.x); a.append(c.y); a.append(c.z); a.append(c.hp)
		a.append(1.0 if c.dead else 0.0); a.append(c.attack_cd); a.append(c.stunned_until); a.append(c.heads_left)
	for rl in relics:
		a.append(rl.x); a.append(rl.y); a.append(rl.carrier); a.append(1.0 if rl.captured else 0.0)
	for p in projectiles:
		a.append(p.x); a.append(p.y); a.append(p.z)
	for st in structures:
		a.append(st.x); a.append(st.y); a.append(st.hp)
	a.append(1.0 if over else 0.0)
	return hash(a.to_byte_array())

func serialize_replay() -> Dictionary:
	var tc := []
	for T in teams:
		var toks := []
		for e in T.pouch:
			toks.append(e.tok)
		tc.append({"name": T.name, "controller": T.controller, "ai_skill": T.ai_skill, "pouch": toks, "start_resources": T.start_resources})  # warm-up needs no saving: AI inputs are in the log
	return {"version": 1, "mode": mode, "seed": seed_value, "settings": settings.duplicate(), "teams": tc,
		"time_limit": cfg.get("time_limit", 0.0), "terrain": cfg.get("terrain", "plains"),
		"free_play": cfg.get("free_play", false),
		"log": log.duplicate(true), "final_tick": tick, "final_hash": state_hash(), "result": result.duplicate()}

static func from_replay(rep: Dictionary, species_db: Dictionary) -> MatchSim:
	var c := {"mode": rep.get("mode", "standard"), "seed": int(rep.seed), "settings": rep.settings, "teams": rep.teams,
		"time_limit": rep.get("time_limit", 0.0), "terrain": rep.get("terrain", "plains"), "replay_log": rep.log,
		"free_play": rep.get("free_play", false)}
	return MatchSim.new(c, species_db)

## Run a replay to its end without rendering. Returns the final state hash.
func run_to_end(final_tick: int) -> int:
	while not over and tick < final_tick:
		do_tick()
	return state_hash()
