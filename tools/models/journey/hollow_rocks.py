"""SKY-180 rocks and crystals: spikes, blade slabs, hanging fangs, crystal clusters. Metres, y up.
Spikes and blades stand on y = 0; fangs hang from y = 0 (they point down). TEXCOORD_0 = (0, 0), crystals (22, 0)."""
import math
import numpy as np
from lib import *


def crag(rng, base, tip, rx, rz, sides=7, levels=7, power=.75, tilt=(.16, .08), step=.24):
    """an irregular tapering rock tooth, built bed by bed: every bed has its own width (ledges), the corners run
    up through the beds (fracture ridges), and it ends in one sharp point"""
    base, tip = V(*base), V(*tip)
    ang = np.sort(np.arange(sides) * 2 * math.pi / sides + rng.uniform(-.3, .3, sides))
    jag = rng.uniform(.55, 1.35, sides)
    rings = []
    top = .9
    for i in range(levels):
        wide = 1 + rng.uniform(-step, step)
        for k, grow in ((i / levels * top, 1.08), ((i + .82) / levels * top, .9)):
            c = base + (tip - base) * k + V(rng.uniform(-.07, .07) * rx, 0, rng.uniform(-.07, .07) * rz)
            taper = max((1 - k) ** power, .1) * wide * grow
            wob = jag * rng.uniform(.9, 1.1, sides)
            ring = []
            for a, w in zip(ang, wob):
                dx, dz = math.cos(a) * rx * taper * w, math.sin(a) * rz * taper * w
                lift = (dx * tilt[0] + dz * tilt[1]) * (1 if i else 0)
                ring.append(c + V(dx, -lift, dz))
            rings.append(ring)
    rings = np.array(rings)
    n, m = sides, len(rings)
    v = rings.reshape(-1, 3)
    t = []
    for i in range(m - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            t += [(a, a + n, b + n), (a, b + n, b)]
    i0, i1 = len(v), len(v) + 1
    v = np.vstack([v, rings[0].mean(0), tip])
    for j in range(n):
        t.append((i0, j, (j + 1) % n))
        t.append((i1, (m - 1) * n + (j + 1) % n, (m - 1) * n + j))
    return fix_winding(v, np.array(t))


def bed_hash(k, seed):
    return np.modf(np.abs(np.sin(k * 12.9898 + seed * 4.1414) * 43758.5453))[0]


def weather(v, t, seed, voxel, target, bed, amp, tilt):
    """fuse the teeth, chip the faces (blocky, not rounded), decimate"""
    v, t = remesh(v, t, voxel, 0)
    n = vertex_normals(v, t)
    v = v + n * (noise3(v, .45 / bed, seed + 2, 4) * amp * .7 + (np.clip(voronoi3(v, .8 / bed) * 2.0, 0, 1) - .6) * amp * 1.2)[:, None]
    return decimate(v, t, target)


def paint_rock(P, N, seed, bed, tilt, base=(104, 92, 80), light=(178, 162, 140), moss=0.0, height=20.0):
    yy = P[:, 1] + tilt[0] * P[:, 0] + tilt[1] * P[:, 2] + noise3(P, .12, seed) * bed * .8
    k = np.floor(yy / bed)
    col = mix(lin(*base), lin(*light), bed_hash(k, seed + 7))
    col = mix(col, lin(128, 92, 62), (bed_hash(k, seed + 11) > .72) * .65)          # rusty beds
    col = col * (1 + .5 * noise3(P, .8, seed + 5))[:, None]
    seam = 1 - smooth01(0, .16, np.abs(yy / bed - np.round(yy / bed)))
    col = col * (1 - .42 * seam)[:, None]
    # water running down: narrow dark streaks, long in y
    streak = smooth01(.08, .34, noise3(P * V(1, .06, 1), 1.0, seed + 9)) * (1 - smooth01(.55, .95, np.abs(N[:, 1])))
    col = mix(col, col * V(.22, .28, .36) + lin(8, 14, 20), streak)
    if moss:
        m = smooth01(.35, .75, N[:, 1] + noise3(P, .5, seed + 13) * .6) * moss
        col = mix(col, mix(lin(46, 74, 28), lin(104, 120, 40), bed_hash(k, seed + 3)), m)
    return col


def finish_rock(v, t, seed, bed, tilt, angle=30, moss=0.0, ground=None, glow=None, **kw):
    z = np.zeros((len(t), 3))
    P, N, _, U, T = split_normals(v, t, z, np.zeros((len(t), 2)), angle)
    C = paint_rock(P, N, seed, bed, tilt, moss=moss, **kw)
    ao = occlusion(P, N, T, np.ptp(P, axis=0).max() * .12, 20, .7, ground)
    C = C * np.clip(ao, .36, 1)[:, None]
    return P, N, C, U, T


def info_of(P, **extra):
    s = np.ptp(P, axis=0)
    return {"length": round(float(s[2]), 2), "height": round(float(s[1]), 2), "width": round(float(s[0]), 2), "parts": {}, **extra}


def floor_cut(v):
    v[:, 1] = np.maximum(v[:, 1], -.6)
    v[:, 1] = np.where(v[:, 1] < .05, -.0, v[:, 1])
    return v


def spike(kind):
    def make(low):
        rng = np.random.default_rng(300 + kind)
        H, R = [(22, 4.6), (30, 4.2), (16, 6.0)][kind]
        lean = [(2.6, -1.0), (-4.0, 1.5), (1.0, 2.0)][kind]
        shapes = [crag(rng, (0, -.5, 0), (lean[0], H, lean[1]), R, R * .78, 7, 9, .85)]
        # shoulders: smaller teeth leaning away from the main one
        for i in range([3, 2, 4][kind]):
            a = i * 2.3 + kind
            d = V(math.cos(a), 0, math.sin(a))
            h = H * rng.uniform(.3, .6)
            base = d * R * .55
            shapes.append(crag(rng, (base[0], -.5, base[2]), tuple(base + d * h * .35 + V(0, h, 0)), R * .5, R * .4, 5, 4, .8))
        v, t = join(shapes)
        v, t = weather(v, t, 30 + kind, .6 if low else .24, 260 if low else 1900, H / 11, H * .012, (.18 - kind * .12, .1))
        v = floor_cut(v)
        P, N, C, U, T = finish_rock(v, t, 30 + kind, H / 11, (.18 - kind * .12, .1), ground=0.0)
        return P, N, C, U, T, info_of(P)
    return make


def blade(kind):
    def make(low):
        rng = np.random.default_rng(400 + kind)
        H, W, D, lean = [(26, 13, 2.4, 4.0), (34, 10, 2.0, -6.0)][kind]
        shapes = []
        n = 5
        for i in range(n):              # a row of thin crags fused into one toothed wall
            x = (i / (n - 1) - .5) * W * .8
            h = H * (1 - abs(i / (n - 1) - [.35, .65][kind]) * 1.1) * rng.uniform(.8, 1.05)
            shapes.append(crag(rng, (x, -.5, rng.uniform(-.3, .3)), (x + lean * h / H + rng.uniform(-1, 1), max(h, H * .3), rng.uniform(-.5, .5)),
                               W * .2, D * rng.uniform(.8, 1.15), 6, 7, .7, (.45 - kind * .9, 0), .14))
        v, t = join(shapes)
        v, t = weather(v, t, 50 + kind, .55 if low else .22, 280 if low else 1900, H / 13, H * .008, (.45 - kind * .9, 0))
        v = floor_cut(v)
        P, N, C, U, T = finish_rock(v, t, 50 + kind, H / 13, (.45 - kind * .9, 0), angle=32, ground=0.0, base=(78, 76, 76), light=(136, 128, 118))
        return P, N, C, U, T, info_of(P)
    return make


def fang(kind):
    def make(low):
        rng = np.random.default_rng(500 + kind)
        H, R = [(18, 3.6), (26, 3.0)][kind]
        shapes = [crag(rng, (0, -.6, 0), (rng.uniform(-1.5, 1.5), H, rng.uniform(-1.5, 1.5)), R, R * .85, 8, 10, .9, (0, 0), .2)]
        for i in range(3 + kind):
            a = i * 2.2 + 1
            d = V(math.cos(a), 0, math.sin(a)) * R * .75
            h = H * rng.uniform(.2, .5)
            shapes.append(crag(rng, (d[0], -.6, d[2]), (d[0] * 1.2, h, d[2] * 1.2), R * .42, R * .38, 6, 4, .9, (0, 0), .15))
        v, t = join(shapes)
        bed = H / 14
        v, t = weather(v, t, 70 + kind, .55 if low else .22, 240 if low else 1600, bed, H * .01, (0, 0))
        v[:, 1] = np.minimum(-v[:, 1], 0)       # hang it, the root cut flat against the roof
        t = t[:, ::-1]
        P, N, C, U, T = finish_rock(v, t, 70 + kind, bed, (0, 0), base=(100, 84, 70), light=(184, 156, 118))
        C = C * (1 - .45 * smooth01(.55, 1.0, -P[:, 1] / H))[:, None]     # wet tips
        return P, N, C, U, T, info_of(P)
    return make


def beam(rng, a, b, r, low):
    """a selenite beam: a flattened six-sided blade with growth bands; it starts inside the rock and ends either in a slanted
    point or in a jagged break"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a); ax = (b - a) / L
    s = np.cross(ax, rng.normal(size=3)); s /= np.linalg.norm(s); u = np.cross(ax, s)
    flat = rng.uniform(.55, .8)
    section = np.array([(1, 0), (.55, 1), (-.55, 1), (-1, 0), (-.55, -1), (.55, -1)]) * (r, r * flat)
    broken = rng.uniform() < .35
    cuts = [0, .5, .86] if low else [0, .14, .3, .33, .52, .7, .73, .88]
    rings = []
    for k, q in enumerate(cuts):
        g = 1 + rng.uniform(-.05, .05) + (.05 if k in (3, 6) else 0)
        rings.append([a + ax * L * q + (s * x + u * y) * g for x, y in section])
    if broken:
        rings.append([a + ax * L * (.9 + rng.uniform(-.06, .12)) + (s * x + u * y) * .93 for x, y in section])
        tip = a + ax * L * .9 + (s * rng.uniform(-.3, .3) + u * rng.uniform(-.3, .3)) * r
    else:
        rings.append([a + ax * L * (.92 + .1 * x / r) + (s * x + u * y) * .86 for x, y in section])      # slanted face
        tip = a + ax * L * 1.04 + s * r * .45
    v = np.array(rings).reshape(-1, 3)
    t = []
    m, n = len(rings), 6
    for i in range(m - 1):
        for j in range(n):
            p, q = i * n + j, i * n + (j + 1) % n
            t += [(p, q, q + n), (p, q + n, p + n)]
    top = len(v)
    v = np.vstack([v, tip])
    for j in range(n):
        t.append(((m - 1) * n + j, (m - 1) * n + (j + 1) % n, top))
    return fix_winding(v, np.array(t))


def crystal(kind):
    def make(low):
        rng = np.random.default_rng(640 + kind)
        rock = [crag(rng, (0, -1.0, 0), (.4, 2.6, -.2), 4.8, 4.0, 8, 3, .4), crag(rng, (-3.4, -1.0, 1.6), (-4.0, 1.9, 2.2), 2.4, 2.0, 7, 2, .4),
                crag(rng, (3.0, -1.0, -2.0), (3.8, 3.0, -2.6), 2.2, 2.0, 6, 3, .5)]
        rv, rt = remesh(*join(rock), .7 if low else .32, 0)
        rv, rt = decimate(rv + vertex_normals(rv, rt) * (noise3(rv, .7, kind) * .55 + (np.clip(voronoi3(rv, .9) * 2, 0, 1) - .6) * .6)[:, None], rt, 110 if low else 520)
        rv = floor_cut(rv)
        P1, N1, C1, U1, T1 = finish_rock(rv, rt, 80 + kind, 1.0, (.2, .1), ground=0.0, base=(40, 36, 40), light=(96, 86, 80))
        #            root                     end                    half width
        great = [((-3.6, .6, 1.0), (6.6, 9.4, -2.2), 1.05), ((3.4, .5, 1.4), (-5.8, 7.6, -1.4), .85), ((.4, 1.2, -2.4), (1.6, 13.2, 3.4), .95),
                 ((-1.0, 1.0, .6), (-2.6, 10.4, -3.4), .6), ((1.6, 1.0, .2), (7.2, 4.2, 3.8), .55), ((-2.4, .8, -.6), (-7.4, 4.0, 2.6), .42),
                 ((0, 1.4, 1.0), (-1.2, 7.0, 5.2), .38)]
        if kind:
            great = [((x * .8, y, z), (X * -.75, Y * .95, Z * 1.1), r * 1.15) for (x, y, z), (X, Y, Z), r in great]
        beams = great[:5] if low else great
        for i in range(5 if low else 24):                  # the thicket of small needles at their feet
            q = rng.uniform(0, 2 * math.pi); h = rng.uniform(.3, 3.4)
            root = V(math.cos(q) * h, rng.uniform(.6, 2.0), math.sin(q) * h * .8)
            d = V(math.cos(q) + rng.uniform(-.9, .9), rng.uniform(.1, 1.5), math.sin(q) + rng.uniform(-.9, .9))
            d /= np.linalg.norm(d)
            beams = beams + [(root, root + d * rng.uniform(1.2, 3.8), rng.uniform(.1, .3))]
        P = [P1]; N = [N1]; C = [C1]; U = [U1]; T = [T1]; n = len(P1)
        core, edge, tipc = [(lin(62, 66, 66), lin(132, 138, 134), lin(188, 194, 188)), (lin(24, 14, 36), lin(70, 46, 94), lin(146, 112, 168))][kind]
        for i, (a, b, r) in enumerate(beams):
            v, t = beam(rng, a, b, r, low)
            p2, n2, _, _, t2 = split_normals(v, t, np.zeros((len(t), 3)), np.zeros((len(t), 2)), 16)
            a_, b_ = np.asarray(a, float), np.asarray(b, float)
            k = np.clip((p2 - a_) @ (b_ - a_) / ((b_ - a_) @ (b_ - a_)), 0, 1)
            c2 = mix(core, edge, smooth01(.05, .6, k))
            c2 = mix(c2, tipc, smooth01(.75, 1.0, k))
            c2 = c2 * (1 + .9 * noise3(p2, .75, kind + i, 4))[:, None]                     # cloudy inside
            c2 = c2 * (.55 + .6 * np.clip(n2 @ V(.55, .6, .58), 0, 1) + .12 * np.clip(-n2[:, 1], 0, 1))[:, None]   # faces read when unlit
            P.append(p2); N.append(n2); C.append(c2); U.append(np.tile((22.0, 0.0), (len(p2), 1))); T.append(t2 + n); n += len(p2)
        P, N, C, U, T = np.vstack(P), np.vstack(N), np.clip(np.vstack(C), 0, 1), np.vstack(U), np.vstack(T)
        P[:, 1] = np.maximum(P[:, 1], -.6)
        return P, N, C, U, T, info_of(P, materials={"0": "rock", "22": "self-lit crystal (soft: draw at about its own colour)"})
    return make


ROCKS = {'spike1': (spike(0), True), 'spike2': (spike(1), True), 'spike3': (spike(2), True), 'blade1': (blade(0), True), 'blade2': (blade(1), True),
         'fang1': (fang(0), True), 'fang2': (fang(1), True), 'crystal1': (crystal(0), True), 'crystal2': (crystal(1), True)}
