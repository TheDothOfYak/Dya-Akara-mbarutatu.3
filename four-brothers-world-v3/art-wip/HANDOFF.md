© 2026 Isaac Flake. All Rights Reserved.

# Boss overhaul: handoff (saved 2026-11-28, live version 3.29.2)

Paste this into a new chat: "Read `four-brothers-world-v3/art-wip/HANDOFF.md` and carry on."
I'm McKay. I work on the 4 Brothers Worlds V3 (Rock World) in `TheDothOfYak/Dya-Akara-mbarutatu.3`, folder `four-brothers-world-v3/`. Pushing to `main` deploys it.

## How I like to work
- **Permanent rule: ask me 300% more questions about every specific thing, even sizes** (art, build, design, attack moves, numbers, sizes, timing, colours), in every session, before and during the work. If I leave a question unanswered, ask it again. Don't assume.
- Answer only what I asked.
- Send a preview picture or GIF before any art goes in the game, then keep going.
- Commit and push each finished step, with `RW.VERSION` bumped in `v3s1.js`.
- Follow the repo rules in the root `CLAUDE.md` and `four-brothers-world-v3/CLAUDE.md`:
  - The copyright line goes at the top of every new file.
  - Never rewrite or delete git history.
  - New work goes in a new `v3sNN.js` that wraps existing code, with a cache-buster `?v=` set to the first 10 hex characters of the file's sha256.

## Where the work-in-progress lives
`four-brothers-world-v3/art-wip/` is **not loaded by the game**. It holds the approved art source and the preview tools.

| File | What it is |
|---|---|
| `bossart.js` | Approved art for the four band bosses. `window.BOSSART = { grindmaw, frondwraith, scaldjaw, gravekeeper, lanternHand, anchorHand, mk, outline }`. Each painter is `(frame, opts)` and returns a canvas. Gravekeeper canvases carry `pxScale = 2` (chunky pixels). |
| `levbody.js` | The Leviathan's new body (the head is unchanged). `window.LEVNEW = { paintSeg(T,R,v,stage), paintTail(T,R,stage), paintFin(T,R), GROW }`. These have the same signatures as v3s20's painters, so they can replace them. It also rewrites `THEMES[2]` to the lighter blue-violet. |
| `levprev.js` | Renders `previews/leviathan-body.png`: the four stages, the tail fans and the front fin. |
| `levxform.js` | Renders the stage 3 → 4 transformation GIF (`window.MODE` = full / light / simple). |
| `levsub.js` | Renders the 1 → 2 and 2 → 3 transformation GIFs (`KINDS=1to2,2to3`). |
| `preview.html`, `shot.js`, `anim.html`, `gif.js`, `chart.html`, `turn.html`, `turn.js` | Boss sheet, boss GIFs, size chart, turning demo. |
| `previews/*.png` | The last approved preview pictures. |

How the previews are run:
- Use headless Playwright Chromium: `NODE_PATH=$(npm root -g) node levprev.js` (from this folder).
- The Leviathan scripts serve the repo from disk through `page.route('http://game.local/**')`. A background http.server was blocked in my session.
- They set `window.__v3direct = true; window.__v3rings = true;` and block fonts, peerjs, supabase, config.js, account.js and broadcast.js.

## Where we stopped (saved 2026-11-28 22:40, live version 3.29.2)
McKay said: "once you finish this task don't move on, save everything". So the next session **starts by asking McKay**, not by building.

**Waiting on McKay (ask first):**
1. **Pick attacks** from `art-wip/ATTACK-OPTIONS.md`. Every phase has its own full set: 6 basic, 6 special, 6 ultimate and 6 status options. Some later-phase moves are stronger versions of earlier ones (marked ↑).
   - Phases: Grindmaw, the Frondwraith and Scaldjaw have one each (McKay: no new phases); the Gravekeeper has 3 (sealed idol, chained god, walking free); the Leviathan has 4 stages.
2. **Approve or tweak** the latest Gravekeeper art: phase 2 is `previews/gravekeeper-phase2.png`; phase 1 and 2 side by side are `previews/gravekeeper-phase1-and-2.png`.
3. **Scaldjaw's new jaw and bite** (`previews/scaldjaw-jaw.png`, `previews/scaldjaw-bite.png`) were never clearly approved.
4. **The Gravekeeper's two hands** (lantern and anchor) for phase 1 are drawn simply; ask whether he wants them redesigned.

