# QUESTIONS for Yak

Where a rule was not written down, the plainest option was chosen so the build could keep moving. Each choice is listed here so Yak can confirm or change it. Nothing here is lore.

## Open items from the brief (logged, not decided)

1. **In-VR friend invites.** Proposed: a minimal wrist menu with a friend list and an invite button.
2. **Ocean creatures.** Are PUkuk and the other ocean creatures tokens at launch? They have no data folders yet.
3. **Dearcineon names** for working terms: pouch, desk, trays, table, hooks, browse panel, sandbox.
4. **Supply-stall prices** for weapons, food, armor and potions.
5. **Special-hunt loss rules.** What can be lost beyond food and new materials?

## Choices made in Milestone 0

6. **Which creatures are in the first build.** The seven launch creatures (Su Naga, Sru Vorn, Lutut, Hvaleia, Ular Naga, Tonguatjis, Kuni Byrd) plus four from the 2D roster so a match can be won by carrying the Relic: Sword Eikar, Spear Eikar, Archer Eikar and Wild Punk. Should the rest of the 2D roster come across, and in what order?
7. **Who carries the Relic.** Only sentient units (the Eikar) go for the Relic. The 2D code also let the Su Naga carry it, but its written rule says it "never takes the Relic itself", so the written rule was followed.
8. **Ring votes when only one player votes chaos.** A dial is chaos only when both players leave that ring at the bottom. If one player sets a value, that value is used. If both set values, the middle is used (as in 2D).
9. **Scale ring steps.** Five steps: Tabletop (1.6 m wide), Large table, Person-sized (16 m), Courtyard, Life-size (160 m). With two votes the middle step wins, rounding toward the smaller.
10. **Tether numbers.** Each creature has a tolerance past the ground edge before it dissolves (walkers 80 to 160 units, flyers 380 to 420). These are first guesses in each `creature.json`.
11. **Throw reach numbers.** Each creature has a reach from its horde (600 to 760 units of the 1600-unit field). First guesses, in each `creature.json`.
12. **Picking a thrown coin back up.** A thrown, unspawned coin can be walked out to and picked up again. Resources already rubbed into it stay on it.
13. **Unpaying.** Resources rubbed into a token cannot be taken back out.
14. **Nagas' first head.** "Near-invincible" is modelled as: once a Naga is down to its last head, it takes 40% damage.

## Choices made in Milestone 1

15. **Rubbing with a controller.** While holding a token, flick the thumbstick toward a resource (up Fti, right Su, down Eldi, left Ular), or touch the coin with your other hand to pay the next jewel you can afford. Is that close enough to "rub your thumb over the jewel" until hand tracking exists?
16. **Rummaging by feel.** With a hand in the pouch, the thumbstick moves your fingers from token to token, and each gives a tick that is stronger for bigger creatures. Grip pulls it out. Should other things be felt too (rarity, element)?
17. **Pulling all tokens out.** Pressing B with a hand in the pouch tips every token onto your table.
18. **A token let go of in mid-air** (not thrown, not over the table) drops back into the pouch so it cannot be lost.
19. **The table** appears in every match, not only big ones, so there is always somewhere to set tokens down.
20. **Scale ring default.** With the scale ring at the bottom the match is Tabletop.
21. **Throw reach on big fields.** A real throw of about 4 m counts as the creature's full reach; the coin is carried the rest of the way.
22. **AI first move.** The AI opponent waits 20 seconds before its first move in a casual match.
23. **Match length.** Relic runs end AI matches in one to two minutes. Is that the intended pace, or should Relic carriers be slower or hordes further apart?

## Choices made in Milestone 2

24. **Starting collection.** A new player gets 32 tokens (a mix of all 11 creatures) and a first pouch of 20. What should a new player really start with?
25. **Search on the browse panel.** With no keyboard, a "Kind" button steps through creature kinds in place of typed search.
26. **Saved pouches.** Three pouches to start. Touching one on its hook puts it on the desk as the open pouch.
27. **Display cases.** Eight cases up the stair, one token each.
28. **True size.** Life-size is 0.1 m per simulation unit, so the largest creatures (Skaar) are about 7.6 m across.

## Choices made in Milestone 3

29. **NPC names.** Generated with the 2D game's Dearcineon name generator, one town seed per player. Should the 100 Dya'kukull instead be the exact same named people in every player's town?
30. **All dialogue lines** in `data/dialogue.json` are Proposed placeholders for Yak to replace. Personal lines per NPC are not written.
31. **Personalities** are working labels (quiet, cheerful, boastful, busy, gambler, wary) used only to pick a greeting.
32. **Who wagers.** Gamblers always; others about 45% of the time. About 15% of townspeople do not play at all.
33. **What an NPC stakes.** The token of theirs closest in rarity to yours.
34. **Casual rewards.** Win 30 XP and 25 gold, loss 10 XP and 5 gold (in `data/stalls.json`). What are the real numbers?
35. **Supply prices and guide fee** (40 gold) are placeholders in `data/stalls.json`.
36. **Your listing price** defaults to the 2D baseline value for the rarity. There is no price slider yet.
37. **Length of a day.** 24 minutes of play.

## Choices made in Milestone 4

38. **Which Okid a craft uses.** Okid of the same rarity as the token (Buri token, Buri Okid).
39. **Starter piece.** A new game gives one found piece and enough materials to craft it.
40. **Two pieces from one creature.** Each piece taken leaves the creature slightly changed (1 less health, a little more experience), so no two tokens ever match.
41. **Story wording.** The background is plain facts for now: the creature, the habitat near Sri'Ciakala, and how the piece was taken. Yak may want different wording.

## Choices made in Milestone 5

