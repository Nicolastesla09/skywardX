"""The planetary nebula of the Sun as a volume, after the Helix and Ring nebulae (Hubble, Webb): a clumpy barrel
ring seen nearly pole-on, thin lobes along the axis, old shells far out, and a few thousand dense knots at the
inner edge of the ring. The light is worked out: ionising light from the central star is followed along every
ray and used up where the gas is dense (a Stromgren front), so knots cast real shadows that point away from the
star, [O III] (blue-green) fills the inside, H-alpha and [N II] (red) glow at the front and on the knot faces,
and what stays neutral is dust and molecules. Modelled: the gas; computed: ionisation and shadows. Chosen by
eye: colours, strengths, knot numbers. Output: nebula-sun.vol  R [O III], G H-alpha+[N II], B He II, A dust;
cube of half width 1.9 in units of the ring radius, axis = +z. Run: python bake-sun-nebula.py  (3 minutes)"""
import importlib.util, os
import numpy as np
from scipy import ndimage

spec = importlib.util.spec_from_file_location("c", os.path.join(os.path.dirname(os.path.abspath(__file__)), "bake-sun-common.py"))
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
N, H = 176, 1.9
r = np.random.default_rng(61)
t1 = c.noise_field((128, 128, 128), 3.1, 62, 2, 40)
t2 = c.noise_field((128, 128, 128), 2.3, 63, 6, 55)


def tex(f, x, y, z, s, o=0.0):
    return ndimage.map_coordinates(f, [(z * s + o) * 128, (y * s + o * 1.7) * 128, (x * s + o * 2.3) * 128], order=1, mode="wrap")


ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))

# knots: small dense beads just inside the ring
NK = 2600
ka = r.random(NK) * 2 * np.pi
kz = (r.random(NK) + r.random(NK) - 1) * 0.42
krad = (0.60 + 0.28 * r.random(NK) ** 1.4 + 0.05 * np.sin(ka * 3 + 1)) * (1 - 0.3 * kz * kz)
kpos = np.stack([np.cos(ka) * krad, np.sin(ka) * krad, kz], 1)
kbig = r.random(NK) ** 2.5
x = ((np.arange(N) + 0.5) / N * 2 - 1).astype(np.float32) * H
knot = np.zeros((N, N, N), np.float32)
idx = np.clip(((kpos / H + 1) / 2 * N).astype(int), 3, N - 4)
for (i, j, k), p, b in zip(idx, kpos, kbig):
    xs, ys, zs = x[i - 2:i + 3], x[j - 2:j + 3], x[k - 2:k + 3]
    d2 = (xs[None, None, :] - p[0]) ** 2 + (ys[None, :, None] - p[1]) ** 2 + (zs[:, None, None] - p[2]) ** 2
    s = 0.011 + 0.014 * b
    knot[k - 2:k + 3, j - 2:j + 3, i - 2:i + 3] += (5 + 9 * b) * np.exp(-d2 / (s * s))


def gas(x, y, z, fine=True):
    rad = np.sqrt(x * x + y * y) + 1e-6; rr = np.sqrt(rad * rad + z * z) + 1e-6
    # warp the whole picture so nothing is a clean circle
    wx = x + 0.11 * tex(t1, x, y, z, 0.22, 0.1); wy = y + 0.11 * tex(t1, x, y, z, 0.22, 0.4); wz = z + 0.11 * tex(t1, x, y, z, 0.22, 0.7)
    wr = np.sqrt(wx * wx + wy * wy) + 1e-6
    dx, dy, dz = x / rr, y / rr, z / rr
    spoke = tex(t2, dx, dy, dz, 0.42, 0.33)          # radial streaks: depends on direction only
    n1 = tex(t1, wx, wy, wz, 0.42, 0.2); n2 = tex(t2, wx, wy, wz, 0.55, 0.6)
    tor = np.sqrt((wr * np.array(1.0) - 0.82 * (1 - 0.35 * wz * wz)) ** 2 + (wz * 0.72) ** 2)
    ring = 2.3 * np.exp(-(tor / 0.14) ** 2) * np.exp(0.75 * n1 + 0.45 * n2 + 0.45 * spoke)
    # a second, tilted loop, as in the Helix
    zz = wz * 0.82 + wx * 0.57; xx = wx * 0.82 - wz * 0.57
    tor2 = np.sqrt((np.sqrt(xx * xx + wy * wy) - 1.02) ** 2 + (zz * 1.1) ** 2)
    ring2 = 0.75 * np.exp(-(tor2 / 0.085) ** 2) * np.exp(0.9 * n2)
    inner = 0.42 * ss(0.95, 0.62, np.sqrt(wr * wr + (wz * 1.1) ** 2)) * ss(0.05, 0.4, rr) * np.exp(0.8 * n1 + 0.5 * n2)
    lobe = np.sqrt((wr * 1.5) ** 2 + ((np.abs(wz) - 0.72) * 1.05) ** 2)
    lobes = 0.55 * np.exp(-((lobe - 0.74) / 0.075) ** 2) * ss(0.2, 0.55, np.abs(z)) * np.exp(1.0 * n2)
    halo = 0.30 * (np.exp(-((rr - 1.36 - 0.1 * n1) / 0.05) ** 2) + 0.7 * np.exp(-((rr - 1.66 - 0.12 * n2) / 0.07) ** 2)) * np.exp(1.1 * n2 + 0.5 * spoke)
    rays = 0.20 * ss(0.3, 1.8, spoke) * ss(0.85, 1.05, rr) * np.exp(-((rr - 1.1) / 0.28) ** 2)
    return (ring + ring2 + inner + lobes + halo + rays).astype(np.float32)


