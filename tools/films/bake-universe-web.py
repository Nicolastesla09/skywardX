#!/usr/bin/env python3
"""Bakes the cosmic web of "The universe" film: assets/films/data/universe-web.bin and .json.

Zel'dovich approximation (the start of most cosmological simulations) on a periodic box, followed by a few small steps of
each particle up the gradient of the smoothed density, which keeps threads thin where pure Zel'dovich would let them cross
and smear (a cheap stand-in for the adhesion model). Not a map of the real sky.
Record, 14 bytes little endian: q u16[3] (start, box lengths), d i16[3] (shift to today), rho u8, rnd u8.
The shader draws q + d * growth, so that the picture is a pure function of film time.
usage: python3 tools/films/bake-universe-web.py   (numpy only)"""
import heapq, json, os
import numpy as np

N, BOX, COUNT, NODES, SEED = 128, 110.0, 60000, 360, 61
HALF = 0.11                       # half the thickness of the slab, box lengths
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "films", "data")
rng = np.random.default_rng(SEED)

k1 = np.fft.fftfreq(N, 1.0 / N)
KX, KY, KZ = np.meshgrid(k1, k1, k1, indexing="ij")
K2 = KX**2 + KY**2 + KZ**2
K2[0, 0, 0] = 1
k = np.sqrt(K2) * 2 * np.pi / BOX
q = k / 0.14
T = np.log(1 + 2.34 * q) / (2.34 * q) * (1 + 3.89 * q + (16.1 * q)**2 + (5.46 * q)**3 + (6.71 * q)**4)**-0.25   # BBKS
amp = np.sqrt(k) * T * np.exp(-0.5 * (k * 1.9 * BOX / N)**2)
dk = np.fft.fftn(rng.standard_normal((N, N, N))) * amp
dk[0, 0, 0] = 0
delta = np.fft.ifftn(dk).real
dk *= 2.3 / delta.std()
psi = [np.fft.ifftn(1j * c / (K2 * 2 * np.pi) * dk).real for c in (KX, KY, KZ)]     # box lengths

g = (np.arange(N) + 0.5) / N
Q = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
Q = (Q + (rng.random(Q.shape) - 0.5) * 0.9 / N) % 1
X = (Q + np.stack([p.ravel() for p in psi], 1)) % 1

def deposit(x):
    f = x * N - 0.5
    i = np.floor(f).astype(np.int64)
    f -= i
    rho = np.zeros(N**3)
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                idx = (((i[:, 0] + a) % N) * N + (i[:, 1] + b) % N) * N + (i[:, 2] + c) % N
                rho += np.bincount(idx, w, N**3)
    return rho.reshape(N, N, N)

def smooth(a, cells):
    return np.fft.ifftn(np.fft.fftn(a) * np.exp(-0.5 * K2 * (2 * np.pi * cells / N)**2)).real

def sample(a, x):
    i = np.floor(x * N).astype(np.int64) % N
    return a[i[:, 0], i[:, 1], i[:, 2]]

for it, sm in enumerate((2.8, 2.2, 1.7, 1.4)):
    lg = np.log(np.maximum(smooth(deposit(X), sm), 0.05))
    gr = np.stack([sample((np.roll(lg, -1, a) - np.roll(lg, 1, a)) * 0.5, X) for a in range(3)], 1)     # per cell
    step = gr * (sm * sm * 0.75)
    L = np.linalg.norm(step, axis=1, keepdims=True)
    step *= np.minimum(1, sm * 0.8 / (L + 1e-9))
    X = (X + step / N) % 1
    print("step", it, "max density", round(float(deposit(X).max()), 1))

# the film looks at one slab of the box (as pictures of simulations do): the thickest knot is moved to its middle
r2 = smooth(deposit(X), 2.0)
shift = 0.5 - (np.array(np.unravel_index(np.argmax(r2), r2.shape)) + 0.5) / N
shift = np.round(shift * N) / N
r2 = np.roll(r2, tuple(int(v) for v in np.round(shift * N)), (0, 1, 2))
Q = (Q + shift) % 1
X = (X + shift) % 1
rho = smooth(deposit(X), 0.9)
R = np.maximum(sample(rho, X), 0)
p = (np.minimum(R, 30)**0.45 + 0.04) * (np.abs(X[:, 2] - 0.5) < HALF)
pick = rng.choice(len(Q), COUNT, replace=False, p=p / p.sum())      # already in random order: a prefix is a fair sample
rnk = np.clip(np.log1p(R) / np.log1p(60) * 255, 0, 255).astype(np.uint8)

