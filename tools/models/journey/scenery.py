"""Trees, fern and rocks. TEXCOORD_0: u = 0, v = sway weight (0 at the root, 1 at the loosest leaves).
Leaves are closed folded blades (4 triangles), so they need neither alpha textures nor double-sided drawing."""
import math
import numpy as np
import bmesh
from lib import *

UP = V(0, 1, 0)


def unit(a):
    return a / (np.linalg.norm(a) + 1e-12)


class Plant:
    def __init__(self):
        self.P, self.N, self.C, self.W, self.T, self.n = [], [], [], [], [], 0

    def add(self, v, t, n, col, w):
        self.P.append(v); self.T.append(t + self.n); self.N.append(n)
        self.C.append(np.broadcast_to(col, (len(v), 3)).copy()); self.W.append(np.broadcast_to(w, (len(v),)).copy())
        self.n += len(v)

    def wood(self, rows, sides, samples, col, H, bands=0.0):
        v, t = tube([[*r[:3], r[3], r[3], r[3]] for r in rows], sides=sides, samples=samples, cap=False, up=(0, 0, 1))
        c = np.broadcast_to(col, (len(v), 3)) * (1 + .3 * noise3(v, 1.3, 2.0))[:, None]
        if bands:
            c = c * (1 - .35 * (np.sin(v[:, 1] * bands) > .3))[:, None]
        self.add(v, t, vertex_normals(v, t), c, .45 * np.clip(v[:, 1] / H, 0, 1) ** 2)

    def leaf(self, base, tip, width, col, w, centre, fold=.28):
        axis = tip - base
        ln = np.linalg.norm(axis)
        side = unit(np.cross(axis, UP + V(.01, 0, .013)))
        up = unit(np.cross(side, axis))
        mid = base + axis * .42 + up * width * fold
        v = np.array([base, tip, mid - side * width / 2, mid + side * width / 2])
        t = np.array([(0, 1, 2), (0, 3, 1), (0, 2, 3), (1, 3, 2)])
        v, t = fix_winding(v, t)
        n = v - centre
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
        n = n * .7 + up * .55 + UP * .25
        n /= np.linalg.norm(n, axis=1)[:, None]
        col = np.asarray(col)
        self.add(v, t, n, np.array([col * .7, col * 1.35, col, col]), np.clip([w * .7, min(w * 1.15, 1), w, w], 0, 1))

    def blob(self, centre, rx, ry, rz, col, w, sub, seed):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        bm.verts.ensure_lookup_table()
        v = np.array([x.co[:] for x in bm.verts])
        t = np.array([[x.index for x in f.verts] for f in bm.faces])
        bm.free()
        v = v * (1 + .45 * noise3(v, 1.7, seed))[:, None] * V(rx, ry, rz) + centre
        v, t = fix_winding(v, t)
        d = v - centre
        n = d / (np.linalg.norm(d, axis=1)[:, None] + 1e-12)
        c = np.asarray(col) * (1 + .5 * noise3(v, 1.1, seed + 3))[:, None]
        self.add(v, t, n, c, w)

    def finish(self, occl=True):
        P, N, C, W, T = np.vstack(self.P), np.vstack(self.N), np.vstack(self.C), np.concatenate(self.W), np.vstack(self.T)
        P = P - V(0, max(P[:, 1].min(), -.6), 0)
        P[:, 1] = np.maximum(P[:, 1], 0)
        if occl:
            ao = occlusion(P, N, T, np.ptp(P, axis=0).max() * .14, 20, .72, 0.0)
            C = C * np.clip(ao, .34, 1)[:, None]
        U = np.zeros((len(P), 2)); U[:, 1] = W
        size = np.ptp(P, axis=0)
        info = {"length": round(float(size[2]), 2), "height": round(float(P[:, 1].max()), 2), "width": round(float(size[0]), 2), "parts": {}}
        return P, N, C, U, T, info


BARK = lin(92, 66, 48)


