"""SKY-180 plants: the Cretaceous Antarctic rainforest (log bridge,
moss boulder, ground fern bed). Trees are in hollow_cards.py, the shining plants in hollow_glow.py.
TEXCOORD_0: u = 0 (22 = self-lit surface), v = sway weight. Leaves are closed folded blades of 4 triangles."""
import math
import numpy as np
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import *
from scenery import Plant, unit, UP
from hollow_rocks import floor_cut

TAU = 2 * math.pi


class Glade(Plant):
    """Plant plus: furrowed bark, moss, self-lit parts"""

    def __init__(self):
        super().__init__()
        self.G = []

    def add(self, v, t, n, col, w, lit=False):
        super().add(v, t, n, col, w)
        self.G.append(np.full(len(v), 22.0 if lit else 0.0))

    def bark(self, rows, sides, samples, col, H, ridges=0, depth=.0, moss=0.0, seed=0.0, sway=.4, twist=.05, mossy=lin(58, 88, 30)):
        """rows [x, y, z, r]; ridges run up the stem; moss sits on tops of limbs and in patches"""
        R = catmull(rows, samples)
        P = R[:, :3]
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
        ang = np.arange(sides) * TAU / sides
        ref = V(.02, .03, 1.0)
        v = []
        for p, t, r in zip(P, T, np.maximum(R[:, 3], .02)):
            a = np.cross(t, ref); a /= np.linalg.norm(a)
            b = np.cross(t, a)
            ref = -np.cross(a, t) if np.dot(np.cross(a, t), ref) < 0 else np.cross(a, t)
            rad = r * np.ones(sides)
            if ridges:
                rad = rad * (1 + depth * np.sign(np.cos((ang + twist * p[1]) * ridges)) * np.abs(np.cos((ang + twist * p[1]) * ridges)) ** .5)
            v.append(p + np.outer(np.cos(ang) * rad, a) + np.outer(np.sin(ang) * rad, b))
        v = np.vstack(v)
        rough = noise3(v, 1.7, seed)
        tri = []
        for i in range(len(P) - 1):
            for j in range(sides):
                a, b = i * sides + j, i * sides + (j + 1) % sides
                tri += [(a, b, b + sides), (a, b + sides, a + sides)]
        v, tri = fix_winding(v, np.array(tri))
        n = vertex_normals(v, tri)
        axis = np.repeat(P, sides, axis=0)
        outward = np.einsum('ij,ij->i', n, v - axis)
        if outward.sum() < 0:
            tri = tri[:, ::-1]; n = -n
        rel = np.linalg.norm(v - axis, axis=1) / np.repeat(np.maximum(R[:, 3], .02), sides)
        c = np.asarray(col) * (1 + .5 * rough)[:, None]
        if ridges:                                   # pale crests, dark furrows
            c = c * (.45 + .95 * smooth01(1 - depth, 1 + depth, rel))[:, None]
        if moss:
            m = smooth01(.0, .45, n[:, 1] * .8 + noise3(v * V(1, .35, 1), .55, seed + 3) - (1 - moss))
            c = mix(c, np.asarray(mossy) * (1 + .7 * noise3(v, 2.1, seed + 5))[:, None], m)
        self.add(v, tri, n, c, sway * np.clip(v[:, 1] / H, 0, 1) ** 2)

    def shape(self, v, t, col, w, lit=False, centre=None):
        n = vertex_normals(v, t)
        self.add(v, t, n, col, w, lit)

    def spray(self, c, r, n, col, w, rng, ll=None, wide=.34, droop=.18):
        """one flat layer of a crown: blades fanned out round a middle, a few pointing up"""
        ll = ll or r * .75
        for i in range(n):
            a = i * 2.39996 + rng.uniform(-.3, .3)
            q = math.sqrt((i + .5) / n)
            d = V(math.cos(a), 0, math.sin(a))
            base = c + d * r * q * .7 + UP * (rng.uniform(-.09, .09) * r + (1 - q) * r * .22)
            tip = base + unit(d + V(rng.uniform(-.5, .5), 0, rng.uniform(-.5, .5))) * ll * rng.uniform(.8, 1.2) - UP * droop * ll * rng.uniform(.3, 1.6)
            self.leaf(base, tip, ll * wide, col * (rng.uniform(.75, 1.3)), w, c - UP * r, .3)

    def beard(self, top, length, w, rng, col=None, parts=2, width=.45):
        """hanging moss"""
        col = lin(128, 146, 86) if col is None else col
        p = np.array(top, float)
        for k in range(parts):
            q = p + V(rng.uniform(-.25, .25), -length / parts * rng.uniform(.85, 1.2), rng.uniform(-.25, .25))
            self.leaf(p, q - UP * .2, width * (1 - .35 * k / parts), col * rng.uniform(.8, 1.2), min(w + .25 * (k + 1) / parts, 1), p + V(1, 0, .6), .5)
            p = q

    def finish(self, ground=True, occl=True):
        P, N, C, W, T = np.vstack(self.P), np.vstack(self.N), np.vstack(self.C), np.concatenate(self.W), np.vstack(self.T)
        G = np.concatenate(self.G)
        if ground:
            P[:, 1] = np.maximum(P[:, 1], 0)
        if occl:
            ao = occlusion(P, N, T, np.ptp(P, axis=0).max() * .11, 16, .7, 0.0 if ground else None)
            C = C * np.where(G > 0, 1.0, np.clip(ao, .34, 1))[:, None]
        U = np.stack([G, np.clip(W, 0, 1)], 1)
        s = np.ptp(P, axis=0)
        info = {"length": round(float(s[2]), 2), "height": round(float(P[:, 1].max()), 2), "width": round(float(s[0]), 2), "parts": {}}
        if G.any():
            info["materials"] = {"0": "lit by the scene", "22": "self-lit"}
        return P, np.clip(N, -1, 1), np.clip(C, 0, 1), U, T, info


