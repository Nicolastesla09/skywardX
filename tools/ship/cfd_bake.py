"""SKY-229 airflow station: run the flow cases and bake what the browser draws.
Per case  assets/lab/ship/data/cfd-<id>.bin  (gzip; volume RGBA8 then surface then streamlines, offsets in cfd.json)
  volume  (stored channel after channel) R,G density log2(rho/rho_inf) as 16 bit (R high), B temperature sqrt(T / 12000 K),
          A: climb = share of water condensed (criterion below), entry = speed / free speed
  surface pressure coefficient (p - p_inf) / q_inf on the hull (rows of y, columns of angle from the belly) and on
          both faces of the four flaps, int16 x 8000
  lines   streamlines, int16 centimetres, and speed / free speed as uint8
and assets/lab/ship/data/cfd.json with everything about each case.
usage: python cfd_bake.py WORKDIR [case ...]     (needs WORKDIR/air.bin from cfd_air.py)"""
import sys, os, json, gzip, numpy as np
from cfd_lib import run, Field
import cfd_air

work = sys.argv[1]
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/lab/ship/data")
air_table = os.path.join(work, "air.bin")

# US Standard Atmosphere 1976, the same table as core.js
RHO = [1.225, 0.41351, 0.088910, 0.018410, 3.9957e-3, 1.0269e-3, 3.0968e-4, 8.2829e-5, 1.8458e-5, 3.416e-6, 5.604e-7, 9.708e-8, 2.222e-8]
TEM = [288.15, 223.25, 216.65, 226.51, 250.35, 270.65, 247.02, 219.59, 198.64, 186.87, 195.08, 240, 360]


def atmosphere(h):
    x = min(11.9999, max(0, h / 1e4)); i = int(x); f = x - i
    rho = np.exp(np.log(RHO[i]) * (1 - f) + np.log(RHO[i + 1]) * f); T = TEM[i] * (1 - f) + TEM[i + 1] * f
    return float(rho), float(T)


#        id            phase    Mach alpha  height m
CASES = [("climb-085", "climb", 0.85, 2, 6000), ("climb-140", "climb", 1.4, 2, 12000), ("climb-300", "climb", 3.0, 2, 30000),
         ("entry-22", "entry", 22, 65, 67000), ("entry-12", "entry", 12, 65, 52000), ("entry-06", "entry", 6, 65, 41000),
         ("entry-a40", "entry", 12, 40, 52000), ("entry-a90", "entry", 12, 90, 52000)]

# solver grids: lo, hi, fine from, fine to, cell, growth
GRID = {
    "entry": dict(x=(0, 26, 0, 11, 0.28, 1.09), y=(-16, 68, -2.5, 52, 0.28, 1.09), z=(-30, 17, -6.5, 8.5, 0.28, 1.09)),
    "climb": dict(x=(0, 56, 0, 11, 0.33, 1.1), y=(-60, 95, -4, 54, 0.33, 1.1), z=(-56, 56, -6.6, 6.6, 0.33, 1.1)),
}
# the box that is kept and its voxel: x0 x1, y0 y1, z0 z1
BOX = {"entry": ((0, 15), (-12, 58), (-18, 12), 0.30), "climb": ((0, 20), (-22, 62), (-18, 18), 0.36)}

HULL_Y = 101
HULL_T = 37
FU, FV = 13, 33
# flap planforms (x, y): root aft, tip aft, tip fore, root fore. The same quads are in cfd.js and (thickened) in cfd_euler.c
FLAPS = {"aft": [(4.4, 1.0), (9.1, 1.7), (9.1, 5.4), (4.4, 9.4)], "fore": [(4.3, 38.3), (7.45, 38.7), (6.4, 41.5), (3.0, 44.5)]}


def radius(y):
    R, noseY, L = 4.5, 36.6, 50.0
    y = np.asarray(y, float)
    s = np.clip((y - noseY) / (L - noseY), 0, 1)
    return np.where(y <= noseY, R, R * np.maximum(0, 1 - s**1.9)**0.72)


def scaled(g, k):
    return {a: f"{v[0]},{v[1]},{v[2]},{v[3]},{v[4]*k},{1 + (v[5]-1)*k}" for a, v in g.items()}


