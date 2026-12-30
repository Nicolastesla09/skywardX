"""SKY-229 package A: solve the unit load cases with CalculiX and bake them for the browser.

  python fea_run.py solve <t_mm> <stringers 0|1>   one mesh, all cases -> $FEA_WORK/s<0|1>_t<t>.npz  (a few minutes)
  python fea_run.py bake                            all npz -> assets/lab/ship/data/fea_*.bin / fea.json

Scratch directory: $FEA_WORK (default /tmp/fea). Needs numpy and ccx."""
import gzip
import json
import math
import os
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

sys.dont_write_bytecode = True
import numpy as np
import fea_mesh as F

WORK = os.environ.get('FEA_WORK', '/tmp/fea')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'lab', 'ship', 'data')
CASES = ['pLOX', 'pCH4', 'hLOX', 'hCH4', 'lLOX', 'lCH4', 'dry', 'equip', 'payload', 'thrust', 'drag', 'side', 'heat', 'catch']
FREE = ('side', 'heat')               # loads that balance themselves: held at three points only
DT_UNIT = 100.0                       # K on the belly line


def heat_share(c):                    # the same law as ShipCore.heatShare
    return 0.04 + 0.96 * c ** 1.5 if c > 0 else 0.04 * math.exp(3 * c)


# ---------------------------------------------------------------- liquid ---------------------------------------------
def level(tank, share):
    """height of the free surface when the tank holds `share` of its volume"""
    R, h = F.R, F.DOME_H
    y = np.linspace(0, 30, 300001)
    a = np.zeros_like(y)
    if tank == 'lox':
        y0, y1 = F.LOX
        for m, v in (((y >= y0 - h) & (y < y0), 1 - ((y0 - y) / h) ** 2), ((y >= y0) & (y < y1), np.ones_like(y)), ((y >= y1) & (y < y1 + h), 1 - ((y - y1) / h) ** 2)):
            a[m] = v[m]
    else:
        y0, y1 = F.CH4
        for m, v in (((y >= y0) & (y < y0 + h), ((y - y0) / h) ** 2), ((y >= y0 + h) & (y < y1), np.ones_like(y)), ((y >= y1) & (y < y1 + h), 1 - ((y - y1) / h) ** 2)):
            a[m] = v[m]
    vol = np.cumsum(a * math.pi * R * R) * (y[1] - y[0])
    cyl = math.pi * R * R * (F.LOX[1] - F.LOX[0] if tank == 'lox' else F.CH4[1] - F.CH4[0])
    total = cyl + (2 * (2 / 3) * math.pi * R * R * h if tank == 'lox' else 0)    # ShipCore.tankVolume
    return float(np.interp(share * total, vol, y)), float(share * total * (F.RHO_LOX if tank == 'lox' else F.RHO_CH4))


# which face of which surface each liquid wets, and the sign of an outward-normal pressure (ccx: + pushes along n)
WET = {'LOX': [('aft', 1, None), ('skin', 1, F.LOX), ('com', 1, None)], 'CH4': [('com', -1, None), ('skin', 1, F.CH4), ('fwd', 1, None)]}


