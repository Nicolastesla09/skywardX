#!/usr/bin/env python3
"""Turns the snapshots of bake-universe-pm.py into what "The universe" loads (assets/films/data/hd/universe-*):
  universe-web{1..4}  a slab 100 x 100 x 25 Mpc/h of the box at z = 15, 8, 4, 2 (192 x 192 x 48)
  universe-fil{0,1}   a 30 Mpc/h cube round a filament at z = 4 and 2 (160^3)
  universe-dawn       a 25 Mpc/h cube: matter at z = 15 and 8, and the film second at which each place turns ionised
  universe-run.json/.bin  galaxies (the densest places, each followed back with one of its particles), the filament path,
                      the first sources and the cluster
Volume bytes: channel 0 = log10(density / mean) from -1.3 to 2.7; channel 1 = log10(velocity spread, km/s) from 1.3 to 3.2
(a stand-in for how strongly gas there has been shock heated; the run has no gas). The ionisation front is not a
radiative-transfer run: it spreads from the densest places of the same field, slower where matter is dense.
usage: python bake-universe-volumes.py WORKDIR"""
import gzip, json, os, sys
import numpy as np, numba as nb
from scipy.ndimage import gaussian_filter, maximum_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

WORK = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "films", "data", "hd")
L, NP = 100.0, 256
MP = 2.775e11 * 0.311 * (L / NP)**3              # particle mass, Msun/h

@nb.njit(fastmath=True)
def cic(q, v, n, per, rho, mom, m2, want):
    """q: positions in cells of an n0 x n1 x n2 grid; per: wrap round"""
    n0, n1, n2 = n
    for p in range(q.shape[0]):
        fx, fy, fz = q[p, 0] - .5, q[p, 1] - .5, q[p, 2] - .5
        i, j, k = int(np.floor(fx)), int(np.floor(fy)), int(np.floor(fz))
        dx, dy, dz = fx - i, fy - j, fz - k
        for a in range(2):
            for b in range(2):
                for c in range(2):
                    u, s, t = i + a, j + b, k + c
                    if per:
                        u %= n0; s %= n1; t %= n2
                    elif u < 0 or s < 0 or t < 0 or u >= n0 or s >= n1 or t >= n2:
                        continue
                    w = (dx if a else 1 - dx) * (dy if b else 1 - dy) * (dz if c else 1 - dz)
                    rho[u, s, t] += w
                    if want:
                        e = 0.0
                        for d in range(3):
                            mom[u, s, t, d] += w * v[p, d]
                            e += v[p, d] * v[p, d]
                        m2[u, s, t] += w * e

def snap(z, shift):
    x = np.load(os.path.join(WORK, f"x_z{z}.npy")).astype(np.float32) * (L / 65536) + L / 65536 / 2
    v = np.load(os.path.join(WORK, f"v_z{z}.npy")).astype(np.float32)
    x += shift.astype(np.float32)
    np.mod(x, np.float32(L), out=x)
    return x, v

def fields(x, v, corner, size, dims):
    """density (of the mean) and velocity spread on a box of dims cells starting at corner (Mpc/h), size Mpc/h"""
    cell = np.float32(size[0] / dims[0])
    d = x - corner.astype(np.float32)
    d -= L * np.round((d - np.array(size, np.float32) / 2) / L)        # nearest image to the middle of the box
    m = np.all((d > -4 * cell) & (d < np.array(size, np.float32) + 4 * cell), axis=1)
    q, w = d[m] / cell, v[m]
    del d
    pad = 4
    n = tuple(int(a) + 2 * pad for a in dims)
    rho = np.zeros(n, np.float32)
    mom = np.zeros(n + (3,), np.float32)
    m2 = np.zeros(n, np.float32)
    cic(q + pad, w, n, False, rho, mom, m2, True)
    mean = float((size[0] / dims[0])**3 / (L / NP)**3)
    cut = lambda a: a[pad:-pad, pad:-pad, pad:-pad]
    r = [gaussian_filter(rho, s) for s in (0.55, 1.3, 2.8)]
    k = np.clip(np.log10(r[1] / mean + 1e-6) / np.log10(6) + 0.25, 0, 1)          # 1 where matter is thick
    k2 = np.clip(k * 2 - 1, 0, 1)
    k1 = np.clip(k * 2, 0, 1)
    dens = (r[2] * (1 - k1) + r[1] * k1) * (1 - k2) + r[0] * k2
    b = gaussian_filter(rho, 1.0) + 1e-6
    sig = gaussian_filter(m2, 1.0) / b
    for c in range(3):
        sig -= (gaussian_filter(mom[..., c], 1.0) / b)**2
    return cut(dens) / mean, np.sqrt(np.maximum(cut(sig), 1))

