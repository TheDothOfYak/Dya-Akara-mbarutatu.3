# © 2026 Isaac Flake. All Rights Reserved.
"""Reads the free MakeHuman body (CC0): its mesh, its shape controls, its bones and the clothes fitted to it."""
import gzip, json, os, re
import numpy as np

DATA = os.environ.get('MH_DATA', '/home/user/makehumancommunity/mpfb2/src/mpfb/data')


def read_obj(path):
    v, vt, faces, fuv, groups, g = [], [], [], [], [], ''
    for ln in open(path, encoding='utf8', errors='replace'):
        p = ln.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            a = [q.split('/') for q in p[1:]]
            faces.append([int(q[0]) - 1 for q in a]); groups.append(g)
            fuv.append([int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in a])
    return np.array(v), np.array(vt) if vt else np.zeros((1, 2)), faces, fuv, groups


class Body:
    def __init__(self):
        self.v0, self.vt, self.faces, self.fuv, self.groups = read_obj(DATA + '/3dobjs/base.obj')
        self.cube = {}
        for f, g in zip(self.faces, self.groups):
            if g.startswith('joint-'): self.cube.setdefault(g, set()).update(f)
        r = json.load(open(DATA + '/rigs/standard/rig.mixamo.json')); self.rig = r.get('bones', r)
        self.weights = json.load(open(DATA + '/rigs/standard/weights.mixamo.json'))['weights']

    def target(self, name):
        i, d = [], []
        for ln in gzip.open(f'{DATA}/targets/{name}.target.gz', 'rt'):
            p = ln.split()
            if len(p) == 4 and p[0][0] != '#': i.append(int(p[0])); d.append([float(x) for x in p[1:]])
        return np.array(i, int), np.array(d).reshape(-1, 3)

    def shape(self, spec):
        """spec: { target name: amount }. A name with '*' in it means both sides, l- and r-."""
        v = self.v0.copy()
        for name, k in spec.items():
            for n in ([name.replace('*', 'l'), name.replace('*', 'r')] if '*' in name else [name]):
                i, d = self.target(n); v[i] += d * k
        return v

    def joint(self, v, bone, end='head'):
        e = self.rig['mixamorig:' + bone][end]
        idx = e.get('vertex_indices') if e['strategy'] == 'MEAN' else sorted(self.cube[e['cube_name']])
        return v[idx].mean(0)

    def bone_weights(self):
        """an array, vertex by bone"""
        names = list(self.weights); W = np.zeros((len(self.v0), len(names)))
        for k, n in enumerate(names):
            for i, w in self.weights[n]: W[i, k] = w
        s = W.sum(1, keepdims=True); W = np.divide(W, s, where=s > 0, out=W)
        return [n.replace('mixamorig:', '') for n in names], W


class Cloth:
    """something made to fit the body: each of its corners rides on three of the body's"""
    def __init__(self, path):
        self.dir = os.path.dirname(path); self.scale = {}; self.ref = []; self.obj = self.mat = None; self.dels = set()
        mode = ''
        for ln in open(path, encoding='utf8', errors='replace'):
            p = ln.split()
            if not p or p[0][0] == '#': continue
            if p[0] == 'verts': mode = 'v'; continue
            if p[0] == 'delete_verts': mode = 'd'; continue
            if mode == 'v' and re.match(r'^-?\d', p[0]):
                if len(p) == 1: self.ref.append([int(p[0]), 0, 0, 1, 0, 0, 0, 0, 0])
                else: self.ref.append([int(x) for x in p[:3]] + [float(x) for x in p[3:9]])
                continue
            if mode == 'd' and re.match(r'^\d', p[0]):
                k = 0
                while k < len(p):
                    if k + 2 < len(p) and p[k + 1] == '-': self.dels.update(range(int(p[k]), int(p[k + 2]) + 1)); k += 3
                    else:
                        if p[k].isdigit(): self.dels.add(int(p[k]))
                        k += 1
                continue
            mode = '' if mode == 'v' else mode
            if p[0] in ('x_scale', 'y_scale', 'z_scale'): self.scale[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
            elif p[0] == 'obj_file': self.obj = p[1]
            elif p[0] == 'material': self.mat = p[1]
        self.ref = np.array(self.ref)
        self.v0, self.vt, self.faces, self.fuv, _ = read_obj(os.path.join(self.dir, self.obj))

    def fit(self, v):
        i = self.ref[:, :3].astype(int); w = self.ref[:, 3:6]; d = self.ref[:, 6:9].copy()
        for k, a in enumerate('xyz'):
            if a in self.scale: p, q, den = self.scale[a]; d[:, k] *= abs(v[p, k] - v[q, k]) / den
        return (v[i] * w[:, :, None]).sum(1) + d

    def carry(self, W):
        """what the body's corners know (their weights), handed on to the cloth's"""
        i = self.ref[:, :3].astype(int); w = np.clip(self.ref[:, 3:6], 0, None); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
        return (W[i] * w[:, :, None]).sum(1)
