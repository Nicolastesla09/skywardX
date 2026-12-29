"""The protostar: a flared dusty disc, the envelope still falling in and the cavities the jets have cleared, on a
grid, lit once by the young star at the centre: the column of dust is summed along every ray from the star, so
the clumps of the inner disc throw real shadows over the outer disc and the cavity walls (as in the Hubble and
Webb pictures of HH 30 and L1527). Modelled: the shapes; computed: the shadows. Chosen by eye: clumping, opacity.
Output: sun-disc.vol  R density, G starlight; box x, z in -2.4..2.4, y in -1.2..1.2 scene units.
Run: python bake-sun-disc.py   (about 2 minutes)"""
import importlib.util, os
import numpy as np
from scipy import ndimage

spec = importlib.util.spec_from_file_location("c", os.path.join(os.path.dirname(os.path.abspath(__file__)), "bake-sun-common.py"))
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
NX, NY = 192, 96
HX, HY = 2.4, 1.2
turb = c.noise_field((64, 128, 128), 3.0, 51, 2, 40)
turb2 = c.noise_field((64, 128, 128), 2.2, 52, 8, 50)


def sample(f, a, b, cc):
    return ndimage.map_coordinates(f, [a * f.shape[0], b * f.shape[1], cc * f.shape[2]], order=1, mode="wrap")


def density(x, y, z):
    R = np.sqrt(x * x + z * z) + 1e-6; r = np.sqrt(R * R + y * y); ay = np.abs(y); az = np.arctan2(z, x)
    ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    # wound-up coordinates: streams and clumps are sheared by the turning
    w = az - 2.4 * np.log(r + 0.08)
    qx, qz = np.cos(w) * R, np.sin(w) * R
    n = sample(turb, y * 0.55 + 0.5, qz * 0.3, qx * 0.3)
    m = sample(turb2, y * 0.8 + 0.2, qz * 0.45 + 0.3, qx * 0.45 + 0.7)
    H = 0.030 + 0.115 * R ** 1.3
    e = y / (H * np.exp(0.18 * m))
    spiral = 1 + 0.55 * np.cos(2 * az - 7 * np.log(R + 0.1))
    disc = np.exp(-0.5 * (e * 1.5) ** 2) * ss(0.07, 0.15, R) * ss(1.75, 1.15, R + 0.12 * n) * np.exp(0.55 * n + 0.3 * m) * spiral * 1.5 / (0.35 + R)
    rim = 1.6 * np.exp(-((R - 0.17) / 0.05) ** 2 - (y / 0.075) ** 2) * np.exp(1.1 * m)
    Rc = 0.10 + 0.52 * ay ** 0.72
    cav = ss(Rc - 0.09, Rc + 0.07, R + 0.09 * n)
    env = cav * ss(2.35, 1.1, r + 0.18 * n) * ss(0.08, 0.42, ay + R * 0.15)
    wall = np.exp(-((R - Rc - 0.06 - 0.10 * m) / 0.085) ** 2)
    stream = (0.5 + 0.5 * np.cos(2 * az + 5.2 * np.log(r + 0.1) + 1.6 * y)) ** 6 * ss(-0.2, 0.9, n)
    env = env * (wall * np.exp(0.7 * m) * 0.55 + 0.045 * np.exp(0.9 * n) + stream * 0.65 * ss(2.3, 0.7, r)) * 0.55
    return (disc + rim + env).astype(np.float32)


# light: column from the star along rays, on a spherical grid
nr, nt, npn = 220, 160, 320
rs = np.linspace(0.02, 3.4, nr).astype(np.float32)
th = (np.arange(nt) + 0.5) / nt * np.pi
ph = np.arange(npn) / npn * 2 * np.pi - np.pi
col = np.zeros((nt, npn, nr), np.float32)
for i, t in enumerate(th):
    P, Rr = np.meshgrid(ph, rs, indexing="ij")
    d = density((Rr * np.sin(t) * np.cos(P)).astype(np.float32), (Rr * np.cos(t)).astype(np.float32), (Rr * np.sin(t) * np.sin(P)).astype(np.float32))
    d = d * np.clip((Rr - 0.13) / 0.05, 0, 1)
    col[i] = np.cumsum(d, axis=1) * (rs[1] - rs[0])
x = ((np.arange(NX) + 0.5) / NX * 2 - 1).astype(np.float32) * HX
y = ((np.arange(NY) + 0.5) / NY * 2 - 1).astype(np.float32) * HY
dens = np.zeros((NX, NY, NX), np.float32); light = np.zeros_like(dens)
for k, z in enumerate(x):
    X, Y = np.meshgrid(x, y, indexing="xy")
    Zs = np.full_like(X, z)
    dens[k] = density(X, Y, Zs)
    r = np.sqrt(X * X + Y * Y + Zs * Zs) + 1e-6
    ti = np.arccos(np.clip(Y / r, -1, 1)) / np.pi * nt - 0.5
    pi = (np.arctan2(Zs, X) + np.pi) / (2 * np.pi) * npn
    ri = (r - rs[0]) / (rs[1] - rs[0])
    tau = ndimage.map_coordinates(col, [ti, pi, ri], order=1, mode="nearest")
    light[k] = 0.72 * np.exp(-1.7 * tau) + 0.28 * np.exp(-0.25 * tau)
d8 = 1 - np.exp(-dens * 0.55)
e = np.clip((1 - np.abs(x) / HX) / 0.1, 0, 1); ey = np.clip((1 - np.abs(y) / HY) / 0.15, 0, 1)
d8 *= e[:, None, None] * e[None, None, :] * ey[None, :, None]
c.save_vol("sun-disc", c.u8(np.stack([d8, np.sqrt(np.clip(light, 0, 1))], axis=-1)), half=[HX, HY, HX], k=0.55)