enc_d = lambda d: np.clip((np.log10(d + 1e-3) + 1.3) / 4.0 * 255 + .5, 0, 255).astype(np.uint8)
enc_t = lambda s: np.clip((np.log10(s) - 1.3) / 1.9 * 255 + .5, 0, 255).astype(np.uint8)

def write(name, chans, extra=None):
    """arrays indexed [x, y, z]; the file runs x fastest"""
    a = np.stack([c.transpose(2, 1, 0) for c in chans], -1)
    raw = a.tobytes()
    with gzip.GzipFile(os.path.join(OUT, name + ".vol.bin"), "wb", 9, mtime=0) as g:
        g.write(raw)
    j = {"size": [int(a.shape[2]), int(a.shape[1]), int(a.shape[0])], "channels": len(chans), "scale": 1 / 255, "bias": 0}
    j.update(extra or {})
    json.dump(j, open(os.path.join(OUT, name + ".vol.json"), "w"))
    print(name, a.shape, round(os.path.getsize(os.path.join(OUT, name + ".vol.bin")) / 1e6, 2), "MB", flush=True)

def peaks(dens, n_max, nb_size, floor):
    mx = maximum_filter(dens, nb_size, mode="wrap")
    idx = np.argwhere((dens == mx) & (dens > floor))
    mass = gaussian_filter(dens, 1.2, mode="wrap")[tuple(idx.T)]
    order = np.argsort(-mass)[:n_max]
    return idx[order], mass[order]

def whole(x, n):
    rho = np.zeros((n, n, n), np.float32)
    dummy = np.zeros((1, 3), np.float32)
    cic(x * np.float32(n / L), dummy, (n, n, n), True, rho, np.zeros((1, 1, 1, 3), np.float32), np.zeros((1, 1, 1), np.float32), False)
    return rho * float(n**3 / NP**3)

