# © 2026 Isaac Flake. All Rights Reserved.
"""Paints the Eikar: acorn-grained skin (one neutral picture, tinted per person by the game), its relief, and the markings
under the eyes, down the face, crossing at the back of the neck, with each person's own broken pieces on the arms.

  python skin.py <asset folder> <out folder>        (after build.py has made every body)"""
import sys, glob
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt

ASSETS, OUT = sys.argv[1:3]
N = 2048
Image.MAX_IMAGE_PIXELS = None


def spread(img, mask, keep=24):
    """carry the paint past the edges of each piece of the pattern, so no seam shows"""
    d, (i, j) = distance_transform_edt(~mask, return_indices=True); return img[i, j]


def raster(uv, faces, fuv, P, n):
    """where on the body every dot of the picture lies"""
    pos = np.zeros((n, n, 3), np.float32); ok = np.zeros((n, n), bool)
    T = np.stack([uv[:, 0] * n, (1 - uv[:, 1]) * n], 1)
    for f, u in zip(faces, fuv):
        for tri in ((0, 1, 2), (0, 2, 3)):
            a, b, c = (T[u[k]] for k in tri); lo = np.floor(np.min([a, b, c], 0)).astype(int) - 1; hi = np.ceil(np.max([a, b, c], 0)).astype(int) + 1
            lo = np.maximum(lo, 0); hi = np.minimum(hi, n - 1); X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); D = (b[1]-c[1])*(a[0]-c[0]) + (c[0]-b[0])*(a[1]-c[1])
            if abs(D) < 1e-9 or not X.size: continue
            x, y = X + .5, Y + .5; w0 = ((b[1]-c[1])*(x-c[0]) + (c[0]-b[0])*(y-c[1])) / D; w1 = ((c[1]-a[1])*(x-c[0]) + (a[0]-c[0])*(y-c[1])) / D; w2 = 1 - w0 - w1
            m = (w0 >= -.02) & (w1 >= -.02) & (w2 >= -.02)
            q = w0[..., None] * P[f[tri[0]]] + w1[..., None] * P[f[tri[1]]] + w2[..., None] * P[f[tri[2]]]
            pos[Y[m], X[m]] = q[m]; ok[Y[m], X[m]] = True
    return pos, ok


def noise(p, seed):
    """soft lumpy noise through space"""
    r = np.random.default_rng(seed); g = r.random((32, 32, 32)).astype(np.float32); q = np.mod(p, 31); i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): out = out + g[(i[..., 0] + dx) % 32, (i[..., 1] + dy) % 32, (i[..., 2] + dz) % 32] * np.abs(1 - dx - f[..., 0]) * np.abs(1 - dy - f[..., 1]) * np.abs(1 - dz - f[..., 2])
    return out


D = np.load(f'{ASSETS}/man.npz'); V, uv, faces, fuv, G, bones = D['V'], D['vt'], D['faces'], D['fuv'], D['G'], D['bones'].reshape(-1, 4, 4).transpose(0, 2, 1)
pos, ok = raster(uv, faces, fuv, V, N)
print('painted', ok.mean().round(3))

