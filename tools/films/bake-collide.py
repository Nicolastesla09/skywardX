#!/usr/bin/env python3
"""The film uses one thing from this run: where the two centres are from 3.4 to 5.4 billion years (RUN in
assets/films/fx-collide.js, copied from WORK/out/centres.txt) and the lean of the discs (geometry() below).
The particle files that "encode" writes are not shipped: do not keep its output in assets/.

SKY-227: the baked run of "The Milky Way meets Andromeda".

  python3 bake-collide.py ic     WORK [--scale S]   start positions (both galaxies placed on their way in, 3.2 billion years from now)
  gcc -O3 -march=native -ffast-math -fopenmp collide-nbody.c -o WORK/nbody -lm
  OMP_NUM_THREADS=2 WORK/nbody WORK/ic.bin WORK/out
  python3 bake-collide.py encode WORK               writes assets/films/data/hd/collide-*

Needs numpy only. The galaxy models and the orbit are described in assets/films/data/CREDITS.md."""
import gzip, json, math, os, struct, sys
import numpy as np

G = 4.30091e-6                      # kpc (km/s)^2 / Msun
GYR = 0.977792                      # one time unit, kpc/(km/s), in billion years
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "assets", "films", "data", "hd")
T0 = 3.4                            # first stored moment, billion years from now
START = 3.2                         # the run starts here, before the dark halos overlap much
TIMES = np.concatenate([np.arange(T0, 6.2 - 1e-9, 0.04), np.arange(6.2, 7.0701, 0.07)])

# halo: Hernquist (mass, scale), cut at 300 kpc; discs: exponential; the same masses as the path in collide.js
GAL = [
    dict(name="MW", M=1.35e12, a=38.0, disc=5.6e10, rd=2.9, rmax=16.0, bulge=1.4e10, ab=0.7, gas=1.0e10, rg=5.5, rgmax=19.0, arms=4, wind=2.9,
         n=dict(halo=170000, disc=120000, bulge=24000, gas=70000)),
    dict(name="M31", M=1.6e12, a=42.0, disc=8.5e10, rd=5.0, rmax=24.0, bulge=2.8e10, ab=1.0, gas=1.2e10, rg=8.0, rgmax=28.0, arms=2, wind=3.2,
         n=dict(halo=200000, disc=150000, bulge=40000, gas=80000)),
]
RCUT = 300.0
VT = float(os.environ.get("VT", "28"))      # sideways speed today, km/s (measured 17, under 34 at one sigma)


def norm(v):
    return v / np.linalg.norm(v)


def geometry():
    """Disc planes and the frame of the film. Positions and velocity of M31 seen from the galactic centre, and M31's
    inclination 77.5 deg and position angle 37.5 deg: van der Marel et al. 2012 (ApJ 753, 8 and 9). The north-western
    side of M31 is the near side and its north-eastern end moves away from us, which fixes the sense of turning."""
    r = np.array([-378.9, 612.7, -283.1]); v = np.array([66.1, -76.3, 45.1])
    ex = norm(r); vt = v - np.dot(v, ex) * ex; ey = -norm(vt); ez = np.cross(ex, ey)
    R = np.array([ex, ey, ez])                                              # galactic -> film
    l, b = math.radians(121.174), math.radians(-21.573)
    n = np.array([math.cos(b) * math.cos(l), math.cos(b) * math.sin(l), math.sin(b)])      # from us to M31
    # sky directions at M31 in galactic coordinates (north and east of the equatorial grid)
    A = np.array([[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]])  # equatorial -> galactic
    A = A  # rows: galactic axes in equatorial coordinates
    ra, de = math.radians(10.6847), math.radians(41.269)
    east = A @ np.array([-math.sin(ra), math.cos(ra), 0.0]); north = A @ np.array([-math.sin(de) * math.cos(ra), -math.sin(de) * math.sin(ra), math.cos(de)])
    pa, inc = math.radians(37.5), math.radians(77.5)
    major = math.cos(pa) * north + math.sin(pa) * east                      # towards the north-eastern end
    nw = math.cos(pa - math.pi / 2) * north + math.sin(pa - math.pi / 2) * east
    d = nw * math.cos(inc) - n * math.sin(inc)                              # up the slope of the disc, towards the near side
    spin = [np.array([0.0, 0.0, -1.0]), norm(np.cross(d, major))]           # the Milky Way turns clockwise seen from the north
    axes = []
    for s in spin:
        nz = -(R @ s); x = norm(np.cross([0.0, 0.0, 1.0], nz)); axes.append(np.array([x, np.cross(nz, x), nz]))
    orbit = R @ norm(np.cross(r, v))
    return dict(R=R, axes=axes, orbit_tilt=[float(np.dot(R @ s, orbit)) for s in spin])


