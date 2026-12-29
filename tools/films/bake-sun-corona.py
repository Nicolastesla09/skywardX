"""The corona as a total eclipse shows it. A potential field with a source surface (PFSS, the model solar
physicists use) is built from a tilted dipole with smaller higher terms; tens of thousands of field lines are
traced, each given gas according to where it starts (dense near the neutral line: helmet streamers; thin in the
open polar field: plumes; hot closed loops low down), and added up along the line of sight. The strong fall of
brightness with height is evened out as in processed eclipse photographs.
Computed: the field and the lines. Chosen by eye: the harmonic strengths, the gas on the lines, the tone.
Output: sun-corona_2k.webp: square of half width 3.4 solar radii, disc of radius 1 in the middle left black.
Run: python bake-sun-corona.py  (about 2 minutes)"""
import importlib.util, os
import numpy as np
from scipy import ndimage
from scipy.special import lpmv

spec = importlib.util.spec_from_file_location("c", os.path.join(os.path.dirname(os.path.abspath(__file__)), "bake-sun-common.py"))
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
RS, RMAX, HALF, N = 2.3, 3.6, 3.4, 2048
# (l, m, strength, phase)
TERMS = [(1, 0, 1.0, 0), (1, 1, 0.34, 0.6), (2, 0, -0.18, 0), (2, 1, 0.24, 2.1), (2, 2, 0.16, 4.0), (3, 0, 0.30, 0), (3, 2, 0.12, 1.0), (4, 3, 0.05, 3.0), (5, 0, 0.08, 0), (6, 4, 0.02, 5.0)]
nr, nt, npn = 70, 181, 360
rs = np.linspace(1.0, RS, nr); th = np.linspace(0.004, np.pi - 0.004, nt); ph = np.arange(npn) / npn * 2 * np.pi
R, T, P = np.meshgrid(rs, th, ph, indexing="ij")
V = np.zeros_like(R)
for l, m, g, p0 in TERMS:
    norm = 1.0
    for k in range(l - m + 1, l + m + 1):
        norm /= k
    norm = np.sqrt((2 if m else 1) * norm)
    rad = (R ** (-l - 1) - R ** l / RS ** (2 * l + 1)) / (l + 1 + l / RS ** (2 * l + 1))
    V += g * norm * rad * lpmv(m, l, np.cos(th))[None, :, None] * np.cos(m * P - p0)
Br = -np.gradient(V, rs, axis=0)
Bt = -np.gradient(V, th, axis=1) / R
Bp = -(np.roll(V, -1, 2) - np.roll(V, 1, 2)) / (4 * np.pi / npn) / (R * np.sin(T))
B = [Br.astype(np.float32), Bt.astype(np.float32), Bp.astype(np.float32)]
del V, R, T, P, Br, Bt, Bp


def field(p):
    """unit field direction at cartesian points (3, n); z is the Sun's axis"""
    r = np.sqrt((p ** 2).sum(0)); t = np.arccos(np.clip(p[2] / r, -1, 1)); f = np.arctan2(p[1], p[0]) % (2 * np.pi)
    ci = [(np.minimum(r, RS) - 1) / (RS - 1) * (nr - 1), (t - th[0]) / (th[-1] - th[0]) * (nt - 1), f / (2 * np.pi) * npn]
    br, bt, bp = (ndimage.map_coordinates(b, ci, order=1, mode="grid-wrap" if False else "nearest") for b in B)
    out = r > RS
    bt = np.where(out, 0, bt); bp = np.where(out, 0, bp); br = np.where(out, np.sign(br) * 1.0, br)
    st, ct, sf, cf = np.sin(t), np.cos(t), np.sin(f), np.cos(f)
    v = np.stack([br * st * cf + bt * ct * cf - bp * sf, br * st * sf + bt * ct * sf + bp * cf, br * ct - bt * st])
    mag = np.sqrt((v ** 2).sum(0)) + 1e-9
    return v / mag, mag


rng = np.random.default_rng(81)


