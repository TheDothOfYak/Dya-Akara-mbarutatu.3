© 2026 Isaac Flake. All Rights Reserved.

# Lútut Rider: design notes

You are an Eikar riding a Lútut out from the roost, as far as it will go. Each ride ends when something
goes wrong. You come back with teeth, spend them, and ride further next time.

## What makes it its own game
- **Flight, not driving or flapping.** The Lútut is a heavy stone drop with bat wings. Speed makes lift,
  the nose decides where the lift goes, and too steep a nose stalls it. It can't climb on beats alone
  (beats weaken as the nose rises, and a stall drops the nose), so the rhythm is: dive for speed, swoop
  up, glide, beat a little, dive again. Holding BEAT does not keep you up.
- **Fuel is hunting.** The gullet is the fuel tank and it only refills with meat. You don't pick up cans:
  you swoop down on prey that runs (Hoppers), scatters (Byrds), is too heavy to take slowly (Shellbacks)
  or only shows itself mid-leap (Mud Eels). Lútut are carnivores and never bite: they suck prey in.
- **A fragile end and a hard end.** The head is near unbreakable and smashes stones; the thin tail cracks.
  So you want to come in nose-level or nose-down and fast, the opposite of a careful landing, but too
  steep or too hard throws your Eikar.

## How it looks
- **The taming, in 3D** (`js/lr_tame3d.js`): Torcain's Run's Lútut model and Eikar, three.js from `rpg/vendor/`,
  the same lighting as Torcain's Run's open regions. Phases: arrive (it circles and lands), creep (move only while
  it isn't looking; caught moving, it screeches you back), leap (GRAB when close and it isn't looking), buck (balance
  needle: its roll pulls you to the low side, lean against it; GRAB through screeches and barrel rolls; wildness
  drains while you stay steady; thrown off, you try again with a little wildness back), calm (it glides down: tamed).
  Harder for a grown (×1.3) and an old (×1.6) Lútut. If 3D can't start, the Lútut is simply given to you.
- **The ride** (`js/lr_art_tw.js`): Tuftwood's clarity with the real models' shapes. Everything round the Lútut is
  painted the way Four Brothers: Tuftwood is (`mini-games/tuftwood/src/`): a warm ink line (#3a2a22), gradients lit
  from the upper left, pom-pom trees, earth with strata, roots and inked pebbles, three-tone grass with hanging turf
  and blades in front, glow clouds and light shafts, a paper grain, Gaegu; the roost menus in parchment and ink.
- **The Lútut and the Eikar in the ride** are sprites rendered from Torcain's Run's 3D models (`img/model/*.png`):
  side on and facing right like the 4 Brothers pixel sprite (turned 18° toward you so both wings read), posed by the
  model's own clips (Fly ×8, Glide, Dive, Walk ×6, Stand, Suck, Screech, Hurt, Death; the Eikar sat astride, leaning
  forward, falling), each with Tuftwood's ink outline.
