#!/usr/bin/env python3
"""SKY-227: the lunar ground close to the walker, for the Lab's drop experiment.
Writes assets/films/data/hd/
  lab-moon-h.bin       int16 1025x1025 heights (mm) over 128 m x 128 m, row by row, each row stored as differences
  lab-moon-near_2k.webp   R,G = slope normal x,z of the same ground at 6 cm, B = relative albedo (0.5 = mean)
  lab-regolith_2k.webp    a 4 m tile that repeats: R,G = normal x,z, B = relative albedo, 2 mm a pixel
Nothing here is a measurement of one spot (no data exists at this scale): craters are drawn from the size-frequency
law of small lunar craters in equilibrium, N(>D) = 0.047 D^-2 per m^2 (Gault 1970), depths from fresh (0.2 D) to nearly
erased; the small relief is a fractal. Run: python tools/films/bake-lab-moon.py  (numpy, Pillow)
"""
import gzip, os, sys
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "films", "data", "hd")

def noise(n, cells, rng):
    """periodic value noise, n x n, `cells` cells across"""
    g = rng.random((cells, cells)).astype(np.float32) - 0.5
    x = np.arange(n) * cells / n
    i = x.astype(int); f = (x - i).astype(np.float32); f = f * f * (3 - 2 * f)
    a, b = i % cells, (i + 1) % cells
    r0 = g[a][:, a] * (1 - f) + g[a][:, b] * f
    r1 = g[b][:, a] * (1 - f) + g[b][:, b] * f
    return r0 * (1 - f[:, None]) + r1 * f[:, None]

def craters(h, alb, px, dmin, dmax, rng, c=0.047, clear=None):
    """stamp craters on a periodic height field h (metres), px metres a pixel"""
    n = h.shape[0]; area = (n * px) ** 2
    count = int(c * area * (dmin ** -2 - dmax ** -2))
    u = rng.random(count)
    D = (dmin ** -2 - u * (dmin ** -2 - dmax ** -2)) ** -0.5
    D.sort(); D = D[::-1]                      # big ones first, small ones on top
    for d in D:
        cx, cy = rng.random() * n, rng.random() * n
        if clear and np.hypot((cx - n / 2) * px, (cy - n / 2) * px) < clear + d * 0.8:
            continue
        r = d / 2 / px
        if r < 1.2: continue
        fresh = rng.random() ** 2.6            # few fresh, most nearly erased
        depth = d * (0.025 + 0.175 * fresh)
        rim = depth * (0.12 + 0.12 * fresh)
        R = int(r * 2.3) + 2
        xs = np.arange(int(cx) - R, int(cx) + R + 1); ys = np.arange(int(cy) - R, int(cy) + R + 1)
        q = np.hypot((xs[None, :] - cx), (ys[:, None] - cy)).astype(np.float32) / r
        # ragged outline, never a drawn circle
        ang = np.arctan2(ys[:, None] - cy, xs[None, :] - cx)
        p1, p2 = rng.random() * 6.28, rng.random() * 6.28
        q = q * (1 + 0.07 * np.sin(2 * ang + p1) + 0.04 * np.sin(5 * ang + p2)).astype(np.float32)
        inside = np.minimum(q, 1.0)
        prof = np.where(q < 1, (inside ** 2 - 1) * depth + rim * inside ** 6,
                        rim * np.maximum(q, 1) ** -3.5 * np.clip((2.3 - q) / 1.0, 0, 1))
        ix, iy = np.ix_(ys % n, xs % n)
        h[ix, iy] += prof.astype(np.float32)
        if fresh > 0.72:                        # young craters are brighter: less space weathering
            k = (fresh - 0.72) / 0.28
            alb[ix, iy] += (0.16 * k * np.exp(-((q - 1.05) / 0.55) ** 2) + 0.05 * k * (q < 1)).astype(np.float32)

def normals(h, px):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    dz = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    l = np.sqrt(dx * dx + dz * dz + 1)
    return -dx / l, -dz / l

