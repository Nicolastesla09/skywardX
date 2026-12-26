"""The hero ship: nose -z, about 14 m, origin at the centre of the body.
TEXCOORD_0.u says what a surface is, for the shader: 0 hull paint, 20 glass, 21 engine emitter, 22 lamp, 23 bare metal."""
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import *

HULL, GLASS, EMIT, LAMP, METAL = 0, 20, 21, 22, 23
WHITE, GRAPH, GOLD = lin(226, 228, 232), lin(52, 56, 66), lin(212, 170, 82)
SEAM, DARK = lin(112, 118, 128), lin(26, 28, 34)


class Mesh:
    def __init__(self):
        self.v, self.t, self.c, self.u, self.n = [], [], [], [], 0

    def add(self, v, t, col, mat=HULL):
        self.v.append(v); self.t.append(t + self.n); self.n += len(v)
        self.c.append(np.broadcast_to(col, (len(t), 3)).copy())
        self.u.append(np.tile((mat, 0.0), (len(t), 1)))

    def data(self):
        return np.vstack(self.v), np.vstack(self.t), np.vstack(self.c), np.vstack(self.u)


def loft(rings, close=True, caps=True):
    """rings (m, n, 3) -> tris; returns (verts, tris, face ring index, face side index)"""
    m, n, _ = rings.shape
    v = rings.reshape(-1, 3)
    t, ri, si = [], [], []
    for i in range(m - 1):
        for j in range(n if close else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            t += [(a, b, b + n), (a, b + n, a + n)]
            ri += [i, i]; si += [j, j]
    if caps:
        for i, base in ((0, 0), (m - 1, (m - 1) * n)):
            c = len(v)
            v = np.vstack([v, rings[i].mean(0)])
            for j in range(n):
                a, b = base + j, base + (j + 1) % n
                t.append((c, b, a) if i == 0 else (c, a, b))
                ri.append(-1); si.append(j)
    t = np.array(t)
    if volume(v - v.mean(0), t) < 0:
        t = t[:, ::-1]
    return v, t, np.array(ri), np.array(si)


# z, half width, top, bottom
STATIONS = np.array([(-7.0, .03, .02, .03), (-6.55, .34, .17, .15), (-5.6, .76, .36, .27), (-4.4, 1.16, .56, .42), (-3.0, 1.58, .72, .53),
                     (-1.2, 2.0, .83, .61), (.8, 2.34, .88, .66), (2.8, 2.55, .84, .64), (4.4, 2.5, .72, .55), (5.4, 2.3, .57, .42), (5.75, 2.05, .46, .33)])
# half section: x, y (1 = top, -1 = bottom); pairs close together make the accent lines
PROFILE = [(0, 1), (.16, .985), (.3, .94), (.325, .928), (.46, .85), (.62, .68), (.745, .5), (.775, .452), (.9, .22), (.955, .125),
           (1.0, .02), (.99, -.08), (.93, -.24), (.8, -.55), (.6, -.8), (.56, -.83), (.35, -.95), (0, -1)]
SEAMS = [-4.9, -2.9, -.4, 1.7, 3.7]


def hull_at(z):
    return [float(np.interp(z, STATIONS[:, 0], STATIONS[:, k])) for k in (1, 2, 3)]


def build_hull(M):
    fine = catmull(STATIONS, 9)
    zs = list(fine[:, 0])
    for s in SEAMS:
        zs = [z for z in zs if not (s - .09 < z < s + .13)] + [s, s + .045]
    zs = np.array(sorted(zs))
    W = np.array([np.interp(zs, fine[:, 0], fine[:, k]) for k in (1, 2, 3)]).T
    half = PROFILE
    ring = half + [(-x, y) for x, y in half[-2:0:-1]]
    rings = np.array([[(x * w, y * (top if y > 0 else bot), z) for x, y in ring] for z, (w, top, bot) in zip(zs, W)])
    v, t, ri, si = loft(rings)
    n = len(ring)
    col = np.empty((len(t), 3))
    for f in range(len(t)):
        j = si[f]
        k = j if j < len(half) - 1 else n - 1 - j          # mirrored segment index
        z = zs[ri[f]] if ri[f] >= 0 else 9
        c = WHITE if k < 10 else GRAPH
        if k in (9, 10):
            c = GOLD                                        # the chine line
        if k == 6 and -4.9 < z < 5.3:
            c = GOLD                                        # shoulder line
        if k == 2 and -1.5 < z < 3.7:
            c = SEAM
        if k == 14:
            c = SEAM * .5
        if any(abs(z - s) < .001 for s in SEAMS) and k not in (6, 9, 10):
            c = SEAM if k < 10 else DARK
        if k < 9 and (-6.6 < z < -5.6) and k < 2:
            c = GRAPH                                       # anti-glare patch on the nose
        if k in (3, 4) and 1.75 < z < 3.7:
            c = WHITE * .8
        if ri[f] < 0:
            c = GRAPH
        col[f] = c
    M.add(v, t, col)
    return v, t


def canopy(M):
    zs = np.linspace(-4.85, -1.35, 25)
    ang = np.linspace(0, math.pi, 21)
    rings = []
    for z in zs:
        q = (z + 4.85) / 3.5
        w = .74 * math.sin(math.pi * min(max(q * .9 + .05, 0), 1)) ** .7
        h = .5 * math.sin(math.pi * min(max(q ** .85 * .94 + .03, 0), 1)) ** .8
        hw, top, _ = hull_at(z)
        floor = top * .86 - .04
        rings.append([(math.cos(a) * w, floor + (top - floor) * math.sin(a) + math.sin(a) ** .8 * h, z) for a in ang])
    rings = np.array(rings)
    v, t, ri, si = loft(rings, close=False, caps=False)
    if (np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])[:, 1]).sum() < 0:
        t = t[:, ::-1]
    col = np.empty((len(t), 3)); mat = []
    for f in range(len(t)):
        frame = ri[f] in (0, 1, 8, 9, 23) or si[f] in (0, 19) or (si[f] in (9, 10) and ri[f] > 8)
        col[f] = GRAPH if frame else lin(20, 38, 58)
        mat.append(HULL if frame else GLASS)
    M.add(v, t, col)
    M.u[-1][:, 0] = mat


