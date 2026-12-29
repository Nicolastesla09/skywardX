"""A sunspot group seen from above, drawn from what high-resolution pictures show (SST, DKIST): a dark umbra with
dots and a light bridge, a penumbra of thin bright and dark filaments running out from it, small pores, and a
bright ring of faculae and moat around. Drawn, not simulated (magneto-convection is far beyond a small run).
Output: sun-spots_2k.webp (linear data): R brightness against the quiet surface, G how much it replaces the
granulation, B plage around the group. Run: python bake-sun-spots.py  (under a minute)"""
import importlib.util, os
import numpy as np
from scipy import ndimage

spec = importlib.util.spec_from_file_location("c", os.path.join(os.path.dirname(os.path.abspath(__file__)), "bake-sun-common.py"))
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
N = 1024
r = np.random.default_rng(71)
x = ((np.arange(N) + 0.5) / N * 2 - 1).astype(np.float32)
X, Y = np.meshgrid(x, x)
warp = [ndimage.gaussian_filter(c.noise_field((N, N), 2.6, 72 + i, 3, 30), 4) for i in range(2)]
fine = c.noise_field((N, N), 1.4, 75, 60, 300)
mid = c.noise_field((N, N), 2.0, 76, 10, 90)
def threads(seed, k0, dk, kr):
    """(radius, angle) noise, fast around and slow outwards: radial filaments"""
    a = np.fft.rfft2(np.random.default_rng(seed).standard_normal((256, 2048)))
    ka = np.arange(1025)[None, :]; kk = np.minimum(np.arange(256), 256 - np.arange(256))[:, None]
    a *= np.exp(-((ka - k0) / dk) ** 2) * np.exp(-(kk / kr) ** 2)
    o = np.fft.irfft2(a, s=(256, 2048)).astype(np.float32)
    return o / o.std()


fil1, fil2 = threads(77, 110, 45, 3.0), threads(78, 260, 90, 9.0)
ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))

I = np.ones((N, N), np.float32); M = np.zeros_like(I)


def spot(cx, cy, ru, rp, seed, pen=1.0, bridge=None):
    # work only in a window around the spot
    half = int(rp * 1.6 * N / 2) + 4
    j, i = int((cx + 1) * N / 2), int((cy + 1) * N / 2)
    w = (slice(max(i - half, 0), min(i + half, N)), slice(max(j - half, 0), min(j + half, N)))
    dx = X[w] - cx + warp[0][w] * ru * 0.06; dy = Y[w] - cy + warp[1][w] * ru * 0.06
    wf, wm = fine[w], mid[w]
    d = np.sqrt(dx * dx + dy * dy); a = np.arctan2(dy, dx) / (2 * np.pi) + 0.5
    # the outline is ragged
    edge = c.noise_field((1024,), 2.4, seed, 3, 40)
    e1 = np.interp(a, np.linspace(0, 1, 1024), edge); e2 = np.interp((a + 0.37) % 1, np.linspace(0, 1, 1024), edge)
    Ru = ru * (1 + 0.09 * e1); Rp = rp * (1 + 0.025 * e2 + 0.05 * np.interp((a * 9) % 1, np.linspace(0, 1, 1024), edge))
    q = np.clip((d - Ru) / (Rp - Ru), 0, 1)
    # filaments: noise that varies fast across and slowly along the radius, bent a little
    twist = 0.006 * warp[0][w] + 0.018 * q * q
    sample = lambda f, k: ndimage.map_coordinates(f, [q * k + seed * 13, ((a + twist) % 1) * 2048], order=1, mode="wrap")
    thr = sample(fil1, 90); thr2 = sample(fil2, 190)
    pn = 0.66 + 0.24 * np.tanh(thr * 1.8) + 0.09 * thr2 + 0.02 * wf
    pn *= 0.82 + 0.30 * ss(0.05, 0.9, q)
    pn += 0.42 * ss(0.8, 1.8, thr2 + 0.6 * thr) * (1 - ss(0.1, 0.6, q))   # bright heads near the umbra
    um = 0.11 + 0.025 * wm + 0.17 * ss(2.0, 2.8, wf + 0.3 * wm) + 0.07 * ss(0.6, 1.0, d / Ru)
    if bridge is not None:
        bx, by = np.cos(bridge), np.sin(bridge)
        off = np.abs(-by * dx + bx * dy + warp[1][w] * ru * 0.025)
        br = ss(ru * 0.065, ru * 0.02, off)
        um = um * (1 - br) + (0.42 + 0.2 * np.tanh(wf * 1.5)) * br
    # the umbra's border is broken by the inner ends of the threads
    inside = ss(1.06, 0.93, d / Ru * (1 + 0.07 * thr * ss(0.5, 1.0, d / Ru)))
    val = pn * (1 - inside) + um * inside
    cov = ss(1.06, 0.92, d / Rp * (1 - 0.11 * thr * ss(0.7, 1.0, d / Rp)))
    if pen <= 0:
        cov = inside; val = um + 0.1
    I[w] = I[w] * (1 - cov) + val.astype(np.float32) * cov
    M[w] = np.maximum(M[w], cov.astype(np.float32))


spot(-0.40, 0.04, 0.135, 0.31, 3)
spot(0.43, -0.07, 0.095, 0.225, 5)
spot(0.27, 0.13, 0.052, 0.12, 6)
spot(0.57, 0.08, 0.040, 0.085, 7)
for i in range(46):
    t = r.random()
    spot(-0.25 + t * 0.55 + r.normal() * 0.07, 0.01 + r.normal() * 0.09, 0.006 + 0.014 * r.random() ** 3, 0.03, 20 + i, pen=0)
d0 = np.sqrt(((X + warp[0] * 0.08) / 1.0) ** 2 + ((Y + warp[1] * 0.08) / 0.62) ** 2)
plage = ss(0.95, 0.35, d0) * (1 - M) * ss(-0.3, 1.3, mid + 0.6 * warp[0])
c.save_img("sun-spots_2k", np.stack([c.u8(I / 1.25), c.u8(ndimage.gaussian_filter(M, 0.8)), c.u8(plage)], -1), 90)
