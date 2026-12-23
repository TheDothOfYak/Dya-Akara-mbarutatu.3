© 2026 Isaac Flake. All Rights Reserved.

# How the real trees, plants and clouds are made

Everything in `rpg/assets/foliage/` comes out of these scripts. They run Blender without its window
(`pip install bpy scipy pillow`). `W` is any empty working folder.

1. `python -I fetch.py W/ph 1k tree_small_02 island_tree_02 fir_sapling grass_medium_01 grass_medium_02 celandine_01 dandelion_01 flower_heliophila fern_02`
   downloads scanned plants from Poly Haven (CC0, public domain).
2. `cards.py W <job>` photographs single branches and tufts of them as cut-out pictures.
3. `atlas.py W` packs those into `leaves.webp` and `ground.webp`.
4. `trees.py W` grows four broadleaf trees and four firs, each near and mid, into `trees.glb`, and photographs each for the far distance.
5. `far.py W` packs those photographs into `far.webp`.
6. `clouds.py out.webp` works out four clouds. (No download: it is all arithmetic. About five minutes.)

`rpg/js/foliage.js` puts them in the game. The same `trees.glb` and pictures can be used in the VR game.