# ---------------------------------------------------------------- the input deck -------------------------------------
def deck(M, t, stringers):
    X = M.xyz
    names = [p['name'] for p in M.patches]
    ne = len(M.els)
    area, cen, nrm = np.zeros(ne), np.zeros((ne, 3)), np.zeros((ne, 3))
    for e, el in enumerate(M.els):
        P = np.zeros(3)
        for N, q, nda in F.integrate(M, el):
            d = np.linalg.norm(nda)
            area[e] += d
            P += q * d
            nrm[e] += nda
        cen[e] = P / area[e]
    mass = F.RHO0 * area * np.array([el['t'] for el in M.els])
    info = {}

    def nodes_where(f):
        used = sorted({n for el in M.els for n in el['n']})
        return [n for n in used if f(*X[n - 1])]

    skin_nodes = sorted({n for el in M.els if names[el['patch']] == 'skin' for n in el['n']})

    def ring_at(y, keep=lambda th: True):
        return [n for n in skin_nodes if abs(X[n - 1][1] - y) < 1e-4 and keep(math.atan2(X[n - 1][0], X[n - 1][2]))]

    def arc_weights(ns):
        """share of each node of a ring (sorted by theta) in a load spread evenly round it: Simpson on each element"""
        ns = sorted(ns, key=lambda n: math.atan2(X[n - 1][0], X[n - 1][2]))
        w = np.zeros(len(ns))
        for k in range(0, len(ns) - 2, 2):
            w[k] += 1; w[k + 1] += 4; w[k + 2] += 1
        return ns, w / w.sum()

    def at_theta90(y0, y1):
        ns = [n for n in skin_nodes if y0 - 1e-4 <= X[n - 1][1] <= y1 + 1e-4 and abs(X[n - 1][2]) < 1e-3 and X[n - 1][0] > 0]
        ns = sorted(ns, key=lambda n: X[n - 1][1])
        w = np.ones(len(ns)); w[1:-1:2] = 4; w[2:-1:2] = 2
        return ns, w / w.sum()

    # concentrated masses of the half ship, kg: [(node, m)]
    aft = sorted({n for el in M.els if names[el['patch']] == 'aft' for n in el['n']})
    def dome_ring(r):
        return arc_weights([n for n in aft if abs(math.hypot(X[n - 1][0], X[n - 1][2]) - r) < 2e-3])

    ring, rw = dome_ring(F.ENGINE_R)
    assert ring and dome_ring(F.VAC_R)[0], "no nodes on an engine ring"
    outer, ow = dome_ring(F.VAC_R)
    lumps = [(n, 3 * F.M_ENGINE * F.SEA_SHARE * w) for n, w in zip(ring, rw)] + [(n, 3 * F.M_ENGINE * (1 - F.SEA_SHARE) * w) for n, w in zip(outer, ow)]
    for ya, yb, m in ((1.83, 9.15, F.M_FLAP_AFT), (38.4, 43.92, F.M_FLAP_FORE)):
        ns, w = at_theta90(ya, yb)
        lumps += [(n, m * k) for n, k in zip(ns, w)]
    ns, w = arc_weights(ring_at(43.92))
    lumps += [(n, F.M_HEADER / 2 * k) for n, k in zip(ns, w)]

    loads = {c: {'dload': [], 'cload': [], 'temp': None} for c in CASES}
    levels = {}
    for tank, rho in (('LOX', F.RHO_LOX), ('CH4', F.RHO_CH4)):
        for pre, share in (('h', F.FILL), ('l', F.LOW)):
            y_s, m = level(tank.lower(), share)
            levels[pre + tank] = dict(y=y_s, mass=m)
        for name, sign, span in WET[tank]:
            for e, el in enumerate(M.els):
                if names[el['patch']] != name or (span and not span[0] - 1e-6 < cen[e][1] < span[1] + 1e-6):
                    continue
                loads['p' + tank]['dload'].append((e, sign * 1e5))
                for pre in 'hl':
                    d = levels[pre + tank]['y'] - cen[e][1]
                    if d > 0:
                        loads[pre + tank]['dload'].append((e, sign * rho * F.G0 * d))

    loads['dry']['grav'] = [(e, F.G0, (0, -1, 0)) for e in range(ne)]
    loads['equip']['cload'] = [(n, 2, -m * F.G0) for n, m in lumps]

    # payload: 100 t on the frames of the bay
    for y in (14 * F.RING, 16 * F.RING, 17 * F.RING, 19 * F.RING):
        door = F.DOOR['y0'] < y < F.DOOR['y1']
        ns, w = arc_weights(ring_at(y))
        loads['payload']['cload'] += [(n, 2, -50000 / 4 * F.G0 * k) for n, k in zip(ns, w)]

    loads['thrust']['cload'] = [(n, 2, 0.5e6 * F.SEA_SHARE * w) for n, w in zip(ring, rw)] + [(n, 2, 0.5e6 * (1 - F.SEA_SHARE) * w) for n, w in zip(outer, ow)]

    ns = [n for n in ring_at(F.NOSE_Y) if abs(X[n - 1][2]) < 1e-3]
    loads['catch']['cload'] = [(ns[0], 2, 0.5e6)]

    # drag on the nose at greatest air load: Newtonian, pressure ~ (normal . up)^2, 1 MN on the whole ship
    sk = [e for e, el in enumerate(M.els) if names[el['patch']] == 'skin']
    nh = nrm / np.linalg.norm(nrm, axis=1)[:, None]
    drag = {e: nh[e][1] ** 2 for e in sk if nh[e][1] > 0.02}
    k = 0.5e6 / sum(v * nrm[e][1] for e, v in drag.items())
    loads['drag']['dload'] = [(e, -k * v) for e, v in drag.items()]

    # side load belly first: Newtonian, pressure ~ (normal . belly)^2 on the windward half, the flaps add their plates;
    # 1 MN on the whole ship, balanced by inertia that changes straight-line with height (it turns the ship as well)
    belly = {e: nh[e][2] ** 2 for e in sk if nh[e][2] > 0}
    flaps = [(1.83, 9.15, 30.0), (38.4, 43.92, 14.0)]       # span on the hull, plate area m2 per flap
    flap_nodes = [(n, w * a, X[n - 1][1]) for ya, yb, a in flaps for n, w in zip(*at_theta90(ya, yb))]
    raw = sum(v * nrm[e][2] for e, v in belly.items()) + sum(a for _, a, _ in flap_nodes)
    k = 0.5e6 / raw
    Fy = -sum(k * v * nrm[e][1] for e, v in belly.items())
    Fz = -0.5e6
    Mx = 0.0
    for e, v in belly.items():
        for N, q, nda in F.integrate(M, M.els[e]):
            f = -k * v * nda
            Mx += q[1] * f[2] - q[2] * f[1]
    Mx += sum(-k * a * y for _, a, y in flap_nodes)
    pts = [(cen[e], mass[e]) for e in range(ne)] + [(X[n - 1], m) for n, m in lumps]
    m_all = sum(m for _, m in pts)
    my = sum(m * p[1] for p, m in pts); myy = sum(m * p[1] ** 2 for p, m in pts); mz = sum(m * p[2] for p, m in pts)
    by = -Fy / m_all                                                 # uniform, along the axis
    # sum m (a0 + a1 y) = -Fz ;  Mx + sum m (y (a0 + a1 y) - z by) = 0
    a0, a1 = np.linalg.solve([[m_all, my], [my, myy]], [-Fz, -Mx + mz * by])
    loads['side']['dload'] = [(e, -k * v) for e, v in belly.items()]
    loads['side']['grav'] = []
    for e in range(ne):
        g = np.array([0, by, a0 + a1 * cen[e][1]])
        loads['side']['grav'].append((e, float(np.linalg.norm(g)), tuple(g / np.linalg.norm(g))))
    cl = [(n, 3, -k * a) for n, a, _ in flap_nodes]
    for n, m in lumps:
        cl += [(n, 3, m * (a0 + a1 * X[n - 1][1])), (n, 2, m * by)]
    loads['side']['cload'] = cl

    # heating of the belly side: free thermal strain of the skin; what is inside stays cold
    temp = {}
    for n in skin_nodes:
        x, y, z = X[n - 1]
        d = 1e-3
        slope = (F.nose_r(min(F.L, y + d)) - F.nose_r(max(0, y - d))) / (min(F.L, y + d) - max(0, y - d))
        c = (math.cos(math.atan2(x, z)) if math.hypot(x, z) > 1e-6 else 0) / math.hypot(1, slope)
        temp[n] = 20 + DT_UNIT * heat_share(c)
    loads['heat']['temp'] = temp

    info['levels'] = levels
    info['mass'] = dict(shell=float(mass.sum()) * 2, lumps=float(sum(m for _, m in lumps)) * 2,
                        skin=float(sum(mass[e] for e, el in enumerate(M.els) if M.patches[el['patch']]['part'] == 'skin')) * 2)
    def node_at(x, y, z):
        return min(skin_nodes, key=lambda n: (X[n - 1][0] - x) ** 2 + (X[n - 1][1] - y) ** 2 + (X[n - 1][2] - z) ** 2)

    # applied force on the half ship per case, N (y along the axis, z towards the belly)
    applied = {}
    for c in CASES:
        f = np.zeros(3)
        for e, p in loads[c]['dload']:
            f += p * nrm[e]
        for e, g, d in loads[c].get('grav', []):
            f += mass[e] * g * np.array(d)
        for n, dof, v in loads[c]['cload']:
            f[dof - 1] += v
        applied[c] = [float(f[1]), float(f[2])]
    info['applied'] = applied

    # ccx prints as RF the whole external force at a node: the support's reaction plus whatever load sits on that
    # node. The share of the loads on the printed nodes is found here, to be taken off again.
    held_nodes = {True: {node_at(0, 0, F.R), node_at(0, 0, -F.R)}, False: set(ring_at(0.0))}
    own = {c: np.zeros(3) for c in CASES}
    for c in CASES:
        nodes, L = held_nodes[c in FREE], loads[c]
        press = dict()
        for e, p in L['dload']:
            press[e] = press.get(e, 0) + p
        grav = {e: (g, d) for e, g, d in L.get('grav', [])}
        for e, el in enumerate(M.els):
            at = [i for i, n in enumerate(el['n']) if n in nodes]
            if not at or (e not in press and e not in grav):
                continue
            pts = list(F.integrate(M, el))
            area = sum(np.linalg.norm(nda) for _, _, nda in pts)
            for i in at:
                own[c] += press.get(e, 0) * sum(N[i] * nda for N, _, nda in pts)
                if e in grav:
                    g, d = grav[e]
                    own[c] += mass[e] * g * np.array(d) * sum(N[i] * np.linalg.norm(nda) for N, _, nda in pts) / area
        for n, dof, v in L['cload']:
            if n in nodes:
                own[c][dof - 1] += v
    info['atSupport'] = {c: [float(own[c][1]), float(own[c][2])] for c in CASES}

    # ----- the deck -----
    def nset(name, ns):
        return '*NSET,NSET=%s\n' % name + ''.join(','.join(map(str, ns[i:i + 12])) + ',\n' for i in range(0, len(ns), 12))


    used = sorted({n for el in M.els for n in el['n']})
    o = ['*NODE,NSET=NALL\n'] + ['%d,%.7f,%.7f,%.7f\n' % ((i + 1,) + tuple(X[i])) for i in range(len(X))]
    for typ, size in (('S8R', 8), ('S6', 6)):
        o.append('*ELEMENT,TYPE=%s,ELSET=E%d\n' % (typ, size))
        o += ['%d,%s\n' % (e + 1, ','.join(map(str, el['n']))) for e, el in enumerate(M.els) if len(el['n']) == size]
    o.append('*ELSET,ELSET=EALL\nE8,E6\n')
    groups = {}
    for e, el in enumerate(M.els):
        groups.setdefault(round(el['t'], 6), []).append(e + 1)
    for i, (th, es) in enumerate(groups.items()):
        o.append('*ELSET,ELSET=T%d\n' % i + ''.join(','.join(map(str, es[k:k + 12])) + ',\n' for k in range(0, len(es), 12)))
    sym = nodes_where(lambda x, y, z: abs(x) < 1e-6)
    base = ring_at(0.0)
    a, b = node_at(0, 0, F.R), node_at(0, 0, -F.R)
    o += [nset('SYM', sym), nset('BASE', base), nset('PA', [a]), nset('PB', [b])]
    o.append('*MATERIAL,NAME=STEEL\n*ELASTIC\n%g,%g\n*DENSITY\n%g\n*EXPANSION,ZERO=20\n%g\n' % (F.E0, F.NU0, F.RHO0, F.A0))
    for i, th in enumerate(groups):
        o.append('*SHELL SECTION,ELSET=T%d,MATERIAL=STEEL\n%.6f\n' % (i, th))
    o.append('*INITIAL CONDITIONS,TYPE=TEMPERATURE\nNALL,20\n')
    held = 'SYM,1,1\nSYM,5,6\n'
    head, o, steps = ''.join(o), [], {}
    for i, c in enumerate(CASES):
        L = loads[c]
        o = ['*STEP\n*STATIC\n']
        o.append('*BOUNDARY\n' + held + ('PA,2,3\nPB,2,2\n' if c in FREE else 'BASE,2,2\nPA,3,3\n'))
        # pressure goes in as the equal nodal forces of the mid surface, not as *DLOAD: ccx integrates a pressure over
        # the bricks it grows from a shell, and where three walls meet they do not close (0.1 % of a dome's push was
        # left over). With nodal forces a closed tank sums to nothing; stresses differ by 0.14 MPa at the most.
        push = {}
        for e, p in L['dload']:
            for N, _, nda in F.integrate(M, M.els[e]):
                for k, n in enumerate(M.els[e]['n']):
                    push[n] = push.get(n, 0) + p * N[k] * nda
        o.append('*DLOAD\n' + ''.join('%d,GRAV,%.8g,%.8f,%.8f,%.8f\n' % ((e + 1, g) + tuple(d)) for e, g, d in L.get('grav', [])))
        point = {(n, d + 1): v[d] for n, v in push.items() for d in range(3) if abs(v[d]) > 1e-9}
        for n, dof, v in L['cload']:
            point[n, dof] = point.get((n, dof), 0) + v
        o.append('*CLOAD\n' + ''.join('%d,%d,%.8g\n' % (n, dof, v) for (n, dof), v in point.items()))
        T = L['temp']
        o.append('*TEMPERATURE\nNALL,20\n' + (''.join('%d,%.4f\n' % kv for kv in T.items()) if T else ''))
        o.append('*NODE PRINT,NSET=NALL\nU\n')
        o.append('*NODE PRINT,NSET=%s,TOTALS=ONLY\nRF\n' % ('PA' if c in FREE else 'BASE'))
        if c in FREE:
            o.append('*NODE PRINT,NSET=PB,TOTALS=ONLY\nRF\n')
        o.append('*EL PRINT,ELSET=EALL,GLOBAL=YES\nS%s\n*END STEP\n' % (',COORD' if i == 0 else ''))
        steps[c] = ''.join(o)
    return (head, steps), info