def wing(M, side, root, tip, thick, colour=WHITE):
    """root/tip: (x, y, z_lead, z_trail)"""
    chord = np.array([0, .07, .085, .3, .5, .515, .72, .9, 1.0])
    span = np.array([0, .18, .38, .58, .76, .9, .915, 1.0])
    grid = np.empty((len(chord), len(span), 3))
    for j, s in enumerate(span):
        x = root[0] + (tip[0] - root[0]) * s; y = root[1] + (tip[1] - root[1]) * s
        zl = root[2] + (tip[2] - root[2]) * s; zt = root[3] + (tip[3] - root[3]) * s
        for i, c in enumerate(chord):
            grid[i, j] = (side * x, y, zl + (zt - zl) * c)
    th = thick * np.array([.3, .85, .9, 1, .85, .83, .6, .3, .1])[:, None] * np.linspace(1, .55, len(span))[None, :]
    v, t = slab(grid, th)
    fc = v[t].mean(1)
    col = np.tile(colour, (len(t), 1))
    for f in range(len(t)):
        x, y, z = fc[f]
        ax = abs(x)
        s = ((ax - root[0]) / (tip[0] - root[0])) if abs(tip[0] - root[0]) > .5 else (y - root[1]) / (tip[1] - root[1])
        s = min(max(s, 0), 1)
        zl = root[2] + (tip[2] - root[2]) * s; zt = root[3] + (tip[3] - root[3]) * s
        c = (z - zl) / (zt - zl)
        nrm = np.cross(v[t[f, 1]] - v[t[f, 0]], v[t[f, 2]] - v[t[f, 0]])
        if c < .075:
            col[f] = GOLD
        elif (.5 < c < .517) or (.9 < s < .917):
            col[f] = SEAM
        elif c > .9:
            col[f] = GRAPH
        if nrm[1] < 0 and c >= .075 and abs(tip[1] - root[1]) < .5:
            col[f] = GRAPH
    M.add(v, t, col)


def lathe(M, cx, cy, profile, colours, mats, n=40):
    ang = np.linspace(0, 2 * math.pi, n, endpoint=False)
    rings = np.array([[(cx + r * math.cos(a), cy + r * math.sin(a), z) for a in ang] for z, r in profile])
    v, t, ri, si = loft(rings, caps=False)
    # outward as the profile is walked: decide with the first band of the outer skin
    i = next(k for k in range(len(profile) - 1) if profile[k + 1][0] > profile[k][0])
    f = int(np.nonzero(ri == i)[0][0])
    nrm = np.cross(v[t[f, 1]] - v[t[f, 0]], v[t[f, 2]] - v[t[f, 0]])
    if np.dot(nrm[:2], v[t[f]].mean(0)[:2] - (cx, cy)) < 0:
        t = t[:, ::-1]
    col = np.array([colours[i] for i in ri])
    M.add(v, t, col)
    M.u[-1][:, 0] = [mats[i] for i in ri]


