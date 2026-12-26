"""SKY-180 creatures of the inner world, our own designs: a hill-sized walker and a great glider. Not from any film or
book. Same conventions and part ids as the animals of chapter 1 (animals.py)."""
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import *
import animals
from animals import Animal, legtube, motion, PART_NAMES, L, R
from hollow_rocks import bed_hash

TAU = 2 * math.pi


class Built:
    """vertex soup with colours and motion weights"""

    def __init__(self):
        self.P, self.N, self.C, self.U, self.T, self.n = [], [], [], [], [], 0

    def add(self, v, t, col, U, n=None):
        self.P.append(v); self.T.append(t + self.n); self.n += len(v)
        self.N.append(vertex_normals(v, t) if n is None else n)
        self.C.append(np.broadcast_to(col, (len(v), 3)).copy()); self.U.append(U)

    def arrays(self):
        return [np.vstack(x) for x in (self.P, self.N, self.C, self.U, self.T)]


def fixed(v, part, w=0.0):
    U = np.zeros((len(v), 2)); U[:, 0] = part; U[:, 1] = w
    return U


def leaf_solid(base, tip, width, fold=.3):
    axis = tip - base
    side = np.cross(axis, V(.01, 1, .013)); side /= np.linalg.norm(side) + 1e-12
    up = np.cross(side, axis); up /= np.linalg.norm(up) + 1e-12
    mid = base + axis * .42 + up * width * fold
    return fix_winding(np.array([base, tip, mid - side * width / 2, mid + side * width / 2]), np.array([(0, 1, 2), (0, 3, 1), (0, 2, 3), (1, 3, 2)]))


def finish(b, pivots, flyer, extra=None, ao_scale=.07):
    P, N, C, U, T = b.arrays()
    dy = 0.0 if flyer else P[:, 1].min()
    ao = occlusion(P, N, T, np.ptp(P, axis=0).max() * ao_scale, 16, .72, None if flyer else dy)
    C = np.clip(C * np.clip(ao, .34, 1)[:, None], 0, 1)
    P = P - V(0, dy, 0)
    lo, hi = P.min(0), P.max(0)
    parts = {"0": {"name": PART_NAMES[0], "pivot": [0, 0, 0] if flyer else [0, round(float(pivots.get(5, (0, 40, 0))[1] - dy), 2), 0]}}
    for p in sorted(set(int(u) for u in U[:, 0]) - {0}):
        x, y, z = pivots[p]
        parts[str(p)] = {"name": PART_NAMES[p], "pivot": [round(float(x), 2), round(float(y - dy), 2), round(float(z), 2)]}
    info = {"length": round(float(hi[2] - lo[2]), 1), "height": round(float(hi[1] - lo[1]), 1), "width": round(float(hi[0] - lo[0]), 1), "parts": parts}
    return P, N, C, U, T, dict(info, **(extra or {}))


