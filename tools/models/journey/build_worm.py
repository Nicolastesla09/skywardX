#!/usr/bin/env python
"""python tools/models/journey/build_worm.py [name ...]   (chapter 3, SKY-182; needs bpy and numpy)
Autumn trees, sea stacks, the sea arch, beach boulder and driftwood. Writes worm_*.skm to assets/journey/models and
adds their entries to rig.json. Files of other chapters are not touched.
The spines of the stacks and the arch are the same numbers as in assets/journey/worm-ground.js (a test checks)."""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import bpy
import numpy as np
from lib import *
from hollow_cards import compact

OUT = os.path.normpath(os.path.join(HERE, '../../../assets/journey/models'))
UP = V(0, 1, 0)
TAU = math.tau

SHAPES = {
    'tall': [[[0, -6, 12], [0, 2, 9.6], [0, 8, 7.4], [0, 18, 7.9], [0, 27, 6.6], [0, 35, 7.3], [0, 42, 5.4], [0, 46, 3.2]]],
    'squat': [[[0, -6, 14], [0, 2, 11], [0, 7, 8.8], [0, 13, 9.8], [0, 20, 8.6], [0, 25, 5]]],
    'broken': [[[0, -6, 12], [0, 2, 9], [0, 10, 7.2], [0.5, 18, 8.4], [0, 26, 6.8], [-1, 30, 5.4]], [[-2, 28, 4], [-4.5, 40, 1.2]], [[2.5, 26, 3.6], [5.5, 34, 1.4]]],
    'double': [[[-7.5, -6, 10], [-7, 4, 6.4], [-7, 16, 4.8], [-7.8, 27, 5.8], [-7, 36, 4], [-6, 42, 2.4]], [[7.5, -6, 11], [7, 3, 7.6], [8, 12, 5.8], [7.4, 19, 6.6], [6.8, 25, 3.6]]],
    'arch_thick': [[[-25, -6, 9], [-23, 8, 6.2], [-22, 19, 5], [-20.5, 30, 5.6], [-15, 40, 6.6], [-4, 45.5, 6], [8, 46, 7.8], [18, 42, 10], [25, 32, 8.5], [28, 18, 6.4], [29, 6, 7.4], [30, -6, 9.5]], [[20, 41, 8], [37, 35, 6.4], [46, 23, 5.6], [49, 9, 6.8], [50, -6, 10]]],
    'arch_lintel': [[[-24, -6, 12], [-22, 9, 7.8], [-21.5, 23, 6.2], [-20, 36, 7.6], [-12, 41, 5.6], [-2, 40.5, 4.4], [8, 42, 5.8], [17, 41, 4.8], [22.5, 35, 8], [23, 21, 5.8], [25, 8, 8], [27, -6, 11]], [[-20, 35, 5.6], [-33, 29, 4.6], [-38.5, 17, 4.8], [-40, -6, 8]], [[22, 41, 5.4], [30, 45, 3.6], [35, 44, 1.4]]],
}


def unit(v):
    return v / (np.linalg.norm(v) + 1e-12)