**Done tonight:**
- Art (art-wip only): Scaldjaw jaw and bite; triple frames; Leviathan 2→3 blood-cloud shed, 3→4 inward spiral and heart; Gravekeeper phase 1 and phase 2 rebuilt. All of it is described below.
- Live in the game:
  - **3.29.0** (`v3s37.js`): smooth town bridges; boss chambers hold only bosses and their summons; less lag (`RW.v3pix`, cached seam specks, v3s30 lookup tables).
  - **3.29.2:** water drawn in runs in `index.html` (McKay OK'd editing it).

**Still to do after McKay answers:** wire the approved art into the game (new `v3s38.js`, wrapping v3s25/v3s4/v3s20); the fight changes (faster cadence, wind-ups, staggers every 30%, no health bar, damage numbers, death animations, turning); the chosen attacks per phase; the Leviathan stage changes and heart in game; blink trinkets; keybinds menu; then the polish list.
- Known lag left: v3s30's per-block variation (about 1,250 fillRects per frame at normal zoom) could be cached per chunk like the specks.

**Tools saved in `art-wip/tools/`** (run with `NODE_PATH=$(npm root -g) node …` from that folder):
- `shot.js page.html out.png [w] [h]` screenshots a preview page (gk, idol, bite, head).
- `gkgif.js` makes the Gravekeeper GIF.
- `game.js` opens the real game headless. With it: `t1.js` (bridges and chambers test), `prof.js` (CPU profile), `gid.js` (per-frame readbacks), `calls.js` (draw calls per frame), `shotg.js` (screenshot).
- The art-wip GIF scripts render 3 drawings per old frame. `STILLS=20,40` renders just those frames.


## Gravekeeper phase 1 is now the Moon Guardian (2026-11-29, approved)
McKay asked for it to look like Terraria's Golem; Claude won't copy that character, so it is our own moon-themed stone guardian.
- Painter: `BOSSART.gravekeeper(frame, o)` for phase 1 now calls `gravekeeperGolem` -> `moonBody` (+ `moonFist`, `moonLantern`, `golemChain`). `o.sealed` draws the old sealed idol, `o.golem` the earlier grey golem.
- About 18 blocks tall, 20 px per block. Dark moonstone inlaid with silver moon phases, pale blue moonlight (MOONST / MOONL / SILVER), more moss, silver trim.
- Face: a blank faceted stone helm with a cross-shaped visor (vertical cut, side arms angled in), faint glow always, bright when it attacks; silver tears from the arm ends.
- Halo crown (from McKay's photo of a silver spike halo headpiece): 13 symmetrical spikes (none below the shoulders), two beaded hoops with crescents, a filigree brow band, a crescent cradling a glowing pearl. **It fires the spikes as moonbeams**, outside in (`o.spikes` = how many are left); each grows back in about 10 s.
- Chest: a bright full moon socket. **Weak spot once both fists are broken.**
- Hands: stone fists carved with silver crescents, on chains from the shoulders; the left holds the cold lantern. They fly out to attack (reach about 20 blocks; `o.hands.lantern/anchor = [dx, dy]`). A broken-off fist **crawls on its own, as strong as when attached**. If the lantern breaks or goes out, the guardian **gets angrier**.
- Moves: jumps (huge, near the roof; poses `crouch`/`air`/`land`), stomps (`o.step`), lands with screen shake, a floor shockwave and rocks falling from the roof.
- Phase change: it sinks into the bones and phase 2 claws out.
- Preview: `previews/gravekeeper-moon-guardian.png`; reel: `tools/golemanim.html` + `tools/golemgif.js`, stills `tools/golem.html`.

### Gravekeeper phase 2 and the change (2026-11-29)
- Phase 2 drawn 1.2x (RS 1.5 in `gravekeeperGodPx`) so it's the same size as phase 1.
- Body: carved panels down each side of the ribcage with big blocky pixel runes (cold white glow, bright when it attacks) and a skull between each; kelp only from the shoulders; coral at the base; heavy chains slung all over it (shoulder to far hip, crossing, two round the middle); chains spiral down both long arms.
- Crown of souls: an upright moon circle on a stone mount at the top of its back, centred on its body (not the leaning head), turning slowly; two silver hoops with beads and crescents, silver spikes (two snapped), five moon-phase discs, a crescent cradling a round glowing pearl on top, two tattered silver banners hanging past its sides. Souls ride round between the hoops; when it attacks souls AND spikes fly out as moonbeams.
- The offerings are chamber decoration, not part of the sprite. **The coin heaps can be picked up as rupees**: about 300 in all, grabbable any time (even mid-fight), and they come back each time the Gravekeeper respawns. The snapped sword, the lantern and the candles are just decoration.
- `o.noArms` draws it without arms (for the climb-out animation).
- 1 -> 2 change (`tools/gkrise.html`, GIF via `PAGE=gkrise.html W=900 H=700 node golemgif.js out.gif`): shudder -> crumbles top-down into large boulders that tumble and stay on the floor for the rest of the fight (just for looks) -> quiet rumble -> bone hands burst up and grip -> it hauls itself up in four heaves with its chained arms bending at the elbows -> lets go and settles into standing.

### Still to do on the Gravekeeper and Scaldjaw art
- Scaldjaw's jaw: less derpy, open a little less.


## Added 2026-11-29 (afternoon)
- **Leviathan stage 2 is icy** (`levbody.js`): steel-blue plates, frost crust along the plate tops, frost on the seams, glinting crystals, icicles under the belly, frosted spine tips (`THEMES[2].ice`).
- **Stage 4 heartbeat: once every 20 seconds**, very slow build (glow through the cracks), then one huge beat: a shockwave ring across the whole chamber, hard screen shake, burning rocks from the roof. In the 3 -> 4 change it beats just once, huge. Preview `levheart.js` -> `leviathan-heartbeat.gif`.
- **Stage 4: most of its attacks are charges; it is super fast** (McKay). Move picks per stage are in `LEVIATHAN-MOVES.md`.
- **Gill Pendants** (trinkets for visitors from other worlds; rocks don't need them): coral gill-shaped pendants in 3 tiers: Coral (breath x3; free on your first visit, also in sea wrecks), Pearl (x6; forge or wrecks), Abyssal (breathe forever; forge: the Boneyard's boss ore (Gravesteel) + its mineable ore (Fossilite)). Preview `tools/breath.html`.
- **Air pockets** in every layer except the Void: about 40 per layer, mixed sizes 3 to 10 blocks wide, domes of air under rock overhangs where any hero can breathe (bubbles rise into them). New worlds only (world gen).
- Layer order stays as it is (Coral, Kelp, Scald, Boneyard, Void).

## The big job: all 5 bosses (Grindmaw, Frondwraith, Scaldjaw, Gravekeeper, Leviathan)
Boss code today:
- `v3s25.js` holds behaviour `E.behaviors.v3rb`, per-boss `AI`, the defs, `e.cd`/`e.scd` cooldowns, `spawnBoss`, `e.v3immune`/`e.v3vuln` and the bar `#v3rbbar`.
- Lairs are in `meta.v3lairs` (v3s22).
- Leviathan AI is in `v3s4.js`; its art is in `v3s20.js` (`RW.v3levArt`). `sprite()` there calls the local painters, so swapping the body needs a late-bind or a draw wrap.

### Fight changes (apply in every world)
- **Attack cadence:** attacks much more often, speeding up as health drops. Basic attacks go from about 1.6s to 0.9s, specials from about 5s to 2.5s.
- **Damage and telegraphs:** damage stays the same. Every attack has a clear wind-up: the boss flashes and rears back. No ground markings.
- **New attacks:** 4–5 new grand, chamber-filling attacks per boss, with lots of VFX. Some leave temporary hazards. Some break blocks, but terrain changes happen in **new worlds only**.
- **Gravekeeper ghosts:** some Gravekeeper attacks call dead souls. These are many small, pale, drowned ghosts that appear only when called and die in one hit.
- **Flinch:** every 30% of health lost, the boss staggers, then gets angrier (faster).
- **Hurt look:** it glows brighter and moves faster as it's hurt.
- **Health display:** no health bar, but the name and title stay. Hits show damage numbers plus a spark in the boss's own material.
- **Death:** each boss has its own death animation.
- **Animation:** everything is more animated. Idle runs at 6 fps.
- **Turning:** swimming bosses turn smoothly to any angle, with a gentle tilt normally and fully vertical in charges. The tail trails through turns, the body banks, and fins beat faster in hard turns. The trail is different per boss.
- **Size:** each band's boss is bigger than the last. Lairs get bigger in new worlds only.

### Per boss (art approved, in `bossart.js`)
**Grindmaw**
- Legless and tail-driven, with a spinning mill mouth (a funnel with hooked counter-turning tooth rings) set into its face.
- The mill whirs faster before a bite.
- It faces every direction.
- It has a little coral on it.

**Frondwraith**
- A faint coiled sea dragon under a massive jumble of kelp, with streams of kelp trailing away from its movement.
- 12 tendrils (hook, blade and lure tips) that reach toward you.
- A cracked mask with 6 eye slits that blink in pairs, faster as it's hurt. The mask turns and the body follows.
- Lures flicker when it's hidden.
- The coils show only when it moves.
- Its lunge pushes the neck out and drags the whole coil. The writhe is slower, with more frames.
- The kelp thins as you hit it (`o.cover`).
- Its hitbox is the body and mask only.
- Drawn at half size.

**Scaldjaw**
- A vicious plesiosaur-based sea dragon: a steep neck, huge torn flippers, and a natural, ancient face with an always-parted curved mouth.
- Scaled 1.25x.

**Gravekeeper**
- Phase 1 is a dark stone idol (serene but wrong). Two bone hands hold the lantern and the anchor on chains.
- When both hands break, the idol sinks into the bones. The skeleton then claws out hands first:
  - Broken and twisted, with long clawed arms.
  - Its mask cracks, showing the skull with red eyes.
  - It wears a crown, regalia and a mantle.
- Drawn in chunky pixels.
- Its bone floor is part of the sprite. Don't draw that strip in game.

**Sizes on screen (blocks):**

| Boss | Size |
|---|---|
| Grindmaw | 16x8 |
| Frondwraith | 14x17 |
| Scaldjaw | 26x16 |
| Gravekeeper idol | 26x28 |
| Gravekeeper risen | 32x32 |

The Leviathan stays far bigger. The band bosses' menace stays below it.

### Leviathan (art approved; transformations nearly done)
**Body (`levbody.js`):**
- **Sail:** grows each stage: a low crest, then a tall sail, then a torn spiked sail, then a burning sail.
- **Horns:** none in stage 1, small in stage 2, great horns from stage 3.
- **Glow:** the seams and belly glow brighter each stage.
- **Stage 2:** lighter blue-violet.
- **Stage 3:** half the lengths are torn to the ribs.
- **Stage 4:**
  - Mostly black and charcoal sails with burning edges and a tad of red.
  - Molten cracks and erupting spikes.
  - Extra eyes.
  - Full seam glow.
- **Fins and tail:** bigger torn front fins (two pairs, underneath), and a big torn spiked tail fan.
- **Scars:** the band bosses' scars are clearly visible.

**Stage changes:**
- **1 → 2 (approved):** a wave of cold light runs down it, the gems flare and burn out, and small horns push out.
- **2 → 3:** the stomach splits along the belly, the skin peels and falls away as a few **big chunks**, and dark blood clouds spill out, showing the bones.
  - Last ask: make the shedding more obvious. A preview with the skin peeling and hanging was being rendered.
- **During 1 → 2 and 2 → 3:** it doesn't attack, slows down, and circles you wide at the chamber edge.
- **3 → 4:**
  - It can't be hurt. It circles where it is, in a tight ring about 5 laps around itself, for about 12 seconds.
  - The fire wakes inside the open rib cages at its core and spreads out slowly, with a smooth crossfade per length.
  - **The heart** is visible: it beats faster and faster and catches fire first.
    - Last ask: make it more obvious, at the same size and place.
  - The camera pulls back.
  - A low rumble runs the whole time, with a big rumble on each heartbeat.
  - A push-away blast at the end does no damage.
- **Performance:** swap whole lengths between cached pictures, a few glows, at most about 80 embers. If it lags, drop to the Light version (no glows, 20 embers).

**Stage 4 fight:**
- **Heart:** a weak spot that takes x3 damage. It's small, moves with the body, and stays at the core about a third of the way down. It glows through the cracks with each beat, and the plates sometimes part to bare it.
- **Contact damage:** the head always hurts, and in stage 4 the spikes do too.
- **Embers:** only when it moves fast.

**Belly-plate loot:**
- The 2 → 3 chunks stay on the chamber floor as loot, the **Abyssal Shield Plate**.
- One fight drops enough for a full set.
- Crafted with Leviathan ore (Abyssite) into a helmet, chestplate, leggings, and a shield or trinket.

## Decisions of 2026-11-28 evening (3.28.0)
- **McKay now wants lots of questions about everything** (art, build, design and the bosses' moves too). This replaces "don't ask about attack moves".
- **Triple frames:** every animation has 3x the drawings at the same speed (idle 6 → 18 fps). This applies to the 5 bosses and their minions (ghosts, guardians, summons), not to other creatures or the player.
  - `bossart.js` painters now take a 12-step cycle (`frame % 12`, t = f·π/6). The game should pick `frame = floor(time·18) % 12` for idle.
  - The GIF tools render 36 steps at 12 fps (`gif.js`), 192 at 36 fps (`turn.js`), and 3 drawings per old frame at 30 fps (`levsub.js`, `levxform.js`). `STILLS=20,40` renders check stills only.
- **Scaldjaw (the ash boss), done in `bossart.js` and waiting for approval:**
  - The lower jaw is deep and bony: a hooked jowl spike at the angle, a dropped chin, bone knobs underneath and a muscle crease.
  - The teeth are crooked and hooked back, with stained roots, one snapped tooth, two great upper fangs and two lower tusks.
  - The bite is `o.gape` 0..1: the lower jaw (drawn on its own layer) swings on its hinge up to 50°, so its tip arcs and the jaw keeps its length. The head tips back up to about 11°.
  - Cheek webbing (thin skin lit red by the furnace, with tendons and tears) runs from the hinge to halfway along the jaws. Dark tar spit strings stretch, then snap.
  - Timing: opens slowly through the wind-up, holds, then snaps shut while the neck lunges forward (`o.lunge`, up to 16 px). The canvas is now 184 wide.
- **Leviathan 2 → 3 (`levsub.js`), second take (replaces the six peeling sheets):**
  - It swims in and stops. Its belly bursts and a big, soft blood cloud shrouds it, reaching well past its body.
  - It stays hidden about 7 seconds. You see its dark shadow thrashing, red-lit eyes and seams, and glimpses of skin tearing.
  - It changes to stage 3 inside the cloud (head first), then waits about 2 seconds more.
  - Torn pieces of skin rain down behind the cloud and show only once below it. The cloud keeps its bottom well above the floor, so you see them dropping out under it while it's still there. They stay on the floor.
  - It swims out in stage 3, and the cloud follows it as a blood trail off its open ribs. Then the cloud fades and the pieces show on the floor.
  - While in the cloud it idles calmly (a slow, gentle sway), not thrashing. No skin shows through the blood: pieces appear only once they sink below the cloud.
  - Stage 3 has a glowing red eye: the same glow seen through the blood, and it stays on in stage 3. In stage 3 **only** the Leviathan has two big red eyes (about 2 blocks each); stage 4 keeps its many extra eyes. In the game, make the eye glow (`RW.v3levEye`) red and strong in stage 3, with a **large red light** that lights the dark chamber around its head.
  - The loot: a few (3–5) of the bigger fallen pieces glow and can be picked up as Abyssal Shield Plates.
- **Leviathan 3 → 4:** the fire reaches the head and the tail at the same moment (each side spreads at its own pace, `SPAN` 70 frames).
- **Leviathan 3 → 4 (`levxform.js`):**
  - It swims an even inward spiral with laps 100 px apart, so it never overlaps itself. It slows as it winds in and ends coiled like a shell with its **head at the centre**, then **holds still** while the fire finishes spreading.
  - The heart (same size and place) has a black rim, brighter reds, a white-hot flash and a ring of light on every beat, pulsing fire veins, and thinner, darker ribs in front.
- **Gravekeeper phase 2 (risen), to redesign; not drawn yet:**
  - A god from the underworld. Tall and gaunt, 40x40 blocks.
  - Head: a faceless dark hood with only red eyes, a crown over it, and a halo behind or above.
  - Colours: black, bone and blue. Crown and mantle kept, and a cold blue furnace in the ribcage.
  - The halo is made of 6 big faint ghosts. When it attacks they break apart and fly out, then come back together into the halo.
  - It rises dragged up by chains, and the chains stay on it during the fight, anchored into the bone floor, like a bound god straining against them.
  - The halo floats **above** its head.
  - ~~Chains at neck, wrists, ankles and ribs~~ → only the wrists now (see the fourth pass).
  - It **stays rooted** at first. Its long arms reach 80% of the chamber.
  - The chains snap one by one only below 50% health (50/40/30/20/10%). Once all have snapped, **it walks free** for the last part.
  - Crown: a broken band of tarnished, almost black gold. Mantle: woven bones and chain.
  - The ribcage glow is **blue embers, not a furnace**. The ghosts fly out of it when called.
  - Sizes: 40 blocks tall **including the halo** above it. Arms are 1.5x its height, unnaturally long, and drag and coil. Each halo ghost is about 3 blocks. The chain links are 3 blocks thick (huge).
  - Head: a deep cowl about 6 blocks, its dark opening full of **dozens of tiny blue eyes that blink at random** (blue, not red).
  - Body mostly hidden under the bone-and-chain mantle; only ribs and blue embers show through gaps. Hands: long clawed fingers.
  - Also: 14 blocks across the shoulders, the mantle drags on the floor, the crown is 4 blocks tall. Halo ghosts are drowned people spinning in a ring, facing inward. Resting pose: hunched, head bowed, arms hanging. Idle: the mantle sways, chains strain and creak, embers drift up, fingers twitch.
  - **Seventh pass (3.29.2):** the mantle looks more like stone (lighter, warmer rock, soft plate edges; no extra detail). The crown has engraved runes, 5 socketed gems plus small ones up the spikes, barnacles, a sprig of coral and hanging bead chains. Bubbles also rise from the floor around it.
  - **Phase 1 redone to match phase 2 (3.29.2):** the same hooded god sealed in a rough stone shell, sunk to the waist in heaped bones. Its hood and eyes show through a broken hole; cracks glow blue; barnacles and kelp on it; the lantern hand and anchor hand hang on chains from stone shoulder stumps. `BOSSART.gravekeeper(f, { lantern, anchor, lit, charge })` → `gravekeeperIdolPx` (layers shell, bonepile, hand). `{ old: true }` draws the earlier idol.
  - The other four bosses' art is fine as it is (McKay, 22:32): don't convert them.
  - **Sixth pass (3.29.1, drawn):** done as below. The stone mantle is rough overlapping plates (not bricks), with cracks, bones set in, stone drips, barnacles, kelp off the shoulders, coral low down, and rock crust dripping on the arms. The cowl is stone too. Bubbles rise off it. The body is drawn at 1.25 px per unit (half size, 20 px per block); the halo ghosts and ring are at 2.5, with a margin (`out.ox`/`out.oy`).
    - Match the world: bone-band colours, water effects (bubbles, drifting), underwater life (barnacles, kelp, coral), stone and rock growth.
    - The mantle becomes **mostly stone** (carved rock slabs and bones).
    - **Shrink the whole thing by half** (about 20 blocks tall with the halo), still 20 px per block. Everything shrinks except the halo ghosts, which stay 3 blocks.
  - **Fifth pass (3.28.8, drawn):** make it look less like an arcade monster: **ancient and dreadful** (dark-fantasy god).
    - **Just two soulless eyes deep in the hood**; no eye-face and no mouth.
    - Not symmetrical; real shading, light and depth instead of flat colours; slumped, crooked arms with bent elbows, not straight sticks.
  - **Fourth pass (3.28.7):**
    - **All bosses are drawn at 20 pixels per block, like a normal block.** The drawing helpers are resolution-aware (`ctx.__res`), so painters draw at fine resolution instead of being enlarged. Outlines are 1 pixel (Terraria). For the Gravekeeper, `gkPart` draws at `res: 2.5` and the sprite is 750x835 with `pxScale 0.4`.
    - **Chains only on the wrists**, 1.5-block links to floor rings. The left snaps at 40% health, the right at 20%; then it walks free by **dragging itself on its hands**, the mantle dragging behind.
    - **Hands:** bigger and clearer (bony palm, knuckles, thick fingers, black claws). Between attacks the fingers slowly creep toward you along the floor.
    - **Face:** the blue eyes are set out as a face: two sockets about 1 block each, ringed with small eyes round a big one, a few eyes for the nose, a curved row for the mouth, and a pale bone jaw under it.
    - Halo faces are bigger, with hollow eyes and wailing mouths.
  - **Third pass (3.28.6), stable pixels:** McKay wants Terraria-style pixel art with more texture and varied colours (not smooth/"Rthro"), at the same pixel size, and **the actual pixels moving instead of being redrawn each frame**. Apply this to **all 5 bosses** once he approves the Gravekeeper GIF.
    - How: `gravekeeperGodPx` caches each part (`o.layer`: floor, mantle, armL/armR (+ twitch pose), head, chains per count, ringBack/ringFront, ghost/face sprites). Each part is drawn once, shrunk to chunky pixels and `texturize`d (lit top-left, shaded bottom-right, flecks, mottling, warm and cool pixels). Each frame only shifts these by whole pixels: mantle rows slide 1 px, the head bobs 1 px, fingers swap pose, chains jolt, embers are single pixels, eyes blink by covering pixels.
    - The halo sits close over the crown. The faces of the souls show in its stream. As they leave, the ring draws back into each soul, then grows out of them again as they merge back.
  - **Second pass (3.28.5):** the mantle is ragged and torn, with scattered bones, tears, tatters and fewer folds (calmer, not busy). The hood is lighter with a pale bone rim. Big cracked bone shoulder caps sit on top. The ghosts merge into one glowing halo ring at rest (faces and hands showing in it) and separate only to attack. The crown is the same size with engraving, rivets, a crack, tarnish and a broken end.
  - **First preview drawn (3.28.4):** `BOSSART.gravekeeper(f, {risen: true, charge, scatter, chains})` is `gravekeeperGod`. `{old: true}` draws the earlier skeleton.

- **Attacks chosen so far (build these; ask McKay about the details):**
  - Grindmaw (first boss, keep it simple): one big attack, the vortex suck-in (the mill spins and drags you and rocks toward its mouth). You escape by holding onto a wall (a block or kelp), and a blink stalls the pull. Three small moves: bite, charge, tail sweep.
  - Frondwraith: tendril forest (all 12 stab up through the floor in waves), lure hypnosis (lures flash and drag you strongly toward it; break line of sight), vanish and ambush (hides in the kelp, lunges from elsewhere).
  - Scaldjaw: furnace breath (a long sweeping jet of boiling, steam-white water), vent eruptions (every vent in the lair in a pattern), flipper tsunami (a wave across the chamber).
  - Gravekeeper: halo ghost volley, chain lash, bone tide, blue fire bloom, plus the ghost calls.
  - Leviathan: keep all its current moves and add new grand ones.
- **Game fixes asked 22:11 (done in 3.29.0, v3s37):**
  - Town bridges: the pieces aren't level, so there are small ledges between them. Make walking across smooth.
  - No normal monsters spawn in boss chambers (bosses and their summons only), and any that wander in are pushed out or removed.
  - Less lag everywhere, worst in the deep bands and when zoomed out.
  - The old Gravekeeper sinking into the floor doesn't matter (old art).
- **Blink items (dash/dodge):**
  - Four blink trinkets, one from each source: trader (weakest), chests, forge craft, boss drop (best).
  - Distance 5 → 15 blocks, cooldown 9 s → 2 s, weakest to strongest.
  - They pass through thin walls only (1–2 blocks, never ending inside a solid block). No invincibility: you have to get out of the way.
  - Triggered by double-tapping a direction by default.
- **Keybinds menu (new):** every control can be rebound, including the blink (double-tap or a chosen key).

## Bugs fixed in 3.27.0 (v3s36.js)
- NaN hits from swinging a block.
- Placing a block inside a creature (now refused).
- Beached fish now drown slowly.
- Scaldjaw no longer sinks into the floor.

## After the bosses (my polish list, do in this order of need)
- Floating islands thinner, with more detail.
- Block blending: a big effort so fewer pixels bleed between blocks and it's obvious which block is which, while staying pixelated.
- Slopes and edges less rigid and imperfect (bowed in or out), Terraria-like and natural. Kelp, crystals and plants attach to slopes.
- Town floating bridges connect smoothly.
- You spawn with a couple of Portkeys.
- The rune keeper and teleport portals show on maps.

## Decisions 2026-11-29 (evening)
- Leviathan in game (v3s38, 3.30.0): body drawn at full size (the ×K fix), approved preview heart, stage 4 body darker (no stacking body flash), off-screen lengths skipped. Stages 1–3 swim at half speed; stage 4 much faster.
- **Moves:** only McKay's picks (LEVIATHAN-MOVES.md); every old unpicked attack removed. Pace: basic ~3 s, special ~12 s, ultimate ~60 s. No name shown for ultimates, just the wind-up.
- **Balance:** "same as Terraria": a fully grown, well-armoured hero dies to about 7 basic hits; weaker heroes fewer.
- **Status times:** blinding ones (Snow-Blind, Red Sight, Smoke-Blind) 2–6 s; most others 10–15 s. Bone-Locked: mash Space 30 times. Red Tide: nearly black-red, only its eyes and your glow. Cold Swarm: about 24 ice-fish.
- **More health (cap 400):** heart-stones, +30 max health on each boss's first kill (5 bosses = 150); rune keeper etching, +10 each for rupees, 200 then +50 each time, any time you can pay (14 etchings = 140). 110 + 150 + 140 = 400.
- **Legs:** add a legs slot and a legs piece to every armour set. Abyssal Shield Plate set: helm 2 plates, chest 3, legs 2 (+ shield/trinket), plus 10 Abyssite each.
- **Dash:** double-tap A or D, only while wearing a dash trinket, no dodge (just movement). Trinkets from layer chests/vaults, any layer, rarer deeper; higher tiers keep lower traits:
  - Wisp: 6 blocks, 4 s cooldown, works in mid-air (once per jump).
  - Geyser: 6 blocks, 2 s, + steam burst (pushes nearby enemies away at the start).
  - Null Sigil: 8 blocks, 1 s, + void step (passes through 1-block-thin walls).
  - Overheated (Leviathan stage 4 status) blocks dashing.
- **Growths on every face:** every crystal growth, moss/lichen, glow plant and sea plant (everything) can grow on slopes, sides and undersides of blocks.
- (later) Leviathan swim +25% (stages 1–3 at 0.42 of the original, stage 4 at 0.62); its head can't turn more than 60° from its body.
- Void chamber look: the whole Leviathan faintly visible (dark plates); only its glowing parts (eyes, seams, gems, cracks, heart) shine, lighting just the water right around them. Near-black water, sparse light-blue specks (some drift, some twinkle, faint glow).
- **Pressure (Void layer + Heart Chamber):** moon-like gravity pulls every hero down, rocks too, so the fight is mostly on the ground (no floating the whole time). No flight trinkets. Non-rock heroes without a Pressure Pendant are sucked down and crushed almost instantly when they hit the floor. Pressure Pendant: one item, trinket slot, forge 10 Nullstone bars + 1 Gravesteel, also in chests/vaults.
- Order: health / legs / dash first, then push everything together.
- Bug: rock arms cover the eyes in the hero maker preview.
- Lag (all four approved): tile chunk caching, pre-turned Leviathan sprites (32 angles, skip every other length far out), cheaper glows/particles, performance mode (75% resolution) + F3 meter.
- **Legs (decided 2026-11-29):** leggings defence between the set's helm and chest; recipe about 3/4 of the chest's materials, made where the rest of the set is made; on rocks they show as bands round the lower half; only real sets get leggings (not Kipsu Hood, Scute Mail, Keilia Guard Helm, Livingwood Mail, Memory Circlet).
- **Abyssal Shield Plate set:** helm 14, chest 18, legs 16 defence; the shield (trinket) blocks 15% of all damage; full set (all 4) lets you breathe and move freely under pressure.

## Where we paused (2026-11-29, 18:21)
- Saved on branch `wip/leviathan-3.30` (NOT on main, nothing is live). Main is untouched since 3.29.x.
- Done in that branch: v3s38 (Leviathan body in game, stage changes, heart, glow record), v3s39 (all picked moves + statuses), v3s40 (void chamber: dark water, own glow, specks), swim 0.42/0.62 of original, head limited to 60°.
- Next, in order: health (heart-stones + etching), legs slot + leggings + Abyssal set, dash trinkets, pressure + Pressure Pendant, then push everything together. After that: rock arms over eyes in the hero maker, growths on every face, the four lag fixes.
- Was reading: P.wear (index.html ~6442, v3s7.js:139), armour items (`AR(...)` in index.html ~1133, recipes ~1144), rock armour drawing (v3s6.js `look.v3armor` [head, body]).

## Answers 2026-11-29 night
- **Heart-stone:** a fossil heart (same for every boss), drops as an item on a hero's first kill of each boss; right-click to absorb (+30 max health). Every hero who helped gets one. Later kills: none drops. On absorb: the fossil cracks and dust flows into you, a heartbeat sound and red pulse, "+30 max health" text.
- **Rune etching (+10 max health, 200 rupees then +50 each, 14 max):** sold by **The Hollow Sage**, an old blind rock: mossy, hunched, lichen beard, eyes closed. 'Etch Vigor' button in his own menu with price and count (3/14), one count everywhere. Faint glowing rune marks grow on your hero with each etching.
- The Sage is the same being in **every abandoned town** (a pocket dimension): a seemingly normal room; when you step into it everything goes dark and you see only him sitting at a table.
- **At least one abandoned town in each of the 5 layers** (Coral, Kelp, Scald, Bone, Void).
- New: **hanging bridges** must join smoothly when they go up or down. **Simple furniture** in houses so they're less bare. **Zoom bug:** zooming in/out makes the camera jump to the bottom right.
- **Deep abandoned towns:** large, almost completely destroyed, built from each layer's stone/bricks. The Sage's room is a cellar under one ruined house (no intact hut); the room is completely bare except a table. Haunts: ghosts of the townsfolk tinted per layer, they wander their old houses and attack only if you loot; rare (1–2 around), spawn naturally like other enemies (not a dungeon clear). Drops: rupees + **Grave Dust** (used in the Bone layer's Fossilite set armour/weapons). Each has a haunted chest with layer-tier loot.
- **Cave chains are rope-like:** smooth sag, never flat/horizontal; both hanging-down ones and droopy spans; you can climb along the curve.
- **Bridges (town and cave):** flat straight parts, with proper stairs filling the gaps between levels (McKay's screenshot showed floating planks with gaps). Hung by chains only, no rails.
- **Furniture:** tables, chairs/stools, beds, shelves with pots/jars, rugs, lamps, crates, barrels. In lived-in houses, abandoned houses (broken, tipped over), and craftable at a new **Carpenter's Bench** (chests are made there too). New **Misc** crafting tab: furniture, decorations (lamps, statues), chests. Made from bars, the misc minerals, dirt or wood (whatever fits the look). Lamps give light, chairs: sit for slow healing, beds set spawn.
- **Zoom bug:** every press of - or = jumps the camera to the bottom right.
- **Pressure physics:** very floaty, jump about 10 blocks; you can swim up slowly, like climbing; rocks holding float rise about 1 block per second; pressure fades in across the top of the Void. Warning for non-rock heroes without the pendant: the screen creaks and darkens in the fade-in zone, plus a toast. Pressure Pendant look: dark Nullstone disc with a pale Gravesteel rim; rare in chests/vaults of any layer. Rocks never need it (they only get the gravity).
- **Hero maker Back button:** top left, goes to the character list, asks "Discard changes?" first if anything changed; Esc does the same.
- **Weapons (new request):** more unique weapons, different types of craftable melee, craftable arrows, and bows/magic weapons get their own animations (not the sword swing). Questions still to ask.
- **Weapons:** three melee kinds: sword (medium), hammer/mace (heavy, slow, knockback), spear (ranged melee, long thrust). Stalagmere ores: sword only; deep layers: all three. Each weapon: its own on-hit effect (burn, slow, bleed...), its own speed/reach/knockback, its own look and sound. Tiers like Terraria: the Stalagmere band's ores are the early tiers, the deep layers the strong late tiers. Preview sheet before they go in.
- **Arrows:** bows need arrows (ammo used up; the arrow sets damage/effect). A cheap plain arrow plus fire, frost, piercing and bouncing; 10 per craft. Bow: hold to charge a stronger shot, release to fire.
- **Staffs:** use mana as now; a different animation for each magic weapon.
- **Growths on every face:** hanging versions on undersides (crystals like icicles, moss drips); walls get MORE growth than floors (overgrown caves); on slopes they randomly tilt with the slope or stand straight. Moss and crystals go on walls/ceilings; kelp and sea plants don't.
- **Dash:** Wisp / Geyser / Null Sigil are anklets of Coralite / Cindrite / Nullstone. Double-tap within 0.35 s. Works in water at the same distance. Looks: Wisp faint white streak, Geyser steam, Null a dark flicker. Void step can't pass seals, vault walls or chamber walls.
- **Heart-stones** stack in the bag; absorb any time.
- **Build order (McKay):** quick fixes first (zoom camera jump, hero-maker Back button, rock arms over the eyes, bridges with stairs), then health, legs, dash, pressure, push; then the rest (deep abandoned towns + Hollow Sage, furniture + Carpenter's Bench + Misc tab, rope-like chains, growths, weapons/arrows/animations, lag fixes).
- **Chests:** chest crafting moves to the Carpenter's Bench. Every misc mineral makes a full furniture set, chest included. All new chests are 40 slots (looks differ, size doesn't); old chests already placed keep their size. Opening: fast and creaky, and the lid stays open while you browse (all chests). Every crafting station counts the items in chests within about 8 blocks of you.
- **Rock arms (done, 3.30):** same places, layers swapped (right/face-side arm behind the body, left arm in front). McKay approved arms3 preview.
- **Bridges (done, 3.30):** little stairs drawn in the corner gaps (v3s41).
- **Zoom jump (done, 3.30):** the screen centre stays put when zooming (v3s21).
- **Hero maker Back (done, 3.30):** v3s41 + RW.v3creatorBack in v3s14.
- **Field guide:** a fixed box about 60% of the screen; the tabs and title stay put, only the cards scroll. New **Bosses** tab: each boss card shows its picture (every phase/stage once defeated), where it lives, what it drops, times defeated and best time (from when it wakes to when it dies), and a small description. The Gravekeeper's hands are part of its card. Unbeaten bosses are hidden (you must beat them first), but with the F9 test menu open you can see everything.
- **F9 test menu:** god mode must really work (it still takes damage and still dies from falls, lava, pressure); add noclip: fly through everything with WASD, no gravity, 15 blocks/s, Shift for 60 blocks/s.
- **3.30.0 pushed live 2026-11-29 23:09** (McKay asked to check the bridges).
- **Lighting:** simpler and faster: blocky per-block lighting, keep the shading and seam blending; the old fancy lighting stays as a Settings option, off by default.
- **Rock animations (rocks first):** idle: slow breathing, blinks, looks around, dozes off (eyes close) after a while; mining: headbutts the block; hurt: flinches, flashes, chips fly off; death: crumbles into a heap of gravel; landing: just a dust puff; climbing/swimming/sitting: design them and send a preview GIF.
- **Fish (done 3.30):** smoother shapes + 8 swim frames (v3s44).
- **Rock animations (approved):** frames 12-93 in v3s6 (blended key poses, triple frames, 4-stage jump), controller v3s45. Arms must be the same length (McKay).
- **Slopes:** each bows in/out a little with small bumps (v3s30 shapePath, visual only). **Blending:** 40% fewer seam specks (v3s37: 10 per seam).
- **Hats (to do):** all hats, head toppers and helmets less round and not wrapping round the rock: they rest on top, sunk about 3 px into the head. Mushroom cap: same height, bell-shaped, with a straight brim that curves down at the edges.
- 3.30.3: stairs 6 steps per block, no ledges, walked smoothly; mushroom brim dips 3-4 px at the ends (wraps round the head).
- **Next (McKay 23:28):** chests open with right click only (left click mines/hits); loot chests (old/legendary) must not spawn inside Stalagmere; all the furniture now (table, chair/stool, bed, shelf with pots/jars, rug, lamp, crate, barrel, chest) for every misc mineral at the new Carpenter's Bench (wood 20 + stone 10 by hand; one placed in Stalagmere).
- **Chests open with right click only (done 3.30.4, v3s27).**
- **More (McKay 23:30):** slopes don't fully connect because neighbouring full blocks have worn/textured edges; slopes stacked on top of slopes. Connect the ground below Stalagmere to the town with climbable chains and pathways. Mushrooms and any plants can grow on slopes; chests never sit on slopes.
- **Stalagmere routes down (decided):** 3 routes, left / middle / right, one of each kind: chains from house bridges to walkway landings then more chains; zig-zag walkways with stairs, chains only for the last drop; long chains straight down to the cavern floor.
- **Loot chests inside Stalagmere:** just remove them (world creation). **Slopes:** no slope on top of a slope (a slope only where the block under it is full).
- **Bugs (McKay 23:31):** the Gravekeeper's first-stage body isn't visible; there's a rib cage inside the (Gravekeeper's?) arena.
- **3.31.0 live:** the Gravekeeper rebuilt (approved by McKay; phase 2 drawn 1.4x, fists 2,500 HP, phase 1 stays on the flat floor). The rib cage was the old art (gone).
- **Band boss health:** Grindmaw 2,000, Frondwraith 6,000, Scaldjaw 11,000 (Gravekeeper 16,000). All stagger every 30% and get angrier. Pace slower than the Leviathan; damage 5-10 basic hits (more hits the higher up).
- **Frondwraith (next):** approved unwinding serpent art; status Blindness (dark kelp-green fog closing in, only a small circle round you visible, 5 s) from The Drowned Shrine only.
- **Moon Guardian fixes (McKay 00:13):** left hand is just the lantern on its chain (no fist); right is a fist. Random chains reaching across the room must go (leftover chain lines).
- **Frondwraith fixes:** bigger lair; no red warning areas for its attacks; better, more intimidating movement. Drawn 1.5x bigger (done in v3s48). Grindmaw: Dizzy = controls wobble, 8 s.
- **No red warning areas for any boss's attacks** (McKay). Frondwraith lair 1.5x bigger; movement: slow sinuous S-curves then sudden surges, body tilts/bends with its swim, circles closer before striking, rears back (head up) before every strike. Moon Guardian's lantern hand = the same cold lantern, bigger, on its chain (no fist).

## 3.32.0 saved (2026-11-30, 00:35)
- **Frondwraith in (v3s48):** approved unwinding art at 1.5x, 6,000 HP, staggers at 70/40/10%, McKay's moves, Blindness from The Drowned Shrine only, no red warnings, S-curve swimming with surges, the ring tightens before a strike, rears back, tilts as it swims. Lair 1.5x (v3s22, new worlds).
- **Frondwraith tail + coiling (McKay 00:22):** the back third thins to a whip-thin sharp point (v3s46). Coils up over about 1 s (in-between frames u1/u2 at 1/3 and 2/3) when it stops to wait or hide, before a big strike (special/ultimate wind-up is 1.05 s so the coil finishes, then it springs out 4x faster), and during Silent Coil and Tendril Cage. Uncoils to swim.
- **Moon Guardian fixes:** left hand is the bigger cold lantern on its chain (S*2.2, no fist; McKay: right size), right a fist. Leftover beams/chain lines/gate cleared when a move ends or it staggers (the "random chains across the room"). No red warnings for any boss (v3s39, v3s47, v3s48).
- **Zoom lag (v3s49):** at 2x and 3x out the blocks are drawn into a cached picture with an 8-block margin, redrawn when you move past it, a block changes (WD.setTile), the zoom changes, or every 0.25 s. Measured: 3x 47 → 22 ms/frame, 2x 24 → 19. 1.5x gained nothing so it is off there. `RW.v3tileCache.on = false` turns it off.
- **Scaldjaw decided:** keep the shell + geyser flip as part of Molten Shell (shut in its shell until a vent flips it, then double damage). Statuses: Scalded 12 s (burn), Steamed 4 s (fog), Pinned until you mash Space.
- **Videos:** McKay can only watch mp4s by downloading them, so send GIFs (ffmpeg palettegen, 560 wide, 10 fps, ≤16 s each).

## Still to finish (in order)
1. **Grindmaw** (2,000 HP): Mill Bite, Ram, Brow Bash / Grinding Charge, Mill Spin-up / Vortex Suck-in, Last Gnash; Dizzy (controls wobble, 8 s); about 10 hits to kill you. Ask: a real first test or easy? (asked twice, unanswered).
2. **Scaldjaw** (11,000 HP): Flipper Slash, Tail Blade, Cinder Spit, Neck Lunge / Magma Wake, Ram Charge, Furnace Roar / Molten Shell (+ flip), Last Furnace.
3. Boss death animations (after the fights).
4. Health: heart-stones (+30) and the Hollow Sage etching (+10 for rupees).
5. Legs slot + leggings for every real set; Abyssal Shield Plate set + shield trinket.
6. Dash trinkets (Wisp / Geyser / Null Sigil anklets).
7. Pressure in the Void + Heart Chamber, Pressure Pendant.
8. Deep abandoned towns, the Sage's cellar room, layer ghosts, Grave Dust.
9. Furniture + Carpenter's Bench + Misc tab; 40-slot chests with the creaky opening; stations read chests within 8 blocks.
10. Rope-like chains; growths on every face; Stalagmere's 3 routes down; no loot chests in Stalagmere; no slope on a slope; plants on slopes, chests never.
11. Weapons: sword/hammer/spear, arrows, bow and staff animations (preview sheet first).
12. More lag work: tile chunk caching at normal zoom, pre-turned Leviathan sprites, cheaper glows, performance mode + F3 meter.
13. Gill Pendants + air pockets; helmets (still to ask how they should change); layer monsters roster (not yet approved).

## Grindmaw answers (McKay 2026-11-30 15:56)
- Easy, teaches boss fights: about 15 hits to kill you. Size as the art (about 16x8 blocks). Darts round you like a shark between attacks.
- Mill Bite: Bleed about 4 s. Ram: damage + big knockback. Brow Bash: rears up and slams its brow down, a short shockwave along the floor. Grinding Charge: charges across the lair (does not break blocks). Mill Spin-up: 2 lunges, Dizzy if hit. Last Gnash (below 15%): 8 fast bites.
- Vortex Suck-in: pull about 6 s; escape by swimming/running hard away, a dash stalls the pull. Caught = chewed until you mash Space 20 times, then spat out with Dizzy (8 s controls wobble).
- Tells (no red areas): the mill whirs faster (sound + spin) before bites, pulls back before Ram / Grinding Charge, rears up before Brow Bash, water swirls round it before the Vortex.

## Grindmaw answers (McKay 2026-11-30, 16:10–16:50)
- Lairs: every band boss's lair 2.5x its ORIGINAL size (not the Heart Chamber). Done in v3s22 (heights capped at 60 to stay in the layer). Bosses now persist up to 220 blocks away (index.html despawn rule).
- Brow Bash shockwave: taller (harder to jump), 15 blocks each way. Death idea (later): the mill grinds to a stop, it sinks and cracks apart. Field Guide picture: the approved art, mill open.
- First-meeting cutscene, first time only, cannot be skipped, 12 s: camera pans (slowly) to a dark den in the lair's far wall, you can't move; rumbling + gravel; deep in the den the mill whirs with the brow/eye glinting above it, then its head slowly creeps forward; it bursts out and roars, name big on screen; the camera follows it as it swims at you, then settles on you.
- The den: a jagged rocky opening of real blocks (no oval), darker deeper in (black at the back), broken teeth / bones at the entrance, claw/grind marks on the rock round the mouth.
- Leaving the lair: it follows you about 20 blocks past the lair edge, then swims back into its den and heals to full.
- Charges and dashes go across the whole (bigger) lair.
- Other bosses get their own entrance cutscenes (ask McKay about each).
- Den look (McKay 16:55): a real cave entrance that looks 3D: inner walls shaded darker in steps going back, a pale cave-water-blue lit rim round the opening, a big brow of rock overhanging the mouth (3-4 blocks out), a shadow cast on the floor in front. The whole far wall of the lair gets the 3D look. The rock is solid from the den down to the bottom of the layer, and the back of the den is thick.
- Waiting in the den after you left (healed): it comes out when you get within about 15 blocks of the mouth. After you beat it the den stays empty and dark until it comes back (4 minutes).
- F9 noclip: bosses must still wake and come at you.
- Den v3 (McKay 17:20): the cave should look like it goes BEHIND the blocks (into the screen): about 15 blocks, same height the whole way, you can't swim in (only the look of depth); the back must be close to the lair. Built as solid rock with a painted opening (stepped frames shrinking to a black vanishing point); Grindmaw waits deep inside drawn small and dark, and grows to full size as it creeps out.
- Scaldjaw: about 7 hits kill you; about 20x10 blocks; entrance cutscene: bursts up through the floor in a geyser.
- Den v4 (McKay 17:40): the tunnel bends away from the chamber as it gets deeper and goes 15 blocks deeper to the right (30 deep); no rock lip/rim and no brow, the lair water flows straight in (same blue, fading to black deeper in); mouth stays 15 tall; a few (5-8) coral bits and bumps on the inner walls, glowing faintly.
- Scaldjaw cutscene: 8 s, first time only; the geyser bursts up right under where you are standing.
- Den v5 (McKay 17:55-18:10): a sideways cave set into the wall, angled like his cave picture (one inner wall visible, dark core deeper in), NOT an arch, a little wider visible entrance; top and bottom not straight (up and down about 3 blocks); chunky stones in the Coral layer's own rock colour lining it, coral (pink/orange) on them instead of moss; back end rounded, fading to black; lots (15+) of bones/teeth on the lair floor too.
- Den v6 (McKay 18:20): not that deep: about 12 blocks; stones top and bottom only; inside fading from blue to black; lit inner wall kept; stones as they are.
- Den v7 (McKay 18:30): not box-like: an uneven rounded hole like a bite taken out of the wall, the cave going BEHIND the wall into a second (background) layer of the world, not rigid; no stones or coral on the edges, darker worn rock round the rim instead.
- Den v8 (McKay 18:45): STOP changing it so much; show it in game. A dark doorway in the wall, slightly angled so you can see inside the opening (the rock going back), based on the denart.js preview (opening facing left, mound bulging out of the wall, stones round it); no wavy lines on the mound; less coral.
- Den v9 (McKay 19:00): the stones round the opening should look more natural (not square blocks); remove the lighter rock band inside the top of the opening.
- Grindmaw mill (McKay 19:10): turn it toward the way it swims: an oval about half as wide as tall (preview first). Cave: keep a small bulge round the opening; the big rock part behind must be flat with the wall.
- Mill: put it more on the front of its face. Cutscene: the cave goes behind the blocks and to the right; Grindmaw comes from back there, out through the middle of the opening (not drawn behind/over the rock), full size.
- Climactic cutscene (McKay 22:20): camera slowly zooms in 1.3x on the cave while it rumbles, snaps back out when it bursts; its eye lights up red in the dark first; 1 s slow motion as it bursts out; bigger shake with bubbles and rocks blasting out. World: all deep layers (Coral and below) about 50% darker, your own light unchanged, all worlds.

## Scaldjaw answers (McKay 2026-11-30 22:30)
- 11,000 HP, about 7 hits kill you, about 20x10 blocks. Statuses: Scalded 12 s (burn), Steamed 4 s (fog), Pinned until you mash Space 15 times (from Tail Blade: it stabs you into the floor).
- Cutscene 8 s, first time only: a geyser bursts up right under you and throws you up (no damage), then it rises out of the steam below.
- Moves between attacks: crawls on the lair floor, sometimes swims up.
- Molten Shell + flip: lure it over a vent; the vent's next blast flips it; flipped = double damage for about 8 s. 5 vents spread across the lair floor.
- Cinder Spit: a stream of embers for 1 s. Magma Wake (its charge): a trail of hot water that Scalds you for 4 s. Furnace Roar: a cone of boiling water in front of it (Scalded).
- Last Furnace (below 15%): its shell cracks and glows; all vents keep erupting and it charges again and again.
- Molten Shell look: same pose, the shell glowing. Flipped: on its side, belly showing (new pose, preview). Tells: Flipper Slash raises a flipper first; Neck Lunge pulls its neck back, jaw glowing; Ram Charge scrapes the floor and steam blows from its nostrils; Cinder Spit: throat glows orange. Ram Charge into a wall: dazed 2 s.
- Flipped look: C (rolled belly-up, flippers up) but more natural; flippers flail and it slowly sinks; after 8 s a quick roll back with a roar and a burst of steam.
- Flipped look approved (sj-flip2: belly-up, head curled up, flippers flailing, from the approved art). Molten Shell: red-hot orange pulsing glow; it still takes 20% damage, and hitting it Scalds you.
- Scaldjaw pushed 3.34.0 (McKay OK). Vent hits (push + Steamed + a little damage) OK. Next (McKay 23:00): its lair gets a ring of fire where it rests, combined with the geyser (ask the details).
- Scaldjaw's rest (McKay 23:05): a ring of glowing magma/vents (about 15 blocks across, just looks, doesn't hurt) on the floor at the far end of its lair; it sleeps coiled in the middle (neck curled round, head resting on its body; preview first). The big geyser is in the middle of the ring: the cutscene geyser bursts from there, not under you. You see it sleeping when you enter; when you get close the geyser erupts and it rises. If you leave the lair it follows you 20 blocks, then goes back to sleep in the ring and heals.
- Scaldjaw sleeping pose (McKay 23:15): its whole body coiled up and its flippers spread out on the floor (none of the bent-neck options A/B/C). Needs a new painted pose (preview first). Wakes when you're within about 20 blocks. Asleep: slow breathing (body rises and falls), bubbles drifting up from its nostrils, its shell glowing faintly with each breath.
- Order: fire ring + geyser first, the sleeping pose after. Sleeping pose = tail wrapped round to the front, neck curled back over, like a sleeping dog; flippers flat out to the sides like lying on its belly.
- Ring/vents/geyser: the fire glows flickering. Asleep: only the seams along its body glow (with each breath), not the whole body.
- Fire ring must glow bright like real fire (McKay 23:40).
- Flames: pixel style, tall and splitting (like Terraria campfires). Lag (McKay 23:50): everywhere, deep layers/big caves, boss fights. Trade-offs allowed: fewer particles, simpler lighting/glows, lower detail zoomed out, plus behind-the-scenes speed-ups; 'add options for all this'. Performance mode switch in Settings + F3 FPS meter.
- Flames: a little dimmer underwater (McKay: good otherwise). Performance mode turns itself on if the game keeps running below 30 fps, and says so.
- Sleeping pose: A (curled, lying flat: art-wip/tools/sjcurl.js). When it wakes it uncurls over about 1 s as the geyser erupts.
- (McKay 23:57) Fire ring on flat ground: level the floor under it into a flat rock shelf about 20 blocks wide. Geyser about 3x (a huge column to the lair ceiling); the hole is a big glowing crater.

## Next requests (McKay 2026-11-30 23:59 - 12-01 00:01), not started; ask the details first
- Make ALL boss attacks about 3x more grand, and boss rooms busier: attacks more often.
- Every boss shows signs that it's dying, like the Moon Guardian/golem does (cracks, crumbling, etc.).
- Trinkets that upgrade stamina, and trinkets that upgrade movement speed.
- God mode: stamina doesn't drain.
- Noclip: you can attack and use any item while flying.
- Add much more void particles to the Void (McKay 12-01 00:02). Ask the details first (which areas: the Void layer and/or the Heart Chamber, how many, kinds).
- (00:03) The fire circle goes AROUND the boss, not under or inside it: ring ~26 blocks across, back half behind the boss, front half in front; shelf widened to ~32 blocks.
- Make projectiles custom and much more varied, with a lot of advanced VFX for moves (McKay 12-01 00:03). Ask the details first.
- Show portals and other important features on the map (McKay 12-01 00:04). Ask which features and how they should look first.
- (00:05) The fire circle must not be tied to the boss (it moved when the boss turned): drawn on its own from the lair, fixed in the world.
- Make the VFX and attacks line up with the bosses' mouths (or wherever they should come from) (McKay 12-01 00:05).

## FULL TO-DO LIST (current, 2026-12-01 00:10; replaces the older lists above). Ask McKay the details of each before building.
Bosses
1. All boss attacks about 3x more grand; busier rooms with attacks more often.
2. Every boss shows signs it's dying (like the Moon Guardian).
3. Custom, very different projectiles with lots of advanced VFX.
4. Attacks/VFX line up with the bosses' mouths (or wherever they come from).
5. Frondwraith + Gravekeeper: moves reach across their 2.5x lairs; their own entrance cutscenes.
6. Boss death animations (Grindmaw: mill grinds to a stop, sinks and cracks apart).
Hero
7. Health: heart-stones (+30) and the Hollow Sage etching (+10 for rupees).
8. Legs slot + leggings for every real set; Abyssal Shield Plate set + shield trinket.
9. Dash trinkets (Wisp / Geyser / Null Sigil anklets).
10. Stamina trinkets and movement-speed trinkets.
11. Pressure in the Void + Heart Chamber; Pressure Pendant.
12. Gill Pendants + air pockets; helmets (ask how they should change).
13. Weapons: sword/hammer/spear, arrows, bow and staff animations (preview sheet first).
World
14. Much more void particles in the Void.
15. Portals and important features shown on the map.
16. Deep abandoned towns, the Sage's cellar room, layer ghosts, Grave Dust.
17. Furniture + Carpenter's Bench + Misc tab; 40-slot chests with the creaky opening; stations read chests within 8 blocks.
18. Rope-like chains; growths on every face; Stalagmere's 3 routes down; no loot chests in Stalagmere; no slope on a slope; plants on slopes, chests never.
19. Layer monsters roster (not yet approved).
Testing tools
20. God mode: stamina doesn't drain.
21. Noclip: attack and use any item while flying.
Lag
22. More: tile chunk caching at normal zoom, pre-turned Leviathan sprites.
(added 00:13)
23. Redesign almost every weapon and armour (preview sheets first).
24. Add much more to the non-boss parts of each layer so they don't feel repetitive.
25. Keep developing everything in general.
26. The F9 testing menu in every mode (ask what "every mode" covers).
(00:30) DONE: 20 god mode stamina, 21 noclip attack/use items (V3 3.35.5), 26 F9 test menu in V1 and V2 (and V3's works in multiplayer for everyone: nothing blocks it).

## Boss answers (McKay 2026-12-01 15:25)
- Grand: bigger (hit areas/shockwaves/beams ~3x), louder (shake/flashes/roars), 3x particles/debris/sparks, longer showier wind-ups and finishes. Same damage. Attacks ~1.5x as often.
- Progressive, both ways: each later boss grander (Grindmaw as is < Frondwraith < Scaldjaw < Gravekeeper < Leviathan), and inside each fight grander/busier/crazier as its health drops.
- Grindmaw "projectiles that make sense": Brow Bash shockwave = cracks racing along the floor with rocks jumping up (not grey bars); Vortex pulls in bits of coral, shells and small fish (not squares); hits/charges throw sparks from its stone hide (not gravel).
- Dying signs (every boss): cracks spreading across its body, bits breaking off and falling away, its glow flickering/dimming; they appear at each stagger (70/40/10%).
- Death animations: about 8 s mini cutscenes.
- Death cutscenes: you can't move, camera on the boss; then a big themed chest appears where it died (coral, kelp, magma, grave, void), vanishes after you open it.
  - Grindmaw: the mill grinds to a stop, it sinks and cracks apart.
  - Frondwraith: its kelp wilts and turns grey, it unravels and drifts down in pieces.
  - Scaldjaw: it overheats, steam bursts from every crack, then it crumbles.
  - Gravekeeper (the god): its souls tear free and fly up, its body crumbles to dust.
  - Leviathan (all combined, longer than 8 s): the void tears open, it roars, heart blazes white, cracks of light split every segment, it thrashes through the chamber, segments shattering one by one, the heart left floating collapses into a black hole that pulls everything in and blinks out... then it coils round you, light pours from eyes and mouth, the chamber floods blue, it explodes into a storm of void particles that rain down, and only its skeleton is left drifting.
- Projectiles: each boss's own shapes, impact bursts, trails, light; not tiny same-sparks, faint shapes. First: Scaldjaw's Cinder Spit = a wave of flame like a flamethrower, pieces about 1 block, shatter into glowing bits that fall, steam-bubble trails. GIF preview of each. Line up with mouths: Scaldjaw spit/roar, Leviathan breath/beams, Gravekeeper beams, check every boss.

### Cinder Spit answers (12-01 16:10), done in 3.36.0
- Flamethrower: one solid wavy sheet, bigger and thicker, wavier edges, blue-white at the mouth, chunky pixels (a quarter block), smooth (no glitchy zigzags), about 20 blocks, ~4 s.
- Pattern: a fan of 3 jets, straight (aimed at you at the start), then high, then low, 45° apart. Body still; head and front of the neck turn 0.3 s before each jet.
- Embers: about half (≈4 per breath). Damage: a bit less per touch.
- Scaldjaw's open mouth shows the water behind it.
- NEXT (asked, not done yet): fire splashes and spreads along rock when it hits; every boss with an open mouth shows the water behind (Grindmaw, Leviathan, others); then Grindmaw's projectile fixes (GIF first).

### Leviathan: Terraria-style ideas McKay picked (12-01 evening), NOT built yet
- Dread build-up, first time only, about 12 s: warning messages, rumbles and growing shakes, the light dies (chamber darker, your light flickers), glimpses of its shape in the far dark.
- Breakable parts: its eyes, jaw plates/tusks, back blades/sail, side fins. Breaking one: it roars and reels, drops a trophy item for that part, and stays broken (art shows it) all fight.
- Also picked: new moves per phase (each stage brings new attacks and changes the arena) and big screen moments (screen-wide lunges, blackouts, bullet-hell patterns, calm beats between).
- Still to ask before building: trophy names/uses, HP of each part, what each broken part changes (blind side, weaker bites, no slash, slower swim were offered), the exact warning lines.