# ------------------------------------------------------------------ the walker: a hill on four pillars
def walker(low):
    rng = np.random.default_rng(91)
    a = Animal(low)
    # rows z, y, rx, rup, rdn: a long low head carried under a humped back, a short blunt tail
    body = [tube(animals.zy([(56, 36, 1.2, 1.2, 1.2), (48, 42, 6, 5, 6), (38, 50, 12, 10, 11), (24, 55, 19, 15, 14), (6, 57, 22, 18, 16),
                             (-12, 56, 21, 17, 15), (-27, 54, 15, 13, 13), (-38, 50, 9, 9, 10), (-48, 43, 7, 7, 7.5), (-57, 37, 6, 6, 6)]),
                 sides=22, samples=4, expo=2.3)]
    legs = [(1, L, [(10, 52, -20, 8, 10, 10), (18, 36, -23, 7.0, 8, 8), (20, 25, -19, 5.4, 6, 7), (20, 11, -23, 4.6, 5, 5), (20, 3.5, -24, 7.0, 7, 7.5)]),
            (2, R, [(10, 52, -20, 8, 10, 10), (18, 36, -18, 7.0, 8, 8), (20, 25, -13, 5.4, 6, 7), (20, 11, -14, 4.6, 5, 5), (20, 3.5, -15, 7.0, 7, 7.5)]),
            (3, L, [(10, 52, 24, 9, 12, 12), (19, 37, 20, 7.6, 9, 9), (21, 25, 27, 5.6, 7, 6), (21, 11, 23, 4.8, 5, 5), (21, 3.5, 22, 7.2, 7.5, 7.5)]),
            (4, R, [(10, 52, 24, 9, 12, 12), (19, 37, 27, 7.6, 9, 9), (21, 25, 34, 5.6, 7, 6), (21, 11, 32, 4.8, 5, 5), (21, 3.5, 31, 7.2, 7.5, 7.5)])]
    for part, s, pts in legs:
        body.append(legtube(pts, s, sides=12, samples=4))
        a.leg(part, s, pts, 44.0)
        fx, fz = s * pts[-1][0], pts[-1][2]
        for k in range(5):                       # splayed root-like toes
            q = (k - 2) * 1.05 - s * .25
            d = V(math.sin(q), 0, -math.cos(q))
            body.append(tube([(fx + d[0] * 4, 5.5, fz + d[2] * 4, 3.0, 3.0, 2.4), (fx + d[0] * 9, 2.6, fz + d[2] * 9, 2.2, 2.0, 1.8),
                              (fx + d[0] * 12.5, 1.0, fz + d[2] * 12.5, 1.2, 1.0, 1.0)], sides=8, samples=3))
    v, t = join(body)
    v, t = remesh(v, t, 2.2 if low else .85, 3)
    fold = np.sin(v[:, 1] * 1.5 + noise3(v, .09, 3.0) * 5) * .35 * smooth01(8, 20, v[:, 1]) * (1 - smooth01(36, 46, v[:, 1]))     # wrinkled pillars
    v = v + vertex_normals(v, t) * (noise3(v, .16, 5.0, 4) * 1.1 + (np.clip(voronoi3(v, .28) * 2, 0, 1) - .6) * .7 + fold)[:, None]
    v, t = decimate(v, t, 850 if low else 9000)
    v[:, 1] = np.maximum(v[:, 1], 0)
    a.neck = (-30.0, -57.0); a.tail = (38.0, 56.0)
    a.spine = np.array([[0, y, z, r] for z, y, r in [(56, 36, 1.5), (38, 50, 11), (6, 56, 19), (-12, 55, 18), (-38, 50, 9), (-57, 37, 6)]], float)
    a.pivots = {1: (-12, 48, -20), 2: (12, 48, -20), 3: (-13, 48, 24), 4: (13, 48, 24), 5: (0, 52, -30), 6: (0, 48, 38)}
    b = Built()
    legs_all = list(a.legs)

    def sway(P):
        """animals.motion lets every leg claim any vertex that is nearer to it than to the trunk; this beast's toes are
        far from both, so give each vertex to its nearest leg first"""
        near = np.argmin([animals.seg_dist(P, pts[:, :3], pts[:, 3]) for _, pts, _ in legs_all], axis=0)
        U = np.zeros((len(P), 2))
        for k, leg in enumerate(legs_all):
            a.legs = [leg]
            if (near == k).any():
                U[near == k] = motion(a, P[near == k], None)
        a.legs = legs_all
        return U

    def skin(P, N):
        n1 = noise3(P, .11, 7.0)
        col = mix(lin(150, 134, 108), lin(92, 84, 74), smooth01(-.25, .3, n1))
        col = col * (1 + .45 * noise3(P, .55, 8.0))[:, None]
        col = mix(lin(176, 160, 130), col, smooth01(-.6, .1, N[:, 1]))
        col = mix(col, lin(72, 62, 50), 1 - smooth01(2, 14, P[:, 1]))
        moss = smooth01(.15, .55, N[:, 1] + noise3(P, .14, 9.0) * .8 - .1) * smooth01(30, 52, P[:, 1])
        green = mix(lin(52, 84, 30), lin(130, 150, 50), smooth01(-.3, .35, noise3(P, .3, 10.0)))
        col = mix(col, green, moss)
        # a row of pale shining patches along each flank
        spot = smooth01(.25, .5, noise3(P, .28, 12.0)) * (1 - smooth01(2.0, 5.0, np.abs(P[:, 1] - 49 - 3 * np.sin(P[:, 2] * .12)))) * smooth01(10, 14, np.abs(P[:, 0]))
        return mix(col, lin(160, 255, 220), spot)
    N = vertex_normals(v, t)
    b.add(v, t, skin(v, N), sway(v), N)

    bvh = BVHTree.FromPolygons(v.tolist(), t.tolist())

    def surface(x, z):
        """the top of the back (animals.top_y starts too low for a beast this size)"""
        hit = bvh.ray_cast(Vector((x, 200.0, z)), Vector((0, -1, 0)))
        return None if hit[0] is None else hit[0].y

    # the shell: overlapping shields in three rows over the back, each a low faceted dome with a lip
    rows = [(0, 1.0), (-11.5, .78), (11.5, .78)]
    shields = []
    for r, (x0, size) in enumerate(rows):
        zs = np.arange(-24 + 4 * (r > 0), 36, 11.0 if r == 0 else 10.0)
        for i, z in enumerate(zs):
            y = surface(x0, z)
            if y is None:
                continue
            k = size * (1.0 - .35 * abs(z - 4) / 36)
            m, n = (3, 7) if low else (4, 11)
            grid = np.empty((m, n, 3))
            for p_, u in enumerate(np.linspace(0, 1, m)):
                for q_, w in enumerate(np.linspace(-1, 1, n)):
                    x = x0 + w * 9.5 * k * (1 - .25 * u)
                    zz = z - 6 * k + u * 13 * k + abs(w) * 3.0 * k
                    base = surface(x, zz)
                    base = y - 6 if base is None else max(base, y - 9)
                    grid[p_, q_] = (x, base - .8 + (u ** 1.3) * 5.2 * k * (1 - .5 * w * w) + (1 - w * w) * 1.6 * k, zz)
            sv, st = slab(grid, 1.5)
            fc = mix(lin(120, 104, 80), lin(168, 146, 108), bed_hash(np.floor(sv[:, 2] * .9), 3)) * (1 + .4 * noise3(sv, .4, i))[:, None]
            sn = vertex_normals(sv, st)
            green = mix(lin(58, 88, 32), lin(122, 142, 48), smooth01(-.3, .3, noise3(sv, .35, i + 20)))
            fc = mix(fc, green, smooth01(-.12, .35, noise3(sv, .18, i + 30) + sn[:, 1] * .35 - .2))
            b.add(sv, st, fc, sway(sv), sn)
            shields.append(sv)

    # a grove on its back: small conifers and tree ferns
    spots = []
    while len(spots) < (11 if low else 54):
        x, z = rng.uniform(-18, 18), rng.uniform(-28, 38)
        if (x / 19) ** 2 + ((z - 5) / 35) ** 2 < 1 and all((x - p) ** 2 + (z - q) ** 2 > (25 if low else 12) for p, q in spots):
            spots.append((x, z))
    for i, (x, z) in enumerate(spots):
        y = surface(x, z)
        if y is None:
            continue
        for p_ in shields:                        # stand on a shield, not under it
            near = (np.abs(p_[:, 0] - x) < 2.5) & (np.abs(p_[:, 2] - z) < 2.5)
            if near.any():
                y = max(y, p_[near, 1].max() - .5)
        h = rng.uniform(5.5, 13.0) * (1 if i % 5 else .7) * (1.4 if low else 1)
        col = mix(lin(34, 76, 38), lin(112, 146, 50), rng.uniform(0, 1))
        tv, tt = cone((x, y - 1.5, z), (x + rng.uniform(-.5, .5), y + h * .8, z), .55, 3 if low else 5, rings=0)
        b.add(tv, tt, lin(92, 68, 46), fixed(tv, 0))
        if i % 5 == 0:                            # a tree fern
            top = V(x, y + h * .78, z)
            for k in range(5 if low else 9):
                d = V(math.cos(k * 2.4), 0, math.sin(k * 2.4))
                mid = top + d * h * .24 + V(0, h * .1, 0)
                for q, r_ in ((top, mid), (mid, mid + d * h * .24 - V(0, h * .16, 0))):
                    lv, lt = leaf_solid(q, r_, h * .2)
                    b.add(lv, lt, col * 1.2, fixed(lv, 0))
        else:
            for tier in range(2 if low else 4):
                f = tier / (1 if low else 3)
                c = V(x, y + h * (.32 + .55 * f), z)
                rr = h * (.36 - .24 * f)
                for k in range(4 if low else 6):
                    q = k * TAU / (4 if low else 6) + tier
                    d = V(math.cos(q), 0, math.sin(q))
                    lv, lt = leaf_solid(c + V(0, h * .06, 0), c + d * rr - V(0, h * .05, 0), rr * (1.3 if low else .85))
                    b.add(lv, lt, col * rng.uniform(.85, 1.2), fixed(lv, 0))

    # hanging moss under the belly and throat
    for i in range(8 if low else 80):
        x, z = rng.uniform(-19, 19), rng.uniform(-48, 38)
        y = a.surface_y((v, t), x, z)
        if y is None or y < 26:
            continue
        top = V(x, y + .6, z)
        length = rng.uniform(4, 11)
        for k in range(1 if low else 2):
            q = top + V(rng.uniform(-.8, .8), -length / (1 if low else 2), rng.uniform(-.8, .8))
            lv, lt = leaf_solid(top, q, 1.8 - .5 * k)
            b.add(lv, lt, lin(130, 150, 88) * rng.uniform(.7, 1.15), sway(lv))
            top = q

    # the head: a broad shovel of a snout, ridge over the eyes, two long feelers that trail to the ground
    head = [tube(animals.zy([(-52, 40, 6, 6, 6), (-61, 36, 7.5, 6.5, 5.5), (-69, 31, 7, 4.6, 3.8), (-76, 27, 9.0, 3.0, 2.4), (-81, 25.5, 7.5, 1.4, 1.2)]),
                 sides=18, samples=4, expo=2.5)]
    for s in (L, R):
        head.append(tube([(s * 4.6, 40, -57, 2.2, 2.2, 2.0), (s * 6.6, 40.5, -64, 2.4, 2.0, 1.8), (s * 5.0, 35, -71, 1.2, 1.0, 1.0)], sides=8, samples=4))
    hv, ht = organic(head, 1.5 if low else .5, 350 if low else 2600, 3, .25, .35, 0 if low else .3, .8)
    hn = vertex_normals(hv, ht)
    hc = skin(hv, hn)
    hc = mix(hc, lin(62, 46, 36), smooth01(73, 79, -hv[:, 2]))
    nostril = np.linalg.norm((hv - V(0, 29.5, -77)) * V(.35, 1, 1), axis=1)
    hc = mix(hc, lin(24, 16, 12), 1 - smooth01(1.0, 1.9, nostril))
    b.add(hv, ht, hc, fixed(hv, 5, 1), hn)
    for s in (L, R):
        x = a.surface_x((hv, ht), 37.5, -63.5, s)
        c = V(x - s * .2, 37.5, -63.5)
        for cc, rad, col in ((c, 1.15, lin(190, 130, 30)), (c + V(s * .8, 0, -.15), .6, lin(8, 6, 4)), (c + V(s * 1.28, .35, -.45), .18, lin(240, 244, 250))):
            ev, et = ellipsoid(cc, rad, rad, rad, 6 if low else 10, 4 if low else 7)
            b.add(ev, et, col, fixed(ev, 5, 1))
        pts = [(s * 6.5, 28, -76, .8, .8, .8), (s * 12, 23, -80, .55, .55, .55), (s * 14, 14, -76, .35, .35, .35), (s * 13.5, 5, -68, .18, .18, .18)]
        fv, ft = tube(pts, sides=4 if low else 6, samples=2 if low else 6)
        b.add(fv, ft, lin(126, 96, 74), fixed(fv, 5, 1))
        if not low:                               # barbels under the chin
            for k in range(5):
                top = V(s * (1.5 + k * 1.1), 24.5 + k * .3, -76 + k * 2.6)
                fv, ft = tube([(*top, .45, .45, .45), (top[0] * 1.15, top[1] - 4.5, top[2] + 1.0, .28, .28, .28), (top[0] * 1.2, top[1] - 8, top[2] + 2.8, .08, .08, .08)], sides=4, samples=3)
                b.add(fv, ft, lin(150, 108, 86), fixed(fv, 5, 1))
    return finish(b, a.pivots, False)