# ---------------------------------------------------------------- trees
# A tree is wood (solid tubes) and leaf cards: small flat squares that the page cuts out with a drawing of many leaves.
# u of TEXCOORD_0: 0 leaf, 2 wood. TEXCOORD_1: the card's own coordinates, wood (-1, 0). COLOR_0: light that reaches
# the place (baked shade), grey for leaves so that the page can give every tree its own autumn colour.
class Tree:
    def __init__(self):
        self.P, self.N, self.C, self.U, self.U1, self.T, self.n = [], [], [], [], [], [], 0

    def add(self, P, N, C, U, U1, T):
        self.P.append(P); self.N.append(N); self.C.append(C); self.U.append(U); self.U1.append(U1); self.T.append(T + self.n)
        self.n += len(P)

    def wood(self, rows, sides, col, samples=2):
        v, t = tube(rows, sides=sides, samples=samples, cap=False)
        n = vertex_normals(v, t)
        shade = .45 + .55 * np.clip(v[:, 1] / 9, 0, 1)
        self.add(v, n, np.outer(shade, col), np.tile((2.0, 0.0), (len(v), 1)), np.tile((-1.0, 0.0), (len(v), 1)), t)

    def card(self, centre, side, up, w, h, normal, shade, sway, uv0=(0.0, 0.0), uvw=1.0):
        a, b = side * w / 2, up * h / 2
        P = np.array([centre - a - b, centre + a - b, centre + a + b, centre - a + b])
        N = np.tile(unit(normal), (4, 1))
        C = np.outer([shade * .86, shade * .9, shade * 1.06, shade * 1.02], (1, 1, 1))
        U = np.tile((0.0, sway), (4, 1))
        U1 = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float) * (uvw, 1) + uv0
        self.add(P, N, C, U, U1, np.array([(0, 1, 2), (0, 2, 3)]))

    def done(self):
        P, N, C, U, U1, T = (np.vstack(x) for x in (self.P, self.N, self.C, self.U, self.U1, self.T))
        info = {"length": round(float(np.ptp(P[:, 2])), 2), "height": round(float(P[:, 1].max()), 2),
                "width": round(float(np.ptp(P[:, 0])), 2), "parts": {}}
        return P, np.clip(N, -1, 1), np.clip(C, 0, 1), U, T, info, U1


def crown(tr, rng, lobes, cards, size, mid, radius):
    """lobes: (centre, radius). Cards lie on and inside each lobe, facing out; the inner and lower ones are darker."""
    total = sum(r * r for _, r in lobes)
    for c, r in lobes:
        n = max(3, int(round(cards * r * r / total)))
        for i in range(n):
            h = 1 - 2 * (i + .5) / n
            a = i * 2.39996 + rng.uniform(-.5, .5)
            q = math.sqrt(max(1 - h * h, 0))
            d = V(math.cos(a) * q, h, math.sin(a) * q)
            at = c + d * r * rng.uniform(.62, 1.02) * V(1, .78, 1)
            out = unit(unit(at - c) * .75 + unit(at - mid) * .6 + UP * .25)
            bent = unit(unit(at - mid) + unit(at - c) * .35 + UP * .15)      # lit as one rounded crown
            face = unit(out + V(rng.uniform(-.55, .55), rng.uniform(-.35, .55), rng.uniform(-.55, .55)))
            side = unit(np.cross(UP + V(.001, 0, .002), face))
            up = np.cross(face, side)
            roll = rng.uniform(-.7, .7)
            side, up = side * math.cos(roll) + up * math.sin(roll), up * math.cos(roll) - side * math.sin(roll)
            deep = np.linalg.norm((at - mid) / radius)
            shade = np.clip(.16 + .66 * smooth01(.3, 1.05, deep) + .26 * d[1] + .14 * (at[1] - mid[1]) / radius[1], .14, 1.0)
            w = size * rng.uniform(.82, 1.2)
            if len(lobes) and cards < 100:     # the middle level: each card its own face and tone, so the crown stays broken
                tr.card(at, side, up, w, w, out, np.clip(shade * rng.uniform(.6, 1.45), .1, 1), .35 + .5 * min(deep, 1))
            else:
                tr.card(at, side, up, w, w, bent, shade * rng.uniform(.88, 1.1), .35 + .5 * min(deep, 1))


def maple(low):
    """broad round crown of several masses"""
    rng = np.random.default_rng(3)
    tr = Tree()
    bark = lin(84, 64, 50)
    tr.wood([(0, -.6, 0, .62, .62, .62), (.05, 1.5, 0, .4, .4, .4), (.2, 5.5, .1, .3, .3, .3), (.1, 10.5, 0, .1, .1, .1)], 4 if low else 7, bark, 1 if low else 2)
    mid = V(0, 9.2, 0)
    lobes = [(V(0, 11.6, 0), 3.3), (V(3.0, 8.6, 1.0), 2.8), (V(-2.8, 9.0, -1.4), 2.9), (V(.6, 8.2, -3.0), 2.4), (V(-1.0, 7.6, 2.9), 2.6), (V(1.4, 11.0, 1.8), 2.2), (V(-1.9, 11.4, .9), 2.0)]
    if not low:
        for i, (c, r) in enumerate(lobes[1:5]):
            base = V(.1, 3.6 + i * .7, 0)
            m = base * .45 + c * .55 - UP * .5
            tr.wood([(*base, .2, .2, .2), (*m, .12, .12, .12), (*c, .03, .03, .03)], 4, bark, 2)
    crown(tr, rng, lobes, 62 if low else 700, 2.7 if low else 1.02, mid, V(5.4, 5.2, 5.4))
    return tr.done()