# ---------------------------------------------------------------- reading what ccx printed ---------------------------
def read_dat(path, nn):
    """yields ('u', array[nn,3]) | ('rf', [fx,fy,fz]) | ('s', array[rows, 8]) | ('x', array[rows, 5]) in file order"""
    kind, buf = None, []

    def done():
        if not kind or not buf:
            return None
        text = re.sub(r'_shell_\d+', '', ''.join(buf))
        v = np.array(text.split(), dtype=float)
        if kind == 'u':
            v = v.reshape(-1, 4)
            u = np.zeros((nn, 3))
            u[v[:, 0].astype(int) - 1] = v[:, 1:]
            return ('u', u)
        if kind == 'rf':
            return ('rf', v)
        return (kind, v.reshape(-1, 8 if kind == 's' else 5))

    with open(path) as fh:
        for line in fh:
            head = None
            if 'for set' in line:
                head = 'u' if 'displacements' in line else 'rf' if 'total force' in line else 's' if 'stresses' in line else 'x' if 'coordinates' in line else '?'
            if head:
                r = done()
                if r:
                    yield r
                kind, buf = head, []
            elif line.strip():
                buf.append(line)
    r = done()
    if r:
        yield r


def extractor(M, coords):
    """per element the matrix that takes its integration points to (4 corners x outer, inner), and their local frames"""
    X = M.xyz
    ne = len(M.els)
    rows = [[] for _ in range(ne)]
    for k, r in enumerate(coords):
        rows[int(r[0]) - 1].append(k)
    npt = max(len(r) for r in rows)
    W = np.zeros((ne, 8, npt))
    idx = np.zeros((ne, npt), int)
    frames = np.zeros((ne, npt, 2, 3))
    for e, el in enumerate(M.els):
        quad = len(el['n']) == 8
        shape = F.shape8 if quad else F.shape6
        P = X[[n - 1 for n in el['n']]]
        t = el['t']
        kind = M.patches[el['patch']]['kind'] if M.patches[el['patch']]['part'] != 'frame' else 'frame'
        uvz = []
        for q, k in enumerate(rows[e]):
            p = coords[k][2:5]
            u = v = 0.0 if quad else 1 / 3
            z = 0.0
            for _ in range(12):
                N, du, dv = shape(u, v)
                a, b = du @ P, dv @ P
                n = np.cross(a, b); n /= np.linalg.norm(n)
                res = p - (N @ P + z * t / 2 * n)
                J = np.column_stack([a, b, t / 2 * n])
                d = np.linalg.solve(J, res)
                u += d[0]; v += d[1]; z += d[2]
                if np.abs(d[:2]).max() < 1e-6:
                    break
            uvz.append((u, v, z))
            th = math.atan2(p[0], p[2])
            radial = np.array([math.sin(th), 0, math.cos(th)])
            tang = np.array([math.cos(th), 0, -math.sin(th)])
            if kind == 'rad':                   # a stringer: along it, and across its depth
                es, et = np.array([0.0, 1, 0]), radial
            elif kind == 'frame':               # a ring web: across its depth, and round
                es, et = -radial, tang
            else:                               # a surface: along the meridian, and round
                es, et = np.cross(n, tang), tang
                es /= np.linalg.norm(es)
            frames[e, q] = es, et
            idx[e, q] = k
        uvz = np.array(uvz)
        side = np.where(uvz[:, 2] > 0, 1.0, -1.0)
        uu, vv = uvz[:, 0], uvz[:, 1]
        basis = (lambda u, v, s: np.stack([u * 0 + 1, u, v, u * v, s, u * s, v * s], -1)) if quad else (lambda u, v, s: np.stack([u * 0 + 1, u, v, s, u * s, v * s], -1))
        pinv = np.linalg.pinv(basis(uu, vv, side))
        cu = np.array([-1.0, 1, 1, -1]) if quad else np.array([0.0, 1, 0, 0])
        cv = np.array([-1.0, -1, 1, 1]) if quad else np.array([0.0, 0, 1, 0])
        f = math.sqrt(3)                        # the printed points sit at +-t/(2 sqrt 3), the faces at +-t/2
        target = np.concatenate([basis(cu, cv, np.full(4, f)), basis(cu, cv, np.full(4, -f))])
        W[e, :, :len(rows[e])] = target @ pinv
        if not quad:
            W[e, 3] = 0; W[e, 7] = 0
    return W, idx, frames


