#!/usr/bin/env python3
"""SKY-227: the mountains round the lake of the night-sky shot: the true horizon seen from the Salar de Uyuni south of the
volcano Tunupa (Bolivia), computed from Terrain Tiles heights (credits in assets/planets/CREDITS.md).

  python3 -I bake-collide-lake.py TILEDIR      (downloads the tiles it needs into TILEDIR)

Writes assets/films/data/hd/collide-lake.webp: 4096 x 256, one column for each direction (north in the middle, east to
the right), rows from 9 degrees above the true horizon (top) to 0.5 below. Red: brightness of the slope under a low
light from the north-west; green: distance (square root, 0..120 km); blue: how much of the picture point is mountain.
Needs numpy and Pillow."""
import math, os, sys, urllib.request
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
Z, LAT, LON = 11, -20.02, -67.63          # the viewpoint on the salt, about 21 km south of the summit
REACH = 100e3
RE = 6371e3 / (1 - 0.13)                  # the Earth's radius, bent a little by the air


def tile_of(lat, lon):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n


def main(d):
    x0, y0 = tile_of(LAT, LON)
    size = 40075e3 * math.cos(math.radians(LAT)) / 2 ** Z          # metres along one tile
    r = int(REACH / size) + 1
    xs, ys = range(int(x0) - r, int(x0) + r + 1), range(int(y0) - r, int(y0) + r + 1)
    H = np.zeros((len(ys) * 256, len(xs) * 256), np.float32)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            f = os.path.join(d, "%d-%d-%d.png" % (Z, x, y))
            if not os.path.exists(f):
                urllib.request.urlretrieve("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png" % (Z, x, y), f)
            a = np.asarray(Image.open(f).convert("RGB"), np.float32)
            H[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    mpp = size / 256
    px, py = (x0 - xs[0]) * 256, (y0 - ys[0]) * 256
    gy, gx = np.gradient(H, mpp)
    light = np.array([-0.55, 0.55, 0.63]); light /= np.linalg.norm(light)     # east, north, up
    nl = np.sqrt(gx * gx + gy * gy + 1)
    shade = np.clip((-gx * light[0] + gy * light[1] + light[2]) / nl, 0, 1)

    def at(A, x, y):
        x = np.clip(x, 0, A.shape[1] - 1.001); y = np.clip(y, 0, A.shape[0] - 1.001)
        i, j = x.astype(int), y.astype(int); fx, fy = x - i, y - j
        return (A[j, i] * (1 - fx) * (1 - fy) + A[j, i + 1] * fx * (1 - fy) + A[j + 1, i] * (1 - fx) * fy + A[j + 1, i + 1] * fx * fy)

    W, Hh, SS = 4096, 256, 3
    top, bottom = math.radians(9.0), math.radians(-0.5)
    eye = float(at(H, np.array([px]), np.array([py]))[0]) + 6.0
    az = (np.arange(W * SS) + 0.5) / (W * SS) * 2 * math.pi - math.pi
    els = top + (bottom - top) * (np.arange(Hh * SS) + 0.5) / (Hh * SS)
    tan_el = np.tan(els)
    col = np.zeros((Hh * SS, W * SS, 3), np.float32)
    high = np.full(W * SS, -1.0)                      # highest slope seen so far in each direction
    dist = 150.0
    while dist < REACH:
        x = px + np.sin(az) * dist / mpp; y = py - np.cos(az) * dist / mpp
        h = at(H, x, y)
        slope = (h - eye - dist * dist / (2 * RE)) / dist
        higher = slope > np.maximum(high, -0.0005 if dist < 3000 else -1)
        if higher.any():
            c = np.nonzero(higher)[0]
            s = at(shade, x[c], y[c])
            for k, ci in enumerate(c):
                rows = np.nonzero((tan_el <= slope[ci]) & (tan_el > high[ci]))[0]
                if rows.size:
                    col[rows, ci] = (s[k], math.sqrt(dist / 120e3), 1.0)
            high[c] = slope[c]
        dist += max(mpp * 0.5, dist * 0.004)
    col = col.reshape(Hh, SS, W, SS, 3).mean((1, 3))
    cov = np.maximum(col[..., 2], 1e-6)
    out = np.stack([col[..., 0] / cov, col[..., 1] / cov, col[..., 2]], 2)
    os.makedirs(os.path.join(HERE, "..", "..", "assets", "films", "data", "hd"), exist_ok=True)
    f = os.path.join(HERE, "..", "..", "assets", "films", "data", "hd", "collide-lake.webp")
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, "WEBP", quality=92, method=6)
    top_el = np.degrees(np.arctan(high))
    print(f, os.path.getsize(f), "highest", top_el.max(), "at bearing", np.degrees(az[top_el.argmax()]))


if __name__ == "__main__":
    main(sys.argv[1])