def aspen(low):
    """tall, narrow, airy crown on a pale stem"""
    rng = np.random.default_rng(11)
    tr = Tree()
    bark = lin(172, 164, 146)
    tr.wood([(0, -.6, 0, .34, .34, .34), (0, 3, 0, .24, .24, .24), (.1, 9, 0, .17, .17, .17), (.15, 15.6, 0, .04, .04, .04)], 4 if low else 6, bark, 1 if low else 2)
    mid = V(0, 11, 0)
    lobes = [(V(0, 15.0, 0), 1.5), (V(.6, 13.2, .3), 2.0), (V(-.7, 11.4, -.4), 2.3), (V(.8, 9.6, .6), 2.2), (V(-.6, 8.0, .5), 2.0), (V(.2, 6.6, -.7), 1.5)]
    crown(tr, rng, lobes, 40 if low else 470, 2.2 if low else 0.84, mid, V(3.0, 6.2, 3.0))
    return tr.done()


def fir(low):
    """spire of drooping boughs, each a card of needles (the right half of the leaf drawing)"""
    rng = np.random.default_rng(23)
    tr = Tree()
    H = 19.0
    tr.wood([(0, -.6, 0, .42, .42, .42), (0, H * .5, 0, .24, .24, .24), (0, H * .96, 0, .04, .04, .04)], 3 if low else 6, lin(70, 54, 44), 1)
    tiers = 8 if low else 24
    for i in range(tiers):
        k = (i + .3) / tiers
        y = 2.2 + (H - 3.4) * k
        reach = (4.3 * (1 - k) ** .85 + .55) * rng.uniform(.86, 1.14)
        n = 4 if low else (7 if k < .7 else 5)
        for j in range(n):
            a = j * TAU / n + i * 2.39996 + rng.uniform(-.25, .25)
            d = V(math.cos(a), 0, math.sin(a))
            droop = rng.uniform(.22, .42)
            along = unit(d - UP * droop)
            side = unit(np.cross(along, UP))
            normal = unit(UP * .8 + d * .75)
            r = reach * rng.uniform(.8, 1.15)
            shade = np.clip(.3 + .6 * k + rng.uniform(-.1, .18), .25, 1)
            # card "up" runs out along the bough; a little roll so that it has some depth from the side
            roll = rng.uniform(-.55, .55)
            up2 = np.cross(along, side)
            s2 = side * math.cos(roll) + up2 * math.sin(roll)
            wide = r * (1.25 if low else .72)
            tr.card(UP * y + along * r * .52, s2, along, wide, r * 1.08, normal, shade, .2 + .5 * (1 - k), uv0=(1.0, 0.0))
    top = V(0, H - .2, 0)
    for j in range(2 if low else 3):
        a = j * math.pi / (2 if low else 3)
        tr.card(top - UP * .9, V(math.cos(a), 0, math.sin(a)), UP, 1.5, 2.8, UP + V(math.sin(a), 0, math.cos(a)), .95, .6, uv0=(1.0, 0.0))
    return tr.done()


