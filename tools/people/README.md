© 2026 Isaac Flake. All Rights Reserved.

# How the full game's people are made

1. Free sources, all CC0: the MakeHuman base body, shape controls and weights (`makehumancommunity/mpfb2`, `src/mpfb/data`),
   MakeHuman's own asset packs (`makehuman_system_assets`, `shirts01`, `pants01`, `shoes01`), and three Poly Haven surfaces
   (`rough_linen`, `brown_leather`, `poly_wool_herringbone`).
2. `build.py <assets> <out> <man|woman|old|child|kalo>` shapes a body, lays it on the game's own skeleton, hangs the tunic on it
   with Blender's cloth simulation, and writes `<name>.glb`.
3. `skin.py <assets> <out> <cloth surfaces>` paints the acorn-grained skin, the markings and the cloth, leather and eyes.
4. `aagac.py <out>` makes the acorn cap, scale by scale.

The game puts them on in `rpg/js/people.js`. Needs Python with `bpy`, `numpy`, `scipy` and `pillow`.
