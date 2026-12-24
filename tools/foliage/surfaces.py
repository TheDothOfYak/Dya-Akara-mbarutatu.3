# © 2026 Isaac Flake. All Rights Reserved.
"""The full game's surfaces, from 2K Poly Haven pictures (CC0).
   python surfaces.py <folder of <asset>/{a,n,o}.jpg> <out>
   <name>_a.webp  colour;  <name>_n.webp  relief: x, y in red and green, and how deep in shade it is (AO) in blue."""
import json, os, sys
import numpy as np
from PIL import Image
SRC = {'land': 'forrest_ground_01', 'dirt': 'forest_ground_04', 'rock': 'rock_face_03', 'stone': 'medieval_blocks_02', 'plaster': 'white_rough_plaster',
       'wood': 'weathered_planks', 'shingle': 'clay_roof_tiles_03', 'cobble': 'cobblestone_floor_08', 'brick': 'medieval_red_brick', 'bark': 'bark_brown_02'}
src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
means = {}
for k, a in SRC.items():
    im = Image.open(f'{src}/{a}/a.jpg').convert('RGB')
    n = np.asarray(Image.open(f'{src}/{a}/n.jpg').convert('RGB')).copy()
    n[..., 2] = np.asarray(Image.open(f'{src}/{a}/o.jpg').convert('L').resize(im.size))
    im.save(f'{out}/{k}_a.webp', quality=80, method=5)
    Image.fromarray(n).save(f'{out}/{k}_n.webp', quality=84, method=5)
    means[k] = [round(float(v), 4) for v in np.asarray(im).reshape(-1, 3).mean(0) / 255]
json.dump(means, open(f'{out}/means.json', 'w'))
