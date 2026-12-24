# © 2026 Isaac Flake. All Rights Reserved.
"""The Aagac: an acorn's cap, laid scale over scale from the rim to the stem. Writes aagac.glb (cap, stem).

  python aagac.py <out folder>        (Python with bpy)"""
import sys, math, os
import bpy, numpy as np
OUT = sys.argv[1]; TAU = math.tau
rnd = np.random.default_rng(7)
H = 1.0                                                      # a cap one across and one high; the game sizes it to the head


def prof(t):
    """rim (0) to crown (1): how far out, how high"""
    a = t * math.pi / 2; return math.cos(a) ** .82, math.sin(a) ** .95 * H


P, F, UV, COL = [], [], [], []
def add(p, uv, c): P.append(p); UV.append(uv); COL.append(c); return len(P) - 1
# the shell under the scales, turned in at the rim
n = 40; rings = [(.86, -.02), (.9, -.055), (.97, -.06), (1.02, -.02)] + [(prof(t)[0] * .985, prof(t)[1] * .985) for t in np.linspace(.03, 1, 12)]
for i, (r, y) in enumerate(rings):
    for k in range(n + 1): a = k / n * TAU; add([math.sin(a) * r, y, math.cos(a) * r], [k / n * 4, i * .13], .55)
for i in range(len(rings) - 1):
    for k in range(n): a = i * (n + 1) + k; F.append([a, a + 1, a + n + 2, a + n + 1])
# the scales
rows = 11
for r in range(rows):
    t0 = (r - .15) / rows * .97; cnt = max(5, round(30 * prof(max(t0, 0))[0] ** 1.0)); w = TAU / cnt * .62; L = 1.75 / rows
    for k in range(cnt):
        a0 = (k + (r % 2) * .5 + rnd.uniform(-.07, .07)) / cnt * TAU; j = rnd.uniform(.9, 1.12); lift = rnd.uniform(.028, .05); u0, v0 = rnd.random() * 3, rnd.random() * 3; sh = rnd.uniform(.8, 1.12); ids = []
        # from under the row above, out over the row below, to a blunt tip
        for (f, half, up) in ((1.0, .8, .0), (.6, 1.0, .5), (.22, .9, .9), (-.02, .5, 1.0), (-.10, .0, .95)):
            tt = min(1, max(-.05, t0 + f * L * j)); R, y = prof(max(0, tt)); y += min(0, tt) * 1.2
            nr, ny = R / math.hypot(R, y + 1e-6), y / math.hypot(R, y + 1e-6)
            for s in ((-1, 0, 1) if half else (0,)):
                a = a0 + s * half * w; h = .008 + lift * up * (1 if s == 0 else .55) ; q = R + nr * h
                ids.append(add([math.sin(a) * q, y + ny * h, math.cos(a) * q], [u0 + s * half * w * R * 1.6, v0 + f * L * 1.6], sh * (.62 + .38 * up)))
        for i in range(3):
            for s in range(2): b = i * 3 + s; F.append([b + 3, b + 4, b + 1, b][::1] and [ids[b + 3], ids[b + 4], ids[b + 1], ids[b]])
        F += [[ids[12], ids[10], ids[9]], [ids[12], ids[11], ids[10]]]
P = np.array(P); Fo = []
for f in F:                                                  # every face looking outward
    q = P[f]; nn = np.cross(q[1] - q[0], q[2] - q[0]); m = q.mean(0) - [0, .1, 0]; Fo.append(f if nn @ m > 0 else f[::-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, P, F, UV, COL):
    m = bpy.data.meshes.new(name); m.from_pydata([(p[0], -p[2], p[1]) for p in P], [], F); u = m.uv_layers.new(); c = m.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for l in m.loops: u.data[l.index].uv = UV[l.vertex_index]
    for i, v in enumerate(COL): c.data[i].color = (v, v, v, 1)
    for p in m.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
obj('cap', P, Fo, UV, COL)
P, F, UV, COL = [], [], [], []; m = 9
for i in range(10):                                          # the stem: bent, ridged, flared where it was joined to the tree
    t = i / 9; cx, cy = .16 * t * t, .96 + .46 * t; r = .105 * (1 - t) ** 2.2 + .05 + .035 * max(0, t - .8) * 5
    for k in range(m + 1): a = k / m * TAU; q = r * (1 + .14 * math.sin(a * 3 + t * 2)); add([cx + math.sin(a) * q, cy - (math.sin(a) * q) * .7 * t, math.cos(a) * q], [k / m, t * 1.4], .75 + .25 * t)
for i in range(9):
    for k in range(m): a = i * (m + 1) + k; F.append([a, a + 1, a + m + 2, a + m + 1])
F.append([9 * (m + 1) + k for k in range(m)]); obj('stem', P, F, UV, COL)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/aagac.glb', export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_active_vertex_color_when_no_material=True)
print('aagac', os.path.getsize(f'{OUT}/aagac.glb'))