def frond(p, start, a, length, rise, col, w0, rng, pairs, leaf_l, leaf_w, segs=4, stem=.16):
    d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
    at = lambda u: start + d * length * u * (1 - .1 * u) + UP * length * (rise * u - (.5 + .5 * rise) * u * u)
    for k in range(segs):
        p.leaf(at(k / segs), at((k + 1) / segs + .02), stem, col * .8, w0 + .5 * k / segs, start - UP * 2, .35)
    for k in range(pairs):
        u = .12 + .85 * k / pairs
        for side in (-1, 1):
            L = leaf_l * (math.sin(math.pi * min(u * .85 + .1, 1)) ** .6)
            tip = at(min(u + .11, 1.06)) + s * side * L - UP * L * .22
            p.leaf(at(u), tip, leaf_w * (1 - .35 * u), col * rng.uniform(.85, 1.18), min(w0 + .6 * u, 1), start - UP * 2, .22)
    p.leaf(at(.93), at(1.12), leaf_w, col, 1.0, start)


def logbridge(low):
    """a fallen giant across the gorge: lies along x, 46 m, origin at the middle of the log's axis"""
    rng = np.random.default_rng(3)
    p = Glade()
    bark = lin(108, 76, 52)
    rows = [(-23, -.4, .3, 2.5), (-20, 0, 0, 2.15), (-8, -.25, -.2, 1.95), (6, -.15, .25, 1.85), (17, .1, 0, 1.6), (23, .5, -.3, 1.3)]
    p.bark(rows, 8 if low else 24, 2 if low else 9, bark, 1, 0 if low else 12, .1, .62, 5.0, 0.0, twist=.02)
    for x, sign, r in ((-23, -1, 2.45), (23, 1, 1.28)):      # broken ends: pale wood and splinters
        cy, cz = (-.4, .3) if sign < 0 else (.5, -.3)
        for i in range(5 if low else 16):
            a = i * 2.39996
            q = math.sqrt((i + .5) / (5 if low else 16))
            base = (x - sign * .8, cy + math.sin(a) * r * q * .85, cz + math.cos(a) * r * q * .85)
            tip = (x + sign * rng.uniform(.5, 3.0), base[1] * 1.02, base[2] * 1.02)
            v, t = cone(base, tip, r * (.5 if low else .34), 4, rings=0)
            p.shape(v, t, lin(172, 128, 82) * rng.uniform(.6, 1.15), 0)
    for i, (x, a, l) in enumerate([(-14, .5, 5), (-5, 2.4, 3.5), (4, .9, 6), (12, 2.8, 3), (16, .2, 4)]):
        d = V(rng.uniform(-.4, .4), math.sin(a), math.cos(a))
        s = V(x, 0, 0) + d * 1.5
        p.bark([(*s, .6), (*(s + d * l * .6), .3), (*(s + d * l + V(.6, .4, 0)), .07)], 4 if low else 7, 2, bark, 1, moss=.6, seed=i, sway=0)
    for i in range(10 if low else 46):           # moss hanging below
        x = rng.uniform(-21, 21)
        z = rng.uniform(-1.6, 1.6)
        p.beard((x, -1.45, z), rng.uniform(1.0, 4.2), .3, rng, parts=1 if low else 2, width=1.0 if low else .55)
    for i in range(3 if low else 9):             # ferns that have taken root on top
        c = V(rng.uniform(-19, 19), 1.55, rng.uniform(-.7, .7))
        for k in range(3 if low else 6):
            frond(p, c, k * 1.1 + i, rng.uniform(1.4, 2.4), 1.0, lin(86, 138, 42), .3, rng, 2 if low else 5, .6, .4 if low else .22, 1 if low else 2, .1)
    return p.finish(ground=False)


