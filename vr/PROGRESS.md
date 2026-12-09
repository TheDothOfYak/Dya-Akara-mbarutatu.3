# PROGRESS — Dya'Akara VR

Updated after every milestone. Newest state first.

## Status

| # | Milestone | State |
|---|---|---|
| 0 | Foundation | **Done, gate passed** |
| 1 | The match | **Done, gate passed** |
| 2 | The tower | **Done, gate passed** |
| 3 | The town | **Done, gate passed** |
| 4 | The workshop | **Done, gate passed** |
| 5 | The wilds | **Done, gate passed** |
| 6 | Multiplayer | **Gate passed; parts still to build (see below)** |

## Spyglass zooms your view

- Raising the spyglass to your eye (eyepiece within 12 cm) now zooms your view like a real spyglass instead of showing a flat picture. Two cameras at your eyes, slightly wider apart than your eyes so depth survives the zoom, render into a round view in front of you. A shader picks the left or right image for each eye (VIEW_INDEX), with a dark rim that fades back to the world. It starts 45 cm out, so the tube and your hand never block it. Lowering it fades back. Held away from your eye, the eyepiece still shows a small preview.
- Checked by: the helpers bot raises it to the eye (zoomed view on, right-eye camera rendering), lowers it (view off), and a render shows the far relic magnified. Not yet seen in a headset.

## VR helpers: map, spyglass, wrist menu, time control, alerts, hover, hints

- **Map behind you** (`presentation/mini_map.gd`), big fields only. It is a live hologram field 1.2 m long on a pedestal 1 m behind your stand, with your horde nearest you. It shows creature dots in side colours (flyers ringed), horde rings and relics. Letting go of a token over it throws it to that spot (with a landing ring shown while held); pins for your field tokens can be touched to wake them. It follows you between stands and on Switch side.
- **Spyglass** (`presentation/spyglass.gd`): on the hip opposite the pouch. While held, a SubViewport camera at the far lens renders into the eyepiece (3°–18° field of view, stick to zoom). It renders only while held.
- **Creature card**: pointing the trigger laser near a creature shows its name, side, health, state, rider/mount and relic.
- **Time control** (not in online matches): Pause and Speed 1/4×–2× scale the time fed to the simulation. Ticks stay fixed, so replays are unaffected.
- **Free tokens** (free play only): a new `pay_free` input pays a token in full, recorded in the input log. **Restart** reloads the match with the original request.
- **Wrist menu** (`presentation/wrist_menu.gd`): opens when the brace hand's palm faces you. It holds the toggles above plus hints, seated, turning and re-centre.
- **Alerts** (`presentation/alerts.gd`): pulses with exact gains, token paid or alive, creature fell, relics, strongholds. Each shows for 2.6 s in the lower view with a wrist buzz.
- **Hover glow** (`input/hand.gd`) on the grab candidate and on the touchable just short of the fingertip. **Button hints** (`presentation/control_hints.gd`) change with context and retire after 60 presses.
- Fixed: replays did not record free play, so a free-play match that used "+10 each" (or free tokens) would not replay exactly. `free_play` is now saved and loaded.
- Checked by: a new bot (`--helpers_test`) checks the map (preview, drop, pin, wake), hover glow, free tokens, pause, speed, the creature card, the spyglass (grab, render, zoom, return), the wrist menu (opens and closes) and an exact free-play replay. All pass, three runs in a row. Ease, desktop, hands, both autoplays (exact) and the tests (63 + 54) pass.

## Clean white hands and readable tokens

- **Hands**: a clean, pale, smooth style with a soft rim light, no skin tone and no sleeve. They are slimmer and flatter, with longer, separate fingers and a short rounded wrist.
- **Held tokens** are shown 1.7× larger, lifted clear of the fingers, and their writing always runs along your eyes' left-right (it used to follow the wrist, so it could read sideways). The writing is drawn at a higher resolution with sharper filtering. Tokens go back to normal size when you let go.
- **Cards** (token info and pouch peek) sit on a dark plate, face your eyes, are centred on their spot and use sharper text.
- The setup hint describes the current headset controls (pinch-drag the beads, link by tap or by pointing) and no longer overlaps the opponent's name.
- Checked by: close-up renders of a coin, the cards, the pouch card and the hands. The ease, desktop, hands and autoplay bots pass (exact replays), and so do the tests (63 + 54).

## Hands line up with your real hands

- The OpenXR grip pose runs its -Z along the controller handle (through the curled fingers). The hand was built with its fingers on -Z, so it was turned 90°: the wrist and forearm (and the brace) pointed down the handle. A fixed grip-to-hand transform (`XRRig.grip_to_hand`) now turns it so the fingers point forward, the back of the hand faces out, the thumb is up, and the wrist runs back toward the elbow. The palm sits 3 cm behind the handle's axis. The laser, fingertip, held coin and brace all follow.
- `--hand_pose=raw` restores the old pose in case a headset reports the axes differently.
- Checked by: the axes were worked out from the OpenXR grip pose definition and checked numerically (both hands right-handed rotations; natural hold gives fingers forward, thumbs up, backs outward). This is not tested on a headset yet. The tests and the ease bot pass (the simulator does not use the grip pose).

