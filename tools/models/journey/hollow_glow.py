"""SKY-180 shining life of the inner world: deep-sea and fungus biology. Dark matter; light (TEXCOORD_0 u = 22) only in
veins, gills, tips and a few bright points. Caps are thin sheets with ragged rims: draw these three double sided."""
import math
import numpy as np
from lib import *
from scenery import unit, UP
import hollow_plants as hp

TAU = 2 * math.pi


def tube_of(p, pts, radii, col, w, sides, samples, lit=False, cap=False):
    v, t = tube([(*a, r, r, r) for a, r in zip(pts, radii)], sides=sides, samples=samples, up=(0, 0, 1), cap=cap)
    col = np.asarray(col)
    if col.ndim == 1:
        col = col * (1 + .35 * noise3(v, 1.9, 3.0))[:, None]
    else:                                                  # (start, end) colours along the tube
        k = np.clip(np.linspace(0, 1, len(v)), 0, 1)
        col = mix(col[0], col[1], k ** 1.6)
    p.add(v, t, vertex_normals(v, t), col, w, lit)


def sheet(p, grid, col, w, lit=False, flip=False):
    """an open thin surface (rows, columns, 3), columns closed round"""
    m, n, _ = grid.shape
    v = grid.reshape(-1, 3)
    t = []
    for i in range(m - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            t += [(a, b, b + n), (a, b + n, a + n)]
    t = np.array(t)
    n_ = vertex_normals(v, t)
    if (n_[:, 1].sum() < 0) != flip:                       # flip=False: faces up; True: faces down
        t = t[:, ::-1]; n_ = -n_
    p.add(v, t, n_, col, w, lit)


def stalk(p, pts, r, col, low, rng, strands=6, samples=4):
    """a bundle of fibres twisting round a core"""
    pts = [np.asarray(q, float) for q in pts]
    tube_of(p, pts, [r * k for k in np.linspace(1.0, .55, len(pts))], col * .6, .25, 5 if low else 8, 1 if low else samples)
    for s in range(0 if low or r < .1 else strands):
        a0 = s * TAU / strands + rng.uniform(-.3, .3)
        out, rad = [], []
        for i, q in enumerate(pts):
            k = i / (len(pts) - 1)
            a = a0 + k * 2.4
            flare = 1.0 + 1.6 * max(0, 1 - k * 5)
            out.append(q + V(math.cos(a), 0, math.sin(a)) * r * (1 - .45 * k) * flare * rng.uniform(.85, 1.15))
            rad.append(r * (.34 - .16 * k) * rng.uniform(.6, 1.3))
        tube_of(p, out, rad, col * rng.uniform(.75, 1.5), .25, 3, samples)


def cap(p, c, R, H, rng, low, top_col, rim_col, gill_col, vein_col, seg=36, veins=9, tilt=(0, 0)):
    """a thin, lopsided, ragged bell. c = its apex"""
    seg = 12 if low else seg
    ang = np.arange(seg) * TAU / seg
    ph = rng.uniform(0, TAU, 3)
    lobe = 1 + .13 * np.sin(ang * 3 + ph[0]) + .08 * np.sin(ang * 5 + ph[1])
    tear = rng.uniform(0, 1, seg)
    tear = np.where(tear > .8, .78 + .1 * rng.uniform(0, 1, seg), 1 + .07 * rng.uniform(-1, 1, seg))
    c = np.asarray(c, float)

    def at(q, a_i, drop=0.0):
        """point of the cap surface: q 0 = apex, 1 = rim"""
        a = ang[a_i]
        r = R * q * (lobe[a_i] ** q) * (tear[a_i] if q > .95 else 1)
        y = -H * (q ** 2.3) + H * .12 * math.sin(a * 4 + ph[2]) * q * q - drop
        d = V(math.cos(a) * r, y, math.sin(a) * r)
        d[1] += d[0] * tilt[0] + d[2] * tilt[1]
        return c + d
    prof = [.04, .55, .85, 1.0] if low else [.03, .25, .45, .63, .78, .945, 1.0]
    top = np.array([[at(q, i) for i in range(seg)] for q in prof])
    qq = np.repeat(prof, seg)
    col = mix(top_col * .6, top_col * 1.15, smooth01(.1, .8, qq)) * (1 + .4 * noise3(top.reshape(-1, 3), 2.6 / R, 4.0))[:, None]
    col = mix(col, rim_col * .55, smooth01(.86, 1.0, qq))
    sheet(p, top[:-1], col[:-seg], .3)
    rim = top[-2:]                                          # the thinnest band lets light through
    sheet(p, rim, np.concatenate([col[-2 * seg:-seg] * .9, rim_col * rng.uniform(.35, 1.0, seg)[:, None]]), .45, True)
    under = np.array([[at(q, i, H * (.09 * (1 - q) + .035)) for i in range(seg)] for q in (.14, .55, .97)])
    u = np.repeat([0, .5, 1], seg)
    sheet(p, under, mix(gill_col * .06, gill_col * .28, u), .35, True, flip=True)
    ng = seg * 2 if seg > 40 else seg                            # gills: thin radial blades, brightest at their outer edge
    for g in range(0 if low else ng):
        i = int(g * seg / ng)
        j = (i + 1) % seg
        f = g * seg / ng - i + rng.uniform(-.1, .1)
        lerp = lambda q, drop: at(q, i, drop) * (1 - f) + at(q, j, drop) * f
        long = g % 2 == 0
        q0 = .15 if long else .55
        deep = H * rng.uniform(.16, .27)
        v = np.array([lerp(q0, H * (.09 * (1 - q0) + .04)), lerp((q0 + .95) / 2, H * .065), lerp(.95, H * .045),
                      lerp((q0 + .95) / 2, H * .08 + deep)])
        t = np.array([(0, 1, 3), (1, 2, 3)])
        n = np.tile((0.0, -1.0, 0.0), (4, 1))
        k = rng.uniform(.6, 1.25)
        p.add(v, t, n, np.array([gill_col * .08, gill_col * .3, gill_col * k, gill_col * .55 * k]), .4, True)
    for s in range(3 if low else veins):                    # forked veins shining through the skin
        i = int((s + rng.uniform(-.3, .3)) * seg / (3 if low else veins)) % seg
        for fork in range(1 if low else 2):
            path, rad = [], []
            for n_, q in enumerate(np.linspace(.08 if not fork else .5, .96, 4)):
                jj = (i + (fork * n_ * (1 if s % 2 else -1)) // 2) % seg
                path.append(at(float(q), jj) + UP * R * .012)
                rad.append(R * .011 * (1 - q * .75))
            tube_of(p, path, rad, np.array([vein_col, vein_col * .35]), .3, 3, 1, True)
    return at


def droplet(p, c, r, col, w, low):
    v, t = ellipsoid(c, r, r * 1.3, r, 4 if low else 6, 3 if low else 4)
    p.add(v, t, vertex_normals(v, t), col, w, True)


def filament(p, top, length, r, rng, col, tip_col, low, bead=0.0):
    a = rng.uniform(0, TAU)
    s = V(math.cos(a), 0, math.sin(a)) * length * .12
    pts = [top, top - UP * length * .35 + s * rng.uniform(.3, 1), top - UP * length * .7 + s * rng.uniform(-.6, .8), top - UP * length + s * rng.uniform(-.5, 1)]
    tube_of(p, pts, [r, r * .7, r * .5, r * .25], np.array([col, col * 1.6]), .85, 3, 1 if low else 2, True)
    if bead:
        droplet(p, pts[-1], bead, tip_col, .95, low)


def mat_ground(p, rng, R, n, low, vein):
    """a dark crust with glowing threads running out of it"""
    for i in range(3 if low else 9):
        a = i * 2.39996
        q = R * .45 * math.sqrt(i / 9)
        r = R * rng.uniform(.22, .4)
        v, t = ellipsoid((math.cos(a) * q, 0, math.sin(a) * q), r, r * .45, r * rng.uniform(.6, 1.1), 6 if low else 10, 4 if low else 6)
        v = v + vertex_normals(v, t) * (noise3(v, 2.2, i) * r * .5)[:, None]
        p.add(v, t, vertex_normals(v, t), mix(lin(26, 22, 30), lin(62, 52, 56), smooth01(-.3, .3, noise3(v, 3.0, 2.0))), 0)
    for i in range(0 if low else n):
        a = i * 2.39996
        d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
        pts = [d * R * k + s * rng.uniform(-.2, .2) * R * k + UP * max(.04, R * (.16 - .2 * k)) for k in (.2, .55, .9, rng.uniform(1.1, 1.6))]
        tube_of(p, pts, [.06, .045, .03, .012], np.array([vein * .8, vein * .1]), 0, 3, 3, True)


DARK_STEM = lin(74, 66, 86)


def glow1(low):
    """a troop of thin bonnets, very uneven, 1 to 8 m, leaning every way"""
    rng = np.random.default_rng(61)
    p = hp.Glade()
    mat_ground(p, rng, 1.9, 9, low, lin(70, 190, 160))
    caps = [(7.8, .95), (6.1, .7), (5.2, .82), (4.4, .5), (3.4, .62), (2.7, .36), (2.2, .42), (1.7, .28), (1.4, .33), (1.1, .2), (.8, .22), (5.6, .34), (3.0, .26)]
    for i, (h, R) in enumerate(caps[:6] if low else caps[:11]):
        a = i * 2.39996 + rng.uniform(-.5, .5)
        d = V(math.cos(a), 0, math.sin(a))
        base = d * rng.uniform(.15, 1.0)
        lean = h * rng.uniform(.08, .34)
        bend = V(rng.uniform(-.3, .3), 0, rng.uniform(-.3, .3))
        top = base + d * lean + UP * h
        pts = [base, base + d * lean * .15 + UP * h * .35 + bend, base + d * lean * .45 + UP * h * .72 + bend * .6, top - UP * R * .2]
        stalk(p, pts, .05 + .11 * R, DARK_STEM, low or h < 2.5, rng, 3, 2)
        cap(p, top + UP * R * .5, R, R * rng.uniform(.75, 1.25), rng, low or h < 1.5, lin(92, 108, 138), lin(88, 148, 156), lin(150, 235, 200),
            lin(90, 215, 190), seg=16 if R > .4 else 11, veins=4, tilt=(rng.uniform(-.25, .25), rng.uniform(-.25, .25)))
        if not low and R > .4:
            for k in range(3):
                q = rng.uniform(0, TAU)
                filament(p, top + V(math.cos(q) * R * .85, -R * .45, math.sin(q) * R * .85), rng.uniform(.5, 1.6), .016, rng, lin(50, 110, 110), lin(230, 255, 220), low, .05)
    return p.finish()


def glow2(low):
    """branching dark antlers whose tips alone shine, with trailing threads: between a coral and a fungus"""
    rng = np.random.default_rng(62)
    p = hp.Glade()
    mat_ground(p, rng, 1.5, 9, low, lin(190, 90, 150))
    skin = lin(84, 56, 76)

    def branch(at, d, length, r, depth):
        mid = at + unit(d + V(rng.uniform(-.5, .5), rng.uniform(-.1, .4), rng.uniform(-.5, .5))) * length * .55
        end = mid + unit(d * .5 + UP * .7 + V(rng.uniform(-.5, .5), 0, rng.uniform(-.5, .5))) * length * .5
        if depth == 0 or (low and depth == 1):
            tube_of(p, [at, mid, end], [r, r * .6, r * .25], skin * (1.1), .5, 3, 1 if low else 2)
            tube_of(p, [mid * .4 + end * .6, end, end + (end - mid) * .25], [r * .5, r * .34, r * .06], np.array([lin(150, 60, 110), lin(255, 190, 210)]), .7, 3, 1, True)
            if rng.uniform() < .4:
                droplet(p, end + (end - mid) * .3, r * .55, lin(255, 226, 232), .75, low)
            if not low and rng.uniform() < .35:
                filament(p, mid, rng.uniform(.6, 1.5), .014, rng, lin(110, 46, 92), lin(255, 200, 220), low, .045)
            return
        tube_of(p, [at, mid, end], [r, r * .8, r * .62], skin * rng.uniform(.8, 1.25), .3, 4 if low else 5, 1 if low else 2)
        for k in range(3 if rng.uniform() < .2 else 2):
            a = rng.uniform(0, TAU)
            branch(end if k < 2 else mid, unit(d + V(math.cos(a), rng.uniform(-.3, .5), math.sin(a)) * .9), length * rng.uniform(.62, .8), r * .6, depth - 1)

    for i, (h, lean) in enumerate([(2.1, .15), (1.6, .9), (1.3, 1.1), (.9, 1.6), (1.1, .8)][:4 if low else 5]):
        a = i * 2.39996
        d = V(math.cos(a), 0, math.sin(a))
        branch(d * .25, unit(UP + d * lean), h, .09 + h * .07, 3)
    return p.finish()


def capplant(low):
    """the great caps: several of very different age on fibrous stems, veiled, about 19 m"""
    rng = np.random.default_rng(63)
    p = hp.Glade()
    mat_ground(p, rng, 4.6, 11, low, lin(80, 190, 165))
    stem = lin(112, 96, 112)
    groups = [(V(0, 0, 0), V(1.8, 18.5, .6), 7.6, 3.6), (V(2.4, 0, 1.8), V(7.2, 9.0, 4.4), 3.6, 2.2), (V(-2.2, 0, 1.0), V(-6.0, 6.2, 3.4), 2.4, 1.9),
              (V(-1.2, 0, -2.4), V(-3.6, 11.5, -4.4), 2.9, 2.6), (V(1.6, 0, -2.0), V(3.8, 3.4, -5.0), 1.3, 1.3), (V(-.5, 0, 2.6), V(-1.0, 2.2, 5.4), .8, .9)]
    for i, (base, top, R, H) in enumerate(groups[:4] if low else groups):
        d = top - base
        side = unit(np.cross(d, V(0, 0, 1)))
        pts = [base - UP * .2, base + d * .22 + side * R * .1 + UP * d[1] * .08, base + d * .55 - side * R * .08 + UP * d[1] * .05, base + d * .97]
        stalk(p, pts, R * .11 + .08, stem, low, rng, 9 if i == 0 else 5, 4 if i == 0 else 3)
        at = cap(p, top + UP * H * .12, R, H, rng, low, lin(134, 88, 112), lin(160, 112, 130), lin(255, 196, 150), lin(110, 225, 200),
                 seg=42 if R > 5 else 22 if R > 2 else 14, veins=13 if R > 5 else 8, tilt=(rng.uniform(-.2, .2), rng.uniform(-.2, .2)))
        for k in range(0 if low else int(R * (4 if i == 0 else 2))):     # the torn veil: threads from the rim
            a = rng.integers(0, 42 if R > 5 else 22 if R > 2 else 14)
            filament(p, at(float(rng.uniform(.75, .98)), int(a), R * .03), rng.uniform(.18, .75) * R, R * .006 + .008, rng,
                     lin(92, 84, 100), lin(255, 224, 190), low, .1 if k % 5 == 0 else 0)
        for k in range(3 if low else int(R * 1.8)):                      # sparse bright pores
            a = int(rng.integers(0, 12 if low else 42 if R > 5 else 22 if R > 2 else 14))
            droplet(p, at(float(rng.uniform(.2, .8)), a) + UP * R * .02, R * rng.uniform(.012, .028), lin(214, 255, 236), .3, low)
    return p.finish()


GLOW = {'glow1': (glow1, True), 'glow2': (glow2, True), 'capplant': (capplant, True)}
