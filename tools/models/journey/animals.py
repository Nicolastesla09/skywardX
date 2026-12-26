"""The five animals. Axes: y up, nose -z, +x is the animal's right. Spine rows are [x, y, z, r_side, r_up, r_down]."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import *

L, R = -1, 1


def zy(rows):
    """[z, y, rx, rup, rdn] rows of a spine in the middle plane"""
    return [[0, y, z, rx, ru, rd] for z, y, rx, ru, rd in rows]


def legtube(pts, side=1, fat=1.0, **kw):
    """pts: [x, y, z, r_side, r_back, r_front]"""
    return tube([[p[0] * side] + list(p[1:3]) + [r * fat for r in p[3:]] for p in pts], up=(0, 0, 1), **kw)


class Animal:
    def __init__(self, low):
        self.low = low
        self.comps = []   # (v, t, kind, part)
        self.legs = []    # (part, spine points (k,4: x y z radius), ytop)

    def add(self, mesh, kind='skin', part=None):
        self.comps.append((mesh[0], mesh[1], kind, part))
        return mesh

    def flat_feet(self, y=0.0):
        """cut the round ends of the legs off level with the ground"""
        v = self.comps[-1][0]
        v[:, 1] = np.maximum(v[:, 1], y)

    def leg(self, part, side, pts, ytop):
        self.legs.append((part, np.array([[p[0] * side, p[1], p[2], (p[3] + p[4] + p[5]) / 3] for p in pts]), ytop))

    def surface_x(self, mesh, y, z, side):
        bvh = BVHTree.FromPolygons(mesh[0].tolist(), mesh[1].tolist())
        h = bvh.ray_cast(Vector((side * 9.0, y, z)), Vector((-side, 0, 0)))
        return h[0].x if h[0] is not None else 0.0

    def surface_y(self, mesh, x, z):
        """underside (first hit from below)"""
        bvh = BVHTree.FromPolygons(mesh[0].tolist(), mesh[1].tolist())
        h = bvh.ray_cast(Vector((x, -5.0, z)), Vector((0, 1, 0)))
        return None if h[0] is None else h[0].y

    def top_y(self, mesh, x, z):
        bvh = BVHTree.FromPolygons(mesh[0].tolist(), mesh[1].tolist())
        h = bvh.ray_cast(Vector((x, 40.0, z)), Vector((0, -1, 0)))
        return None if h[0] is None else h[0].y

    def eyes(self, head, y, z, r, part=5, iris=(150, 95, 20)):
        for s in (L, R):
            x = self.surface_x(head, y, z, s)
            c = V(x - s * r * 0.45, y, z)
            if self.low:
                self.add(ellipsoid(c + V(s * r * .5, 0, 0), r * .7, r * .8, r * .8, 5, 3), 'eye', part)
                continue
            n = 10
            # dark socket, amber ball, black pupil, pale glint
            self.add(ellipsoid(c, r, r, r, n, 7), 'iris', part)
            self.add(ellipsoid(c + V(s * r * 0.62, 0, -r * 0.05), r * 0.46, r * 0.66, r * 0.5, 6, 4), 'eye', part)
            self.add(ellipsoid(c + V(s * r * 1.04, r * 0.3, -r * 0.24), r * 0.13, r * 0.13, r * 0.13, 5, 4), 'glint', part)

    def teeth(self, mesh, zs, xs, size, down=True, part=5):
        if self.low:
            return
        for z, xw, sz in zip(zs, xs, size):
            for s in (L, R):
                x = s * xw
                y = self.surface_y(mesh, x, z) if down else self.top_y(mesh, x, z)
                if y is None:
                    continue
                d = -1 if down else 1
                self.add(cone((x, y - d * 0.04, z), (x * 0.99, y + d * sz, z + sz * 0.18), sz * 0.27, 4, rings=0), 'tooth', part)


# ------------------------------------------------------------------ T. rex
def trex(low):
    a = Animal(low)
    body = [tube(zy([(6.3, 2.95, .02, .02, .02), (5.6, 3.0, .09, .11, .12), (4.4, 3.06, .19, .22, .25), (3.1, 3.1, .31, .36, .44),
                     (1.9, 3.12, .48, .52, .68), (0.9, 3.12, .66, .62, .82), (0.0, 3.08, .68, .66, 1.0), (-0.9, 2.98, .72, .66, 1.12),
                     (-1.75, 3.05, .66, .64, .98), (-2.45, 3.35, .54, .62, .8), (-3.0, 3.72, .44, .54, .64), (-3.45, 3.98, .41, .46, .52),
                     (-3.9, 4.08, .3, .32, .36)]), sides=24, up=(0, 1, 0))]
    # legs in mid stride: left forward, right back
    for part, s, pts in [
        (3, L, [(.42, 3.15, .55, .3, .55, .65), (.66, 2.55, .15, .36, .5, .62), (.76, 1.8, -.72, .24, .27, .3), (.74, 1.25, -.45, .17, .26, .17),
                (.73, .62, -.05, .13, .15, .14), (.73, .2, -.42, .16, .15, .17)]),
        (4, R, [(.42, 3.15, .55, .3, .55, .65), (.66, 2.5, .5, .36, .55, .62), (.76, 1.82, .1, .24, .3, .28), (.74, 1.3, .7, .17, .25, .17),
                (.73, .62, 1.22, .13, .15, .14), (.73, .18, .98, .16, .15, .17)])]:
        body.append(legtube(pts, s, 1.17, sides=14))
        a.leg(part, s, pts, 2.75)
        fx, fz = s * pts[-1][0], pts[-1][2]
        for dx, dz in [(-.3, -.58), (0, -.78), (.3, -.58)]:
            toe = [[fx, .2, fz, .13, .12, .12], [fx + dx * .55, .13, fz + dz * .55, .1, .11, .1], [fx + dx, .09, fz + dz, .065, .075, .075]]
            body.append(tube(toe, sides=9, samples=4))
            a.add(cone((fx + dx, .1, fz + dz), (fx + dx * 1.22, .0, fz + dz - .2), .07, 4 if low else 6, (0, .05, 0)), 'claw', 3 if s == L else 4)
        if not low:
            a.add(cone((fx - s * .12, .42, fz + .12), (fx - s * .22, .22, fz + .3), .05, 4), 'claw', 3 if s == L else 4)
    # small two-fingered arms
    a.arms = []
    for s in (L, R):
        arm = [(.52, 2.62, -1.95, .16, .18, .18), (.72, 2.18, -1.82, .11, .12, .11), (.70, 2.05, -2.15, .075, .08, .08), (.68, 2.04, -2.42, .07, .07, .07)]
        body.append(legtube(arm, s, sides=10, samples=4))
        a.arms.append(np.array([[p[0] * s, p[1], p[2]] for p in arm[1:]]))
        for dx in (-.07, .07):
            a.add(tube([[s * .68 + dx * .5, 2.04, -2.4, .04, .04, .04], [s * .68 + dx, 1.98, -2.6, .032, .032, .032]], sides=6, samples=2), 'skin', 0)
            a.add(cone((s * .68 + dx, 1.98, -2.58), (s * .68 + dx * 1.2, 1.82, -2.7), .035, 4, (0, .03, -.02)), 'claw', 0)
    a.add(organic(body, .1 if low else .045, 620 if low else 8200, 7, .018, 2.6, 0 if low else .016, 6.0))
    # head: deep, long, boxy snout
    head = [tube(zy([(-3.45, 4.12, .34, .38, .34), (-3.95, 4.24, .50, .46, .36), (-4.4, 4.2, .38, .40, .34), (-4.85, 4.13, .27, .36, .28),
                     (-5.3, 4.08, .235, .30, .24), (-5.55, 4.01, .16, .2, .17)]), sides=20, expo=2.6)]
    for s in (L, R):
        # brow hornlets and the ridge along the snout
        head.append(tube([[s * .34, 4.55, -3.9, .09, .09, .09], [s * .36, 4.66, -4.25, .12, .1, .1], [s * .27, 4.52, -4.6, .06, .06, .06]], sides=8, samples=4))
        head.append(tube([[s * .12, 4.46, -4.55, .08, .07, .07], [s * .12, 4.38, -5.3, .07, .07, .07]], sides=8, samples=4))
        head.append(tube([[s * .33, 3.95, -3.6, .16, .22, .22], [s * .27, 3.98, -4.3, .12, .14, .13]], sides=10, samples=4))
    hm = organic(head, .09 if low else .024, 260 if low else 2900, 4, .012, 5.0, 0 if low else .012, 11.0)
    a.add(hm, 'head', 5)
    jaw = [tube(zy([(-3.55, 3.82, .30, .2, .26), (-4.05, 3.60, .29, .14, .24), (-4.6, 3.50, .2, .11, .17), (-5.15, 3.47, .15, .1, .14), (-5.4, 3.48, .08, .06, .09)]), sides=16, expo=2.4)]
    jm = organic(jaw, .08 if low else .024, 130 if low else 950, 3, .008, 5.0)
    a.add(jm, 'jaw', 9)
    # mouth floor/throat so the gape is dark, not see-through
    a.add(tube(zy([(-3.55, 4.0, .24, .1, .08), (-4.3, 3.9, .12, .06, .04)]), sides=5 if low else 8, samples=1 if low else 3), 'mouth', 5)
    zs = np.linspace(-4.2, -5.42, 9)
    xs = np.interp(zs, [-5.45, -5.3, -4.85, -4.4], [.08, .17, .2, .28])
    sz = [.15, .21, .26, .28, .24, .2, .18, .15, .11]
    a.teeth(hm, zs, xs, sz, True, 5)
    zj = np.linspace(-4.3, -5.3, 7)
    a.teeth(jm, zj, np.interp(zj, [-5.3, -5.0, -4.3], [.08, .12, .19]), [.1, .13, .15, .16, .14, .12, .1], False, 9)
    a.eyes(hm, 4.36, -4.13, .095)
    a.neck = (-2.0, -3.5); a.tail = (1.5, 6.3)
    a.headscale = ((1.12, 1.18, 1.13), (0, 4.05, -3.55)); a.hinge = (-3.7, -4.2)
    a.spine = np.array([[0, 3.1, z, r] for z, r in [(6.5, .05), (4.4, .22), (1.9, .56), (0, .8), (-1.75, .72), (-3.0, .42)]])
    a.spine[:, 1] = [2.95, 3.06, 3.05, 2.9, 2.9, 3.6]
    a.pivots = {3: (-.55, 3.05, .55), 4: (.55, 3.05, .55), 5: (0, 3.2, -2.0), 6: (0, 3.1, 1.5), 9: (0, 3.82, -3.7)}

    def paint(P, N, nz):
        col = countershade(P, N, nz, lin(78, 62, 42), lin(112, 84, 52), lin(186, 160, 118))
        stripe = smooth01(.12, .45, np.sin(P[:, 2] * 4.2 + nz * 3.0 + P[:, 1] * 1.3)) * smooth01(2.5, 3.35, P[:, 1]) * smooth01(-.1, .5, N[:, 1] + .35)
        col = mix(col, lin(44, 33, 24), stripe * .85 * (P[:, 2] > -3.4))
        brow = smooth01(4.5, 4.7, P[:, 1]) * smooth01(.2, .3, np.abs(P[:, 0])) * (P[:, 2] < -3.7)
        col = mix(col, lin(128, 62, 40), brow * .55)
        nostril = np.linalg.norm((P - V(0, 4.24, -5.3)) * V(.3, 1, 1), axis=1)
        col = mix(col, lin(25, 14, 10), 1 - smooth01(.07, .12, nostril))
        col = mix(col, lin(45, 32, 22), 1 - smooth01(.1, .5, P[:, 1]))
        return col
    a.paint = paint
    a.gape = (3.35, 4.05)
    return a


def countershade(P, N, nz, back, flank, belly):
    col = mix(belly, flank, smooth01(-.55, .05, N[:, 1] + nz * .35))
    col = mix(col, back, smooth01(.15, .85, N[:, 1] + nz * .45))
    return col * (1 + nz * .28)[:, None]


# ------------------------------------------------------------------ Triceratops
def triceratops(low):
    a = Animal(low)
    body = [tube(zy([(4.1, 1.35, .02, .02, .02), (3.3, 1.65, .13, .14, .16), (2.4, 2.0, .34, .34, .38), (1.6, 2.22, .66, .55, .62),
                     (0.8, 2.22, .98, .72, .85), (-0.1, 2.02, 1.08, .78, 1.0), (-1.0, 1.9, .92, .78, .86), (-1.65, 1.9, .66, .66, .66),
                     (-2.15, 1.92, .48, .5, .52), (-2.6, 1.9, .34, .36, .4)]), sides=24)]
    for part, s, pts, ytop in [
        (1, L, [(.6, 2.0, -1.1, .3, .4, .4), (.86, 1.4, -.95, .27, .36, .3), (.93, .9, -.95, .2, .22, .22), (.9, .45, -1.25, .17, .18, .18), (.9, .14, -1.35, .22, .22, .24)], 1.6),
        (2, R, [(.6, 2.0, -1.1, .3, .4, .4), (.86, 1.38, -.78, .27, .36, .3), (.93, .9, -.72, .2, .22, .22), (.9, .45, -.85, .17, .18, .18), (.9, .14, -.95, .22, .22, .24)], 1.6),
        (3, L, [(.45, 2.3, 1.05, .35, .55, .6), (.78, 1.7, 1.0, .36, .5, .55), (.86, 1.15, .78, .24, .26, .28), (.84, .6, 1.25, .18, .2, .18), (.84, .15, 1.15, .24, .24, .27)], 1.75),
        (4, R, [(.45, 2.3, 1.05, .35, .55, .6), (.78, 1.7, .75, .36, .5, .55), (.86, 1.15, .42, .24, .26, .28), (.84, .6, .9, .18, .2, .18), (.84, .15, .78, .24, .24, .27)], 1.75)]:
        body.append(legtube(pts, s, sides=14))
        a.leg(part, s, pts, ytop)
        fx, fz = s * pts[-1][0], pts[-1][2]
        for ang in (-55, -18, 18, 55):
            q = np.radians(ang)
            a.add(cone((fx + .18 * np.sin(q), .14, fz - .18 * np.cos(q)), (fx + .32 * np.sin(q), .0, fz - .32 * np.cos(q)), .075, 4 if low else 6, rings=0), 'hoof', part)
    a.add(organic(body, .11 if low else .045, 470 if low else 7200, 8, .02, 2.4, 0 if low else .015, 5.0))
    a.flat_feet()
    # skull: deep at the back, narrowing to a hooked parrot beak
    head = [tube(zy([(-2.25, 2.02, .42, .40, .42), (-2.75, 1.92, .50, .44, .46), (-3.15, 1.72, .34, .38, .38), (-3.55, 1.52, .21, .3, .28),
                     (-3.85, 1.34, .14, .22, .18)]), sides=20, up=(0, .85, -.5))]
    for s in (L, R):
        head.append(tube([[s * .36, 1.75, -2.55, .2, .24, .24], [s * .55, 1.55, -2.8, .1, .12, .12], [s * .68, 1.42, -2.9, .02, .02, .02]], sides=10, samples=4))  # cheek horn
        head.append(tube([[s * .3, 2.2, -2.75, .17, .14, .14], [s * .33, 2.3, -3.0, .12, .12, .12]], sides=10, samples=3))  # brow boss
    hm = organic(head, .09 if low else .026, 260 if low else 2300, 4, .012, 5.0, 0 if low else .014, 9.0)
    a.add(hm, 'head', 5)
    a.add(tube(zy([(-3.72, 1.45, .15, .2, .14), (-3.93, 1.28, .11, .15, .1), (-4.02, 1.05, .05, .07, .05), (-3.99, .9, .008, .008, .008)]), sides=5 if low else 12, samples=1 if low else 5, up=(0, .5, -.85)), 'beak', 5)
    jm = organic([tube(zy([(-2.45, 1.54, .36, .24, .3), (-3.05, 1.37, .25, .19, .22), (-3.55, 1.23, .13, .11, .13)]), sides=14)], .09 if low else .025, 90 if low else 600, 3, .008, 5.0)
    a.add(jm, 'jaw', 9)
    a.add(cone((0, 1.19, -3.5), (0, 1.06, -3.82), .11, 6 if low else 10, (0, -.02, 0), 2), 'beak', 9)
    # the frill: a solid fan leaning back over the neck
    m, n = (3, 9) if low else (9, 33)
    grid = np.empty((m, n, 3))
    for i, u in enumerate(np.linspace(0, 1, m)):
        for j, th in enumerate(np.linspace(-2.25, 2.25, n)):
            scal = 1 + (0.035 * abs(np.sin((j / (n - 1)) * np.pi * 9)) - 0.02) * u
            r = (.16 + 1.22 * u) * scal
            x = r * np.sin(th) * 0.98
            y = 2.14 + r * np.cos(th) * 0.9
            z = -2.55 + u * (0.55 + 0.42 * max(np.cos(th), 0)) - 0.14 * np.sin(th) ** 2 * u
            grid[i, j] = (x, y, z)
    th_grid = np.linspace(.2, .075, m)[:, None] * np.ones((1, n))
    a.add(slab(grid, th_grid), 'frill', 5)
    if not low:
        for k, th in enumerate(np.linspace(-1.95, 1.95, 13)):
            r = 1.37
            x, y = r * np.sin(th) * .98, 2.14 + r * np.cos(th) * .9
            z = -2.55 + .55 + .42 * max(np.cos(th), 0) - .14 * np.sin(th) ** 2
            a.add(cone((x * .97, 2.14 + (y - 2.14) * .97, z), (x * 1.09, 2.14 + (y - 2.14) * 1.09, z + .03), .085, 5, rings=0), 'horn', 5)
    # horns: two long ones over the eyes, one short on the nose
    for s in (L, R):
        a.add(tube([[s * .27, 2.22, -2.85, .14, .14, .14], [s * .37, 2.62, -3.05, .11, .11, .11], [s * .43, 2.95, -3.48, .068, .068, .068], [s * .45, 3.02, -4.0, .006, .006, .006]],
                   sides=5 if low else 12, samples=1 if low else 7), 'horn', 5)
    a.add(tube([[0, 1.82, -3.5, .12, .13, .13], [0, 2.08, -3.64, .08, .08, .08], [0, 2.34, -3.66, .008, .008, .008]], sides=6 if low else 10, samples=2 if low else 5, up=(0, 0, -1)), 'horn', 5)
    a.eyes(hm, 2.04, -2.93, .085)
    a.neck = (-1.45, -2.3); a.tail = (1.6, 4.1); a.hinge = (-2.55, -3.0)
    a.spine = np.array([[0, y, z, r] for z, y, r in [(4.1, 1.35, .05), (2.4, 2.0, .38), (.8, 2.2, .9), (-.1, 1.9, 1.0), (-1.65, 1.9, .66), (-2.6, 1.9, .38)]])
    a.pivots = {1: (-.75, 1.75, -1.1), 2: (.75, 1.75, -1.1), 3: (-.7, 2.05, 1.05), 4: (.7, 2.05, 1.05), 5: (0, 1.95, -1.55), 6: (0, 2.15, 1.6), 9: (0, 1.5, -2.55)}

    def paint(P, N, nz):
        col = countershade(P, N, nz, lin(80, 68, 52), lin(124, 106, 80), lin(184, 164, 128))
        blotch = smooth01(.1, .4, noise3(P, 1.7, 5.0)) * smooth01(1.5, 2.3, P[:, 1])
        col = mix(col, lin(62, 46, 32), blotch * .75)
        col = mix(col, lin(62, 52, 40), 1 - smooth01(.1, .8, P[:, 1]))
        nostril = np.linalg.norm((P - V(0, 1.6, -3.62)) * V(.25, 1, 1), axis=1)
        col = mix(col, lin(28, 18, 12), 1 - smooth01(.07, .12, nostril))
        return col

    def frill_paint(P, N, nz):
        col = countershade(P, N, nz, lin(100, 80, 58), lin(132, 106, 76), lin(160, 136, 104))
        r = np.hypot(P[:, 0], P[:, 1] - 2.14)
        col = mix(col, lin(150, 70, 38), smooth01(.45, .75, r) * (1 - smooth01(1.05, 1.25, r)) * .75)
        col = mix(col, lin(62, 36, 26), 1 - smooth01(.2, .34, np.hypot(np.abs(P[:, 0]) - .66, P[:, 1] - 2.62)))
        col = mix(col, lin(196, 160, 112), (1 - smooth01(.1, .15, np.hypot(np.abs(P[:, 0]) - .66, P[:, 1] - 2.62))) * .7)
        col = mix(col, lin(192, 170, 128), smooth01(1.2, 1.34, r))
        return col
    a.paint = paint; a.frill_paint = frill_paint
    a.gape = (-9, -9)
    return a


# ------------------------------------------------------------------ Edmontosaurus
def edmontosaurus(low):
    a = Animal(low)
    body = [tube(zy([(5.9, 2.45, .02, .04, .04), (4.9, 2.62, .07, .2, .2), (3.6, 2.82, .17, .42, .42), (2.3, 2.95, .38, .66, .68),
                     (1.1, 2.98, .68, .76, .92), (0.0, 2.72, .82, .8, 1.08), (-1.0, 2.5, .74, .74, .98), (-1.85, 2.52, .52, .62, .72),
                     (-2.5, 2.85, .32, .44, .48), (-2.95, 3.32, .23, .3, .34), (-3.35, 3.7, .19, .24, .26), (-3.75, 3.78, .16, .18, .18)]), sides=24)]
    for part, s, pts, ytop in [
        (1, L, [(.42, 2.4, -1.55, .2, .3, .3), (.62, 1.75, -1.4, .17, .24, .22), (.6, 1.25, -1.38, .12, .14, .13), (.58, .6, -1.8, .085, .095, .095), (.58, .12, -1.9, .12, .12, .12)], 1.95),
        (2, R, [(.42, 2.4, -1.55, .2, .3, .3), (.62, 1.75, -1.3, .17, .24, .22), (.6, 1.25, -1.2, .12, .14, .13), (.58, .6, -1.35, .085, .095, .095), (.58, .12, -1.45, .12, .12, .12)], 1.95),
        (3, L, [(.4, 3.0, 1.0, .3, .55, .6), (.66, 2.35, .7, .34, .46, .56), (.78, 1.65, .15, .19, .22, .26), (.74, .95, .72, .13, .18, .14), (.72, .5, .75, .11, .13, .12), (.72, .18, .5, .15, .15, .17)], 2.3),
        (4, R, [(.4, 3.0, 1.0, .3, .55, .6), (.66, 2.35, 1.05, .34, .46, .56), (.78, 1.65, .7, .19, .22, .26), (.74, .95, 1.4, .13, .18, .14), (.72, .5, 1.45, .11, .13, .12), (.72, .18, 1.2, .15, .15, .17)], 2.3)]:
        body.append(legtube(pts, s, 1.5 if part < 3 else 1.18, sides=14))
        a.leg(part, s, pts, ytop)
        fx, fz = s * pts[-1][0], pts[-1][2]
        if part > 2:
            for dx, dz in [(-.22, -.34), (0, -.46), (.22, -.34)]:
                body.append(tube([[fx, .18, fz, .11, .1, .1], [fx + dx, .08, fz + dz, .08, .07, .07]], sides=9, samples=4))
                a.add(cone((fx + dx * .95, .08, fz + dz * .95), (fx + dx * 1.3, .0, fz + dz * 1.35), .075, 4 if low else 6, rings=0), 'hoof', part)
        else:
            a.add(cone((fx, .12, fz - .07), (fx, .0, fz - .24), .1, 6, rings=0), 'hoof', part)
    a.add(organic(body, .1 if low else .042, 740 if low else 9000, 8, .017, 2.6, 0 if low else .012, 5.0))
    head = [tube(zy([(-3.55, 3.80, .22, .25, .27), (-4.0, 3.74, .24, .24, .32), (-4.4, 3.58, .18, .22, .25), (-4.7, 3.44, .17, .15, .15),
                     (-4.9, 3.34, .31, .11, .1), (-5.06, 3.3, .28, .09, .08)]), sides=20)]
    hm = organic(head, .08 if low else .02, 260 if low else 2400, 3, .008, 6.0, 0 if low else .008, 12.0)
    a.add(hm, 'head', 5)
    jm = organic([tube(zy([(-3.75, 3.46, .17, .15, .2), (-4.3, 3.33, .13, .11, .16), (-4.68, 3.23, .16, .07, .09), (-4.94, 3.2, .25, .05, .06)]), sides=14)], .08 if low else .018, 90 if low else 700, 2)
    a.add(jm, 'jaw', 9)
    a.add(tube([[0, 3.92, -3.58, .02, .02, .02], [0, 3.99, -3.76, .085, .14, .12], [0, 3.98, -3.98, .075, .12, .12], [0, 3.88, -4.14, .02, .02, .02]], sides=8 if low else 14, samples=3 if low else 6), 'comb', 5)
    a.eyes(hm, 3.84, -3.99, .065)
    a.neck = (-1.8, -3.55); a.tail = (1.7, 5.9)
    a.headscale = ((1.15, 1.15, 1.05), (0, 3.75, -3.6)); a.hinge = (-3.85, -4.3)
    a.spine = np.array([[0, y, z, r] for z, y, r in [(5.9, 2.45, .05), (3.6, 2.8, .4), (1.1, 2.9, .85), (-1.0, 2.4, .9), (-2.5, 2.85, .4), (-3.35, 3.7, .22)]])
    a.pivots = {1: (-.55, 2.2, -1.55), 2: (.55, 2.2, -1.55), 3: (-.6, 2.7, .95), 4: (.6, 2.7, .95), 5: (0, 2.65, -1.8), 6: (0, 2.95, 1.7), 9: (0, 3.55, -3.85)}

    def paint(P, N, nz):
        col = countershade(P, N, nz, lin(66, 76, 48), lin(114, 116, 80), lin(192, 178, 134))
        stripe = smooth01(.25, .6, np.sin(P[:, 2] * 3.6 + nz * 3.5)) * smooth01(2.3, 3.2, P[:, 1]) * smooth01(-.15, .5, N[:, 1] + .3)
        col = mix(col, lin(42, 46, 30), stripe * .8 * (P[:, 2] > -3.3))
        col = mix(col, lin(58, 54, 38), 1 - smooth01(.1, .8, P[:, 1]))
        col = mix(col, lin(48, 40, 30), smooth01(4.68, 4.82, -P[:, 2]))       # horny bill
        nostril = np.linalg.norm((P - V(0, 3.5, -4.62)) * V(.25, 1, 1), axis=1)
        col = mix(col, lin(24, 18, 12), 1 - smooth01(.05, .09, nostril))
        line = (1 - smooth01(.015, .045, np.abs(P[:, 1] - np.interp(P[:, 2], [-5.2, -4.4, -3.9], [3.23, 3.42, 3.56])))) * (P[:, 2] < -3.9)
        return mix(col, lin(34, 24, 18), line)
    a.paint = paint
    a.gape = (-9, -9)
    return a


# ------------------------------------------------------------------ Alamosaurus
def alamosaurus(low):
    a = Animal(low)
    body = [tube(zy([(12.8, 2.0, .05, .05, .05), (11.0, 2.35, .2, .22, .24), (8.8, 3.0, .43, .48, .54), (6.6, 3.95, .76, .84, .94),
                     (4.6, 4.65, 1.14, 1.18, 1.35), (2.8, 5.0, 1.6, 1.3, 1.55), (0.8, 4.85, 1.95, 1.55, 2.1), (-1.2, 5.1, 1.6, 1.45, 1.8),
                     (-2.7, 5.6, 1.08, 1.2, 1.35), (-4.3, 6.65, .8, .94, 1.08), (-6.3, 8.05, .62, .72, .82), (-8.3, 9.45, .5, .56, .62),
                     (-10.1, 10.55, .4, .43, .45), (-11.3, 11.05, .31, .33, .33), (-11.8, 11.15, .24, .24, .24)]), sides=26, samples=7)]
    for part, s, pts, ytop in [
        (1, L, [(.9, 5.1, -1.9, .6, .8, .8), (1.3, 3.7, -1.85, .54, .66, .62), (1.38, 2.5, -1.8, .38, .46, .42), (1.35, 1.2, -2.2, .34, .36, .36), (1.35, .25, -2.3, .44, .42, .44)], 3.9),
        (2, R, [(.9, 5.1, -1.9, .6, .8, .8), (1.3, 3.7, -1.7, .54, .66, .62), (1.38, 2.5, -1.55, .38, .46, .42), (1.35, 1.2, -1.6, .34, .36, .36), (1.35, .25, -1.7, .44, .42, .44)], 3.9),
        (3, L, [(.8, 5.1, 2.7, .65, 1.05, 1.05), (1.3, 3.65, 2.45, .65, .88, .9), (1.42, 2.55, 2.1, .46, .56, .52), (1.38, 1.2, 2.55, .38, .44, .4), (1.38, .28, 2.45, .5, .5, .54)], 3.7),
        (4, R, [(.8, 5.1, 2.7, .65, 1.05, 1.05), (1.3, 3.65, 2.75, .65, .88, .9), (1.42, 2.55, 2.65, .46, .56, .52), (1.38, 1.2, 3.2, .38, .44, .4), (1.38, .28, 3.15, .5, .5, .54)], 3.7)]:
        body.append(legtube(pts, s, 1.28, sides=16))
        a.leg(part, s, pts, ytop)
        fx, fz = s * pts[-1][0], pts[-1][2]
        for ang in (-40, 0, 40) if part > 2 else (0,):
            q = np.radians(ang - s * 10)
            a.add(cone((fx + .38 * np.sin(q), .2, fz - .38 * np.cos(q)), (fx + .66 * np.sin(q), .0, fz - .66 * np.cos(q)), .13, 4 if low else 6, rings=0), 'hoof', part)
    a.add(organic(body, .22 if low else .085, 1150 if low else 10800, 8, .04, 1.2, 0 if low else .025, 3.0))
    a.flat_feet()
    head = [tube(zy([(-11.55, 11.18, .27, .3, .24), (-12.05, 11.14, .29, .33, .22), (-12.55, 10.92, .2, .2, .16), (-12.95, 10.72, .18, .11, .09), (-13.15, 10.66, .12, .07, .05)]), sides=20)]
    hm = organic(head, .09 if low else .026, 220 if low else 1900, 4, .01, 4.0, 0 if low else .012, 9.0)
    a.add(hm, 'head', 5)
    jm = organic([tube(zy([(-11.8, 10.94, .2, .12, .16), (-12.45, 10.75, .16, .09, .11), (-13.05, 10.62, .12, .05, .06)]), sides=12)], .08 if low else .024, 70 if low else 450, 2)
    a.add(jm, 'jaw', 9)
    a.eyes(hm, 11.24, -12.13, .085)
    a.neck = (-2.4, -11.5); a.tail = (3.6, 12.8)
    a.headscale = ((1.3, 1.3, 1.18), (0, 11.1, -11.6)); a.hinge = (-11.9, -12.4)
    a.spine = np.array([[0, y, z, r] for z, y, r in [(12.8, 2.0, .1), (8.8, 3.0, .4), (4.6, 4.6, 1.1), (.8, 4.6, 1.8), (-2.7, 5.55, 1.2), (-6.3, 8.0, .6), (-11.3, 11.0, .3)]])
    a.pivots = {1: (-1.2, 4.5, -1.85), 2: (1.2, 4.5, -1.85), 3: (-1.15, 4.6, 2.65), 4: (1.15, 4.6, 2.65), 5: (0, 5.5, -2.4), 6: (0, 4.7, 3.6), 9: (0, 10.9, -11.9)}

    def paint(P, N, nz):
        col = countershade(P, N, nz, lin(92, 80, 66), lin(132, 118, 98), lin(180, 164, 138))
        mott = smooth01(.0, .45, noise3(P, .9, 9.0)) * smooth01(4.2, 6.0, P[:, 1])
        col = mix(col, lin(64, 52, 42), mott * .65)
        band = smooth01(.4, .75, np.sin(P[:, 2] * 2.0 + nz * 3)) * smooth01(-.1, .5, N[:, 1]) * (np.abs(P[:, 2] - 1) > 4)
        col = mix(col, lin(68, 54, 44), band * .55)
        col = mix(col, lin(90, 78, 62), 1 - smooth01(.1, 1.3, P[:, 1]))
        line = (1 - smooth01(.02, .05, np.abs(P[:, 1] - np.interp(P[:, 2], [-13.2, -12.5, -11.9], [10.62, 10.76, 10.96])))) * (P[:, 2] < -12.0)
        col = mix(col, lin(40, 30, 24), line)
        nostril = np.linalg.norm((P - V(0, 11.22, -12.55)) * V(.3, 1, 1), axis=1)
        return mix(col, lin(34, 26, 20), 1 - smooth01(.06, .1, nostril))
    a.paint = paint
    a.gape = (-9, -9)
    return a


# ------------------------------------------------------------------ Quetzalcoatlus (flying; origin at the centre of the body)
def quetzalcoatlus(low):
    a = Animal(low)
    body = [tube(zy([(1.45, -.02, .02, .02, .02), (1.05, -.02, .09, .09, .09), (.55, -.01, .25, .23, .25), (0.0, 0.0, .36, .3, .42),
                     (-.55, .03, .34, .32, .38), (-1.0, .12, .2, .23, .24), (-1.7, .27, .14, .16, .16), (-2.6, .4, .115, .13, .13),
                     (-3.25, .47, .115, .13, .13)]), sides=18)]
    a.add(organic(body, .07 if low else .025, 260 if low else 3200, 5, .006, 5.0))
    head = [tube(zy([(-3.1, .48, .13, .16, .13), (-3.45, .53, .16, .2, .16), (-3.9, .53, .12, .18, .1), (-4.6, .47, .068, .11, .055),
                     (-5.3, .41, .033, .05, .025), (-5.8, .37, .006, .006, .006)]), sides=12 if low else 18, samples=3 if low else 8)]
    if low:
        hm = a.add(tube(zy([(-3.1, .48, .13, .16, .13), (-3.6, .53, .15, .2, .15), (-4.6, .47, .068, .11, .055), (-5.8, .37, .006, .006, .006)]), sides=7, samples=2), 'head', 5)
    else:
        hm = a.add(organic(head, .016, 1700, 2, .003, 8.0), 'head', 5)
    jm = tube(zy([(-3.35, .35, .1, .05, .09), (-3.95, .32, .075, .03, .065), (-4.7, .32, .043, .02, .04), (-5.7, .335, .006, .006, .006)]), sides=6 if low else 12, samples=2 if low else 7)
    a.add(jm, 'jaw', 9)
    # crest: thin rounded blade over the back of the skull
    m, n = 4, 5 if low else 14
    grid = np.empty((m, n, 3))
    for i, u in enumerate(np.linspace(0, 1, m)):
        for j, w in enumerate(np.linspace(0, 1, n)):
            z = -4.15 + 1.45 * w
            top = .63 + .42 * np.sin(np.pi * min(w * .82 + .02, 1)) ** 1.2 + .06 * w
            base = .58
            grid[i, j] = (0, base + (top - base) * u, z + .15 * u * w)
    a.add(slab(grid, np.linspace(.07, .02, m)[:, None] * np.ones((1, n))), 'crest', 5)
    # wings
    sides = 5 if low else 9
    for s, part in ((L, 7), (R, 8)):
        def tb(rows, sm=3 if low else 7):
            return tube([[s * r[0], r[1], r[2], r[3], r[3], r[3]] for r in rows], sides=sides, samples=1 if low else sm, cap=not low)
        a.add(tb([(.22, .12, -.45, .17), (.75, .24, -.25, .12), (1.3, .34, -.1, .085)]), 'skin', part)
        a.add(tb([(1.3, .34, -.1, .085), (1.8, .38, -.4, .065), (2.25, .4, -.7, .06)]), 'skin', part)
        a.add(tb([(2.25, .4, -.7, .058), (3.1, .38, -.42, .042), (4.1, .3, -.05, .028), (5.25, .16, .62, .006)]), 'bone', part)
        for k, (ex, ez) in enumerate([] if low else [(2.28, -1.02), (2.45, -.98), (2.6, -.92)]):
            a.add(tb([(2.25, .4, -.7, .03), (ex, .37, ez, .012)], 2), 'bone', part)
            if not low:
                a.add(cone((s * ex, .37, ez), (s * (ex + .02), .31, ez - .1), .016, 4, rings=0), 'claw', part)
        if not low:
            a.add(cone((s * 2.25, .4, -.72), (s * 1.95, .42, -.85), .022, 4, rings=0), 'claw', part)
        # membrane: leading edge along the arm, trailing edge sweeping from the tip to the ankle
        lead = np.array([(.2, .1, -.45), (1.3, .34, -.1), (2.25, .39, -.68), (3.1, .37, -.41), (4.1, .29, -.04), (5.25, .16, .62)])
        trail = np.array([(.5, -.14, 1.95), (1.15, .06, 1.08), (2.2, .2, .62), (3.1, .24, .55), (4.15, .22, .55), (5.25, .16, .63)])
        lx = [.2, 1.3, 2.25, 3.1, 4.1, 5.25]
        m, n = (2, 8) if low else (6, 30)
        grid = np.empty((m, n, 3))
        for j, q in enumerate(np.linspace(0, 1, n)):
            xl = .2 + q * 5.05
            p0 = np.array([np.interp(xl, lx, lead[:, k]) for k in range(3)])
            qs = np.linspace(0, 1, 6)
            p1 = np.array([np.interp(q, qs, trail[:, k]) for k in range(3)])
            for i, u in enumerate(np.linspace(0, 1, m)):
                p = p0 * (1 - u) + p1 * u
                p[1] += .05 * np.sin(np.pi * u) * (1 - q)      # a little camber
                grid[i, j] = (s * p[0], p[1], p[2])
        a.add(slab(grid, .022), 'membrane', part)
        # front membrane between shoulder and wrist
        m, n = (2, 4) if low else (3, 10)
        grid = np.empty((m, n, 3))
        for j, q in enumerate(np.linspace(0, 1, n)):
            xl = .2 + q * 2.05
            p0 = np.array([np.interp(xl, lx, lead[:, k]) for k in range(3)])
            p1 = np.array([xl, .1 + .3 * q, -.55 - .2 * q - .2 * np.sin(np.pi * q)])
            for i, u in enumerate(np.linspace(0, 1, m)):
                p = p0 * (1 - u) + p1 * u
                grid[i, j] = (s * p[0], p[1], p[2])
        a.add(slab(grid, .022), 'membrane', part)
        # legs trail behind; part 0: they hold the back edge of the membrane, so no gait may swing them
        leg = [[s * .2, -.08, .55, .11, .12, .12], [s * .34, -.13, 1.2, .07, .07, .07], [s * .5, -.15, 1.95, .04, .04, .04], [s * .55, -.17, 2.35, .03, .025, .025]]
        a.add(tube(leg, sides=sides, samples=1 if low else 5, cap=not low), 'legs', 0)
        for dx in () if low else (-.08, 0, .08):
            a.add(tube([[s * .55, -.17, 2.33, .016, .016, .016], [s * (.55 + dx), -.19, 2.6, .006, .006, .006]], sides=4, samples=1), 'legs', 0)
    a.eyes(hm, .57, -3.62, .062)
    a.pivots = {5: (0, .1, -.9), 6: (0, 0, 1.0), 7: (-.3, .14, -.4), 8: (.3, .14, -.4), 9: (0, .37, -3.4)}
    a.neck = (-.85, -3.1); a.tail = (.95, 1.45); a.hinge = (-3.4, -3.9)
    a.flyer = True

    def paint(P, N, nz):
        col = countershade(P, N, nz, lin(150, 132, 112), lin(196, 184, 160), lin(226, 218, 196))
        col = mix(col, lin(212, 168, 96), smooth01(3.75, 4.3, -P[:, 2]))           # beak
        col = mix(col, lin(92, 56, 34), smooth01(5.0, 5.7, -P[:, 2]) * .8)
        mask = (1 - smooth01(.1, .22, np.linalg.norm((P - V(0, .57, -3.62)) * V(0, 1.3, .8), axis=1)))
        col = mix(col, lin(48, 36, 30), mask)
        return mix(col, lin(86, 70, 58), smooth01(1.0, 1.5, P[:, 2]))

    def membrane_paint(P, N, nz):
        x = np.abs(P[:, 0])
        col = mix(lin(172, 126, 96), lin(150, 108, 84), smooth01(-.3, .5, N[:, 1]))
        col = mix(col, lin(64, 46, 38), smooth01(2.6, 4.2, x + nz * .5))
        band = smooth01(.35, .7, np.sin(x * 7.0 + nz * 2)) * smooth01(2.0, 3.0, x)
        col = mix(col, lin(220, 204, 172), band * .35 * (1 - smooth01(4.2, 5.0, x)))
        return col * (1 + nz * .2)[:, None]
    a.paint = paint; a.membrane_paint = membrane_paint
    a.gape = (-9, -9)
    return a


ANIMALS = {f.__name__: f for f in (alamosaurus, trex, triceratops, edmontosaurus, quetzalcoatlus)}

PART_NAMES = ['body', 'front left leg', 'front right leg', 'hind left leg', 'hind right leg', 'neck+head', 'tail', 'left wing', 'right wing', 'jaw']


def seg_dist(P, pts, radii):
    """distance to a polyline with radii (negative inside)"""
    best = np.full(len(P), 1e9)
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        d = b - a
        t = np.clip((P - a) @ d / (d @ d), 0, 1)
        r = radii[i] * (1 - t) + radii[i + 1] * t
        best = np.minimum(best, np.linalg.norm(P - (a + t[:, None] * d), axis=1) - r)
    return best


def motion(a, P, part):
    """(part id, weight) per vertex of one component, from position only"""
    n = len(P)
    U = np.zeros((n, 2))
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    flyer = getattr(a, 'flyer', False)
    if part == 9:
        U[:, 0] = 9; U[:, 1] = smooth01(0, 1, (a.hinge[0] - z) / (a.hinge[0] - a.hinge[1]))
    elif part == 5:
        U[:, 0] = 5; U[:, 1] = 1        # the whole head is rigid at the end of the neck
    elif part in (7, 8):
        U[:, 0] = part; U[:, 1] = np.clip((np.abs(x) - .34) / (5.25 - .34), 0, 1)
    elif part in (1, 2, 3, 4):
        top = next(t for p, _, t in a.legs if p == part)
        U[:, 0] = part; U[:, 1] = np.clip((top - y) / top, 0, 1)
    elif part == 0:
        pass
    elif part is None:
        legw = np.zeros(n)
        if a.legs:
            trunk = seg_dist(P, a.spine[:, :3], a.spine[:, 3])
            for p, pts, top in a.legs:
                d = seg_dist(P, pts[:, :3], pts[:, 3])
                side = np.sign(pts[-1, 0])
                m = smooth01(-.12, .25, trunk - d) * (x * side > 0)
                w = m * np.clip((top - y) / top, 0, 1)
                sel = w > legw
                U[sel, 0] = p; legw[sel] = w[sel]
            U[:, 1] = legw
        neck = np.clip((a.neck[0] - z) / (a.neck[0] - a.neck[1]), 0, 1)
        tail = np.clip((z - a.tail[0]) / (a.tail[1] - a.tail[0]), 0, 1)
        for arm in getattr(a, 'arms', []):
            neck *= smooth01(.02, .3, seg_dist(P, arm, [.14, .1, .1]))
        sel = (neck > 0) & (legw < .02)
        U[sel, 0] = 5; U[sel, 1] = neck[sel]
        sel = (tail > 0) & (legw < .02)
        U[sel, 0] = 6; U[sel, 1] = tail[sel]
    U[U[:, 1] < .005] = 0
    return U


FIXED = {'eye': lin(10, 8, 6), 'glint': lin(235, 240, 245), 'tooth': lin(232, 222, 190), 'claw': lin(48, 38, 28),
         'hoof': lin(70, 58, 44), 'mouth': lin(92, 30, 26), 'iris': lin(150, 96, 26)}


def build_animal(name, low):
    a = ANIMALS[name](low)
    if hasattr(a, 'headscale'):
        sc, at = V(*a.headscale[0]), V(*a.headscale[1])
        a.comps = [((v - at) * sc + at if part in (5, 9) else v, t, kind, part) for v, t, kind, part in a.comps]
        grow = lambda z: (z - at[2]) * sc[2] + at[2]
        a.neck = (a.neck[0], grow(a.neck[1])); a.hinge = (grow(a.hinge[0]), grow(a.hinge[1]))
        a.pivots[9] = tuple((V(*a.pivots[9]) - at) * sc + at)
    else:
        sc, at = V(1, 1, 1), V(0, 0, 0)
    P = np.vstack([c[0] for c in a.comps])
    T, N, U, kinds, off = [], [], [], [], 0
    for v, t, kind, part in a.comps:
        T.append(t + off); off += len(v)
        N.append(vertex_normals(v, t))
        U.append(motion(a, v, part))
        kinds += [kind] * len(v)
    T, N, U = np.vstack(T), np.vstack(N), np.vstack(U)
    kinds = np.array(kinds)
    # skin patterns and head details were drawn on the unscaled head
    grown = np.concatenate([np.full(len(c[0]), c[3] in (5, 9)) for c in a.comps])
    P0 = np.where(grown[:, None], (P - at) / sc + at, P)
    nz = noise3(P0, 2.2, 3.0)
    base = a.paint(P0, N, nz)
    C = base.copy()
    for k in np.unique(kinds):
        s = kinds == k
        if k in FIXED:
            C[s] = FIXED[k]
        elif k == 'horn':
            h = a.pivots[5]
            C[s] = mix(lin(196, 176, 134), lin(232, 222, 188), smooth01(2.4, 2.9, P0[s, 1]))
            tip = smooth01(3.55, 3.95, -P0[s, 2])
            C[s] = mix(C[s], lin(70, 52, 34), tip)
        elif k == 'beak':
            C[s] = mix(lin(104, 82, 54), lin(46, 34, 24), smooth01(3.85, 4.0, -P0[s, 2]))
        elif k == 'frill':
            C[s] = a.frill_paint(P0[s], N[s], nz[s])
        elif k == 'membrane':
            C[s] = a.membrane_paint(P0[s], N[s], nz[s])
        elif k == 'bone':
            C[s] = mix(lin(160, 130, 108), lin(60, 44, 36), smooth01(2.6, 4.2, np.abs(P0[s, 0])))
        elif k == 'legs':
            C[s] = lin(110, 90, 76)
        elif k == 'comb':
            C[s] = mix(lin(128, 70, 44), lin(196, 66, 40), smooth01(3.98, 4.14, P0[s, 1]))
        elif k == 'crest':
            s2 = smooth01(.66, .85, P0[s, 1])
            C[s] = mix(lin(196, 120, 72), lin(186, 40, 26), s2)
            C[s] = mix(C[s], lin(60, 30, 24), smooth01(.95, 1.04, P0[s, 1]))
    if a.gape[0] > 0:
        # red inside of an open mouth: faces of head/jaw that look into the gap
        lo, hi = a.gape
        C[(kinds == 'head') & (N[:, 1] < -.75) & (P0[:, 1] < hi) & (P0[:, 2] < -4.0) & (np.abs(P0[:, 0]) < .2)] = lin(100, 34, 28)
        C[(kinds == 'jaw') & (N[:, 1] > .7) & (P0[:, 2] < -3.9)] = lin(120, 46, 40)
    flyer = getattr(a, 'flyer', False)
    if not flyer:
        dy = P[:, 1].min()
    else:
        dy = 0.0
    size = max(np.ptp(P, axis=0))
    ao = occlusion(P, N, T, size * .09, 16 if low else 32, .8, None if flyer else dy)
    ao = np.where(np.isin(kinds, ['glint']), 1.0, ao)
    ao = np.clip(ao, .28, 1)
    C = C * ao[:, None]
    P = P - V(0, dy, 0)
    pivots = {p: (x, y - dy, z) for p, (x, y, z) in a.pivots.items()}
    used = sorted(set(int(u) for u in U[:, 0]) - {0})
    lo, hi = P.min(0), P.max(0)
    rig = {"length": round(float(hi[2] - lo[2]), 2), "height": round(float(hi[1] - lo[1]), 2), "width": round(float(hi[0] - lo[0]), 2),
           "parts": {"0": {"name": PART_NAMES[0], "pivot": [0, 0, 0] if flyer else [0, round(float(pivots.get(5, (0, 2, 0))[1]), 3), 0]}}}
    for p in used:
        rig["parts"][str(p)] = {"name": PART_NAMES[p], "pivot": [round(float(c), 3) for c in pivots[p]]}
    return P, N, C, U, T, rig
