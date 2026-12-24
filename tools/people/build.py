# © 2026 Isaac Flake. All Rights Reserved.
"""Makes the Eikar bodies for the full game (rpg/assets/people/<name>.glb), fitted to the skeleton in rpg/js/actors.js.

  python build.py <asset folder> <out folder> <name>     (Python with bpy, numpy and scipy; see README.md)

A body is shaped from MakeHuman's (CC0), then every part is carried onto the game's own bones: hip at 0.74, thigh 0.36,
shin 0.34, shoulders at 1.105, arms 0.25 + 0.27, so everything the game already animates moves it."""
import sys, os, glob, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.spatial import cKDTree
from mh import Body, Cloth

ASSETS, OUT, NAME = sys.argv[1:4]
BONES = ['body', 'torso', 'head', 'upR', 'foR', 'twR', 'paR', 'upL', 'foL', 'twL', 'paL', 'thR', 'knR', 'anR', 'thL', 'knL', 'anL', 'eyR', 'eyL']
BI = {n: i for i, n in enumerate(BONES)}

U = 'macrodetails/universal-'
EYES = {'eyes/*-eye-scale-incr': .55, 'eyes/*-eye-height2-incr': .35}
SPECS = {
    'man': dict(bw=1.055, headK=1.10, shape={
        'macrodetails/caucasian-male-young': .35, 'macrodetails/african-male-young': .3, 'macrodetails/asian-male-young': .35,
        U + 'male-young-averagemuscle-averageweight': .35, U + 'male-young-maxmuscle-averageweight': .65,
        'chin/chin-width-incr': .25, 'cheek/*-cheek-bones-incr': .5, 'nose/nose-hump-incr': .2, **EYES}),
    'kalo': dict(bw=1.12, headK=1.14, shape={
        'macrodetails/asian-male-young': .7, 'macrodetails/african-male-young': .3, U + 'male-young-averagemuscle-averageweight': .5,
        U + 'male-young-averagemuscle-maxweight': .35, U + 'male-young-maxmuscle-averageweight': .15, 'head/head-round': .6,
        'cheek/*-cheek-volume-incr': .4, **{**EYES, 'eyes/*-eye-scale-incr': .75}}),
    'woman': dict(bw=0.95, headK=1.12, shape={
        'macrodetails/caucasian-female-young': .35, 'macrodetails/african-female-young': .35, 'macrodetails/asian-female-young': .3,
        U + 'female-young-averagemuscle-averageweight': .8, U + 'female-young-averagemuscle-minweight': .2, 'cheek/*-cheek-bones-incr': .35, **EYES}),
    'old': dict(bw=1.03, headK=1.10, shape={
        'macrodetails/caucasian-male-old': .5, 'macrodetails/african-male-old': .5, U + 'male-old-averagemuscle-averageweight': .7,
        U + 'male-old-minmuscle-averageweight': .3, 'nose/nose-hump-incr': .5, 'ears/*-ear-scale-incr': .4, **EYES}),
    'child': dict(bw=0.94, headK=1.30, shape={
        'macrodetails/caucasian-female-child': .5, 'macrodetails/african-female-child': .5, U + 'female-child-averagemuscle-averageweight': 1,
        **{**EYES, 'eyes/*-eye-scale-incr': .8}}),
}
SP = SPECS[NAME]; bw = SP['bw']
B = Body(); v = B.shape(SP['shape'])
names, W0 = B.bone_weights(); NI = {n: i for i, n in enumerate(names)}
J = lambda b, e='head': B.joint(v, b, e)
unit = lambda a: a / np.linalg.norm(a)
DOWN = np.array([0, -1., 0])


def from_to(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); d = a @ b
    if d < -0.999999: return np.diag([-1., 1, -1]) if abs(a[1]) > .5 else np.diag([-1., -1, 1])
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)


def seg(A, Bb, A2, B2, girth):
    """the move that lays the bone A-B onto A2-B2: turned as little as may be, stretched along itself, `girth` round it"""
    d, d2 = unit(Bb - A), unit(B2 - A2); k = np.linalg.norm(B2 - A2) / np.linalg.norm(Bb - A)
    M = from_to(d, d2) @ (girth * (np.eye(3) - np.outer(d, d)) + k * np.outer(d, d)); T = np.eye(4); T[:3, :3] = M; T[:3, 3] = A2 - M @ A; return T


