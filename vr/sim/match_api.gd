class_name MatchApi
extends RefCounted
## The toolkit creature brains call (a port of the 2D engine's api()). Brains only
## set intents or use these actions; MatchSim carries them out. Deterministic: all
## randomness is the match seed's.

const TICK := MatchSim.TICK
var sim: MatchSim

func _init(s: MatchSim) -> void:
	sim = s

# ---------------------------------------------------------------- reading the field

func dist(a, b) -> float:
	return Vector2(a.x, a.y).distance_to(Vector2(b.x, b.y))

func by_id(id):
	return sim.creature_by_id(int(id)) if id != null else null

func last_attacker(c: Dictionary):
	return sim.creature_by_id(int(c.last_attacker))

func attacked_recently(c: Dictionary) -> bool:
	return sim.tick - int(c.last_hit_tick) < 60

func creatures_of(spid: String) -> Array:
	var out := []
	for c in sim.creatures:
		if c.species == spid and not c.dead and not c.riding:
			out.append(c)
	return out

## "The relic" from a creature's point of view is the rival's Relic (the one it can take).
func relic(team: int):
	var rl = sim.enemy_relic(team)
	if rl == null or rl.captured:
		return {"x": MatchSim.W / 2.0, "y": MatchSim.H / 2.0, "captured": true, "disabled": true, "carrier": -1, "carrier_team": -1}
	return rl

func own_relic(team: int):
	return sim.own_relic(team)

func own_hoard(team: int) -> Vector2:
	return sim.teams[team].hoard

func enemy_hoard(team: int) -> Vector2:
	return sim.teams[1 - team].hoard if sim.teams.size() > 1 else sim.teams[team].hoard

func structures_of(team: int, kind := "") -> Array:
	return sim.structures_of(team, kind)

func roles_in_progress(team: int) -> Array:
	var out := []
	for o in sim.creatures:
		if not o.dead and o.team == team and o.mem.has("building") and o.mem.building.has("bp"):
			out.append(o.mem.building.bp.role)
	return out

func storm() -> bool:
	return sim.zikhron()

func in_bog(c) -> bool:
	return sim.in_bog(c)

func in_water(c) -> bool:
	return sim.in_water(c)

func off_cooldown(c: Dictionary, key: String) -> bool:
	return int(c.mem.get("cd_" + key, 0)) <= sim.tick

func set_cooldown(c: Dictionary, key: String, seconds: float) -> void:
	c.mem["cd_" + key] = sim.tick + roundi(seconds / TICK)

func _side(c) -> int:
	return int(c.get("side", c.get("team", 0)))

func enemies_near(c, range_u: float) -> Array:
	var out := []
	var side := _side(c)
	for o in sim.creatures:
		if o.side == side or not sim.is_targetable(o):
			continue
		var d := dist(c, o)
		if o.camo_until > sim.tick and d > 34.0:
			continue
		if d < range_u:
			out.append(o)
	return out

func allies_near(c, range_u: float) -> Array:
	var out := []
	var side := _side(c)
	for o in sim.creatures:
		if not o.dead and not o.riding and o != c and o.side == side and dist(c, o) < range_u:
			out.append(o)
	return out

func all_near(c, range_u: float) -> Array:
	var out := []
	for o in sim.creatures:
		if not o.dead and not o.riding and o != c and dist(c, o) < range_u:
			out.append(o)
	return out

func nearest_enemy(c, range_u: float, filter: Callable = Callable()):
	return sim.nearest_enemy(c, range_u, filter)

func nearest_pickup(c, range_u := 200.0):
	var best = null
	var bd := range_u
	for pk in sim.pickups:
		if pk.carrier >= 0:
			continue
		var d := dist(c, pk)
		if d < bd:
			bd = d
			best = pk
	return best

func threat(c: Dictionary, o: Dictionary) -> float:
	return (o.size_idx + 1) * (1.0 + o.dmg / 20.0) / (c.size_idx + 1)

# ---------------------------------------------------------------- moving

func move_to(c: Dictionary, x: float, y: float, run := false) -> void:
	c.intent["move"] = {"x": x, "y": y, "run": run}

func move_away(c: Dictionary, x: float, y: float, run := false) -> void:
	var a := atan2(c.y - y, c.x - x)
	c.intent["move"] = {"x": clampf(c.x + cos(a) * 120.0, 90.0, MatchSim.W - 90.0), "y": clampf(c.y + sin(a) * 120.0, 90.0, MatchSim.H - 90.0), "run": run}