def engines(M):
    for s in (-1, 1):
        cx, cy = s * 1.3, .2
        # nacelle
        prof = [(1.1, .05), (1.6, .34), (2.4, .6), (3.4, .76), (4.6, .83), (4.68, .84), (4.95, .84), (5.03, .83), (5.6, .8), (5.62, .76)]
        cols = [WHITE] * 4 + [SEAM, GOLD, SEAM, WHITE, GRAPH]
        lathe(M, cx, cy, prof, cols, [HULL] * 9)
        # nozzle: outer bell, lip, inner throat
        prof = [(5.55, .7), (5.62, .78), (6.1, .76), (6.7, .68), (6.75, .66), (6.75, .6), (6.7, .58), (6.3, .5), (5.95, .4)]
        metal = lin(128, 126, 130)
        lathe(M, cx, cy, prof, [metal, metal * .8, metal, GOLD, GOLD, metal * .5, DARK * 1.6, DARK], [METAL] * 8)
        # glow plate and spike, deep in the bell
        prof = [(5.95, .41), (6.0, .3), (6.04, .18), (6.3, .09), (6.45, .005)]
        glow = lin(150, 215, 255)
        lathe(M, cx, cy, prof, [glow, lin(225, 245, 255), glow, lin(90, 150, 230)], [EMIT] * 4, 28)


def on_hull(bvh, x, z, up=True):
    h = bvh.ray_cast(Vector((x, 8.0 if up else -8.0, z)), Vector((0, -1 if up else 1, 0)))
    return (h[0].y, V(*h[1])) if h[0] is not None else (0.0, V(0, 1, 0))


def decal(M, centre, normal, r, col, mat=HULL, n=8, lift=.02):
    """flat polygon lying on the surface"""
    nrm = normal / np.linalg.norm(normal)
    a = np.cross(nrm, V(0, 0, 1)); a /= np.linalg.norm(a)
    b = np.cross(nrm, a)
    v = [centre + nrm * lift]
    for k in range(n):
        q = 2 * math.pi * k / n
        v.append(centre + (a * math.cos(q) + b * math.sin(q)) * r + nrm * (lift * .6))
    t = np.array([(0, 1 + k, 1 + (k + 1) % n) for k in range(n)])
    if np.dot(np.cross(v[t[0, 1]] - v[0], v[t[0, 2]] - v[0]), nrm) < 0:
        t = t[:, ::-1]
    M.add(np.array(v), t, col, mat)


def details(M, hv, ht):
    bvh = BVHTree.FromPolygons(hv.tolist(), ht.tolist())
    for s in (-1, 1):
        for x, z in [(.55, -5.45), (.68, -5.15), (1.85, 1.0), (1.93, 1.32), (.3, 4.9), (2.0, 4.3)]:
            y, n = on_hull(bvh, s * x, z)
            decal(M, V(s * x, y, z), n, .105, SEAM, METAL, 8, .02)
            decal(M, V(s * x, y, z), n, .065, DARK, METAL, 6, .035)
        # hatches / radiator slats on the back
        for k in range(5):
            z = 2.05 + k * .3
            v0 = []
            for x, dz in [(.3, 0), (.72, .05), (.72, .16), (.3, .11)]:
                y, _ = on_hull(bvh, s * x, z + dz)
                v0.append(V(s * x, y + .018, z + dz))
            t = np.array([(0, 1, 2), (0, 2, 3)])
            if np.cross(v0[1] - v0[0], v0[2] - v0[0])[1] < 0:
                t = t[:, ::-1]
            M.add(np.array(v0), t, DARK, METAL)
    # the app's mark: a small green pyramid on the spine, on a graphite plate
    y, n = on_hull(bvh, 0, .45)
    decal(M, V(0, y, .45), V(0, 1, 0), .62, GRAPH, HULL, 24, .015)
    decal(M, V(0, y, .45), V(0, 1, 0), .5, GOLD, HULL, 24, .025)
    decal(M, V(0, y, .45), V(0, 1, 0), .44, DARK, HULL, 24, .035)
    base = [V(-.3, y, .73), V(.3, y, .73), V(.3, y, .17), V(-.3, y, .17)]
    apex = V(0, y + .4, .45)
    greens = [lin(40, 190, 110), lin(28, 150, 90), lin(70, 225, 140), lin(20, 120, 74)]
    for k in range(4):
        tri = np.array([base[k], base[(k + 1) % 4], apex])
        t = np.array([(0, 1, 2)])
        if np.dot(np.cross(tri[1] - tri[0], tri[2] - tri[0]), tri.mean(0) - V(0, y + .1, .45)) < 0:
            t = t[:, ::-1]
        M.add(tri, t, greens[k])