# ---------------- the body onto the game's bones ----------------
hipL, hipR = J('LeftUpLeg'), J('RightUpLeg'); hipC = (hipL + hipR) / 2
shL, shR = J('LeftArm'), J('RightArm'); shC = (shL + shR) / 2
HIPY, SX, SHY = .74, .168 * bw, 1.105
legK = np.mean([(.36 + .34) / (np.linalg.norm(J(s + 'Leg') - J(s + 'UpLeg')) + np.linalg.norm(J(s + 'Foot') - J(s + 'Leg'))) for s in ('Left', 'Right')])
S = legK                                                     # decimetres to the game's metres
M, bind = {}, {}
T2 = np.eye(4); T2[:3, :3] = np.diag([SX / abs(shL[0]), (SHY - HIPY) / (shC[1] - hipC[1]), S * 1.05 * (1 + (bw - 1) * .5)])
T2[:3, 3] = np.array([0, HIPY, 0]) - T2[:3, :3] @ np.array([0, hipC[1], (hipC[2] + shC[2]) / 2])
Tb = np.eye(4); Tb[:3, :3] = np.diag([.08 * bw / abs(hipL[0]), S, T2[2, 2]]); Tb[:3, 3] = np.array([0, HIPY, 0]) - Tb[:3, :3] @ np.array([0, hipC[1], (hipC[2] + shC[2]) / 2])
M['body'], M['torso'] = Tb, T2
bind['body'] = (np.eye(3), np.array([0, .76, 0])); bind['torso'] = bind['body']
nk, hd = J('Neck'), J('Head')
hk = S * SP['headK']; Th = np.eye(4); Th[:3, :3] *= hk
neck2 = T2[:3, :3] @ hd + T2[:3, 3]
Th[:3, 3] = np.array([0, neck2[1] + .012, neck2[2] + .012]) - hk * hd
M['head'] = Th; bind['head'] = (np.eye(3), np.array([0, .76 + .43, 0]))
for sd, s, nm in (('R', -1, 'Right'), ('L', 1, 'Left')):
    a, e, w, k = J(nm + 'Arm'), J(nm + 'ForeArm'), J(nm + 'Hand'), J(nm + 'HandMiddle1')
    fist = w + (k - w) * .92                                 # where a held haft lies, along the hand
    d1, d2 = unit(e - a), unit(w - e)
    A2 = np.array([s * SX, SHY, 0.]); E2 = A2 + .25 * d1
    handK = S * 1.08; wl = .27 - np.linalg.norm(fist - w) * handK; W2 = E2 + wl * d2
    g = S * (1.06 + (bw - 1) * .6)
    M['up' + sd] = seg(a, e, A2, E2, g); M['fo' + sd] = seg(e, w, E2, W2, g); M['tw' + sd] = M['fo' + sd]
    Tp = np.eye(4); Tp[:3, :3] *= handK; Tp[:3, 3] = W2 - handK * w; M['pa' + sd] = Tp
    bind['up' + sd] = (from_to(DOWN, d1), A2); Rf = from_to(DOWN, d2); bind['fo' + sd] = (Rf, E2); bind['tw' + sd] = (Rf, E2 + (W2 - E2) * .55); bind['pa' + sd] = (Rf, W2)
    h, kn, an = J(nm + 'UpLeg'), J(nm + 'Leg'), J(nm + 'Foot'); l1, l2 = unit(kn - h), unit(an - kn)
    H2 = np.array([s * .08 * bw, HIPY, 0.]); K2 = H2 + .36 * l1; N2 = K2 + .34 * l2; g = S * (1.03 + (bw - 1) * .6)
    M['th' + sd] = seg(h, kn, H2, K2, g); M['kn' + sd] = seg(kn, an, K2, N2, g)
    sole = v[[i for f, gr in zip(B.faces, B.groups) if gr == 'body' for i in f], 1].min(); Ta = np.eye(4); Ta[:3, :3] = np.diag([S * 1.08, .052 / (an[1] - sole), S * 1.05]); Ta[:3, 3] = N2 - Ta[:3, :3] @ an; M['an' + sd] = Ta
    pole = np.array([s * .12, .18, 1.]); b_ = unit(pole - l1 * (pole @ l1)); X = unit(np.cross(b_, l1)); R1 = np.stack([X, -l1, np.cross(X, -l1)], 1)
    bind['th' + sd] = (R1, H2); bind['kn' + sd] = (from_to(l1, l2) @ R1, K2); bind['an' + sd] = (np.eye(3), N2)

