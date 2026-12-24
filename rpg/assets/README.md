© 2026 Isaac Flake. All Rights Reserved.

# Assets for Torcain's Run

## Your own models

Put a `.glb` (or `.gltf`) file in `rpg/assets/models/` and add one entry to `rpg/assets/models.json`. Nothing else needs changing. Remove the entry and the game goes back to the figure it builds itself.

```json
{
  "models": {
    "torcain": {
      "file": "models/torcain.glb",
      "height": 1.4,
      "yaw": 0,
      "hand": "RightHand",
      "anims": { "idle": "Idle", "walk": "Walk", "run": "Run", "attack1": "Slash", "attack3": "Overhead", "roll": "Roll" }
    },
    "foe_rodak": { "file": "models/rodak.glb" }
  },
  "props": [
    { "file": "models/statue.glb", "region": "xilia", "x": 10, "z": 40, "yaw": 90, "height": 3, "solid": true }
  ]
}
```

**Who can be replaced**

| Entry | Who |
| --- | --- |
| `torcain`, `tanoc`, `phorus` | Torcain grown, young Tanoc, Phorus |
| `npc_<look>` | A named townsperson by their look, e.g. `npc_buhkon` (the looks are the keys of `NPC_LOOKS` in `js/npcs.js`) |
| `foe_<type>` | A creature, e.g. `foe_punk`, `foe_rodak`, `foe_kipsu`, `foe_gynge` (the types are the keys of `TYPES` in `js/enemies.js`) |
| `eikar` | Every Eikar who has no entry of their own |

**Settings for a model**

- `file`: the path inside `rpg/assets/`.
- `height`: how tall it stands in the game, in metres. Leave it out and it is made as tall as the figure it replaces.
- `yaw`: degrees to turn it if it faces the wrong way. `y`: metres to lift or lower it.
- `hand`: the name of a bone to put the weapon in. Leave it out and no weapon is drawn.
- `anims`: which of the model's animation clips plays each move. `runSpeed` and `walkSpeed` say how fast (metres a second) the run and walk clips were animated, so feet match the ground; the defaults are 7 and 2.2.

**Moves the game asks for:** `idle`, `walk`, `run`, `jump`, `fall`, `roll`, `attack1`, `attack2`, `attack3` (the heavy blow), `attack4` (a thrust), `attack` (creatures), `hurt`, `talk`, `drink`, `sit`.

You don't need all of them. Clips whose names already say what they are (Idle, Walking, Run, Jump, Attack, Roll) are found without being listed. A move with no clip uses the nearest one: `attack2` falls back to `attack1`, `run` to `walk`, `walk` to `idle`. Attacks and rolls are stretched to the game's own timing, so a blow lands when the game says it does.

**Models with no animations**

- A model with a skeleton but no clips is walked by its bones. This expects Mixamo-style bone names (Hips, Spine, LeftUpLeg, LeftLeg, LeftArm, LeftForeArm, Head).
- A model with no skeleton is moved as one solid piece: it bobs with its stride, leans into a run, squashes when it lands and tips into a blow.

For the best result, give a humanoid model a skeleton and clips. Mixamo (free) will rig an upload and add walk, run, attack and roll animations; export as FBX, convert to `.glb` in Blender with all clips in one file.

**Scenery (`props`)** stands a model on the ground at `x`, `z` in one region (`xilia`, `property`, `aakalay`, `leotik`). `height` sizes it in metres, `solid: false` lets you walk through it.

**Keeping it light:** aim for under about 50,000 triangles and 5 MB a character, with textures of 1024 or 2048 pixels.

## Surfaces (`tex/`)

Photographed materials laid on walls, ground, roofs and bark: `<name>_a.jpg` is the colour and `<name>_n.jpg` the normal map (OpenGL style). `means.json` holds each colour picture's average colour. To change a surface, replace its two files and its line in `means.json`.

