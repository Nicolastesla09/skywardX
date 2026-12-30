"""SKY-229 package A: the half-ship shell model for CalculiX, built from the figures of assets/lab/ship/core.js (GEO).
Structured patches, S8R quadrilaterals (S6 round the three dome crowns and the nose tip), x >= 0 half with x = 0 a
plane of symmetry. y is up from the aft edge, +z the belly side, theta is measured from +z towards +x.
Used by fea_run.py (solve and bake) and fea_check.py (checks). SI units."""
import math
import numpy as np

G0 = 9.80665
R, RING, L = 4.5, 1.83, 50.0
NOSE_Y, NOSE_P, NOSE_Q, DOME_H = 20 * RING, 1.9, 0.72, 2.7
LOX, CH4 = (3 * RING, 8 * RING), (8 * RING, 13 * RING)
RHO_LOX, RHO_CH4, FILL = 1141.0, 423.0, 0.97
LOW = 0.08                                   # share left in the tanks at engine cut-off
E0, NU0, RHO0, A0 = 193e9, 0.29, 7900.0, 17.3e-6   # the steel every case is solved with
NT = 40                                      # elements over the half circle (4.5 degrees each)
TH = [math.pi * j / NT for j in range(NT + 1)]
DOOR = dict(y0=15 * RING, y1=18 * RING, j=32)        # the cut-out: theta >= j*4.5 degrees, three rings tall
STR = dict(h=0.09, t=0.006, every=2)                 # blade stringers on skirt and bay
FRAME = dict(h=0.20, t=0.006)
ENGINE_R, VAC_R = 1.05, 2.85        # ShipCore.GEO.engines: the two rings of engine mounts
SEA_SHARE = 0.48                   # of the thrust through the inner ring, the rest through the outer (2.3 and 2.5 MN engines)
JOINTS = (3 * RING, 8 * RING, 13 * RING)
RUNOUT = 0.45                      # the stringers stop this short of a dome joint
M_ENGINE, M_FLAP_AFT, M_FLAP_FORE, M_HEADER = 1600.0, 3000.0, 1600.0, 30000.0


def nose_r(y):
    if y <= NOSE_Y:
        return R
    s = min(1.0, (y - NOSE_Y) / (L - NOSE_Y))
    return R * max(0.0, 1 - s ** NOSE_P) ** NOSE_Q


# ---------------------------------------------------------------- stations -------------------------------------------
def fill_between(a, b, h):
    n = max(1, int(round((b - a) / h)))
    return [a + (b - a) * k / n for k in range(1, n + 1)]


def skin_stations(fine=1.0):
    """element boundaries along the skin: every ring joint is one, fine beside the three dome joints"""
    joints = [3 * RING, 8 * RING, 13 * RING]
    near = [0.05, 0.11, 0.19, 0.30, 0.45]
    must = {0.0, L}
    for k in range(1, 27):
        must.add(round(k * RING, 6))
    for j in joints:
        for d in near:
            must.add(round(j - d * fine, 6))
            must.add(round(j + d * fine, 6))
    for d in (DOOR['y0'], DOOR['y1']):
        for e in (-0.45, -0.22, 0.22, 0.45):
            must.add(round(d + e, 6))
    must.update([48.6, 49.45, 49.8])
    must = sorted(must)
    out = [must[0]]
    for a, b in zip(must[:-1], must[1:]):
        out += fill_between(a, b, 0.33 * fine if a < NOSE_Y - 1e-6 else 0.42 * fine)
    return out


def dome_stations(fine=1.0):
    """meridian of a dome from its equator to its crown as angles phi (90 -> 0 degrees): r = R sin phi"""
    n = 2000
    phi = np.linspace(math.pi / 2, 0, n)
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(R * np.sin(phi)), np.diff(DOME_H * np.cos(phi))))])
    at = lambda v: float(np.interp(v, s, phi))
    phi_of_r = lambda r: math.asin(r / R)
    s_of_r = lambda r: float(np.interp(phi_of_r(r), phi[::-1], s[::-1]))
    total = s[-1]
    must = [0, 0.05, 0.11, 0.19, 0.30, 0.45, 0.65]
    must = [d * fine for d in must] + [s_of_r(3.20), s_of_r(VAC_R), s_of_r(1.30), s_of_r(ENGINE_R), s_of_r(0.55), total]
    must = sorted(must)
    out = [0.0]
    for a, b in zip(must[:-1], must[1:]):
        out += fill_between(a, b, 0.36 * fine)
    return [at(v) for v in out]