def solve(cid, phase, M, alpha, h):
    rho, T = atmosphere(h)
    p = rho * 287.05 * T
    kw = dict(shape="ship", mach=M, alpha=alpha, rho=f"{rho:.6g}", p=f"{p:.6g}")
    if phase == "entry":
        kw["air"] = air_table
    coarse = os.path.join(work, cid + "-c.bin"); fine = os.path.join(work, cid + ".bin")
    if not os.path.exists(fine):
        sub = M < 1
        run(work, coarse, n=2600 if sub else 1000, **kw, **scaled(GRID[phase], 2))
        run(work, fine, n=1800 if sub else 800, init=coarse, **kw, **scaled(GRID[phase], 1))
    return Field(fine), rho, T, p


def smooth(a, n=1):
    for _ in range(n):
        for ax in range(3):
            b = a.copy()
            lo = [slice(None)] * 3; mid = [slice(None)] * 3; hi = [slice(None)] * 3
            lo[ax] = slice(0, -2); mid[ax] = slice(1, -1); hi[ax] = slice(2, None)
            b[tuple(mid)] = 0.25 * a[tuple(lo)] + 0.5 * a[tuple(mid)] + 0.25 * a[tuple(hi)]
            a = b
    return a


def fill_solid(vals, ok, n=4):
    """carry the fluid values a few cells into the body so that interpolation does not see it"""
    vals = [np.where(ok, v, 0) for v in vals]
    ok = ok.copy()
    for _ in range(n):
        cnt = np.zeros(ok.shape); acc = [np.zeros(ok.shape) for _ in vals]
        for ax in range(3):
            for s in (1, -1):
                m = np.roll(ok, s, ax)
                cnt += m
                for a, v in zip(acc, vals):
                    a += np.where(m, np.roll(v, s, ax), 0)
        new = (~ok) & (cnt > 0)
        for v, a in zip(vals, acc):
            v[new] = a[new] / cnt[new]
        ok |= new
    return vals


def psat(T):   # Magnus formula over water, Pa
    t = np.asarray(T) - 273.15
    return 611.2 * np.exp(17.62 * t / (243.12 + t))


def volume(F, phase, rho, T, p, V):
    (x0, x1), (y0, y1), (z0, z1), d = BOX[phase]
    nx, ny, nz = int(round((x1 - x0) / d)), int(round((y1 - y0) / d)), int(round((z1 - z0) / d))
    X = x0 + (np.arange(nx) + 0.5) * d; Y = y0 + (np.arange(ny) + 0.5) * d; Z = z0 + (np.arange(nz) + 0.5) * d
    zz, yy, xx = np.meshgrid(Z, Y, X, indexing="ij")
    pts = np.c_[xx.ravel(), yy.ravel(), zz.ravel()]
    get = lambda n: F.at(n, pts, fluid=True).reshape(nz, ny, nx)
    r, tt, pp = get("rho"), get("T"), get("p")
    speed = np.sqrt(get("u")**2 + get("v")**2 + get("w")**2) / V
    ok = np.isfinite(r) & (F.at("sdf", pts, fluid=False).reshape(nz, ny, nx) > -0.05)
    r, tt, pp, speed = fill_solid([np.nan_to_num(r), np.nan_to_num(tt), np.nan_to_num(pp), np.nan_to_num(speed)], ok)
    r, tt, pp, speed = (smooth(a, 1) for a in (r, tt, pp, speed))
    lr = np.clip((np.log2(np.maximum(r, 1e-12) / rho) + 4) / 9, 0, 1)
    q = np.round(lr * 65535).astype(np.uint32)
    if phase == "climb":
        # water comes out of the air where it cools below its dew point. Humidity 60 % at the flight height (assumed);
        # temperature along an isentrope from the pressure.
        Tl = T * np.maximum(pp / p, 0.05)**(0.4 / 1.4)
        S = 0.6 * (pp / p) * psat(T) / psat(Tl)
        a = np.clip((S - 1.3) / 5.0, 0, 1) * np.clip((1 - pp / p) / 0.25, 0, 1)
    else:
        a = np.clip(speed, 0, 1)
    vol = np.zeros((nz, ny, nx, 4), np.uint8)
    vol[..., 0] = q >> 8; vol[..., 1] = q & 255
    vol[..., 2] = np.round(np.sqrt(np.clip(tt / 12000, 0, 1)) * 255)
    vol[..., 3] = np.round(a * 255)
    info = dict(size=[nx, ny, nz], box=[[x0, y0, z0], [x0 + nx * d, y0 + ny * d, z0 + nz * d]])
    return vol, info


