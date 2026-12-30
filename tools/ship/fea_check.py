"""SKY-229 package A: the checks beside the big model, written into assets/lab/ship/data/fea.json.

  python fea_check.py study     mesh study: the dome joint (finite, settles) and a sharp against a rounded cut-out corner
  python fea_check.py wall      the interpolation over the wall against a direct solution at 3.5 mm
  python fea_check.py buckle    *BUCKLE of one ring bay of the barrel, with and without stringers, at 0 / 3 / 6 bar

Scratch directory: $FEA_WORK. Run after `fea_run.py bake`."""
import json
import math
import os
import re
import subprocess
import sys

sys.dont_write_bytecode = True
import numpy as np
import fea_mesh as F
import fea_run as R

PATH = os.path.join(R.OUT, 'fea.json')


def ccx(job, text):
    open(os.path.join(R.WORK, job + '.inp'), 'w').write(text)
    with open(os.path.join(R.WORK, job + '.log'), 'w') as log:
        subprocess.run(['nice', 'ccx', '-i', job], cwd=R.WORK, stdout=log, stderr=log, check=True, env=dict(os.environ, OMP_NUM_THREADS='2'))


def save(key, value):
    J = json.load(open(PATH))
    J[key] = value
    json.dump(J, open(PATH, 'w'), separators=(',', ':'))


def lines(ids):
    return ''.join(','.join(map(str, ids[i:i + 12])) + ',\n' for i in range(0, len(ids), 12))


def nodes_text(X):
    return '*NODE,NSET=NALL\n' + ''.join('%d,%.7f,%.7f,%.7f\n' % ((i + 1,) + tuple(x)) for i, x in enumerate(X))


def stresses(job, nel):
    """(element, x y z of the point, six global stresses) for every printed point"""
    got = dict((k, v) for k, v in R.read_dat(os.path.join(R.WORK, job + '.dat'), 1) if k in 'sx')
    return got['x'], got['s']


def principal_max(s):
    T = np.zeros((len(s), 3, 3))
    for k, (a, b) in enumerate(((0, 0), (1, 1), (2, 2), (0, 1), (0, 2), (1, 2))):
        T[:, a, b] = T[:, b, a] = s[:, k]
    return np.linalg.eigvalsh(T)[:, 2]


def mises3(s):
    a, b, c, d, e, f = s.T
    return np.sqrt(0.5 * ((a - b) ** 2 + (b - c) ** 2 + (c - a) ** 2) + 3 * (d * d + e * e + f * f))


