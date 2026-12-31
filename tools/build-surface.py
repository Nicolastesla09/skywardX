#!/usr/bin/env python3
"""SKY-240. Tiles of real ground for low orbit: assets/surface/<world>/<level>-<x>-<y>.bin and index.json.

    python3 tools/build-surface.py <world> --dir <scratch folder outside git> [--keep]
    (needs numpy, Pillow, tifffile, imagecodecs; worlds: moon mars earth mercury pluto, and the small ones)

Level L is 2^(L+1) x 2^L equirectangular tiles, x = 0 at 180 W, y = 0 at the north pole. Levels 0-3 cover the whole
world; finer levels only a band along the great circle of the orbit, as wide as the view needs. A source is read by
byte range and reduced by area averaging; it is never enlarged past its own resolution.

One file per tile: "SKT1", u8 flags, u8 0, u16 colour px (0: take the parent's), u16 height posts per side,
f32 lowest height m, f32 step m, u32 colour bytes, u32 height bytes; then the colour (WebP, with a one pixel gutter)
and the heights, one post beyond each side of the tile included (deflate-raw of zigzagged second differences, low
bytes first, then high bytes).
"""
import argparse, io, json, math, os, struct, sys, time, urllib.request, zlib
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
USGS = "https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/"
NASA = "https://assets.science.nasa.gov/content/dam/science/"
TERRARIUM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"


def get(url, start=None, end=None, tries=6):
    for k in range(tries):
        try:
            req = urllib.request.Request(url)
            if start is not None:
                req.add_header("Range", "bytes=%d-%d" % (start, end - 1))
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            if start is not None and len(data) != end - start:
                raise IOError("short answer")
            return data
        except Exception as e:
            if k == tries - 1:
                raise
            print("  again:", url.split("/")[-1], e, file=sys.stderr)
            time.sleep(2 ** k)


def download(url, path):
    if not os.path.exists(path):
        print("fetch", url)
        req = urllib.request.urlopen(url, timeout=300)
        with open(path + ".part", "wb") as f:
            while True:
                b = req.read(1 << 22)
                if not b:
                    break
                f.write(b)
        os.rename(path + ".part", path)
    return path


class Strips:
    """A striped, uncompressed GeoTIFF on a server, read row by row by byte range."""

    def __init__(self, url):
        import tifffile

        class Head(io.RawIOBase):
            def __init__(s):
                s.at = 0
                s.size = int(urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60).headers["Content-Length"])
                s.blocks = {}

            def seekable(s):
                return True

            def readable(s):
                return True

            def seek(s, pos, whence=0):
                s.at = pos if whence == 0 else s.at + pos if whence == 1 else s.size + pos
                return s.at

            def tell(s):
                return s.at

            def read(s, n=-1):
                n = s.size - s.at if n < 0 else min(n, s.size - s.at)
                out = b""
                while len(out) < n:
                    i = s.at // (1 << 20)
                    if i not in s.blocks:
                        s.blocks[i] = get(url, i << 20, min(s.size, (i + 1) << 20))
                    part = s.blocks[i][s.at - (i << 20):][:n - len(out)]
                    out += part
                    s.at += len(part)
                return out

        head = Head()
        head.name = url.split("/")[-1]
        with tifffile.TiffFile(head) as t:
            p = t.pages[0]
            assert p.compression == 1 and not p.is_tiled and p.rowsperstrip == 1, "unexpected layout of " + url
            shape, self.dtype = p.shape, p.dtype.newbyteorder(t.byteorder)
            self.bands = shape[0] if len(shape) == 3 and p.planarconfig == 2 else 1
            self.h, self.w = shape[-2:]
            offsets = np.array(p.dataoffsets, np.int64)
            self.geo = p.geotiff_tags or {}
        self.url, self.offsets = url, offsets
        self.stride = self.w * self.dtype.itemsize
        assert len(offsets) == self.h * self.bands and np.all(np.diff(offsets) == self.stride), "rows not in one run"

    def rows(self, r0, r1, band=0):
        a = int(self.offsets[band * self.h + r0])
        data = get(self.url, a, a + (r1 - r0) * self.stride)
        return np.frombuffer(data, self.dtype).reshape(r1 - r0, self.w)