- **Where the Eikar sits:** up on the Lútut's head, just behind the horns, tipped forward, a hand on each horn: the
  Eikar steer by the horns and hold on by them. The rider is rendered together with the Lútut in every riding frame
  (`<pose>_r.png`), so it moves with each wingbeat and the wings pass in front of it; a few frames on its own are for
  after the Eikar is thrown. The same seat and grip are used in the 3D taming (`SEAT`, `HORN`, `LEAN` in
  `tools/render_sprites.html` and `js/lr_tame3d.js`: head radii forward and up from the body's middle). `img/model/frames.js` gives each frame's body middle, saddle,
  mouth and tail ball, so the sprite lines up with the ride's hit points and the Eikar sits in the saddle.
  Re-render after the model changes: `node mini-games/lutut-rider/tools/render_sprites.js` (needs Playwright; runs
  on the software renderer). The mouth-to-tail length of the standing frame is the ride's Lútut length.
- The earlier pixel look (`js/lr_art.js`, the 4 Brothers sprites in `img/fbw_lutut_*.png`) is kept but not loaded.

## On phones
- **Quality steps itself** (`tuneQuality` in `js/lr_main.js`): 2 = everything at 2× (computers), 1 = 1.5× with no
  paper grain (where phones start), 0 = 1× with fewer clouds and plainer earth. Any device steps down when frames take
  over 24 ms and back up when they're under 13.5 ms. The sky (with sun, moon, stars, light shafts), each cloud and the
  vignette are painted once and reused, since phones run out of fill-rate long before they run out of code speed.
- Riding goes full screen and sideways where the browser allows it (Android); held upright, a hint suggests turning
  the phone. Tips sit clear of the thumbs, and the HUD sits on parchment so it reads on a bright sky. Phones buzz on
  cracks, crashes and smashes (where they can).
- The 3D taming is lighter on phones: 1.25× pixels, no antialiasing, 512 shadows, less grass and fewer trees.

## The start: off a cliff
- Every ride starts high on a cliff (`cliff` in each region: 34 m in Beuhk Downs, 40 on the Road North, 55 in the
  Shard Canyons, 30 in Duskwater Marsh, 60 on Storm Ridge, above the highest land just ahead). In the Downs and on the
  Road the roost stands on the cliff top; in the Canyons, the Marsh and on the Ridge the ledge is the floor of a cave
  mouth in the mountainside (`start: 'cave'`). The face is near sheer (`LR.FACE`, 7 m) and drawn in rock.
- The ride begins with the leap: the Lútut is already out over the lip at 11 m/s, nose a touch up, with a short
  stall guard, so you take over in the air straight away (glide, or dive off the cliff and swoop). The camera opens
  on the cliff and the cave or roost, then eases into the usual follow.
- The ground check can't mistake a steep face for a landing (`csC`). A ride ends when the Lútut has stopped on the
  ground without the meat to run up and take off again.

## Gliding, diving and the swoop
- **Meat is only spent on wingbeats.** Gliding, diving and coasting along cost nothing.
- **Left alone it glides like a real glider, but height is precious**: trimmed to its gliding angle of attack
  (lift coefficient 0.85) it settles at about 13 m/s with the nose near level, on a path about 15 to 17° down
  (`LR.CD0`, the drag of body and wings, sets this: about 3.5 m forward for each metre down). Hands off, the leap off
  the cliff carries it 115 to 155 m in the Downs, on the Road and in the Marsh (further where the land falls away).
  Height comes back from swoops, warm air and wingbeats (meat), so the rhythm is: dive down a slope, swoop over the
  next rise, hunt to refuel.
- **The swoop:** tuck into a dive for more than 0.35 s, get above 16 m/s, then let go: for up to 5 s (while over
  14 m/s) drag drops to a fifth of a clean wing's (so a swoop slips through the air where a plain glide doesn't), the nose bites hard to round out (lift capped near 3.5 g so it isn't a wrench),
  climbs gently while it's fast and levels into a glide. Climbing back more than 6 m pays "Swoop! +N m"
  (6 + 1.5 per metre, × the distance bonus). A 2 s dive from 60 m up climbs back about 33 m. BEAT can help the pull-up
  without spoiling the swoop; tucking again ends it. Feat: Swooper (25 swoops).

## Teeth for time in the air
- Every second in the air pays: 1 tooth a second at the start, × 1.6 per km out with no cap (about 10 a second at
  5 km, 110 at 10 km, 1,150 at 15 km), in full when it flies low over the land (under about 6 m) or fast (over about 23 m/s), and about a third
  when it just drifts high and slow (`LR.airStyle`).
- Loops only pay when they're real (flying properly, at least a second apart); the spin rate is capped, so a Lútut
  wedged against the ground can't whirl out free loops. It shows on the HUD while you fly ("🦷 n/s") and as "Time in the air" in the pay at the end.

## Growth (it compounds)
- Upgrades multiply per level: wings ×1.07 power and ×1.022 lift, gullet ×1.1 size, ×1.06 reach and ×0.96 beat cost,
  tail ×1.08 toughness, saddle ×1.06. Costs grow ×1.62 per level.
- Trick and smash bonuses are × 1.6 per kilometre out. Distance pays `400 × (e^(d/2000) − 1)`: about 114 at 500 m,
  260 at 1 km, 690 at 2 km, 1,400 at 3 km, 7,600 at 6 km.

## Take-off
- Holding BEAT on the ground runs the Lútut along; once it's going faster than `8.5 + 2.2 × mass` m/s, one big beat
  lifts it clean off (nose up a touch, a 1.2 s guard window). While it beats, a stall guard holds the angle of attack
  under 0.34 rad (0.26 just after take-off) and the nose under 0.45 rad, so holding BEAT is a steady climb, not a
  stall. The standing hop is only for when it's really stuck (beating, under 1.5 m/s, for 0.6 s).

## Rules (all in `js/lr_sim.js`)
- Lift = `0.06 × lift × CL(α) × v²`. CL rises with the angle of attack to a stall at 0.42 rad, then falls.
  Tucked wings give almost no lift and little drag.
- Pitch: BEAT +2.5, TUCK −4.2 (× turn), plus the air turning the nose to follow the flight, and the stall drop.
- Meat: `beatCost` per second while beating, nothing otherwise.
- Landing (impact = speed into the ground, diff = body angle minus slope):
  thrown if |diff| > grip or impact > hardHit; a crack if nose-up (diff > 0.22) and impact > 0.55·tailHit,
  or level and impact > 1.3·tailHit; head-first landings never crack, they plough (lose speed).
  Clean landing: more than 1 s in the air, impact under 5.5, |diff| under 0.3.
- Stones break head first above `smashV × (0.6 + h/6)` m/s (trees need 1.5× and are taller).
- Ends: thrown, tail shattered, sank (marsh water), fell (chasm), hungry (empty and stopped 1.5 s).

## Progress
- Teeth: pickups (1/5/25/100 by distance), prey, tricks × 1.6 per km, and the distance pay above.
- Lútut: Young (free), Grown (2,500), Old (9,000). Upgrades per Lútut: wing membrane, gullet, tempered
  tail, saddle and straps, 10 levels each, cost `upBase × 1.62^level`.
- Regions: Beuhk Downs (free), The Road North (1,500), The Shard Canyons (6,000), Duskwater Marsh (15,000),
  Storm Ridge (40,000). Every region is the same land each time (seeded), so it can be learned.
- Medals per region at 500 / 1500 / 3000 / 6000 m; twelve feats, each paying once.

## The expansion (for riders who have raised everything)
- **Upgrades to level 20.** Every level counts in full all the way to 20 (it compounds, so the top levels are the
  biggest jumps); costs grow ×1.45 a level past 10. The saddle's grip stops at 1.9 rad so it never lands upside down. The tail gains cracks at 12, 15 and 18 too.
- **Two more Lútut:** the Storm Lútut (25,000: lean, fast, quick to turn, strong in the beat) and the Ancient Lútut
  (40,000: enormous, five cracks, the best glider, smashes almost anything). Both are tamed in 3D first, harder than
  the others.
- **Three more regions:**
  - **Emberfall** (80,000): black rock and fire. Lava pools end the ride ("burned"); hot air rises strongly and often
    (`vents`). Embers drift up.
  - **The Frozen Teeth** (160,000): ice peaks and crevasses; cold air never rises; a landing on the ice slides a long
    way (`ice`: little friction, weak claws). Snow falls.
  - **Skyroot** (300,000): giant trees (20–44 m) too big to break. Each one breathes: a strong column of warm air
    rises just in front of its trunk, reaching high, so you ride it up and over. Leaves drift.
- **Two more medals:** Sky-stone (10 km, 20,000) and Mythic (15 km, 60,000). Teeth picked up past 9 km are worth 400.
- **Six more feats:** Storm-rider, Ancient bond, Fire-walker, Iceborn, Canopy-runner, Master of the roost.

## Renown and feeling the progress
- **Renown** (`LR.renownMult`, `D.renown`) belongs to your Eikar, not a Lútut, so it carries over to every Lútut. Each
  level multiplies every tooth a ride brings home by 1.25 (it compounds: ×3.05 at 5, ×9.3 at 10, ×87 at 20). It costs
  `500 × 1.85^level`, growing faster than it pays, so it never runs away. Titles every 3 levels (Unknown, Heard of,
  Known, Talked about, Sung of, Famous, Storied, Legend, Myth, Sky-born). It shows as its own line in the pay.
- **Every upgrade button says what it does** (`LR.upgPreview`): "Meat 139 → 153 (+10%)", "Cracks 4 → 5". Buying a
  level chimes, buzzes, lights the row and floats "Level n!" up from it; every 5th level (and every 3rd of Renown)
  gets a fanfare.
- **A ride that gets nowhere for 15 s ends** ("stuck"), meat or not: a big gullet can't keep a wedged Lútut rocking,
  and hovering in place can't farm the air pay.

## Smack and screech (two more controls)
- **SMACK** (`F`/`Shift`, the 💥 button; every 0.9 s): the spiked tail ball swings down and under the body (`LR.smackBall`).
  It breaks standing stones up to `smackMax` tall (1.9 m + 0.2 per tail level, × the Lútut's size) and ordinary trees up
  to 3.5× that; a stone too big cracks the tail. It flips Shellbacks (suck them in at any speed for 5 s), digs out Cinder
  Beetles, stuns Storm Rays and knocks Barbwings out of the sky (both pay well). Into the ground while flying low and
  fast it **vaults** you up (6.5 m/s; too hard a fall cracks the tail); standing, it hops you up.
- **SCREECH** (`E`/`Q`, the 📣 button; every 7 s, 2 meat, 26 m round the head): Byrds and Sky Swifts fly to the mouth,
  Shellbacks flip, Hoppers and Snow Hares freeze, Cinder Beetles come out, Canopy Gliders leap, Storm Rays and
  Barbwings flee. Both buttons show their cool-down as a shadow sweeping round.

## Up high
- **Sky teeth**: strings 40 to 210 m above the land, worth 2× a ground tooth (4× above 100 m); now and then a string of
  **star teeth** (×12) at 430 to 1,080 m. They have their own random, so the land itself is unchanged.
- **What lives up there** (from the 4th stretch out): Cloud Drifters (slow gas bags, a big meal), Sky Swifts (fast
  strings that scatter), Storm Rays (touch one and the wings are numb for 2 s) and Barbwings (from the 6th stretch:
  they hover, then dive at your tail when you fly more than 35 m up; a hit cracks it).
- **No ceiling, but the air runs out** (`LR.SKY`, `LR.air`): above 350 m the air thins (lift, drag and beats weaken),
  above 700 m the cold burns meat (up to 3 a second), warnings at 600, 1,000 and 1,350 m, and at 1,600 m the ride ends:
  "the Lútut froze among the stars" (feat: Starward). A level-15 Lútut with a full gullet gets there in about 70 to
  100 s of climbing; a young one tops out near 120 m.
- The camera stops pulling back past 70 m up and comes in close on the Lútut; the sky darkens, stars come out and the
  clouds fade the higher you are.

## New prey in the new regions
- Emberfall: **Cinder Beetles** burrow when a slow Lútut comes near (come in over 15 m/s, or smack or screech them out).
- The Frozen Teeth: **Snow Hares** run flat out across the ice when you come low.
- Skyroot: **Canopy Gliders** sit in the crowns of the giant trees and glide down when you come close.

## Riders, missions and Ascending
- **Riders** (`LR.RIDERS`): Roost-hand (free), Horn-gripper (15k: grip and hard landings), Hunter (25k: reach and
  meals), Tooth-picker (40k: pick-up reach ×2, teeth ×1.25), Sky-singer (60k: screech twice as often and far),
  Tail-dancer (90k: smack every half second, bigger), Cloud-climber (150k: thin air and cold hurt less).
- **Missions** (`LR.mission`): three per region, each slot drawing from its own third of ten kinds (distance, prey,
  swoops, skimming, breaking, smacks, sky teeth, height, air time, clean landings). Done, it pays
  `60 × 1.75^tier × √(1 + region cost / 2000)` and a harder one takes its place.
- **Ascend** (from a best of 6 km anywhere): Sky-stones = ⌊√(teeth earned since the last Ascent / 25,000)⌋; each one
  multiplies all pay ×1.1 for good (compounding). You keep riders, tamings (raise them again with no taming), feats,
  missions and records; teeth, upgrades, Lútut, regions, Renown and medals start over, with 500 teeth per stone.
- Pay order: everything from the ride, medals, feats and missions, then × Renown, then × Sky-stones.
- Seven more feats: Tail-whip, Sky-picker, Cloud-walker, Starward, Barb-breaker, Errand-runner, Ascended.