# ---------------------------------------------------------------- mesh study -----------------------------------------
def joint(fine, t=0.004):
    """the foot of the oxygen tank (skirt, lowest barrel, thrust dome) with 1 bar inside, meridian sizes scaled by `fine`"""
    M = F.Mesh()
    top = 4 * F.RING
    ys = [y for y in F.skin_stations(fine) if y <= top + 1e-6]
    rows = [(F.R, y) for y in ys]
    mids = [(F.R, 0.5 * (a + b)) for a, b in zip(ys[:-1], ys[1:])]
    skin = M.patch(name='skin', kind='rev', part='skin')
    F.add_surface(M, skin, rows, mids, F.TH, None, lambda r, y, th: F.skin_thick(r, y, th, t)[1])
    phis = F.dome_stations(fine)
    rr = [(F.R * math.sin(f) if f > 1e-9 else 0.0, 3 * F.RING - F.DOME_H * math.cos(f)) for f in phis]
    mm = [(F.R * math.sin(0.5 * (a + b)), 3 * F.RING - F.DOME_H * math.cos(0.5 * (a + b))) for a, b in zip(phis[:-1], phis[1:])]
    aft = M.patch(name='aft', kind='rev', part='dome')
    F.add_surface(M, aft, rr, mm, F.TH, None, lambda r, y, th: F.aft_thick(r, t), flip=True)
    X = np.array(M.xyz)
    used = sorted({n for el in M.els for n in el['n']})
    o = [nodes_text(X)]
    for typ, size in (('S8R', 8), ('S6', 6)):
        o.append('*ELEMENT,TYPE=%s,ELSET=E%d\n' % (typ, size) + ''.join('%d,%s\n' % (e + 1, ','.join(map(str, el['n']))) for e, el in enumerate(M.els) if len(el['n']) == size))
    groups = {}
    for e, el in enumerate(M.els):
        groups.setdefault(round(el['t'], 6), []).append(e + 1)
    o.append('*ELSET,ELSET=EALL\nE8,E6\n*MATERIAL,NAME=S\n*ELASTIC\n193e9,0.29\n')
    for i, (th, es) in enumerate(groups.items()):
        o.append('*ELSET,ELSET=T%d\n%s*SHELL SECTION,ELSET=T%d,MATERIAL=S\n%.6f\n' % (i, lines(es), i, th))
    sym = [n for n in used if abs(X[n - 1][0]) < 1e-6]
    base = [n for n in used if abs(X[n - 1][1]) < 1e-6]
    o.append('*BOUNDARY\n' + ''.join('%d,1,1\n%d,5,6\n' % (n, n) for n in sym) + ''.join('%d,2,2\n' % n for n in base))
    o.append('%d,3,3\n' % min(base, key=lambda n: -X[n - 1][2]))
    # the tank above pulls on the open top edge with p R / 2 per metre
    edge = sorted((n for n in used if abs(X[n - 1][1] - top) < 1e-5), key=lambda n: math.atan2(X[n - 1][0], X[n - 1][2]))
    w = np.zeros(len(edge))
    for k in range(0, len(edge) - 2, 2):
        w[k] += 1; w[k + 1] += 4; w[k + 2] += 1
    pull = 1e5 * F.R / 2 * math.pi * F.R
    o.append('*STEP\n*STATIC\n*DLOAD\n' + ''.join('%d,P,100000\n' % (e + 1) for e in range(len(M.els))) + '*CLOAD\n' + ''.join('%d,2,%.6g\n' % (n, pull * v / w.sum()) for n, v in zip(edge, w)))
    o.append('*EL PRINT,ELSET=EALL,GLOBAL=YES\nS,COORD\n*END STEP\n')
    job = 'study_joint'
    ccx(job, ''.join(o))
    x, s = stresses(job, len(M.els))
    # the quadrilaterals carry two layers of four points at +-t / (2 sqrt 3): a straight line through each pair gives the faces
    quad = np.isin(x[:, 0].astype(int) - 1, [e for e, el in enumerate(M.els) if len(el['n']) == 8])
    x8, s8 = x[quad].reshape(-1, 8, x.shape[1]), s[quad][:, 2:].reshape(-1, 8, 6)
    mid, half = 0.5 * (s8[:, :4] + s8[:, 4:]), 0.5 * (s8[:, 4:] - s8[:, :4]) * math.sqrt(3)
    v = np.maximum(mises3((mid + half).reshape(-1, 6)), mises3((mid - half).reshape(-1, 6)))
    x = x8[:, :4].reshape(-1, x.shape[1])
    # the same a fixed 50 mm from the joint: along each line of points on each wall, a straight line between neighbours
    walls = {}
    for row, val in zip(x, v):
        wall = (M.els[int(row[0]) - 1]['patch'], row[3] > 3 * F.RING, round(math.atan2(row[2], row[4]), 3))
        walls.setdefault(wall, []).append((abs(row[3] - 3 * F.RING), val))
    hot = 0.0
    for pts in walls.values():
        pts.sort()
        if pts[0][0] < 0.05:
            d, val = zip(*pts)
            hot = max(hot, float(np.interp(0.05, d, val)))
    near = np.abs(x[:, 3] - 3 * F.RING) < 0.35
    r = np.hypot(x[:, 2], x[:, 4])
    sizes = sorted(abs(a - 3 * F.RING) for a in ys if abs(a - 3 * F.RING) > 1e-6)
    return dict(h=round(sizes[0], 4), elements=len(M.els), peak=float(v[near & (r > 4.2)].max()), off=hot, at=0.05)


