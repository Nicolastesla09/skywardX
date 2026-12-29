#!/usr/bin/env python3
"""Flat pictures used by "The universe" (assets/films/data/hd/universe-*.webp).
  mw      the Milky Way face on, from measured structure: spiral arms of Reid et al. 2019 (ApJ 885, 131, table 2),
          carried round the unseen side by their pitch; a bar of half length 5 kpc at 27 degrees to the Sun-centre line
          (Wegg, Gerhard & Portail 2015); the Sun at 8.15 kpc. Where nothing is measured (dust feathers, clumps, single
          star-forming regions) the texture is drawn by rule and chosen by eye. Picture half-width 18 kpc, galactic centre
          in the middle, the Sun straight below it; seen from the north, turning clockwise.
  mwdust  its dust, white = thick
  deep    far galaxies behind the cluster (drawn by rule, not a real field)
usage: python bake-universe-pictures.py   (numpy, scipy, pillow; 2 minutes; name some of milky_way deep to bake only those)"""
import os
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "films", "data", "hd")
rng = np.random.default_rng(8150)

def fractal(n, slope, lo=1, hi=None, seed=0):
    r = np.random.default_rng(seed)
    k = np.sqrt(np.fft.fftfreq(n, 1 / n)[:, None]**2 + np.fft.rfftfreq(n, 1 / n)[None, :]**2)
    k[0, 0] = 1
    amp = k**(slope / 2) * (k >= lo) * (np.exp(-(k / hi)**4) if hi else 1)
    f = np.fft.irfft2(np.fft.rfft2(r.standard_normal((n, n))) * amp, s=(n, n)).astype(np.float32)
    return f / f.std()

