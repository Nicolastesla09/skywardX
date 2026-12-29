#!/usr/bin/env python3
"""Cloud map of the Earth film from NOAA GMGSI (Global Mosaic of Geostationary Satellite Imagery).

    python3 -I tools/films/bake-earth-clouds.py DIR

DIR holds files of the public bucket s3://noaa-gmgsi-pds, saved as VIS_dd_hh.nc (GMGSI_VIS/2024/09/dd/hh/, days
21 to 26, every third hour) and LW_26_hh.nc (GMGSI_LW/2024/09/26/hh/). Needs numpy, h5py, pillow, scipy.
Writes assets/films/data/hd/earth-cloud_{2k,4k}.webp (grey: how much of the ground the cloud hides).

Each longitude is taken near its own local noon, so the whole globe is in daylight. The bare ground is the darkest
of six days at the same hour and is removed from the visible picture; infrared adds the high cold cloud tops.
The mosaic ends near 72 degrees: beyond 62 degrees the caps are filled with weather from middle latitudes, turned
on to the pole (invented, not observed).
"""
import sys
from pathlib import Path
import h5py
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / "assets/films/data/hd"
W, H = 4096, 2048


def read(name):
    with h5py.File(SRC / name, "r") as f:
        return np.nan_to_num(f["data"][0].astype(np.float32)), f["lat"][:, 0].copy(), f["lon"][0].copy()


_, lat, lon = read("LW_26_00.nc")
lons = (np.arange(W) + .5) / W * 360 - 180
lats = 90 - (np.arange(H) + .5) / H * 180
rows = np.interp(lats, lat[::-1], np.arange(len(lat))[::-1])
unwrapped = np.unwrap(lon, period=360)
cols = np.interp((lons - unwrapped[0]) % 360 + unwrapped[0], unwrapped, np.arange(len(lon)))
grid = np.meshgrid(rows, cols, indexing="ij")


def regrid(a):
    return map_coordinates(a, grid, order=1, mode="nearest").astype(np.float32)


vis = np.zeros((H, W), np.float32)
ir = np.zeros((H, W), np.float32)
total = np.zeros(W, np.float32)
for hour in range(0, 24, 3):
    away = np.abs((hour + lons / 15) % 24 - 12)  # hours from local noon
    weight = np.clip((2.0 - away) / 1.0, 0, 1).astype(np.float32)  # hand over in the middle of each 3 h step
    days = np.stack([read(f"VIS_{d}_{hour:02d}.nc")[0] for d in range(21, 27)])
    ground = np.where(days > 0, days, 255).min(0)
    vis += regrid(np.maximum(days[-1] - ground, 0)) * weight
    ir += regrid(read(f"LW_26_{hour:02d}.nc")[0]) * weight
    total += weight
    del days, ground
vis /= total
ir /= total
sunup = np.clip(np.cos(np.radians(lats)), .42, 1)[:, None]
vis = np.clip((vis / sunup - 9) / 125, 0, 1)
# cold tops: brighter than the warm clear sky of the same latitude
warm = gaussian_filter(np.percentile(ir, 12, axis=1), 25, mode="nearest")[:, None]
cold = np.clip((ir - warm - 28) / 95, 0, 1)
cloud = 1 - (1 - vis ** 1.05) * (1 - .8 * cold)


def noise(p, seed):
    g = np.random.default_rng(seed).random((64, 64, 64)).astype(np.float32)
    return map_coordinates(g, p, order=1, mode="grid-wrap")


# polar caps: the same sphere turned by a quarter, so the pole shows weather of the middle latitudes
la, lo = np.radians(lats)[:, None], np.radians(lons)[None, :]
x, y, z = np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la) * np.ones_like(lo)
tl = np.arcsin(np.clip(x * .85 + z * .12, -1, 1))
tn = np.arctan2(y, -z)
sample_r = (90 - np.degrees(tl)) / 180 * H - .5
sample_c = (np.degrees(tn) + 180) / 360 * W - .5
cap = map_coordinates(cloud, [np.clip(sample_r, H * .17, H * .83), sample_c], order=1, mode="grid-wrap")
cap = np.clip(cap * .8 + (noise([x * 9 + 11, y * 9, z * 9], 3) - .5) * .35 + .05, 0, 1)
fade = np.clip((np.abs(lats)[:, None] - 60 + (noise([x * 6, y * 6 + 5, z * 6], 7) - .5) * 14) / 10, 0, 1)
fade = np.where(np.abs(lats)[:, None] > 71, 1, fade).astype(np.float32)
cloud = cloud * (1 - fade) + cap * fade
cloud = .92 * np.clip(cloud, 0, 1) ** 1.6  # thin veils stay thin: the land has to read through them
img = Image.fromarray((np.clip(cloud, 0, 1) * 255 + .5).astype(np.uint8), "L")
for tag, w in (("4k", 4096), ("2k", 2048)):
    path = OUT / f"earth-cloud_{tag}.webp"
    (img if w == W else img.resize((w, w // 2), Image.LANCZOS)).save(path, "WEBP", quality=82, method=6)
    print(path.name, path.stat().st_size // 1024, "kB")
print("mean", float(cloud.mean()))
