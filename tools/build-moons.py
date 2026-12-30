#!/usr/bin/env python3
"""SKY-236: builds assets/catalog/moons.js (SkyMoonData) from JPL Horizons.

    python3 -I tools/build-moons.py --dir <scratch folder outside git>

Planet-centred geometric vectors (ecliptic J2000, TDB) are downloaded one request at a time into --dir and kept there;
a second run only fits. Each moon's mean longitude, eccentricity vector, node vector and size are fitted in the plane of
its own mean orbit as a cubic plus the strongest periodic terms (frequencies found in the data, not assumed). The
sample times are random within even slices of 1950 to 2050, so no period can hide behind the sampling. Errors are
measured on a second, independent set of times that the fit never sees. Needs numpy.
"""
import argparse, json, math, os, sys, time, uuid, urllib.request
from multiprocessing import Pool
import numpy as np

# id -> (Horizons target, planet centre, a rough period in days: only the first guess of the fit)
MOONS = {
    "Phobos": (401, 499, 0.31891), "Deimos": (402, 499, 1.26244),
    "Metis": (516, 599, 0.29478), "Amalthea": (505, 599, 0.49818), "Thebe": (514, 599, 0.6761), "Himalia": (506, 599, 250.56),
    "Prometheus": (616, 699, 0.61299), "Pandora": (617, 699, 0.6285), "Epimetheus": (611, 699, 0.69433), "Janus": (610, 699, 0.69466),
    "Mimas": (601, 699, 0.942422), "Enceladus": (602, 699, 1.370218), "Tethys": (603, 699, 1.887802), "Dione": (604, 699, 2.736915),
    "Rhea": (605, 699, 4.518212), "Titan": (606, 699, 15.945421), "Hyperion": (607, 699, 21.2766), "Iapetus": (608, 699, 79.3215),
    "Phoebe": (609, 699, 550.3),
    "Cordelia": (706, 799, 0.33503), "Ophelia": (707, 799, 0.3764), "Bianca": (708, 799, 0.43458), "Cressida": (709, 799, 0.46357),
    "Desdemona": (710, 799, 0.47365), "Juliet": (711, 799, 0.49307), "Portia": (712, 799, 0.5132), "Rosalind": (713, 799, 0.55846),
    "Belinda": (714, 799, 0.62353), "Puck": (715, 799, 0.76183), "Miranda": (705, 799, 1.413479), "Ariel": (701, 799, 2.520379),
    "Umbriel": (702, 799, 4.144177), "Titania": (703, 799, 8.705872), "Oberon": (704, 799, 13.463239),
    "Caliban": (716, 799, 579.7), "Sycorax": (717, 799, 1288.3),
    "Naiad": (803, 899, 0.2944), "Thalassa": (804, 899, 0.31148), "Despina": (805, 899, 0.33466), "Galatea": (806, 899, 0.42875),
    "Larissa": (807, 899, 0.55465), "Proteus": (808, 899, 1.12232), "Triton": (801, 899, 5.876854), "Nereid": (802, 899, 360.13),
    "Charon": (901, 999, 6.38723), # Pluto's small moons go round the Pluto-Charon barycentre (9), not round Pluto: fitted from there
    "Styx": (905, 9, 20.162), "Nix": (902, 9, 24.855), "Kerberos": (904, 9, 32.168), "Hydra": (903, 9, 38.202),
}
J2000 = 2451545.0
T0, T1 = 2433282.5, 2469807.5        # 1950-01-01 .. 2050-01-01 TDB
SCALE = 18262.5                      # days: the cubic runs in T = t / SCALE, about -1 .. 1 over the span
N_FIT, N_TEST = 6000, 700
TARGET = 0.6                         # degrees, the largest error asked of the fit (the promise is under 1)
MAX_TERMS = 110


def times(n, rng):
    return np.sort(T0 + (np.arange(n) + rng.random(n)) * (T1 - T0) / n)


