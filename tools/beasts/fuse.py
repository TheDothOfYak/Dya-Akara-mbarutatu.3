# © 2026 Isaac Flake. All Rights Reserved.
"""Melts a beast's separate parts (extract.js) into one skin and packs all of them for the game.
   python fuse.py <raw folder> <out: rpg/assets/beasts> [name …]     needs numpy, scipy, scikit-image, libigl, fast-simplification"""
import sys, os, json, base64, struct, glob
from concurrent.futures import ProcessPoolExecutor
import numpy as np

# beasts whose own shape is already right, or that would lose by it
SKIP = {'buildUff', 'buildTyndael', 'buildXiwKatkan'}   # (the Xiw’Katkan is made of berries, and should look it)
RES = {'buildSuNaga': 200, 'buildUlarNaga': 190, 'buildNekhVorran': 200, 'buildHvaleia': 170, 'buildSruVorn': 170, 'buildKarnen': 200}

def fuse(path):
    import igl, fast_simplification
    from scipy import ndimage
    from scipy.spatial import cKDTree
    from skimage.measure import marching_cubes
    d = json.load(open(path)); arr = lambda s, t: np.frombuffer(base64.b64decode(s), t)
    P = []
    for i, p in enumerate(d['parts']):
        v = arr(p['pos'], np.float32).reshape(-1, 3).astype(np.float64); f = arr(p['idx'], np.uint32).reshape(-1, 3).astype(np.int64); c = arr(p['col'], np.float32).reshape(-1, 3)
        if len(f) == 0: continue
        if p['flip']: f = f[:, ::-1]
        _, first, inv = np.unique(np.round(v, 5), axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[f]; vv = v[first]; cc = c[first]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        if len(f) < 4: continue
        a, b, e = vv[f[:, 0]], vv[f[:, 1]], vv[f[:, 2]]; cr = np.cross(b - a, e - a); area = np.linalg.norm(cr, axis=1).sum() / 2; vol = abs((a * cr).sum() / 6)
        P.append(dict(i=i, v=vv, f=f, c=cc, tint=p['tint'], m=p['m'], thick=6 * vol / max(area, 1e-12), lo=vv.min(0), hi=vv.max(0), type=p['type'], lum=float(np.mean(cc.mean(0)))))
    if not P: return None
    size = max(np.max([p['hi'] for p in P], 0) - np.min([p['lo'] for p in P], 0))
    vols = np.array([p['thick'] for p in P])
    use = [p for p in P if p['thick'] > size * 0.02 and not (p['lum'] < 0.02 and max(p['hi'] - p['lo']) < size * 0.09)]
    if not use: return None
    lo = np.min([p['lo'] for p in use], 0); hi = np.max([p['hi'] for p in use], 0); n = RES.get(d['name'], 140); h = (hi - lo).max() / n; lo = lo - 4 * h; dim = np.ceil((hi + 4 * h - lo) / h).astype(int) + 1
    F = np.full(dim, 9.0, np.float64)
    boxes = []
    for p in sorted(use, key=lambda p: -p['thick']):
        k = np.clip(p['thick'] * (0.2 if d['kind'] == 'kin' else 0.42), 1.2 * h, size * 0.05); pad = k + 3 * h
        a = np.maximum(np.floor((p['lo'] - pad - lo) / h).astype(int), 0); b = np.minimum(np.ceil((p['hi'] + pad - lo) / h).astype(int) + 1, dim)
        gx = np.stack(np.meshgrid(*[np.arange(a[c], b[c]) for c in range(3)], indexing='ij'), -1).reshape(-1, 3) * h + lo
        s = igl.signed_distance(gx, p['v'], p['f'], sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0].reshape(b - a)
        sl = tuple(slice(a[c], b[c]) for c in range(3)); q = F[sl]; t = np.clip(0.5 + 0.5 * (q - s) / k, 0, 1); F[sl] = q * (1 - t) + s * t - k * t * (1 - t) * 0.9
    F = ndimage.gaussian_filter(np.clip(F, -6 * h, 6 * h), 0.6)
    v, f, _, _ = marching_cubes(F, 0.0); f = f[:, ::-1]
    want = 26000 if d['name'] in RES else 9000 if d['kind'] == 'fur' else 16000
    v = v.astype(np.float32)
    if len(f) > want: v, f = fast_simplification.simplify(v, f.astype(np.int32), 1 - want / len(f))
    # normals from the field itself: smoother than the triangles'
    G = np.stack([ndimage.map_coordinates(g, v.T, order=1, mode='nearest') for g in np.gradient(F)], -1); N = G / np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)
    a, b, e = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, e - a) * N[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    v = v * h + lo
    D = np.stack([igl.signed_distance(v.astype(np.float64), p['v'], p['f'], sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0] for p in use], 1)
    soft = np.clip(np.array([p['thick'] for p in use]) * 0.22, h * 0.8, size * 0.03)
    # colour: the nearest part's, its own shading with it, a little melted
    Wc = np.exp(-(D - D.min(1, keepdims=True)) / (h * 0.8)); Wc /= Wc.sum(1, keepdims=True); C = np.zeros_like(v)
    for j, p in enumerate(use): _, ix = cKDTree(p['v']).query(v); C += Wc[:, j:j + 1] * p['c'][ix]
    W = np.exp(-(D - D.min(1, keepdims=True)) / soft); top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1)
    if w.shape[1] < 4: q = 4 - w.shape[1]; w = np.pad(w, ((0, 0), (0, q))); top = np.pad(top, ((0, 0), (0, q)))
    w = w / w.sum(1, keepdims=True); wq = np.floor(w * 255 + 0.5).astype(int); wq[:, 0] += 255 - wq.sum(1)
    mid = (v.max(0) + v.min(0)) / 2; half = (v.max(0) - v.min(0)) / 2; pos = np.zeros((len(v), 4), np.int16); pos[:, :3] = np.round((v - mid) / half * 32767)
    nor = np.zeros((len(v), 4), np.int8); nor[:, :3] = np.round(N * 127); col = np.full((len(v), 4), 255, np.uint8); col[:, :3] = np.round(np.clip(C, 0, 1) ** (1 / 2.2) * 255)
    # how long the fur is: short on thin things (horns, paws, ears) and round the eyes
    if d['kind'] == 'fur':
        far = np.full(len(v), 9.0); ids = {p['i'] for p in use}
        for p in P:
            if p['i'] not in ids and p['thick'] > size * 0.004: far = np.minimum(far, cKDTree(p['v']).query(v)[0])
        L = Wc @ np.clip(np.array([p['thick'] * (0.4 if p['type'] == 'ConeGeometry' or p['lum'] < 0.02 else 1) for p in use]) / (size * 0.13), 0.06, 1); col[:, 3] = np.round(255 * L * np.clip(far / (size * 0.05) - 0.25, 0, 1))
    pad4 = lambda b: b + b'\0' * (-len(b) % 4)
    blob = b''.join(map(pad4, [pos.tobytes(), nor.tobytes(), top.astype(np.uint8).tobytes(), wq.astype(np.uint8).tobytes(), col.tobytes(), f.astype(np.uint32 if len(v) > 65535 else np.uint16).tobytes()]))
    r = lambda a, k=5: [round(float(x), k) for x in a]
    return d['sig'], dict(name=d['name'], kind=d['kind'], verts=len(v), tris=len(f), size=r(half, 6), mid=r(mid, 6), use=[p['i'] for p in use], tint=[r(p['tint']) for p in use], bones=[r(p['m'], 6) for p in use]), blob, f"{d['name']} parts {len(P)} used {len(use)} tris {len(f)}"

