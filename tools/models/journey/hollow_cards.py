"""SKY-180 rainforest trees made of leaf cards, and the TEXCOORD_1 writer.

A card is a small curved sheet that carries a whole leafy spray. TEXCOORD_1 gives it its own coordinates: u 0..1 across,
v 0..1 from the stem to the tip. Solid surfaces (wood) have TEXCOORD_1 = (-1, 0): never cut them. The engine cuts the
outline in the fragment shader (alpha test) with the function `spray` below and draws the cards double sided, keeping the
stored normal on both sides (it points out of the crown, not out of the card).

    float spray(vec2 c, float k, float far) {            // true = keep; k = leaflets on each side (per model, rig.json)
      if (c.x < -0.5) return 1.0;                        // wood
      float x = abs(c.x - 0.5) * 2.0;
      float w = pow(max(sin(3.14159 * clamp(c.y * 0.90 + 0.07, 0.0, 1.0)), 0.0), 0.6);    // half width of the spray
      if (x > w) return 0.0;
      if (x < 0.09 && c.y < 0.9) return 1.0;             // the twig
      float e = x / max(w, 1e-4);
      float gap = abs(fract((c.y - 0.34 * x) * k) - 0.5) * 2.0;                            // 0 mid leaflet, 1 between
      return gap <= mix(0.95 * sqrt(1.0 - e * e) + 0.08, 1.0, far) ? 1.0 : 0.0;
    }
    far = smoothstep(0.25, 0.6, fwidth(c.y) * k)         // at a distance the gaps close, so crowns keep their mass
"""
import gzip, json, math, struct
import numpy as np
from lib import *
from scenery import unit, UP
import hollow_plants as hp

TAU = 2 * math.pi
WOOD = (-1.0, 0.0)


def spray_mask(u, v, k):
    """the same outline in numpy, for the contact sheets"""
    x = np.abs(u - .5) * 2
    w = np.maximum(np.sin(math.pi * np.clip(v * .9 + .07, 0, 1)), 0) ** .6
    e = x / np.maximum(w, 1e-4)
    gap = np.abs(np.modf((v - .34 * x) * k + 8)[0] - .5) * 2
    return (x <= w) & (((x < .09) & (v < .9)) | (gap <= .95 * np.sqrt(np.clip(1 - e * e, 0, 1)) + .08))


def compact(path, U1=None):
    """rewrite a file from lib.write_skm (chapter 1's writer stays untouched): coarser position, normal and colour steps,
    which nobody can see and gzip likes, and TEXCOORD_1 (float32) appended when given"""
    d = gzip.decompress(open(path, 'rb').read())
    jl = struct.unpack_from('<I', d, 12)[0]
    js = json.loads(d[20:20 + jl]); b = bytearray(d[28 + jl:])
    A = js['meshes'][0]['primitives'][0]['attributes']
    for key, T, step, lim in (('POSITION', '<i2', 12, 32760), ('NORMAL', 'i1', 4, 124), ('COLOR_0', 'u1', 2, 254)):
        v = js['bufferViews'][js['accessors'][A[key]]['bufferView']]
        raw = np.frombuffer(b, T, v['byteLength'] // np.dtype(T).itemsize, v['byteOffset'])
        raw[:] = np.clip(np.round(raw / step) * step, -lim if T != 'u1' else 0, lim)
        del raw
    a = js['accessors'][A['POSITION']]; v = js['bufferViews'][a['bufferView']]
    q = np.frombuffer(bytes(b), '<i2', a['count'] * 4, v['byteOffset']).reshape(-1, 4)[:, :3]
    a['min'], a['max'] = q.min(0).tolist(), q.max(0).tolist()
    if U1 is not None:
        blob = np.round(np.asarray(U1, '<f4'), 2).astype('<f4').tobytes()
        js['bufferViews'].append({"buffer": 0, "byteOffset": len(b), "byteLength": len(blob), "target": 34962, "byteStride": 8})
        js['accessors'].append({"bufferView": len(js['bufferViews']) - 1, "componentType": 5126, "count": len(U1), "type": "VEC2"})
        A['TEXCOORD_1'] = len(js['accessors']) - 1
        b += blob; js['buffers'][0]['byteLength'] = len(b)
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    glb = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + bytes(b)
    with open(path, 'wb') as f, gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9) as z:
        z.write(glb)