G = np.zeros((len(v), len(BONES)))                           # every corner's hold on the game's bones
def give(src, dst, k=1): G[:, BI[dst]] += W0[:, NI[src]] * k
hy = (v[:, 1] - hipC[1]) / (shC[1] - hipC[1]); up = np.clip((hy + .02) / .42, 0, 1); up = up * up * (3 - 2 * up)
for b in ('Hips', 'Spine', 'Spine1', 'Spine2'): give(b, 'torso', up); give(b, 'body', 1 - up)
nq = np.clip((v[:, 1] - nk[1]) / (hd[1] - nk[1] + .25), 0, 1)
give('Neck', 'torso', 1 - nq); give('Neck', 'head', nq); give('Head', 'head')
for sd, nm in (('R', 'Right'), ('L', 'Left')):
    give(nm + 'Shoulder', 'torso'); give(nm + 'Arm', 'up' + sd)
    e, w = J(nm + 'ForeArm'), J(nm + 'Hand'); t = np.clip(((v - e) @ (w - e)) / ((w - e) @ (w - e)), 0, 1)
    # the forearm turns with the hand, more and more toward the wrist
    q = np.clip((t - .25) / .6, 0, 1); p = np.clip((t - .72) / .28, 0, 1)
    give(nm + 'ForeArm', 'fo' + sd, 1 - q); give(nm + 'ForeArm', 'tw' + sd, q * (1 - p * .7)); give(nm + 'ForeArm', 'pa' + sd, q * p * .7)
    for b in names:
        if b.startswith(nm + 'Hand'): give(b, 'pa' + sd)
    give(nm + 'UpLeg', 'th' + sd); give(nm + 'Leg', 'kn' + sd); give(nm + 'Foot', 'an' + sd); give(nm + 'ToeBase', 'an' + sd)
G /= np.maximum(G.sum(1, keepdims=True), 1e-9)
MM = np.stack([M.get(b, Th) for b in BONES])


def lay(p, g):
    """carry points onto the game's bones by their hold on them"""
    q = np.concatenate([p, np.ones((len(p), 1))], 1); return np.einsum('vb,bij,vj->vi', g, MM[:, :3, :], q)


# ---------------- hands: at rest, and closed round a haft ----------------
def rot(axis, a):
    x, y, z = unit(axis); c, s_, C = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[x*x*C+c, x*y*C-z*s_, x*z*C+y*s_], [y*x*C+z*s_, y*y*C+c, y*z*C-x*s_], [z*x*C-y*s_, z*y*C+x*s_, z*z*C+c]])


def curl(p, nm, bend, thumb):
    """bend the fingers of one hand"""
    out = p.copy(); w = J(nm + 'Hand'); i1, p1, m1 = J(nm + 'HandIndex1'), J(nm + 'HandPinky1'), J(nm + 'HandMiddle1')
    palm = unit(np.cross(i1 - w, p1 - w)); palm = palm if palm[1] < 0 else -palm          # out of the palm (it faces down)
    acc = np.zeros_like(p); used = np.zeros(len(p))
    for fg in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
        T = np.eye(4)
        for k in (1, 2, 3):
            b = f'{nm}Hand{fg}{k}'; o, tip = J(b), J(b, 'tail'); f = unit(tip - o)
            if fg == 'Thumb': ax = unit(np.cross(f, unit(palm * .8 + unit(p1 - i1) * .75))); a = thumb[k - 1]
            else: ax = unit(np.cross(f, palm)); a = bend[k - 1] * (1 + .06 * ('Index', 'Middle', 'Ring', 'Pinky').index(fg))
            R = np.eye(4); R[:3, :3] = rot(ax, a); R[:3, 3] = o - R[:3, :3] @ o; T = T @ R
            ww = W0[:, NI[b]]; q = p @ T[:3, :3].T + T[:3, 3]; acc += q * ww[:, None]; used += ww
    return p * (1 - used[:, None]) + acc


rest = v.copy()
for nm in ('Right', 'Left'): rest = curl(rest, nm, (.32, .38, .25), (.12, .1, .1))
MORPH = {}
for nm, k in (('Right', 'fistR'), ('Left', 'fistL')):
    d = curl(v, nm, (1.12, 1.45, .85), (.55, .55, .6)); m = np.abs(d - v).max(1) > 1e-6; q = rest.copy(); q[m] = d[m]; MORPH[k] = q
def face(*ts):
    q = rest.copy()
    for n, k in ts: i, d = B.target('expression/units/' + n); q[i] += d * k
    return q
age = 'caucasian'
MORPH['blink'] = face((f'{age}/eye-left-closure', 1), (f'{age}/eye-right-closure', 1))
MORPH['talk'] = face((f'{age}/mouth-open', .5))
MORPH['browUp'] = face((f'{age}/eyebrows-left-up', .8), (f'{age}/eyebrows-right-up', .8))
MORPH['browDown'] = face((f'{age}/eyebrows-left-down', 1), (f'{age}/eyebrows-right-down', 1), (f'{age}/nose-compression', .25))
MORPH['smile'] = face((f'{age}/mouth-corner-puller', .7), (f'{age}/eye-left-slit', .15), (f'{age}/eye-right-slit', .15))