def surface_points():
    ys = np.linspace(0.02, 49.6, HULL_Y); th = np.linspace(0, np.pi, HULL_T)
    P, N = [], []
    for y in ys:
        r = float(radius(y)); dr = float(radius(min(y + 0.05, 49.99)) - radius(max(y - 0.05, 0))) / 0.1
        for t in th:
            n = np.array([np.sin(t), -dr, np.cos(t)]); n /= np.linalg.norm(n)
            P.append([r * np.sin(t), y, r * np.cos(t)]); N.append(n)
    for name in ("aft", "fore"):
        a, b, c, e = (np.array(q, float) for q in FLAPS[name])   # root aft, tip aft, tip fore, root fore
        for face in (1, -1):
            for v in np.linspace(0.02, 0.98, FV):
                for u in np.linspace(0, 0.97, FU):
                    q = (a * (1 - v) + e * v) * (1 - u) + (b * (1 - v) + c * v) * u
                    q[0] = max(q[0], radius(q[1]) + 0.25)
                    P.append([q[0], q[1], 0.32 * face]); N.append([0, 0, face])
    return np.array(P), np.array(N, float)


def surface(F, p, qinf):
    P, N = surface_points()
    vals = np.full(len(P), np.nan)
    # at the wall itself: across a shock layer thinner than a cell or two any point further out already reads the free stream
    for off in (0.03, 0.12, 0.25, 0.5):
        s = P + off * N
        v = F.at("p", s, fluid=True)
        sd = F.at("sdf", s, fluid=False)
        take = np.isnan(vals) & (sd > 0.01)
        vals[take] = v[take]
    vals = np.where(np.isnan(vals), F.at("p", P + 0.8 * N, fluid=True), vals)
    cp = np.nan_to_num((vals - p) / qinf)
    # the stair steps of the grid leave ripples along the hull, worst on the thin layer round the nose: a running median
    h = cp[:HULL_Y * HULL_T].reshape(HULL_Y, HULL_T)
    wide = np.pad(h, ((3, 3), (0, 0)), mode="edge")
    h[:] = np.median(np.stack([wide[k:k + HULL_Y] for k in range(7)]), axis=0)
    return np.clip(np.round(cp * 8000), -32767, 32767).astype(np.int16)


def velocity(F, pts):
    return np.c_[F.at("u", pts), F.at("v", pts), F.at("w", pts)]


def streamlines(F, phase, alpha, V, box):
    a = np.radians(alpha)
    d = np.array([0.0, -np.cos(a), -np.sin(a)])                 # the way the air goes
    across = np.array([0.0, np.sin(a), -np.cos(a)])             # in the plane of symmetry, across the wind
    centre = np.array([0.0, 23.0, 0.0])
    seeds = []
    rng = np.random.default_rng(7)
    lat = [0.25, 1.4, 2.8, 4.3, 5.8, 7.6, 9.8]
    if phase == "entry":
        for x in lat:
            for s in np.linspace(-27, 30, 17):
                seeds.append(centre - 13 * d + across * (s + rng.uniform(-1, 1)) + [x, 0, 0])
    else:
        for r in (0.3, 1.2, 2.3, 3.5, 4.9, 6.6, 8.8, 11.5):
            for az in np.linspace(0.05, np.pi - 0.05, 13):
                seeds.append(np.array([r * np.sin(az), 57.0, r * np.cos(az)]))
    pts = np.array(seeds)
    path = [pts.copy()]; spd = []
    step = 0.45
    lo, hi = np.array(box[0]) - [0, 8, 8], np.array(box[1]) + [3, 6, 4]
    alive = np.ones(len(pts), bool)
    for _ in range(220):
        v1 = velocity(F, pts); m = np.linalg.norm(v1, axis=1)
        spd.append(np.clip(m / V, 0, 1.5))
        mid = pts + 0.5 * step * v1 / np.maximum(m, 1e-3)[:, None]
        v2 = velocity(F, mid); m2 = np.linalg.norm(v2, axis=1)
        nxt = pts + step * v2 / np.maximum(m2, 1e-3)[:, None]
        nxt[:, 0] = np.abs(nxt[:, 0])
        alive &= (m > 0.03 * V) & np.all((nxt >= lo) & (nxt <= hi), axis=1) & (F.at("sdf", nxt, fluid=False) > 0.02)
        pts = np.where(alive[:, None], nxt, pts)
        path.append(pts.copy())
    spd.append(spd[-1])
    path = np.array(path).transpose(1, 0, 2); spd = np.array(spd).T
    # every line: 72 points evenly along the part it travelled
    out_p, out_s = [], []
    for line, s in zip(path, spd):
        seg = np.linalg.norm(np.diff(line, axis=0), axis=1)
        keep = np.r_[True, seg > 1e-4]
        line, s = line[keep], s[keep]
        if len(line) < 25:
            continue
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        u = np.linspace(0, L[-1], 72)
        out_p.append(np.c_[np.interp(u, L, line[:, 0]), np.interp(u, L, line[:, 1]), np.interp(u, L, line[:, 2])])
        out_s.append(np.interp(u, L, s))
    return np.round(np.array(out_p) * 100).astype(np.int16), np.round(np.clip(np.array(out_s) / 1.5, 0, 1) * 255).astype(np.uint8)


