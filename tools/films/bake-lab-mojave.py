#!/usr/bin/env python3
"""SKY-227: the Mojave under the sound-barrier flight of the Lab.
  near (260 km square): colour from Copernicus Sentinel-2 L2A true-colour images (AWS open data, sentinel-cogs),
        relief from Terrain Tiles (terrarium)
  far (1400 km square): NASA Blue Marble, brought to the same tones, with Terrain Tiles relief
Writes assets/films/data/hd/lab-mojave_2k/_4k.webp, lab-mojave-h_2k.webp (R height 0..4600 m, G,B slope east/north),
lab-mojave-far_2k.webp, lab-mojave-farh_2k.webp.
Run: python bake-lab-mojave.py <path to Blue Marble day.jpg> <cache dir>   (numpy, Pillow, rasterio)
"""
import io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "films", "data", "hd")
LAT0, LON0 = 34.9, -117.75
KX, KY = 111.32 * math.cos(math.radians(LAT0)), 110.95      # km a degree
NEAR, FAR = 130.0, 700.0                                     # half sizes, km
S2 = "https://sentinel-cogs.s3.us-west-2.amazonaws.com"
CACHE = None
Image.MAX_IMAGE_PIXELS = None

def get(url, name):
    f = os.path.join(CACHE, name)
    if not os.path.exists(f):
        with urllib.request.urlopen(url, timeout=60) as r:
            b = r.read()
        open(f, "wb").write(b)
    return open(f, "rb").read()

def grid(half, n):
    lon = LON0 + ((np.arange(n) + 0.5) / n * 2 - 1) * half / KX
    lat = LAT0 - ((np.arange(n) + 0.5) / n * 2 - 1) * half / KY
    return lon, lat

