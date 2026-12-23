# © 2026 Isaac Flake. All Rights Reserved.
"""Clouds, worked out as real clouds are lit: a block of drifting vapour, the sun coming down through it.
   python clouds.py out.webp      (needs numpy, scipy, pillow)"""
import sys, numpy as np
from scipy.ndimage import zoom
from PIL import Image
NX, NY, NZ = 512, 256, 128
def noise(rng, f, shape):
    g = rng.random([max(2, int(s / 512 * f)) + 3 for s in shape])
    z = zoom(g, [(s + 8) / (n - 1) for s, n in zip(shape, g.shape)], order=3, mode='grid-wrap', grid_mode=False)
    return z[:shape[0], :shape[1], :shape[2]]
cells = []
for seed in range(4):
    rng = np.random.default_rng(seed + 5)
    X, Y, Z = np.meshgrid(np.linspace(-1, 1, NX), np.linspace(0, 1, NY), np.linspace(-1, 1, NZ), indexing='ij')
    body = np.full(X.shape, -9.0)
    for k in range(26):                                   # billows heaped on a flat floor, highest in the middle
        cx = rng.normal(0, 0.36); cx = np.clip(cx, -0.68, 0.68); r = (0.10 + 0.2 * rng.random()) * (1.15 - abs(cx)); cy = 0.16 + rng.random() * 0.42 * (1 - abs(cx) / 0.75) ** 1.0; cz = rng.normal(0, 0.25)
        body = np.maximum(body, 1 - np.sqrt(((X - cx) / (r * 1.25)) ** 2 + ((Y - cy) * 0.55 / (r * 0.8)) ** 2 + ((Z - cz) / (r * 2)) ** 2))
    n = sum(noise(rng, f, X.shape) * a for f, a in ((10, .5), (22, .28), (48, .15), (100, .09))) / 1.02
    b2 = sum(np.abs(noise(rng, f, X.shape) - .5) * a for f, a in ((26, 1.1), (60, .7)))
    d = body * 0.85 + (n - 0.5) * 2.1 - b2 * 0.5 + 0.12
    d -= np.clip((0.17 - Y) / 0.08, 0, 1) * 1.5                 # the flat floor
    edge = np.minimum(np.clip((1 - np.abs(X)) / 0.15, 0, 1), np.clip((1 - Y) / 0.12, 0, 1))
    d = np.clip(d * 3, 0, 1) * edge
    # sun from above, a little left and toward us
    T = np.zeros_like(d); acc = np.zeros((NX, NZ))
    for y in range(NY - 1, -1, -1):
        acc = np.roll(np.roll(acc, 1, 0), 0, 1) * 0.985 + d[:, y] * 0.075; T[:, y] = acc
    light = 0.72 * np.exp(-T * 1.0) + 0.28 * np.exp(-T * 0.18)
    out = np.zeros((NX, NY)); tr = np.ones((NX, NY))
    for z in range(NZ - 1, -1, -1):
        a = 1 - np.exp(-d[:, :, z] * 0.16); out += tr * a * light[:, :, z]; tr *= 1 - a
    al = 1 - tr; col = np.where(al > 1e-3, out / np.maximum(al, 1e-3), 0.8)
    col = 0.42 + 0.62 * np.clip(col, 0, 1) ** 0.8
    cells.append((np.clip(col, 0, 1).T[::-1], al.T[::-1])); print(seed, al.max(), col.min(), col.max())
W = np.zeros((NY * 2, NX * 2, 4))
for i, (c, a) in enumerate(cells):
    y, x = (i // 2) * NY, (i % 2) * NX
    s = np.stack([c * 0.97 + 0.02, c * 0.98 + 0.015, c * 0.97 + 0.03], -1)
    W[y:y + NY, x:x + NX, :3] = np.clip(s, 0, 1); W[y:y + NY, x:x + NX, 3] = np.clip(a, 0, 1)
im = Image.fromarray((W * 255).astype('uint8')); im.save(sys.argv[1], quality=88, exact=True)
b = Image.new('RGBA', im.size, (60, 100, 170, 255)); b.alpha_composite(im); b.convert('RGB').save(sys.argv[1] + '.look.png')