def records(q0, x, r):
    d = x - q0
    d -= np.round(d)
    rec = np.zeros(len(q0), dtype=[("q", "<u2", 3), ("d", "<i2", 3), ("r", "u1"), ("s", "u1")])
    rec["q"] = np.clip(q0 * 65536, 0, 65535)
    rec["d"] = np.clip(d / DMAX * 32767, -32767, 32767)
    rec["r"] = r
    rec["s"] = rng.integers(0, 256, len(q0))
    return rec

D = X - Q
D -= np.round(D)
DMAX = float(np.abs(D).max()) + 1e-6

# knots: peaks of the more strongly smoothed density, inside the slab
top = np.ones_like(r2, bool)
for a in (-1, 0, 1):
    for b in (-1, 0, 1):
        for c in (-1, 0, 1):
            if a or b or c:
                top &= r2 > np.roll(r2, (a, b, c), (0, 1, 2))
top[:, :, np.abs((np.arange(N) + 0.5) / N - 0.5) > HALF * 0.8] = False
pk = np.argwhere(top)
pk = pk[np.argsort(-r2[top])][:NODES]
NX = (pk + 0.5) / N
# where a knot started: mean shift of the particles that ended near it
cell = np.floor(X * 32).astype(int)
cid = (cell[:, 0] * 32 + cell[:, 1]) * 32 + cell[:, 2]
cnt = np.bincount(cid, minlength=32**3)
mean = np.stack([np.bincount(cid, D[:, a], 32**3) / np.maximum(cnt, 1) for a in range(3)], 1)
c = np.floor(NX * 32).astype(int)
NQ = (NX - mean[(c[:, 0] * 32 + c[:, 1]) * 32 + c[:, 2]]) % 1
nr = np.clip(np.sort(r2[top])[::-1][:NODES], 0, None)
nr = np.clip(np.sqrt(nr / nr[0]) * 255, 0, 255).astype(np.uint8)

# the thread the camera follows: the cheapest way through dense matter between two strong knots, on a coarse grid
M = 64
c2 = rho.reshape(M, 2, M, 2, M, 2).mean((1, 3, 5))
cost = 1.0 / (c2 + 0.25)**1.5
cost[:, :, np.abs((np.arange(M) + 0.5) / M - 0.5) > HALF * 0.6] = 1e6
def dijkstra(a, b):
    dist, prev, heap = {a: 0.0}, {}, [(0.0, a)]
    while heap:
        d, u = heapq.heappop(heap)
        if u == b:
            break
        if d > dist[u]:
            continue
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    if not (dx or dy or dz):
                        continue
                    v = (u[0] + dx, u[1] + dy, u[2] + dz)          # unwrapped, so that the path stays continuous
                    if max(abs(v[i] - a[i]) for i in range(3)) > M // 2 + 6:
                        continue
                    nd = d + float(cost[v[0] % M, v[1] % M, v[2] % M]) * (dx * dx + dy * dy + dz * dz)**0.5
                    if nd < dist.get(v, 1e18):
                        dist[v], prev[v] = nd, u
                        heapq.heappush(heap, (nd, v))
    path = [b]
    while path[-1] != a:
        path.append(prev[path[-1]])
    return path[::-1]