def plate(n, round_r):
    """a flat 4 m square plate with a 1.6 m square cut-out, pulled with 100 MPa; quarter model, n elements a side"""
    a, W, t = 0.8, 2.0, 0.004
    r = round_r
    # the edge of the cut-out from (a, 0) to (0, a), and the outer edge matched to it ray for ray
    up = a - r
    L1, L2 = up, (math.pi / 2) * r / 2

    def inner(s):                       # s 0..1; the corner is at s = 0.5
        half = L1 + L2
        d = s * 2 * half
        swap = d > half
        d = 2 * half - d if swap else d
        if d <= L1:
            p = (a, d)
        else:
            f = (d - L1) / r
            p = (a - r + r * math.cos(f), a - r + r * math.sin(f))
        return (p[1], p[0]) if swap else p

    def outer(s):
        return (W, 2 * s * W) if s <= 0.5 else (2 * (1 - s) * W, W)

    def par(u):                         # crowd the rays towards the corner
        v = 2 * u - 1
        return 0.5 + 0.5 * math.copysign(abs(v) ** 1.6, v)

    def point(i, j):                    # i round (0..2n), j outwards (0..2n)
        q_of = lambda k: (k / (2 * n)) ** 1.7
        s = par(i / (2 * n))
        q = q_of(j) if j % 2 == 0 else 0.5 * (q_of(j - 1) + q_of(j + 1))     # midside nodes stay in the middle
        p0, p1 = inner(s), outer(s)
        return (p0[0] + (p1[0] - p0[0]) * q, p0[1] + (p1[1] - p0[1]) * q, 0.0)

    idx, X, els = {}, [], []
    for i in range(2 * n + 1):
        for j in range(2 * n + 1):
            if i % 2 and j % 2:
                continue
            idx[i, j] = len(X) + 1
            X.append(point(i, j))
    for i in range(n):
        for j in range(n):
            I, J = 2 * i, 2 * j
            els.append([idx[I, J], idx[I, J + 2], idx[I + 2, J + 2], idx[I + 2, J], idx[I, J + 1], idx[I + 1, J + 2], idx[I + 2, J + 1], idx[I + 1, J]])
    right = [idx[i, 2 * n] for i in range(0, n + 1)]          # the edge x = W
    ys = [X[k - 1][1] for k in right]
    w = np.zeros(len(right))
    for k in range(0, len(right) - 2, 2):
        h = ys[k + 2] - ys[k]
        w[k] += h / 6; w[k + 1] += 4 * h / 6; w[k + 2] += h / 6
    o = [nodes_text(X), '*ELEMENT,TYPE=S8R,ELSET=EALL\n' + ''.join('%d,%s\n' % (e + 1, ','.join(map(str, el))) for e, el in enumerate(els))]
    o.append('*MATERIAL,NAME=S\n*ELASTIC\n193e9,0.29\n*SHELL SECTION,ELSET=EALL,MATERIAL=S\n%g\n*BOUNDARY\n' % t)
    for k, x in enumerate(X):
        o.append('%d,3,3\n' % (k + 1))
        if abs(x[0]) < 1e-9:
            o.append('%d,1,1\n' % (k + 1))
        if abs(x[1]) < 1e-9:
            o.append('%d,2,2\n' % (k + 1))
    o.append('*STEP\n*STATIC\n*CLOAD\n' + ''.join('%d,1,%.6g\n' % (nn, 100e6 * t * v) for nn, v in zip(right, w)))
    o.append('*EL PRINT,ELSET=EALL,GLOBAL=YES\nS,COORD\n*END STEP\n')
    ccx('study_plate', ''.join(o))
    x, s = stresses('study_plate', len(els))
    k = int(np.argmax(principal_max(s[:, 2:])))
    mid = math.hypot(point(n, 2)[0] - point(n, 0)[0], point(n, 2)[1] - point(n, 0)[1])
    return dict(h=round(float(mid), 5), elements=len(els), peak=float(principal_max(s[:, 2:])[k]))


def study():
    out = dict(joint=[joint(f) for f in (2.0, 1.0, 0.5, 0.25)], sharp=[plate(n, 1e-6) for n in (10, 20, 40, 80)], rounded=[plate(n, 0.2) for n in (10, 20, 40, 80)], nominal=100e6, radius=0.2)
    for k in ('joint', 'sharp', 'rounded'):
        print(k, [(d['h'], d['elements'], round(d['peak'] / 1e6, 1), round(d.get('off', 0) / 1e6, 1)) for d in out[k]])
    save('study', out)


# ---------------------------------------------------------------- buckling -------------------------------------------
NC, NY = 200, 26                 # elements round the half circle and up one ring bay


