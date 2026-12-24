# © 2026 Isaac Flake. All Rights Reserved.
"""The clothes: a tunic hung on the body by Blender's cloth simulation, trousers, boots, a belt and strap, bracers, a jerkin."""
import math
import numpy as np
import bpy, bmesh

TAU = math.tau


def obj(name, P, faces):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in P], [], [tuple(f) for f in faces]); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o


def near(ctx, P, k=6):
    """weights for new cloth, from the body right under it"""
    from scipy.spatial import cKDTree
    d, i = cKDTree(ctx['V'][:len(ctx['V'])][ctx['used']]).query(P, k=k); w = 1 / (d + 1e-3) ** 2; w /= w.sum(1, keepdims=True)
    return (ctx['G'][ctx['used']][i] * w[:, :, None]).sum(1)


def drape(ctx, P, faces, pin, frames=36, sub=1, stiff=6, shrink=0.0, gravity=1.0):
    """let cloth fall and crease on the body; pin: how firmly each corner is held, 0 to 1"""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    sc.gravity = (0, -9.8 * gravity, 0); sc.frame_start = 1; sc.frame_end = frames
    up, uf = ctx['under']; n = len(ctx['V']); b = obj('body', np.concatenate([ctx['V'], up]), list(ctx['faces']) + [[i + n for i in f] for f in uf]); b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = .004; b.collision.cloth_friction = 8
    o = obj('cloth', P, faces); vg = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin): vg.add([i], float(w), 'REPLACE')
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = sub; s.render_levels = sub
    c = o.modifiers.new('k', 'CLOTH'); st = c.settings; st.quality = 7; st.mass = .25; st.vertex_group_mass = 'pin'; st.pin_stiffness = 2
    st.tension_stiffness = st.compression_stiffness = stiff; st.shear_stiffness = stiff; st.bending_stiffness = .12; st.shrink_min = shrink
    c.collision_settings.distance_min = .004; c.collision_settings.use_self_collision = False; c.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh()
    Q = np.array([x.co[:] for x in m.vertices]); F = [list(p.vertices) for p in m.polygons]; e.to_mesh_clear(); return Q, F


def cyl_uv(P, faces, y0=0, tile=.45, ox=0.0):
    """wrap a weave round the body at its true size (metres / tile), split down the back"""
    uv, fuv = [], []
    for f in faces:
        q = P[list(f)]; a = np.arctan2(q[:, 0] - ox, q[:, 2]); a = np.where(a - a[0] > math.pi, a - TAU, np.where(a - a[0] < -math.pi, a + TAU, a))
        r = .15; row = []
        for ang, p in zip(a, q): uv.append([ang * r / tile, (p[1] - y0) / tile]); row.append(len(uv) - 1)
        fuv.append(row)
    k = {}; U, m = [], []
    for u in uv:
        t = (round(u[0], 5), round(u[1], 5))
        if t not in k: k[t] = len(U); U.append(u)
        m.append(k[t])
    return np.array(U), [[m[i] for i in r] for r in fuv]


def limb_uv(P, faces, a, b, tile=.45):
    """the same, round a limb from a to b"""
    d = b - a; d /= np.linalg.norm(d); x = np.cross(d, [0, 0, 1.]); x /= np.linalg.norm(x); y = np.cross(d, x)
    Q = np.stack([(P - a) @ x, (P - a) @ d, (P - a) @ y], 1); return cyl_uv(Q, faces, tile=tile)


def ring_loop(faces):
    """the open edges of a mesh, as loops"""
    cnt = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]): cnt[(min(a, b), max(a, b))] = cnt.get((min(a, b), max(a, b)), 0) + 1
    nx = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            if cnt[(min(a, b), max(a, b))] == 1: nx[a] = b
    loops = []
    while nx:
        a = next(iter(nx)); L = [a]
        while nx.get(a) is not None and nx[a] != L[0]: b = nx.pop(a); L.append(b); a = b
        nx.pop(a, None); loops.append(L)
    return loops


