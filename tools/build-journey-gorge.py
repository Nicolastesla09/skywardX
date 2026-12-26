#!/usr/bin/env python3
"""SKY-180: measured gorge walls for chapter 2 of the journey -> assets/journey/gorge.bin

    python3 tools/build-journey-gorge.py [--cache DIR] [--preview DIR]        (needs numpy and Pillow)

Heights: Terrain Tiles on AWS (terrarium PNG, zoom 13, one pixel about 17 m here; the underlying surveys are
about 30 m, so nothing narrower than that is in the data). Tiles are kept in --cache, never in the repo.
The river is traced as the path between hand-picked points that stays lowest (Dijkstra, cost growing with the
height above the lowest ground within 250 m). Cross sections stand at right angles to the smoothed path.

Layout of gorge.bin (all little endian):
    bytes 0..3    "GRG1"
    bytes 4..7    uint32 n = length of the JSON header (padded with spaces so that 8 + n is a multiple of 4)
    bytes 8..8+n  JSON {"step": metres between sections, "unit": metres per count,
                        "offsets": [m, ...]   sideways positions, left (negative) to right, looking downstream,
                        "parts": [{"name", "lat", "lon", "sections": N, "river": o, "path": o, "heights": o,
                                   "length": m, "drop": m, "narrowest": m, "deepest": m}, ...]}
    then, at byte offsets counted from the start of the file, for each part:
        river    float32[N]                 river surface, metres above sea level, never rising downstream
        path     float32[N*2]               east, north of each section's middle in metres from (lat, lon)
        heights  uint16[N*len(offsets)]     row per section: height above that section's river, times "unit"
"narrowest" is the smallest width 40 m above a section's own floor, "deepest" the greatest height reached by the lower side
within 1500 m, both measured from these data.

Reading it under node:
    const b = require("fs").readFileSync("assets/journey/gorge.bin"), n = b.readUInt32LE(4);
    const h = JSON.parse(b.subarray(8, 8 + n)), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
    const p = h.parts[0], W = h.offsets.length, z = new Uint16Array(ab, p.heights, p.sections * W);
    // height above the river at section i, offset j: z[i * W + j] * h.unit
"""
import argparse, heapq, json, math, os, struct, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

ZOOM = 13
STEP = 60.0
UNIT = 0.1
OFFSETS = ([-1500 + 70 * i for i in range(10)] + [-800 + 40 * i for i in range(10)] + [-400 + 20 * i for i in range(41)]
           + [440 + 40 * i for i in range(10)] + [870 + 70 * i for i in range(10)])
CELL = 15.0                                   # metres of the working grid
# (lat, lon) points the river passes, downstream
PARTS = [
    {"name": "tsangpo", "points": [(29.7700, 95.1850), (29.8500, 95.0750), (29.8900, 95.1100), (29.9050, 95.1500), (29.8760, 95.1970),
                                   (29.9010, 95.2100), (29.8580, 95.2050), (29.8210, 95.2300), (29.8300, 95.2750)], "max": 33000.0},
    {"name": "tiger", "points": [(27.1620, 100.0660), (27.2150, 100.1220), (27.2990, 100.2030)], "max": 21000.0},
]