def path(t1, dt, vt=VT, fr=1.6):
    """The orbit of the film's simple model (collide.js), used to place the galaxies at START and before it."""
    MW, AN = dict(M=1.35e12, a=38, m=8e10, b=3.2), dict(M=1.6e12, a=42, m=1.25e11, b=3.8)
    K = 1.022712
    inside = lambda g, r: g["M"] * r * r / (r + g["a"]) ** 2 + g["m"]
    dens = lambda g, r: g["M"] * g["a"] / (2 * math.pi * r * (r + g["a"]) ** 3)
    def acc(x, v):
        r = np.linalg.norm(x); s = np.linalg.norm(v); soft = math.sqrt(r * r + 20); k = G * (inside(MW, soft) + inside(AN, soft)) / soft ** 3
        q = max(r, 6); rho = (dens(MW, q) + dens(AN, q)) * 0.5; m = min(MW["M"], inside(MW, max(r, 12))) + 1e10; X = s / 190
        e = X ** 3 / (1 + X ** 3); f = 4 * math.pi * G * G * m * rho * fr * e / max(s ** 3, 1e3)
        return -k * x - f * v
    x = np.array([-770.0, 0, 0]); v = np.array([110.0, vt, 0]); h = dt / 16; out = []
    for i in range(int(round(t1 / dt)) + 1):
        out.append((i * dt, x.copy(), v.copy()))
        for _ in range(16):
            v += acc(x, v) * h / 2 * K; x += v * h * K; v += acc(x, v) * h / 2 * K
    return out


def hernquist_r(u, a, rcut):
    fc = (rcut / (rcut + a)) ** 2
    s = np.sqrt(u * fc)
    return a * s / (1 - s)


def sphere(rng, r):
    c = rng.uniform(-1, 1, r.size); p = rng.uniform(0, 2 * math.pi, r.size); q = np.sqrt(1 - c * c)
    return np.stack([r * q * np.cos(p), r * q * np.sin(p), r * c], 1)


def enclosed(g, r):
    """total mass inside r, spherical stand-in for the discs"""
    x = np.minimum(r, RCUT)
    return (g["M"] * x * x / (x + g["a"]) ** 2 + g["bulge"] * r * r / (r + g["ab"]) ** 2
            + g["disc"] * (1 - np.exp(-r / g["rd"]) * (1 + r / g["rd"])) + g["gas"] * (1 - np.exp(-r / g["rg"]) * (1 + r / g["rg"])))


def jeans(g, rho):
    """dispersion of a round, isotropic population of density rho(r) in the whole galaxy's pull"""
    r = np.logspace(-2, math.log10(2000), 1600)
    f = rho(r) * G * enclosed(g, r) / r ** 2
    seg = 0.5 * (f[1:] + f[:-1]) * np.diff(r)
    integ = np.concatenate([np.cumsum(seg[::-1])[::-1], [0]])
    return r, np.sqrt(integ / np.maximum(rho(r), 1e-30))


def disc_sample(rng, n, scale, rmax, rmin, arms, wind, amp, ring=None):
    """radius from an exponential surface density, angle crowded along the spiral arms that the film paints"""
    out_r, out_t = [], []
    while sum(map(len, out_r)) < n:
        m = n * 3
        r = rng.gamma(2.0, scale, m)
        if ring is not None:
            k = rng.random(m) < ring[2]; r[k] = rng.normal(ring[0], ring[1], k.sum())
        r = r[(r < rmax) & (r > rmin)]
        t = rng.uniform(0, 2 * math.pi, r.size)
        a = amp * np.clip((r - 2.0) / 3.0, 0, 1)
        keep = rng.random(r.size) * (1 + amp) < 1 + a * np.cos(arms * (t - wind * np.log(np.maximum(r, 0.3) / 2.5)))
        out_r.append(r[keep]); out_t.append(t[keep])
    return np.concatenate(out_r)[:n], np.concatenate(out_t)[:n]