func flee_threats(c: Dictionary, range_u := 140.0) -> bool:
	var fx := 0.0
	var fy := 0.0
	var any := false
	for o in enemies_near(c, range_u):
		if threat(c, o) > 1.1:
			fx += c.x - o.x
			fy += c.y - o.y
			any = true
	if not any:
		return false
	move_to(c, c.x + fx, c.y + fy, true)
	return true

func hold(c: Dictionary) -> void: c.intent["state"] = "idle"
func lazy_hold(c: Dictionary) -> void: c.intent["state"] = "idle"
func guard(c: Dictionary) -> void: c.intent["state"] = "idle"
func sleep(c: Dictionary) -> void: c.intent["state"] = "dormant"
func shell_up(c: Dictionary) -> void: c.intent["state"] = "dormant"

func wake(c: Dictionary) -> void:
	if c.state == "dormant":
		c.state = "idle"

func posture(c: Dictionary, target: Dictionary) -> void:
	c.intent["state"] = "special"
	sim._face(c, target.x - c.x, target.y - c.y)

## The smart don't stand around: with nothing better to do they stroll to a morsel.
func guard_post(c: Dictionary) -> void:
	if sim.is_smart(c) and not c.rooted and nearest_enemy(c, 220.0) == null:
		var carrying := false
		for pk in sim.pickups:
			if pk.carrier == c.id:
				carrying = true
		if not carrying:
			var pk2 = nearest_pickup(c, 200.0)
			if pk2 != null:
				c.intent["move"] = {"x": pk2.x, "y": pk2.y, "run": false}
				return
	c.intent["state"] = "idle"

func patrol(c: Dictionary, radius: float) -> void:
	var pt = c.mem.get("patrol")
	if pt == null or Vector2(c.x, c.y).distance_to(pt) < 12.0:
		pt = Vector2(c.home_x + sim.rng.range_f(-radius, radius), c.home_y + sim.rng.range_f(-radius, radius))
		c.mem["patrol"] = pt
	c.intent["move"] = {"x": pt.x, "y": pt.y, "run": false}

func forage(c: Dictionary) -> void:
	var ft = c.mem.get("forage")
	if ft == null or Vector2(c.x, c.y).distance_to(ft) < 14.0:
		ft = Vector2(clampf(c.x + sim.rng.range_f(-160, 160), 90.0, MatchSim.W - 90.0), clampf(c.y + sim.rng.range_f(-160, 160), 90.0, MatchSim.H - 90.0))
		c.mem["forage"] = ft
	c.intent["move"] = {"x": ft.x, "y": ft.y, "run": false}

func wander_curious(c: Dictionary) -> void:
	forage(c)

func circle(c: Dictionary) -> void:
	var a := fmod(sim.time * 0.35 + c.id, TAU)
	c.intent["move"] = {"x": c.home_x + cos(a) * 130.0, "y": c.home_y + sin(a) * 90.0, "run": false}

func lurk(c: Dictionary, near) -> void:
	c.intent["move"] = {"x": near.x + cos(c.id) * 80.0, "y": near.y + sin(c.id) * 80.0, "run": false}
	c.camo_until = sim.tick + 30

# ---------------------------------------------------------------- fighting

func attack(c: Dictionary, target: Dictionary, _while_retreat := false, rush := false, use_breath := false, dmg_mul := 1.0) -> void:
	c.intent["attack_target"] = target
	c.intent["rush"] = rush
	c.intent["use_breath"] = use_breath
	c.intent["dmg_mul"] = dmg_mul
	if use_breath and off_cooldown(c, "breath") and dist(c, target) < float(c.vars.get("breathRange", 90)) + c.radius:
		breath(c, target)

func breath(c: Dictionary, target: Dictionary) -> void:
	if not off_cooldown(c, "breath"):
		return
	set_cooldown(c, "breath", float(c.vars.get("breathCooldown", 4)))
	c.state = "special"
	sim._ev("breath", {"id": c.id, "target": target.id, "el": c.sp.element})
	var rng_u: float = float(c.vars.get("breathRange", 90)) + c.radius
	if dist(c, target) <= rng_u + target.radius:
		sim.damage(target, c.dmg * 1.3, c)
	if c.species == "tyndael":
		sim.add_zone("fire", c.team, target.x, target.y, 34.0, 6.0, 0.0, c)
		c.heat = min(1.0, c.heat + 0.08)