def extras(M):
    """what the chase camera looks at: petals round the nozzles and the light bar between them"""
    for s in (-1, 1):
        cx, cy = s * 1.3, .2
        for k in range(18):
            a = 2 * math.pi * (k + .5) / 18
            r = V(math.cos(a), math.sin(a), 0); q = V(-math.sin(a), math.cos(a), 0)
            grid = np.empty((2, 4, 3))
            for i, side in enumerate((-.085, .085)):
                for j, (z, rad) in enumerate([(5.66, .795), (6.05, .8), (6.5, .735), (6.86, .665)]):
                    grid[i, j] = V(cx, cy, z) + r * rad + q * side * (1 - .25 * j / 3)
            v, t = slab(grid, .035)
            M.add(v, t, lin(96, 98, 108) if k % 2 else lin(150, 150, 156), METAL)
    w, top, bot = hull_at(5.75)
    for x0, x1, col, mat in [(-.42, .42, lin(255, 70, 40), LAMP), (-.5, -.46, GOLD, HULL), (.46, .5, GOLD, HULL)]:
        v = np.array([(x0, .02, 5.775), (x1, .02, 5.775), (x1, .11, 5.775), (x0, .11, 5.775)])
        M.add(v, np.array([(0, 1, 2), (0, 2, 3)]), col, mat)
    # a blade antenna behind the emblem
    grid = np.empty((2, 2, 3))
    y = hull_at(1.6)[1]
    grid[0] = [(0, y - .05, 1.25), (0, y - .05, 1.85)]
    grid[1] = [(0, y + .34, 1.72), (0, y + .34, 1.92)]
    v, t = slab(grid, .045)
    M.add(v, t, GRAPH)


def build_ship(low):
    M = Mesh()
    hv, ht = build_hull(M)
    canopy(M)
    for s in (-1, 1):
        wing(M, s, (2.2, -.02, 1.0, 5.3), (4.3, .24, 4.1, 5.75), .24)
        wing(M, s, (4.22, .2, 4.15, 5.78), (4.55, 1.35, 5.45, 6.15), .12)      # winglet
        wing(M, s, (1.55, .72, 3.9, 5.7), (2.25, 1.55, 5.35, 6.1), .13)        # tail fins on the nacelles
        for x, y, z, col in [(4.33, .24, 4.3, lin(255, 30, 30) if s < 0 else lin(30, 255, 90)), (4.56, 1.36, 5.85, lin(235, 245, 255))]:
            v, t = ellipsoid((s * x, y, z), .08, .07, .2, 8, 6)
            M.add(v, t, col, LAMP)
        for z in (-4.0, -3.55, -3.1):
            w = hull_at(z)[0]
            v, t = ellipsoid((s * w * .995, .0, z), .035, .035, .11, 6, 4)
            M.add(v, t, lin(255, 214, 140), LAMP)
    engines(M)
    extras(M)
    details(M, hv, ht)
    v, t, c, u = M.data()
    P, N, C, U, T = split_normals(v, t, c, u, 40)
    ao = occlusion(P, N, T, 1.1, 24, .65)
    keep = np.isin(U[:, 0], [EMIT, LAMP])
    C = C * np.where(keep, 1.0, np.clip(ao, .42, 1))[:, None]
    mid = (P[:, 2].min() + P[:, 2].max()) / 2
    P = P - V(0, 0, mid)
    size = np.ptp(P, axis=0)
    info = {"length": round(float(size[2]), 2), "height": round(float(size[1]), 2), "width": round(float(size[0]), 2), "parts": {},
            "materials": {"0": "hull", "20": "glass", "21": "engine emitter", "22": "lamp", "23": "metal"},
            "engines": [[s * 1.3, .2, round(6.75 - float(mid), 3)] for s in (-1, 1)], "nozzleRadius": .6}
    return P, N, C, U, T, info
