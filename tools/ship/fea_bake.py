"""SKY-229 package A: pack the solved unit cases into what the browser loads.

  assets/lab/ship/data/fea.json        patches, masses, loads, reactions, scales (and, from fea_check.py, checks)
  assets/lab/ship/data/fea_s1.bin      gzip: with stringers       fea_s0.bin: without
Layout after gunzip and undoing the byte shuffle (all low bytes, then all high bytes), int16 little endian:
  nodal:  for t in 3,4,5 mm; for case; for component (ux uy uz, outer s th sth, inner s th sth): one value a node
  raw:    for t = 4 mm only; for case; for component (the six stresses): one value an element corner, stored as the
          difference from the node average (so the browser can show the unaveraged element stresses)
Nodal rows are stored as the difference from the value two columns before (stringers repeat every second column).
Called by `fea_run.py bake`."""
import gzip
import json
import math
import os

import numpy as np

TS = [3, 4, 5]
FULL_SCALE = 3000            # steps from zero to the largest value of one case: 0.033 % of it (keeps the files under 6 MB)


def rigid_free(U, pos, skin):
    """take the arbitrary rigid motion (up, sideways, a turn about x) out of a self-balanced case"""
    p = pos[skin]
    c = p.mean(0)
    A = np.zeros((len(p) * 2, 3))
    A[0::2, 0] = 1; A[0::2, 2] = -(p[:, 2] - c[2])          # uy = ty - w (z - cz)
    A[1::2, 1] = 1; A[1::2, 2] = (p[:, 1] - c[1])           # uz = tz + w (y - cy)
    b = np.empty(len(p) * 2)
    b[0::2], b[1::2] = U[skin, 1], U[skin, 2]
    ty, tz, w = np.linalg.lstsq(A, b, rcond=None)[0]
    U = U.copy()
    U[:, 1] -= ty - w * (pos[:, 2] - c[2])
    U[:, 2] -= tz + w * (pos[:, 1] - c[1])
    return U


def positions(patches, n):
    pos = np.zeros((n, 3))
    for p in patches:
        for i in range(p['ni']):
            for j in range(p['nj']):
                k = p['off'] + i * p['nj'] + j
                if p['kind'] == 'rev':
                    r, y, th = p['r'][i], p['y'][i], p['th'][j]
                else:
                    r, y, th = p['r'][j], p['y'][i], p['th'][0]
                pos[k] = r * math.sin(th), y, r * math.cos(th)
    return pos


def lag(a, patches):
    """difference along each patch row, two columns back"""
    out = a.copy()
    for p in patches:
        g = a[p['off']:p['off'] + p['ni'] * p['nj']].reshape(p['ni'], p['nj'])
        d = g.copy()
        d[:, 2:] -= g[:, :-2]
        out[p['off']:p['off'] + p['ni'] * p['nj']] = d.ravel()
    return out