func screech(c: Dictionary, target: Dictionary) -> void:
	set_cooldown(c, "screech", 9.0)
	c.state = "special"
	sim._ev("screech", {"id": c.id, "loud": true})
	var power := float(c.vars.get("screechPower", 2.0))
	if c.picks.get("screechType", "targeted") == "area":
		for o in sim.creatures:
			if not o.dead and o.side != c.side and dist(c, o) < 160.0:
				o.stunned_until = sim.tick + roundi(power * 0.7 / TICK)
	else:
		target.stunned_until = sim.tick + roundi(power / TICK)

func jet_blast(c: Dictionary, targets: Array) -> void:
	set_cooldown(c, "jet", 5.0)
	c.state = "special"
	var holes := roundi(float(c.vars.get("blowholes", 3)))
	for k in min(holes, targets.size()):
		var t: Dictionary = targets[k]
		sim.shoot_projectile(c, c.x, c.y, c.z + c.radius, t.x, t.y, t.z, 320.0, float(c.vars.get("jetPotency", 6)), "jet", float(c.vars.get("jetRange", 120)) / 320.0, c.side)
	sim._ev("jet", {"id": c.id})

func tongue_strike(c: Dictionary, target: Dictionary) -> void:
	c.state = "special"
	sim._face(c, target.x - c.x, target.y - c.y)
	sim._ev("tongue", {"id": c.id, "target": target.id})
	if c.attack_cd <= 0.0:
		c.attack_cd = 1.4 / float(c.vars.get("tongueSpeed", 1.0))
		sim.damage(target, c.dmg * float(c.vars.get("jawStrength", 1.2)), c)
		if c.picks.get("postCatch", "") == "knockdown":
			target.stunned_until = sim.tick + roundi(0.7 / TICK)
		if target.flyer:
			target.z = max(0.0, target.z - 60.0) # the tongue drags a flyer down
	if target.dmg > 18.0 and sim.rng.chance(0.02):
		c.mem["tongue_severed"] = true

func shoot(c: Dictionary, target: Dictionary) -> void:
	if c.attack_cd > 0.0 or sim.los_blocked(c.x, c.y, target.x, target.y, c.team):
		return
	var tower_mul := 1.0
	var reach: float = c.attack_range
	var tw = sim.structure_by_id(c.on_tower) if c.on_tower != "" else null
	if tw != null:
		var d := dist(tw, target)
		if tw.has("cone_half"):
			var ang := atan2(target.y - tw.y, target.x - tw.x)
			var diff := absf(fposmod(ang - float(tw.cone_dir) + PI * 3.0, TAU) - PI)
			if diff > float(tw.cone_half) or d > float(tw.get("cone_range", tw.far)):
				return
			tower_mul = 2.5 * float(tw.power_mul)
			reach = float(tw.get("cone_range", tw.far))
		else:
			if d > float(tw.far):
				return
			tower_mul = (2.5 if d <= float(tw.close) else 1.5) * float(tw.power_mul)
			reach = float(tw.far)
	c.state = "attack"
	sim._face(c, target.x - c.x, target.y - c.y)
	var in_tower := tw != null
	c.attack_cd = (1.6 / float(c.vars.get("drawSpeed", 1.0))) * (0.82 if in_tower else 1.0)
	if not in_tower:
		c.quiver -= 1
	var spd := 640.0 if in_tower else 460.0
	var lead := 0.32 if in_tower else 0.1
	var tx: float = target.x
	var ty: float = target.y
	var mv = target.intent.get("move")
	if mv != null:
		tx += (float(mv.x) - target.x) * lead
		ty += (float(mv.y) - target.y) * lead
	var air := 1.35 if (target.flyer or target.sp.element == "Su") else 1.0
	sim.shoot_projectile(c, c.x, c.y, c.z + c.radius, tx, ty, target.z, spd, c.dmg * float(c.vars.get("bowQuality", 1.0)) * air * tower_mul, "arrow", reach / spd + 0.05, c.side)
	if in_tower and target.flyer:
		sim.mark_tower_aggro(target, tw)