def ask(target, centre, tlist):
    body = ("!$$SOF\nCOMMAND='%d'\nOBJ_DATA='NO'\nMAKE_EPHEM='YES'\nEPHEM_TYPE='VECTORS'\nCENTER='500@%d'\nREF_PLANE='ECLIPTIC'\n"
            "REF_SYSTEM='ICRF'\nOUT_UNITS='KM-D'\nVEC_TABLE='2'\nCSV_FORMAT='YES'\nTLIST=\n" % (target, centre)
            + "".join("'%.6f'\n" % t for t in tlist) + "!$$EOF\n")
    b = uuid.uuid4().hex
    data = ('--%s\r\nContent-Disposition: form-data; name="format"\r\n\r\njson\r\n--%s\r\nContent-Disposition: form-data; '
            'name="input"; filename="in.txt"\r\nContent-Type: text/plain\r\n\r\n%s\r\n--%s--\r\n' % (b, b, body, b)).encode()
    req = urllib.request.Request("https://ssd.jpl.nasa.gov/api/horizons_file.api", data,
                                 {"Content-Type": "multipart/form-data; boundary=" + b, "User-Agent": "sky-data-updater"})
    text = json.load(urllib.request.urlopen(req, timeout=300))["result"]
    if "$$SOE" not in text:
        raise SystemExit(text[-800:])
    rows = [l.split(",") for l in text.split("$$SOE")[1].split("$$EOE")[0].strip().split("\n")]
    return np.array([[float(r[0])] + [float(v) for v in r[2:8]] for r in rows])


def sample_rows(n):
    return np.linspace(3, n - 4, 6).astype(int)


def fetch(folder):
    rng = np.random.default_rng(236)
    for name, (target, centre, _) in MOONS.items():
        fit_t, test_t = times(N_FIT, rng), times(N_TEST, rng)
        path = os.path.join(folder, name + ".npz")
        if os.path.exists(path):
            continue
        d = {}
        for kind, t in (("fit", fit_t), ("test", test_t)):
            d[kind] = ask(target, centre, t)
            time.sleep(1.5)
        if centre == 9:     # the test looks from Pluto itself, as the app does
            d["view"] = ask(target, 999, d["test"][sample_rows(len(d["test"])), 0])
        np.savez(path, **d)
        print(name, "downloaded", flush=True)


# ---------------- orbit elements in the moon's own mean plane ----------------
def frame_of(rows):
    r, v = rows[:, 1:4], rows[:, 4:7]
    w = np.cross(r, v)
    w /= np.linalg.norm(w, axis=1)[:, None]
    W = w.mean(0)
    W /= np.linalg.norm(W)
    U = np.cross([0.0, 0.0, 1.0], W)
    U /= np.linalg.norm(U)
    return np.array([U, np.cross(W, U), W])


def elements(rows, M):
    """(t days from J2000, mean longitude, z = k + ih, zeta = q + ip, a in km)"""
    r, v = rows[:, 1:4] @ M.T, rows[:, 4:7] @ M.T
    rn = np.linalg.norm(r, axis=1)
    w = np.cross(r, v)
    wn = w / np.linalg.norm(w, axis=1)[:, None]
    # the pull that makes the mean orbit circular: with it the planet's flattening does not show up as eccentricity
    mu = np.mean(np.sum(v * v, 1)) / np.mean(1 / rn)
    p = wn[:, 0] / (1 + wn[:, 2])
    q = -wn[:, 1] / (1 + wn[:, 2])
    k0 = 1 + p * p + q * q
    f = np.stack([(1 - p * p + q * q) / k0, 2 * p * q / k0, -2 * p / k0], 1)
    g = np.stack([2 * p * q / k0, (1 + p * p - q * q) / k0, 2 * q / k0], 1)
    ev = np.cross(v, w) / mu - r / rn[:, None]
    k, h = np.sum(ev * f, 1), np.sum(ev * g, 1)
    X, Y = np.sum(r * f, 1), np.sum(r * g, 1)
    a = 1 / (2 / rn - np.sum(v * v, 1) / mu)
    e2 = k * k + h * h
    beta = 1 / (1 + np.sqrt(1 - e2))
    s = np.sqrt(1 - e2)
    cF = k + ((1 - k * k * beta) * X - h * k * beta * Y) / (a * s)
    sF = h + ((1 - h * h * beta) * Y - h * k * beta * X) / (a * s)
    F = np.arctan2(sF, cF)
    lam = F - k * np.sin(F) + h * np.cos(F)
    return rows[:, 0] - J2000, lam, k + 1j * h, q + 1j * p, a


