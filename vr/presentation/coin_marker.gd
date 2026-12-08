class_name CoinMarker
extends Sprite3D
## A small coin floating over a creature, in its horde's colour, like the seal
## token the 2D game can float over its creatures. It always faces you, bobs a
## little, and never shrinks below about a degree across, so a creature far down
## the field is still easy to spot and to tell apart.

const MIN_DEG := 1.1     # smallest it gets on screen, in degrees
const BODY_FRAC := 0.7   # otherwise this much of the creature's radius across
const TEAM_COLS := [Color(0.98, 0.8, 0.32), Color(0.92, 0.32, 0.3)]
static var _tex := {}

static func texture_for(team: int) -> Texture2D:
	if _tex.has(team):
		return _tex[team]
	var n := 64
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	var col: Color = TEAM_COLS[team] if team == 0 or team == 1 else Color(0.7, 0.72, 0.75) # wild ones: pale grey
	var c := (n - 1) * 0.5
	for y in n:
		for x in n:
			var d := Vector2(x - c, y - c).length() / c
			var p := Color(0, 0, 0, 0)
			if d <= 1.0:
				# rim, face, a fine inner ring and a raised boss, lit from the top left
				var light := 1.0 - 0.25 * ((x - c) + (y - c)) / (c * 2.0)
				if d > 0.82:
					p = col.lightened(0.15) * light
				elif d > 0.74:
					p = col.darkened(0.45)
				elif absf(d - 0.55) < 0.05:
					p = col.lightened(0.25)
				elif d < 0.22:
					p = col.lightened(0.35) * light
				else:
					p = col.darkened(0.15) * light
				p.a = clampf((1.0 - d) * c, 0.0, 1.0) # soft edge
				if d > 0.96:
					p = Color(0.05, 0.04, 0.03, p.a) # dark outline so it reads on any ground
			img.set_pixel(x, y, p)
	img.generate_mipmaps()
	var t := ImageTexture.create_from_image(img)
	_tex[team] = t
	return t

static func make(team: int) -> CoinMarker:
	var m := CoinMarker.new()
	m.texture = texture_for(team)
	m.pixel_size = 1.0 / 64.0
	m.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	m.shaded = false
	m.no_depth_test = true
	m.render_priority = 4
	m.alpha_cut = SpriteBase3D.ALPHA_CUT_DISABLED
	return m

## Place it over a creature. local_pos is the creature's spot in the arena's
## own units; unit is metres per arena unit; head is your eye in the world.
func follow(local_pos: Vector3, radius: float, unit: float, head: Vector3, t: float, phase: float) -> void:
	var world_r := radius * unit
	var above := local_pos + Vector3(0, radius * 1.9 + sin(t * 2.0 + phase) * radius * 0.12, 0)
	position = above
	var dist := global_position.distance_to(head)
	var size := maxf(world_r * BODY_FRAC * 2.0 * 0.5, dist * tan(deg_to_rad(MIN_DEG)))
	scale = Vector3.ONE * size / max(unit, 1e-6)