func throw_hanii(c: Dictionary, target: Dictionary) -> void:
	set_cooldown(c, "hanii", 7.0)
	c.state = "special"
	sim.shoot_projectile(c, c.x, c.y, c.z + c.radius, target.x, target.y, target.z, 360.0, c.dmg * 1.6 * float(c.vars.get("haniiAccuracy", 0.8)), "hanii", float(c.vars.get("haniiRange", 100)) / 360.0, c.side)

func dive(c: Dictionary, target: Dictionary) -> void:
	c.intent["attack_target"] = target
	c.intent["rush"] = true
	c.intent["dmg_mul"] = float(c.vars.get("diveSpeed", 1.5))

func grab_drop(c: Dictionary, target: Dictionary) -> void:
	set_cooldown(c, "grab", 10.0)
	c.state = "special"
	sim.damage(target, c.dmg * 1.2, c)
	target.x = clampf(target.x + sim.rng.range_f(-70, 70), 14.0, MatchSim.W - 14.0)
	target.y = clampf(target.y + sim.rng.range_f(-70, 70), 14.0, MatchSim.H - 14.0)
	target.stunned_until = sim.tick + roundi(1.0 / TICK)
	sim._ev("attack", {"id": c.id, "target": target.id})

func flail(c: Dictionary) -> void:
	c.intent["state"] = "special"
	c.state = "special"
	if c.attack_cd <= 0.0:
		c.attack_cd = 0.8
		for o in sim.creatures:
			if not o.dead and o.side != c.side and dist(c, o) < float(c.vars.get("reach", 26)) + c.radius + o.radius:
				sim.damage(o, float(c.vars.get("spikeDamage", 3)), c)

func regen(c: Dictionary, rate: float) -> void:
	c.mem["regen"] = rate

func camo(c: Dictionary) -> void:
	c.camo_until = sim.tick + roundi((float(c.vars.get("camo", 0.5)) * 4.0) / TICK)

func seek_heat(c: Dictionary) -> void:
	for z in sim.zones:
		if z.kind == "fire":
			c.intent["move"] = {"x": z.x, "y": z.y, "run": true}
			if dist(c, z) < z.r:
				c.heat = min(1.0, c.heat + TICK * 0.5)
			return
	c.heat = min(1.0, c.heat + TICK * float(c.vars.get("flameRegen", 0.4)) * 0.3)
	patrol(c, 60.0)

func burn_ground(c: Dictionary) -> void:
	patrol(c, 120.0)
	if sim.rng.chance(0.05):
		sim.add_zone("fire", c.team, c.x, c.y, 26.0, 4.0, 0.0, c)

func build_bog(c: Dictionary) -> void:
	var mine := 0
	for z in sim.zones:
		if z.kind == "bog" and z.owner == c.id:
			mine += 1
	if mine >= 3:
		return
	sim.zones.append({"id": sim.id_counter, "kind": "bog", "team": c.team, "x": c.x + sim.rng.range_f(-70, 70), "y": c.y + sim.rng.range_f(-70, 70), "r": 44.0, "life": 9999.0,
		"potency": float(c.vars.get("acidPotency", 8)) * (1.5 if c.mem.get("chemist_acid", false) else 1.0), "owner": c.id})
	sim.id_counter += 1
	sim._ev("zone", {"kind": "bog"})

func biolum_flash(c: Dictionary) -> void:
	sim._ev("biolum", {"id": c.id})
	var foe = nearest_enemy(c, 220.0)
	if foe != null and sim.rng.chance(float(c.vars.get("deception", 0.4))):
		foe.mem["forage"] = Vector2(c.x + sim.rng.range_f(-150, 150), c.y + sim.rng.range_f(-150, 150))

# ---------------------------------------------------------------- the Relic, the Duat, support

func pick_relic(c: Dictionary) -> void:
	sim.pick_relic(c)

func can_teleport(c: Dictionary) -> bool:
	return not c.carrying_relic and off_cooldown(c, "tp")