# ionising light along rays
nr, nt, npn = 260, 200, 400
rs = np.linspace(0.0, 3.3, nr).astype(np.float32)
th = (np.arange(nt) + 0.5) / nt * np.pi
ph = np.arange(npn) / npn * 2 * np.pi - np.pi
used = np.zeros((nt, npn, nr), np.float32)
for i, t in enumerate(th):
    P, R = np.meshgrid(ph, rs, indexing="ij")
    X, Y, Z = (R * np.sin(t) * np.cos(P)).astype(np.float32), (R * np.sin(t) * np.sin(P)).astype(np.float32), (R * np.cos(t)).astype(np.float32)
    n = gas(X, Y, Z)
    n = n + ndimage.map_coordinates(knot, [(Z / H + 1) * N / 2 - 0.5, (Y / H + 1) * N / 2 - 0.5, (X / H + 1) * N / 2 - 0.5], order=1, mode="constant")
    # photons used by recombination, n^2 r^2 dr
    used[i] = np.cumsum(n * n * np.minimum(R, 1.6) ** 2, axis=1) * (rs[1] - rs[0])
BUDGET = 7.0
emis = np.zeros((N, N, N, 4), np.float32)
for k, z in enumerate(x):
    X, Y = np.meshgrid(x, x, indexing="xy")
    Z = np.full_like(X, z)
    n = gas(X, Y, Z); kn = knot[k]
    rr = np.sqrt(X * X + Y * Y + Z * Z) + 1e-6
    ti = np.arccos(np.clip(Z / rr, -1, 1)) / np.pi * nt - 0.5
    pi = (np.arctan2(Y, X) + np.pi) / (2 * np.pi) * npn
    ri = rr / (rs[1] - rs[0])
    q = 1 - ndimage.map_coordinates(used, [ti, pi, ri], order=1, mode="nearest") / BUDGET
    ion = ss(-0.05, 0.14, q)
    front = np.exp(-((q - 0.12) / 0.2) ** 2)
    tot = n + kn
    q_ = np.clip(q, 0, 1)
    # ionisation parameter: thin gas near the star is highly ionised ([O III]), dense far gas only weakly ([N II], H-alpha)
    U = q_ / (n * rr * rr + 0.05)
    hi = ss(0.12, 1.3, U)
    o3 = n ** 1.1 * ion * hi * ss(1.25, 0.6, rr) * 0.75
    ha = (tot ** 1.3) * (front * 0.8 + ion * (1 - 0.9 * hi)) * (0.15 + 0.85 * ss(0.4, 0.8, rr)) + 0.14 * tot * (1 - ion) * np.exp(-((rr - 1.3) / 0.55) ** 2)
    he = 0.55 * ss(0.68, 0.18, rr) * ion * (0.35 + n)
    dust = tot * (1 - ion) * 0.9 + kn * 0.6
    emis[k] = np.stack([o3, ha, he, dust], -1)
for a, (s, g) in enumerate([(2.6, 1.0), (5.0, 1.0), (1.2, 1.0), (7.0, 1.0)]):
    emis[..., a] = 1 - np.exp(-emis[..., a] / s * 1.3)
e = np.clip((H - np.abs(x)) / 0.2, 0, 1)
emis *= (e[:, None, None] * e[None, :, None] * e[None, None, :])[..., None]
# stored as square roots: faint gas keeps its steps
c.save_vol("nebula-sun", c.u8(np.sqrt(np.clip(emis, 0, 1))), half=H, sqrt=True)