## Even friendlier (round 2, part 2)

- **Pouch peek**: with a hand in the pouch, a card in front of your eyes names the token your fingers are on, with its place in the pouch, its costs, and "You can pay for this now" or "Short: 2 Eldi". Stick up/down jumps to the next token you can afford.
- **Wrist readout**: looking at the brace wrist shows your four resources and the seconds to the next pulse.
- **Auto-wake** table toggle (saved setting, off by default): a paid token wakes as soon as it lands, or as soon as you finish paying for one lying on the field.
- Token cards now say what you are short of. The brace band is slimmer.
- The test bots always play with auto-wake off. The desktop test finds Concede by its name.
- Checked by: `--ease_test` adds checks for the pouch card, the jump to an affordable token, and auto-wake; all pass. The desktop test, both autoplays (exact replays) and the tests (63 + 54) pass.

## Easier VR play (headset feedback round 2)

- **Paying**: A / X while holding a token pays everything you can afford. Rubbing single jewels still works.
- **Reading tokens**: a big card floats above the held token, or one your hand is near. It shows the name, rarity and size, each cost as paid/needed with what you have, and what to do next. It draws over everything, so hands cannot hide it. The forearm sleeve and cuff are gone, and the held coin sits higher, clear of the fingers.
- **Placing**: a fully paid token pointed down at the field aims by itself (gold line and landing ring). Let go to place it. Holding the trigger aims any token.
- **Activating**: field tokens show a ring on the ground and a pillar of light, gold when paid and pale while owing. The laser (trigger alone now, no grip) hits anywhere inside the ring or on the pillar. Letting go of the trigger fires, and A still works. A target lights up and buzzes when the laser is on it.
- **Stands**: on big fields there are 18 stands. Each end has 5, with the middle one of yours being the main stand behind your horde. Each long side has 4, each a different height. Point at a stand's blue pad and let go to teleport there; the table follows you. Free-play "Switch side" goes to the other side's main stand.
- Fixed: a held coin had a mirrored orientation, so it landed upside down (its light pillar pointed into the ground) and its writing may have been mirrored.
- Checked by: a new bot (`--ease_test`) runs at life size through the simulated hands. It checks the 18 stands, teleports to a side stand and back, pays all with A, checks the card, auto-aims and places, checks the gold ring and pillar, and activates by pointing at the ring's edge. All pass. Autoplay (free play at life size, and normal AI) gives exact replays; the desktop bot and tests (63 + 54) pass.

## Horde token rings: pinch and drag

- Ring beads are turned by pinching (fingertip on the bead, squeeze the trigger) and dragging round the ring. The bead glows when your fingertip is close enough. It snaps to each setting with a click and a small buzz. Poking no longer steps the ring. Grip-drag and the laser still work.
- Hands now have a general "pinchable" action that other small objects can use later.
- Checked by: the autoplay bot pinches the scale bead and drags it to life size, then plays the match to the end with an exact replay. The tests (63 + 54) and the desktop bot pass.

## Free play: both sides are yours (headset feedback round 1, part 3)

- The game now starts in a free-play test match with no AI. Each side has 3 Spear Eikar, an Archer Eikar, a Lútut, a Builder Keilia and a Domestic Punk. The rest of the roster is split between the two sides, so every creature can be tried.
- Both sides start with 60 resources. A **+10 each** table button tops up the side you are playing; it only works in free play and is recorded in the input log, so replays stay exact.
- A **Switch side** table button moves you to the other side's mirrored podium and table, with that side's pouch, brace and coins. The coins left behind keep their place but are hidden. Creatures of the other side that die return to that side's pouch.
- In free play, your horde token's rings decide the match settings alone, so life size can be chosen.
- `--scene=match` still gives the normal match against the AI.

Checked by: the autoplay bot plays free play through the simulated hands, switching sides 17–18 times, at tabletop size and at life size. Both sides spawned creatures, and every replay matched exactly. A normal AI match still passes. The rules tests (63) and in-game checks (54) all pass.

## The 2D mechanics, ported (headset feedback round 1, part 2)