# ---------------------------------------------------------------- the mesh -------------------------------------------
class Mesh:
    def __init__(self):
        self.xyz, self.key = [], {}
        self.els = []          # (nodes, patch, i, j, thickness key)
        self.patches = []

    def node(self, p):
        k = (round(p[0], 5), round(p[1], 5), round(p[2], 5))
        n = self.key.get(k)
        if n is None:
            self.xyz.append((p[0] if abs(p[0]) > 1e-7 else 0.0, p[1], p[2]))
            n = self.key[k] = len(self.xyz)
        return n

    def patch(self, **kw):
        kw.setdefault('off', None)
        kw['grid'] = {}            # (i, j) -> node number of the corner
        kw['els'] = {}             # (i, j) -> element index
        self.patches.append(kw)
        return len(self.patches) - 1


def pos(r, y, th):
    return (r * math.sin(th), y, r * math.cos(th))


def add_surface(M, pid, rows, mids, ths, hole, thick, flip=False):
    """rows: [(r, y)] corner stations, mids: [(r, y)] between them, ths: theta list.
    element node order is chosen so that the normal points away from the axis (outward)"""
    p = M.patches[pid]
    nt = len(ths) - 1
    for i in range(len(rows) - 1):
        for j in range(nt):
            if hole and hole(i, j):
                continue
            (r0, y0), (r1, y1), (rm, ym) = rows[i], rows[i + 1], mids[i]
            a, b = ths[j], ths[j + 1]
            m = 0.5 * (a + b)
            apex = r1 < 1e-6
            c = [pos(r0, y0, a), pos(r0, y0, b)] + ([pos(0, y1, 0)] if apex else [pos(r1, y1, b), pos(r1, y1, a)])
            mid = [pos(r0, y0, m)] + ([pos(rm, ym, b), pos(rm, ym, a)] if apex else [pos(rm, ym, b), pos(r1, y1, m), pos(rm, ym, a)])
            cn = [M.node(q) for q in c]
            mn = [M.node(q) for q in mid]
            if flip:
                cn = [cn[1], cn[0]] + ([cn[2]] if apex else [cn[3], cn[2]])
                mn = [mn[0]] + ([mn[2], mn[1]] if apex else [mn[3], mn[2], mn[1]])
            e = len(M.els)
            r_c, y_c = rm, ym
            M.els.append(dict(n=cn + mn, patch=pid, i=i, j=j, t=thick(r_c, y_c, m)))
            p['els'][(i, j)] = e
            for (ii, jj, q) in ((i, j, pos(r0, y0, a)), (i, j + 1, pos(r0, y0, b)), (i + 1, j, pos(r1, y1, a)), (i + 1, j + 1, pos(r1, y1, b))):
                p['grid'][(ii, jj)] = M.node(q)


def skin_thick(r, y, th, t):
    near_door = (DOOR['y0'] - 0.46 < y < DOOR['y1'] + 0.46) and th > TH[DOOR['j']] - 0.10
    if near_door:
        return ('skin', 3.0 * t)
    if abs(y - NOSE_Y) < 0.46 and abs(th - math.pi / 2) < 0.16:
        return ('abs', 0.020)          # the doubler round the catch pin
    if min(abs(y - j) for j in JOINTS) < 0.5:
        return ('skin', 2 * t)         # the thick rings the three domes are welded into
    if 3 * RING < y < 4 * RING + 0.01:
        return ('skin', 1.4 * t)       # the lowest course of the oxygen tank carries the deepest liquid
    return ('skin', t)