func teleport(c: Dictionary, x: float, y: float) -> void:
	set_cooldown(c, "tp", float(c.vars.get("teleportCooldown", 6)))
	var prec := float(c.vars.get("precision", 0.8))
	x += sim.rng.range_f(-1, 1) * (1.0 - prec) * 90.0
	y += sim.rng.range_f(-1, 1) * (1.0 - prec) * 90.0
	var rng_u := float(c.vars.get("teleportRange", 200))
	if Vector2(c.x, c.y).distance_to(Vector2(x, y)) > rng_u:
		var a := atan2(y - c.y, x - c.x)
		x = c.x + cos(a) * rng_u
		y = c.y + sin(a) * rng_u
	for o in sim.creatures:
		if not o.dead and Vector2(x, y).distance_to(Vector2(o.x, o.y)) < o.radius + c.radius:
			x += o.radius + c.radius
			break
	sim._ev("teleport", {"id": c.id, "x": c.x, "y": c.y})
	c.x = clampf(x, 20.0, MatchSim.W - 20.0)
	c.y = clampf(y, 20.0, MatchSim.H - 20.0)

## The Duat raid: skim surplus resources from the rival's hoard, weighted to the colours its pouch leans on.
func steal_resource(c: Dictionary) -> void:
	c.intent["state"] = "special"
	var T: Dictionary = sim.teams[1 - c.team]
	var total := 0
	for el in MatchSim.ELS:
		total += int(T.resources[el])
	var cap := maxi(1, roundi(float(c.vars.get("duatCapacity", 4)))) if int(c.tok.rarity) >= 6 else 1
	var floor_n: int = max(4, roundi(float(sim.settings.pulse_amount) * 2.0))
	var w := {"Fti": 0.0, "Su": 0.0, "Eldi": 0.0, "Ular": 0.0}
	for e in T.pouch:
		w[e.sp.element] = float(w.get(e.sp.element, 0.0)) + 1.0
	var grabbed := 0
	while int(c.mem.get("stolen", 0)) < cap and total > floor_n:
		var tot := 0.0
		var wt := []
		for el in MatchSim.ELS:
			var v: float = max(0.001, w[el]) if int(T.resources[el]) > 0 else 0.0
			tot += v
			wt.append(v)
		if tot <= 0.0:
			break
		var r := sim.rng.next() * tot
		var pick := MatchSim.ELS[0]
		for i in 4:
			r -= wt[i]
			if r <= 0.0:
				pick = MatchSim.ELS[i]
				break
		T.resources[pick] -= 1
		total -= 1
		var sv: Dictionary = c.mem.get("stolen_vec", {"Fti": 0, "Su": 0, "Eldi": 0, "Ular": 0})
		sv[pick] = int(sv[pick]) + 1
		c.mem["stolen_vec"] = sv
		c.mem["stolen"] = int(c.mem.get("stolen", 0)) + 1
		grabbed += 1
	if grabbed > 0:
		sim._ev("steal", {"id": c.id, "team": c.team})

func deposit_stolen(c: Dictionary) -> void:
	var sv: Dictionary = c.mem.get("stolen_vec", {})
	for el in sv:
		sim.teams[c.team].resources[el] += int(sv[el])
	c.mem.erase("stolen_vec")
	c.mem["stolen"] = 0

func heal(c: Dictionary, ally: Dictionary) -> void:
	set_cooldown(c, "heal", float(c.vars.get("healCooldown", 6)))
	c.state = "special"
	ally.hp = min(ally.max_hp, ally.hp + float(c.vars.get("healPower", 8)) * 3.0)
	sim._ev("heal", {"id": ally.id})

func buff(c: Dictionary, ally: Dictionary) -> void:
	set_cooldown(c, "buff", 8.0)
	c.state = "special"
	var mk := int(c.mem.get("makari_power", 0)) > 0
	var pot := float(c.vars.get("buffPotency", 0.2)) * (1.5 if mk else 1.0)
	var dur := float(c.vars.get("buffDuration", 8)) * (1.4 if mk else 1.0)
	ally.buffs.append({"dmgMul": 1.0 + pot, "speedMul": 1.0 + pot * 0.4, "until": sim.tick + roundi(dur / TICK)})
	ally.mem["buffed_until"] = sim.tick + roundi(dur / TICK)
	if mk:
		c.mem.makari_power = int(c.mem.makari_power) - 1
	sim._ev("buff", {"id": ally.id})

func collect_makari(c: Dictionary, remnant: Dictionary) -> void:
	if sim.remnants.has(remnant):
		sim.remnants.erase(remnant)
		c.mem["makari_power"] = int(c.mem.get("makari_power", 0)) + 2
		c.state = "special"

func supply_acid(c: Dictionary, vorn: Dictionary) -> void:
	vorn.mem["chemist_acid"] = true
	c.state = "special"
	sim._ev("buff", {"id": vorn.id})