Done
- **Every 2D creature brain** (`sim/behaviors2d.gd`): all 40 decision trees from `js/engine/behaviors.js`, in the same priority order with the same per-individual thresholds. That covers the Punks, Gynge, Kofi and Big Momma Kofi, Stryx, Rodak, Albali, Sru Vorn, Ular Naga, Kipsu, RubberMcFly, Lutut, Hvaleia, Grothyn, Makari, Tonguatjis, Mikolo Moko, Tyndael, Raf Krabbi, Su Naga and Harkal. It also covers Uff, the sword, spear and archer units, the Chemist, the Builder, Karnen, the Kuni Byrd wild and ridden, and mounted Eikar.
- **The creature toolkit** (`sim/match_api.gd`): breath, screech, jets, tongue, arrows with tower bands and cone, Hanii, dives, grab-and-drop, flail, camo, heat, fire, bog traps, bioluminescent deception, Malsti teleport and Duat raids, healing, buffs, Makari collection, acid supply, resupply, and the whole build, repair, upgrade, garrison and Hut toolkit.
- **The 2D rules core** in `sim/match_sim.gd`:
  - Attack cooldowns, buffs and Tyndael heat.
  - Damage mitigation: dodges, plates, shells, scar and hair armour, guard buffs, a Naga's near-invincible first head, a rider shielding its mount.
  - Feeding, Naga head loss, Albali horn film and Harkal frenzy.
  - A heavy blow knocks a carried Relic loose.
  - The ShurgrEdan strikes a RubberMcFly's killer.
  - Makari remnants and Uff regrowth.
  - Food and Chemist pieces on the field: eaten, carried to the wounded by the smart, or grabbed for a random boon.
  - Sprengju and buff-fruit.
  - Projectiles that fly straight and climb or drop toward their target's height.
  - Bog and fire zones; walking bodies pushing apart.
- **Relic rules as in 2D**: no take-backs and no defensive recovery; a Relic knocked loose lies where it fell. A Relic Ward seals a Relic still at home.
- **Mounts**: Eikar and Keilia walk to a friendly Domestic Punk or Kuni Byrd and climb on. The pair fights as one and bonds over eight seconds (more health, damage and speed, and the rider shields the mount). The rider is thrown clear if the mount falls.
- **The Builder's works**:
  - The plan is set by the best builder in the pouch: tower one, then the front wall line (wall, wall-tower, wall, wall-tower, wall), then tower two, then the Builder's Hut.
  - Builders shelter in the Hut, sally out to repair, and unlock Level 2 upgrades after a full pulse inside. At Level 2 with two spearmen they add a rear cone tower and a closed wall ring.
  - Walls block walkers (Malsti blink through, flyers pass over); spiked walls hurt; attackers hack at walls.
  - Archers garrison towers (they cannot be struck there, and they shoot with tower range bands); wall-towers fire on their own; enemies besiege structures.
  - A sealed ring stops enemy coins landing inside it; builders down tools in the Sunear'Zikhron.
- **Pulse effects as in 2D**: Karnen harvest and set out food, RubberMcFly and other generators add resources, Stryx absorb, Big Momma Kofi breed Kofi, Sprengju shavings wake Ju fields, and the Domestic Punk's water breath brings in Su.
- **The works drawn as strongholds**: at life-size a wall stands about 7 m tall and a tower about 16 m, with battlements, conical roofs, team banners and lanterns; Level 2 works stand taller. Damaged works darken; destroyed ones collapse in dust. Food, Chemist pieces, fire and bog are drawn on the field.

Checked by
- 63 rules checks (9 new 2D-system checks: builders raise the full first plan, archers garrison, an Eikar mounts a Domestic Punk, a Malsti raids, Karnen harvest, Big Momma Kofi breeds, a sealed ring blocks a coin, the ShurgrEdan answers) and 54 in-game checks pass.
- The match bot and the hand test still play through with exact replays. A life-size render shows both sides' strongholds and a Su Naga at whale size.

Known problems and limits
- Life-history quirks and the Eikar commander's horn are not ported yet (VR tokens have no quirks yet).
- Terrain zones from the 2D terrain sets (forest cover, water pools) are not placed on VR fields yet, so forest line-of-sight and water slowing only come from creatures.
- Strongholds are simple stone shapes, not modelled buildings.

## Headset feedback round 1 (Yak tried it on a headset)