def memmap(path, dtype, shape):
    return np.lib.format.open_memmap(path, "w+", dtype, shape)


def area(a, box, size):
    """Area average of a float array to size (w, h); box is in source pixels."""
    return np.array(Image.fromarray(a, "F").resize(size, Image.BOX, box=box), np.float32)


def reduce_strips(src, out, band=0, nodata=None, shift=0, rows=None, scale=1.0, mask=None, chunk=128):
    """Fills out (H, W) by area averaging the source; `shift` columns of the output turn a map centred 180 to centred 0."""
    from concurrent.futures import ThreadPoolExecutor
    H, W = out.shape
    fy = src.h / H
    spans = [(y0, min(H, y0 + chunk)) for y0 in range(0, H, chunk)]
    spans = [(y0, y1) for y0, y1 in spans if rows is None or (y1 > rows[0] and y0 < rows[1])]

    def fetch(span):
        r0, r1 = int(span[0] * fy), min(src.h, int(math.ceil(span[1] * fy)))
        return src.rows(r0, r1, band)

    # several ranges at once: one connection alone is far slower than the line
    pool = ThreadPoolExecutor(6)
    ahead = {}
    for i, (y0, y1) in enumerate(spans):
        for k in range(i, min(len(spans), i + 6)):
            if k not in ahead:
                ahead[k] = pool.submit(fetch, spans[k])
        a = y0 * fy
        b = y1 * fy
        r0 = int(a)
        raw = ahead.pop(i).result()
        v = raw.astype(np.float32)
        box = (0, a - r0, src.w, b - r0)
        if nodata is not None:
            good = (raw != nodata).astype(np.float32)
            v *= good
            v = area(v, box, (W, y1 - y0))
            g = area(good, box, (W, y1 - y0))
            v = np.where(g > .2, v / np.maximum(g, .2), 0)
            if mask is not None:
                mask[y0:y1] = np.roll((g * 255 + .5).astype(np.uint8), shift, 1)
        else:
            v = area(v, box, (W, y1 - y0))
        v *= scale
        if out.dtype == np.uint8:
            v = np.clip(v + .5, 0, 255)
        elif out.dtype == np.int16:
            v = np.clip(np.rint(v), -32767, 32767)
        out[y0:y1] = np.roll(v.astype(out.dtype), shift, 1)
        if i % 16 == 0:
            print("  %s %d/%d" % (src.url.split("/")[-1][:40], y1, H), flush=True)


def halve(src, out, chunk=512):
    H, W = out.shape[:2]
    for y0 in range(0, H, chunk):
        y1 = min(H, y0 + chunk)
        a = src[2 * y0:2 * y1].astype(np.float32)
        v = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) * .25
        out[y0:y1] = np.rint(v).astype(out.dtype) if out.dtype.kind in "iu" else v


def resample(src, out, chunk=512):
    """Area average between two local rasters of any sizes."""
    H, W = out.shape[:2]
    h, w = src.shape[:2]
    if (h, w) == (2 * H, 2 * W):
        return halve(src, out, chunk)
    for y0 in range(0, H, chunk):
        y1 = min(H, y0 + chunk)
        a, b = y0 * h / H, y1 * h / H
        r0, r1 = int(a), min(h, int(math.ceil(b)))
        part = src[r0:r1].astype(np.float32)
        planes = [part] if part.ndim == 2 else [part[..., i] for i in range(part.shape[2])]
        got = [area(np.ascontiguousarray(p), (0, a - r0, w, b - r0), (W, y1 - y0)) for p in planes]
        v = got[0] if part.ndim == 2 else np.stack(got, -1)
        if out.dtype.kind in "iu":
            v = np.rint(v)
        out[y0:y1] = v.astype(out.dtype)


# ------------------------------------------------------------------ the worlds ------------------------------------
def vec(lat, lon):
    a, o = math.radians(lat), math.radians(lon)
    return np.array([math.cos(a) * math.cos(o), math.cos(a) * math.sin(o), math.sin(a)])