def conifer(low):
    rng = np.random.default_rng(11)
    p, H = Plant(), 25.0
    p.wood([(0, 0, 0, .75), (0, 2, 0, .5), (.05, 12, .03, .34), (0, 21, 0, .17), (0, 24.6, 0, .03)], 4 if low else 8, 1 if low else 3, BARK, H)
    whorls = 7 if low else 11
    for i in range(whorls):
        k = i / (whorls - 1)
        y = 7.0 + 16.8 * k
        length = (6.2 - 4.9 * k ** 1.1) * rng.uniform(.9, 1.1)
        nb = 6 if low else 6
        a0 = i * 1.1
        col = mix(lin(38, 66, 40), lin(70, 104, 52), k)
        for j in range(nb):
            a = a0 + j * 2 * math.pi / nb + rng.uniform(-.2, .2)
            d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
            base = V(0, y + rng.uniform(-.4, .4), 0)
            at = lambda u: base + d * length * u + UP * (-1.5 * u + 1.7 * u * u) * length * .28
            sway = .25 + .6 * k
            if low:
                p.leaf(at(0), at(1.1), length * .62, col, sway, base - UP * 2, .2)
                continue
            p.leaf(at(0), at(.62), length * .2 + .15, col * .75, sway * .5, base - UP * 2)
            for u, side in ((.38, -1), (.55, 1)):
                p.leaf(at(u), at(u + .36) + s * side * length * .27, length * .2 + .2, col * rng.uniform(.85, 1.15), sway * .8, base - UP * 2)
            p.leaf(at(.5), at(1.04), length * .3 + .25, col * rng.uniform(1.0, 1.25), sway, base - UP * 2, .45)
            p.leaf(at(.8), at(1.0) + UP * (length * .18 + .35), length * .18 + .2, col * 1.15, sway, base - UP * 2)
    p.leaf(V(0, 23.6, 0), V(0, 25.4, 0), 1.0, lin(72, 106, 52), .9, V(0, 22, 0), .5)
    p.leaf(V(0, 23.5, 0), V(.2, 25.0, .2), 1.1, lin(64, 98, 48), .9, V(0, 22, 0), -.5)
    return p.finish()


def palm(low):
    rng = np.random.default_rng(5)
    p, H = Plant(), 9.0
    trunk = [(0, 0, 0, .34), (.12, 1.5, 0, .22), (.5, 4.0, .05, .18), (.95, 6.0, .08, .17), (1.2, 7.4, .08, .2)]
    p.wood(trunk, 4 if low else 8, 1 if low else 4, lin(128, 104, 76), H, 0 if low else 17.0)
    top = V(1.2, 7.4, .08)
    nf = 7 if low else 13
    for i in range(nf):
        a = i * 2.4 + rng.uniform(-.2, .2)
        rise = .25 + 1.15 * ((i * 5) % nf) / nf
        length = rng.uniform(3.4, 4.3)
        d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
        def at(u):
            return top + d * length * u * (1 - .12 * u) + UP * length * (rise * u - (.55 + .45 * rise) * u * u)
        col = mix(lin(62, 100, 40), lin(120, 140, 52), (rise - .25) / 1.15)
        nseg = 2 if low else 4
        for k in range(nseg):
            u0, u1 = k / nseg, (k + 1) / nseg
            p.leaf(at(u0), at(u1 + .03), .5 if low else .1, col * 1.1, .3 + .6 * u1, top - UP * 1.5, .3)
        pairs = 2 if low else 8
        for k in range(pairs):
            u = .16 + .8 * k / pairs
            for side in (-1, 1):
                ll = (1.9 if low else 1.25) * (1 - .45 * u)
                tip = at(min(u + (.3 if low else .16), 1.05)) + s * side * ll * .75 - UP * ll * .28
                p.leaf(at(u), tip, (.75 if low else .25) * (1 - .3 * u), col * rng.uniform(.85, 1.15), .4 + .6 * u, top - UP * 1.5, .3)
        p.leaf(at(.9), at(1.14), .25, col, 1.0, top)
    if not low:
        for i in range(3):
            a = i * 2.1
            v, t = ellipsoid(top + V(math.cos(a) * .28, -.25, math.sin(a) * .28), .18, .23, .18, 6, 4)
            p.add(v, t, vertex_normals(v, t), lin(130, 84, 34), .3)
    return p.finish()


