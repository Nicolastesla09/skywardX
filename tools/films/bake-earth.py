#!/usr/bin/env python3
"""SKY-227: bakes the maps of the Earth film into assets/films/data/hd/.

  python3 -I tools/films/bake-earth.py --src DIR [today] [moon] [ages]     (needs numpy, pillow, scipy, gcc)

DIR holds: day07.jpg (NASA Blue Marble, July, 21600x10800), night.jpg (NASA Black Marble 2016), 
moon.tif (LROC colour) and ldem_16_uint.tif (LOLA heights) from NASA SVS 4720, tiles/x_y.png (Terrain Tiles, terrarium, zoom 5).

Measured: today's colour, night lights, heights and coast lines, the Moon's colour and relief.
Simulated: rivers and valleys of the past ages (water run downhill over the reconstructed heights).
The cloud map is baked by bake-earth-clouds.py (NOAA satellite mosaics).
Chosen by eye: the fine shapes added to the past coasts and mountains, the climate rules, which real landscape dresses which place.
"""
import ctypes, os, subprocess, sys, tempfile, zlib
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/films/data/hd"
ALT_MAX = 9.0  # km; heights are stored as 0.5 + 0.5 * sign(h) * sqrt(|h| / 9), fine near the sea level
args = sys.argv[1:]
SRC = Path(args[args.index("--src") + 1])
WHAT = [a for a in args if a in ("today", "moon", "ages")] or ["today", "moon", "ages"]