def main():
    zero = np.zeros(3)
    # where to look: the heaviest halo of today, and the slab that holds it
    x, v = snap(0, zero)
    d0 = whole(x, 256)
    pk, pm = peaks(d0, 40, 9, 30)
    big = (pk[0] + 0.5) * (L / 256)
    # M200 of the heaviest halo from the particles round its densest point
    d = x - big.astype(np.float32)
    d -= L * np.round(d / L)
    r = np.sqrt((d**2).sum(1))
    r = np.sort(r[r < 6])
    inside = np.arange(1, len(r) + 1) * MP / (4 / 3 * np.pi * r**3)
    rho_c = 2.775e11
    k200 = np.argmax((inside < 200 * rho_c) & (r > 0.3))
    R200, M200 = float(r[k200]), float((k200 + 1) * MP)
    print("heaviest halo: M200 = %.2e Msun/h, R200 = %.2f Mpc/h" % (M200, R200), flush=True)
    del d, r
    # shift so that the heavy halo sits a little off the middle of the slab
    shift = np.mod(np.array([L * 0.60, L * 0.58, L * 0.52]) - big, L)
    big = np.mod(big + shift, L)
    # the heaviest halo and its members (for the lens)
    corner = big - 8
    xs = np.mod(x + shift.astype(np.float32), L).astype(np.float32)
    dk, _ = fields(xs, v, corner, (16, 16, 16), (96, 96, 96))
    pk, pm = peaks(dk, 260, 4, 25)
    members = [[*(np.round((p + 0.5) / 96 * 16 - 8, 3).tolist()), round(float(m / pm[0]), 4)] for p, m in zip(pk, pm)]
    del x, v, xs, d0

    # the web slab at five ages
    for i, z in enumerate((30, 15, 8, 4, 2)):
        src = z
        if not os.path.exists(os.path.join(WORK, f"x_z{z}.npy")):
            raise SystemExit("missing snapshot %d" % z)
        x, v = snap(src, shift)
        dn, sg = fields(x, v, np.array([0, 0, L * 0.5 - 12.5]), (100, 100, 25), (192, 192, 48))
        if i:                                            # the film starts the slab at z = 15
            write(f"universe-web{i}", [enc_d(dn), enc_t(sg)], {"box": [100, 100, 25], "z": z})

    # galaxies at z = 2, followed back
    x, v = snap(2, shift)
    d2 = whole(x, 384)
    pk, pm = peaks(d2, 9000, 5, 30)
    cell = (np.floor(x * np.float32(384 / L)).astype(np.int64) % 384)
    cid = (cell[:, 0] * 384 + cell[:, 1]) * 384 + cell[:, 2]
    del cell
    order = np.argsort(cid, kind="stable")
    sid = cid[order]
    want = (pk[:, 0] * 384 + pk[:, 1]) * 384 + pk[:, 2]
    at = np.searchsorted(sid, want)
    ok = (at < len(sid)) & (sid[np.minimum(at, len(sid) - 1)] == want)
    part, mass = order[at[ok]], pm[ok]
    gpos = (pk[ok] + 0.5) * (L / 384)
    del cid, sid, order, d2

    # the filament: the thickest way through the matter between two heavy knots of the slab
    dn, _ = fields(x, v, np.array([0, 0, L * 0.5 - 12.5]), (100, 100, 25), (192, 192, 48))
    inslab = np.abs(gpos[:, 2] - L / 2) < 7
    cand = [i for i in np.argsort(-mass) if inslab[i] and 15 < gpos[i, 0] < 85 and 15 < gpos[i, 1] < 85][:14]
    nx, ny, nz = dn.shape
    ids = np.arange(nx * ny * nz).reshape(dn.shape)
    cost = 1.0 / (dn + 0.15)**1.1
    rows, cols, vals = [], [], []
    for ax in range(3):
        a = [slice(None)] * 3
        b = [slice(None)] * 3
        a[ax], b[ax] = slice(0, -1), slice(1, None)
        a, b = tuple(a), tuple(b)
        rows.append(ids[a].ravel()); cols.append(ids[b].ravel()); vals.append(((cost[a] + cost[b]) / 2).ravel())
    G = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (ids.size, ids.size)).tocsr()
    vox = lambda p: np.clip(((p - np.array([0, 0, L * 0.5 - 12.5])) / (100 / 192)).astype(int), 0, np.array(dn.shape) - 1)
    best = None
    for s in cand[:6]:
        dist, pred = dijkstra(G, directed=False, indices=int(ids[tuple(vox(gpos[s]))]), return_predecessors=True)
        for t in cand:
            sep = np.linalg.norm(gpos[s] - gpos[t])
            if not 22 < sep < 34:
                continue
            end = int(ids[tuple(vox(gpos[t]))])
            path = [end]
            while pred[path[-1]] >= 0:
                path.append(int(pred[path[-1]]))
            along = dn.ravel()[path]
            score = float(np.percentile(along, 20)) * min(sep, 30) * (sep / (len(path) * 100 / 192 + 1e-6))
            if best is None or score > best[0]:
                best = (score, path[::-1], sep, float(np.median(along)), float(along.min()))
    score, path, sep, med, low = best
    pts = (np.stack(np.unravel_index(path, dn.shape), 1) + 0.5) * (100 / 192) + np.array([0, 0, L * 0.5 - 12.5])
    for _ in range(12):
        pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
    pts = pts[np.linspace(0, len(pts) - 1, 24).astype(int)]
    print("filament: %.0f Mpc/h long, median density %.1f, thinnest %.1f of the mean" % (sep, med, low), flush=True)
    fc = (pts.min(0) + pts.max(0)) / 2
    corner = fc - 17
    for i, z in enumerate((4, 2)):
        xz, vz = snap(z, shift)
        df, sf_ = fields(xz, vz, corner, (34, 34, 34), (160, 160, 160))
        write(f"universe-fil{i}", [enc_d(df), enc_t(sf_)], {"box": [34, 34, 34], "z": z, "corner": corner.round(3).tolist()})

    # galaxy records: positions at the five ages (u16 of the box) and the mass
    rec = np.zeros((len(part), 5, 3), np.uint16)
    for i, z in enumerate((30, 15, 8, 4, 2)):
        xz = np.load(os.path.join(WORK, f"x_z{z}.npy"))[part].astype(np.float64) * (L / 65536) + shift
        rec[:, i] = (np.mod(xz, L) / L * 65535).astype(np.uint16)

    # first stars: a 25 Mpc/h cube round the busiest place at z = 8
    x8, v8 = snap(8, shift)
    d8w = whole(x8, 128)
    sm = gaussian_filter(d8w, 6, mode="wrap")
    zmid = int(128 * 0.5)
    sm2 = np.zeros_like(sm)
    sm2[30:98, 30:98, zmid - 14:zmid + 14] = sm[30:98, 30:98, zmid - 14:zmid + 14]
    centre = (np.array(np.unravel_index(np.argmax(sm2), sm2.shape)) + 0.5) * (L / 128)
    corner = centre - 12.5
    a8, s8 = fields(x8, v8, corner, (25, 25, 25), (128, 128, 128))
    x15, v15 = snap(15, shift)
    a15, _ = fields(x15, v15, corner, (25, 25, 25), (128, 128, 128))
    pk, pm = peaks(a8, 400, 7, 4)
    # the earliest sources are the heaviest places; keep them apart
    src = []
    for p, m in zip(pk, pm):
        if np.all((p > 6) & (p < 121)) and all(np.linalg.norm(p - q) > 17 for q, _ in src):
            src.append((p, m))
        if len(src) >= 70:
            break
    n = 128
    ids = np.arange(n**3).reshape((n, n, n))
    cost = np.clip(a8, 0.15, 30)**0.55
    rows, cols, vals = [], [], []
    for off in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (1, 1, 0), (0, 1, 1), (1, 0, 1), (1, -1, 0), (0, 1, -1), (-1, 0, 1)):
        a = tuple(slice(max(0, -o), n - max(0, o)) for o in off)
        b = tuple(slice(max(0, o), n - max(0, -o)) for o in off)
        rows.append(ids[a].ravel()); cols.append(ids[b].ravel()); vals.append(((cost[a] + cost[b]) / 2 * np.linalg.norm(off)).ravel())
    # one extra node joined to every source with its hour of birth (in cells of travel)
    speed = 3.0
    born = [53.6 + 10.5 * (i / len(src))**0.6 for i in range(len(src))]
    for i, (p, m) in enumerate(src):
        rows.append(np.array([n**3])); cols.append(np.array([ids[tuple(p)]])); vals.append(np.array([(born[i] - 53.0) * speed + 1e-3]))
    G = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (n**3 + 1,) * 2).tocsr()
    dist = dijkstra(G, directed=False, indices=n**3)[:-1].reshape((n, n, n))
    # set the pace so that 40 per cent of the volume is ionised at film second 67
    lo, hi = 0.2, 60.0
    for _ in range(30):
        speed = (lo + hi) / 2
        G2 = G.copy()
        last = G2.getrow(n**3)
        col = last.indices
        G2.data[G2.indptr[n**3]:G2.indptr[n**3 + 1]] = [(born[[i for i, (p, _) in enumerate(src) if ids[tuple(p)] == c][0]] - 53.0) * speed + 1e-3 for c in col]
        dist = dijkstra(G2, directed=False, indices=n**3)[:-1].reshape((n, n, n))
        frac = float(np.mean(53.0 + dist / speed < 67.0))
        if abs(frac - 0.40) < 0.015:
            break
        lo, hi = (speed, hi) if frac < 0.40 else (lo, speed)
    arrive = 53.0 + dist / speed
    print("first stars: ionised share at second 67 =", round(frac, 2), flush=True)
    write("universe-dawn", [enc_d(a15), enc_d(a8), np.clip((arrive - 53.0) / 20.0 * 255, 0, 255).astype(np.uint8), enc_t(s8)], {"box": [25, 25, 25]})
    sources = [[*(np.round((p + 0.5) / n - 0.5, 4).tolist()), round(born[i], 2), round(float(m / src[0][1]), 3)] for i, (p, m) in enumerate(src)]

    with open(os.path.join(OUT, "universe-run.bin"), "wb") as f:
        f.write(rec.astype("<u2").tobytes())
        f.write(np.clip(np.log(mass / 30) / np.log(mass.max() / 30) * 255, 0, 255).astype(np.uint8).tobytes())
    json.dump({"galaxies": int(len(part)), "ages": [30, 15, 8, 4, 2], "box": L,
               "path": np.round(pts / L, 5).tolist(), "filCorner": np.round((fc - 17) / L, 5).tolist(), "filSize": 0.34,
               "sources": sources, "cluster": {"M200": M200, "R200": R200, "centre": np.round(big / L, 5).tolist(), "members": members},
               "particle": MP}, open(os.path.join(OUT, "universe-run.json"), "w"), separators=(",", ":"))
    print("galaxies", len(part), "DONE", flush=True)

main()
