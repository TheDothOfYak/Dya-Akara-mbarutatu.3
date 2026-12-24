# © 2026 Isaac Flake. All Rights Reserved.
"""The pictures on the walls: six views of the game's own lands, gone over with a brush.
   python paintings.py out.jpg view1.png … view6.png   -> a sheet, 3 across and 2 down, each 4:3"""
import sys
import numpy as np
from PIL import Image, ImageEnhance
W, H = 512, 384

def blur(a, r):
    a = np.pad(a, ((r, r + 1), (r, r + 1), (0, 0)), mode='edge').cumsum(0).cumsum(1); n = 2 * r + 1
    a = np.pad(a, ((1, 0), (1, 0), (0, 0))); return (a[n:, n:] - a[:-n, n:] - a[n:, :-n] + a[:-n, :-n])[:H, :W] / n / n

def brush(im, r):   # Kuwahara: every dab takes the colour of whichever side of it is calmest
    a = np.asarray(im, float) / 255; m = blur(a, r // 2); v = (blur(a * a, r // 2) - m * m).sum(2); best = np.full((H, W), 9.0); out = a.copy(); q = r // 2 + 1
    for dy, dx in [(-q, -q), (-q, q), (q, -q), (q, q), (0, -q), (0, q), (-q, 0), (q, 0)]:
        ys = np.clip(np.arange(H) + dy, 0, H - 1); xs = np.clip(np.arange(W) + dx, 0, W - 1); vv = v[ys][:, xs]; k = vv < best; best[k] = vv[k]; out[k] = m[ys][:, xs][k]
    return Image.fromarray((out.clip(0, 1) * 255).astype('uint8'))

sheet = Image.new('RGB', (W * 3, H * 2)); rng = np.random.default_rng(7)
for i, f in enumerate(sys.argv[2:8]):
    im = Image.open(f).convert('RGB'); w, h = im.size; cw = int(h * 4 / 3); im = im.crop(((w - cw) // 2, 0, (w + cw) // 2, h)).resize((W, H), Image.LANCZOS)
    a = np.asarray(im, float); k = min(2.0, 118 / max(a.mean(), 1)); im = Image.fromarray((255 * (a / 255) ** (1 / max(1, k ** 0.8))).clip(0, 255).astype('uint8'))
    for r in (6, 4): im = brush(im, r)
    im = ImageEnhance.Color(im).enhance(1.15); a = np.asarray(im, float); n = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype('uint8')).resize((W, H)), float) / 255 - 0.5
    weave = (np.indices((H, W)).sum(0) % 2 - 0.5) * 5; a = (a * [1.03, 0.99, 0.88] + (weave + n * 9)[..., None]).clip(0, 255); sheet.paste(Image.fromarray(a.astype('uint8')), (i % 3 * W, i // 3 * H))
sheet.save(sys.argv[1], quality=88)