def bay(stringers, p, t=0.004):
    H = F.RING
    th = [math.pi * j / (2 * NC) for j in range(2 * NC + 1)]
    ys = [H * i / (2 * NY) for i in range(2 * NY + 1)]
    X, key = [], {}

    def node(r, y, a):
        q = F.pos(r, y, a)
        k = tuple(round(v, 5) for v in q)
        if k not in key:
            X.append(q)
            key[k] = len(X)
        return key[k]

    groups = {t: [], F.FRAME['t']: [], F.STR['t']: [], F.STR['t'] / 2: []}
    els = []

    def quad(c, tt):
        n = [node(*v) for v in c]
        els.append(n)
        groups[tt].append(len(els))

    R0 = F.R
    for i in range(NY):
        y0, y1, ym = ys[2 * i], ys[2 * i + 2], ys[2 * i + 1]
        for j in range(NC):
            a, b, m = th[2 * j], th[2 * j + 2], th[2 * j + 1]
            quad([(R0, y0, a), (R0, y0, b), (R0, y1, b), (R0, y1, a), (R0, y0, m), (R0, ym, b), (R0, y1, m), (R0, ym, a)], t)
    hf = F.FRAME['h']
    for y in (0.0, H):
        for j in range(NC):
            a, b, m = th[2 * j], th[2 * j + 2], th[2 * j + 1]
            quad([(R0, y, a), (R0, y, b), (R0 - hf, y, b), (R0 - hf, y, a), (R0, y, m), (R0 - hf / 2, y, b), (R0 - hf, y, m), (R0 - hf / 2, y, a)], F.FRAME['t'])
    if stringers:
        h = F.STR['h']
        for j in range(0, NC + 1, NC // 20):
            a = th[2 * j]
            for i in range(NY):
                y0, y1, ym = ys[2 * i], ys[2 * i + 2], ys[2 * i + 1]
                quad([(R0, y0, a), (R0, y1, a), (R0 - h, y1, a), (R0 - h, y0, a), (R0, ym, a), (R0 - h / 2, y1, a), (R0 - h, ym, a), (R0 - h / 2, y0, a)], F.STR['t'] / 2 if j in (0, NC) else F.STR['t'])
    X = np.array(X)
    o = [nodes_text(X), '*ELEMENT,TYPE=S8R,ELSET=EALL\n' + ''.join('%d,%s\n' % (e + 1, ','.join(map(str, el))) for e, el in enumerate(els))]
    o.append('*MATERIAL,NAME=S\n*ELASTIC\n193e9,0.29\n')
    for i, (tt, es) in enumerate(g for g in groups.items() if g[1]):
        o.append('*ELSET,ELSET=T%d\n%s*SHELL SECTION,ELSET=T%d,MATERIAL=S\n%.6f\n' % (i, lines(es), i, tt))
    ring = lambda y: sorted((k for k in range(1, len(X) + 1) if abs(X[k - 1][1] - y) < 1e-6 and math.hypot(X[k - 1][0], X[k - 1][2]) > R0 - 1e-3), key=lambda k: math.atan2(X[k - 1][0], X[k - 1][2]))
    bot, top = ring(0.0), ring(H)
    o.append('*BOUNDARY\n' + ''.join('%d,1,1\n%d,5,6\n' % (k + 1, k + 1) for k in range(len(X)) if abs(X[k][0]) < 1e-6) + ''.join('%d,2,2\n' % k for k in bot) + '%d,3,3\n' % bot[0])
    w = np.zeros(len(top))
    for k in range(0, len(top) - 2, 2):
        w[k] += 1; w[k + 1] += 4; w[k + 2] += 1
    w /= w.sum()
    half = math.pi * R0
    N_ref = 1e5                                      # N/m of squeeze that the factor multiplies
    if p:
        o.append('*STEP\n*STATIC\n*DLOAD\n' + ''.join('%d,P,%g\n' % (e, p) for e in groups[t]) + '*CLOAD\n' + ''.join('%d,2,%.6g\n' % (n, p * R0 / 2 * half * v) for n, v in zip(top, w)) + '*END STEP\n')
    o.append('*STEP%s\n*BUCKLE\n6\n*DLOAD,OP=NEW\n*CLOAD,OP=NEW\n' % (',PERTURBATION' if p else '') + ''.join('%d,2,%.6g\n' % (n, -N_ref * half * v) for n, v in zip(top, w)))
    o.append('*NODE FILE\nU\n*END STEP\n')
    job = 'buckle_s%d_p%d' % (stringers, int(p / 1e5))
    ccx(job, ''.join(o))
    factors = []
    on = False
    for line in open(os.path.join(R.WORK, job + '.dat')):
        if 'B U C K L I N G' in line:
            on = True
            continue
        v = line.split()
        if on and len(v) == 2 and v[0].isdigit():
            factors.append(float(v[1]))
    # the first mode, out-of-plane part, on the skin's corner grid: the .frd holds the expanded solid, so take for each
    # skin corner the mean of the expanded nodes beside it
    frd = open(os.path.join(R.WORK, job + '.frd')).read()
    nodes = frd[frd.index('    2C'):]
    nodes = nodes[:nodes.index('\n -3')]
    ids, xyz = [], []
    for line in nodes.split('\n')[1:]:
        ids.append(int(line[3:13]))
        xyz.append([float(line[13 + 12 * k:25 + 12 * k]) for k in range(3)])
    xyz = np.array(xyz)
    block = frd[frd.index(' -4  DISP'):]
    block = block[block.index('\n -1'):block.index('\n -3')]
    disp = {int(l[3:13]): [float(l[13 + 12 * k:25 + 12 * k]) for k in range(3)] for l in block.split('\n')[1:]}
    rr = np.hypot(xyz[:, 0], xyz[:, 2])
    near = np.abs(rr - R0) < t * 0.75
    aa = np.arctan2(xyz[:, 0], xyz[:, 2])
    radial = np.array([np.dot(disp.get(n, (0, 0, 0)), (math.sin(a), 0, math.cos(a))) for n, a in zip(ids, aa)])
    grid = np.zeros((NY + 1, NC + 1))
    count = np.zeros_like(grid)
    i = np.rint(xyz[:, 1] / H * NY).astype(int)
    j = np.rint(aa / math.pi * NC).astype(int)
    ok = near & (np.abs(xyz[:, 1] - i * H / NY) < 0.01) & (np.abs(aa - j * math.pi / NC) * R0 < 0.012) & (i >= 0) & (i <= NY) & (j >= 0) & (j <= NC)
    np.add.at(grid, (i[ok], j[ok]), radial[ok])
    np.add.at(count, (i[ok], j[ok]), 1)
    assert (count > 0).all(), 'mode grid has holes: %d' % (count == 0).sum()
    grid /= count
    grid /= np.abs(grid).max()
    for ext in ('.frd', '.inp', '.12d', '.cvg', '.sta'):
        if os.path.exists(os.path.join(R.WORK, job + ext)):
            os.remove(os.path.join(R.WORK, job + ext))
    # classical flight squeeze the bay takes, N/m: 0.605 E t^2 / R plus the pressure's direct pull
    classical = F.E0 * t * t / (R0 * math.sqrt(3 * (1 - F.NU0 ** 2)))
    N = factors[0] * N_ref
    print('buckle stringers %d p %g bar: N = %.3f MN/m, classical %.3f (+ pR/2 %.3f), factors %s' % (stringers, p / 1e5, N / 1e6, classical / 1e6, p * R0 / 2 / 1e6, [round(f, 3) for f in factors[:4]]), flush=True)
    mode = grid[:, :101]                              # 90 degrees of the half circle are enough to show the waves
    return dict(stringers=stringers, p=p, t=t, N=N, classical=classical, factors=factors, ny=NY + 1, nth=101, dth=math.pi / NC, H=H,
                mode=[int(round(v * 99)) for v in mode.ravel()])


def buckle():
    out = []
    for st in (0, 1):
        for p in (0, 3e5, 6e5):
            out.append(bay(st, p))
            save('buckle', out)


# ---------------------------------------------------------------- the wall in between --------------------------------
def wall():
    """the page's rule for a wall that was not solved (a quadratic in t through value x t at 3, 4, 5 mm) against a
    direct solution at 3.5 mm; kept: the 99th percentile and the largest of the von Mises error, over the case's peak"""
    J = {t: (json.load(open(os.path.join(R.WORK, 's1_t%s.json' % t))), np.load(os.path.join(R.WORK, 's1_t%s.npz' % t))['S'].astype(float)) for t in ('3', '4', '5', '3.5')}
    x = 3.5
    w = [np.prod([(x - b) / (a - b) for b in (3, 4, 5) if b != a]) * a / x for a in (3, 4, 5)]
    out = []
    vm = lambda s: np.maximum(*[np.sqrt(s[:, f] ** 2 - s[:, f] * s[:, f + 1] + s[:, f + 1] ** 2 + 3 * s[:, f + 2] ** 2) for f in (0, 3)])
    for k, c in enumerate(R.CASES):
        got = sum(wi * J[t][1][k] for wi, t in zip(w, ('3', '4', '5')))
        true = J['3.5'][1][k]
        err = np.abs(vm(got) - vm(true)) / np.percentile(vm(true), 99.9)
        out.append(dict(case=c, p99=round(float(np.percentile(err, 99)), 5), max=round(float(err.max()), 4)))
        print('  %-8s p99 %.4f  max %.4f' % (c, out[-1]['p99'], out[-1]['max']))
    save('checks', dict(wall35=out))


if __name__ == '__main__':
    os.makedirs(R.WORK, exist_ok=True)
    dict(study=study, buckle=buckle, wall=lambda: wall())[sys.argv[1]]()