func resupply(c: Dictionary, archer: Dictionary) -> void:
	archer.quiver = roundi(float(archer.vars.get("quiver", 20)))
	c.state = "special"

# ---------------------------------------------------------------- building (the Builder's plan)

func builder_blueprints(team: int) -> Array:
	return sim.builder_blueprints(team)

func start_build(c: Dictionary, bp) -> void:
	if typeof(bp) == TYPE_STRING:
		if bp != "ward":
			return
		var rl = sim.own_relic(c.team)
		var own: Vector2 = sim.teams[c.team].hoard
		bp = {"role": "ward", "kind": "ward", "x": rl.x if rl != null else own.x, "y": rl.y if rl != null else own.y, "spec": {}}
	c.mem["building"] = {"bp": bp, "progress": 0.0}

func continue_build(c: Dictionary) -> void:
	if not c.mem.has("building"):
		return
	var b: Dictionary = c.mem.building
	var bp: Dictionary = b.bp
	var tx: float = bp.x
	var ty: float = bp.y
	if bp.kind == "upgrade":
		var st = sim.structure_by_id(bp.target)
		if st == null or st.upgraded:
			c.mem.erase("building")
			return
		tx = st.x
		ty = st.y
	if Vector2(c.x, c.y).distance_to(Vector2(tx, ty)) > 40.0:
		c.intent["move"] = {"x": tx, "y": ty, "run": true}
		return
	c.state = "attack"
	c.intent["state"] = "attack"
	sim._face(c, tx - c.x, ty - c.y)
	var helpers := 0
	for o in sim.creatures:
		if not o.dead and o.team == c.team and o.mem.has("building") and o.mem.building.bp.role == bp.role:
			helpers += 1
	b.progress += float(c.vars.get("buildSpeed", 1.0)) * TICK * (1.0 + 0.6 * (helpers - 1))
	if sim.tick % 14 == 0:
		sim._ev("hammer", {"id": c.id, "x": tx, "y": ty})
	if b.progress >= 1.0:
		if bp.kind == "upgrade":
			var st2 = sim.structure_by_id(bp.target)
			if st2 != null:
				sim.upgrade_one(st2)
		else:
			var exists := false
			for s in sim.structures:
				if s.team == c.team and s.role == bp.role and s.hp > 0.0:
					exists = true
			if not exists:
				sim.raise_structure(c, bp)
		c.mem.erase("building")

func start_upgrade(c: Dictionary, s: Dictionary) -> void:
	c.mem["building"] = {"bp": {"role": "up:" + s.role, "kind": "upgrade", "target": s.id, "x": s.x, "y": s.y}, "progress": 0.0}

func repair(c: Dictionary, s: Dictionary) -> void:
	c.state = "attack"
	c.intent["state"] = "attack"
	sim._face(c, s.x - c.x, s.y - c.y)
	if c.attack_cd <= 0.0:
		c.attack_cd = 0.7 / float(c.vars.get("buildSpeed", 1.0))
		s.hp = min(s.max_hp, s.hp + float(c.vars.get("repairSpeed", 1.0)) * 18.0)
		sim._ev("hammer", {"id": c.id, "x": s.x, "y": s.y})

func demolish(c: Dictionary, s: Dictionary) -> void:
	c.state = "attack"
	if c.attack_cd <= 0.0:
		c.attack_cd = 1.0
		s.hp -= c.dmg * 1.5

func mount_tower(c: Dictionary, s: Dictionary) -> void:
	if s.occupants.size() >= int(s.get("capacity", 1)) or s.occupants.has(c.id):
		return
	s.occupants.append(c.id)
	c.on_tower = s.id
	c.quiver = max(c.quiver, roundi(float(c.vars.get("quiver", 20))))

func enter_hut(c: Dictionary, hut: Dictionary) -> void:
	c.in_hut = hut.id
	c.on_tower = ""
	c.x = hut.x
	c.y = hut.y
	if not c.mem.has("hut_since_pulse"):
		c.mem["hut_since_pulse"] = sim.pulse_index

func leave_hut(c: Dictionary) -> void:
	c.in_hut = ""
	c.mem.erase("hut_since_pulse")

func fort_level(team: int) -> int:
	return sim.fort_level(team)

func upgrade_ready(team: int) -> bool:
	return sim.upgrade_ready(team)

func pending_upgrades(team: int) -> Array:
	return sim.pending_upgrades(team)