def aft_thick(r, t):
    """the thrust dome: puck, the ring under the outer engines, and the rest half as thick again as the wall"""
    return 0.030 if r < 1.30 else max(0.012, 3 * t) if r < 3.20 else 2 * t if r > 4.30 else 1.5 * t


def build(t=0.004, stringers=True, fine=1.0):
    M = Mesh()
    ys = skin_stations(fine)
    rows = [(nose_r(y), y) for y in ys]
    mids = [(nose_r(0.5 * (a + b)), 0.5 * (a + b)) for a, b in zip(ys[:-1], ys[1:])]
    hole = lambda i, j: DOOR['y0'] - 1e-6 < mids[i][1] < DOOR['y1'] + 1e-6 and j >= DOOR['j']
    skin = M.patch(name='skin', kind='rev', part='skin', r=[q[0] for q in rows], y=[q[1] for q in rows], th=TH)
    add_surface(M, skin, rows, mids, TH, hole, lambda r, y, th: skin_thick(r, y, th, t)[1])

    phis = dome_stations(fine)
    for name, y0, d in (('aft', 3 * RING, -1), ('com', 8 * RING, 1), ('fwd', 13 * RING, 1)):
        rr = [(R * math.sin(f) if f > 1e-9 else 0.0, y0 + d * DOME_H * math.cos(f)) for f in phis]
        mm = [(R * math.sin(0.5 * (a + b)), y0 + d * DOME_H * math.cos(0.5 * (a + b))) for a, b in zip(phis[:-1], phis[1:])]
        rr[0] = (R, y0)
        pid = M.patch(name=name, kind='rev', part='dome', r=[q[0] for q in rr], y=[q[1] for q in rr], th=TH)
        th_of = (lambda r, y, th: aft_thick(r, t)) if name == 'aft' else (lambda r, y, th: 2 * t if r > 4.30 else t)
        add_surface(M, pid, rr, mm, TH, None, th_of, flip=(d < 0))

    def web_frame(y, h, tw, door_cut=True, name='frame'):
        r = nose_r(y)
        pid = M.patch(name=name, kind='rev', part='frame', r=[r, r - h], y=[y, y], th=TH)
        p = M.patches[pid]
        for j in range(NT):
            if door_cut and DOOR['y0'] + 0.1 < y < DOOR['y1'] - 0.1 and j >= DOOR['j']:
                continue
            a, b = TH[j], TH[j + 1]
            m = 0.5 * (a + b)
            q = [pos(r, y, a), pos(r, y, b), pos(r - h, y, b), pos(r - h, y, a),
                 pos(r, y, m), pos(r - h / 2, y, b), pos(r - h, y, m), pos(r - h / 2, y, a)]
            n = [M.node(v) for v in q]
            p['els'][(0, j)] = len(M.els)
            M.els.append(dict(n=n, patch=pid, i=0, j=j, t=tw))
            for (ii, jj, k) in ((0, j, 0), (0, j + 1, 1), (1, j + 1, 2), (1, j, 3)):
                p['grid'][(ii, jj)] = n[k]

    for k in (0, 1, 2, 3, 8, 13, 14, 16, 17, 19, 21, 22, 23, 24):
        heavy = k in (3, 8, 13)
        web_frame(k * RING, 0.24 if heavy else FRAME['h'], 0.008 if heavy else FRAME['t'])
    web_frame(DOOR['y0'], 0.30, 0.010, False, 'doorframe')
    web_frame(DOOR['y1'], 0.30, 0.010, False, 'doorframe')
    web_frame(NOSE_Y, 0.30, 0.020, False, 'pinframe')

    def web_long(j, ya, yb, h, tw, name):
        th = TH[j]
        if j in (0, NT):
            tw = tw / 2               # half of it lies on the other side of the symmetry plane
        idx = [i for i, y in enumerate(ys) if ya - 1e-6 <= y <= yb + 1e-6]
        pid = M.patch(name=name, kind='rad', part='stringer', y=[ys[i] for i in idx], r=[R, R - h], th=[th])
        p = M.patches[pid]
        for k, i in enumerate(idx[:-1]):
            a, b = ys[i], ys[i + 1]
            m = 0.5 * (a + b)
            if name == 'stringer' and DOOR['y0'] < m < DOOR['y1'] and j >= DOOR['j']:
                continue
            q = [pos(R, a, th), pos(R, b, th), pos(R - h, b, th), pos(R - h, a, th),
                 pos(R, m, th), pos(R - h / 2, b, th), pos(R - h, m, th), pos(R - h / 2, a, th)]
            n = [M.node(v) for v in q]
            p['els'][(k, 0)] = len(M.els)
            M.els.append(dict(n=n, patch=pid, i=k, j=0, t=tw))
            for (ii, jj, kk) in ((k, 0, 0), (k + 1, 0, 1), (k + 1, 1, 2), (k, 1, 3)):
                p['grid'][(ii, jj)] = n[kk]

    if stringers:
        for j in range(0, NT + 1, STR['every']):
            web_long(j, 0.0, 3 * RING - RUNOUT, STR['h'], STR['t'], 'stringer')
            if j != DOOR['j']:
                web_long(j, 13 * RING + RUNOUT, NOSE_Y, STR['h'], STR['t'], 'stringer')
    web_long(DOOR['j'], 14 * RING, 19 * RING, 0.25, 0.010, 'longeron')
    M.ys, M.phis = ys, phis
    M.xyz = np.array(M.xyz)
    return M