def L(c, n, step, band=None):
    return {"c": c, "n": n, "step": step, "band": band}


COARSE = [L(512, 129, 12), L(512, 129, 10), L(512, 129, 8), L(512, 129, 6)]
WORLDS = {
    # track: two places the great circle of the orbit passes through (lat, east lon); the same numbers in orbit.mjs
    "moon": {"radius": 1737.4, "track": [[-43.3, -11.4], [9.6, -20.1]], "q": 72,
             "levels": COARSE + [L(512, 257, 6, 5), L(384, 257, 5, 2), L(0, 257, 5, .5)]},
    "mars": {"radius": 3389.5, "track": [[18.65, -133.8], [-8, -70]], "q": 56,
             "levels": COARSE + [L(512, 257, 8, 5), L(512, 257, 8, 1)]},
    "earth": {"radius": 6371.0, "track": [[45.9, 7.0], [28.0, 86.9]], "sea": True, "q": 68,
              "levels": COARSE + [L(512, 257, 9, 5), L(512, 257, 8, 2)]},
    "mercury": {"radius": 2439.7, "track": [[31.5, 162.7], [27.6, 57.6]], "q": 44,
                "levels": COARSE + [L(512, 257, 8, 5), L(352, 257, 6, 1)]},
    "pluto": {"radius": 1188.3, "track": [[22, 178], [-4, 105]], "q": 56,
              "levels": COARSE + [L(512, 257, 5, 6), L(384, 257, 4, 1)]},
}


# The other moons and Ceres: the whole world at three levels (4096 px round the equator at most), no finer band.
# map: (file, central longitude, tint); dem: (file, central longitude, metres per unit)
MOONS = {
    "io": (1821.6, ("Io_Galileo_SSI_Global_Mosaic_ClrMerge_1km.tif", 0, None), None),
    "europa": (1560.8, ("Europa_Voyager_GalileoSSI_global_mosaic_500m.tif", 180, (1.04, 1.0, .93)), None),
    "ganymede": (2634.1, ("Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif", 180, None), None),
    "callisto": (2410.3, ("Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif", 180, (1.02, .99, .94)), None),
    "titan": (2574.7, ("Titan_ISS_P19658_Mosaic_Global_4km.tif", 180, (1.05, .74, .38)), None),
    "enceladus": (252.1, ("Enceladus/Cassini/Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif", 180, (1.5, 1.5, 1.52)),
                  ("Enceladus/enceladus_cassini_iss_shapemodel_bland_2019/enceladus_2019pm_radius.tif", 180, 1.0)),
    "triton": (1353.4, ("Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif", 0, None), None),
    "charon": (606.0, ("Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif", 0, None),
               ("Charon_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif", 0, 1.0)),
    "ceres": (469.7, ("Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif", 180, None),
              ("Ceres_Dawn_FC_HAMO_DTM_DLR_Global_60ppd_Oct2016.tif", 180, 1.0)),
}
for _name, (_radius, _map, _dem) in MOONS.items():
    _c = 256 if _name == "titan" else 512
    WORLDS[_name] = {"radius": _radius, "track": [[0, 0], [30, 90]], "q": 52,
                     "levels": [L(_c, 129, 12), L(_c, 129, 10), L(_c, 65 if _name == "enceladus" else 129, 8)]}
    if _name == "charon":                        # its pictures and heights (300 m) bear one level more
        WORLDS[_name]["levels"].append(L(512, 129, 6))