def section(ctx, y, n=48, pad=0.0, sel=None, zc=0.0):
    """how far the body reaches from its middle at a height, all the way round"""
    V, G, BI = ctx['V'], ctx['G'], ctx['BI']; t = G[:, [BI['body'], BI['torso'], BI['thR'], BI['thL']]].sum(1) > .5
    m = t & (np.abs(V[:, 1] - y) < .018); m[~ctx['usedm']] = False; q = V[m]; a = np.arctan2(q[:, 0], q[:, 2] - zc); r = np.hypot(q[:, 0], q[:, 2] - zc)
    out = np.zeros(n)
    for k in range(n):
        d = np.abs((a - k * TAU / n + math.pi) % TAU - math.pi); w = d < .3; out[k] = r[w].max() if w.any() else .1
    out = (np.roll(out, 1) + out * 2 + np.roll(out, -1)) / 4
    return out + pad


def hoop(ctx, rows, n=48, zc=0.0):
    """a tube of rings round the body: rows = [(height, reach round it)]"""
    P, F = [], []
    for y, r in rows:
        for k in range(n): a = k * TAU / n; P.append([math.sin(a) * r[k], y if np.isscalar(y) else y[k], math.cos(a) * r[k] + zc])
    for i in range(len(rows) - 1):
        for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F.append([a + n, b + n, b, a])
    return np.array(P), F