def patch_nodes(M):
    """the stored order: patch by patch, row by row, column by column"""
    out, at = [], 0
    for p in M.patches:
        keys = sorted(p['grid'])
        ni = max(k[0] for k in keys) + 1
        nj = max(k[1] for k in keys) + 1
        p['ni'], p['nj'], p['off'] = ni, nj, at
        g = np.zeros(ni * nj, int)
        for (i, j), n in p['grid'].items():
            g[i * nj + j] = n
        out.append(g)
        at += ni * nj
    return np.concatenate(out), at


def element_slots(M):
    """(element, 4 corners) -> stored slot; -1 where the corner is not there (triangles)"""
    slot = -np.ones((len(M.els), 4), int)
    extra = []                                   # the crown node is stored once per column
    for e, el in enumerate(M.els):
        p = M.patches[el['patch']]
        i, j = el['i'], el['j']
        cells = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
        for c, n in enumerate(el['n'][:4 if len(el['n']) == 8 else 3]):
            keys = [k for k in cells if p['grid'][k] == n]
            slot[e, c] = p['off'] + keys[0][0] * p['nj'] + keys[0][1]
            extra += [(slot[e, c], p['off'] + k[0] * p['nj'] + k[1]) for k in keys[1:]]
    return slot, extra


def solve(t_mm, stringers):
    os.makedirs(WORK, exist_ok=True)
    name = 's%d_t%g' % (stringers, t_mm)
    t0 = time.time()
    M = F.build(t_mm / 1000, bool(stringers))
    inp, info = deck(M, t_mm / 1000, stringers)
    print('deck', len(M.els), 'elements', len(M.xyz), 'nodes', round(time.time() - t0, 1), 's', flush=True)
    # one job a case: this ccx crashes when the supports and loads are changed between the steps of one job
    t0 = time.time()
    head, steps = inp
    env = dict(os.environ, OMP_NUM_THREADS='1')

    def run(c):
        job = name + '_' + c
        open(os.path.join(WORK, job + '.inp'), 'w').write(head + steps[c])
        with open(os.path.join(WORK, job + '.log'), 'w') as log:
            subprocess.run(['nice', 'ccx', '-i', job], cwd=WORK, stdout=log, stderr=log, check=True, env=env)
        for ext in ('.inp', '.frd', '.12d', '.cvg', '.sta'):
            if os.path.exists(os.path.join(WORK, job + ext)):
                os.remove(os.path.join(WORK, job + ext))

    with ThreadPoolExecutor(2) as pool:
        list(pool.map(run, CASES))
    print('ccx', round(time.time() - t0, 1), 's', flush=True)
    post(M, info, name)