# ---------------------------------------------------------------- rock
def strata(v, t, seed, amp, centre_xz):
    """push the faces in and out in beds, so that the rock stands in ledges; centre_xz(y) -> spine of the form"""
    n = vertex_normals(v, t)
    y = v[:, 1] + noise3(v, .045, seed + 2) * 3.0
    rng = np.random.default_rng(seed)
    edges = [-30.0]
    while edges[-1] < 80:
        edges.append(edges[-1] + rng.uniform(1.4, 6.5))
    off = rng.uniform(-1, 1, len(edges))
    i = np.clip(np.searchsorted(edges, y) - 1, 0, len(edges) - 2)
    low, high = np.asarray(edges)[i], np.asarray(edges)[i + 1]
    k = (y - low) / (high - low)
    ledge = off[i] * amp + .5 * amp * smooth01(.82, 1.0, k) - .35 * amp * (1 - smooth01(0, .18, k))
    side = 1 - np.abs(n[:, 1])
    flat = n * V(1, 0, 1)
    flat /= np.linalg.norm(flat, axis=1)[:, None] + 1e-9
    cracks = np.clip(voronoi3(v * V(1, .28, 1), .22) * 2.2, 0, 1)
    d = ledge * side + (cracks - .75) * amp * 1.25 * side + noise3(v, .22, seed) * amp * .9 + noise3(v, .75, seed + 5) * amp * .34
    return v + flat * (ledge * side)[:, None] + n * (d - ledge * side)[:, None]


def rock_finish(v, t, ao_dist, grass_at=None):
    n = vertex_normals(v, t)
    ao = occlusion(v, n, t, ao_dist, 20, .85)
    tone = .82 + .3 * np.clip(noise3(v * V(.15, 1, .15), .16, 9.0), -.6, .6)
    C = np.outer(ao * tone, (1, .98, .95))
    U = np.zeros((len(v), 2))
    info = {"length": round(float(np.ptp(v[:, 2])), 2), "height": round(float(v[:, 1].max()), 2),
            "width": round(float(np.ptp(v[:, 0])), 2), "parts": {}}
    return v, n, np.clip(C, 0, 1), U, t, info


def rock_body(strands, seed, amp, low, tris, foot, sides):
    """tubes along the strands, fallen blocks at the feet, then cut into beds"""
    rng = np.random.default_rng(seed)
    parts = []
    for strand in strands:
        spine = [(x + math.sin(y * .11) * .7, y, math.cos(y * .083 + x) * .9, r * 1.04, r * .9, r * .9) for x, y, r in strand]
        parts.append(tube(spine, sides=sides, samples=5, up=(0, 0, 1)))
        if strand[0][1] > 0:
            continue
        x0, r0 = strand[1][0], strand[1][2]
        for i in range(foot):                       # buttresses and fallen blocks
            a = i * TAU / foot + rng.uniform(-.4, .4)
            r = r0 * rng.uniform(.6, .95)
            size = min(1.0, r0 / 8)
            parts.append(ellipsoid(V(x0 + math.cos(a) * r, rng.uniform(-1, 3), math.sin(a) * r), rng.uniform(2.5, 4.5) * size, rng.uniform(2.5, 7) * size, rng.uniform(2.5, 4.5) * size, 9, 7))
    v, t = remesh(*join(parts), .8, 2, .5)
    v = strata(v, t, seed, amp, None)
    v, t = decimate(v, t, tris)
    return v, t


def stack(kind, low):
    seed = {'tall': 4, 'squat': 8, 'broken': 17, 'double': 23}[kind]
    v, t = rock_body(SHAPES[kind], seed, 1.0, low, 700 if low else 3400, 4 if kind == 'double' else 6, 20)
    return rock_finish(v, t, 9.0)


def arch(kind, low):
    v, t = rock_body(SHAPES[kind], {'arch_thick': 31, 'arch_lintel': 47}[kind], 1.0, low, 1500 if low else 7000, 2 if kind == 'arch_thick' else 3, 18)
    return rock_finish(v, t, 10.0)


def boulder(low):
    rng = np.random.default_rng(5)
    parts = [ellipsoid(V(0, 0, 0), 1.0, .66, .85, 14, 10)]
    for i in range(3):
        parts.append(ellipsoid(V(rng.uniform(-.5, .5), rng.uniform(-.1, .2), rng.uniform(-.4, .4)), .62, .5, .55, 10, 8))
    v, t = remesh(*join(parts), .09, 3, .5)
    v = v + vertex_normals(v, t) * ((np.clip(voronoi3(v, 1.7) * 2, 0, 1) - .7) * .14 + noise3(v, 1.3, 2.0) * .1)[:, None]
    v, t = decimate(v, t, 90 if low else 420)
    return rock_finish(v, t, .8)