def save(name, a, q=88, sizes=(("4k", 1), ("2k", 2))):
    for tag, d in sizes:
        b = a.astype(np.float32)
        if d > 1:
            b = b.reshape((b.shape[0] // d, d, b.shape[1] // d, d) + b.shape[2:]).mean((1, 3))
        Image.fromarray(np.clip(b + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(OUT, f"universe-{name}_{tag}.webp"), quality=q, method=6)
        print(name, tag, os.path.getsize(os.path.join(OUT, f"universe-{name}_{tag}.webp")) // 1024, "KB")

def milky_way():
    n, H = 2048, 18.0
    X = ((np.arange(n) + 0.5) / n * 2 - 1) * H
    x, y = np.meshgrid(X.astype(np.float32), -X.astype(np.float32))        # row 0 is the top: +y
    # bend everything a little so that no line is mathematically smooth
    wx, wy = fractal(n, -3.6, 3, 90, 1), fractal(n, -3.6, 3, 90, 2)
    fx, fy = fractal(n, -2.6, 30, 500, 3), fractal(n, -2.6, 30, 500, 4)
    xw, yw = x + 0.30 * wx + 0.07 * fx, y + 0.30 * wy + 0.07 * fy
    R = np.hypot(xw, yw)
    beta = np.arctan2(-xw, -yw)                                            # 0 towards the Sun, grows with the rotation
    # name, beta from, beta to, beta kink, R kink, pitch before, pitch after, width, strength
    arms = [("norma", 5, 54, 18, 4.46, -1.0, 19.5, .14, .9), ("sct", 0, 104, 23, 4.91, 14.1, 12.1, .23, 1.0),
            ("sgr", 2, 97, 24, 6.04, 17.1, 1.0, .27, .75), ("local", -8, 34, 9, 8.26, 11.4, 11.4, .31, .40),
            ("per", -23, 115, 40, 8.87, 10.3, 8.7, .35, 1.0)]
    arm = np.zeros((n, n), np.float32)
    lane = np.zeros((n, n), np.float32)
    ridge = []
    for name, b0, b1, bk, Rk, p0, p1, w, s in arms:
        rad = lambda b: np.where(b < bk, Rk * np.exp(-(b - bk) * np.pi / 180 * np.tan(np.radians(p0))),
                                 Rk * np.exp(-(b - bk) * np.pi / 180 * np.tan(np.radians(p1))))
        b = np.arange(b0, b1 + 0.25, 0.25)
        r = rad(b)
        if name != "local":                                               # carried on where it has not been measured
            pitch = np.radians(12.0 if name != "sgr" else 11.0)
            after = np.arange(0.25, 300, 0.25)
            before = np.arange(-260, 0, 0.25)
            b = np.concatenate([b0 + before, b, b1 + after])
            r = np.concatenate([r[0] * np.exp(-before * np.pi / 180 * np.tan(pitch)), r, r[-1] * np.exp(-after * np.pi / 180 * np.tan(pitch))])
        keep = (r > 3.2) & (r < 16.5)
        b, r = b[keep], r[keep]
        px, py = -r * np.sin(np.radians(b)), -r * np.cos(np.radians(b))
        fade = np.clip((r - 3.2) / 1.2, 0, 1) * np.clip((16.5 - r) / 4.5, 0, 1) * s
        ridge.append(np.stack([px, py, fade, np.full_like(px, w)], 1))
    ridge = np.concatenate(ridge)
    tree = cKDTree(ridge[:, :2])
    d, i = tree.query(np.stack([xw.ravel(), yw.ravel()], 1), workers=2)
    d, i = d.reshape(n, n).astype(np.float32), i.reshape(n, n)
    wid = (ridge[i, 3] * (1.5 + 0.0 * R)).astype(np.float32)
    st = ridge[i, 2].astype(np.float32)
    rq = np.hypot(ridge[i, 0], ridge[i, 1]).astype(np.float32)
    inner = R < rq                                                        # towards the centre of the ridge
    arm = np.exp(-(d / (wid * 1.25))**2) * st
    lane = np.exp(-((d - wid * 0.9) / (wid * 0.33))**2) * st * np.where(inner, 1.0, 0.12)
    del d, i
    # the bar: near end at 27 degrees, towards positive galactic longitude
    bang = np.radians(27)
    ux, uy = -np.sin(bang), -np.cos(bang)
    al, ac = x * ux + y * uy, -x * uy + y * ux
    bar = np.exp(-((al / 3.6)**4 + (ac / 1.15)**2))
    longbar = np.exp(-((al / 5.0)**6 + (ac / 0.55)**2))
    barlane = np.exp(-((ac - np.sign(al) * (0.55 + 0.10 * np.abs(al)) + 0.12 * wx) / 0.16)**2) * np.exp(-((np.abs(al) - 2.4) / 1.9)**4)
    clumps = fractal(n, -2.2, 8, 260, 5)
    grain = fractal(n, -1.0, 100, 900, 6)
    Rr = np.hypot(x, y)
    disc = np.exp(-Rr / 3.1) * (1 / (1 + np.exp((R - 14.5) / 1.1)))
    patch = np.clip(0.55 + 0.38 * clumps, 0, 2)
    old = disc * (0.60 + 0.35 * arm) * (1 + 0.07 * grain) + 0.75 * np.exp(-(Rr / 1.3)**1.3) + 0.55 * bar * np.exp(-Rr / 5) + 0.22 * longbar
    young = arm * np.exp(-(Rr - 6) / 9) * (1 / (1 + np.exp((Rr - 14) / 1.0))) * patch**1.5 * np.clip((Rr - 3.0) / 1.5, 0, 1)
    young += 0.10 * np.clip(fractal(n, -2.0, 15, 300, 7) - 0.4, 0, 3) * disc * 4 * np.clip((Rr - 4) / 2, 0, 1)
    warm = np.array([1.00, 0.76, 0.50], np.float32)
    pale = np.array([0.72, 0.74, 0.86], np.float32)
    blue = np.array([0.50, 0.68, 1.00], np.float32)
    mix = np.clip((Rr - 2.0) / 8, 0, 1)[..., None]
    img = old[..., None] * (warm * (1 - mix) + pale * mix) + young[..., None] * blue * 0.62
    # star forming regions (pink) and young clusters (blue-white) strung along the arms
    pick = rng.choice(len(ridge), 2600, p=ridge[:, 2] / ridge[:, 2].sum())
    px, py = ridge[pick, 0] + rng.normal(0, 0.33, len(pick)), ridge[pick, 1] + rng.normal(0, 0.33, len(pick))
    stamps = np.zeros((n, n, 3), np.float32)
    def stamp(px, py, rad, col, amp):
        cx, cy = (px / H + 1) / 2 * n, (1 - (py / H + 1) / 2) * n
        for a, b, r, m in zip(cx, cy, rad, amp):
            s = int(3 * r) + 1
            i0, i1, j0, j1 = int(b) - s, int(b) + s + 1, int(a) - s, int(a) + s + 1
            if i0 < 0 or j0 < 0 or i1 > n or j1 > n:
                continue
            gy, gx = np.mgrid[i0:i1, j0:j1]
            stamps[i0:i1, j0:j1] += (m * np.exp(-((gx + .5 - a)**2 + (gy + .5 - b)**2) / (r * r)))[..., None] * col
    k = len(pick)
    stamp(px[:k // 4], py[:k // 4], rng.pareto(2.5, k // 4) * 1.1 + 1.0, np.array([1.0, 0.30, 0.45], np.float32), rng.uniform(0.15, 0.75, k // 4))
    stamp(px[k // 4:], py[k // 4:], rng.pareto(3.0, k - k // 4) * 0.8 + 0.7, np.array([0.55, 0.75, 1.0], np.float32), rng.uniform(0.1, 0.8, k - k // 4))
    img += stamps * np.clip((16 - Rr) / 4, 0, 1)[..., None]
    # single bright stars scattered through the disc
    spark = (rng.random((n, n)) > 0.985) * rng.random((n, n))**4
    img += (spark * np.clip(disc * 2.5 + arm * 0.4, 0, 1))[..., None] * np.array([0.9, 0.92, 1.0], np.float32) * 0.9
    # dust: thin lanes, feathers that leave them at a slant, wisps everywhere
    lr = np.log(Rr + 0.3)
    th = np.arctan2(y, x)
    rg = lambda a: 1 - np.clip(np.abs(a), 0, 2.5) / 2.5
    wisp = fractal(n, -2.1, 25, 600, 8)
    u, v_ = (th + lr / np.tan(np.radians(28))), lr
    nz = fractal(1024, -2.4, 3, 200, 9)
    feather = map_coordinates(nz, [np.mod(u * 1024 / (2 * np.pi) * 1.0, 1024), np.mod(v_ * 420 + 40 * wx[...], 1024)], order=1, mode="wrap")
    feather = rg(feather)**5
    fibre = rg(fractal(n, -2.0, 40, 500, 10))**4
    dust = lane * (0.55 + 0.85 * fibre) * np.clip(0.75 + 0.45 * fractal(n, -2.4, 6, 150, 11), 0, 1.4)
    dust += feather * np.clip(arm * 1.8 + 0.15, 0, 1) * 0.55 + fibre * np.clip(wisp * 0.5, 0, 1) * 0.35
    dust += barlane * 0.8 * (0.5 + fibre)
    dust *= np.clip((Rr - 0.7) / 1.0, 0, 1) * (1 / (1 + np.exp((Rr - 12.5) / 1.2)))
    dust = np.clip(dust, 0, 1)
    save("mw", np.clip(img, 0, 8)**0.5 / 1.35 * 255, 88)          # stored as square roots: the shader squares it
    save("mwdust", dust * 255, 84)

def deep():
    """A deep field behind the cluster: far galaxies with exponential and de Vaucouleurs light, spiral arms on the larger
    ones; a few stand close behind the middle so that the lens stretches them into arcs. 1024 pixels per unit of the
    tangent of the angle; stored as square roots."""
    n, ppu = 2048, 1024
    g = np.random.default_rng(1995)
    img = np.zeros((n, n, 3), np.float32)
    knot = fractal(512, -1.6, 8, 120, 40)
    def galaxy(cx, cy, re, q, ang, col, amp, kind, arms=0, seed=0):
        s = int(min(re * 5, 160)) + 2
        i0, i1, j0, j1 = max(int(cy) - s, 0), min(int(cy) + s + 1, n), max(int(cx) - s, 0), min(int(cx) + s + 1, n)
        if i1 <= i0 or j1 <= j0:
            return
        y, x = np.mgrid[i0:i1, j0:j1].astype(np.float32)
        x, y = x + 0.5 - cx, y + 0.5 - cy
        u, v = x * np.cos(ang) + y * np.sin(ang), (-x * np.sin(ang) + y * np.cos(ang)) / q
        r = np.sqrt(u * u + v * v) + 1e-3
        if kind == 1:                                       # elliptical
            I = np.exp(-4.0 * ((r / re)**0.4 - 1)) * np.exp(-(r / (4 * re))**2) * 0.35
            c = col[None, None, :] * I[..., None]
        else:                                               # disc with a yellow middle
            I = np.exp(-1.68 * r / re)
            if arms:
                th = np.arctan2(v, u)
                w = 0.5 + 0.5 * np.cos(arms * th + 5.5 * np.log(r / re + 0.3) * (1 if seed % 2 else -1))
                k = knot[(np.mod(y * 1.0 + seed * 37, 512)).astype(int), (np.mod(x * 1.0 + seed * 91, 512)).astype(int)]
                I = I * np.clip(0.35 + 1.5 * w**2 * np.clip(0.7 + 0.5 * k, 0, 2), 0, 3)
            c = col[None, None, :] * I[..., None] + np.array([1.0, 0.72, 0.42], np.float32) * (np.exp(-(r / (0.28 * re))**2) * 0.7)[..., None]
        img[i0:i1, j0:j1] += c * amp * (np.clip(1 - (r / (re * 4.5))**4, 0, 1))[..., None]
    palette = np.array([[0.45, 0.62, 1.0], [0.75, 0.80, 1.0], [1.0, 0.86, 0.62], [1.0, 0.62, 0.38], [1.0, 0.40, 0.25]], np.float32)
    for count, lo, hi, amp in ((26000, 0.6, 1.3, 0.16), (5200, 1.3, 2.6, 0.30), (900, 2.6, 6, 0.45), (110, 6, 13, 0.55), (16, 13, 26, 0.55)):
        for k in range(count):
            col = palette[g.choice(5, p=[0.30, 0.22, 0.20, 0.20, 0.08])]
            kind = 1 if col[0] > 0.9 and col[2] < 0.5 and g.random() < 0.6 else 0
            galaxy(g.random() * n, g.random() * n, lo + (hi - lo) * g.random()**2, 0.25 + 0.75 * g.random(), g.random() * 6.283, col,
                   amp * (0.25 + g.random()**2 * 1.6), kind, arms=(2 if hi > 6 else 0), seed=k)
    # behind the middle of the lens: their light is what becomes the great arcs
    for bx, by, re, c, a in ((0.028, 0.016, 9, [0.40, 0.66, 1.0], 1.3), (-0.050, -0.030, 7, [1.0, 0.50, 0.30], 1.2),
                             (0.012, -0.070, 8, [0.60, 0.80, 1.0], 1.0), (-0.085, 0.055, 6, [1.0, 0.82, 0.55], 1.0),
                             (0.095, -0.020, 6, [0.45, 0.70, 1.0], 1.0), (-0.015, 0.110, 7, [1.0, 0.45, 0.35], 0.9)):
        galaxy(n / 2 + bx * ppu, n / 2 - by * ppu, re, 0.6, g.random() * 3, np.array(c, np.float32), a, 0, arms=2, seed=int(a * 100))
    save("deep", np.clip(img, 0, 1.6)**0.5 / 1.27 * 255, 86)

import sys
for f in sys.argv[1:] or ("milky_way", "deep"):
    globals()[f]()