def make(ctx):
    V, G, BI, bw = ctx['V'], ctx['G'], ctx['BI'], ctx['bw']
    used = sorted({i for f in ctx['faces'] for i in f}); ctx['used'] = np.array(used); ctx['usedm'] = np.zeros(len(V), bool); ctx['usedm'][used] = True
    out = {}
    # ---- trousers, tucked into the boots ----
    c = ctx['find']('clothes', 'toigo_wool_pants'); P, g, _ = ctx['worn'](c); F = [list(f) for f in c.faces if P[list(f)][:, 1].min() > .2]
    for sd in 'RL':
        a, b = ctx['bind']['kn' + sd][1], ctx['bind']['an' + sd][1]; on = (P[:, 0] > 0) == (sd == 'L'); t = np.clip((P[:, 1] - a[1]) / (b[1] - a[1]), 0, 1)
        ax = a + (b - a) * t[:, None]; k = 1 - .36 * np.clip((t - .02) / .2, 0, 1); P = np.where((on & (t > 0))[:, None], np.stack([ax[:, 0] + (P[:, 0] - ax[:, 0]) * k, P[:, 1], ax[:, 2] + (P[:, 2] - ax[:, 2]) * k], 1), P)
    # slimmer where the tunic hangs over them, so they never show through it
    hi = np.clip((P[:, 1] - .5) / .08, 0, 1) * np.clip((.86 - P[:, 1]) / .05, 0, 1); cx = np.sign(P[:, 0]) * .075 * bw; P = np.stack([cx + (P[:, 0] - cx) * (1 - .2 * hi), P[:, 1], P[:, 2] * (1 - .2 * hi)], 1)
    out['trousers'] = (P, F, *cyl_two(P, F), g); ctx['under'] = (P, F)
    # ---- the tunic: a shirt's top, let down to the thigh and drawn in at the belt ----
    c = ctx['find']('clothes', 'elvs_crude_t-shirt_male'); P, g, _ = ctx['worn'](c); F = [list(f) for f in c.faces]
    loops = sorted(ring_loop(F), key=lambda L: P[L][:, 1].mean()); hem = loops[0]
    y0 = P[hem][:, 1].mean(); zc = P[hem][:, 2].mean()
    # the shirt's own hem is evened out, then rings are let down from it
    n0 = len(P); prev = hem; YH = .5; rows = 8; P = list(map(list, P))
    for r in range(1, rows + 1):
        t = r / rows; cur = []
        for i in hem:
            x, y, z = P[i]; k = 1 + .5 * t; cur.append(len(P)); P.append([x * k, y + (YH - y) * t, zc + (z - zc) * k])
        for a in range(len(hem)):
            b = (a + 1) % len(hem); F.append([prev[b], prev[a], cur[a], cur[b]])
        prev = cur
    P = np.array(P); BELT = .81
    d = np.abs(P[:, 1] - BELT); sel = np.where(d < .035)[0]
    rb = section(ctx, BELT, pad=.012, zc=0); torso = np.abs(P[:, 0]) < .2
    for i in np.where((d < .09) & torso)[0]:                 # drawn in at the belt
        x, z = P[i, 0], P[i, 2]; a = math.atan2(x, z) % TAU; R = np.interp(a, np.arange(49) * TAU / 48, np.append(rb, rb[0])); w = 1 - d[i] / .09; w = w * w * (3 - 2 * w); r = math.hypot(x, z); q = r + (R - r) * w; P[i, 0] *= q / r; P[i, 2] *= q / r
    neck = loops[-1]; pin = np.zeros(len(P)); pin[neck] = .9
    pin[(d < .03) & torso] = 1
    top = P[:, 1] > ctx['SHY'] + .01; pin[top] = np.maximum(pin[top], .25)
    Q, QF = drape(ctx, P, F, pin, frames=40, sub=1, shrink=-.05)
    # weights: the body's under it above the belt; below, the skirt hangs from the hips and is pushed by the thighs
    g = near(ctx, Q); s = np.clip((BELT - .02 - Q[:, 1]) / .2, 0, 1); sk = np.zeros_like(g); side = np.clip(Q[:, 0] / .11, -1, 1) * .5 + .5
    k = np.clip((BELT - Q[:, 1]) / .24, 0, 1) * .74
    sk[:, BI['body']] = 1 - k; sk[:, BI['thL']] = k * side; sk[:, BI['thR']] = k * (1 - side)
    low = (Q[:, 1] < BELT) & (np.abs(Q[:, 0]) < .3); g[low] = g[low] * (1 - s[low, None]) + sk[low] * s[low, None]
    uv, fuv = cyl_uv(Q, QF); out['tunic'] = (Q, QF, uv, fuv, g)
    # ---- boots with the tops turned down ----
    c = ctx['find']('clothes', 'culturalibre_hero_boots_1'); P, g, _ = ctx['worn'](c); F = [list(f) for f in c.faces]
    lift = -P[:, 1].min(); P[:, 1] += np.clip(1 - P[:, 1] / .12, 0, 1) * min(lift, .02) * 0
    uv, fuv = c.vt * np.array([2.2, 2.2]), c.fuv; out['boots'] = (P, F, uv, fuv, g)
    # ---- the belt, its buckle, and a strap over the shoulder ----
    n = 48; r = section(ctx, BELT, pad=.021); ro = r + .007
    Pb, Fb = hoop(ctx, [(BELT - .021, r - .004), (BELT - .021, ro), (BELT - .018, ro + .002), (BELT + .018, ro + .002), (BELT + .021, ro), (BELT + .021, r - .004)])
    gb = np.zeros((len(Pb), G.shape[1])); gb[:, BI['body']] = .55; gb[:, BI['torso']] = .45
    st, sf = strap(ctx); fs = [[i + len(Pb) for i in f] for f in sf]; gs = near(ctx, st)
    end = belt_end(ro[0], BELT, len(Pb) + len(st)); ge = np.tile(gb[:1], (len(end[0]), 1))
    P = np.concatenate([Pb, st, end[0]]); F = Fb + fs + end[1]; uv, fuv = cyl_uv(P, F, tile=.3); out['belt'] = (P, F, uv, fuv, np.concatenate([gb, gs, ge]))
    zf = ro[0]; bu = buckle(zf + .004, BELT); out['metal'] = (*bu[:2], *cyl_uv(bu[0], bu[1], tile=.1), np.tile(gb[:1], (len(bu[0]), 1)))
    # ---- bracers: leather round the forearm, laced ----
    out['bracers'] = sleeve(ctx, .3, .92, .006)
    out['jerkin'] = jerkin(ctx, out['tunic'])
    arm = G[:, [BI[b] for b in ('upR', 'upL')]].sum(1)
    hide = np.zeros(len(V), bool); hide[(V[:, 1] < 1.02) & (G[:, [BI['foR'], BI['twR'], BI['paR'], BI['foL'], BI['twL'], BI['paL']]].sum(1) < .3) & (arm < .3)] = True
    out['hide'] = hide; return out