# ---------------------------------------------------------------- relief
def terrain(half, n, z):
    lon, lat = grid(half, n)
    N = 2 ** z
    px = (lon + 180) / 360 * N * 256
    s = np.sin(np.radians(lat))
    py = (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * N * 256
    x0, x1, y0, y1 = int(px.min() // 256), int(px.max() // 256), int(py.min() // 256), int(py.max() // 256)
    mos = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            b = get("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png" % (z, x, y), "t%d_%d_%d.png" % (z, x, y))
            a = np.asarray(Image.open(io.BytesIO(b)).convert("RGB"), np.float32)
            mos[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return bilinear(mos, px - x0 * 256 - 0.5, py - y0 * 256 - 0.5)

def bilinear(a, xs, ys):
    xs = np.clip(xs, 0, a.shape[1] - 1.001); ys = np.clip(ys, 0, a.shape[0] - 1.001)
    i, j = xs.astype(int), ys.astype(int)
    fx, fy = (xs - i).astype(np.float32), (ys - j).astype(np.float32)
    if a.ndim == 3: fx, fy = fx[:, None], fy[:, None]
    else: fx, fy = fx[None, :], fy[:, None]
    A = a[np.ix_(j, i)]; B = a[np.ix_(j, i + 1)]; C = a[np.ix_(j + 1, i)]; D = a[np.ix_(j + 1, i + 1)]
    if a.ndim == 3:
        fx, fy = (xs - i).astype(np.float32)[None, :, None], (ys - j).astype(np.float32)[:, None, None]
    return (A * (1 - fx) + B * fx) * (1 - fy) + (C * (1 - fx) + D * fx) * fy

def relief_picture(h, half, name):
    n = h.shape[0]; dx = 2 * half * 1000 / n
    gy, gx = np.gradient(h, dx)
    rgb = np.stack([np.clip(h / 4600, 0, 1), np.clip(0.5 + gx * 0.5, 0, 1), np.clip(0.5 - gy * 0.5, 0, 1)], -1)
    Image.fromarray((rgb * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name), quality=92, method=5)

# ---------------------------------------------------------------- colour
def scenes(tile):
    """the scenes of a tile in September and October 2023, clearest and fullest first"""
    z, b, sq = tile[:2], tile[2], tile[3:]
    found = []
    for month in (9, 10):
        prefix = "sentinel-s2-l2a-cogs/%s/%s/%s/2023/%d/" % (z, b, sq, month)
        xml = get("%s/?list-type=2&prefix=%s&delimiter=/" % (S2, prefix), "l_%s_%d.xml" % (tile, month)).decode()
        for part in xml.split("<Prefix>")[1:]:
            p = part.split("</Prefix>")[0]
            sid = p.rstrip("/").split("/")[-1]
            if not sid.startswith("S2"): continue
            m = json.loads(get("%s/%s%s.json" % (S2, p, sid), sid + ".json"))["properties"]
            score = m.get("eo:cloud_cover", 100) * 3 + m.get("s2:nodata_pixel_percentage", 0)
            found.append((score, p, sid))
    return sorted(found)

def sentinel(n):
    lon, lat = grid(NEAR, n)
    dlon, dlat = lon[1] - lon[0], lat[0] - lat[1]
    dst = np.zeros((3, n, n), np.uint8)
    tf = from_origin(lon[0] - dlon / 2, lat[0] + dlat / 2, dlon, dlat)
    used = []
    for tile in ["11SKV", "11SKU", "11SKT", "11SLV", "11SLU", "11SLT", "11SMV", "11SMU", "11SMT", "11SNV", "11SNU", "11SNT", "11SPV", "11SPU", "11SPT"]:
        # later scenes only fill what the earlier ones left empty (the edges of the swath)
        for rank, s in enumerate(scenes(tile)[:4]):
            f = os.path.join(CACHE, "tci_%s_%s.npz" % (tile, s[2]))
            if not os.path.exists(f):
                with rasterio.open("/vsicurl/%s/%sTCI.tif" % (S2, s[1])) as src:
                    k = 8                                              # the 80 m overview
                    a = src.read(out_shape=(3, src.height // k, src.width // k), resampling=Resampling.average)
                    t = src.transform * src.transform.scale(src.width / a.shape[2], src.height / a.shape[1])
                    np.savez(f, a=a, t=np.array(t)[:6], crs=str(src.crs))
            d = np.load(f)
            layer = np.zeros_like(dst)
            reproject(d["a"], layer, src_transform=rasterio.Affine(*d["t"]), src_crs=str(d["crs"]), dst_transform=tf, dst_crs="EPSG:4326",
                      src_nodata=0, dst_nodata=0, resampling=Resampling.bilinear)
            inside = np.zeros((n, n), np.uint8)
            reproject(np.ones(d["a"].shape[1:], np.uint8), inside, src_transform=rasterio.Affine(*d["t"]), src_crs=str(d["crs"]), dst_transform=tf, dst_crs="EPSG:4326", resampling=Resampling.nearest)
            put = (layer.sum(0) > 0) & (dst.sum(0) == 0)
            dst[:, put] = layer[:, put]
            used.append(s[2])
            left = ((inside > 0) & (dst.sum(0) == 0)).sum() / max(1, (inside > 0).sum())
            print(tile, s[2], "%.1f" % s[0], "left %.4f" % left, flush=True)
            if left < 0.002: break
    return np.moveaxis(dst, 0, -1), used

def main():
    global CACHE
    day, CACHE = sys.argv[1], sys.argv[2]
    os.makedirs(CACHE, exist_ok=True)
    os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
    os.environ.setdefault("CURL_CA_BUNDLE", "/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else "")
    near, used = sentinel(4096)
    # far: Blue Marble
    bm = Image.open(day)
    W, H = bm.size
    lon, lat = grid(FAR, 2048)
    box = (int((lon[0] + 180) / 360 * W) - 2, int((90 - lat[0]) / 180 * H) - 2, int((lon[-1] + 180) / 360 * W) + 3, int((90 - lat[-1]) / 180 * H) + 3)
    crop = np.asarray(bm.crop(box).convert("RGB"), np.float32)
    far = bilinear(crop, (lon + 180) / 360 * W - 0.5 - box[0], (90 - lat) / 180 * H - 0.5 - box[1])
    # bring the Blue Marble to the tones of the Sentinel pictures (compare the common square, land only)
    lon_n, lat_n = grid(NEAR, 512)
    a = bilinear(crop, (lon_n + 180) / 360 * W - 0.5 - box[0], (90 - lat_n) / 180 * H - 0.5 - box[1]).reshape(-1, 3)
    b = near[::8, ::8].reshape(-1, 3).astype(np.float32)
    ok = (b.sum(1) > 30) & (a.sum(1) > 60)
    for c in range(3):
        k = b[ok, c].std() / a[ok, c].std(); k = min(max(k, 0.7), 1.5)
        land = np.clip((far[..., c] - 20) / 30, 0, 1)
        far[..., c] = far[..., c] * (1 - land) + ((far[..., c] - a[ok, c].mean()) * k + b[ok, c].mean()) * land
    far = np.clip(far, 0, 255)
    holes = near.sum(-1) == 0
    print("holes", holes.mean())
    if holes.any():
        g = bilinear(far.astype(np.float32), ((grid(NEAR, 4096)[0] - lon[0]) / (lon[-1] - lon[0])) * 2047, ((lat[0] - grid(NEAR, 4096)[1]) / (lat[0] - lat[-1])) * 2047)
        near = near.copy(); near[holes] = g[holes].astype(np.uint8)
    im = Image.fromarray(near)
    im.save(os.path.join(OUT, "lab-mojave_4k.webp"), quality=84, method=5)
    im.resize((2048, 2048), Image.LANCZOS).save(os.path.join(OUT, "lab-mojave_2k.webp"), quality=86, method=5)
    Image.fromarray(far.astype(np.uint8)).save(os.path.join(OUT, "lab-mojave-far_2k.webp"), quality=86, method=5)
    relief_picture(terrain(NEAR, 2048, 10), NEAR, "lab-mojave-h_2k.webp")
    relief_picture(np.maximum(terrain(FAR, 2048, 7), 0), FAR, "lab-mojave-farh_2k.webp")
    print("scenes", " ".join(used))

if __name__ == "__main__":
    main()