Done
- **Hands** are hands: palm, four three-jointed fingers, thumb, wrist and sleeve. Grip curls the middle, ring and little fingers, trigger curls the index, the thumb comes down when you hold something or touch a face button. Analog squeeze is read from the controller.
- **Holding a coin**: it rests above your palm with its face turned to your eyes, so the name and every jewel can be read. Coins are bigger (6 cm) with a dark face and bold outlined lettering.
- **Jewels show three states**: paid (bright, glowing, white spark, raised), ready (you have that resource now: full colour, breathing), missing (dark). They update every pulse and every payment.
- **Rub a jewel with your fingertip**: touch it with the index finger of your other hand, in your hand, on the brace or on the table. Thumbstick flicks still work.
- **Laser placement**: hold a coin and squeeze the trigger; a line from your finger and a ring on the field show where it lands (clamped to that creature's reach). Let go of grip to send it there. Physical throws now use the peak speed of the swing, not an average.
- **One coin or a handful**: grip alone pulls one coin from the pouch; grip and trigger together pull a handful of three, fanned so all faces show. A handful let go of goes onto the brace or the table, or back into the pouch.
- **The Dya'Akara brace** on the forearm opposite the pouch: five slots. Set coins on it, grab them from it, and rub their jewels while they stay on your arm.
- **Resources at the horde** show exactly what you hold, one gem each, in four still clusters by element. Nothing circles. Rubbing a jewel sends a gem from your horde into the coin.
- **True sizes**: every creature's body in the rules comes from its real size, so at life-size an Eikar is about 2 m tall, the Lutut about mammoth size and the Su Naga about 32 m long (bigger than a blue whale). Sizes come from Torcain's Run, with Yak's corrections.
- **Podium**: at courtyard and life-size you stand on a raised stone podium behind your horde (7 m at life-size), looking down over the field; your opponent has one too.
- **No grid**: the field has only a faint glowing border at its edge. Terrain props stay.
- **Torcain's Run creatures**: all 45 creatures of the 2D roster now have folders with stats from the 2D game, and every one uses its Torcain's Run model (the Lutut keeps its sculpted model). The models were baked from Torcain's Run's own builders, with idle, walk, run, attack and hurt motions (fly and dive for flyers), by `tools/torcain_export/`.

Checked by
- 54 rules checks and 54 in-game checks pass; the desktop-controls test and the hand test both pass. The hand test plays on a life-size field: a handful from the pouch onto the brace, a jewel rubbed on the brace with a fingertip, the coin grabbed back, paid, laser-placed exactly where aimed from the podium, and brought to life at true size.

Known problems and limits
- Most of the 34 creatures added from the 2D roster use a simple shared brain in matches until the 2D behaviours are ported (next).
- Builders and fortresses, mounts and the other 2D systems are not ported yet (next).
- Models from Torcain's Run have no attachment points set; defaults are used. Several are over the triangle budget (Keilia 23k, Eikar 19k, Su Naga 37k).
- The hands are built from simple shapes, not a sculpted hand model.

## Match focus and the real Lutut (after the art pass)

Yak asked to focus on the match and to make sure the Lutut uses the right 3D model.

Done
- **The Lutut is Yak's model**: the fourth-pass `lutut.glb` from Yak's sculpt (`art/lutut` on branch `claude/eikar-mini-game-ideas-5e9tb6`; byte-for-byte the same file as `rpg/assets/models/lutut.glb` on `main`). It sits in `data/creatures/lutut/model.glb`, turned round to face forward, with its attachment points set.
- Its clips play in matches: Fly in the air, Dive when it drops on prey, TailSmack and TailSwipe left and right on each strike, TailSmackUp at something above it, Screech with the throat lit red, Hurt, Death, and Stand and Walk on the ground.
- Only the 10k-triangle low-detail copy is drawn unless the creature is close and large in view. Real models are loaded once and shared, and they fade, ghost and flash when hit like the placeholders.
- The check script understands detail levels and clip lists, and names the clips not used yet.
- **The game now starts in a practice match.**
- Desktop testing: P reaches into the pouch, a dot marks where you look, the laser goes where you look, a thrown coin lands where you are looking, ring beads and a **Link hordes** button work with the laser, and **Concede** is on the table.
- `--start_resources=N` gives both players resources at the start, for testing only.

Bugs found and fixed
- A coin let go of while looking down at a table-sized field went back into the pouch instead of being thrown.
- Replays did not save starting resources, so such a match would not replay exactly.

Checked by
- 54 rules checks and 54 in-game checks pass.
- A new test (`-- --scene=match --desktop_test`) plays a match only with the keys and mouse a person would use. It turned a ring, linked, felt along the pouch for the Lutut, pulled it out, rubbed all 15 jewels, threw it to the exact spot looked at, and lasered it to life. It then saw the model play Fly, Dive, Screech, TailSmack, TailSwipeL, TailSwipeR and Walk, conceded from the table, and the replay was exact.
- The scripted-hands match bot still plays to the end with an exact replay.

Known problems and limits
- The Lutut model is heavier than the weakest-headset budget: 40,994 triangles at full detail (the 10,042-triangle copy is used in matches) and five 2048-pixel textures (the budget says 1024). Smaller texture copies can be made without touching the sculpt.
- At tabletop scale the Lutut is about 5 cm long; turn the scale ring up to see it properly.
- LandBarrel is not used yet. TakeOff and LandGlide are mapped but nothing triggers them yet, because creatures in a match spawn already flying.

## Art pass (after milestone 6)

Yak asked for the game to be beautiful, not shapes on a blank background. Everything is still generated in code (`presentation/art.gd`), so it ships at no cost and any piece can be replaced by real art.

Done
- The sky over Xikia: Velki huge and close, Leotik small, Xikia's little Kalo, drifting cloud, Pia'don's light, stars at dusk. Haze, soft shadows, bloom and filmic tone in every scene.
- Sri'Ciakala: seven massive ancient trees with flared roots, homes with lit windows on four decks each, stairs winding round the bark, rope bridges, strings of lanterns, blossom in the crowns, roots running down into the sea as reef, living water with foam at the shore, the castle on its hill with banners, a paved square, striped awnings on all 16 stalls, a thatched tavern, meadow grass and flowers that move in the wind, pollen and sea spray in the air.
- The wilds: rolling land coloured by habitat, forest of varied trees with fireflies, bog pools with reeds and mist, weathered cliffs, a boulder shore, the sea, and a great-tree gate home.
- The tower: high above the land at dusk, a balcony open to the sea and to Velki, stone walls, lanterns, rug, bookshelves.
- The workshop: a wide window onto the evening, beams, lanterns. Matches, lobby and replays stand in open Xikia countryside. Match terrain is a true hologram with a glowing lattice.
- Creatures and props have smooth forms, surface grain and a rim of sky light.
- Weapon swings are now measured on the physics clock, so frame rate cannot hide a swing.

Checked by
- All 107 headless checks pass. The match, tower, town, workshop and wilds bots all pass again on the restyled scenes. Screenshots in `docs/`.

Known problems and limits
- Frame rate is untested on a headset. The town and the wilds are much heavier than before (thousands of grass tufts, many trees, shadows). They will need a lower-detail setting for a Quest-class headset.
- Creatures are still built from simple shapes. They wait for real models through the drop-in folders.
- You cannot yet walk up the stairs to the tree decks.

## What to do next (for whoever continues)

1. Put it on a real headset. Nothing has run on hardware. Check OpenXR start-up, controller button names, comfort, frame rate at 72 fps, and every hand interaction.
2. Walking around a friend's town together (avatars, shared NPCs). Today a friend joins by code for a match only.
3. An internet rendezvous for town codes. Today the joiner types the host's address as well as the code (same network, or a forwarded port).
4. Player-run and Guild-sealed tournament brackets. Today there is one tournament match at the arena gate, with cards, fixed scale and terrain.
5. Port the rest of the 2D roster and the full 2D behaviour trees; use them in the wilds too.
6. Hand tracking, offers and negotiation at stalls, foraging, Yak's lines, music, songs and models.

## Milestone 6 — Multiplayer (gate passed)

Gate: *two clients play one match together.* Passes.

Done
- `net/net_session.gd`: host-authoritative, deterministic. Every machine runs the same simulation and only inputs cross the network; the host stamps each input with its tick and sends one frame per tick; a state hash every 5 seconds catches drift.
- Town code as the password to the host's town; a wrong code is refused in plain words. Each visitor plays with their own pouch from their own collection. Ring votes from both players meet in the middle.
- Spectators receive the same frames (late joiners get the backlog), sit in the stands, cannot move onto the field and can send nothing.
- Disconnects: 10 seconds to come back under the same name, then the remaining player takes the win.
- Lobby scene (sign in the town square, or `-- --scene=lobby`): your town code and address, a keypad for the friend's address and code, your horde token to set ring votes, Host, Join, Watch.
- The match scene plays either side or spectates, driven by the session.
- Replays as holograms (`-- --scene=replay`, or "Watch last replay" by the arena gate): any of the five scales, free movement around the field, pause, rewind (re-simulated exactly), and an exactness check at the end.

Checked by
- Three headless processes (host, friend, spectator) played one match to the end with identical final state hashes and no drift; a joiner with the wrong code was refused.
- A headless host plus two rendered clients: one played side 2 through the simulated hands in the VR match scene, one watched from the stands. All three ended at the same tick with the same hash, and the saved replay was exact.
- All 107 headless checks pass (53 rules, 54 in-game).

Not built yet
- Walking around a shared town with a friend, internet play without typing an address, tournament brackets, in-VR friend invites (wrist menu, open question 1).

## Milestone 5 — The wilds (done)

Gate: *a hunt yields a piece, and the token matches the creature.* Passes.

Done
- Wilds scene (`-- --scene=wilds`): a walkable region around the town gate with shore, sea, forest, bog and the cliffs under the sky habitat. Walking back through the gate ends the hunt.
- Persistent population (`sim/wilds_sim.gd`): 24 unique individuals (three of each launch creature and the Wild Punk), each one a token-shaped record with its own age, experience, temperament and stats, a home territory, health and a memory of you (seen, hurt, spared, fed). Saved with the town copy. Each day they age, roam, heal, forget a little, shed pieces, and the dead or old are replaced by newcomers.
- Hunting as yourself (`sim/hunt_rules.gd`): no slots, levels, cooldowns or piece limits. Creatures act on temperament and memory, give a tell before striking, and yield at a quarter health, so killing is never required.
- Pieces, each taken its own way: shed pieces are picked up off the ground; a tooth, tusk or claw is cut with the knife from a trapped or beaten creature; a shaving comes off a calm, trapped or beaten living creature. The piece records how and where.
- Kit on your belt: blade, spear (must be thrust), bow (draw with the other hand), whip (the lash trails and cracks), knife. Damage comes from how fast the weapon really moves. Anything you let go of is thrown. Raise a weapon to block. Armor reduces damage and heavy armor tires you faster.
- Tools: trap (holds a walker that steps on it), bait (draws a creature and is remembered), camp (cook, sleep on a bedroll which passes a day, token sandbox as holograms).
- Survival: hunger and tiredness drain while away; an empty meter makes you slower and weaker. Food, cooked meals, sleep.
- Failure: beaten, you wake in Sri'Ciakala without your food and new pieces. Tokens are never lost.
- Guides paid in town mark the way to the creature they named.

Checked by
- 24 wilds checks in `-- --selftest` (54 in all).
- Wilds autoplay: took blade and knife from the belt, fought a Sru Vorn down with real swings, cut a tusk from the yielding creature, walked back through the gate; the piece reached the workshop rack and the crafted token matched the creature exactly.

Known problems and limits
- Creature behaviour in the wilds is lighter than in a match: roam, flee, attack with a tell, yield. The full match decision trees are not used out here yet.
- No foraging and no swimming; sea creatures come to the shallows.
- Combat numbers are first guesses and need play on a headset.

## Milestone 4 — The workshop (done)

Gate: *crafted token enters the collection and works in a match.* Passes.

Done
- Workshop scene (`-- --scene=workshop`): rack of pieces with tags (what it becomes, material cost, whether you have enough), Okid count and NgAkara vial on the bench, dark plate, Okid'Relic with a lid.
- The ritual by hand: lay the piece on the plate, grab the vial and tilt it over the piece (the veins fill electric blue), seat the piece in the Okid'Relic, touch the lid to close, the creature's song plays and runes circle, the token flies to your hand. Skip button. Shelf button for pieces you are not ready to craft.
- Rules: 2D cost table by rarity, refusal when short (empty vial, the piece will not take the fluid), token is exactly the creature when the piece was taken, behaviour value and background story locked at crafting, story written from where and how.
- A new game starts with one found piece so the ritual can be tried before the first hunt.

Checked by
- 9 workshop checks in `-- --selftest` (30 in all), including paying, throwing and spawning the crafted token in a match.
- Workshop autoplay did the whole ritual with the simulated hands; the collection went from 32 to 33 and the coin ended in the hand.

Known problems and limits
- Songs are placeholder melodies, one per creature.
- Only the vial is a tool.

## Milestone 3 — The town (done)

Gate: *ask an NPC on the spot, play and settle a wager.* Passes.

Done
- Sri'Ciakala scene (`-- --scene=town`): market square, great trees with homes on four levels, the sea, the castle hill, tavern with four tables, signs to the tower, workshop, wilds, arena gate.
- 16 stalls: weapons, food, armor, potions and misc (prices in `data/stalls.json`), 11 seller stalls with physical token listings and prices, and your own stall (list a token for the 2D listing fee, or sell to the Guild at 75%).
- 100 Dya'kukull generated per town copy with the 2D name generator: name, level, home, daily routine in four parts, personality, whether they play at all, whether they wager, whether they guide, and a real collection that persists. About 40 are out in town at a time; the rest are at home or away.
- Written dialogue only (`data/dialogue.json`, all Proposed placeholders): greeting by personality, rumors from the real creature population, guide hire, invitations, wagers.
- Touch a person (or laser + A) to talk: ask for a game on the spot, wager a pouch token, ask for rumors, hire a guide. Tavern people play at tabletop scale. NPCs vote on the rings automatically.
- Wagers settle when you return: a won token leaves the NPC's collection and enters yours; a lost one goes into theirs. Casual XP and gold are paid. Everything is saved.
- Arena gate starts a tournament match with fixed scale and terrain and shows tournament cards (player details and every pouch creature).
- Tavern sandbox against an AI token. Town clock: 24 minutes a day; stalls rotate and NPCs may buy your listings each day. Wrist label shows gold, day and town code.

Checked by
- 15 town checks in `-- --selftest` (21 selftest checks in all): 100 unique people, unwilling NPCs refuse, a willing NPC accepts, the match is played to an end, winning and losing both move the right token, saves round-trip exactly, market purchases work.
- Town autoplay: walked to an NPC, talked by touch, pressed Wager and Start, and the wagered match then ran to its end in the match scene.

Known problems and limits
- No offers or negotiation table, Notify Me or Requests yet. Buy now, listing, Guild buyback, tax and listing fee are in.
- People stroll in the square only; homes are scenery. Walking up the tree levels is not built.
- The wager stake is chosen with a "Stake another token" button rather than by holding out a token.

## Milestone 2 — The tower (done)

Gate: *collection persists; sandbox runs a two-token test.* Passes.

Done
- Local save file (`user://save.dat`): collection, pouches, open pouch, showcase, gold, materials. New game gives 32 tokens and a first pouch of 20.
- Tower scene (`-- --scene=tower`, the default start): round room, desk, four element trays (Su, Eldi, Fti, Ular) with coins stacked in layers, open pouch on the desk with a live count out of 25 and a cost-and-element tag per token (grip a tag to pull that coin out), saved pouches on wall hooks (touch one to put it on the desk), eight display cases up the stair.
- Flat browse panel: element filters, kind filter, sort by name, rarity or cost, list and grid views, pages. Pressing a row floats that token to your hand.
- Grab a token for the physical coin; press A to wake the hologram with name, element, rarity, size, cost, stats, temperament, special rules, description and background. Grip with the other hand and pull apart to grow it to true size, where it stands on the floor to walk around.
- Practice sandbox (`Sandbox`, usable in any scene): Duel option beside the hologram, or drop a coin on the field. Two tokens, normal creature rules, no resources or costs, pick up and move creatures (frozen while held), swap, pause, reset (same fight again), close.
- Signpost by the door: practice match with the open pouch, town, workshop, wilds.

Checked by
- 59 headless checks pass (53 rules checks plus 6 save checks run with `-- --selftest`).
- Tower autoplay (`-- --scene=tower --autoplay --fresh --save=bot`): pulled a coin from a tray into the pouch (20 to 21), woke two holograms, used Duel twice, and the sandbox ran both creatures. Screenshot inspected.

Known problems and limits
- The kind filter stands in for text search (no keyboard in VR yet).
- Pouch names cannot be changed in VR yet.

## Milestone 1 — The match (done)

Gate: *full match vs AI starts, plays, ends; replay is exact.* Passes.

Done
- Match scene (`scenes/match.tscn`, run with `-- --scene=match`).
- Setup: horde token with three turnable rings (pulse interval, resources per pulse, scale), default chaos with all rings at the bottom, tap the two hordes together to link, votes meet in the middle, tournament settings replace the vote.
- On link: terrain hologram (plains, forest, mountain, desert) covering the arena and beyond, both hordes in their fixed spots, ground-edge outline, a Relic stone floating over each horde, a stand under table-sized fields, stadium stands and a crowd around big arenas.
- Pouch on the hip, no sight into it: thumbstick moves your fingers, haptic ticks tell the size, grip pulls one token, B tips them all onto the table, letting go over the pouch puts one back.
- Token coins show cost on the face as jewels in each resource's colour and shape. Rub to pay in pieces: thumbstick flick for one resource (up Fti, right Su, down Eldi, left Ular) or touch the coin with the other hand. Partial payment stays on the token.
- Throw with the arm (release velocity), with reach scaled to the arena and clamped to the creature's reach. A token can be thrown unpaid and picked back up.
- Spawn: hold grip + trigger for the laser, point at the coin, press A. Works at any time, no pulse wait.
- No pulse timer: a tone, a ripple on both controllers and new resource shapes around the horde. In big arenas your resources also float above you.
- Placeholder creatures with team rings, flyers at altitude over the crowd, per-creature tether with fade and dissolve, ghosting near your head, escalation layers on the pulse tone, victory or defeat shown on the hordes and a floating stats panel.
- Audio engine: spatial sounds scaled to the arena, priority mixing with ducking, loud-event limiter with a warning cue, adaptive placeholder music, volume settings.
- Replay saved after every match (`user://replays/last.replay`).
- Autoplay bot (`-- --scene=match --autoplay`) that plays a whole match through the simulated hands.

Checked by
- 47 headless checks pass.
- Autoplay ran three complete matches (tabletop, large table, person-sized) through the hand controls: link, rummage, rub, throw, laser spawn. Each ended by Relic capture and each saved replay reproduced the final state exactly.
- Screenshots of setup and play inspected.

Known problems and limits
- Matches are short (about one to two minutes) because an unanswered Relic runner wins. The AI waits 20 seconds before its first move to give a new player time. Balance needs Yak's eye.
- Rubbing uses the thumbstick or a touch from the other hand. A true thumb rub needs hand tracking, which is not built yet.
- The opponent is shown as a simple figure. The terrain is scenery only.

## Milestone 0 — Foundation (done)

Gate: *empty scene runs in simulator; simulation passes replay tests.* Both pass.

Done
- Godot 4.3 project in `vr/`, OpenXR enabled, Compatibility renderer (the cheapest path for a Quest-class headset).
- Headset rig with a built-in **desktop simulator** that takes over when no headset is found. Smooth walk, snap or smooth turn, teleport, vignette, seated offset and handedness are settings.
- One `Hand` class for both devices: grab, release with throw velocity, two-button laser, touch, haptics.
- **Simulation core** (`sim/`), ported from the 2D engine: seeded RNG identical to 2D bit for bit, pulses, same-count resources, escalation, pay in pieces, throw, spawn at any time, per-creature tether, flyers with altitude, Relics, +1 cost after a defeat, AI opponent, input log and exact replays.
- Creature data: one folder per creature with `creature.json` (11 creatures: the 7 launch creatures and 4 from the 2D roster).
- Placeholder generator: every creature is built from simple shapes with idle, walk, attack, hurt, fly and death motion.
- Drop-in check script: data file, triangle budget, texture size, scale, missing animations and attachment points, all reported in plain words, with placeholder fallback.
- Tests: 43 checks, all passing (`tests/run_tests.gd`).

Checked by
- `godot --headless -s tests/run_tests.gd` → 43 passed, 0 failed.
- AI-versus-AI matches replayed from their saved logs match at every checkpoint and end in the identical state.
- The scene was run in the simulator under a virtual display and a screenshot inspected.

Known problems and limits
- No real headset has been used. OpenXR start-up is coded but untested on hardware.
- Creature brains are first-pass ports. The 2D game's quirks, mounts, builders, fortifications and the other 2D species are not ported yet.
- Terrain does not block movement yet (the 2D obstacles are not ported).

## VR walkthrough (playing it as a headset player)
- New bot `tools/vr_walkthrough.gd` (`--scene=match --vr_walkthrough --test_both [--shots=DIR]`): headset field of view, arm-reach checks from the shoulders, text size in headset pixels, aim wobble, screenshots per step.
- Fixed from it: table raised 12 cm and pulled closer (back-row buttons were out of reach); coin's second line and hand hints larger; hand hints no longer repeat the same text on both hands; map closer and smaller; the aim marker is steadied so hand shake at long range doesn't throw the token off.
- Still open: far-end creatures are small from the main stand (use the spyglass or a nearer stand); the far half of the map needs the laser rather than a touch.
- Coin markers: a small coin in the horde's colour (gold / red, grey for wild ones) floats and bobs over each creature, like the seal token in the 2D game. It never gets smaller than about a degree across, so far creatures stay easy to spot. A rider shares its mount's coin. Toggle: wrist menu → Coin markers.

## Easier throwing, waking and moving (PlayAssist)
- Trigger sends a held token to the ring (a dotted arc shows the flight); letting go of grip never throws, it puts the token back.
- Stick nudges the landing ring; the ring snaps to useful spots (front of your horde, the middle line, beside enemies and your own creatures); stick click or a nudge places freely; wrist menu: Aim snapping.
- Quick-draw: hand in the pouch, A pays the token under your fingers, hold the trigger to draw it, point and let go of the trigger to send.
- A / X with an empty hand wakes the last token placed; hold A and flick to pick another; pays first if it can.
- Laser magnet: ready tokens catch the laser from 12° off, with a lock-on buzz.
- Wake on landing (was Auto-wake).
- Big fields: off-hand stick forward + point = arc to a stand, let go to jump; flick left/right = next stand along. Free walking is off there.
- Comfort: fade in from black and a buzz on every teleport; turning snap 30° / 45° / smooth; wrist menu: Teleport fade.
- New bot `tools/assist_test.gd` (`--assist_test --test_both --scale_idx=4`) checks all of it.

## Token readability
- New bot `tools/token_look.gd` (`--token_look --test_both --scale_idx=4 --shots=DIR`): pictures at headset sharpness (20 px/°) and text heights.
- Your hand turns see-through while it holds a token (your fingers were covering the name); the coin sits a little higher.
- Tokens on the table turn to face you and tip up like coins on a stand (they lay at a fixed angle, names sideways).
- Look straight at a token on the table or brace: its full card pops up, so you can read it without reaching.

## New hands
- The hands are now sculpted, rigged hands (the CC0 low-poly hands from Godot XR Tools, 642 vertices each, in `presentation/hands/`), replacing the hands built from spheres and capsules.
- Clean white, lit by their own soft light with a pale rim, fading out just before the wrist: no stump, no forearm.
- Fingers bend joint by joint between the toolkit's relaxed and fist poses: grip closes the middle, ring and little fingers and the thumb; the trigger curls the index finger (grip alone points).
- The hand's directions are worked out from its bones, so the left and right hands cannot come out mirrored; same palm-centred frame as before, so the headset alignment is unchanged. The index fingertip follows the real fingertip bone for pressing buttons and rubbing jewels.
- See-through while holding a token, as before. `--hand_model=shapes` brings back the old hands.
- New tool `tools/hand_look.gd` (`--scene=match --hand_look --shots=DIR`): close-ups of open, fist, pointing, palm and side views.
