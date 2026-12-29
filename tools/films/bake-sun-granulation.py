"""Solar granulation, drawn after high resolution pictures (Swedish Solar Telescope, DKIST): rounded, slightly
domed cells of uneven size, a little brighter toward their rims, parted by soft darker lanes, with small bright
points where lanes meet. Drawn, not simulated: cells are a weighted (power) partition of a periodic box, their
corners rounded and their outlines bent by noise. Seeds drift and swell over a loop, so cells grow and die.
Output: sun-gran.vol (x, y, time), loops; the box is 13 Mm wide, so cells are 1 to 1.6 Mm across.
Run: python bake-sun-granulation.py   (about a minute)"""
import importlib.util, os
import numpy as np
from scipy import ndimage

spec = importlib.util.spec_from_file_location("c", os.path.join(os.path.dirname(os.path.abspath(__file__)), "bake-sun-common.py"))
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)

N, FRAMES, L, SOFT = 224, 64, 13.0, 0.11
r = np.random.default_rng(5)
# seeds: thrown at random, none closer than 0.85 Mm to another
P = []
for p in r.random((20000, 2)) * L:
    if all(((((p - q) + L / 2) % L - L / 2) ** 2).sum() > 0.85 ** 2 for q in P):
        P.append(p)
P = np.array(P, np.float32); n = len(P)
size = 0.25 + 0.40 * r.random(n); ph = r.random((n, 4)) * 2 * np.pi; tone = r.standard_normal(n) * 0.022
x = (np.arange(N, dtype=np.float32) + 0.5) / N * L
X, Y = np.meshgrid(x, x)
warp = [c.noise_field((N, N), 2.4, 40 + i, 5, 40) for i in range(4)]
grain = [c.noise_field((N, N), 1.2, 100 + i, 25, 70) for i in range(4)]
bright = r.random(4000)
ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
out = np.zeros((FRAMES, N, N), np.float32)
for f in range(FRAMES):
    a = f / FRAMES * 2 * np.pi
    Q = P + 0.22 * np.stack([np.sin(a + ph[:, 0]), np.sin(a + ph[:, 1])], 1)
    R = size * (1 + 0.45 * np.sin(a + ph[:, 2]))
    wx = X + 0.075 * (warp[0] * np.cos(a) + warp[1] * np.sin(a)); wy = Y + 0.075 * (warp[2] * np.cos(a) + warp[3] * np.sin(a))
    D = np.empty((n, N, N), np.float32)
    for i in range(n):
        dx = (wx - Q[i, 0] + L / 2) % L - L / 2; dy = (wy - Q[i, 1] + L / 2) % L - L / 2
        D[i] = dx * dx + dy * dy - R[i] ** 2
    own = D.argmin(0); d0 = D.min(0)
    acc = np.zeros((N, N), np.float32); second = np.zeros((N, N), np.float32); first = np.full((N, N), 9.0, np.float32)
    for j in range(n):
        gap = (Q[own] - Q[j] + L / 2) % L - L / 2
        dist = np.sqrt((gap ** 2).sum(-1))
        e = np.where(own == j, 9.0, (D[j] - d0) / (2 * np.maximum(dist, 0.3))).astype(np.float32)
        acc += np.exp(-np.minimum(e, 4) / SOFT)
        second = np.where(e < first, first, np.minimum(second if j else 9.0, e)); first = np.minimum(first, e)
    e = np.maximum(-SOFT * np.log(acc), 0)          # distance inside the cell, corners rounded
    v = 0.45 + 0.24 * ss(0.0, 0.2, e) + 0.045 * np.exp(-((e - 0.19) / 0.09) ** 2) - 0.012 * ss(0.3, 0.6, e)
    v += tone[own] * ss(0.02, 0.2, e)
    j = f / FRAMES * 4; k = int(j); j -= k
    v += 0.016 * (grain[k % 4] * (1 - j) + grain[(k + 1) % 4] * j)
    # bright points: small dots at some of the places where three lanes meet
    peaks = (second < 0.07) & (second == ndimage.minimum_filter(second, 7, mode="wrap"))
    ys, xs = np.nonzero(peaks); dots = np.zeros((N, N), np.float32)
    for yy, xx in zip(ys, xs):
        cell = (int(yy / 12) * 19 + int(xx / 12)) % 4000
        if bright[cell] < 0.42:
            dots[yy, xx] = 1
    v += np.minimum(ndimage.gaussian_filter(dots, 1.3, mode="wrap") * 4.0, 0.40)
    out[f] = v
out += 0.62 - out.mean()
c.save_vol("sun-gran", c.u8(out), mean=float(np.clip(out, 0, 1).mean()), tile_mm=L)