def make_ic(work, scale):
    rng = np.random.default_rng(227)
    geo = geometry()
    P = path(START + 0.002, 0.001)
    x_rel = P[int(round(START / 0.001))][1]
    v_rel = (P[int(round(START / 0.001)) + 1][1] - x_rel) / (0.001 / GYR)
    mt = [GAL[0]["M"], GAL[1]["M"]]; mu = 1 / sum(mt)
    cen = [x_rel * mt[1] * mu, -x_rel * mt[0] * mu]; vel = [v_rel * mt[1] * mu, -v_rel * mt[0] * mu]
    parts = []                      # (type, gal, pos, vel, mass, eps, sig)
    for w, g in enumerate(GAL):
        A = geo["axes"][w]; n = {k: max(200, int(v * scale)) for k, v in g["n"].items()}
        # halo
        r = hernquist_r(rng.random(n["halo"]), g["a"], RCUT)
        rg, sg = jeans(g, lambda x, a=g["a"]: np.where(x < RCUT, a / (x * (x + a) ** 3), 1e-30 * (RCUT / x) ** 8))
        s = np.interp(r, rg, sg)[:, None]
        v = rng.normal(0, 1, (r.size, 3)) * s
        vesc = np.sqrt(2 * G * enclosed(g, r) / r + 2 * G * g["M"] / (r + g["a"]) * 0.3)
        sp = np.linalg.norm(v, axis=1); v *= np.minimum(1, 0.95 * vesc / sp)[:, None]
        v -= v.mean(0)
        hm = g["M"] * (RCUT / (RCUT + g["a"])) ** 2 / n["halo"]
        halo = (0, w, sphere(rng, r) + cen[w], v + vel[w], np.full(r.size, hm), np.full(r.size, 2.2), np.zeros((r.size, 3)))
        # bulge
        r = np.minimum(hernquist_r(rng.random(n["bulge"]), g["ab"], 12 * g["ab"]), 14.0)
        rg, sg = jeans(g, lambda x, a=g["ab"]: a / (x * (x + a) ** 3))
        v = rng.normal(0, 1, (r.size, 3)) * np.interp(r, rg, sg)[:, None]
        p = sphere(rng, r); p = p @ A; p -= (1 - 0.6) * (p @ A[2])[:, None] * A[2]
        bulge = (2, w, p + cen[w], v + vel[w], np.full(r.size, g["bulge"] / r.size), np.full(r.size, 0.3), np.zeros((r.size, 3)))
        # disc stars and gas
        flat = []
        for kind, typ in (("disc", 1), ("gas", 3)):
            m = n[kind]
            if typ == 1:
                R, th = disc_sample(rng, m, g["rd"], g["rmax"], 0.4, g["arms"], g["wind"], 0.55, (10.5, 1.1, 0.16) if w else None)
            else:
                R, th = disc_sample(rng, m, g["rg"] * 0.75, g["rgmax"], 1.2, g["arms"], g["wind"], 0.95, (10.5, 1.0, 0.25) if w else None)
            rr = np.linspace(0.05, 40, 2000)
            om2 = G * enclosed(g, rr) / rr ** 3
            kap = np.sqrt(np.maximum(rr * np.gradient(om2, rr) + 4 * om2, om2))
            sd = g["disc"] / (2 * math.pi * g["rd"] ** 2) * np.exp(-rr / g["rd"])
            sr_t = np.clip(1.45 * 3.36 * G * sd / kap, 12, 0.45 * np.sqrt(om2) * rr + 12)
            sr = np.interp(R, rr, sr_t)
            sp = sr * np.interp(R, rr, kap / (2 * np.sqrt(om2)))
            sz = 0.55 * sr
            if typ == 3:
                sr = sp = np.full(m, 8.0); sz = np.full(m, 6.0)
            h = np.clip(sz ** 2 / (2 * math.pi * G * np.maximum(np.interp(R, rr, sd), 3e7)), 0.08, 0.6) if typ == 1 else np.full(m, 0.08)
            z = h * np.arctanh(rng.uniform(-0.98, 0.98, m))
            pos = (R * np.cos(th))[:, None] * A[0] + (R * np.sin(th))[:, None] * A[1] + z[:, None] * A[2] + cen[w]
            mass = np.full(m, g[kind] / m)
            flat.append((typ, w, pos, rng.normal(0, 1, (m, 3)), mass, np.full(m, 0.3 if typ == 1 else 0.35), np.stack([sr, sp, sz], 1)))
        parts += [flat[0], bulge, flat[1], halo]
    parts.sort(key=lambda p: p[0] == 0)         # halo particles last: they are not stored
    typ = np.concatenate([np.full(len(p[2]), p[0], np.uint8) for p in parts]); gal = np.concatenate([np.full(len(p[2]), p[1], np.uint8) for p in parts])
    pos, v, m, e, sig = (np.concatenate([p[i] for p in parts]).astype(np.float32) for i in (2, 3, 4, 5, 6))
    N = typ.size
    # the sense of turning: clockwise in the frame's own axes (A[2] points against the spin)
    spin = [-geo["axes"][0][2], -geo["axes"][1][2]]
    os.makedirs(os.path.join(work, "out"), exist_ok=True)
    with open(os.path.join(work, "ic.bin"), "wb") as f:
        f.write(struct.pack("<iidddd", N, len(TIMES), 0.0018, START, 0.72, 0.4))
        f.write(TIMES.astype("<f8").tobytes())
        f.write(np.array(cen, np.float32).tobytes()); f.write(np.array(vel, np.float32).tobytes()); f.write(np.array(spin, np.float32).tobytes())
        for c in range(3):
            f.write(pos[:, c].tobytes())
        for c in range(3):
            f.write(v[:, c].tobytes())
        f.write(m.tobytes()); f.write((e ** 2).astype(np.float32).tobytes()); f.write(typ.tobytes()); f.write(gal.tobytes()); f.write(sig.tobytes())
    keep = typ != 0
    np.savez(os.path.join(work, "meta.npz"), typ=typ[keep], gal=gal[keep], times=TIMES, axes=np.array(geo["axes"]), tilt=geo["orbit_tilt"], nall=N)
    print("particles", N, "stored", int(keep.sum()), "cos(spin, orbit)", geo["orbit_tilt"])