# ---------------- the skin: a real one, taken down to its light and dark, with an acorn's grain ----------------
src = glob.glob(f'{ASSETS}/*/skins/young_caucasian_male2/*.png')[0]
im = np.asarray(Image.open(src).convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32) / 255; lin = im ** 2.2
m = lin[ok].mean(0); rel = lin / m; lum = rel.mean(-1); rel = rel * .55 + lum[..., None] * .45
rel = np.clip(rel, .12, 1.8)
# along the limb: up and down on head and trunk, along the arm on the arms
arm = G[:, [3, 4, 5, 6, 7, 8, 9, 10]].sum(1)
apos, _ = raster(uv, faces, fuv, np.stack([arm, V[:, 0], V[:, 1]], 1), N); isarm = apos[..., 0] > .5
Q = pos.copy(); sh = np.sign(pos[..., 0]); R = bones[3][:3, :3]                                         # turn the arms to hang, so one grain runs true on all
q = (np.abs(pos) * [1, 0, 0] + pos * [0, 1, 1] - [.177, 1.105, 0]); ang = np.arctan2(-bones[7][:3, :3][1, 1] * 0 + 1, 1) * 0 + .72
c, s = np.cos(ang), np.sin(ang); Q[isarm] = np.stack([q[..., 0] * s + q[..., 1] * c, -(q[..., 0] * c - q[..., 1] * s), q[..., 2]], -1)[isarm]
grain = noise(Q * [330, 14, 330], 3) * .55 + noise(Q * [720, 30, 720], 5) * .45                          # fine streaks, as on an acorn's shell
broad = noise(Q * [70, 5, 70], 9); pores = noise(Q * [900, 900, 900], 11)
face = np.exp(-(((pos - (D['eyeR'] + D['eyeL']) / 2 - [0, -.03, 0]) / [.055, .075, .06]) ** 2).sum(-1))
k = 1 - .45 * face                                                                                      # quieter on the face
col = rel * (1 + (grain - .5) * .42 * k + (broad - .5) * .3 * k + (pores - .5) * .08)[..., None]
col *= 1 + (broad - .5)[..., None] * np.array([.10, 0, -.10])
col = np.clip(col * .55, 0, 1); hgt = lum * .5 * .9 + (grain - .5) * .55 * k + (pores - .5) * .22
srgb = spread(col, ok) ** (1 / 2.2)
Image.fromarray((srgb * 255).astype(np.uint8)).save(f'{OUT}/skin.webp', quality=88, method=6)
h = spread(hgt[..., None], ok)[..., 0]; h = gaussian_filter(h, .7); gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
n = np.stack([-gx * 2.0, gy * 2.0, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(f'{OUT}/skin_n.webp', quality=90, method=6)

# ---------------- the markings ----------------
used = np.unique(faces); KD = cKDTree(V[used])
eR, eL = D['eyeR'], D['eyeL']; ex = abs(eL[0]); r = ex / .044; ey, ez = eL[1], eL[2]
hd = G[:, 2] + G[:, 1] > .5
def catmull(P, n):
    P = np.array(P, float); P = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c_, d = P[i - 1:i + 3]; out.append(.5 * (2 * b + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3))
    return np.array(out + [P[-2]])
# points of the body, thick enough to snap a line to
okp = pos[ok]; samp = okp[::7]; KS = cKDTree(samp)
fr = samp[(samp[:, 2] > ez - .09) & (samp[:, 1] > 1.15)]; KF = cKDTree(fr[:, :2])
def onface(x, y):
    d, i = KF.query([x, y], k=24); c_ = fr[i[d < d.min() + .006]]; return c_[np.argmax(c_[:, 2])]
strokes = []                                                                                             # (points, half width along it)
def stroke(P, w): P = np.array(P); strokes.append((P, w(np.linspace(0, 1, len(P)))))
chin = V[used][(np.abs(V[used][:, 0]) < .008) & (V[used][:, 2] > ez - .01) & (V[used][:, 1] < ey - .05)]
W = .0033
for s_ in (-1, 1):
    front = [(0, .016), (.010, -.004), (.025, -.036), (.046, -.056), (.070, -.054)]
    F = [onface(s_ * x * r, ey + y * r) for x, y in front]
    # then down the side of the face, in front of the ear, under the jaw and round to the back of the neck
    side = [(1.75 * ex + .012, -.040, -.05), (1.75 * ex + .014, -.062, -.062), (1.6 * ex + .012, -.088, -.075), (1.55 * ex, -.115, -.1), (ex * 1.2, -.135, -.14), (.006, -.150, -.16), (-.022, -.162, -.16)]
    Sd = [np.array([s_ * x, ey + y, ez + z]) for x, y, z in side]
    P = catmull(F + Sd, 26); _, i = KS.query(P); P = samp[i]; P = np.stack([gaussian_filter(P[:, a], 2.5, mode='nearest') for a in range(3)], 1)
    stroke(P, lambda f: W * np.interp(f, [0, .06, .3, .5, 1], [.35, .9, 1.15, 1, .85]))
base = list(strokes)
def paint(strokes, n=1024):
    p2 = pos[::N // n, ::N // n]; o2 = ok[::N // n, ::N // n]; pts = np.concatenate([a for a, _ in strokes]); ws = np.concatenate([b for _, b in strokes])
    q = p2[o2]; d, i = cKDTree(pts).query(q, k=4, distance_upper_bound=.02); i = np.minimum(i, len(ws) - 1); dd = (d - ws[i]).min(1); wob = (noise(q * 260, 21) - .5) * .0011
    mk = np.zeros((n, n), np.float32); mk[o2] = np.clip(.5 - (dd + wob) / .0011, 0, 1); return spread(mk[..., None], o2)[..., 0]
sheets = []
for var in range(4):
    rnd = np.random.default_rng(100 + var); strokes = list(base)
    for s_, b0 in ((-1, 3), (1, 7)):
        A = bones[b0][:3, 3]; E = bones[b0 + 1][:3, 3]; Hn = bones[b0 + 3][:3, 3]
        for a, b, cnt, t0, t1 in ((A, E, 4, .25, .85), (E, Hn, 3, .1, .5)):
            d = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); up = np.array([0, 1., 0]); u = up - d * (up @ d); u /= np.linalg.norm(u); w = np.cross(d, u)
            for j in range(cnt):
                th, h0 = rnd.uniform(-1.3, 1.3), L * (t0 + (t1 - t0) * (j + rnd.random() * .7) / cnt); kind = rnd.integers(5); sz = rnd.uniform(.7, 1.3); sg = rnd.choice([-1, 1])
                def on(pts):
                    P = catmull(pts, 14); X = a + d * (h0 + P[:, 1:2] * sz) + (u * np.cos(th + P[:, :1] * sz * sg) + w * np.sin(th + P[:, :1] * sz * sg)) * .055; _, i = KS.query(X); X = samp[i]; return np.stack([gaussian_filter(X[:, q], 1.5, mode='nearest') for q in range(3)], 1)
                tp = lambda f: W * .95 * np.sin(np.pi * (.12 + .76 * f)) + .0004
                if kind == 0: stroke(on([(0, 0), (.35, .02), (.75, .035)]), tp)
                elif kind == 1: stroke(on([(0, 0), (.5, .012), (.65, .035), (.3, .05)]), tp)
                elif kind == 2: [stroke(on([(0, 0), (.25 * q, .02), (.55 * q, .036)]), tp) for q in (-1, 1)]
                elif kind == 3: stroke(on([(0, 0), (0, .02), (0, .034)]), tp); [stroke(on([(0, .034), (.2 * q, .045), (.35 * q, .06)]), tp) for q in (-1, 1)]
                else: [stroke(on([(.28 * q, .012 * q), (.28 * q + .06, .012 * q + .003), (.28 * q + .1, .012 * q + .005)]), lambda f: f * 0 + W * .9) for q in range(3)]
    sheets.append(paint(strokes))
Image.fromarray((np.stack(sheets[:3], -1) * 255).astype(np.uint8)).save(f'{OUT}/marks.webp', quality=86, method=6)

# ---------------- cloth, leather and bark, made neutral so the game can dye them ----------------
def neutral(a, n_, name, n=512, k=.62, crop=1.0):
    im = Image.open(a).convert('RGB'); w = int(im.width * crop); im = im.crop((0, 0, w, w)).resize((n, n), Image.LANCZOS); x = (np.asarray(im).astype(np.float32) / 255) ** 2.2
    x = x / x.mean((0, 1)); x = x * .5 + x.mean(-1, keepdims=True) * .5; Image.fromarray((np.clip(x * k, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=84, method=6)
    im = Image.open(n_).convert('RGB').crop((0, 0, w, w)).resize((n, n), Image.LANCZOS); im.save(f'{OUT}/{name}_n.webp', quality=86, method=6)
if len(sys.argv) > 3:
    C = sys.argv[3]; neutral(f'{C}/rough_linen_a.jpg', f'{C}/rough_linen_n.jpg', 'linen'); neutral(f'{C}/brown_leather_a.jpg', f'{C}/brown_leather_n.jpg', 'leather', k=.5); neutral(f'{C}/poly_wool_herringbone_a.jpg', f'{C}/poly_wool_herringbone_n.jpg', 'wool')
    e = Image.open(glob.glob(f'{ASSETS}/*/eyes/materials/brown_eye.png')[0]).convert('RGB').resize((512, 512), Image.LANCZOS); e.save(f'{OUT}/eye.webp', quality=90, method=6)
    for part, pat in (('lashes', 'eyelashes/eyelashes02/*.png'), ('brows', 'eyebrows/eyebrow001/*.png')):
        q = glob.glob(f'{ASSETS}/makehuman_system_assets/{pat}'); im = Image.open(q[0]).convert('RGBA').resize((512, 512), Image.LANCZOS); im.save(f'{OUT}/{part}.webp', quality=88, method=6)