class Tree(hp.Glade):
    """wood through Glade.bark, foliage as cards"""

    def __init__(self, low):
        super().__init__()
        self.low = low
        self.L = []                     # cards: (v, t, n, col, w, uv1)

    def strip(self, pts, sides, width, col, shade, centre, w, normal_up=.2, cup=0.0):
        """a ribbon along pts (stem first); sides = width direction(s)"""
        rows = len(pts)
        cols = 3 if cup else 2
        v, uv = np.empty((rows, cols, 3)), np.empty((rows, cols, 2))
        ax = pts[-1] - pts[0]
        face = unit(np.cross(sides, ax))
        if face[1] < 0:
            face = -face
        for i, p in enumerate(pts):
            for j in range(cols):
                q = j / (cols - 1)
                v[i, j] = p + sides * (q - .5) * width - UP * cup * width * abs(q - .5) * 2
                uv[i, j] = (q, i / (rows - 1))
        v = v.reshape(-1, 3)
        out = v - centre
        out /= np.linalg.norm(out, axis=1)[:, None] + 1e-12
        n = out * .8 + face * .2 + UP * normal_up
        n /= np.linalg.norm(n, axis=1)[:, None]
        t = []
        for i in range(rows - 1):
            for j in range(cols - 1):
                a = i * cols + j
                t += [(a, a + 1, a + cols + 1), (a, a + cols + 1, a + cols)]
        k = np.repeat(np.linspace(0, 1, rows), cols)
        c = np.asarray(col) * (shade * (.62 + .85 * k ** 1.5))[:, None]
        self.L.append((v, np.array(t), n, c, np.clip(w * (.5 + .5 * k), 0, 1), uv.reshape(-1, 2)))

    def clump(self, centre, rx, ry, col, rng, n, size, crown, w=.6, droop=.3):
        """a leaf mass: n crossed sprays fanned out of its middle. crown = (middle, radius) of the whole crown"""
        cc, cr = crown
        for i in range(n):
            h = 1 - 2 * (i + .5) / n                                   # even spread over a sphere, more on top
            a = i * 2.39996 + rng.uniform(-.4, .4)
            q = math.sqrt(max(1 - h * h, 0))
            d = V(math.cos(a) * q, h * .8 + .2, math.sin(a) * q)
            stem = centre + d * V(rx, ry, rx) * rng.uniform(.05, .45)
            axis = unit(d * V(1, .55, 1) + V(rng.uniform(-.4, .4), rng.uniform(-.25, .2), rng.uniform(-.4, .4)))
            L = rx * size * rng.uniform(.8, 1.15)
            side = unit(np.cross(axis, UP + V(.03, 0, .02)))
            up = np.cross(side, axis)
            roll = rng.uniform(-1.0, 1.0)
            side = side * math.cos(roll) + up * math.sin(roll)
            rows = 2 if self.low else 3
            pts = [stem + axis * L * (j / (rows - 1)) - UP * droop * L * (j / (rows - 1)) ** 2 for j in range(rows)]
            tip = pts[-1]
            deep = np.linalg.norm((tip - cc) * V(1, .8, 1)) / cr
            shade = (.42 + .62 * smooth01(.35, 1.0, deep)) * (.78 + .3 * (d[1] + .6)) * rng.uniform(.82, 1.2)
            tint = np.asarray(col) * V(rng.uniform(.85, 1.25), rng.uniform(.92, 1.08), rng.uniform(.7, 1.1))
            self.strip(pts, side, L * .78, tint, float(np.clip(shade, .3, 1.35)), centre - UP * ry * .8, w)

    def vine(self, top, length, width, col, rng, centre, w=.8):
        p = np.array(top, float)
        n = max(int(length / (3.2 if self.low else 1.7)), 1)
        a = rng.uniform(0, TAU)
        side = V(math.cos(a), 0, math.sin(a))
        for i in range(n):
            q = p + V(rng.uniform(-.3, .3), -length / n * 1.12, rng.uniform(-.3, .3))
            self.strip([p, q], side, width * (1 - .3 * i / n), col, rng.uniform(.6, 1.1), centre, min(w * (i + 1) / n, 1), .1)
            p = q + UP * length / n * .12

    def tuft(self, at, r, col, rng, n, w=.4):
        """an epiphyte: a rosette of short sprays sitting on wood"""
        for i in range(n):
            a = i * 2.39996
            d = V(math.cos(a), 0, math.sin(a))
            L = r * rng.uniform(.8, 1.2)
            pts = [at, at + d * L * .55 + UP * L * .5, at + d * L + UP * L * .15]
            self.strip(pts if not self.low else pts[::2], unit(np.cross(d, UP)), L * .6, col, rng.uniform(.7, 1.15), at - UP * r, w)

    def finish_tree(self, k, ground=True):
        P, N, C, U, T, info = hp.Glade.finish(self, ground=False, occl=False)       # wood only
        ao = occlusion(P, N, T, 3.0, 12, .6, 0.0 if ground else None)
        C = C * np.clip(ao, .4, 1)[:, None]
        Ps, Ns, Cs, Us, U1s, Ts, n = [P], [N], [C], [U], [np.tile(WOOD, (len(P), 1))], [T], len(P)
        for v, t, nn, c, w, uv in self.L:
            Ps.append(v); Ns.append(nn); Cs.append(c); Ts.append(t + n); n += len(v)
            Us.append(np.stack([np.zeros(len(v)), w], 1)); U1s.append(uv)
        P, N, C, U, U1, T = (np.vstack(x) for x in (Ps, Ns, Cs, Us, U1s, Ts))
        if ground:
            P[:, 1] = np.maximum(P[:, 1], 0)
        s = np.ptp(P, axis=0)
        info = {"length": round(float(s[2]), 2), "height": round(float(P[:, 1].max()), 2), "width": round(float(s[0]), 2), "parts": {},
                "cards": {"leaflets": k}}
        return P, np.clip(N, -1, 1), np.clip(C, 0, 1), U, T, info, U1