# ------------------------------------------------------------------ the glider: a soaring animal of the inner sky
def glider(low):
    """long membrane wings on an arm and four finger struts, a narrow head with long jaws, a whip tail and two trailing legs
    joined to it by skin. Slate and earth colours, one faint pale line along each flank and leading edge."""
    a = Animal(low)
    b = Built()
    body = [tube(animals.zy([(15.5, .2, .1, .1, .1), (11, .15, .35, .35, .35), (7, .1, .8, .8, .7), (3.5, 0, 1.5, 1.3, 1.6), (0, -.1, 2.0, 1.6, 2.3),
                             (-3.2, .2, 1.75, 1.5, 2.0), (-5.6, .7, .9, .9, .9), (-8.2, 1.15, .62, .66, .6), (-10.4, 1.4, .78, .76, .62),
                             (-11.8, 1.3, .62, .52, .44), (-13.8, 1.05, .34, .26, .22), (-15.8, .85, .2, .16, .12), (-16.9, .66, .08, .1, .07)]),
                 sides=10 if low else 22, samples=2 if low else 5)]
    body.append(tube(animals.zy([(-10.0, .95, .5, .2, .3), (-12.0, .72, .38, .14, .24), (-14.4, .6, .19, .08, .12), (-16.4, .5, .06, .05, .05)]), sides=8 if low else 12, samples=2 if low else 4))
    for s in (L, R):                              # shoulders and trailing legs
        body.append(tube([(s * .7, .1, -2.4, 1.1, .9, .9), (s * 2.0, .35, -2.9, .62, .55, .55), (s * 3.2, .45, -3.0, .4, .4, .4)], sides=8, samples=3))
        body.append(tube([(s * .7, -.6, 3.0, .6, .6, .6), (s * 1.9, -.8, 6.2, .3, .3, .3), (s * 2.1, -.7, 9.4, .17, .17, .17), (s * 2.3, -.75, 10.6, .06, .06, .06)],
                         sides=6, samples=3))
    v, t = join(body)
    v, t = remesh(v, t, .5 if low else .16, 2)
    if not low:                                   # loose, creased skin
        v = v + vertex_normals(v, t) * (noise3(v, 1.6, 3.0) * .08 + (np.clip(voronoi3(v, 1.8) * 2, 0, 1) - .6) * .05)[:, None]
    v, t = decimate(v, t, 320 if low else 3200)

    def hide(P, N):
        col = mix(lin(176, 160, 134), lin(66, 70, 76), smooth01(-.45, .35, N[:, 1] + noise3(P, .5, 2.0) * .4))
        col = mix(col, lin(104, 82, 62), smooth01(-.05, .4, noise3(P, .42, 6.0)) * .8)          # earth-brown mottling
        col = col * (1 + .45 * noise3(P, 1.5, 4.0, 4))[:, None]
        col = mix(col, lin(48, 40, 36), smooth01(12.6, 16.0, -P[:, 2]))                          # horny jaws
        line = (1 - smooth01(.1, .34, np.abs(P[:, 1] - (.1 - .03 * P[:, 2])))) * smooth01(.35, .8, np.abs(N[:, 0])) * smooth01(-9, -6, P[:, 2]) * (1 - smooth01(5, 10, P[:, 2]))
        return mix(col, lin(186, 214, 196), line * .75)
    N = vertex_normals(v, t)
    b.add(v, t, hide(v, N), fixed(v, 0), N)

    for s in (L, R):
        eye = V(s * .62, 1.62, -10.8)
        for c, r, col in ((eye, .2, lin(150, 108, 40)), (eye + V(s * .13, 0, -.03), .1, lin(6, 5, 4))):
            ev, et = ellipsoid(c, r, r, r, 6 if low else 9, 4 if low else 6)
            b.add(ev, et, col, fixed(ev, 0))
        fv, ft = tube([(s * .5, 1.82, -11.4, .2, .14, .14), (s * .72, 1.95, -10.7, .26, .18, .18), (s * .55, 1.95, -9.6, .08, .07, .07)], sides=5 if low else 8, samples=2 if low else 4)
        b.add(fv, ft, lin(62, 58, 58), fixed(fv, 0))
        cv, ct = tube([(s * .2, 1.95, -10.0, .14, .14, .14), (s * .32, 2.2, -8.4, .09, .09, .09), (s * .36, 2.1, -7.2, .02, .02, .02)], sides=4 if low else 6, samples=2 if low else 4)
        b.add(cv, ct, lin(88, 72, 58), fixed(cv, 0))

    wing_of = lambda P: np.clip((np.abs(P[:, 0]) - 1.8) / 18.2, 0, 1)

    def bone(pts, part, col, moving=True, sides=7):
        bv, bt = tube([(p[0], p[1], p[2], p[3], p[3], p[3]) for p in pts], sides=4 if low else sides, samples=1 if low else 4)
        U = np.stack([np.full(len(bv), part), wing_of(bv) if moving else np.zeros(len(bv))], 1)
        b.add(bv, bt, col * (1 + .35 * noise3(bv, 1.4, 8.0))[:, None], U)

    def membrane(s, part, lead, trail, nu, nv, billow, seed, holes=True):
        """lead(q), trail(q) -> point, q along the span; one thin sheet, both sides drawn"""
        grid = np.array([[lead(q) * (1 - u) + trail(q) * u + V(0, billow(q) * math.sin(math.pi * u), 0) for q in np.linspace(0, 1, nv)] for u in np.linspace(0, 1, nu)])
        wv, wt = slab(grid, np.linspace(.12, .015, nu)[:, None] * np.ones((1, nv)))
        wn = vertex_normals(wv, wt)
        u_ = np.tile(np.repeat(np.linspace(0, 1, nu), nv), 2)
        x = np.abs(wv[:, 0])
        top = mix(lin(88, 80, 72), lin(58, 62, 72), smooth01(3, 16, x))
        under = mix(lin(160, 138, 114), lin(104, 100, 100), smooth01(3, 16, x))
        col = mix(under, top, smooth01(-.3, .3, wn[:, 1] * s ** 0))
        col = col * (1 + .3 * noise3(wv, .45, seed, 4))[:, None]
        col = mix(col, lin(108, 66, 50), smooth01(.1, .45, noise3(wv, .22, seed + 2)) * .55)            # old blood-brown patches
        col = mix(col, lin(150, 138, 124), smooth01(.3, .5, noise3(wv * V(1, 1, 2.0), .5, seed + 3)) * .3)   # healed scars
        col = col * (1 - .3 * smooth01(.82, 1.0, u_))[:, None]
        b.add(wv, wt, col, np.stack([np.full(len(wv), part), wing_of(wv)], 1), wn)
        return grid

    for s, part in ((L, 7), (R, 8)):
        sh, el, wr = V(s * 2.6, .5, -3.0), V(s * 7.0, 1.1, -1.6), V(s * 11.2, 1.5, -5.2)
        tips = [V(s * 20.0, 1.9, 1.2), V(s * 16.6, 1.1, 4.0), V(s * 12.4, .6, 5.2), V(s * 7.8, .2, 5.0)]     # finger ends
        hip = V(s * 1.0, -.3, 3.6)
        arm = [V(s * .9, .1, -4.6), el * .45 + sh * .55 + V(0, .25, -1.9), wr]
        lead_pts = np.array([[*p] for p in (V(s * .9, .2, -5.0), V(s * 4.6, .75, -4.5), V(s * 8.0, 1.2, -4.4), wr,
                                            wr * .5 + tips[0] * .5 + V(0, .45, -2.0), tips[0])])
        curve = catmull(lead_pts, 24)

        def on(c, q):
            d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
            return np.array([np.interp(q * d[-1], d, c[:, k]) for k in range(3)])
        # trailing edge: from the hip through every finger end, hollowed out between them
        ends = [hip] + tips[::-1]
        edge = []
        for k in range(len(ends) - 1):
            p0, p1 = ends[k], ends[k + 1]
            for i in range(10):
                f = i / 10
                sag = math.sin(math.pi * f) * (.85 if k < 3 else 1.1)
                p = p0 * (1 - f) + p1 * f
                p = p + unit_(wr - p) * sag
                if k == 1 and 3 < i < 7:
                    p = p + unit_(wr - p) * (.55 - abs(i - 5) * .25)        # a torn notch
                edge.append(p)
        edge.append(tips[0])
        edge = np.array(edge)
        membrane(s, part, lambda q: on(curve, q), lambda q: on(edge, q), 4 if low else 9, 17 if low else 61, lambda q: .35 * math.sin(math.pi * q) * (1 - .5 * q), 40 + part)
        bone([(*sh, .55), (*(sh * .5 + el * .5 + V(0, .15, 0)), .36), (*el, .42)], part, lin(112, 96, 80))
        bone([(*el, .4), (*(el * .5 + wr * .5 + V(0, .2, 0)), .24), (*wr, .34)], part, lin(108, 92, 76))
        bone([(*p, r) for p, r in zip(lead_pts[[0, 1, 2, 3]], (.2, .18, .17, .2))], part, lin(120, 104, 88))
        bone([(*wr, .26), (*on(curve, .78), .15), (*on(curve, .92), .08), (*tips[0], .025)], part, lin(122, 108, 92))
        for k, tip in enumerate(tips[1:]):
            mid = wr * .5 + tip * .5 + V(s * .5, .35, -.2)
            bone([(*wr, .2), (*mid, .11), (*tip, .025)], part, lin(112, 96, 82), sides=5)
        for k in range(3):                            # small clawed fingers at the wrist
            base = wr + V(s * (k * .35 - .2), -.05, -.1)
            bone([(*base, .1), (*(base + V(s * .3, .15, -.8 - k * .15)), .07), (*(base + V(s * .45, -.25, -1.25 - k * .15)), .015)], part, lin(54, 46, 40), sides=5)
        if not low:                                   # veins branching into the skin
            rng = np.random.default_rng(70 + part)
            anchors = [wr, el, sh] + [wr * .5 + tp * .5 for tp in tips]
            for k in range(16):
                q = rng.uniform(.08, .9)
                p0 = on(curve, q) * .75 + on(edge, q) * .25
                p3 = on(curve, min(q + rng.uniform(.02, .12), 1)) * .15 + on(edge, min(q + rng.uniform(.02, .12), 1)) * .85
                mid = (p0 + p3) / 2 + V(rng.uniform(-.6, .6), 0, rng.uniform(-.4, .4))
                h = .35 * math.sin(math.pi * q) * (1 - .5 * q)
                for face in (.08, -.07):
                    pts = [p0 + V(0, h * .75 + face, 0), mid + V(0, h + face, 0), p3 + V(0, h * .4 + face * .5, 0)]
                    bv, bt = tube([(*p, r, r, r) for p, r in zip(pts, (.06, .04, .012))], sides=3, samples=2, cap=False)
                    b.add(bv, bt, lin(70, 46, 40), np.stack([np.full(len(bv), part), wing_of(bv)], 1))
            # the faint light line under the leading edge
            pts = [on(curve, q) + V(0, -.19, .14) for q in np.linspace(.12, .9, 14)]
            bv, bt = tube([(*p, .05, .05, .05) for p in pts], sides=4, samples=2)
            b.add(bv, bt, lin(178, 206, 188), np.stack([np.full(len(bv), part), wing_of(bv)], 1))
    # skin between the legs and the tail
    for s in (L, R):
        g = np.empty((3, 5 if low else 14, 3))
        for j, q in enumerate(np.linspace(0, 1, g.shape[1])):
            z = 3.2 + q * 7.4
            leg = V(np.interp(z, [3, 6.2, 9.4, 10.6], [.7, 1.9, 2.1, 2.3]) * s, -.72, z)
            tail = V(.1 * s, .05, z - 1.8 * q)
            for i, u in enumerate((0, .5, 1)):
                g[i, j] = tail * (1 - u) + leg * u
        pv, pt = slab(g, .03)
        b.add(pv, pt, lin(112, 94, 80) * (1 + .4 * noise3(pv, 1.1, 5.0))[:, None], fixed(pv, 0))
    # the whip of the tail with a narrow vane
    pts = [(0, .18, 13.0), (0, .2, 18), (0, .35, 23), (0, .2, 28), (0, .1, 33)]
    tv, tt = tube([(*p, r, r, r) for p, r in zip(pts, [.24, .17, .11, .07, .02])], sides=4 if low else 7, samples=2 if low else 5)
    w = lambda P: np.clip((P[:, 2] - 13) / 20, 0, 1)
    b.add(tv, tt, lin(78, 70, 66), np.stack([np.full(len(tv), 6), w(tv)], 1))
    g = np.empty((3, 4 if low else 10, 3))
    for j, q in enumerate(np.linspace(0, 1, g.shape[1])):
        half = .9 * math.sin(math.pi * min(q * .92 + .04, 1)) ** .8
        for i, u in enumerate((-1, 0, 1)):
            g[i, j] = (u * half, .1 + (i == 1) * .08, 29 + q * 5.0)
    pv, pt = slab(g, .03)
    b.add(pv, pt, lin(100, 76, 62) * (1 + .5 * noise3(pv, 1.3, 6.0))[:, None], np.stack([np.full(len(pv), 6), w(pv)], 1))
    pivots = {6: (0, .15, 13), 7: (-2.6, .5, -3.0), 8: (2.6, .5, -3.0)}
    return finish(b, pivots, True, ao_scale=.04)


def unit_(a):
    return a / (np.linalg.norm(a) + 1e-12)


BEASTS = {'walker': (walker, True), 'glider': (glider, True)}