V = lay(rest, G); MV = {k: lay(q, G) - V for k, q in MORPH.items()}
eyeC = {}
for sd, j in (('R', 'joint-r-eye'), ('L', 'joint-l-eye')):
    c = v[sorted(B.cube[j])].mean(0); eyeC[sd] = Th[:3, :3] @ c + Th[:3, 3]; bind['ey' + sd] = (np.eye(3), eyeC[sd])


# ---------------- parts ----------------
parts = []
def normals(P, faces):
    N = np.zeros_like(P)
    for n in (3, 4):
        f = np.array([q for q in faces if len(q) == n], int)
        if len(f):
            a = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]) if n == 3 else np.cross(P[f[:, 2]] - P[f[:, 0]], P[f[:, 3]] - P[f[:, 1]])
            for k in range(n): np.add.at(N, f[:, k], a)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def part(name, P, faces, uv, fuv, g, morphs=None):
    N = normals(P, faces); mn = {k: normals(P + d, faces) - N for k, d in (morphs or {}).items()}
    key, idx, src, uvs = {}, [], [], []
    for f, u in zip(faces, fuv):
        c = []
        for a, b in zip(f, u):
            k = (a, b)
            if k not in key: key[k] = len(src); src.append(a); uvs.append(uv[b])
            c.append(key[k])
        for i in range(1, len(c) - 1): idx += [c[0], c[i], c[i + 1]]
    src = np.array(src); parts.append(dict(name=name, pos=P[src], nrm=N[src], uv=np.array(uvs), g=g[src], idx=np.array(idx), morph={k: (d[src], mn[k][src]) for k, d in (morphs or {}).items()}))
    print(f'  {name}: {len(src)} corners, {len(idx) // 3} faces')


def find(kind, n):
    p = glob.glob(f'{ASSETS}/*/{kind}/{n}/*.mhclo'); assert p, n; return Cloth(p[0])


def worn(c, morph=()):
    P0 = c.fit(rest); g = c.carry(G); P = lay(P0, g); return P, g, {k: lay(c.fit(MORPH[k]), g) - P for k in morph}


import cloth as sew
FACE = ('blink', 'talk', 'browUp', 'browDown', 'smile')
bf = [(f, u) for f, u, gr in zip(B.faces, B.fuv, B.groups) if gr == 'body']
solid = [f for f, _ in bf]
ctx = dict(V=V, G=G, faces=solid, BI=BI, bw=bw, SX=SX, SHY=SHY, find=find, worn=worn, bind=bind, name=NAME)
clothes = sew.make(ctx)
# the skin that shows: head, neck and what the shirt leaves open, the arms
arm = G[:, [BI[b] for b in ('upR', 'foR', 'twR', 'paR', 'upL', 'foL', 'twL', 'paL')]].sum(1)
show = (V[:, 1] > .98) | (arm > .5)
hide = clothes.pop('hide', None)
if hide is not None: show &= ~hide
part('skin', V, [f for f, _ in bf if all(show[i] for i in f)], B.vt, [u for f, u in bf if all(show[i] for i in f)], G, MV)
eg = np.zeros((1, len(BONES)))
c = find('eyes', 'high-poly'); P, g, _ = worn(c); g = np.zeros_like(g); g[P[:, 0] < 0, BI['eyR']] = 1; g[P[:, 0] >= 0, BI['eyL']] = 1
kp = [k for k, u in enumerate(c.fuv) if not (c.vt[u][:, 0].mean() > .86 and c.vt[u][:, 1].mean() < .14)]      # not the clear shell over them
part('eyes', P, [c.faces[k] for k in kp], c.vt, [c.fuv[k] for k in kp], g)
c = find('eyelashes', 'eyelashes02'); P, g, mo = worn(c, FACE); part('lashes', P, c.faces, c.vt, c.fuv, g, mo)
c = find('eyebrows', {'woman': 'eyebrow009', 'child': 'eyebrow009'}.get(NAME, 'eyebrow001')); P, g, mo = worn(c, FACE); part('brows', P, c.faces, c.vt, c.fuv, g, mo)
for n, (P, faces, uv, fuv, g) in clothes.items(): part(n, P, faces, uv, fuv, g)

