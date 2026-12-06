class_name Behaviors2D
extends RefCounted
## Creature decision trees, ported from the 2D game (js/engine/behaviors.js).
## Every creature evaluates its tree in priority order each decision tick.
## Per-individual variables change thresholds and outputs, never the tree.

static func think(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var b: String = c.sp.get("behavior", "")
	if c.mountable:
		b = c.ridden_behavior if c.rider >= 0 else c.riderless_behavior
	match b:
		"domestic_punk": _domestic_punk(sim, api, c)
		"mounted_eikar": _mounted_eikar(sim, api, c)
		"wild_punk": _wild_punk(sim, api, c)
		"malsti_punk": _malsti_punk(sim, api, c)
		"gynge": _gynge(sim, api, c)
		"kofi": _kofi(sim, api, c)
		"big_momma_kofi": _big_momma_kofi(sim, api, c)
		"stryx": _stryx(sim, api, c)
		"rodak": _rodak(sim, api, c)
		"albali_byrd": _albali_byrd(sim, api, c)
		"albali_villtur": _albali_villtur(sim, api, c)
		"sru_vorn": _sru_vorn(sim, api, c)
		"ular_naga": _ular_naga(sim, api, c)
		"kipsu": _kipsu(sim, api, c)
		"rubbermcfly": api.forage(c)
		"lutut": _lutut(sim, api, c)
		"hvaleia": _hvaleia(sim, api, c)
		"grothyn": _grothyn(sim, api, c)
		"makari_swarm": _makari_swarm(sim, api, c)
		"tonguatjis": _tonguatjis(sim, api, c)
		"mikolo_moko": _mikolo_moko(sim, api, c)
		"tyndael": _tyndael(sim, api, c)
		"raf_krabbi": _raf_krabbi(sim, api, c)
		"su_naga": _su_naga(sim, api, c)
		"harkal": _harkal(sim, api, c)
		"uff": _uff(sim, api, c)
		"sword_unit": _sword_unit(sim, api, c)
		"spear_unit": _spear_unit(sim, api, c)
		"archer_unit": _archer_unit(sim, api, c)
		"chemist": _chemist(sim, api, c)
		"builder": _builder(sim, api, c)
		"karnen": _karnen(sim, api, c)
		"kuni_byrd": _kuni_byrd(sim, api, c)
		"kuni_byrd_ridden": _kuni_byrd_ridden(sim, api, c)
		"inert", "ju_field", "sprengju", "sprengju_shaving": api.hold(c)
		_: _fallback(sim, api, c)

static func _fallback(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var foe = api.nearest_enemy(c, 260.0)
	if foe != null: api.attack(c, foe)
	else: api.patrol(c, 120.0)

static func _alive(o) -> bool:
	return o != null and not o.dead

# ---------------------------------------------------------------- the Punk family

static func _domestic_punk(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var vine := float(c.vars.get("vineLength", 60))
	var aggr := float(c.vars.get("aggressionThreshold", 0.5))
	var attacker = api.last_attacker(c) if api.attacked_recently(c) else null
	if _alive(attacker) and api.dist(c, attacker) < vine * 1.4:
		api.attack(c, attacker); return
	var near = api.nearest_enemy(c, vine)
	if near != null:
		if api.threat(c, near) > 1.6 - aggr: api.attack(c, near); return
		api.guard(c); return
	for a in api.allies_near(c, 200.0):
		var th = api.last_attacker(a)
		if api.attacked_recently(a) and _alive(th):
			api.move_to(c, (a.x + th.x) / 2.0, (a.y + th.y) / 2.0, true)
			if api.dist(c, th) < vine: api.attack(c, th)
			return
	var spotted = api.nearest_enemy(c, 220.0)
	if spotted != null and aggr > 0.65:
		api.move_to(c, spotted.x, spotted.y, false); return
	for f in api.allies_near(c, 400.0):
		if f.tags.has("sentient"):
			if api.dist(c, f) > 90.0: api.move_to(c, f.x, f.y, false); return
			break
	api.patrol(c, 60.0)

## A mount with an Eikar or Keilia on its back: decisive and target-aware.
static func _mounted_eikar(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var reach := float(c.vars.get("vineLength", c.attack_range if c.attack_range > 0 else 60.0))
	var cr := float(c.vars.get("commandResponse", 0.7))
	var rider = sim.creature_by_id(c.rider)
	if c.carrying_relic or (rider != null and rider.carrying_relic):
		var own := api.own_hoard(c.team)
		api.move_to(c, own.x, own.y, true); return
	var rl = api.relic(c.team)
	if rl.carrier < 0 and not rl.captured and not rl.get("disabled", false) and api.dist(c, rl) < reach + 24.0:
		api.pick_relic(c)
		if c.carrying_relic:
			var own2 := api.own_hoard(c.team)
			api.move_to(c, own2.x, own2.y, true); return
	var attacker = api.last_attacker(c) if api.attacked_recently(c) else null
	if _alive(attacker):
		api.move_to(c, attacker.x, attacker.y, true)
		if api.dist(c, attacker) < reach * 1.3: api.attack(c, attacker)
		return
	var ours = api.own_relic(c.team)
	if ours != null and ours.carrier >= 0 and cr > 0.4:
		var carrier = api.by_id(ours.carrier)
		if _alive(carrier):
			api.move_to(c, carrier.x, carrier.y, true)
			if api.dist(c, carrier) < reach: api.attack(c, carrier)
			return
	var support = api.nearest_enemy(c, 340.0, func(o): return o.sp.get("behavior", "") == "chemist" or o.sp.get("behavior", "") == "archer_unit" or o.tags.has("support"))
	if support != null and cr > 0.5:
		api.move_to(c, support.x, support.y, true)
		if api.dist(c, support) < reach * 1.1: api.attack(c, support)
		return
	for a in api.allies_near(c, 220.0):
		var th = api.last_attacker(a)
		if a != c and api.attacked_recently(a) and _alive(th):
			api.move_to(c, th.x, th.y, true)
			if api.dist(c, th) < reach: api.attack(c, th)
			return
	var foe = api.nearest_enemy(c, 280.0)
	if foe != null:
		if api.dist(c, foe) < reach: api.attack(c, foe)
		else: api.move_to(c, foe.x, foe.y, true)
		return
	api.patrol(c, 70.0)

static func _wild_punk(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var terr := float(c.vars.get("territory", 150))
	var vine := float(c.vars.get("vineLength", 60))
	var in_terr := Vector2(c.x, c.y).distance_to(Vector2(c.home_x, c.home_y)) < terr
	var attacker = api.last_attacker(c) if api.attacked_recently(c) else null
	if _alive(attacker):
		if not in_terr or api.threat(c, attacker) > 1.8: api.flee_threats(c, 240.0); return
		api.move_away(c, attacker.x, attacker.y, true)
		if api.dist(c, attacker) < vine * 1.3: api.attack(c, attacker, true)
		return
	var intruder = api.nearest_enemy(c, terr)
	if in_terr and intruder != null:
		if api.threat(c, intruder) > 1.8: api.flee_threats(c, 300.0); return
		if not c.mem.has("warned") or api.sim.tick - int(c.mem.warned) > 100:
			c.mem["warned"] = api.sim.tick
			api.posture(c, intruder); return
		api.attack(c, intruder, true)
		api.move_away(c, intruder.x, intruder.y, true)
		return
	var smaller = api.nearest_enemy(c, 120.0, func(o): return o.size_idx < c.size_idx)
	if smaller != null: api.attack(c, smaller); return
	api.forage(c)

static func _malsti_punk(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var eh := api.enemy_hoard(c.team)
	var oh := api.own_hoard(c.team)
	var near = null
	for o in api.enemies_near(c, 90.0):
		if o.size_idx >= 1: near = o; break
	if near != null and api.can_teleport(c):
		api.teleport(c, oh.x + sim.rng.range_f(-140, 140), oh.y + sim.rng.range_f(-140, 140)); return
	if int(c.mem.get("stolen", 0)) > 0:
		if api.dist(c, oh) < 60.0: api.deposit_stolen(c); return
		if api.dist(c, oh) > 170.0 and api.can_teleport(c): api.teleport(c, oh.x, oh.y); return
		api.move_to(c, oh.x, oh.y, true); return
	if api.dist(c, eh) < 80.0: api.steal_resource(c); return
	if api.dist(c, eh) > 170.0 and api.can_teleport(c):
		api.teleport(c, eh.x + sim.rng.range_f(-60, 60), eh.y + sim.rng.range_f(-60, 60)); return
	api.move_to(c, eh.x, eh.y, true)

# ---------------------------------------------------------------- creatures

static func _gynge(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var aw := float(c.vars.get("awarenessRadius", 120))
	if api.enemies_near(c, aw).is_empty() and api.allies_near(c, aw * 0.5).is_empty():
		api.sleep(c); return
	api.wake(c)
	var prey = api.nearest_enemy(c, c.attack_range + c.radius, func(o): return o.size_idx <= c.size_idx - 1)
	if prey != null: api.attack(c, prey); return
	api.guard(c)

static func _kofi(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if api.flee_threats(c, 160.0): return
	api.forage(c)

static func _big_momma_kofi(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if c.phase != "mobile":
		api.hold(c)
		if sim.time - float(c.spawn_time) > float(c.vars.get("breedingDuration", 30)):
			c.phase = "mobile"
		return
	if api.flee_threats(c, 200.0): return
	api.forage(c)

static func _stryx(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var near = api.nearest_enemy(c, float(c.vars.get("reach", 80)) + c.radius)
	if near != null and api.threat(c, near) > 1.5 - float(c.vars.get("territorialAggression", 0.5)) and c.picks.get("vineCapability", "") != "nothing":
		api.attack(c, near); return
	if not api.enemies_near(c, 160.0).is_empty(): api.guard(c); return
	api.sleep(c)

static func _rodak(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if c.hp < c.max_hp * 0.6: c.mem["recovering"] = true
	if c.mem.get("recovering", false):
		if c.hp >= c.max_hp * 0.95: c.mem["recovering"] = false
		else:
			if not api.flee_threats(c, 400.0): api.move_to(c, c.home_x, c.home_y, true)
			api.regen(c, float(c.vars.get("recovery", 0.5)))
			return
	if api.attacked_recently(c): api.flee_threats(c, 400.0); return
	var det := float(c.vars.get("detectRange", 260))
	for o in api.all_near(c, det):
		if o.hp < o.max_hp * float(c.vars.get("preyThreshold", 0.3)):
			if o.side != c.side: api.attack(c, o); return
	var passive = api.nearest_enemy(c, det * 0.7, func(o): return (o.tags.has("passive") or o.sp.get("behavior", "") == "kofi" or o.sp.get("behavior", "") == "mikolo_moko") and o.dmg < 4.0)
	if passive != null: api.attack(c, passive); return
	api.patrol(c, 80.0)

static func _albali_byrd(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var guard_pos = api.own_hoard(c.team)
	for t in api.creatures_of("albali_aagac"):
		if t.team == c.team: guard_pos = Vector2(t.x, t.y); break
	var attacker = api.last_attacker(c) if api.attacked_recently(c) else null
	if _alive(attacker): api.attack(c, attacker); return
	var intruder = api.nearest_enemy(c, 170.0)
	if intruder != null and api.dist(intruder, guard_pos) < 200.0:
		if api.threat(c, intruder) > 1.2 or intruder.size_idx >= c.size_idx: api.attack(c, intruder); return
		if not c.mem.has("postured") or sim.tick - int(c.mem.postured) > 120:
			c.mem["postured"] = sim.tick
			api.posture(c, intruder); return
		api.attack(c, intruder); return
	if api.dist(c, guard_pos) > 70.0: api.move_to(c, guard_pos.x, guard_pos.y, false); return
	api.guard(c)

static func _albali_villtur(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var t = api.nearest_enemy(c, 260.0)
	if t != null: api.attack(c, t); return
	api.patrol(c, 140.0)

static func _sru_vorn(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var la = api.last_attacker(c)
	if api.attacked_recently(c) and _alive(la): api.attack(c, la, false, true); return
	var terr := float(c.vars.get("territory", 200))
	var trapped = api.nearest_enemy(c, terr, func(o): return api.in_bog(o))
	if trapped != null: api.attack(c, trapped); return
	var prey = api.nearest_enemy(c, terr, func(o): return o.size_idx + 1 >= float(c.vars.get("preyThreshold", 1.5)))
	if prey != null:
		if not c.mem.has("chase_start"): c.mem["chase_start"] = sim.time
		if sim.time - float(c.mem.chase_start) < float(c.vars.get("patience", 8)): api.attack(c, prey, false, true); return
		c.mem.erase("chase_start")
	else:
		c.mem.erase("chase_start")
	for o in api.enemies_near(c, 120.0):
		if api.threat(c, o) > 1.8: api.move_to(c, c.home_x, c.home_y, false); return
	if sim.rng.chance(0.02 * float(c.vars.get("bogActivity", 0.5))): api.build_bog(c)
	api.lazy_hold(c)

static func _ular_naga(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	for r in api.creatures_of("ular_naga"):
		if r == c: continue
		var mine = float(c.vars.get("dominance", 0.5)) * c.heads_left * (c.size_idx + 1)
		var theirs = float(r.vars.get("dominance", 0.5)) * r.heads_left * (r.size_idx + 1)
		if mine < theirs * 0.95 and api.dist(c, r) < 260.0:
			api.move_away(c, r.x, r.y, false); return
		break
	var targets := []
	for o in api.all_near(c, 200.0 + c.size_idx * 30.0 + c.radius):
		if o.species != "ular_naga" and o.side != c.side and api.sim.is_targetable(o): targets.append(o)
	if not targets.is_empty():
		var smart := float(c.vars.get("tacticalIntelligence", 0.5)) > 0.5
		targets.sort_custom(func(a, b): return api.threat(c, a) > api.threat(c, b) if smart else api.dist(c, a) < api.dist(c, b))
		api.attack(c, targets[0], false, false, true); return
	api.patrol(c, 40.0 + c.size_idx * 15.0)

static func _kipsu(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var pack := []
	for o in api.allies_near(c, 300.0):
		if o.species == "kipsu": pack.append(o)
	for p in pack:
		var th = api.last_attacker(p)
		if api.attacked_recently(p) and _alive(th): api.attack(c, th); return
	if api.attacked_recently(c):
		var la = api.last_attacker(c)
		if float(c.vars.get("confidence", 0.5)) + c.size_idx * 0.15 > 0.75 and _alive(la): api.attack(c, la); return
		api.flee_threats(c, 220.0); return
	if not pack.is_empty() and api.dist(c, pack[0]) > 160.0: api.move_to(c, pack[0].x, pack[0].y, false); return
	var small = api.nearest_enemy(c, 100.0, func(o): return o.size_idx < c.size_idx and o.dmg < 5.0)
	if small != null and float(c.vars.get("troublemaker", 0.5)) > 0.5: api.attack(c, small); return
	api.wander_curious(c)

static func _lutut(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if c.picks.get("stage", "adult") == "juvenile":
		var p0 = api.nearest_enemy(c, 200.0, func(o): return o.size_idx <= 1)
		if p0 != null: api.attack(c, p0); return
		if api.flee_threats(c, 160.0): return
		api.patrol(c, 100.0); return
	var rival = null
	for o in api.creatures_of("lutut"):
		if o != c: rival = o; break
	var prey = api.nearest_enemy(c, 320.0 + c.radius, func(o): return o.size_idx + 1 >= float(c.vars.get("preyThreshold", 1.5)) and o.species != "lutut")
	if rival != null and prey != null and api.dist(rival, prey) < 220.0 and rival.side != c.side: api.attack(c, rival); return
	if prey != null:
		if prey.stunned_until < api.sim.tick and api.off_cooldown(c, "screech"): api.screech(c, prey); return
		api.attack(c, prey, false, true); return
	var la = api.last_attacker(c)
	if api.attacked_recently(c) and _alive(la):
		if api.off_cooldown(c, "screech"): api.screech(c, la)
		api.move_away(c, la.x, la.y, true); return
	api.circle(c)

static func _hvaleia(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var smalls := []
	for o in api.enemies_near(c, float(c.vars.get("jetRange", 110)) + c.radius):
		if o.size_idx <= 1: smalls.append(o)
	if not smalls.is_empty() and api.off_cooldown(c, "jet"): api.jet_blast(c, smalls); return
	var big = api.nearest_enemy(c, 180.0 + c.radius, func(o): return o.size_idx >= 2)
	if big != null: api.attack(c, big); return
	var pod := 0
	for o in api.allies_near(c, 400.0):
		if o.species == "hvaleia": pod += 1
	var any = api.nearest_enemy(c, 420.0 + c.radius)
	if any != null:
		if pod > 0 and float(c.vars.get("tacticalIntelligence", 0.5)) > 0.5:
			api.move_to(c, any.x + (80.0 if c.x > any.x else -80.0), any.y, false)
		else:
			api.move_to(c, any.x, any.y, false)
		return
	api.patrol(c, 160.0)

static func _grothyn(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var thr: float = {"ular_grothyn": 0.5, "su_grothyn": 0.85, "eldi_grothyn": 0.15}.get(c.species, 0.5)
	var la = api.last_attacker(c)
	if api.attacked_recently(c) and _alive(la): api.breath(c, la); return
	var close = api.nearest_enemy(c, float(c.vars.get("reach", 60)) + c.radius)
	if close != null: api.attack(c, close); api.breath(c, close); return
	var far = api.nearest_enemy(c, float(c.vars.get("detectRange", 200)))
	if far != null:
		if sim.rng.chance(1.0 - thr) and api.off_cooldown(c, "breath"): api.breath(c, far); return
		api.guard(c); return
	api.sleep(c)

static func _makari_swarm(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var zone := float(c.vars.get("territory", 90))
	for o in api.all_near(c, zone):
		if not o.tags.has("swarm") and o.side != c.side: # friendlies are never harmed (the 2D engine's rule)
			api.attack(c, o); return
	var chased = api.by_id(c.mem.get("chasing", -1))
	if _alive(chased) and Vector2(c.home_x, c.home_y).distance_to(Vector2(chased.x, chased.y)) < zone + float(c.vars.get("aggressionRadius", 120)):
		api.attack(c, chased); return
	c.mem.erase("chasing")
	if Vector2(c.x, c.y).distance_to(Vector2(c.home_x, c.home_y)) > 20.0: api.move_to(c, c.home_x, c.home_y, false); return
	api.hold(c)

static func _tonguatjis(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	for l in api.creatures_of("lutut"):
		if l.picks.get("stage", "adult") != "juvenile" and api.dist(c, l) < 350.0:
			api.move_away(c, l.x, l.y, true); return
	if c.mem.get("tongue_severed", false):
		var jaw = api.nearest_enemy(c, 34.0 + c.radius)
		if jaw != null: api.attack(c, jaw); return
		api.shell_up(c); return
	var tl = float(c.vars.get("tongueLength", 130)) + c.radius
	var pref = api.nearest_enemy(c, tl, func(o): return o.sp.element == "Fti" or o.sp.element == "Su" or o.flyer)
	if pref != null: api.tongue_strike(c, pref); return
	var any = api.nearest_enemy(c, tl)
	if any != null: api.tongue_strike(c, any); return
	var tracked = api.nearest_enemy(c, 300.0)
	if tracked != null:
		if not c.mem.has("track_start"): c.mem["track_start"] = sim.time
		if sim.time - float(c.mem.track_start) < float(c.vars.get("patience", 8)): api.move_to(c, tracked.x, tracked.y, false); return
		c.mem.erase("track_start")
	api.hold(c)

static func _mikolo_moko(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var rl = api.relic(c.team)
	var own := api.own_hoard(c.team)
	if c.carrying_relic:
		var tx := own.x
		var ty := own.y
		if not api.enemies_near(c, 120.0).is_empty():
			var zig := sin(sim.time * (2.0 + float(c.vars.get("decoy", 0.5)) * 3.0)) * 60.0 * float(c.vars.get("decoy", 0.5))
			tx += zig
			ty -= zig
		api.move_to(c, tx, ty, false); return
	if api.attacked_recently(c): api.camo(c); api.flee_threats(c, 200.0); return
	var ours = api.own_relic(c.team)
	if ours != null and ours.carrier >= 0:
		var thief = api.by_id(ours.carrier)
		if _alive(thief): api.attack(c, thief, false, true); return
		api.move_to(c, ours.x, ours.y, true); return
	if rl.carrier < 0 and not rl.captured:
		var guards := api.enemies_near({"x": rl.x, "y": rl.y, "side": c.side}, 110.0).size()
		if guards <= 1:
			api.move_to(c, rl.x, rl.y, true)
			if api.dist(c, rl) < 24.0 + c.radius: api.pick_relic(c)
			return
		if not c.mem.has("wait_start"): c.mem["wait_start"] = sim.time
		if sim.time - float(c.mem.wait_start) > float(c.vars.get("patience", 8)):
			c.mem.erase("wait_start")
			api.move_to(c, rl.x, rl.y, true); return
		api.lurk(c, rl); return
	api.patrol(c, 90.0)

static func _tyndael(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	for s in api.creatures_of("su_naga"):
		if api.dist(c, s) < 300.0 + s.radius: api.move_away(c, s.x, s.y, true); return
	if api.in_water(c): api.move_to(c, c.home_x, c.home_y, true); return
	var la = api.last_attacker(c)
	if api.attacked_recently(c) and _alive(la): api.breath(c, la); return
	var forest = api.nearest_enemy(c, 500.0, func(o): return o.tags.has("forest") or o.species == "karnen")
	if forest != null: api.attack(c, forest, false, false, true); return
	if c.heat < 0.35: api.seek_heat(c); return
	var flam = api.nearest_enemy(c, 340.0, func(o): return not o.tags.has("fire"))
	if flam != null: api.attack(c, flam, false, false, true); return
	api.burn_ground(c)

static func _raf_krabbi(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var other = null
	for o in api.creatures_of("raf_krabbi"):
		if o != c: other = o; break
	if other != null and c.mem.get("shared_fight", false) and api.enemies_near(c, 200.0).is_empty() and other.side != c.side:
		api.attack(c, other); return
	var t = api.nearest_enemy(c, float(c.vars.get("aggressionRange", 200)))
	if t != null:
		if other != null and api.dist(other, t) < 100.0: c.mem["shared_fight"] = true
		api.attack(c, t); return
	for o in api.all_near(c, 400.0):
		if o.side != c.side: api.move_to(c, o.x, o.y, true); return
	api.patrol(c, 120.0)

static func _su_naga(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var young: bool = c.age < 0.4
	var ours = api.own_relic(c.team)
	if ours != null and ours.carrier >= 0:
		var carrier = api.by_id(ours.carrier)
		if carrier != null: api.attack(c, carrier, false, false, true); return
	var other = null
	for o in api.creatures_of("su_naga"):
		if o != c: other = o; break
	if other != null and other.side == c.side and api.dist(c, other) < 200.0 + c.radius:
		api.move_away(c, other.x, other.y, false); return
	if other != null and other.side != c.side:
		var mine: float = c.heads_left * (c.size_idx + 1)
		var theirs: float = other.heads_left * (other.size_idx + 1)
		if mine >= theirs or young: api.attack(c, other, false, false, true); return
		api.move_away(c, other.x, other.y, false); return
	if young:
		var near = api.nearest_enemy(c, 300.0 + c.radius)
		if near != null: api.attack(c, near, false, false, true); return
	var allies := api.allies_near(c, 600.0)
	var best = null
	var bs := 0.0
	for o in api.enemies_near(c, 450.0 + c.radius):
		var s: float = o.dmg * (1.0 + o.size_idx * 0.4)
		for a in allies:
			if a.last_attacker == o.id: s += 30.0; break
		if s > bs: bs = s; best = o
	if best != null and (bs > 14.0 or float(c.vars.get("patience", 0.6)) < 0.5): api.attack(c, best, false, false, true); return
	if sim.rng.chance(0.05 * float(c.vars.get("deception", 0.5))): api.biolum_flash(c)
	api.patrol(c, 70.0)

static func _harkal(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var other = null
	for o in api.creatures_of("harkal"):
		if o != c: other = o; break
	if other != null and c.mem.get("fought_together", false) and api.enemies_near(c, 260.0).is_empty() and other.side != c.side:
		api.attack(c, other); return
	var t = api.nearest_enemy(c, 280.0, func(o): return o.species != "harkal")
	var near := api.enemies_near(c, 280.0)
	if t != null and api.threat(c, t) > 3.0 and near.size() > 1:
		near.sort_custom(func(a, b): return api.dist(c, a) < api.dist(c, b))
		if near.size() > 1: t = near[1]
	if t != null:
		if other != null and api.dist(other, t) < 150.0: c.mem["fought_together"] = true
		api.attack(c, t, false, c.frenzy > 0.5); return
	for o in api.all_near(c, 600.0):
		if o.side != c.side: api.move_to(c, o.x, o.y, true); return
	api.patrol(c, 150.0)

static func _uff(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if not api.all_near(c, float(c.vars.get("reach", 26)) + 14.0 + c.radius).is_empty() and sim.rng.chance(float(c.vars.get("reactionSpeed", 0.5))):
		api.flail(c); return
	api.forage(c)

# ---------------------------------------------------------------- sentient units

static func _sentient_common(sim: MatchSim, api: MatchApi, c: Dictionary) -> bool:
	var rl = api.relic(c.team)
	if c.carrying_relic:
		var own := api.own_hoard(c.team)
		api.move_to(c, own.x, own.y, false)
		return true
	var ours = api.own_relic(c.team)
	if ours != null and ours.carrier >= 0:
		var thief = api.by_id(ours.carrier)
		if _alive(thief): api.attack(c, thief, false, true); return true
		api.move_to(c, ours.x, ours.y, true)
		return true
	if rl.carrier < 0 and not rl.captured and not rl.get("disabled", false):
		var d := api.dist(c, rl)
		if d < 80.0 + c.radius:
			api.move_to(c, rl.x, rl.y, true)
			if d < 24.0 + c.radius: api.pick_relic(c)
			return true
		if sim.time <= 480.0:
			if not api.enemies_near(c, 140.0).is_empty(): return false
			if c.hp < c.max_hp * 0.45: return false
			var guards := api.enemies_near({"x": rl.x, "y": rl.y, "side": c.side}, 130.0).size()
			var backup := 0
			for a in api.allies_near(c, 220.0):
				if a.dmg > 4.0: backup += 1
			if guards >= 2 and backup == 0: api.guard_post(c); return false
		api.move_to(c, rl.x, rl.y, d < 260.0)
		if d < 24.0 + c.radius: api.pick_relic(c)
		return true
	return false

static func _sword_unit(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if _sentient_common(sim, api, c): return
	var targets := api.enemies_near(c, 240.0)
	if not targets.is_empty():
		var pri: String = c.picks.get("targetPriority", "closest")
		if pri == "biggest threat": targets.sort_custom(func(a, b): return api.threat(c, a) > api.threat(c, b))
		elif pri == "weakest target": targets.sort_custom(func(a, b): return a.hp < b.hp)
		else: targets.sort_custom(func(a, b): return api.dist(c, a) < api.dist(c, b))
		var t0 = targets[0]
		if float(c.vars.get("loyaltyToUnit", 0.5)) > 0.6:
			for a in api.allies_near(c, 180.0):
				var th = api.last_attacker(a)
				if a.hp < a.max_hp * 0.3 and api.attacked_recently(a) and _alive(th): t0 = th; break
		api.attack(c, t0); return
	var unit := []
	for a in api.allies_near(c, 300.0):
		if a.tags.has("sentient"): unit.append(a)
	if not unit.is_empty() and float(c.vars.get("formationDiscipline", 0.5)) > 0.5:
		var cx: float = c.x
		var cy: float = c.y
		for a in unit:
			cx += a.x
			cy += a.y
		cx /= unit.size() + 1
		cy /= unit.size() + 1
		if Vector2(c.x, c.y).distance_to(Vector2(cx, cy)) > 60.0: api.move_to(c, cx, cy, false); return
	api.guard_post(c)

static func _spear_unit(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if _sentient_common(sim, api, c): return
	var mount = api.nearest_enemy(c, c.attack_range + 30.0 + c.radius, func(o): return o.has_rider)
	if mount != null: api.attack(c, mount, false, false, false, float(c.vars.get("antiMount", 1.5))); return
	var hr := float(c.vars.get("haniiRange", 100))
	var far = api.nearest_enemy(c, hr, func(o): return api.dist(c, o) > c.attack_range + 10.0 + c.radius)
	if far != null and api.off_cooldown(c, "hanii"): api.throw_hanii(c, far); return
	var near = api.nearest_enemy(c, 200.0)
	if near != null: api.attack(c, near); return
	for a in api.allies_near(c, 220.0):
		var th = api.last_attacker(a)
		if api.attacked_recently(a) and _alive(th): api.attack(c, th); return
	for a in api.allies_near(c, 320.0):
		if a.tags.has("sentient"):
			if api.dist(c, a) > 70.0: api.move_to(c, a.x, a.y, false); return
			break
	api.guard_post(c)

static func _archer_unit(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if not c.riding and c.on_tower == "":
		var towers := []
		for s in api.structures_of(c.team):
			if (s.kind == "tower" or s.kind == "cone") and s.occupants.size() < int(s.get("capacity", 1)): towers.append(s)
		if not towers.is_empty():
			towers.sort_custom(func(a, b): return api.dist(c, a) < api.dist(c, b))
			var tw = towers[0]
			if api.dist(c, tw) < 22.0 + c.radius: api.mount_tower(c, tw)
			else: api.move_to(c, tw.x, tw.y, false)
			return
	var rng_u: float = c.attack_range
	if c.on_tower != "":
		var tw2 = sim.structure_by_id(c.on_tower)
		if tw2 != null: rng_u = float(tw2.get("cone_range", tw2.far))
		var best = null
		var bs := -1.0
		for o in api.enemies_near(c, rng_u):
			if sim.los_blocked(c.x, c.y, o.x, o.y, c.team): continue
			var sc: float = (o.size_idx + 1) * (1.0 + o.dmg / 10.0)
			if o.flyer or o.sp.element == "Su": sc *= 1.4
			if o.carrying_relic: sc *= 3.0
			if sc > bs: bs = sc; best = o
		if best != null:
			if c.quiver <= 0: c.quiver = roundi(float(c.vars.get("quiver", 20)))
			api.shoot(c, best); return
		api.hold(c); return
	var close_th = null if c.riding else api.nearest_enemy(c, 60.0 + c.radius)
	if close_th != null:
		if not api.enemies_near(c, 40.0 + c.radius).is_empty(): api.attack(c, close_th); return
		api.move_away(c, close_th.x, close_th.y, true); return
	var target = api.nearest_enemy(c, rng_u, func(o): return (o.flyer or o.sp.element == "Su") and not sim.los_blocked(c.x, c.y, o.x, o.y, c.team))
	if target == null: target = api.nearest_enemy(c, rng_u, func(o): return not sim.los_blocked(c.x, c.y, o.x, o.y, c.team))
	if target != null:
		if c.quiver <= 0: api.hold(c); return
		api.shoot(c, target); return
	var tanks := []
	for a in api.allies_near(c, 400.0):
		if a.dmg > 6.0 and not a.rooted and not a.tags.has("passive"): tanks.append(a)
	if not tanks.is_empty():
		tanks.sort_custom(func(a, b): return api.dist(c, a) < api.dist(c, b))
		var tank = tanks[0]
		var own := api.own_hoard(c.team)
		var ang := atan2(tank.y - own.y, tank.x - own.x)
		var px: float = tank.x - cos(ang) * 90.0
		var py: float = tank.y - sin(ang) * 90.0
		if Vector2(c.x, c.y).distance_to(Vector2(px, py)) > 30.0: api.move_to(c, px, py, false); return
		api.guard(c); return
	if not c.mem.has("vantage"):
		var own2 := api.own_hoard(c.team)
		c.mem["vantage"] = Vector2(own2.x + (api.enemy_hoard(c.team).x - own2.x) * 0.3 + sim.rng.range_f(-60, 60), c.y + sim.rng.range_f(-80, 80))
	var v: Vector2 = c.mem.vantage
	if Vector2(c.x, c.y).distance_to(v) > 20.0: api.move_to(c, v.x, v.y, false); return
	api.guard(c)

static func _chemist(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var seek := float(c.vars.get("seekRange", 200))
	var hurt := []
	for a in api.allies_near(c, seek):
		if a != c and a.hp < a.max_hp * (0.7 if c.riding else 0.55): hurt.append(a)
	hurt.sort_custom(func(a, b): return a.hp / a.max_hp < b.hp / b.max_hp)
	if c.riding:
		if not hurt.is_empty() and api.off_cooldown(c, "heal"): api.heal(c, hurt[0]); return
		var bf := []
		for a in api.allies_near(c, seek):
			if a != c and int(a.mem.get("buffed_until", 0)) < api.sim.tick and a.dmg > 1.0: bf.append(a)
		if not bf.is_empty() and api.off_cooldown(c, "buff"):
			bf.sort_custom(func(a, b): return a.dmg > b.dmg)
			api.buff(c, bf[0]); return
		api.hold(c); return
	if api.flee_threats(c, 70.0): return
	if not hurt.is_empty() and api.off_cooldown(c, "heal"):
		if api.dist(c, hurt[0]) > 46.0: api.move_to(c, hurt[0].x, hurt[0].y, true); return
		api.heal(c, hurt[0]); return
	var rems: Array = api.sim.remnants.duplicate()
	rems.sort_custom(func(a, b): return api.dist(c, a) < api.dist(c, b))
	if not rems.is_empty() and api.dist(c, rems[0]) < seek:
		if api.dist(c, rems[0]) > 20.0: api.move_to(c, rems[0].x, rems[0].y, false); return
		api.collect_makari(c, rems[0]); return
	for a in api.allies_near(c, seek):
		if a.species == "sru_vorn" and not a.mem.get("chemist_acid", false):
			if api.dist(c, a) > 50.0: api.move_to(c, a.x, a.y, false); return
			api.supply_acid(c, a); return
	var bf2 := []
	for a in api.allies_near(c, 120.0):
		if a != c and int(a.mem.get("buffed_until", 0)) < api.sim.tick: bf2.append(a)
	if not bf2.is_empty() and api.off_cooldown(c, "buff"):
		bf2.sort_custom(func(a, b): return a.dmg > b.dmg)
		api.buff(c, bf2[0]); return
	var al := []
	for a in api.allies_near(c, 700.0):
		if a != c: al.append(a)
	if not al.is_empty():
		var cx := 0.0
		var cy := 0.0
		for a in al:
			cx += a.x
			cy += a.y
		cx /= al.size()
		cy /= al.size()
		if Vector2(c.x, c.y).distance_to(Vector2(cx, cy)) > 90.0: api.move_to(c, cx, cy, false); return
	api.guard(c)

## The Keilia Builder: tower 1, the front wall line, tower 2, the Builder's Hut;
## shelters in the Hut, sallies out to repair, and keeps the works upgraded.
## Builders down tools during the Sunear'Zikhron.
static func _builder(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var own := api.own_hoard(c.team)
	var mine := api.structures_of(c.team)
	var hut = null
	for s in mine:
		if s.get("is_hut", false): hut = s
	if api.storm():
		c.mem.erase("building")
		if hut != null:
			if c.in_hut == "":
				if api.dist(c, hut) > 30.0: api.move_to(c, hut.x, hut.y, true); return
				api.enter_hut(c, hut)
			return
		api.move_to(c, own.x, own.y, false); return
	if c.mem.has("building"): api.continue_build(c); return
	var cornered := api.enemies_near(c, 40.0 + c.radius)
	if not cornered.is_empty(): api.attack(c, cornered[0]); return
	if api.flee_threats(c, 60.0): return
	var bps := api.builder_blueprints(c.team)
	var built := {}
	for s in mine:
		built[s.role] = true
	var unbuilt := []
	for bp in bps:
		if not built.has(bp.role): unbuilt.append(bp)
	var damaged = null
	for s in mine:
		if s.get("is_hut", false) or s.hp >= s.max_hp * 0.85: continue
		if not api.enemies_near({"x": s.x, "y": s.y, "side": c.side}, 80.0).is_empty(): continue
		if damaged == null or api.dist(c, s) < api.dist(c, damaged): damaged = s
	var up_target := func():
		if not api.upgrade_ready(c.team): return null
		var claimed := api.roles_in_progress(c.team)
		var best = null
		for s in api.pending_upgrades(c.team):
			if claimed.has("up:" + s.role): continue
			if best == null or api.dist(c, s) < api.dist(c, best): best = s
		return best
	if c.in_hut != "":
		var work: bool = hut == null or not unbuilt.is_empty() or damaged != null or up_target.call() != null
		if work: api.leave_hut(c)
		else: api.guard(c); return
	if c.picks.get("relicIntegration", false) and api.structures_of(c.team, "ward").is_empty():
		api.start_build(c, "ward"); api.continue_build(c); return
	if damaged != null:
		var closer := false
		for a in api.allies_near(c, 1000.0):
			if a.sp.get("behavior", "") == "builder" and a.in_hut == "" and (not a.mem.has("building") or a.mem.building.bp.kind == "repair") and api.dist(a, damaged) < api.dist(c, damaged) - 1.0:
				closer = true
		if not closer:
			if api.dist(c, damaged) > 30.0: api.move_to(c, damaged.x, damaged.y, true); return
			api.repair(c, damaged); return
	if not unbuilt.is_empty():
		var prog := api.roles_in_progress(c.team)
		var target = unbuilt[0]
		for bp in unbuilt:
			if not prog.has(bp.role): target = bp; break
		api.start_build(c, target); api.continue_build(c); return
	var up = up_target.call()
	if up != null: api.start_upgrade(c, up); api.continue_build(c); return
	if hut != null:
		if api.dist(c, hut) > 30.0: api.move_to(c, hut.x, hut.y, true); return
		api.enter_hut(c, hut); return
	var es := api.structures_of(1 - c.team)
	if not es.is_empty() and c.picks.get("siegeProficiency", false):
		if api.dist(c, es[0]) > 60.0: api.move_to(c, es[0].x, es[0].y, false); return
		api.demolish(c, es[0]); return
	api.move_to(c, own.x + (api.enemy_hoard(c.team).x - own.x) * 0.14, own.y, false)

static func _karnen(_sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var th = api.nearest_enemy(c, 90.0 + float(c.vars.get("bravery", 0.5)) * -50.0 + c.radius)
	if th != null: api.flee_threats(c, 160.0); return
	for a in api.allies_near(c, 400.0):
		if a.sp.get("behavior", "") == "archer_unit" and a.quiver < 8:
			if api.dist(c, a) > 26.0: api.move_to(c, a.x, a.y, false); return
			api.resupply(c, a); return
	var al := api.allies_near(c, 300.0)
	if not al.is_empty() and api.dist(c, al[0]) > 140.0: api.move_to(c, al[0].x, al[0].y, false); return
	api.forage(c)

static func _kuni_byrd(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	if int(c.mem.get("fed_until", 0)) > sim.tick: api.circle(c); return
	var nest := api.enemies_near({"x": c.home_x, "y": c.home_y, "side": c.side}, 150.0)
	if not nest.is_empty() and float(c.vars.get("nestDefence", 0.5)) > 0.5: api.attack(c, nest[0], false, true); return
	var rival = null
	for o in api.creatures_of("kuni_byrd") + api.creatures_of("kuni_byrd_ridden"):
		if o != c and o.side != c.side: rival = o; break
	var prey = api.nearest_enemy(c, 350.0, func(o): return o.size_idx + 1 >= float(c.vars.get("preyThreshold", 1.5)) - 1.0 and not o.flyer)
	if rival != null and prey != null and api.dist(rival, prey) < 200.0: api.attack(c, rival); return
	if prey != null:
		var guarded := api.enemies_near(prey, 90.0).size() > 1
		if guarded and c.picks.get("huntingStyle", "") == "patient stalker": api.circle(c); return
		api.dive(c, prey); return
	var small = api.nearest_enemy(c, 200.0, func(o): return o.size_idx <= c.size_idx - 2)
	if small != null and api.off_cooldown(c, "grab"): api.grab_drop(c, small); return
	for o in api.enemies_near(c, 100.0):
		if api.threat(c, o) > 1.5: api.move_away(c, o.x, o.y, true); return
	api.circle(c)

static func _kuni_byrd_ridden(sim: MatchSim, api: MatchApi, c: Dictionary) -> void:
	var la = api.last_attacker(c)
	if api.attacked_recently(c) and float(c.vars.get("riderProtection", 0.5)) > 0.6 and _alive(la): api.attack(c, la, false, true); return
	var cr := float(c.vars.get("commandResponse", 0.5))
	var ours = api.own_relic(c.team)
	if ours != null and ours.carrier >= 0 and cr > 0.4:
		var carrier = api.by_id(ours.carrier)
		if carrier != null: api.dive(c, carrier); return
	var support = api.nearest_enemy(c, 320.0, func(o): return o.sp.get("behavior", "") == "chemist" or o.sp.get("behavior", "") == "archer_unit")
	if support != null and cr > 0.55: api.dive(c, support); return
	_kuni_byrd(sim, api, c)