def bake(work, out):
    import fea_run as R
    import fea_mesh as F
    os.makedirs(out, exist_ok=True)
    head = dict(cases=R.CASES, t=TS, E=193e9, nu=0.29, rho=7900, alpha=17.3e-6, dT=R.DT_UNIT, full=F.FILL, low=F.LOW, variants={})
    path = os.path.join(out, 'fea.json')
    if os.path.exists(path):
        old = json.load(open(path))
        for k in ('buckle', 'study', 'checks'):
            if k in old:
                head[k] = old[k]
    for st in (1, 0):
        chunks, meta = [], dict(scale={}, rf={}, applied={}, mass={})
        first = None
        for t in TS:
            name = 's%d_t%g' % (st, t)
            I = json.load(open(os.path.join(work, name + '.json')))
            D = np.load(os.path.join(work, name + '.npz'))
            U, S = D['U'].astype(float), D['S'].astype(float)
            if first is None:
                first = I
            assert I['nodes'] == first['nodes']
            n, patches = I['nodes'], I['patches']
            pos = positions(patches, n)
            skin = np.zeros(n, bool)
            for p in patches:
                if p['name'] == 'skin':
                    skin[p['off']:p['off'] + p['ni'] * p['nj']] = True
            us, ss = [], []
            for k, c in enumerate(R.CASES):
                u = rigid_free(U[k], pos, skin) if c in R.FREE else U[k]
                su = max(np.abs(u).max(), 1e-9) / FULL_SCALE
                s_s = max(np.abs(S[k]).max(), 1.0) / FULL_SCALE
                us.append(float('%.6g' % su)); ss.append(float('%.6g' % s_s))
                for comp in range(9):
                    v = u[:, comp] if comp < 3 else S[k][:, comp - 3]
                    q = np.round(v / (us[-1] if comp < 3 else ss[-1])).astype(np.int16)
                    chunks.append(lag(q, patches))
            meta['scale'][str(t)] = dict(u=us, s=ss)
            meta['rf'][str(t)] = I['rf']
            meta['applied'][str(t)] = I['applied']
            meta['mass'][str(t)] = I['mass']
        # unaveraged element corners, 4 mm
        D = np.load(os.path.join(work, 's%d_t4.npz' % st))
        S, E, slot = D['S'].astype(float), D['E'].astype(float), D['slot']
        ok = slot >= 0
        for k in range(len(R.CASES)):
            s_s = meta['scale']['4']['s'][k]
            d = E[k][ok] - S[k][slot[ok]]                       # (corners, 6)
            for comp in range(6):
                chunks.append(np.round(d[:, comp] / (s_s * 4)).astype(np.int16))
        raw = np.concatenate(chunks).astype('<i2').tobytes()
        b = np.frombuffer(raw, np.uint8)
        packed = gzip.compress(np.concatenate([b[0::2], b[1::2]]).tobytes(), 9, mtime=0)
        open(os.path.join(out, 'fea_s%d.bin' % st), 'wb').write(packed)
        patches = first['patches']
        # which wall each node of the skin has: 0 = t, 1 = 1.4 t, 2 = 3 t, 3 = the 20 mm doubler round the pins
        import fea_mesh as F
        M = F.build(0.004, bool(st))
        R.patch_nodes(M)
        sp = M.patches[0]
        code = np.zeros(sp['ni'] * sp['nj'], int)
        for e, el in enumerate(M.els):
            if el['patch'] != 0:
                continue
            k_ = el['t'] / 0.004
            c = 3 if el['t'] == 0.020 else 2 if k_ > 2.5 else 4 if k_ > 1.7 else 1 if k_ > 1.2 else 0
            for key in ((el['i'], el['j']), (el['i'], el['j'] + 1), (el['i'] + 1, el['j']), (el['i'] + 1, el['j'] + 1)):
                k = key[0] * sp['nj'] + key[1]
                code[k] = max(code[k], c)
        meta.update(n=first['nodes'], elements=first['elements'], meshNodes=first['meshNodes'], levels=first['levels'], skinWall=''.join(map(str, code)), corners=int(ok.sum()),
                    patches=[dict(name=p['name'], kind=p['kind'], part=p['part'], ni=p['ni'], nj=p['nj'], off=p['off'],
                                  r=[round(v, 4) for v in p['r']], y=[round(v, 4) for v in p['y']], th=[round(v, 5) for v in p['th']],
                                  cells=''.join('1' if [i, j] in p['cells'] else '0' for i in range(p['ni'] - 1) for j in range(p['nj'] - 1))) for p in patches])
        head['variants']['s%d' % st] = meta
        print('fea_s%d.bin' % st, round(len(packed) / 1e6, 2), 'MB, raw', round(len(raw) / 1e6, 1), 'MB')
    json.dump(head, open(path, 'w'), separators=(',', ':'))
    print('fea.json', round(os.path.getsize(path) / 1e3), 'kB')