# ---------------- written out ----------------
buf = bytearray(); views, accs, meshes, nodes = [], [], [], []
def put(a, comp, typ, target=None, norm=False, mm=False):
    while len(buf) % 4: buf.append(0)
    b = a.tobytes(); vw = dict(buffer=0, byteOffset=len(buf), byteLength=len(b)); buf.extend(b)
    if target: vw['target'] = target
    if a.ndim > 1 and a.strides[0] % 4 == 0 and target == 34962: vw['byteStride'] = a.strides[0]
    views.append(vw); q = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=typ)
    if norm: q['normalized'] = True
    if mm: q['min'] = a.min(0).tolist(); q['max'] = a.max(0).tolist()
    accs.append(q); return len(accs) - 1
def n8(n): return np.concatenate([np.clip(np.round(n * 127), -127, 127), np.zeros((len(n), 1))], 1).astype(np.int8)
def sparse(d):
    """only the corners that move"""
    d = d.astype(np.float32); m = np.where(np.abs(d).max(1) > 2e-5)[0]
    if not len(m): m = np.array([0])
    while len(buf) % 4: buf.append(0)
    a = m.astype(np.uint32).tobytes(); views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(a))); buf.extend(a); i = len(views) - 1
    a = d[m].tobytes(); views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(a))); buf.extend(a)
    accs.append(dict(componentType=5126, count=len(d), type='VEC3', min=np.minimum(d.min(0), 0).tolist(), max=np.maximum(d.max(0), 0).tolist(), sparse=dict(count=len(m), indices=dict(bufferView=i, componentType=5125), values=dict(bufferView=i + 1)))); return len(accs) - 1
for p in parts:
    top = np.argsort(-p['g'], 1)[:, :4]; w = np.take_along_axis(p['g'], top, 1); w /= w.sum(1, keepdims=True); wi = np.floor(w * 255 + .5).astype(int); wi[:, 0] += 255 - wi.sum(1); top[wi == 0] = 0
    at = dict(POSITION=put(p['pos'].astype(np.float32), 5126, 'VEC3', 34962, mm=True), NORMAL=put(p['nrm'].astype(np.float32), 5126, 'VEC3', 34962), TEXCOORD_0=put(np.stack([p['uv'][:, 0], 1 - p['uv'][:, 1]], 1).astype(np.float32), 5126, 'VEC2', 34962),
              JOINTS_0=put(top.astype(np.uint8), 5121, 'VEC4', 34962), WEIGHTS_0=put(wi.astype(np.uint8), 5121, 'VEC4', 34962, norm=True))
    I = p['idx']; small = len(p['pos']) < 65535
    pr = dict(attributes=at, indices=put(I.astype(np.uint16 if small else np.uint32), 5123 if small else 5125, 'SCALAR', 34963))
    me = dict(name=p['name'], primitives=[pr])
    if p['morph']: pr['targets'] = [dict(POSITION=sparse(d), NORMAL=sparse(n)) for d, n in p['morph'].values()]; me['extras'] = dict(targetNames=list(p['morph']))
    meshes.append(me); nodes.append(dict(name=p['name'], mesh=len(meshes) - 1))
bones = []
for b in BONES:
    R, o = bind[b]; T = np.eye(4); T[:3, :3] = R; T[:3, 3] = o; bones.append(np.round(T.T.reshape(-1), 6).tolist())      # column by column, as three.js has them
rig = dict(bones=BONES, bind=bones, palm={sd: float(np.linalg.norm(bind['pa' + sd][1] - bind['fo' + sd][1])) for sd in 'RL'}, eye={sd: (eyeC[sd] - bind['head'][1]).tolist() for sd in 'RL'}, top=float(V[[i for f in solid for i in f], 1].max()), bw=bw)
nodes.append(dict(name='person', children=list(range(len(meshes))), extras=dict(rig=json.dumps(rig))))
js = json.dumps(dict(asset=dict(version='2.0', copyright='© 2026 Isaac Flake. All Rights Reserved. Body from MakeHuman (CC0).'), scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))]), ensure_ascii=False).encode()
js += b' ' * (-len(js) % 4); buf += b'\0' * (-len(buf) % 4)
os.makedirs(OUT, exist_ok=True)
with open(f'{OUT}/{NAME}.glb', 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + buf)
np.savez_compressed(f'{ASSETS}/{NAME}.npz', V=V, G=G, vt=B.vt, faces=np.array(solid), fuv=np.array([u for _, u in bf]), eyeR=eyeC['R'], eyeL=eyeC['L'], bones=np.array(bones))
print(NAME, round(os.path.getsize(f'{OUT}/{NAME}.glb') / 1e6, 2), 'MB', 'top', rig['top'], 'chin/eye', eyeC['L'].round(3), 'palm', rig['palm'])