MOSS = lin(96, 124, 48)


def beards(p, at, rng, length, centre, n=1):
    for _ in range(n):
        p.vine(at + V(rng.uniform(-.8, .8), 0, rng.uniform(-.8, .8)), length * rng.uniform(.6, 1.4), .9 if p.low else .65, lin(124, 142, 80), rng, centre, .7)


def trunk_life(p, rng, heights, radius_at, centre, size):
    """epiphytes, moss skirts and climbing vines on a column"""
    for i, y in enumerate(heights):
        a = i * 2.39996 + .5
        d = V(math.cos(a), 0, math.sin(a))
        at = d * radius_at(y) + UP * y
        p.tuft(at, size * rng.uniform(.7, 1.3), lin(70, 120, 40) if i % 3 else lin(128, 140, 48), rng, 4 if p.low else 8)
        p.vine(at + d * .25, rng.uniform(2.5, 6.0), 1.1 if p.low else .8, MOSS * rng.uniform(.8, 1.2), rng, centre - d * 9, .3)


def creeper(p, rng, a0, y0, y1, radius_at, turns, centre):
    """a leafy climber winding up the trunk"""
    n = int((y1 - y0) / (3.0 if p.low else 1.3))
    for i in range(n):
        a = a0 + turns * TAU * i / n
        y = y0 + (y1 - y0) * i / n
        d = V(math.cos(a), 0, math.sin(a))
        at = d * (radius_at(y) + .2) + UP * y
        side = unit(np.cross(d, UP))
        L = 2.6 if p.low else 1.7
        p.strip([at, at + side * L * rng.uniform(-.5, .5) + UP * L * .8 + d * .5], side, L * .9, lin(64, 112, 36), rng.uniform(.7, 1.2), centre - d * 6, .1)