All of them are from [Poly Haven](https://polyhaven.com), licence CC0 (public domain):

| File | Poly Haven asset |
| --- | --- |
| `land` | leafy_grass |
| `rock` | rock_face |
| `stone` | medieval_blocks_02 |
| `plaster` | white_rough_plaster |
| `wood` | brown_planks_03 |
| `shingle` | clay_roof_tiles |
| `cobble` | cobblestone_floor_08 |
| `brick` | medieval_red_brick |
| `bark` | jolcham_oak_bark_01 |

## Shapes (`shapes/`)

`rocks.glb` holds nine boulders scanned from real ground, cut down to a few hundred faces each (positions only; the rock surface is laid on by the game). Every plain rock in the game takes one. From Poly Haven, CC0: rock_07, rock_09, rock_moss_set_01, boulder_01.

## Real trees, plants and clouds (`foliage/`)

`trees.glb` (four broadleaf trees, four firs, each at two levels of detail), `leaves.webp` (branches), `ground.webp` (grasses, wildflowers, ferns), `far.webp` (each tree seen from afar) and `clouds.webp`. The scripts that make them, and how to run them, are in `tools/foliage/`. The plants are photographed from Poly Haven scans, CC0: tree_small_02, island_tree_02, fir_sapling, grass_medium_01, grass_medium_02, celandine_01, dandelion_01, flower_heliophila, fern_02.

## The full game's own files

Only the app (and `?full`) loads these. Every source is free to use, CC0 unless it says otherwise.

| Folder | What | From |
| --- | --- | --- |
| `people/` | The Eikar's and Keilia's bodies, skin and clothes | MakeHuman's base body and asset packs, and Poly Haven's `rough_linen`, `brown_leather`, `poly_wool_herringbone`. Made by `tools/people/` |
| `texf/` | Finer land, rock, stone, wood, bark, roof and wall surfaces | Poly Haven: `forrest_ground_01`, `forest_ground_04`, `rock_face_03`, `medieval_blocks_02`, `white_rough_plaster`, `weathered_planks`, `clay_roof_tiles_03`, `cobblestone_floor_08`, `medieval_red_brick`, `bark_brown_02`. Made by `tools/foliage/surfaces.py` |
| `models/props.glb` | Fruit, crates, baskets, barrels and other things on the stalls | Poly Haven: `food_apple_01`, `food_pomegranate_01`, `food_pears_asian_01`, `food_lime_01`, `wooden_crate_01`, `wicker_basket_01`, `wooden_barrels_01`, `wooden_bucket_01`, `dead_tree_trunk`, `tree_stump_01`, `wooden_lantern_01`, `stone_fire_pit`, `wooden_bowl_01`, `jug_01`, `wooden_stool_01`. Packed by `tools/props/pack.py` |
| `beasts/` | One skin over every creature, and its fur, hide, scales, rind, feathers and stone | Made from the game's own creatures by `tools/beasts/` |
| `fonts/` | Cinzel and IM Fell English (both versions of the game) | SIL Open Font License, included beside them |
| `title.webp` | The picture behind the title, in both versions | Taken in the full game |

## More real things (`models/`, the full game)

Scanned from real ones and cut down by `tools/props/pack2.py`. All from [Poly Haven](https://polyhaven.com), licence CC0 (public domain). Thank you to everyone who makes them.

- `house.glb`, furniture: ArmChair_01, GothicBed_01, GothicCabinet_01, GothicCommode_01, Rockingchair_01, WoodenChair_01, WoodenTable_01, calathea_orbifolia_01, chess_set, fancy_picture_frame_02, painted_wooden_bench, planter_pot_clay, potted_plant_01, potted_plant_02, potted_plant_04, round_wooden_table_01, spinning_wheel_01, treasure_chest, vintage_wooden_drawer_01, wicker_basket_02, wine_barrel_01, wooden_bookshelf_worn, wooden_crate_02.
- `more.glb`, more furniture: ClassicConsole_01, ClassicNightstand_01, Lantern_01, WoodenTable_02, WoodenTable_03, bar_chair_round_01, brass_diya_lantern, folding_wooden_stool, gallinera_chair, gallinera_table, gothic_coffee_table, painted_wooden_cabinet, painted_wooden_cabinet_02, painted_wooden_chair_01, painted_wooden_nightstand, painted_wooden_shelves, painted_wooden_sofa, painted_wooden_stool, painted_wooden_table, planter_box_01, planter_box_02, planter_box_03, scandinavian_masonry_heater, side_table_tall_01, small_wooden_table_01, sofa_02, sungka_board, throw_pillows_01, vintage_cabinet_01, wooden_stool_02.
- `things.glb`, what is on it: Ukulele_01, antique_ceramic_vase_01, antique_estoc, book_encyclopedia_set_01, brass_candleholders, brass_goblets, brass_pan_01, brass_pot_01, brass_pot_02, brass_vase_01, brass_vase_02, carrot_cake, carved_wooden_plate, ceramic_pot, ceramic_vase_01, ceramic_vase_02, ceramic_vase_04, croissant, cross_pein_hammer, hand_plane_no4, hatchet, lambis_shell, lemon, magnifying_glass_01, ornate_medieval_dagger, ornate_medieval_mace, ornate_war_hammer, picke_dirty_01, rusted_hacksaw, rusted_spade_01, seadogs_compass, sweet_potato, tea_set_01, trowel_01, vintage_oil_lamp, watering_can_metal_01, wooden_axe, wooden_axe_03, wooden_bowl_02, wooden_broom, wooden_candlestick, wooden_cutting_board, wooden_ladder_02, wooden_spoon, yellow_onion.
- `wild.glb`, plants, stones and logs: anthurium_botany_01, dead_tree_trunk_02, dry_branches_medium_01, fern_02, flower_empodium, flower_gazania, flower_ursinia, nettle_plant, periwinkle_plant, rock_moss_set_02, shrub_02, shrub_03, tree_stump_02, weed_plant_02.
- `lean.glb`: the plants of `wild.glb` again with a tenth of the faces, for further off.

`paintings.jpg` is Isaac's own: six views of this game's lands, gone over with a brush by `tools/props/paintings.py`. They hang on the walls indoors.