42. **Population size.** Three individuals of each launch creature plus three Wild Punks (24). How many should the wilds hold?
43. **Yielding.** A creature at a quarter health stops fighting, and a piece can then be cut while it lives (recorded as "spared").
44. **Creature size in the wilds.** 0.06 m per size unit, so a Skaar creature is about 4.6 m across. The token hologram's true size uses 0.1 m. Which is right?
45. **Weapon and creature damage numbers** are placeholders in `sim/hunt_rules.gd`.
46. **Sleeping** passes one day in the wilds. Creatures live roughly 250 days before being replaced.
47. **Severe defeats and special hunts** cost nothing extra yet (open item 5).
48. **Wild Punk in the wilds.** Included as huntable alongside the launch creatures. Should it be?

## Choices made in Milestone 6

49. **Town codes need a meeting point for internet play.** With no server (to keep costs at zero) the joiner types the host's address and the town code. A tiny rendezvous service would let the code alone be enough. Is a small always-on service acceptable?
50. **Disconnects.** After 10 seconds the remaining player takes the win. The 2D alternative (continue against an AI) is not offered yet.
51. **Network matches are plains terrain** with scale and pulse settings from the two players' ring votes.
52. **Spectators** join with the town code, like players.

## Choices made in the art pass

53. **The sky from Xikia.** Velki is drawn very large with blue ocean and green-brown continents, Leotik small and dark-red, and one small pale Kalo for Xikia, following the 2D sky notes. Sizes, colours and positions are guesses.
54. **How Sri'Ciakala looks.** Round thatched homes on wooden decks, rope bridges, coloured lanterns, striped market awnings, blossom in the trees, a stone castle with red banners. All of this is placeholder styling, not canon.
55. **Time of day.** The town is in golden late afternoon, the tower and workshop at dusk, the wilds in the morning, matches at midday.

## Choices made for the Lutut model

56. **Which Lutut file.** The fourth-pass model (`lutut.glb`, 41k triangles, 17 clips), the same file Torcain's Run uses. Is that the one you mean, or is there a newer one?
57. **Weight on a headset.** Full detail is 41k triangles with five 2048-pixel textures; the budget is about 10k and 1024. Matches draw the 10k copy. May I make 1024-pixel texture copies for VR?
58. **Lutut cost.** Its cost comes from its stats (2D rule) and is usually around 15, about 9 of it Fti, so it takes several minutes of pulses to afford. Is that right for a Lutut?
59. **Lutut size in a match.** Its wingspan is about 3.3 times its body radius, so at Skor size it spans about 90 of the field's 1600 units.

## Choices made in headset feedback round 1

60. **True sizes** for creatures without a size from Yak come from Torcain's Run. Yak's sizes: Eikar about 2 m tall, Lutut about a woolly mammoth (body about 5.5 m), Su Naga about 32 m. Smaller size classes of a kind are smaller in proportion, as in the 2D size classes.
61. **True size changes the rules a little**: a creature's body radius (and so its reach and how close it fights) now follows its real size, not the 2D size class. A Su Naga now strikes from much further away than in 2D.
62. **Podium height**: 7 m at life-size, about 2 m at courtyard scale, none below that.
63. **A handful is three coins.** A handful cannot be thrown; let go of it on the brace, the table or the pouch.
64. **The brace holds five coins.**
65. **Sending a token** (headset): the trigger sends a held token to the aim ring; letting go of grip never throws, it puts the token back. (Before: letting go of grip placed or threw it.) The desktop simulator keeps its look-and-release throw.
66. **Jewel colours** are the 2D resource colours; the "missing" state is the same colour, darkened.

## Choices made porting the 2D mechanics

67. **Stronghold heights** at life-size: walls about 7 m, wall-towers about 11 m, towers about 16 m, the Hut about 5 m (the 2D footprints are kept). Level 2 works are 40% taller.
68. **Flyers and walls**: flyers pass over walls; a flyer struck by a tower may turn and attack it (2D rule).
69. **Projectiles** climb or drop toward the height of their target, so ground archers can hit flyers at altitude, as in 2D.
70. **Makari Swarm** never harms its own side in VR (the 2D tree says "friendlies included", but the 2D engine's damage rule forbids friendly fire; the engine rule was followed).

71. **Free-play pouches**: each side holds the requested core (3 Spear Eikar, an Archer Eikar, a Lútut, a Builder Keilia, a Domestic Punk). The remaining species alternate between the two sides in data order. Pouches may be larger than 25 in free play only.
72. **Free-play resources**: each side starts with 60, and "+10 each" adds 10 of every resource. Both are free-play only; in a normal match the button does not exist and the input is ignored.
73. **Stand heights**: ends use 0.6, 1.3, 1.0 (main), 1.6 and 0.8 times the main stand's height; the long sides use 0.5, 0.9, 1.4 and 2.0, reversed on the far side. Every stand is at least 1.5 m. Stands only appear on big fields (where the podium appears).
74. **Activation ring size**: 1.3 times the creature's body, and at least 25 field units (2.5 m at life size), so it can be hit from the stands.
75. **Laser**: the trigger alone now shows the laser on an empty hand (before, grip and trigger), and letting go of the trigger fires it. Pinching a nearby ring bead takes priority.
76. **Map orientation**: the map behind you puts your horde nearest you, so left and right match the field as you see it when facing it. It is not a true-north copy.
77. **Spyglass zoom steps**: 3°, 5°, 8° (start), 12° and 18° fields of view (about 20× down to 3×).
78. **Hints retire** after 60 button presses; the wrist menu turns them back on.
79. **Hands** are the CC0 low-poly hands from Godot XR Tools (no nails), shaded flat white with a soft rim and faded out at the wrist (Superhot-like), with no forearms. Their relaxed pose is the toolkit's "Grip 5" and the fist is "Grip".