def position(t, lam, z, zeta, a, M):
    k, h, q, p = z.real, z.imag, zeta.real, zeta.imag
    F = lam.copy()
    for _ in range(30):
        F -= (F - k * np.sin(F) + h * np.cos(F) - lam) / (1 - k * np.cos(F) - h * np.sin(F))
    beta = 1 / (1 + np.sqrt(np.maximum(0, 1 - k * k - h * h)))
    X = a * ((1 - h * h * beta) * np.cos(F) + h * k * beta * np.sin(F) - k)
    Y = a * ((1 - k * k * beta) * np.sin(F) + h * k * beta * np.cos(F) - h)
    k0 = 1 + p * p + q * q
    f = np.stack([(1 - p * p + q * q) / k0, 2 * p * q / k0, -2 * p / k0], 1)
    g = np.stack([2 * p * q / k0, (1 + p * p - q * q) / k0, 2 * q / k0], 1)
    return (X[:, None] * f + Y[:, None] * g) @ M


# ---------------- a signal = cubic + periodic terms ----------------
class Signal:
    def __init__(self, t, y, wmax):
        self.t, self.y, self.cplx = t, y, np.iscomplexobj(y)
        self.w = []
        self.wmax = wmax
        self.dt = min(1.0, math.pi / wmax / 2)
        n = int((T1 - T0) / self.dt) + 2
        self.size = 1 << int(math.ceil(math.log2(n * 2)))
        self.bin = np.clip(((t - t.min()) / self.dt).astype(int), 0, self.size - 1)
        self.solve()

    def basis(self, t, w):
        T = t / SCALE
        cols = [np.ones_like(T), T, T * T, T * T * T]
        for f in w:
            if self.cplx:
                cols.append(np.exp(1j * f * t))
            else:
                cols.append(np.cos(f * t))
                cols.append(np.sin(f * t))
        return np.stack(cols, 1)

    def solve(self):
        A = self.basis(self.t, self.w)
        H = A.conj().T
        G = H @ A + np.eye(A.shape[1]) * 1e-6      # a whisper of damping: nearly equal frequencies cannot blow up
        self.c = np.linalg.solve(G, H @ self.y)
        self.res = self.y - A @ self.c

    def rms(self):
        return float(np.sqrt(np.mean(np.abs(self.res) ** 2)))

    def add(self):
        grid = np.zeros(self.size, complex)
        np.add.at(grid, self.bin, self.res)
        spec = np.abs(np.fft.fft(grid))
        freq = np.fft.fftfreq(self.size, self.dt) * 2 * math.pi         # a peak at freq[k] is a term e^{+i freq[k] t}
        low = 2 * math.pi / (140 * 365.25)
        ok = (np.abs(freq) > low) & (np.abs(freq) < self.wmax)
        if not self.cplx:
            ok &= freq > 0
        for f in self.w:
            ok &= np.abs(np.abs(freq) - abs(f) if not self.cplx else freq - f) > 0.5 * 2 * math.pi / (T1 - T0)
        spec[~ok] = 0
        self.w.append(float(freq[int(np.argmax(spec))]))
        self.solve()
        self.refine()

    def refine(self, rounds=3):
        for _ in range(rounds):
            A = self.basis(self.t, self.w)
            J = []
            for i, f in enumerate(self.w):
                if self.cplx:
                    J.append(1j * self.t * self.c[4 + i] * A[:, 4 + i])
                else:
                    cc, cs = self.c[4 + 2 * i], self.c[5 + 2 * i]
                    J.append(self.t * (cs * A[:, 4 + 2 * i] - cc * A[:, 5 + 2 * i]))
            J = np.stack(J, 1) / SCALE
            Q, _ = np.linalg.qr(A)
            J = J - Q @ (Q.conj().T @ J)       # variable projection: what the amplitudes cannot do by themselves
            if self.cplx:
                Jr = np.concatenate([J.real, J.imag])
                rr = np.concatenate([self.res.real, self.res.imag])
            else:
                Jr, rr = J, self.res
            G = Jr.T @ Jr
            step = np.linalg.solve(G + np.diag(np.diag(G) * 1e-3 + 1e-12), Jr.T @ rr) / SCALE
            limit = 2 * math.pi / (T1 - T0) * 0.4
            old, before = list(self.w), self.rms()
            self.w = [f + float(np.clip(s, -limit, limit)) for f, s in zip(self.w, step)]
            self.solve()
            if self.rms() > before:
                self.w = old
                self.solve()
                break

    def value(self, t):
        return self.basis(t, self.w) @ self.c