def save(a, name, q=84):
    Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8)).save(OUT / f"{name}.webp", "WEBP", quality=q, method=5)
    print(name, a.shape[1], a.shape[0], (OUT / f"{name}.webp").stat().st_size // 1024, "kB", flush=True)


def resize(a, w, h):
    return np.asarray(Image.fromarray(a).resize((w, h), Image.LANCZOS if a.dtype == np.uint8 else Image.BILINEAR))


def enc(h):
    return 127.5 + 127.5 * np.sign(h) * np.sqrt(np.minimum(np.abs(h) / ALT_MAX, 1.0))


# ---------------------------------------------------------------- today
def terrain():
    """heights in km, 8192 x 4096, plate carree, from the web-mercator tiles"""
    n = 32 * 256
    m = np.empty((n, n), np.float32)
    for x in range(32):
        for y in range(32):
            p = np.asarray(Image.open(SRC / "tiles" / f"{x}_{y}.png").convert("RGB"), np.float32)
            m[y * 256:(y + 1) * 256, x * 256:(x + 1) * 256] = (p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768) / 1000
    W, H = 8192, 4096
    lat = np.clip((0.5 - (np.arange(H) + 0.5) / H) * np.pi, -1.4835, 1.4835)  # tiles stop at 85 degrees
    row = np.clip((0.5 - np.log(np.tan(np.pi / 4 + lat / 2)) / (2 * np.pi)) * n - 0.5, 0, n - 1.001)
    i = row.astype(int)
    f = (row - i)[:, None].astype(np.float32)
    return m[i] * (1 - f) + m[i + 1] * f


def today():
    day = np.asarray(Image.open(SRC / "day07.jpg").convert("RGB"))
    d8 = resize(day, 8192, 4096)
    for w, q in ((8192, 90), (4096, 90), (2048, 88)):
        save((d8 if w == 8192 else resize(d8, w, w // 2)).astype(np.float32), f"earth-day_{w // 1024}k", q)
    # a sharper piece of the ground that the last shot flies over
    sx = day.shape[1] / 360
    crop = day[int((90 - 62) * sx):int((90 - 20) * sx), int((180 - 20) * sx):int((180 + 50) * sx)]
    save(resize(crop, 2800, 1680).astype(np.float32), "earth-day-near_4k", 88)
    save(resize(crop, 1400, 840).astype(np.float32), "earth-day-near_2k", 88)
    del day, crop

    h = terrain()
    c = d8.astype(np.float32)
    lat = (0.5 - (np.arange(4096) + 0.5) / 4096) * 180
    blue = (c[..., 2] > c[..., 0] * 1.25 + 6) & (c[..., 2] >= c[..., 1] * 0.95) & (c.sum(-1) < 330)
    water = (blue & (h < 0.02)) | (h < -0.12) & (c.sum(-1) < 300) | (blue & (c.sum(-1) < 110))
    water = ndimage.binary_opening(water, iterations=1)
    water &= ~((np.abs(lat)[:, None] > 55) & (c.sum(-1) > 330))  # sea ice and shelf ice stand above the water
    alt = np.where(water, np.minimum(h, -0.012), np.maximum(h, 0.012)).astype(np.float32)
    for w, q in ((8192, 90), (4096, 92), (2048, 92)):
        a = alt if w == 8192 else resize(alt, w, w // 2)
        save(enc(a), f"earth-height_{w // 1024}k", q)

    night = np.asarray(Image.open(SRC / "night.jpg").convert("RGB"))

    def lights(a):  # the map paints the dark land blue; only the lights are kept
        r, b = a[..., 0].astype(np.float32), a[..., 2].astype(np.float32)
        l = np.maximum((r - 0.50 * b) / 0.62 - 7.0, 0)
        return np.minimum(l * 1.12, 255)

    sx = night.shape[1] / 360
    crop = night[int((90 - 62) * sx):int((90 - 20) * sx), int((180 - 20) * sx):int((180 + 50) * sx)]
    near = lights(crop).astype(np.uint8)
    save(near.astype(np.float32), "earth-night-near_4k", 90)
    save(resize(near, 1312, 788).astype(np.float32), "earth-night-near_2k", 90)
    n8 = lights(resize(night, 8192, 4096)).astype(np.uint8)
    for w, q in ((8192, 90), (4096, 90), (2048, 90)):
        save((n8 if w == 8192 else resize(n8, w, w // 2)).astype(np.float32), f"earth-night_{w // 1024}k", q)


# ---------------------------------------------------------------- the Moon
def moon():
    import tifffile
    c = tifffile.imread(SRC / "moon.tif")
    c = (c / 257.0 if c.dtype == np.uint16 else c).astype(np.uint8)[..., :3]
    for w, q in ((4096, 86), (2048, 86)):
        save(resize(c, w, w // 2).astype(np.float32), f"moon-color_{w // 1024}k", q)
    h = tifffile.imread(SRC / "ldem_16_uint.tif").astype(np.float32) * 0.0005 - 10.0  # km about the mean radius
    for w, q in ((4096, 90), (2048, 90)):
        save(np.clip((resize(h, w, w // 2) + 10.0) / 20.0, 0, 1) * 255, f"moon-height_{w // 1024}k", q)


# ---------------------------------------------------------------- the past ages
def kernels():
    so = Path(tempfile.gettempdir()) / "bake-earth-kernels.so"
    subprocess.run(["gcc", "-O3", "-ffast-math", "-shared", "-fPIC", str(Path(__file__).with_name("bake-earth-kernels.c")), "-o", str(so), "-lm"], check=True)
    k = ctypes.CDLL(str(so))
    F = np.ctypeslib.ndpointer(np.float32, flags="C_CONTIGUOUS")
    k.fbm.argtypes = [F, ctypes.c_long, ctypes.c_int, ctypes.c_float, ctypes.c_float, ctypes.c_int, F]
    k.flow.argtypes = [F, F, ctypes.c_int, ctypes.c_int, ctypes.c_float, F]
    k.seed_noise(20261229)
    return k


W, H = 4096, 2048


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sample(a, la, lo):
    """bilinear reading of a plate-carree grid (row 0 = north) at latitudes and longitudes in radians"""
    h, w = a.shape[:2]
    y = (0.5 - la / np.pi) * h - 0.5
    x = (lo / (2 * np.pi) + 0.5) * w - 0.5
    return ndimage.map_coordinates(a, [np.clip(y, 0, h - 1), x], order=1, mode="grid-wrap").astype(np.float32)


# boxes of the Blue Marble (west, east, south, north): real ground to dress the old land with
MATERIALS = {
    "rain": (-72, -58, -9, -1), "forest": (22, 36, 49, 57), "taiga": (86, 110, 57, 64), "scrub": (16, 30, 9, 13.5),
    "steppe": (60, 76, 45, 50), "tundra": (-112, -92, 63, 68), "sand": (6, 24, 19, 27), "reddes": (123, 139, -29, -21),
    "drymnt": (80, 94, 31, 36), "rock": (52, 62, 29, 35), "andes": (-69.5, -66, -26, -17), "ice": (-48, -34, 69, 76),
}


def materials():
    day = np.asarray(Image.open(SRC / "day07.jpg").convert("RGB"))
    s = day.shape[1] / 360
    out = {}
    for k, (w, e, so, no) in MATERIALS.items():
        c = day[int((90 - no) * s):int((90 - so) * s), int((180 + w) * s):int((180 + e) * s)]
        c = resize(c, int((e - w) * 26), int((no - so) * 26)).astype(np.float32)  # a little under true size, so that it has texture from orbit
        out[k] = c
    return out


def dress(c, u, v, seed):
    """a real crop laid over the whole world: three shifted copies taken over from each other, keeping its contrast"""
    h, w, _ = c.shape
    mean = c.reshape(-1, 3).mean(0)
    n = 90.0  # size of a patch in output pixels
    a, b = u / n, v / n
    sk = a - b * 0.57735
    tk = b * 1.15470
    i, j = np.floor(sk).astype(np.int32), np.floor(tk).astype(np.int32)
    fs, ft = sk - i, tk - j
    upper = fs + ft > 1
    verts = [(np.where(upper, i + 1, i), np.where(upper, j + 1, j), np.where(upper, fs + ft - 1, 1 - fs - ft)),
             (np.where(upper, i, i + 1), np.where(upper, j + 1, j), np.where(upper, 1 - fs, fs)),
             (np.where(upper, i + 1, i), np.where(upper, j, j + 1), np.where(upper, 1 - ft, ft))]
    acc = np.zeros(u.shape + (3,), np.float32)
    nw = np.zeros(u.shape, np.float32)
    for vi, vj, wt in verts:
        r = (vi.astype(np.int64) * 73856093 ^ vj.astype(np.int64) * 19349663 ^ seed * 83492791) & 0x7FFFFFFF
        x = u + (r % 9973)
        y = v + (r // 9973 % 9973)
        x = np.abs((x % (2 * w - 2)) - (w - 1)).astype(np.int32)  # mirrored, so the crop has no edges
        y = np.abs((y % (2 * h - 2)) - (h - 1)).astype(np.int32)
        wt = np.maximum(wt, 0).astype(np.float32) ** 2
        acc += (c[y, x] - mean) * wt[..., None]
        nw += wt * wt
    return mean + acc / np.sqrt(nw + 1e-9)[..., None]


def paleo_heights(age):
    """1440 x 720, km, from the data the app already ships (PALEOMAP, Scotese & Wright 2018)"""
    raw = zlib.decompress((ROOT / f"assets/explore/data/earth{age}_h.bin").read_bytes())
    b = np.frombuffer(raw, np.uint8)
    n = b.size // 2
    d = (b[:n].astype(np.uint16) | (b[n:].astype(np.uint16) << 8)).astype(np.int16).reshape(720, 1440)
    return (np.cumsum(d, axis=1, dtype=np.int16)).astype(np.float32) / 1000


def ages():
    k = kernels()
    mats = materials()
    lat1 = ((0.5 - (np.arange(H) + 0.5) / H) * np.pi).astype(np.float32)
    lon1 = (((np.arange(W) + 0.5) / W - 0.5) * 2 * np.pi).astype(np.float32)
    lo, la = np.meshgrid(lon1, lat1)
    cl = np.cos(la)
    xyz = np.stack([cl * np.sin(lo), np.sin(la), cl * np.cos(lo)], -1).astype(np.float32)
    flat = np.ascontiguousarray(xyz.reshape(-1, 3))

    def fbm(octs, freq, gain=0.55, ridged=0, shift=0.0):
        out = np.empty(W * H, np.float32)
        k.fbm(np.ascontiguousarray(flat + shift), W * H, octs, freq, gain, ridged, out)
        return out.reshape(H, W)

    wx, wy = fbm(6, 7.0, 0.6, shift=1.3), fbm(6, 7.0, 0.6, shift=4.1)
    ridge = fbm(6, 14.0, 0.55, 1, shift=2.2)
    fine = fbm(5, 40.0, 0.6, shift=7.7)
    mid = fbm(5, 4.0, 0.55, shift=9.1)
    wet_n = fbm(5, 3.0, 0.6, shift=5.5)
    # rivers are worked out on a coarser grid and read back
    names = [(a, "m0" if a == "m0" else "m1" if a == "m1" else str(a)) for a in ("m0", "m1", 540, 300, 250, 150, 100, 66, 50)]
    only = os.environ.get("AGES")
    for age, name in names:
        if only and name not in only.split(","):
            continue
        # fine, bent coast lines: the old maps are read at places pushed aside by noise
        pla = la + wy * 0.045
        plo = lo + wx * 0.045 / np.maximum(cl, 0.3)
        if age == "m0":
            h = mid * 2.4 + wx * 0.8 - 0.95
            h = np.where(h > 0, h * 2.6, np.maximum(-5.5, h * 7))
        elif age == "m1":
            big = np.exp(-((xyz[..., 0] - 0.35) ** 2 + (xyz[..., 1] + 0.1) ** 2 + (xyz[..., 2] - 0.92) ** 2) * 1.5) * 1.5 - 0.62
            v = mid * 1.6 + wx * 0.5 + big
            h = np.where(v > 0, v * 2.0, np.maximum(-5.5, v * 9))
        else:
            h = sample(paleo_heights(age), pla, plo)
        h = h.astype(np.float32)
        land0 = smooth(-0.15, 0.25, h)
        high = smooth(0.35, 2.2, h)
        h = h + (ridge - 0.33) * (0.25 * land0 + 2.0 * high) + fine * (0.07 + 0.25 * high) * smooth(-1.0, 0.0, h)
        h = h.astype(np.float32)

        # climate
        s = np.abs(np.sin(la))
        warm = {"m0": 4, "m1": 0, 540: 3, 300: -5, 250: 6, 150: 4, 100: 7, 66: 4, 50: 6}[age]
        temp = 27 + warm - (45 - max(warm, 0) * 1.6) * s ** 2.1 - 5.5 * np.maximum(h, 0) + mid * 9 + wx * 5
        sea = h <= 0
        inland = ndimage.distance_transform_edt(~sea[::4, ::4]).astype(np.float32) * (4 * 40000 / W)  # km, roughly
        inland = ndimage.zoom(inland, 4, order=1)
        band = np.exp(-(s / 0.20) ** 2) + 0.85 * np.exp(-((s - 0.80) / 0.24) ** 2) + 0.18
        wet = band * (0.45 + 0.75 * np.exp(-inland / 1300)) + wet_n * 1.1 + wx * 0.35 - 0.35 * smooth(2.0, 4.0, h) - (0.14 if age == 250 else 0) + (0.07 if age in (300, 100, 50) else 0)

        # rivers: rain run downhill, then valleys cut where much water runs
        zs = h[::2, ::2].copy()
        rain = (np.clip(wet[::2, ::2], 0.03, 1.5) * np.cos(la[::2, ::2])).astype(np.float32)
        area = np.empty_like(zs)
        for it in range(3):
            z = np.ascontiguousarray(zs)
            k.flow(z, np.ascontiguousarray(rain), W // 2, H // 2, 0.0, area)
            cut = 0.10 * smooth(1.2, 3.2, np.log10(area + 1)) * smooth(0.0, 0.5, zs)
            zs = np.where(zs > 0, np.maximum(zs - cut, 0.006), zs).astype(np.float32)
            zs = np.where(zs > 0, zs * 0.86 + ndimage.uniform_filter(zs, 3) * 0.14, zs).astype(np.float32)
        carve = ndimage.zoom(zs - h[::2, ::2], 2, order=1)
        h = np.where(h > 0, np.maximum(h + carve, 0.008), h).astype(np.float32)
        river = ndimage.zoom(smooth(1.9, 3.3, np.log10(area + 1)), 2, order=1).astype(np.float32) * (h > 0)

        # which ground lies where
        green = age not in ("m0", "m1", 540)  # no plants on land before about 470 million years ago
        grass = False  # grasslands spread after the latest of these ages
        u = (lo * cl) * (W / (2 * np.pi)) + wy * 30
        v = la * (H / np.pi) + wx * 30
        cache = {}

        def M(n):
            if n not in cache:
                cache[n] = dress(mats[n], u, v, list(mats).index(n) + 3)
            return cache[n]

        def over(col, n, weight, tint=None):
            m = M(n)
            if tint is not None:
                m = m * np.array(tint, np.float32)
            weight = np.clip(weight, 0, 1)[..., None]
            return col * (1 - weight) + m * weight

        dryness = 1 - smooth(0.28, 0.85, wet)
        if green:
            col = M("forest").copy()
            col = over(col, "taiga", smooth(13, 6, temp))
            col = over(col, "rain", smooth(17, 24, temp) * smooth(0.6, 0.95, wet))
            col = over(col, "scrub", smooth(0.95, 0.6, wet) * smooth(12, 20, temp), None if grass else (0.86, 0.92, 0.85))
            col = over(col, "steppe", smooth(0.8, 0.5, wet) * smooth(20, 12, temp), None if grass else (0.95, 0.9, 0.82))
            col = over(col, "sand", smooth(0.58, 0.30, wet))
            col = over(col, "reddes", smooth(0.52, 0.28, wet) * smooth(-0.1, 0.25, wx + mid * 0.5))
            col = over(col, "tundra", smooth(3, -3, temp))
        else:
            # bare: broken rock and dust only, greyer and browner than any desert of today
            col = M("rock") * np.array((0.78, 0.74, 0.72), np.float32)
            col = over(col, "drymnt", smooth(-0.1, 0.2, wx), (0.74, 0.70, 0.68))
            col = over(col, "reddes", smooth(0.0, 0.3, mid) * (0.35 if age == "m0" else 0.75), (0.80, 0.78, 0.80))
            col = over(col, "sand", smooth(0.5, 0.2, wet) * 0.8, (0.88, 0.82, 0.78))
            grey = col @ np.array((0.3, 0.55, 0.15), np.float32)
            col = col * 0.78 + grey[..., None] * 0.22
            if age in ("m0", "m1"):
                col = col * np.array((0.72, 0.68, 0.68), np.float32)  # dark young basalt
        col = over(col, "drymnt", smooth(1.6, 3.2, h) * (0.5 + 0.5 * dryness))
        col = over(col, "andes", smooth(3.0, 4.4, h) * 0.8)
        cold = age not in (150, 100, 66, 50)
        ice = smooth(-7, -12, temp) if cold else smooth(-13, -18, temp)
        if age == 540 or age in ("m0",):
            ice = ice * 0.3
        col = over(col, "ice", np.maximum(ice, smooth(4.8, 6.0, h) * smooth(5, -5, temp)))
        # valleys and rivers
        r = np.clip(river * 1.1, 0, 1)[..., None]
        floor = np.array((34, 52, 36) if green else (78, 70, 66), np.float32)
        oasis = np.array((62, 78, 40) if green else (150, 132, 112), np.float32)
        dr = dryness[..., None]
        col = col * (1 - r * 0.65) + (floor * (1 - dr) + oasis * dr) * r * 0.65
        col = col * (1 + fine * 0.22 + wx * 0.10)[..., None]
        col8 = np.clip(col + 0.5, 0, 255).astype(np.uint8)
        del col, cache
        save(col8.astype(np.float32), f"earth-age-{name}_4k", 90)
        save(resize(col8, W // 2, H // 2).astype(np.float32), f"earth-age-{name}_2k", 90)
        save(enc(h), f"earth-alt-{name}_4k", 86)
        save(enc(resize(h, W // 2, H // 2)), f"earth-alt-{name}_2k", 90)


OUT.mkdir(parents=True, exist_ok=True)
for w in WHAT:
    {"today": today, "moon": moon, "ages": ages}[w]()