start = tuple(int(v) for v in pk[0] // 2)
best = None
for j in range(1, 60):
    e = pk[j] // 2
    d = (e - np.array(start) + M // 2) % M - M // 2
    L = np.linalg.norm(d) / M
    if 0.30 < L < 0.42 and abs(d[2]) < 5:
        best = tuple(int(start[i] + d[i]) for i in range(3))
        break
path = np.array(dijkstra(start, best), float)
path = (path + 0.5) / M
for _ in range(14):
    path[1:-1] = 0.5 * path[1:-1] + 0.25 * (path[:-2] + path[2:])
i = np.linspace(0, len(path) - 1, 24)
path = np.stack([np.interp(i, np.arange(len(path)), path[:, a]) for a in range(3)], 1)

# threads: from each knot the cheapest way through dense matter to its nearest neighbours, pulled onto the ridge and smoothed
rho1 = smooth(deposit(X), 1.0)
cg = rho1.reshape(M, 2, M, 2, M, 2).mean((1, 3, 5))
tc = 1.0 / (cg + 0.2)**1.6
def way(a, b):
    lo = np.minimum(a, b) - 6
    hi = np.maximum(a, b) + 7
    dist, prev, heap, a, b = {tuple(a): 0.0}, {}, [(0.0, tuple(a))], tuple(a), tuple(b)
    while heap:
        d, u = heapq.heappop(heap)
        if u == b:
            path = [b]
            while path[-1] != a:
                path.append(prev[path[-1]])
            return path[::-1]
        if d > dist[u]:
            continue
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    v = (u[0] + dx, u[1] + dy, u[2] + dz)
                    if v == u or any(v[i] < lo[i] or v[i] >= hi[i] for i in range(3)):
                        continue
                    nd = d + float(tc[v[0] % M, v[1] % M, v[2] % M]) * (dx * dx + dy * dy + dz * dz)**0.5
                    if nd < dist.get(v, 1e18):
                        dist[v], prev[v] = nd, u
                        heapq.heappush(heap, (nd, v))
    return None

knot = pk // 2
strong = nr.astype(float)
done, lines = set(), []
for i in range(len(knot)):
    d = (knot - knot[i] + M // 2) % M - M // 2
    L = np.linalg.norm(d, axis=1)
    order = [j for j in np.argsort(L) if j != i and L[j] < 0.24 * M][:5 if i < 40 else 3]
    for j in order:
        key = (min(i, j), max(i, j))
        if key in done:
            continue
        done.add(key)
        w = way(knot[i], knot[i] + d[j])
        if w is None:
            continue
        pts = (np.array(w, float) + 0.5) / M
        val = sample(rho1, pts % 1)
        if np.percentile(val, 25) < 0.9 or len(pts) < 4:
            continue
        lines.append(pts)

# strands share stretches: keep each grid step once
seen, kept = [], []
occ = np.zeros((N, N, N), bool)
for pts in sorted(lines, key=lambda a: -sample(rho1, a % 1).mean()):
    t = np.linspace(0, len(pts) - 1, len(pts) * 3)
    fine = np.stack([np.interp(t, np.arange(len(pts)), pts[:, a]) for a in range(3)], 1)
    for _ in range(3):            # climb to the ridge, then smooth
        lg = np.log(rho1 + 0.05)
        gr = np.stack([sample((np.roll(lg, -1, a) - np.roll(lg, 1, a)) * 0.5, fine % 1) for a in range(3)], 1)
        step = gr * 0.9
        step *= np.minimum(1, 1.0 / (np.linalg.norm(step, axis=1, keepdims=True) + 1e-9))
        fine[1:-1] += step[1:-1] / N
        for _ in range(5):
            fine[1:-1] = 0.5 * fine[1:-1] + 0.25 * (fine[:-2] + fine[2:])
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    m = max(int(length[-1] / 0.011), 2)
    u = np.linspace(0, length[-1], m + 1)
    pts2 = np.stack([np.interp(u, length, fine[:, a]) for a in range(3)], 1)
    for a, b in zip(pts2[:-1], pts2[1:]):
        c = tuple((np.floor((a + b) * 0.5 * N).astype(int)) % N)
        if not occ[c]:
            kept.append((a, b))
    for a in pts2:
        c = np.floor(a * N).astype(int)
        occ[c[0] % N, c[1] % N, c[2] % N] = True
ends = np.array(kept).reshape(-1, 3)
ends = ends[:]
ec = np.floor((ends % 1) * 32).astype(int)
ed = mean[(ec[:, 0] * 32 + ec[:, 1]) * 32 + ec[:, 2]]
# the shift is read smoothly between grid cells, so that a thread does not break while it grows
mg = mean.reshape(32, 32, 32, 3)
f = (ends % 1) * 32 - 0.5
i0 = np.floor(f).astype(int)
f -= i0
ed = np.zeros_like(ends)
for a in (0, 1):
    for b in (0, 1):
        for c in (0, 1):
            w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
            ed += w[:, None] * mg[(i0[:, 0] + a) % 32, (i0[:, 1] + b) % 32, (i0[:, 2] + c) % 32]
er = np.clip(np.log1p(sample(rho1, ends % 1)) / np.log1p(40) * 255, 0, 255).astype(np.uint8)
EQ = (ends - ed) % 1
# a piece that crosses the side of the periodic box would be drawn right across it: leave those out
A1, Q1 = (ends % 1).reshape(-1, 2, 3), EQ.reshape(-1, 2, 3)
ok = np.repeat((np.abs(A1[:, 0] - A1[:, 1]).max(1) < 0.06) & (np.abs(Q1[:, 0] - Q1[:, 1]).max(1) < 0.06), 2)
ends, EQ, er, kept = ends[ok], EQ[ok], er[ok], [None] * int(ok.sum() // 2)

os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "universe-web.bin"), "wb") as f:
    f.write(records(Q[pick], X[pick], rnk[pick]).tobytes())
    f.write(records(NQ, NX, nr).tobytes())
    f.write(records(EQ, ends % 1, er).tobytes())
with open(os.path.join(OUT, "universe-web.json"), "w") as f:
    json.dump({"count": COUNT, "nodes": len(NX), "segments": len(kept), "half": HALF, "dmax": round(DMAX, 6), "path": [[round(float(v), 4) for v in p] for p in path]}, f, separators=(",", ":"))
print("segments", len(kept), "points", COUNT, "knots", len(NX), "dmax", DMAX, "path length", float(np.linalg.norm(np.diff(path, axis=0), axis=1).sum()))