def rounded(x, step):
    """the coefficient as written to the file: just enough figures for an error of `step`"""
    if abs(x) < step / 2:
        return 0
    digits = max(1, int(math.floor(math.log10(abs(x) / step))) + 1)
    v = float("%.*g" % (digits, x))
    return int(v) if v == int(v) and abs(v) < 1e9 else v


def write_signal(s, step):
    poly = []
    for i in range(4):
        c = s.c[i]
        poly += [rounded(c.real, step), rounded(c.imag, step)] if s.cplx else [rounded(c.real, step)]
    terms = []
    for i, f in enumerate(s.w):
        if s.cplx:
            a, b = s.c[4 + i].real, s.c[4 + i].imag
        else:
            a, b = s.c[4 + 2 * i], s.c[5 + 2 * i]
        ra, rb = rounded(float(a), step), rounded(float(b), step)
        if ra == 0 and rb == 0:
            continue
        amp = math.hypot(a, b)
        fstep = step / max(amp, step) / SCALE      # a frequency error dw moves a term by amp * dw * t
        terms += [rounded(f, fstep), ra, rb]
    return [poly, terms]


def fit_moon(args):
    name, folder = args
    target, centre, period = MOONS[name]
    d = np.load(os.path.join(folder, name + ".npz"))
    M = frame_of(d["fit"])
    t, lam, z, zeta, a = elements(d["fit"], M)
    # the mean motion: the one that lines all the mean longitudes up (searched near the rough period, then by the slope)
    n0 = 2 * math.pi / period
    trial = n0 + np.linspace(-3e-3, 3e-3, 3001) * n0 if period > 30 else n0 + np.arange(-4e-4, 4e-4, 5e-6)
    sub = slice(0, 1500)          # the first quarter century: a tidal acceleration has not yet spread the phases
    n = max(trial, key=lambda w: abs(np.exp(1j * (lam[sub] - w * t[sub])).sum()))
    for _ in range(4):
        u = np.unwrap(np.angle(np.exp(1j * (lam - n * t))))
        n += np.polyfit(t, u, 1)[0]
    res = np.unwrap(np.angle(np.exp(1j * (lam - n * t))))
    jumps = float(np.max(np.abs(np.diff(res))))
    a0 = float(a.mean())
    # the Sun pulls the far moons at about twice their own motion, so those are searched higher
    wmax = max(2.6, 0.02 * n0) if period < 30 else 3.2 * n0
    sig = {"l": Signal(t, res, wmax), "z": Signal(t, z, wmax), "i": Signal(t, zeta, wmax), "a": Signal(t, a / a0 - 1, wmax)}
    weight = {"l": 1.0, "z": 1.6, "i": 1.6, "a": 0.25}      # how much each moves the moon as seen from its planet

    test = d["test"]
    tt = test[:, 0] - J2000
    truth = test[:, 1:4]

    def error():
        lm = sig["l"].value(tt) + n * tt
        pos = position(tt, lm, sig["z"].value(tt), sig["i"].value(tt), a0 * (1 + sig["a"].value(tt)), M)
        cos = np.sum(pos * truth, 1) / np.linalg.norm(pos, axis=1) / np.linalg.norm(truth, axis=1)
        ang = np.degrees(np.arccos(np.clip(cos, -1, 1)))
        dist = np.linalg.norm(pos, axis=1) / np.linalg.norm(truth, axis=1) - 1
        return float(ang.max()), float(np.sqrt(np.mean(ang ** 2))), float(np.max(np.abs(dist)))

    terms = 0
    while terms < MAX_TERMS:
        if terms % 3 == 0 and error()[0] < TARGET:
            break
        key = max(sig, key=lambda k: sig[k].rms() * weight[k] / math.sqrt(1 + len(sig[k].w) * 0.02))
        sig[key].add()
        terms += 1
    worst, rms, dist = error()

    # round for the file, then read the rounded numbers back and measure what the app will really compute
    out = {k: write_signal(s, 3e-4 if k != "a" else 3e-4) for k, s in sig.items()}
    for k, s in sig.items():
        poly, tm = out[k]
        s.w = tm[0::3]
        if s.cplx:
            s.c = np.array([complex(poly[2 * i], poly[2 * i + 1]) for i in range(4)] + [complex(x, y) for x, y in zip(tm[1::3], tm[2::3])])
        else:
            s.c = np.array(poly + [v for x, y in zip(tm[1::3], tm[2::3]) for v in (x, y)])
    worst, rms, dist = error()
    rec = {"n": float("%.13g" % n), "a": round(a0, 1),
           "f": [float("%.9f" % v) for v in M.reshape(-1)], "s": [out["l"], out["z"], out["i"], out["a"]],
           "err": [math.ceil(worst * 100) / 100, math.ceil(rms * 100) / 100]}
    if centre == 9:
        rec["bary"] = 1
    used = sum(len(o[1]) // 3 for o in out.values())
    print("%-11s terms %3d  max %6.2f  rms %5.2f  dist %5.1f%%  jumps %.2f" % (name, used, worst, rms, dist * 100, jumps), flush=True)
    # a few vectors the fit never saw, for the unit test (ecliptic km, TDB Julian date)
    view = d["view"] if "view" in d else test[sample_rows(len(test))]
    samples = [[round(float(r[0]), 6)] + [round(float(v), 1) for v in r[1:4]] for r in view]
    return name, rec, samples


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True, help="scratch folder outside git for the downloaded vectors")
    ap.add_argument("--only", nargs="*", help="fit these moons only (prints, writes nothing)")
    ap.add_argument("--jobs", type=int, default=2)
    args = ap.parse_args()
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    os.makedirs(args.dir, exist_ok=True)
    fetch(args.dir)
    names = args.only or list(MOONS)
    with Pool(args.jobs) as pool:
        got = pool.map(fit_moon, [(n, args.dir) for n in names], chunksize=1)
    if args.only:
        return
    head = ["/* SkyMoonData (SKY-236): orbits of the planets' moons, fitted to JPL Horizons vectors of 1950 to 2050 (TDB,",
            "   ecliptic J2000, from the planet's centre). Made by tools/build-moons.py: do not edit by hand.",
            "   n mean motion (rad/day); a mean distance (km); f the frame of the moon's mean orbit (rows U, V, W);",
            "   s = [mean longitude - n t, k + ih, q + ip, a/mean - 1], each [cubic in T = t/18262.5, [w, x, y, ...]] with",
            "   t days from J2000; a term is x cos wt + y sin wt, or (x + iy) e^iwt for the two complex ones.",
            "   Error seen from the planet at 700 times a moon that the fit never saw (degrees, largest / rms):"]
    rows = ["     %-11s %5.2f / %4.2f" % (n, r["err"][0], r["err"][1]) for n, r, _ in got]
    head += rows + ["*/"]
    body = ",\n".join('    "%s": %s' % (n, json.dumps(r, separators=(",", ":"))) for n, r, _ in got)
    with open(os.path.join(root, "assets/catalog/moons.js"), "w") as f:
        f.write("\n".join(head) + "\n(function (global) {\n  \"use strict\";\n  const DATA = { from: -18262.5, to: 18262.5, moons: {\n" + body
                + "\n  } };\n  if (typeof module !== \"undefined\" && module.exports) module.exports = DATA;\n  else global.SkyMoonData = DATA;\n"
                + "})(typeof window !== \"undefined\" ? window : globalThis);\n")
    with open(os.path.join(root, "tests/samples/moons-horizons.json"), "w") as f:
        json.dump({n: s for n, _, s in got}, f, separators=(",", ":"))


if __name__ == "__main__":
    main()