# ---- encoding -------------------------------------------------------------------------------------------------------
QL, QS = 20.0, 0.07                  # positions are stored as u = x / sqrt(1 + |x| / QL) in steps of QS
NSHIP = dict(disc=74000, bulge=9000, gas=36000)


def warp(x):
    return x / np.sqrt(1.0 + np.abs(x) / QL)


def unwarp(u):
    a = u * u / QL
    return np.sign(u) * 0.5 * (a + np.sqrt(a * a + 4.0 * (u * u)))


def pull_of(x, cen, dt):
    """how much the two galaxies' pull bends a path in one stored step; only + - * / sqrt, so that the player, which
    does the same sums, gets the same numbers to the last bit"""
    out = np.zeros_like(x)
    for w, g in enumerate(GAL):
        d = x - cen[w]
        r2 = d[:, 0] * d[:, 0] + d[:, 1] * d[:, 1] + d[:, 2] * d[:, 2] + 0.25
        r = np.sqrt(r2); ra = r + g["a"]; b = g["disc"] + g["bulge"] + g["gas"]; p = r2 + 9.0
        f = G * (g["M"] / (ra * ra * r) + b / (p * np.sqrt(p)))
        out -= d * f[:, None]
    u = dt / GYR
    out *= u * u
    return out


def predict(q1, q0, cen, dt, ratio):
    """next position from the last two (in stored steps); ratio: this step over the one before"""
    x1 = unwarp(q1 * QS); x0 = unwarp(q0 * QS)
    k = pull_of(x1, cen, dt)
    bend = k[:, 0] * k[:, 0] + k[:, 1] * k[:, 1] + k[:, 2] * k[:, 2]
    e0 = x1 - cen[0]; e1 = x1 - cen[1]
    d0 = np.minimum(np.sqrt(e0[:, 0] * e0[:, 0] + e0[:, 1] * e0[:, 1] + e0[:, 2] * e0[:, 2]), np.sqrt(e1[:, 0] * e1[:, 0] + e1[:, 1] * e1[:, 1] + e1[:, 2] * e1[:, 2]))
    fast = bend > (1.2 * d0) * (1.2 * d0)          # too close to a middle for this guess: keep the straight one
    xs = x1 + (x1 - x0) * ratio
    k = k * ((1.0 + ratio) * 0.5)
    xs = np.where(fast[:, None], xs, xs + k)
    return np.floor(warp(xs) / QS + 0.5).astype(np.int32)