def cyl_two(P, F):
    """trousers: a weave round each leg"""
    uv, fuv, n = [], [], 0
    for s in (-1, 1):
        pass
    U, FU = [], []
    for f in F:
        q = P[f]; s = 1 if q[:, 0].mean() > 0 else -1; cx = s * np.clip((.82 - q[:, 1]) / .25, 0, 1) * .085
        a = np.arctan2(q[:, 0] - cx, q[:, 2]); a = np.where(a - a[0] > math.pi, a - TAU, np.where(a - a[0] < -math.pi, a + TAU, a)); row = []
        for ang, p in zip(a, q): U.append([ang * .075 / .4, p[1] / .4]); row.append(len(U) - 1)
        FU.append(row)
    k, U2, m = {}, [], []
    for u in U:
        t = (round(u[0], 5), round(u[1], 5))
        if t not in k: k[t] = len(U2); U2.append(u)
        m.append(k[t])
    return np.array(U2), [[m[i] for i in r] for r in FU]


def strap(ctx):
    """from the left hip over the right shoulder and down the back"""
    from scipy.spatial import cKDTree
    V, G, BI = ctx['V'], ctx['G'], ctx['BI']; t = ctx['usedm'] & (G[:, [BI['body'], BI['torso']]].sum(1) > .55); q = V[t]
    c = np.array([0, .955, 0]); nrm = np.array([math.cos(.62), math.sin(.62), 0.]); n = 56; P, F = [], []
    ax1 = np.array([-math.sin(.62), math.cos(.62), 0]); ax2 = np.array([0, 0, 1.])
    a = np.arctan2((q - c) @ ax2, (q - c) @ ax1); d = np.abs((q - c) @ nrm); r = np.hypot((q - c) @ ax2, (q - c) @ ax1); R = np.zeros(n)
    for k in range(n):
        e = np.abs((a - k * TAU / n + math.pi) % TAU - math.pi); w = (e < .16) & (d < .03); R[k] = r[w].max() if w.any() else 0
    R[R == 0] = np.interp(np.where(R == 0)[0], np.where(R > 0)[0], R[R > 0], period=n)
    for _ in range(2): R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
    prof = [(-.019, .012), (-.019, .021), (-.015, .024), (.015, .024), (.019, .021), (.019, .012)]
    for k in range(n):
        an = k * TAU / n; o = ax1 * math.cos(an) + ax2 * math.sin(an)
        for w, h in prof: P.append(c + o * (R[k] + h) + nrm * w)
    m = len(prof)
    for k in range(n):
        for j in range(m - 1): a_, b_ = k * m + j, ((k + 1) % n) * m + j; F.append([a_, b_, b_ + 1, a_ + 1])
    return np.array(P), F


def slab(P, F, pts, z0, z1):
    b = len(P); n = len(pts)
    for z in (z0, z1): P += [[x, y, z] for x, y in pts]
    F.append([b + n + i for i in range(n)])
    for i in range(n): j = (i + 1) % n; F.append([b + i, b + j, b + n + j, b + n + i])


def belt_end(z, y, base):
    """the belt's loose end, hanging from the buckle"""
    P, F = [], []; w = .016
    for k in range(7):
        t = k / 6; P += [[.03 + t * .016 - w, y - .012 - t * .13, z + .008 + .012 * math.sin(t * 2.4)], [.03 + t * .016 + w, y - .012 - t * .13, z + .008 + .012 * math.sin(t * 2.4)]]
    for k in range(6): a = k * 2; F.append([a, a + 2, a + 3, a + 1])
    n = len(P); P += [[x, yy, zz - .005] for x, yy, zz in P]; F += [[i + n for i in f[::-1]] for f in F[:6]]
    return np.array(P), [[i + base for i in f] for f in F]


def buckle(z, y):
    P, F = [], []; w, h, t = .03, .027, .007
    for x0, x1, y0, y1 in ((-w, w, h - t, h), (-w, w, -h, -h + t), (-w, -w + t, -h + t, h - t), (w - t, w, -h + t, h - t), (-.0025, w, -.003, .003)):
        slab(P, F, [(x0, y + y0), (x1, y + y0), (x1, y + y1), (x0, y + y1)], z, z + .008)
    return np.array(P), F