def small(name):
    def make(world, work, raw):
        import tifffile
        _, (file, centre, tint), dem = MOONS[name]
        hw = {l: height_width(world, l) for l in range(len(world["levels"]))}
        top = max(hw.values())
        if not dem:
            h = memmap(os.path.join(work, "h-finest.npy"), np.int16, (top // 2, top))
        elif name == "enceladus":                 # a small floating point grid: read whole
            a = tifffile.imread(download(USGS + dem[0], os.path.join(raw, name + "-dem.tif")))
            a = np.roll(np.where(a > -1e30, a, 0).astype(np.float32), a.shape[1] // 2, 1)
            h = memmap(os.path.join(work, "h-finest.npy"), np.int16, (top // 2, top))
            resample(a, h)
        else:
            h = heights_usgs(world, work, dem[0], scale=dem[2], centre=dem[1])
        W = colour_width(world, len(world["levels"]) - 1)
        finest = memmap(os.path.join(work, "c-finest.npy"), np.uint8, (W // 2, W, 3))
        if name == "titan":
            a = tifffile.imread(download(USGS + file, os.path.join(raw, name + ".tif")))
            a = np.roll(a, a.shape[1] // 2, 1) if centre == 180 else a
            resample(a, finest[..., 0])
            finest[..., 1] = finest[..., 2] = finest[..., 0]
        else:
            src = Strips(USGS + file)
            for b in range(3):
                if b < src.bands:
                    reduce_strips(src, finest[..., b], band=b, shift=W // 2 if centre == 180 else 0, chunk=256)
                else:
                    finest[..., b] = finest[..., 0]
        if tint:
            for y in range(0, W // 2, 512):
                v = finest[y:y + 512] * np.array(tint, np.float32)
                if name == "titan":                 # what an eye sees is haze: the surface shows only faintly
                    v = np.where(v > 0, np.array((150, 105, 52), np.float32) * .8 + v * .2, 0)
                finest[y:y + 512] = np.clip(v + .5, 0, 255)
        # the far view of the body is drawn from a small picture kept with the app
        if name != "charon":                      # the app has its own picture of Charon
            Image.fromarray(np.asarray(finest)).resize((1024, 512), Image.BOX).save(
                os.path.join(ROOT, "assets/planets", name + "_1k.webp"), "WEBP", quality=78, method=6)
        return h, finest
    return make


def normal(track):
    n = np.cross(vec(*track[0]), vec(*track[1]))
    return n / np.linalg.norm(n)


def wanted(world, level):
    """(x, y) of the tiles of a level: all of them, or those within `band` degrees of the orbit's great circle."""
    nx, ny = 2 << level, 1 << level
    spec = world["levels"][level]
    if spec["band"] is None:
        return [(x, y) for y in range(ny) for x in range(nx)]
    n, size, out = normal(world["track"]), 180 / ny, []
    for y in range(ny):
        for x in range(nx):
            far = 90
            for i in range(5):
                for j in range(5):
                    p = vec(90 - (y + i / 4) * size, -180 + (x + j / 4) * size)
                    far = min(far, abs(math.degrees(math.asin(max(-1, min(1, float(p @ n)))))))
            if far <= spec["band"]:
                out.append((x, y))
    # all four children of a parent or none, so that a tile can always give way to finer ones
    up = sorted({(x >> 1, y >> 1) for x, y in out})
    return [(2 * x + i, 2 * y + j) for x, y in up for j in (0, 1) for i in (0, 1)]


# ------------------------------------------------------------------ sources -> rasters per level ------------------
def height_width(world, level):
    return (2 << level) * (world["levels"][level]["n"] - 1)


def colour_width(world, level):
    return (2 << level) * world["levels"][level]["c"]


def cascade(world, work, kind, finest, dtype, depth=()):
    """From the finest raster, those of every coarser level."""
    out = {}
    levels = range(len(world["levels"]))
    width = {l: (height_width if kind == "h" else colour_width)(world, l) for l in levels}
    prev = finest
    for l in sorted(levels, key=lambda l: -width[l]):
        if not width[l]:
            continue
        if width[l] == prev.shape[1]:
            out[l] = prev
            continue
        same = next((out[k] for k in out if width[k] == width[l]), None)
        if same is None:
            same = memmap(os.path.join(work, "%s%d.npy" % (kind, l)), dtype, (width[l] // 2, width[l]) + depth)
            resample(prev, same)
        out[l] = same
        prev = same
    return out


def band_rows(world, H, level):
    """Rows of a raster of height H that a band level touches (the rest need not be read)."""
    ys = [y for _, y in wanted(world, level)]
    ny = 1 << level
    return (max(0, min(ys) * H // ny - 2), min(H, (max(ys) + 1) * H // ny + 2))


def heights_usgs(world, work, name, scale=1.0, centre=0, nodata=-32768):
    finest = max(height_width(world, l) for l in range(len(world["levels"])))
    src = Strips(USGS + name)
    W = min(finest, src.w)
    path = os.path.join(work, "h-finest.npy")
    if os.path.exists(path + ".ok"):                 # read before, in a run that stopped later
        return np.load(path, mmap_mode="r")
    out = memmap(path, np.int16, (W // 2, W))
    reduce_strips(src, out, nodata=nodata, scale=scale, shift=W // 2 if centre == 180 else 0,
                  chunk=max(16, int(4e8 / (src.w * src.h / (W // 2) * 8))))
    out.flush()
    open(path + ".ok", "w").close()
    return out


def cascade_colour(world, work, finest):
    return cascade(world, work, "c", finest, np.uint8, finest.shape[2:])


def sharpen_moon(work, finest):
    """Between 60 S and 60 N the merged LOLA and Kaguya heights (SLDEM2015, 59 m) replace LOLA's, which near the
    equator are mostly filled in between the laser's tracks; over the last degree the two are blended."""
    path = os.path.join(work, "h-merged.npy")
    if os.path.exists(path + ".ok"):
        return np.load(path, mmap_mode="r")
    H, W = finest.shape
    out = memmap(path, np.int16, (H, W))
    for y in range(0, H, 512):
        out[y:y + 512] = finest[y:y + 512]
    src = Strips(USGS + "LolaKaguya_Topo/Lunar_LRO_LOLAKaguya_DEMmerge_60N60S_512ppd.tif")
    top = H // 6                                   # the raster row of 60 N; 60 S is as far from the bottom
    half = os.path.join(work, "h-sldem.npy")
    if os.path.exists(half + ".ok"):
        part = np.load(half, mmap_mode="r")
    else:
        part = memmap(half, np.int16, (H - 2 * top, W))
        reduce_strips(src, part, nodata=-32768, scale=.5, chunk=128)
        part.flush()
        open(half + ".ok", "w").close()
    lat = 90 - (np.arange(top, H - top) + .5) / H * 180
    keep = np.clip((59.9 - np.abs(lat)) / 1.0, 0, 1).astype(np.float32)[:, None]
    for y in range(0, H - 2 * top, 512):
        k = keep[y:y + 512]
        base = out[top + y:top + y + len(k)].astype(np.float32)
        got = part[y:y + 512].astype(np.float32)
        out[top + y:top + y + len(k)] = np.rint(base + (got - base) * k).astype(np.int16)
    out.flush()
    open(path + ".ok", "w").close()
    return out


def moon(world, work, raw):
    import tifffile
    h = heights_usgs(world, work, "Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif", scale=.5)
    h = sharpen_moon(work, h)
    path = download(NASA + "cds/svs/a000000/a004700/a004720/lroc_color_poles.tif", os.path.join(raw, "lroc_color_poles.tif"))
    rgb = tifffile.imread(path)[..., :3]
    widths = [colour_width(world, l) for l in range(len(world["levels"]))]
    W = min(max(widths), rgb.shape[1])
    finest = memmap(os.path.join(work, "c-finest.npy"), np.uint8, (W // 2, W, 3))
    resample(rgb, finest)
    del rgb
    return h, finest


def mars(world, work, raw):
    h = heights_usgs(world, work, "Mars_MGS_MOLA_DEM_mosaic_global_463m.tif")
    src = Strips(USGS + "Mars_Viking_MDIM21_ClrMosaic_global_232m.tif")
    W = max(colour_width(world, l) for l in range(len(world["levels"])))
    finest = memmap(os.path.join(work, "c-finest.npy"), np.uint8, (W // 2, W, 3))
    for b in range(3):
        reduce_strips(src, finest[..., b], band=b, chunk=256)
    return h, finest


def mercury(world, work, raw):
    h = heights_usgs(world, work, "Mercury_Messenger_USGS_DEM_Global_665m_v2.tif", scale=.5, centre=180)
    src = Strips(USGS + "Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif")
    W = min(max(colour_width(world, l) for l in range(len(world["levels"]))), src.w)
    finest = memmap(os.path.join(work, "c-finest.npy"), np.uint8, (W // 2, W, 3))
    for b in range(3):
        reduce_strips(src, finest[..., b], band=b, chunk=512)
    # the mosaic's three bands are 1000, 750 and 430 nm: keep a part of that colour, the eye sees Mercury nearly grey
    for y in range(0, finest.shape[0], 512):
        a = finest[y:y + 512].astype(np.float32)
        lum = a @ np.array([.3, .59, .11], np.float32)
        lum = lum[..., None]
        out = np.where(lum > 0, lum + (a - lum) * .35, 0)
        # the mosaic's single-pixel noise costs most of the bytes and shows nothing: take the edge off it
        out = Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.55))
        finest[y:y + 512] = np.asarray(out)
    return h, finest


def pluto(world, work, raw):
    h = heights_usgs(world, work, "Pluto_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif", centre=180)
    src = Strips(USGS + "Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif")
    W = min(max(colour_width(world, l) for l in range(len(world["levels"]))), src.w)
    W -= W % 2
    grey = memmap(os.path.join(work, "c-grey.npy"), np.uint8, (W // 2, W))
    reduce_strips(src, grey, nodata=0, shift=W // 2, chunk=512)
    # the mosaic is black and white; its hue comes from the app's colour map of Pluto (New Horizons MVIC)
    tone = Image.open(os.path.join(ROOT, "assets/planets/pluto_2k.webp")).convert("RGB")
    t = np.asarray(tone, np.float32)
    lum = t @ np.array([.3, .59, .11], np.float32)
    chroma = np.where(lum[..., None] > 12, t / np.maximum(lum, 12)[..., None], 1)
    chroma = Image.fromarray(np.clip(chroma * 128, 0, 255).astype(np.uint8))
    finest = memmap(os.path.join(work, "c-finest.npy"), np.uint8, (W // 2, W, 3))
    for y in range(0, W // 2, 512):
        y1 = min(W // 2, y + 512)
        k = chroma.resize((W, y1 - y), Image.BILINEAR, box=(0, y * chroma.height / (W // 2), chroma.width, y1 * chroma.height / (W // 2)))
        g = grey[y:y1].astype(np.float32)[..., None]
        finest[y:y1] = np.clip(g * np.asarray(k, np.float32) / 128 + (g > 0), 0, 255).astype(np.uint8)
    return h, finest


def earth(world, work, raw):
    # colour: Blue Marble Next Generation, August, without baked relief or sea floor (eight 90 degree squares)
    W = max(colour_width(world, l) for l in range(len(world["levels"])))
    finest = memmap(os.path.join(work, "c-finest.npy"), np.uint8, (W // 2, W, 3))
    side = W // 4
    for i, col in enumerate("ABCD"):
        for j in (0, 1):
            name = "world.200408.3x21600x21600.%s%d.jpg" % (col, j + 1)
            path = download(NASA + "esd/eo/images/bmng/bmng-base/august/" + name, os.path.join(raw, name))
            im = Image.open(path)
            im.draft("RGB", (side, side))
            finest[j * side:(j + 1) * side, i * side:(i + 1) * side] = np.asarray(im.convert("RGB").resize((side, side), Image.BOX))
            print("  ", name, flush=True)
    # heights: AWS Terrain Tiles (Terrarium), zoom by level; the sea is left flat at zero
    hs = {}
    cache = os.path.join(raw, "terrarium")
    os.makedirs(cache, exist_ok=True)
    from concurrent.futures import ThreadPoolExecutor
    for l, spec in enumerate(world["levels"]):
        W = height_width(world, l)
        same = next((hs[k] for k in hs if hs[k].shape[1] == W), None)
        if same is None:
            same = memmap(os.path.join(work, "h%d.npy" % l), np.int16, (W // 2, W))
        hs[l] = same
    for l in range(len(world["levels"])):
        W = height_width(world, l)
        z = max(3, min(7, math.ceil(math.log2(W / 256))))
        n = 1 << z
        tiles = wanted(world, l)
        size = W // (2 << l)        # raster pixels of one of our tiles
        need = {}
        for x, y in tiles:
            px = x * size + np.arange(-3, size + 3)
            py = np.clip(y * size + np.arange(-3, size + 3), 0, W // 2 - 1)
            lon = (px + .5) / W * 360 - 180
            lat = np.clip(90 - (py + .5) / (W // 2) * 180, -85.05, 85.05)
            mx = ((lon + 180) / 360 % 1) * n * 256 - .5
            my = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n * 256 - .5
            need[(x, y)] = (mx, np.clip(my, 0, n * 256 - 1.001))
        ids = set()
        for mx, my in need.values():
            for tx in np.unique(np.floor(np.concatenate([mx, mx + 1]) / 256).astype(int) % n):
                for ty in np.unique(np.floor(np.concatenate([my, my + 1]) / 256).astype(int).clip(0, n - 1)):
                    ids.add((int(tx), int(ty)))

        def load(t):
            path = os.path.join(cache, "%d-%d-%d.png" % (z, t[0], t[1]))
            if not os.path.exists(path):
                data = get(TERRARIUM + "%d/%d/%d.png" % (z, t[0], t[1]))
                with open(path, "wb") as f:
                    f.write(data)
            a = np.asarray(Image.open(path).convert("RGB"), np.float32)
            return t, np.maximum(a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768, 0).astype(np.float32)

        with ThreadPoolExecutor(8) as pool:
            got = dict(pool.map(load, sorted(ids)))
        print("  level", l, "terrain tiles", len(ids), flush=True)
        for (x, y), (mx, my) in need.items():
            x0, y0 = np.floor(mx).astype(int), np.floor(my).astype(int)
            fx, fy = (mx - x0).astype(np.float32), (my - y0).astype(np.float32)[:, None]

            def at(xi, yi):
                out = np.zeros((len(yi), len(xi)), np.float32)
                xi = xi % (n * 256)
                for ty in np.unique(yi // 256):
                    for tx in np.unique(xi // 256):
                        ry, rx = np.where(yi // 256 == ty)[0], np.where(xi // 256 == tx)[0]
                        out[np.ix_(ry, rx)] = got[(int(tx), int(ty))][np.ix_(yi[ry] % 256, xi[rx] % 256)]
                return out

            v = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy
            py = y * size + np.arange(-3, size + 3)
            px = (x * size + np.arange(-3, size + 3)) % W
            ok = (py >= 0) & (py < W // 2)
            hs[l][np.ix_(py[ok], px)] = np.rint(v[ok]).astype(np.int16)
    return hs, finest


SOURCES = {"moon": moon, "mars": mars, "earth": earth, "mercury": mercury, "pluto": pluto}


# ------------------------------------------------------------------ cutting ---------------------------------------
def pack_heights(h, step):
    lo = math.floor(float(h.min()) / step) * step
    q = np.rint((h - lo) / step).astype(np.int32)
    p = np.zeros_like(q)
    p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]
    p[0, 1:] = q[0, :-1]
    p[1:, 0] = q[:-1, 0]
    r = q - p
    z = ((r << 1) ^ (r >> 31)).astype(np.uint32)
    assert z.max() < 65536
    data = (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
    c = zlib.compressobj(9, zlib.DEFLATED, -15, 9)
    return lo, c.compress(data) + c.flush()


def posts(r, x, y, n):
    """Heights at the posts of a tile and one post beyond each side (for slopes that agree across the seam): between
    the raster's pixel centres, edges shared with the neighbours."""
    H, W = r.shape
    s = n - 1
    cols = (x * s + np.arange(-2, n + 1)) % W
    rows = np.clip(y * s + np.arange(-2, n + 1), 0, H - 1)
    a = np.asarray(r[np.ix_(rows, cols)], np.float32)
    return (a[:-1, :-1] + a[1:, :-1] + a[:-1, 1:] + a[1:, 1:]) * .25


def cut(name, world, hs, cs, out, quality):
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith(".bin"):
            os.remove(os.path.join(out, f))
    index = {"v": 1, "radius": world["radius"], "track": world["track"], "sea": bool(world.get("sea")), "levels": [], "tiles": []}
    total = count = 0
    for l, spec in enumerate(world["levels"]):
        nx, ids, size, groups = 2 << l, [], 0, {}
        c, n = spec["c"], spec["n"]
        for x, y in wanted(world, l):
            h = posts(hs[l], x, y, n)
            lo, hdata = pack_heights(h, spec["step"])
            cdata = b""
            if c:
                r = cs[l]
                cols = (x * c + np.arange(-1, c + 1)) % r.shape[1]
                rows = np.clip(y * c + np.arange(-1, c + 1), 0, r.shape[0] - 1)
                b = io.BytesIO()
                Image.fromarray(np.asarray(r[np.ix_(rows, cols)])).save(b, "WEBP", quality=quality, method=6)
                cdata = b.getvalue()
            data = struct.pack("<4sBBHHffII", b"SKT1", 0, 0, c, n, lo, spec["step"], len(cdata), len(hdata)) + cdata + hdata
            groups.setdefault((x >> 1, y >> 1), {})[(y & 1) * 2 + (x & 1)] = data
            ids.append(y * nx + x)
            size += len(data)
        # one file holds the four children of a tile (the two tiles of level 0), one after the other: a quarter of
        # the files to list and to fetch, and a tile is never wanted without its siblings
        for (x, y), m in groups.items():
            with open(os.path.join(out, "%d-%d-%d.bin" % (l, x, y)), "wb") as f:
                f.write(b"".join(m[k] for k in sorted(m)))
        index["levels"].append({"c": c, "n": n})
        index["tiles"].append(ids)
        total += size
        count += len(ids)
        print("%s level %d: %d tiles, %.2f MB (%.1f kB each)" % (name, l, len(ids), size / 1e6, size / 1e3 / max(1, len(ids))))
    with open(os.path.join(out, "index.json"), "w") as f:
        json.dump(index, f, separators=(",", ":"))
    print("%s: %d tiles in %d files, %.2f MB" % (name, count, len(os.listdir(out)), total / 1e6))


SOURCES.update({name: small(name) for name in MOONS})


def main():
    p = argparse.ArgumentParser()
    p.add_argument("world", choices=sorted(SOURCES))
    p.add_argument("--dir", required=True, help="scratch folder outside git")
    p.add_argument("--quality", type=int, default=76)
    p.add_argument("--cut", action="store_true", help="cut again from the rasters of the last run")
    p.add_argument("--keep", action="store_true", help="keep the rasters")
    a = p.parse_args()
    world = WORLDS[a.world]
    work, raw = os.path.join(a.dir, "work-" + a.world), os.path.join(a.dir, "raw")
    os.makedirs(work, exist_ok=True)
    os.makedirs(raw, exist_ok=True)
    levels = range(len(world["levels"]))
    done = os.path.join(work, "done")
    if not (a.cut and os.path.exists(done)):
        h, colour = SOURCES[a.world](world, work, raw)
        if not isinstance(h, dict):
            h = cascade(world, work, "h", h, np.int16)
        cascade_colour(world, work, colour)
        json.dump({"h": [os.path.basename(h[l].filename) for l in levels]}, open(done, "w"))
    names = json.load(open(done))["h"]
    hs = {l: np.load(os.path.join(work, names[l]), mmap_mode="r") for l in levels}
    widths = {}
    for f in os.listdir(work):
        if f.startswith("c") and f.endswith(".npy") and f != "c-grey.npy":
            r = np.load(os.path.join(work, f), mmap_mode="r")
            widths[r.shape[1]] = r
    cs = {l: widths[colour_width(world, l)] for l in levels if world["levels"][l]["c"]}
    cut(a.world, world, hs, cs, os.path.join(ROOT, "assets/surface", a.world), world.get("q", a.quality))
    if not a.keep:
        for f in os.listdir(work):
            os.remove(os.path.join(work, f))


if __name__ == "__main__":
    main()