def encode(work):
    meta = np.load(os.path.join(work, "meta.npz"))
    typ, gal, times = meta["typ"], meta["gal"], meta["times"]
    n = typ.size
    rows = {int(l.split()[0]): [float(x) for x in l.split()[2:]] for l in open(os.path.join(work, "out", "centres.txt"))}   # a resumed run may list a frame twice
    cen = np.array([rows[f] for f in sorted(rows)]).reshape(-1, 2, 3).round(4)
    times = np.array([round(float(t), 4) for t in times])
    F = len(times); assert len(cen) == F, "the run is not finished"
    rng = np.random.default_rng(5)
    pick = []
    for kind, t in (("disc", 1), ("bulge", 2), ("gas", 3)):
        for w in (0, 1):
            idx = np.flatnonzero((typ == t) & (gal == w))
            share = GAL[w]["n"][kind] / (GAL[0]["n"][kind] + GAL[1]["n"][kind])
            pick.append(rng.choice(idx, min(idx.size, int(round(NSHIP[kind] * share))), replace=False))
    ids = rng.permutation(np.concatenate(pick))
    N = ids.size
    print("shipping", N, "particles,", F, "frames")
    pos = np.zeros((F, N, 3), np.float32); extra = np.zeros((F, N), np.uint8)
    nstore = n
    for f in range(F):
        a = np.fromfile(os.path.join(work, "out", "f%03d.bin" % f), np.float32)
        pos[f] = a[:nstore * 3].reshape(nstore, 3)[ids]
        rho = a[nstore * 3:nstore * 4][ids]; born = a[nstore * 4:][ids]
        d = np.clip(np.round(np.log2(1 + rho) * 3), 0, 15).astype(np.uint8)          # gas: how crowded
        age = times[f] - born
        yo = np.select([age < 0.03, age < 0.08, age < 0.16, age < 0.35, age < 0.7], [5, 4, 3, 2, 1], 0).astype(np.uint8)   # youngest stars born from it
        extra[f] = np.where(typ[ids] == 3, d | (yo << 4), 0)
    os.makedirs(OUT, exist_ok=True)
    isgas = typ[ids] == 3
    half = N // 2
    files = []
    for name, lo, hi in (("a", 0, half), ("b", half, N)):
        m = hi - lo
        head = (typ[ids[lo:hi]] | (gal[ids[lo:hi]] << 4)).astype(np.uint8)
        q = np.floor(warp(pos[:, lo:hi].astype(np.float64)) / QS + 0.5).astype(np.int32)
        chunks = [head.tobytes()]
        for f in range(F):
            if f == 0:
                p = np.zeros_like(q[0])
            elif f == 1:
                p = q[0]
            else:
                p = predict(q[f - 1], q[f - 2], cen[f - 1], times[f] - times[f - 1], (times[f] - times[f - 1]) / (times[f - 1] - times[f - 2]))
            r = q[f] - p
            z = ((r << 1) ^ (r >> 31)).astype(np.uint32)
            assert z.max() < 65536
            z = z.T.ravel().astype(np.uint16)                                        # all x, then all y, then all z
            chunks.append((z & 255).astype(np.uint8).tobytes()); chunks.append((z >> 8).astype(np.uint8).tobytes())
        g = isgas[lo:hi]
        for f in range(F):
            chunks.append(extra[f, lo:hi][g].tobytes())
        raw = b"".join(chunks)
        data = gzip.compress(raw, 9, mtime=0)
        fn = "collide-%s.bin.gz" % name
        open(os.path.join(OUT, fn), "wb").write(data)
        files.append(dict(file=fn, n=m, bytes=len(data), raw=len(raw)))
        print(fn, len(data) / 1e6, "MB")
    P = path(T0, 0.01)
    orbit = []
    mt = [GAL[0]["M"], GAL[1]["M"]]
    for i in range(0, len(P), 5):
        t, x, _ = P[i]
        if t < T0 - 1e-6:
            orbit.append([round(t, 3), round(float(np.linalg.norm(x)), 2)] + [round(float(c), 2) for c in x * mt[1] / sum(mt)] + [round(float(c), 2) for c in -x * mt[0] / sum(mt)])
    json.dump(dict(frames=F, times=[round(float(t), 4) for t in times], centres=[round(float(c), 4) for c in cen.ravel()], orbit=orbit,
                   axes=meta["axes"].round(5).tolist(), q=[QL, QS], files=files,
                   pull=[[g["M"], g["a"], g["disc"] + g["bulge"] + g["gas"]] for g in GAL], gyr=GYR, g=G),
              open(os.path.join(OUT, "collide.json"), "w"), separators=(",", ":"))


if __name__ == "__main__":
    cmd, work = sys.argv[1], sys.argv[2]
    if cmd == "ic":
        make_ic(work, float(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 1.0)
    elif cmd == "encode":
        encode(work)
    else:
        sys.exit("unknown command " + cmd)