def bake(cid, phase, M, alpha, h):
    F, rho, T, p = solve(cid, phase, M, alpha, h)
    g = 1.4
    a = np.sqrt(g * p / rho); V = float(M * a); qinf = 0.5 * rho * V * V
    vol, info = volume(F, phase, rho, T, p, V)
    surf = surface(F, p, qinf)
    lines, speed = streamlines(F, phase, alpha, V, info["box"])
    al = np.radians(alpha)
    upstream = np.array([0.0, np.cos(al), np.sin(al)])
    # normal shock in this gas, for the stand-off finder and the stagnation point
    if phase == "entry":
        ratio, T2, p2 = cfd_air.normal_shock(rho, p, T, V * (np.sin(al) if al < 1.55 else 1))
    else:
        Mn = max(M, 1.0001)
        p2 = p * (1 + 2 * g / (g + 1) * (Mn * Mn - 1)); ratio = (g + 1) * Mn * Mn / ((g - 1) * Mn * Mn + 2); T2 = T * (p2 / p) / ratio
    stand = []
    for y in (6, 16, 26, 34):
        start = np.array([0, y, float(radius(y))])
        if M >= 1.2:
            d = F.standoff(start, (0, 0, 1), p, float(p2), far=16, step=0.05)
            stand.append([y, round(float(d), 2)])
    body = F.sdf > 0
    info.update(id=cid, phase=phase, mach=M, alpha=alpha, h=h, rho=rho, T=T, p=p, V=V, q=qinf,
                standoff=stand, ratio=float(ratio), T2=float(T2), pmax=float(F.p[body].max() / p), Tmax=float(F.T[body].max()),
                cpMax=float(surf.max() / 8000), cpMin=float(surf.min() / 8000), nLines=int(len(lines)), nPoints=72,
                hull=[HULL_Y, HULL_T], flap=[FU, FV], cells=int(F.rho.size))
    # a normal force on the whole ship from the surface pressures of the hull (both halves)
    cph = surf[:HULL_Y * HULL_T].reshape(HULL_Y, HULL_T) / 8000.0
    ys = np.linspace(0.02, 49.6, HULL_Y); th = np.linspace(0, np.pi, HULL_T)
    Fz = -2 * np.trapezoid(np.trapezoid(cph * np.cos(th), th, axis=1) * radius(ys), ys)
    info["CN"] = float(Fz / (2 * 4.5 * 50 * 0.86))
    # packed small: the low byte of the density to 4 bits, temperature and the last channel a little coarser, and the
    # four channels one after another (cfd.js weaves them together again)
    vol[..., 1] &= 0xF0; vol[..., 2] &= 0xFC; vol[..., 3] &= 0xF8
    blob = np.moveaxis(vol, 3, 0).tobytes()
    info["surfAt"] = len(blob); blob += surf.tobytes()
    info["linesAt"] = len(blob); blob += lines.tobytes(); info["speedAt"] = len(blob); blob += speed.tobytes()
    with open(os.path.join(DATA, f"cfd-{cid}.bin"), "wb") as f:
        f.write(gzip.compress(blob, 9, mtime=0))
    info["file"] = f"cfd-{cid}.bin"; info["bytes"] = os.path.getsize(os.path.join(DATA, info["file"]))
    print(cid, {k: info[k] for k in ("size", "standoff", "ratio", "T2", "pmax", "Tmax", "CN", "nLines", "bytes")}, flush=True)
    meta = os.path.join(DATA, "cfd.json")
    all_ = json.load(open(meta)) if os.path.exists(meta) else {"cases": {}}
    all_["cases"][cid] = info
    json.dump(all_, open(meta, "w"), separators=(",", ":"))


if __name__ == "__main__":
    want = sys.argv[2:]
    for c in CASES:
        if not want or c[0] in want:
            bake(*c)