def mossboulder(low):
    """a broken block: convex pieces with flat faces and hard edges; moss lies only on the tops and packs the cracks"""
    rng = np.random.default_rng(8)
    p = Glade()
    blocks = [((0, 1.7, 0), (3.6, 2.8, 2.9)), ((3.0, .8, 1.3), (1.9, 1.7, 1.7)), ((-3.1, .6, -.5), (1.7, 1.5, 1.9)), ((.6, 3.9, -.6), (1.9, 1.4, 1.6)),
              ((-1.2, .4, 2.6), (1.3, .9, 1.0))]
    hulls = []
    for c, r in blocks:
        bm = bmesh.new()
        d = rng.normal(size=(17, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        for q in d:                                        # corners on a box-like shell
            q = np.sign(q) * np.abs(q) ** .55
            bm.verts.new(tuple(V(*c) + q * V(*r) * rng.uniform(.82, 1.08)))
        out = bmesh.ops.convex_hull(bm, input=bm.verts[:])
        bmesh.ops.delete(bm, geom=list({g for g in out['geom_interior'] + out['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1 if low else 4, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.verts.ensure_lookup_table(); bm.verts.index_update()
        v = np.array([x.co[:] for x in bm.verts]); t = np.array([[x.index for x in f.verts] for f in bm.faces]); bm.free()
        v, t = fix_winding(v, t)
        hulls.append((v, t))
    trees = [BVHTree.FromPolygons(v.tolist(), t.tolist()) for v, t in hulls]
    for h, (v, t) in enumerate(hulls):
        mid = (v[t[:, 0]] + v[t[:, 1]] + v[t[:, 2]]) / 3
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
        crack = np.zeros(len(t), bool)
        for o, tr in enumerate(trees):
            if o != h:
                crack |= np.array([(tr.find_nearest(Vector(m))[3] or 9) < .28 for m in mid])
        moss = ((fn[:, 1] + noise3(mid, .6, 11.0) * .25 + noise3(mid, 2.6, 5.0) * (0 if low else .3) > .74) | (crack & (fn[:, 1] > -.2) & (not low))) & (mid[:, 1] > .15)
        if not low:                                        # chips and ledges; mossed corners stand proud as a cushion
            lift = np.zeros(len(v)); lift[t[moss].ravel()] = 1
            vn = vertex_normals(v, t)
            v = v + vn * (noise3(v, .9, 6.0) * .22 + (np.clip(voronoi3(v, .9) * 2.2, 0, 1) - .6) * .34 + np.where(np.abs(vn[:, 1]) < .6, np.sign(np.sin(v[:, 1] * 3.4 + noise3(v, .5, 2.0) * 2)) * .09, 0) + lift * (.08 + .07 * np.abs(noise3(v, 3.0, 5.0))))[:, None]
        v = floor_cut(v)
        P, N, C, _, T = split_normals(v, t, np.repeat(moss[:, None] * 1.0, 3, 1), np.zeros((len(t), 2)), 24)
        stone = mix(lin(58, 57, 55), lin(142, 135, 120), smooth01(-.35, .35, noise3(P, .7, 2.0, 4)))
        stone = stone * (1 - .5 * smooth01(.0, .35, noise3(P * V(1, .1, 1), 1.3, 7.0)))[:, None]
        stone = stone * (.6 + .4 * smooth01(.1, 2.4, P[:, 1]))[:, None] * (1 + .35 * noise3(P, 2.8, 9.0))[:, None]
        stone = stone * (1 - .35 * (np.sin(P[:, 1] * 3.4 + noise3(P, .5, 2.0) * 2) < -.6))[:, None]
        green = mix(lin(30, 56, 14), lin(112, 136, 36), smooth01(-.3, .35, noise3(P, 1.1, 12.0)))
        p.add(P, T, N, np.where(C[:, :1] > .5, green, stone), 0)
    if not low:
        tops = np.vstack([v for v, _ in hulls[:2]])
        for i in range(7):                                 # tufts of small fern
            x, z = math.cos(i * 2.4) * (1.0 + i % 3 * .7), math.sin(i * 2.4) * (.8 + i % 3 * .5)
            near = np.linalg.norm(tops[:, [0, 2]] - (x, z), axis=1) < .7
            y = tops[near, 1].max() if near.any() else 2.0
            if i < 3:
                y = max(y, max((h[0][np.linalg.norm(h[0][:, [0, 2]] - (x, z), axis=1) < .7][:, 1].max(initial=y)) for h in hulls))
            for k in range(5):
                frond(p, V(x, y - .1, z), k * 1.3 + i, rng.uniform(.8, 1.4), 1.1, lin(96, 148, 44), .2, rng, 4, .3, .14, 2, .05)
    return p.finish()


def fernbed(low):
    """a patch of undergrowth about 9 m across"""
    rng = np.random.default_rng(31)
    p = Glade()
    spots = [(0, 0, 1.25), (2.7, .8, 1.0), (-2.4, 1.6, 1.1), (.9, -2.8, .95), (-2.2, -2.0, .85), (1.4, 3.0, .8), (3.6, -1.8, .65), (-3.9, -.2, .7)]
    for i, (x, z, s) in enumerate(spots[:4] if low else spots):
        col = mix(lin(46, 96, 30), lin(134, 164, 46), rng.uniform(0, 1))
        n = 6 if low else 8
        for k in range(n):
            frond(p, V(x, .1, z), k * TAU / n + i + rng.uniform(-.3, .3), rng.uniform(1.8, 2.6) * s, rng.uniform(.7, 1.6), col, .2, rng,
                  2 if low else 6, .6 * s, (.6 if low else .26) * s, 1 if low else 2, .07)
    return p.finish()


PLANTS = {'logbridge': (logbridge, True),
          'mossboulder': (mossboulder, True), 'fernbed': (fernbed, True)}