def tile_xy(lat, lon):
    n = 2 ** ZOOM
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tile(cache, x, y):
    p = os.path.join(cache, f"{ZOOM}_{x}_{y}.png")
    if not os.path.exists(p):
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
        data = urllib.request.urlopen(url, timeout=60).read()
        with open(p + ".part", "wb") as f:
            f.write(data)
        os.replace(p + ".part", p)
    a = np.array(Image.open(p).convert("RGB"), float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


class Dem:
    """heights on a metric grid: x east, y north, from the box's middle"""

    def __init__(self, cache, points, margin=4000.0):
        lats, lons = [p[0] for p in points], [p[1] for p in points]
        self.lat, self.lon = (min(lats) + max(lats)) / 2, (min(lons) + max(lons)) / 2
        self.my = 111132.0
        self.mx = 111320.0 * math.cos(math.radians(self.lat))
        s, n = min(lats) - margin / self.my, max(lats) + margin / self.my
        w, e = min(lons) - margin / self.mx, max(lons) + margin / self.mx
        x0, y0 = tile_xy(n, w)
        x1, y1 = tile_xy(s, e)
        xs, ys = range(int(x0), int(x1) + 1), range(int(y0), int(y1) + 1)
        with ThreadPoolExecutor(4) as ex:
            t = list(ex.map(lambda k: tile(cache, *k), [(x, y) for y in ys for x in xs]))
        m = np.vstack([np.hstack(t[i * len(xs):(i + 1) * len(xs)]) for i in range(len(ys))])
        self.x0, self.x1 = (w - self.lon) * self.mx, (e - self.lon) * self.mx
        self.y0, self.y1 = (s - self.lat) * self.my, (n - self.lat) * self.my
        gx, gy = np.arange(self.x0, self.x1, CELL), np.arange(self.y0, self.y1, CELL)
        X, Y = np.meshgrid(gx, gy)
        k = 2 ** ZOOM
        la = np.radians(self.lat + Y / self.my)
        px = ((self.lon + X / self.mx + 180) / 360 * k - xs[0]) * 256 - .5
        py = ((1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * k - ys[0]) * 256 - .5
        self.z = bilinear(m, px, py)

    def xy(self, lat, lon):
        return (lon - self.lon) * self.mx, (lat - self.lat) * self.my

    def at(self, x, y):
        return bilinear(self.z, (x - self.x0) / CELL, (y - self.y0) / CELL)


def bilinear(a, x, y):
    h, w = a.shape
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    fx, fy = x - i, y - j
    return (a[j, i] * (1 - fx) * (1 - fy) + a[j, i + 1] * fx * (1 - fy) + a[j + 1, i] * (1 - fx) * fy + a[j + 1, i + 1] * fx * fy)


def local_min(a, r):
    out = a.copy()
    for axis in (0, 1):
        base = out.copy()
        for s in range(1, r + 1):
            for d in (s, -s):
                out = np.minimum(out, np.roll(base, d, axis))
    return out


def trace(dem, points):
    c = 2                                      # trace on a 30 m grid
    z = dem.z[::c, ::c]
    z3 = z.copy()
    rel = z - local_min(z3, 8)
    h, w = z.shape
    # relative height finds the floor; absolute height keeps it from wandering up side streams
    cost = (1.0 + (rel / 12.0) ** 2 + (np.maximum(z - np.percentile(z, 2), 0) / 600.0) ** 2).ravel().tolist()
    step = CELL * c
    nb = [(-w - 1, 1.414), (-w, 1), (-w + 1, 1.414), (-1, 1), (1, 1), (w - 1, 1.414), (w, 1), (w + 1, 1.414)]

    def node(p):
        x, y = dem.xy(*p)
        i, j = int((x - dem.x0) / step), int((y - dem.y0) / step)
        # snap to the lowest cell within 600 m
        r = 20
        i0, j0 = max(i - r, 1), max(j - r, 1)
        win = z[j0:j + r, i0:i + r]
        jj, ii = np.unravel_index(np.argmin(win), win.shape)
        return (j0 + jj) * w + i0 + ii

    path = []
    nodes = [node(p) for p in points]
    for a, b in zip(nodes, nodes[1:]):
        dist = [math.inf] * (w * h)
        prev = [-1] * (w * h)
        dist[a] = 0
        q = [(0.0, a)]
        while q:
            d, u = heapq.heappop(q)
            if u == b:
                break
            if d > dist[u]:
                continue
            for off, ln in nb:
                v = u + off
                if v < w or v >= w * (h - 1) or v % w == 0 or v % w == w - 1:
                    continue
                nd = d + ln * step * cost[v]
                if nd < dist[v]:
                    dist[v] = nd
                    prev[v] = u
                    heapq.heappush(q, (nd, v))
        seg = [b]
        while seg[-1] != a:
            seg.append(prev[seg[-1]])
        path += seg[::-1][1 if path else 0:]
    P = np.array([(dem.x0 + (k % w) * step, dem.y0 + (k // w) * step) for k in path])
    # drop the little out-and-back where a segment ends at a waypoint up a side stream
    keep, seen = [], {}
    for k in path:
        if k in seen:
            for gone in keep[seen[k] + 1:]:
                seen.pop(path_key(gone), None)
            keep = keep[:seen[k] + 1]
            continue
        seen[k] = len(keep)
        keep.append(k)
    return np.array([(dem.x0 + (k % w) * step, dem.y0 + (k // w) * step) for k in keep])


def path_key(k):
    return k


def resample(P, step):
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    s = np.arange(0, d[-1], step)
    return np.stack([np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])], 1)


def smooth(P, sigma):
    r = int(sigma * 3)
    g = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    g /= g.sum()
    Q = np.pad(P, ((r, r), (0, 0)), "reflect", reflect_type="odd")
    return np.stack([np.convolve(Q[:, k], g, "valid") for k in (0, 1)], 1)


def sections(dem, raw, limit):
    P = resample(smooth(resample(raw, 15.0), 6.0), STEP)
    P = P[:int(limit / STEP)]
    T = np.gradient(smooth(P, 2.0), axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    R = np.stack([T[:, 1], -T[:, 0]], 1)        # right bank, looking downstream
    off = np.array(OFFSETS, float)
    X = P[:, :1] + R[:, :1] * off[None, :]
    Y = P[:, 1:] + R[:, 1:] * off[None, :]
    H = dem.at(X, Y)
    # the water: lowest point near the middle of the section, then made to run downhill
    near = np.abs(off) <= 100
    low = H[:, near].min(1)
    river = np.minimum.accumulate(low)
    rel = np.clip(H - river[:, None], 0, 65535 * UNIT)
    return P, river, rel


def measures(rel):
    off = np.array(OFFSETS, float)
    widths, depth = [], []
    for row in rel:
        fine = np.arange(-1500, 1501, 5.0)
        v = np.interp(fine, off, row)
        v = v - v[np.abs(fine) <= 100].min()           # from this section's own floor
        low = np.where(v < 40)[0]
        if len(low):
            c = low[np.argmin(np.abs(fine[low]))]
            a = b = c
            while a > 0 and v[a - 1] < 40:
                a -= 1
            while b < len(v) - 1 and v[b + 1] < 40:
                b += 1
            widths.append(float(fine[b] - fine[a]))
        depth.append(float(min(row[off < 0].max(), row[off > 0].max())))
    return min(widths) if widths else 0.0, max(depth)


def preview(path, dem, raw, P, rel):
    z = dem.z[::-1]
    gy, gx = np.gradient(z)
    shade = np.clip(.55 + (gx - gy) / 30, 0, 1)
    img = (np.stack([shade, shade, shade], -1) * 200).astype(np.uint8)
    for x, y in P:
        i, j = int((x - dem.x0) / CELL), img.shape[0] - 1 - int((y - dem.y0) / CELL)
        img[max(j - 3, 0):j + 4, max(i - 3, 0):i + 4] = (0, 180, 255)
    im = Image.fromarray(img)
    im.thumbnail((900, 900))
    im.save(path + ".png")
    s = np.clip(rel / max(rel.max(), 1) * 255, 0, 255).astype(np.uint8)
    Image.fromarray(s).resize((len(OFFSETS) * 6, len(s)), Image.NEAREST).save(path + "_sections.png")


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=os.path.join(tempfile.gettempdir(), "terrain-tiles"))
    ap.add_argument("--preview")
    ap.add_argument("--out", default=os.path.join(here, "..", "assets", "journey", "gorge.bin"))
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    head = {"step": STEP, "unit": UNIT, "offsets": OFFSETS, "parts": []}
    blobs = []
    for part in PARTS:
        dem = Dem(a.cache, part["points"])
        raw = trace(dem, part["points"])
        P, river, rel = sections(dem, raw, part["max"])
        narrow, deep = measures(rel)
        N = len(P)
        head["parts"].append({"name": part["name"], "lat": round(dem.lat, 5), "lon": round(dem.lon, 5), "sections": N,
                              "river": 0, "path": 0, "heights": 0, "length": round((N - 1) * STEP),
                              "drop": round(float(river[0] - river[-1])), "narrowest": round(narrow), "deepest": round(deep)})
        blobs.append([river.astype("<f4").tobytes(), P.astype("<f4").tobytes(), np.round(rel / UNIT).astype("<u2").tobytes()])
        print(part["name"], "sections", N, "river %.0f..%.0f m" % (river[0], river[-1]), "narrowest", round(narrow), "deepest", round(deep))
        if a.preview:
            preview(os.path.join(a.preview, part["name"]), dem, raw, P, rel)
    n = 2048                                    # header block with room to spare for the offsets
    while True:
        at = 8 + n
        for info, bl in zip(head["parts"], blobs):
            for key, blob in zip(("river", "path", "heights"), bl):
                info[key] = at
                at += len(blob) + (-len(blob)) % 4
        js = json.dumps(head, separators=(",", ":")).encode()
        if len(js) <= n:
            break
        n += 256
    out = b"GRG1" + struct.pack("<I", n) + js + b" " * (n - len(js))
    for bl in blobs:
        for blob in bl:
            out += blob + b"\0" * ((-len(blob)) % 4)
    with open(a.out, "wb") as f:
        f.write(out)
    print("wrote", os.path.normpath(a.out), len(out), "bytes")


if __name__ == "__main__":
    main()