def half(a):
    n = a.shape[0] // 2
    return a.reshape(n, 2, n, 2).mean((1, 3))

def save(name, nx, nz, alb):
    im = np.stack([nx * 0.5 + 0.5, nz * 0.5 + 0.5, np.clip(alb * 0.5, 0, 1)], -1)
    Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name), quality=90, method=5)

def main():
    rng = np.random.default_rng(1969)
    n, W = 4096, 128.0; px = W / n
    h = np.zeros((n, n), np.float32); alb = np.ones((n, n), np.float32)
    for cells, amp in [(4, 0.9), (9, 0.34), (21, 0.13), (50, 0.055), (120, 0.022), (300, 0.010), (700, 0.0045), (1600, 0.002)]:
        h += noise(n, cells, rng) * amp
    craters(h, alb, px, 0.14, 26.0, rng)
    for cells, amp in [(7, 0.10), (23, 0.07), (90, 0.05), (512, 0.06), (1365, 0.07)]:
        alb += noise(n, cells, rng) * amp
    nx, nz = normals(h, px)
    save("lab-moon-near_2k.webp", half(nx), half(nz), half(alb))
    # geometry: heights every 12.5 cm, smoothed to what a mesh can hold
    s = half(half(h))                                          # 1024, centres
    s = np.pad(s, ((0, 1), (0, 1)), mode="wrap")
    s = (s + np.roll(s, 1, 0) + np.roll(s, 1, 1) + np.roll(np.roll(s, 1, 0), 1, 1)) / 4
    mm = np.clip(np.round((s - s[512, 512]) * 1000), -32000, 32000).astype(np.int16)
    d = mm.copy(); d[:, 1:] = mm[:, 1:] - mm[:, :-1]
    with open(os.path.join(OUT, "lab-moon-h.bin"), "wb") as f:
        f.write(gzip.compress(d.astype("<i2").tobytes(), 9, mtime=0))
    print("near relief", float(h.min()), float(h.max()))
    # the tile: 4 m, 2 mm a pixel
    n, W = 2048, 4.0; px = W / n
    h = np.zeros((n, n), np.float32); alb = np.ones((n, n), np.float32)
    for cells, amp in [(11, 0.012), (29, 0.008), (70, 0.005), (170, 0.0034), (420, 0.0022), (1024, 0.0015)]:
        h += noise(n, cells, rng) * amp
    craters(h, alb, px, 0.012, 0.6, rng, c=0.06)
    # clods and pebbles: rounded lumps, N(>d) ~ d^-2.5
    count = 9000
    D = 0.008 * (1 - rng.random(count) * (1 - (0.008 / 0.09) ** 2.5)) ** (-1 / 2.5)
    for d in D:
        cx, cy, r = rng.random() * n, rng.random() * n, d / 2 / px
        R = int(r * 1.5) + 2
        xs = np.arange(int(cx) - R, int(cx) + R + 1); ys = np.arange(int(cy) - R, int(cy) + R + 1)
        a = rng.random() * 3.14; e = 0.6 + 0.4 * rng.random()
        ux = (xs[None, :] - cx) * np.cos(a) + (ys[:, None] - cy) * np.sin(a)
        uy = -(xs[None, :] - cx) * np.sin(a) + (ys[:, None] - cy) * np.cos(a)
        q = np.sqrt((ux / r) ** 2 + (uy / (r * e)) ** 2)
        bump = np.sqrt(np.clip(1 - q * q, 0, 1)) * d * 0.34
        ix, iy = np.ix_(ys % n, xs % n)
        h[ix, iy] = np.maximum(h[ix, iy], h[ix, iy] * 0.3 + bump.astype(np.float32))
        alb[ix, iy] += ((q < 1) * (rng.random() - 0.45) * 0.22).astype(np.float32)
    for cells, amp in [(16, 0.06), (64, 0.07), (256, 0.10), (1024, 0.20)]:
        alb += noise(n, cells, rng) * amp
    nx, nz = normals(h, px)
    save("lab-regolith_2k.webp", nx, nz, alb)

if __name__ == "__main__":
    main()