def sleeve(ctx, t0, t1, pad, n=20, m=9):
    """a tube round each forearm"""
    V, G, BI = ctx['V'], ctx['G'], ctx['BI']; Ps, Fs, Us, FU, Gs = [], [], [], [], []; base = 0; ub = 0
    for sd in 'RL':
        a, b = ctx['bind']['fo' + sd][1], ctx['bind']['pa' + sd][1]; d = b - a; L = np.linalg.norm(d); d = d / L
        x = np.cross(d, [0, 0, 1.]); x /= np.linalg.norm(x); y = np.cross(d, x); sel = ctx['usedm'] & (G[:, [BI['fo' + sd], BI['tw' + sd], BI['pa' + sd]]].sum(1) > .5); q = V[sel] - a
        h = q @ d / L; ang = np.arctan2(q @ y, q @ x); r = np.hypot(q @ x, q @ y); P = []
        rows = [t0 + (t1 - t0) * i / (m - 1) for i in range(m)]
        for i, t in enumerate(rows):
            for k in range(n + 1):
                an = k * TAU / n; e = np.abs((ang - an + math.pi) % TAU - math.pi); w = (e < .5) & (np.abs(h - t) < .06); R = (r[w].max() if w.any() else .03) + pad + (.003 if i in (0, m - 1) else 0) + .0012 * math.sin(i * 2.6)
                P.append(a + d * t * L + (x * math.cos(an) + y * math.sin(an)) * R); Us.append([k / n * .8, t * L / .25])
        # its edges turned in, so it has a thickness
        for i, inn in ((0, -1), (m - 1, 1)):
            for k in range(n + 1): p = P[i * (n + 1) + k]; c = a + d * ((p - a) @ d); P.append(c + (p - c) * .84 - d * inn * .0); Us.append([k / n * .8, rows[i] * L / .25 + inn * .02])
        F = []
        def band(i, j): 
            for k in range(n): F.append([i * (n + 1) + k, i * (n + 1) + k + 1, j * (n + 1) + k + 1, j * (n + 1) + k])
        for i in range(m - 1): band(i, i + 1)
        band(m, 0); band(m - 1, m + 1)
        P = np.array(P); g = near(ctx, P); g2 = np.zeros_like(g); hh = np.clip(((P - a) @ d / L - .25) / .6, 0, 1); g2[:, BI['fo' + sd]] = 1 - hh; g2[:, BI['tw' + sd]] = hh
        # outward or not: turn the faces if need be
        f = F[0]; nn = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]); mid = P[f].mean(0) - a; mid -= d * (mid @ d)
        if nn @ mid < 0: F = [q[::-1] for q in F]
        Ps.append(P); Fs += [[i + base for i in f] for f in F]; FU += [[i + ub for i in f] for f in F]; Gs.append(g2); base += len(P); ub += len(P)
    return np.concatenate(Ps), Fs, np.array(Us), FU, np.concatenate(Gs)


def jerkin(ctx, tunic):
    """worn over the tunic: thick leather, shoulder to hip, open at the arms"""
    P, F, uv, fuv, g = tunic; BI = ctx['BI']; from_ = np.zeros_like(P)
    N = np.zeros_like(P)
    for f in F:
        q = P[f]; a = np.cross(q[2] - q[0], q[-1] - q[1]) if len(f) == 4 else np.cross(q[1] - q[0], q[2] - q[0])
        for i in f: N[i] += a
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    # smoothed, so it is leather and not linen
    nb = [set() for _ in P]
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): nb[a].add(b); nb[b].add(a)
    Q = P + N * .009
    for _ in range(10): Q = np.array([Q[i] * .4 + Q[list(s)].mean(0) * .6 if s else Q[i] for i, s in enumerate(nb)])
    Q = np.where((np.einsum('ij,ij->i', Q - (P + N * .007), N) < 0)[:, None], P + N * .007, Q)
    ok = (np.abs(P[:, 0]) < ctx['SX'] - .004) & (P[:, 1] > .70)
    keep = [k for k, f in enumerate(F) if all(ok[i] for i in f)]; F2 = [F[k] for k in keep]; f2 = [fuv[k] for k in keep]
    # a turned edge
    return (Q, F2, uv * 1.4, f2, g)
