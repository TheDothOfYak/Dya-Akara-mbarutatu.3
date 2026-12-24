© 2026 Isaac Flake. All Rights Reserved.

# One skin over every creature

The creatures are built out of parts in `rpg/js/creatures2.js` and `rpg/js/esik_*.js`, and those parts are what move. For the full game
their parts are melted together into a single skin. Everything here is made from the game's own shapes; nothing is downloaded.

1. `NODE_PATH=$(npm root -g) node tools/beasts/extract.js <raw folder> [builder …]` writes the parts out.
2. `python tools/beasts/fuse.py <raw folder> rpg/assets/beasts [builder …]` melts them, works out which part carries which bit of skin,
   and packs `beasts.bin` with the fur, hide, scale, rind, feather and stone surfaces. Naming builders redoes only those.

The game puts the skins on in `rpg/js/beasts.js`. If a creature's parts change, run both steps again for it; until then it is simply
drawn from its parts, as in the light version.