def surfaces(out):
    """tileable surfaces: normal x, y and height, one little picture each"""
    from PIL import Image
    from scipy import ndimage
    from scipy.spatial import cKDTree
    R = np.random.default_rng(7); n = 512; yy, xx = np.mgrid[0:n, 0:n] / n
    def noise(fx, fy, o=4):
        t = np.zeros((n, n)); a = 1
        for k in range(o):
            g = R.random((fy << k, fx << k)); g = np.pad(g, 2, mode='wrap'); t += a * ndimage.map_coordinates(g, [yy * (fy << k) + 2, xx * (fx << k) + 2], order=3, mode='nearest'); a *= 0.5
        t -= t.min(); return t / t.max()
    def cells(m, jit, sx=1, sy=1):
        gy, gx = np.mgrid[0:m, 0:m]; p = np.stack([(gx + (gy % 2) * 0.5 + 0.25 + (R.random((m, m)) - 0.5) * jit) / m, (gy + 0.5 + (R.random((m, m)) - 0.5) * jit) / m], -1).reshape(-1, 2) % 1
        q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); dd, ix = cKDTree(q).query(np.stack([xx, yy], -1).reshape(-1, 2), k=2); return (dd * m).reshape(n, n, 2), (ix[:, 0] % (m * m)).reshape(n, n), q[ix[:, 0]].reshape(n, n, 2)
    H = {}
    d, i, _ = cells(18, 0.75); edge = np.clip((d[..., 1] - d[..., 0]) * 2.6, 0, 1); d2, _, _ = cells(46, 0.8); e2 = np.clip((d2[..., 1] - d2[..., 0]) * 2.2, 0, 1)
    H['hide'] = edge ** 0.6 * 0.5 + e2 ** 0.7 * 0.25 + noise(5, 5) * 0.35
    d, i, q = cells(16, 0.25); edge = np.clip((d[..., 1] - d[..., 0]) * 2.2, 0, 1) ** 0.5; H['scales'] = edge * (0.7 + 0.35 * (yy - q[..., 1]) * 16) + R.random(256)[i] * 0.12
    s = noise(64, 6, 3) * 0.6 + noise(110, 9, 2) * 0.4; w = noise(4, 4, 2); s = ndimage.map_coordinates(s, [yy * n, xx * n + (w - 0.5) * 60], order=1, mode='grid-wrap'); H['fur'] = np.clip((s - s.mean()) * 2.4 + 0.5, 0, 1)
    H['rind'] = noise(4, 4, 3) * 0.6 + ndimage.gaussian_filter(R.random((n, n)), 2.2, mode='wrap') * 1.6
    rows = 9; h = np.zeros((n, n))
    for r in range(rows * 2 + 2, -3, -1):
        cx = (xx * rows + (r % 2) * 0.5) % 1 - 0.5; v = yy * rows * 2 - r; inside = (v > -0.2) & (v < 2.4 - 3.2 * cx * cx * 2); quill = np.exp(-(cx / 0.035) ** 2) * 0.25; barb = 0.12 * np.sin((abs(cx) * 2 + v * 0.9) * 40); h = np.where(inside, 0.35 + v * 0.24 + quill + barb - abs(cx) * 0.3, h)
    H['feathers'] = h
    r = noise(4, 4, 6); d, _, _ = cells(7, 0.9); H['crag'] = (1 - abs(r * 2 - 1)) * 0.6 + np.clip((d[..., 1] - d[..., 0]) * 1.6, 0, 1) * 0.35 + noise(24, 24, 3) * 0.25
    for k, h in H.items():
        lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / (hi - lo), 0, 1); g = ndimage.gaussian_filter(h, 0.8, mode='wrap'); gx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * 3; gy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * 3; m = np.sqrt(gx ** 2 + gy ** 2 + 1)
        Image.fromarray((np.stack([0.5 - gx / m / 2, 0.5 - gy / m / 2, h], -1) * 255).astype(np.uint8)).save(os.path.join(out, k + '.webp'), quality=88)