def post(M, info, name):
    t0 = time.time()
    order, total = patch_nodes(M)
    slot, extra = element_slots(M)
    nn = len(M.xyz)
    coords = None

    corner = []

    def nodal(S):
        L = S[idx][..., 2:]                     # (ne, npt, 6): sxx syy szz sxy sxz syz
        T = np.empty(L.shape[:2] + (3, 3))
        for (a, b), k in zip(((0, 0), (1, 1), (2, 2), (0, 1), (0, 2), (1, 2)), range(6)):
            T[..., a, b] = T[..., b, a] = L[..., k]
        es, et = frames[:, :, 0], frames[:, :, 1]
        local = np.stack([np.einsum('eqa,eqab,eqb->eq', es, T, es), np.einsum('eqa,eqab,eqb->eq', et, T, et), np.einsum('eqa,eqab,eqb->eq', es, T, et)], -1)
        face = np.einsum('eoq,eqk->eok', W, local)          # (ne, 8, 3): four corners outer, four inner
        acc, cnt = np.zeros((total, 6)), np.zeros(total)
        ok = slot >= 0
        np.add.at(cnt, slot[ok], 1)
        for f in range(2):
            np.add.at(acc[:, 3 * f:3 * f + 3], slot[ok], face[:, 4 * f:4 * f + 4][ok])
        corner.append(np.concatenate([face[:, :4], face[:, 4:]], axis=2))      # unaveraged: (ne, 4, 6)
        for a, b in extra:
            acc[b] += acc[a]; cnt[b] += cnt[a]
        return acc / np.maximum(cnt, 1)[:, None]

    res = {}
    for c in CASES:
        res[c] = dict(rf=np.zeros(3))
        for kind, v in read_dat(os.path.join(WORK, name + '_' + c + '.dat'), nn):
            if kind == 'rf':
                res[c]['rf'] += v
            elif kind == 'x':
                coords = v
            else:
                res[c][kind] = v
        os.remove(os.path.join(WORK, name + '_' + c + '.dat'))
    W, idx, frames = extractor(M, coords)
    U = np.zeros((len(CASES), total, 3))
    S = np.zeros((len(CASES), total, 6))
    for k, c in enumerate(CASES):
        U[k] = np.where(order[:, None] > 0, res[c]['u'][np.maximum(order, 1) - 1], 0)
        S[k] = nodal(res[c]['s'])
    patches = [{k: p[k] for k in ('name', 'kind', 'part', 'r', 'y', 'th', 'ni', 'nj', 'off')} for p in M.patches]
    for p, q in zip(patches, M.patches):
        p['cells'] = sorted([list(k) for k in q['els']])
    info.update(patches=patches, nodes=total, elements=len(M.els), meshNodes=len(M.xyz), rf={c: [float(res[c]['rf'][1] - info['atSupport'][c][0]), float(res[c]['rf'][2] - info['atSupport'][c][1])] for c in CASES})
    np.savez_compressed(os.path.join(WORK, name + '.npz'), U=U.astype(np.float32), S=S.astype(np.float32), E=np.array(corner, np.float32), slot=slot)
    json.dump(info, open(os.path.join(WORK, name + '.json'), 'w'))
    print('read', round(time.time() - t0, 1), 's')
    for c in CASES:
        a, r = info['applied'][c], info['rf'][c]
        print('  %-8s applied %12.0f %12.0f  reaction %12.0f %12.0f  |u| %.4g mm  |s| %.4g MPa' % (c, a[0], a[1], r[0], r[1], np.abs(res[c]['u']).max() * 1e3, np.abs(S[CASES.index(c)]).max() / 1e6))


if __name__ == '__main__':
    if sys.argv[1] == 'solve':
        solve(float(sys.argv[2]), int(sys.argv[3]))
    else:
        import fea_bake
        fea_bake.bake(WORK, OUT)