def drift(low):
    """a bleached log with its root and two broken limbs, 9 m long along x"""
    rng = np.random.default_rng(13)
    rows = [(-4.6, .34, .1, .08, .08, .08), (-4.0, .42, 0, .24, .24, .24), (-1.5, .36, .2, .3, .3, .3), (1.5, .4, -.1, .36, .36, .36), (3.6, .46, .1, .5, .5, .5), (4.2, .5, .1, .62, .62, .62)]
    parts = [tube(rows, sides=5 if low else 9, samples=2 if low else 5)]
    for i in range(3 if low else 7):                              # roots
        a = i * 2.39996
        d = V(.5, math.sin(a) * .8 + .2, math.cos(a))
        base = V(4.0, .48, .1)
        parts.append(tube([(*base, .24, .24, .24), (*(base + d * 1.0), .12, .12, .12), (*(base + d * 1.7 + V(rng.uniform(-.3, .5), rng.uniform(-.2, .4), 0)), .03, .03, .03)], sides=4, samples=2))
    for x, d in ((-1.0, V(-.6, .9, .5)), (1.2, V(-.3, .5, -.9))):
        base = V(x, .4, 0)
        parts.append(tube([(*base, .17, .17, .17), (*(base + d * .9), .09, .09, .09), (*(base + d * 1.7 + V(-.3, .2, 0)), .02, .02, .02)], sides=4, samples=2))
    v, t = join(parts)
    v = v + vertex_normals(v, t) * (noise3(v * V(.25, 1, 1), 5.0, 6.0) * .05)[:, None]
    n = vertex_normals(v, t)
    ao = occlusion(v, n, t, 1.2, 14, .7, -.0)
    C = np.outer(ao * (.85 + .25 * np.clip(noise3(v * V(.18, 1, 1), 7.0, 3.0), -.6, .6)), (1, .97, .93))
    U = np.zeros((len(v), 2))
    info = {"length": round(float(np.ptp(v[:, 0])), 2), "height": round(float(v[:, 1].max()), 2), "width": round(float(np.ptp(v[:, 2])), 2), "parts": {}}
    return v, n, np.clip(C, 0, 1), U, t, info


MODELS = {
    'worm_maple': (maple, True), 'worm_aspen': (aspen, True), 'worm_fir': (fir, True),
    'worm_stack_tall': (lambda low: stack('tall', low), True), 'worm_stack_squat': (lambda low: stack('squat', low), True),
    'worm_stack_broken': (lambda low: stack('broken', low), True), 'worm_stack_double': (lambda low: stack('double', low), True),
    'worm_arch_thick': (lambda low: arch('arch_thick', low), True), 'worm_arch_lintel': (lambda low: arch('arch_lintel', low), True),
    'worm_boulder': (boulder, True), 'worm_drift': (drift, True),
}


def main(names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig_path = os.path.join(OUT, 'rig.json')
    for name in names or list(MODELS):
        fn, has_low = MODELS[name]
        entry = None
        for low in ([False, True] if has_low else [False]):
            P, N, C, U, T, info, *uv1 = fn(low)
            fname = name + ('_low' if low else '') + '.skm'
            path = os.path.join(OUT, fname)
            write_skm(path, P, N, C, U, T)
            compact(path, uv1[0] if uv1 else None)
            print('%-28s %6d tris %6d verts %7.1f KB' % (fname, len(T), len(P), os.path.getsize(path) / 1024), flush=True)
            if low:
                entry["lowTriangles"] = len(T)
            else:
                entry = dict(info, triangles=len(T))
                key = name[len('worm_'):].replace('stack_', '')
                if key in SHAPES:
                    entry["spine"] = SHAPES[key]
        rig = json.load(open(rig_path))             # read late: keep whatever else is there
        rig.pop('worm_arch', None)
        rig[name] = entry
        with open(rig_path, 'w') as f:
            json.dump(dict(sorted(rig.items())), f, indent=1)
            f.write('\n')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.startswith('worm_'))
    print('chapter 3 models total %.0f KB' % (total / 1024))


if __name__ == '__main__':
    main(sys.argv[1:])