def podocarp(low):
    """the giant: a furrowed, buttressed column and a deep crown of layered masses"""
    rng = np.random.default_rng(7)
    p, H = Tree(low), 56.0
    trunk = [(0, 0, 0, 3.4), (0, 1.6, 0, 2.3), (.05, 5, 0, 1.75), (.2, 18, .1, 1.45), (.1, 34, .15, 1.1), (0, 47, 0, .65), (0, 55, 0, .12)]
    radius_at = lambda y: float(np.interp(y, [r[1] for r in trunk], [r[3] for r in trunk]))
    bark = lin(116, 88, 64)
    p.bark(trunk, 7 if low else 18, 1 if low else 4, bark, H, 0 if low else 9, .14, .42, 1.0, .25)
    for i in range(4 if low else 7):                       # buttress fins
        a = i * TAU / (4 if low else 7) + rng.uniform(-.3, .3)
        d = V(math.cos(a), 0, math.sin(a))
        p.bark([(*(d * 1.2 + UP * 5.0), .55), (*(d * 2.6 + UP * 2.0), .85), (*(d * 4.4 + UP * .5), .55), (*(d * 6.6 - UP * .2), .1)], 4 if low else 6, 1 if low else 3, bark, H, moss=.7, seed=i)
    crown = (V(0, 37, 0), 18.0)
    clumps = []
    for i in range(30):
        k = i / 29
        a = i * 2.39996
        d = V(math.cos(a), 0, math.sin(a))
        y = 23 + 30 * k + rng.uniform(-1, 1)
        reach = (13.0 - 9.5 * k ** 1.3) * rng.uniform(.72, 1.1)
        r = (6.4 - 3.0 * k) * rng.uniform(.85, 1.15)
        clumps.append((d * reach + UP * y, r))
        if i % 2 == 0:
            clumps.append((d * reach * .4 + UP * (y + 1.6), r * .85))
    clumps.append((V(0, 55, 0), 3.4))
    for i, (c, r) in enumerate(clumps):
        col = mix(lin(40, 82, 42), lin(108, 140, 50), smooth01(24, 55, c[1]))
        p.clump(c, r, r * .52, col, rng, 6 if low else 20, 1.25 if low else .8, crown, .5, .28)
        if abs(c[0]) + abs(c[2]) > 4:
            start = UP * (c[1] - 2.6)
            mid = start * .45 + c * .55 - UP * .8
            p.bark([(*start, .5), (*mid, .28), (*(c - UP * .3), .07)], 4 if low else 5, 1 if low else 3, bark, H, moss=.5, seed=i, sway=.3)
            if i % 2 == 0:
                beards(p, mid - UP * .2, rng, 4.0, crown[0], 1 if low else 2)
                p.tuft(mid + UP * .3, 1.6, lin(92, 128, 40), rng, 3 if low else 6)
    trunk_life(p, rng, [7, 10.5, 15, 19] if low else [6, 8.5, 11, 13, 15.5, 18, 20, 23, 26], radius_at, crown[0], 2.2)
    creeper(p, rng, .5, 1.5, 24, radius_at, 1.6, crown[0])
    creeper(p, rng, 3.6, 2.0, 17, radius_at, -1.1, crown[0])
    return p.finish_tree(10)