def broadleaf(low):
    rng = np.random.default_rng(23)
    p, H = Plant(), 14.0
    p.wood([(0, 0, 0, .62), (0, 1.4, 0, .4), (.15, 4.2, 0, .33), (.1, 6.0, .1, .26)] + ([(0, 9.6, 0, .18)] if low else []), 4 if low else 8, 1 if low else 4, lin(104, 88, 70), H)
    clumps = [(0, 11.6, 0, 2.5), (2.9, 9.4, .6, 2.1), (-2.7, 9.8, -.8, 2.2), (.7, 9.2, 2.8, 2.0), (-.5, 9.0, -2.9, 2.0),
              (-2.0, 7.6, 2.0, 1.6), (2.2, 7.4, -1.9, 1.6), (.4, 10.2, .5, 2.4)]
    for i, (x, y, z, r) in enumerate(clumps):
        c = V(x, y, z)
        col = mix(lin(42, 74, 34), lin(92, 122, 48), (y - 7.4) / 4.2)
        if not low and i < 7:
            p.wood([(.12, 4.2 + (i % 3) * .7, .05, .2), (x * .45, (y + 5) / 2, z * .45, .13), (x * .85, y - .3, z * .85, .05)], 5, 3, lin(96, 80, 62), H)
        if low:
            p.blob(c, r * 1.15, r * .9, r * 1.15, col, .6, 1, i)
            continue
        p.blob(c, r * .66, r * .52, r * .66, col * .7, .5, 1, i)
        nl = 22
        for k in range(nl):
            u = 1 - 2 * (k + .5) / nl
            a = k * 2.39996 + i
            d = V(math.cos(a) * math.sqrt(1 - u * u), u * .85 + .1, math.sin(a) * math.sqrt(1 - u * u))
            base = c + d * V(r, r * .75, r) * .5
            drift = V(rng.uniform(-.4, .4), rng.uniform(-.55, .2), rng.uniform(-.4, .4))
            p.leaf(base, base + unit(d + drift) * rng.uniform(1.15, 1.7), rng.uniform(.9, 1.25), col * rng.uniform(.85, 1.3), .7, c, .25)
        # magnolia-like blossoms
        for k in range(3):
            a = rng.uniform(0, 6.28); u = rng.uniform(.1, .85)
            d = V(math.cos(a) * math.sqrt(1 - u * u), u, math.sin(a) * math.sqrt(1 - u * u))
            base = c + d * V(r, r * .75, r) * 1.0
            p.leaf(base - UP * .15, base + UP * .34, .55, lin(248, 208, 206), .75, c, .6)
    return p.finish()


def fern(low):
    rng = np.random.default_rng(3)
    p = Plant()
    nf = 11
    for i in range(nf):
        a = i * 2.4
        d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
        rise = .5 + 1.1 * ((i * 4) % nf) / nf
        length = rng.uniform(.95, 1.3)
        at = lambda u: d * (length * u * .95) + UP * length * (rise * u - rise * .62 * u * u)
        col = mix(lin(54, 92, 34), lin(116, 144, 50), (rise - .5) / 1.1)
        p.leaf(at(0), at(.55), .05, col * .8, .2, V(0, -.4, 0))
        p.leaf(at(.5), at(1.0), .1, col, .8, V(0, -.4, 0))
        for k in range(6):
            u = .18 + .72 * k / 6
            for side in (-1, 1):
                ll = .36 * (1 - .55 * u)
                p.leaf(at(u), at(u + .13) + s * side * ll, .13 * (1 - .4 * u), col * rng.uniform(.85, 1.2), .3 + .7 * u, V(0, -.4, 0), .2)
    p.P = [v * V(.75, 2.0, .75) for v in p.P]          # an upright clump, about 1.2 m tall
    return p.finish()


def rock(seed):
    def make(low):
        rng = np.random.default_rng(100 + seed)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
        bm.verts.ensure_lookup_table()
        v = np.array([x.co[:] for x in bm.verts])
        t = np.array([[x.index for x in f.verts] for f in bm.faces])
        bm.free()
        v *= V(*[(1.15, .85, 1.0), (.9, 1.2, .9), (1.3, .65, 1.05)][seed])
        for _ in range(13):                      # flat broken faces
            d = unit(rng.normal(size=3))
            limit = np.quantile(v @ d, rng.uniform(.74, .93))
            over = np.maximum(v @ d - limit, 0)
            v = v - np.outer(over * .93, d)
        r = v / np.linalg.norm(v, axis=1)[:, None]
        v = v + r * (noise3(v, 1.6, seed + 4, 4) * .26 + noise3(v, 5.0, seed + 9) * .06)[:, None]
        v, t = fix_winding(v, t)
        v, t = decimate(v, t, 600)
        v *= 1.0 / np.linalg.norm(v, axis=1).mean() * .98
        fc = v[t].mean(1)
        strata = .5 + .5 * np.sin(fc[:, 1] * 9 + noise3(fc, 1.4, seed) * 4)
        col = mix(lin(96, 82, 68), lin(140, 122, 100), strata) * (1 + .45 * noise3(fc, 2.3, seed + 1))[:, None]
        P, N, C, U, T = split_normals(v, t, col, np.zeros((len(t), 2)), 32)
        ao = occlusion(P, N, T, .7, 24, .7)
        C = C * np.clip(ao, .4, 1)[:, None]
        size = np.ptp(P, axis=0)
        return P, N, C, U, T, {"length": round(float(size[2]), 2), "height": round(float(size[1]), 2), "width": round(float(size[0]), 2), "parts": {}}
    return make


SCENERY = {'conifer': (conifer, True), 'palm': (palm, True), 'broadleaf': (broadleaf, True), 'fern': (fern, False),
           'rock1': (rock(0), False), 'rock2': (rock(1), False), 'rock3': (rock(2), False)}