# ---------------------------------------------------------------- shape functions ------------------------------------
def shape8(u, v):
    N = np.array([-(1 - u) * (1 - v) * (1 + u + v), -(1 + u) * (1 - v) * (1 - u + v), -(1 + u) * (1 + v) * (1 - u - v), -(1 - u) * (1 + v) * (1 + u - v),
                  2 * (1 - u * u) * (1 - v), 2 * (1 + u) * (1 - v * v), 2 * (1 - u * u) * (1 + v), 2 * (1 - u) * (1 - v * v)]) / 4
    du = np.array([(1 - v) * (2 * u + v), (1 - v) * (2 * u - v), (1 + v) * (2 * u + v), (1 + v) * (2 * u - v),
                   -4 * u * (1 - v), 2 * (1 - v * v), -4 * u * (1 + v), -2 * (1 - v * v)]) / 4
    dv = np.array([(1 - u) * (u + 2 * v), (1 + u) * (2 * v - u), (1 + u) * (u + 2 * v), (1 - u) * (2 * v - u),
                   -2 * (1 - u * u), -4 * v * (1 + u), 2 * (1 - u * u), -4 * v * (1 - u)]) / 4
    return N, du, dv


def shape6(u, v):
    w = 1 - u - v
    N = np.array([w * (2 * w - 1), u * (2 * u - 1), v * (2 * v - 1), 4 * u * w, 4 * u * v, 4 * v * w])
    du = np.array([1 - 4 * w, 4 * u - 1, 0, 4 * (w - u), 4 * v, -4 * v])
    dv = np.array([1 - 4 * w, 0, 4 * v - 1, -4 * u, 4 * u, 4 * (w - v)])
    return N, du, dv


GQ = [(a * math.sqrt(0.6), b * math.sqrt(0.6), wa * wb) for a, wa in ((-1, 5 / 9), (0, 8 / 9), (1, 5 / 9)) for b, wb in ((-1, 5 / 9), (0, 8 / 9), (1, 5 / 9))]
GT = [(1 / 6, 1 / 6, 1 / 6), (2 / 3, 1 / 6, 1 / 6), (1 / 6, 2 / 3, 1 / 6)]


def integrate(M, el):
    """yields (shape values, point, area vector n dA) over one element"""
    X = M.xyz[[n - 1 for n in el['n']]]
    quad = len(el['n']) == 8
    for u, v, w in (GQ if quad else GT):
        N, du, dv = (shape8 if quad else shape6)(u, v)
        yield N, N @ X, np.cross(du @ X, dv @ X) * w