def trace(n, lo, hi, steps=240, ds=0.016):
    d = rng.standard_normal((3, n)); d /= np.sqrt((d ** 2).sum(0))
    r0 = lo + (hi - lo) * rng.random(n)
    p = (d * r0).astype(np.float64)
    lines = []
    for sign in (1, -1):
        q = p.copy(); alive = np.ones(n, bool); pts = []; al = []
        for s in range(steps):
            v, _ = field(q)
            v2, _ = field(q + sign * v * ds * 0.5)
            q = q + sign * v2 * ds * alive
            rr = np.sqrt((q ** 2).sum(0))
            alive &= (rr > 1.0) & (rr < RMAX)
            pts.append(q.astype(np.float32).copy()); al.append(alive.copy())
        lines.append((np.stack(pts), np.stack(al)))
    return d, p, lines


img = np.zeros(N * N, np.float64)


def splat(pts, w):
    """orthographic, seen along +y; x right, z up; nothing behind the disc counts"""
    xx, yy, zz = pts[:, 0], pts[:, 1], pts[:, 2]
    fx = (xx / HALF + 1) / 2 * N - 0.5; fy = (1 - zz / HALF) / 2 * N - 0.5
    ix, iy = np.floor(fx).astype(int), np.floor(fy).astype(int)
    ok = (ix >= 0) & (ix < N - 1) & (iy >= 0) & (iy < N - 1) & (w > 0) & ~((xx * xx + zz * zz < 1) & (yy > 0))
    ix, iy, fx, fy, w = ix[ok], iy[ok], (fx - ix)[ok], (fy - iy)[ok], w[ok]
    for dx, dy, k in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        img[:] += np.bincount((iy + dy) * N + ix + dx, weights=w * k, minlength=N * N)


def add(n, lo, hi, kind, batches):
    for b in range(batches):
        d, p, lines = trace(n, lo, hi)
        # where the line lies with respect to the neutral line of the outer field
        top = d * RS
        _, _ = field(top.astype(np.float64))
        closed = np.ones(n, bool)
        reach = np.zeros(n)
        nbr = []
        for pts, al in lines:
            rr = np.sqrt((pts ** 2).sum(1))
            reach = np.maximum(reach, (rr * al).max(0))
        open_ = reach > RS
        lat = np.abs(d[2])
        gain = np.exp(0.9 * rng.standard_normal(n))
        if kind == "open":
            g = np.where(open_, gain * (0.25 + 1.0 * (lat > 0.8)), 0)
        elif kind == "helmet":
            g = np.where(reach > 1.55, gain * np.where(open_, 1.3, 1.0), 0)
        else:
            g = np.where(~open_ & (reach < 1.6), gain, 0)
        for pts, al in lines:
            rr = np.sqrt((pts ** 2).sum(1))
            fall = rr ** (-5.0) if kind != "open" else rr ** (-4.0)
            w = (fall * al * g[None, :]).astype(np.float64)
            splat(np.moveaxis(pts, 1, -1).reshape(-1, 3), w.ravel())
        print(kind, b, flush=True)


add(2500, 1.0, 1.02, "open", 5)
# the streamers: lines that pass near the current sheet, seeded at mid height
add(2500, 1.3, 2.2, "helmet", 6)
add(2000, 1.01, 1.3, "loops", 3)
I = img.reshape(N, N).astype(np.float32)
I = ndimage.gaussian_filter(I, 0.8)
x = ((np.arange(N) + 0.5) / N * 2 - 1) * HALF
X, Z = np.meshgrid(x, x)
rr = np.sqrt(X ** 2 + Z ** 2).astype(np.float32)
# even out the fall with height (a radial filter, as eclipse processing does)
I = I * np.maximum(rr, 1) ** 3.2
I = I / np.percentile(I[(rr > 1.05) & (rr < 1.5)], 99.3)
blur = ndimage.gaussian_filter(I, 9)
I = np.clip(I + 0.7 * (I - blur), 0, None)
I = 0.35 * ndimage.gaussian_filter(I, 2.2) + 0.78 * ndimage.gaussian_filter(I, 7)
I = I / (1 + 0.35 * I) * 1.25
I *= np.exp(-np.maximum(rr - 1, 0) * 0.95) * np.clip((rr - 0.985) / 0.02, 0, 1) * np.clip((HALF - rr) / 0.8, 0, 1)
c.save_img("sun-corona_2k", c.u8(np.sqrt(np.clip(I, 0, 1))), 86)