def beech(low):
    """southern beech: crooked, forked, mossy, a broad dense dome"""
    rng = np.random.default_rng(19)
    p, H = Tree(low), 30.0
    bark = lin(100, 92, 76)
    p.bark([(0, 0, 0, 2.3), (.1, 1.2, 0, 1.4), (.8, 6, .2, 1.1), (.5, 9.5, .5, .95)], 8 if low else 16, 1 if low else 4, bark, H, 0 if low else 6, .13, .68, 3.0, .2, twist=.12)
    for i in range(5):
        a = i * TAU / 5 + .3
        d = V(math.cos(a), 0, math.sin(a))
        p.bark([(*(d * .8 + UP * 2.2), .55), (*(d * 2.2 + UP * .7), .45), (*(d * 4.2 - UP * .15), .08)], 4 if low else 6, 1 if low else 3, bark, H, moss=.85, seed=i + 20)
    limbs = [[(.5, 9, .5, .8), (-3.5, 14, 1.0, .55), (-6.5, 17, 3.5, .34), (-9.5, 20, 3.0, .1)],
             [(.5, 9, .5, .8), (3.0, 15, -1.0, .6), (4.0, 21, -3.5, .36), (7.5, 23, -4.0, .1)],
             [(.5, 9, .5, .7), (1.0, 16, 2.5, .5), (-1.0, 22, 2.0, .3), (0.0, 26.5, .5, .08)],
             [(.8, 7, .2, .5), (5.0, 11, 3.0, .32), (8.5, 14, 5.5, .08)],
             [(.4, 11, .3, .45), (-2.0, 15, -4.0, .3), (-5.5, 17.5, -7.0, .08)]]
    crown = (V(0, 18.5, 0), 12.0)
    for i, l in enumerate(limbs):
        p.bark(l, 4 if low else 7, 1 if low else 4, bark, H, moss=.8, seed=i + 2, sway=.3)
        for a, b in zip(l[1:-1], l[2:]):
            m = (V(*a[:3]) + V(*b[:3])) / 2
            beards(p, m - UP * .3, rng, 2.8, crown[0], 1 if low else 3)
            p.tuft(m + UP * a[3] * .7, 1.3, lin(96, 134, 42), rng, 3 if low else 7)
    clumps = []
    for i in range(34):                       # a dome, fuller on top
        h = 1 - 1.55 * (i + .5) / 34
        a = i * 2.39996
        q = math.sqrt(max(1 - h * h, 0))
        rr = rng.uniform(.62, 1.0)
        clumps.append((V(math.cos(a) * q * 10.5 * rr, 19 + h * 8.0 * rr, math.sin(a) * q * 10.5 * rr), rng.uniform(2.9, 4.2)))
    clumps += [(V(0, 20, 0), 5.0), (V(8.5, 12.8, 5.5), 2.6), (V(-6, 14.5, -6), 2.8)]
    for c, r in clumps:
        col = mix(lin(52, 92, 30), lin(132, 158, 46), smooth01(11, 27, c[1]))
        p.clump(c, r, r * .62, col, rng, 7 if low else 20, 1.2 if low else .78, crown, .6, .22)
    radius_at = lambda y: float(np.interp(y, [0, 1.2, 6, 9.5], [2.3, 1.4, 1.1, .95]))
    trunk_life(p, rng, [3.5, 6.5, 8.8], radius_at, crown[0], 1.6)
    creeper(p, rng, 1.0, .8, 10, radius_at, 1.0, crown[0])
    return p.finish_tree(6)


def tree_fern(low):
    """each frond is one curved spray"""
    rng = np.random.default_rng(41)
    p, H = Tree(low), 13.0
    stem = [(0, 0, 0, .75), (.05, .8, 0, .48), (.25, 4, .1, .4), (.5, 7.5, .1, .38), (.55, 10.4, .05, .44), (.55, 11.2, .05, .25)]
    p.bark(stem, 6 if low else 12, 1 if low else 4, lin(96, 70, 42), H, 0 if low else 5, .2, .35, 2.0, .3, twist=1.6)
    top = V(.55, 11.1, .05)
    n = 13 if low else 24
    seg = 3 if low else 7
    for i in range(n):
        a = i * 2.39996
        rank = ((i * 7) % n) / n                  # 0 = old, hanging; 1 = young, upright
        rise = .15 + 1.25 * rank
        L = rng.uniform(5.6, 7.0) * (1 - .25 * rank ** 2)
        d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
        col = mix(lin(48, 98, 36), lin(146, 174, 52), rank)
        pts = [top + d * L * u * (1 - .1 * u) + UP * L * (rise * u - (.45 + .55 * rise) * u * u) for u in np.linspace(0, 1, seg + 1)]
        p.strip(pts, s, L * (.46 if low else .42), col, rng.uniform(.85, 1.15), top - UP * 3, .7, .35, cup=0.0 if low else .22)
    for i in range(6 if low else 12):             # the dead skirt
        a = i * .83 + .2
        d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0])
        base = top - UP * rng.uniform(.2, 1.0)
        p.strip([base, base + d * 1.3 - UP * .9, base + d * 1.7 - UP * rng.uniform(2.6, 4.2)], s, 1.4, lin(134, 98, 46), rng.uniform(.6, 1.0), base - d * 3, .3, .1)
    for i, y in enumerate([2.5, 5.0, 7.6]):
        d = V(math.cos(i * 2.4), 0, math.sin(i * 2.4))
        p.tuft(d * .45 + V(.3, y, .08), .9, lin(84, 130, 40), rng, 3 if low else 6)
    return p.finish_tree(12)


TREES = {'tree_fern': (tree_fern, True), 'podocarp': (podocarp, True), 'beech': (beech, True)}