if __name__ == '__main__':
    raw, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]; os.makedirs(out, exist_ok=True); surfaces(out)
    if only and os.path.exists(os.path.join(out, 'beasts.bin')):   # keep the others as they are
        o = open(os.path.join(out, 'beasts.bin'), 'rb').read(); n = struct.unpack('<I', o[:4])[0]; old = json.loads(o[4:4 + n]); o = o[(4 + n + 3) & ~3:]; ends = sorted([h['at'] for h in old.values()] + [len(o)])
    else: old = {}
    paths = [p for p in sorted(glob.glob(os.path.join(raw, '*.json'))) if os.path.basename(p).split('~')[0] not in SKIP and (not only or os.path.basename(p).split('~')[0] in only)]
    head, blobs, at = {}, [], 0
    for sig, h in sorted(old.items(), key=lambda x: x[1]['at']):
        if h['name'] not in only: b = o[h['at']:ends[ends.index(h['at']) + 1]]; h['at'] = at; head[sig] = h; blobs.append(b); at += len(b)
    with ProcessPoolExecutor() as ex:
        for r in ex.map(fuse, paths):
            if not r: continue
            sig, h, blob, note = r; h['at'] = at; head[sig] = h; blobs.append(blob); at += len(blob); print(note, flush=True)
    j = json.dumps(head, separators=(',', ':')).encode(); b = struct.pack('<I', len(j)) + j; b += b'\0' * (-len(b) % 4)
    open(os.path.join(out, 'beasts.bin'), 'wb').write(b + b''.join(blobs)); print(len(head), 'skins', round((len(b) + at) / 1e6, 2), 'MB')
