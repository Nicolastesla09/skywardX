"""SKY-241: the measured stars far from the Sun (assets/stars/gaia/), from Gaia DR3.

  python3 -I tools/build-gaia-stars.py fetch ROWS          take the rows and columns needed (about 111 GB read)
  python3 -I tools/build-gaia-stars.py build ROWS [OUT]    bake the octree from them (OUT: assets/stars/gaia)

The public HATS copy (2,016 parquet files, 765 GB) is read by byte range: only the chunks of the wanted columns.
One small file per source file is kept in ROWS (outside git); a file that is there is not asked for again, so a
broken run goes on where it stopped. Needs numpy and pyarrow.
"""
import concurrent.futures as futures, glob, io, json, os, struct, sys, threading, time, urllib.request
import numpy as np
import pyarrow.parquet as pq

BASE = "https://stpubdata.s3.amazonaws.com/gaia/gaia_dr3/public/hats/gaia/"
COLS = ["ra", "dec", "pmra", "pmdec", "parallax", "parallax_over_error", "phot_g_mean_mag", "bp_rp", "ruwe",
        "ag_gspphot", "ebpminrp_gspphot"]
G_LIMIT, PLX_SN = 12.5, 10.0
GAP = 256 * 1024            # two chunks closer than this come in one request
read = [0]
lock = threading.Lock()


def get(url, start=None, end=None):
    head = {} if start is None else {"Range": f"bytes={start}-{end}" if end is not None else f"bytes=-{start}"}
    for attempt in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=90) as r:
                data = r.read()
            if start is not None and end is not None and len(data) != end - start + 1:
                raise IOError("short answer")
            with lock:
                read[0] += len(data)
            return data
        except Exception:
            if attempt == 7:
                raise
            time.sleep(2 ** attempt * .5)


class Sparse(io.RawIOBase):
    """A file of which only some ranges are here: enough for pyarrow to decode the wanted chunks."""
    def __init__(self, size):
        self.size, self.at, self.parts = size, 0, []

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at

    def seek(self, n, whence=0):
        self.at = n if whence == 0 else self.at + n if whence == 1 else self.size + n
        return self.at

    def read(self, n=-1):
        for start, data in self.parts:
            if start <= self.at < start + len(data):
                off = self.at - start
                out = data[off:off + n]
                if len(out) != n:
                    raise IOError("read past a fetched range")
                self.at += n
                return out
        raise IOError(f"range not fetched: {self.at}+{n}")


def footer(url):
    tail = get(url, 8)
    size = struct.unpack("<I", tail[:4])[0]
    whole = get(url, size + 8)
    return pq.read_metadata(io.BytesIO(b"PAR1" + whole)), size


def one(path, out, pool):
    name = out + "/" + path.replace("/", "_") + ".npz"
    if os.path.exists(name):
        return
    url = BASE + "dataset/" + path
    meta, _ = footer(url)
    spans, last = [], 0
    for g in range(meta.num_row_groups):
        rg = meta.row_group(g)
        for i in range(rg.num_columns):
            c = rg.column(i)
            if c.path_in_schema in COLS:
                start = min(x for x in (c.dictionary_page_offset, c.data_page_offset) if x)
                spans.append((start, start + c.total_compressed_size))
                last = max(last, start + c.total_compressed_size)
    spans.sort()
    merged = [list(spans[0])]
    for a, b in spans[1:]:
        if a - merged[-1][1] < GAP:
            merged[-1][1] = max(b, merged[-1][1])
        else:
            merged.append([a, b])
    src = Sparse(last)
    src.parts = list(zip([a for a, _ in merged], pool.map(lambda s: get(url, s[0], s[1] - 1), merged)))
    file = pq.ParquetFile(src, metadata=meta, pre_buffer=False)
    keep = {k: [] for k in COLS}
    rows = 0
    for g in range(meta.num_row_groups):
        t = file.read_row_group(g, columns=COLS, use_threads=False)
        rows += t.num_rows
        col = {k: t.column(k).to_numpy(zero_copy_only=False) for k in COLS}
        with np.errstate(invalid="ignore"):
            ok = (col["phot_g_mean_mag"] <= G_LIMIT) & (col["parallax_over_error"] > PLX_SN) & (col["parallax"] > 0)
            bright = int((col["phot_g_mean_mag"] <= G_LIMIT).sum())
        for k in COLS:
            keep[k].append(col[k][ok].astype(np.float64 if k in ("ra", "dec") else np.float32))
        keep.setdefault("bright", []).append(np.array([bright]))
    np.savez(name + ".tmp.npz", rows=rows, **{k: np.concatenate(v) for k, v in keep.items()})
    os.replace(name + ".tmp.npz", name)


def fetch(out):
    os.makedirs(out, exist_ok=True)
    listing = get(BASE + "partition_info.csv").decode().split()
    head = listing[0].split(",")
    paths = []
    for line in listing[1:]:
        r = dict(zip(head, line.split(",")))
        order, pix = int(r["Norder"]), int(r["Npix"])
        paths.append(f"Norder={order}/Dir={pix // 10000 * 10000}/Npix={pix}.parquet")
    t0, done = time.time(), 0
    with futures.ThreadPoolExecutor(40) as pool, futures.ThreadPoolExecutor(5) as files:
        for f in futures.as_completed([files.submit(one, p, out, pool) for p in paths]):
            f.result()
            done += 1
            if done % 50 == 0 or done == len(paths):
                s = time.time() - t0
                print(f"{done}/{len(paths)} files, {read[0] / 1e9:.1f} GB, {s:.0f} s", flush=True)


# ---------------------------------------------------------------- the bake -----------------------------------------
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LY_PER_PC = 3.26156
SIDE = 16384.0              # light-years: the cube of the octree, centred on the Sun
CAPACITY = 4000             # stars a node holds; the brightest stay, fainter ones go to its children
SMALL = 700                 # a child with fewer stars than this stays in its parent: fewer files
G_CUT, G_NEAR, NEAR_LY = 11.8, 12.5, 500.0      # all to G_CUT; to G_NEAR close by, so clusters keep their faint members
MAX_BYTES = 20e6
# ICRS unit vector to the scene's galactic axes, as equatorial() in assets/starflight/navigation.mjs
AXES = np.array([[-0.0548755604, -0.8734370902, -0.4838350155],
                 [-0.8676661490, -0.1980763734, 0.4559837762],
                 [-0.4941094279, 0.4448296300, -0.7469822445]])


def unit(ra, dec):
    ra, dec = np.radians(ra), np.radians(dec)
    return np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1) @ AXES.T


def g_minus_v(c):
    """Riello et al. 2021 (Gaia EDR3 photometry), table C.2: G - V from BP - RP."""
    c = np.clip(c, -.5, 5.0)
    return -0.02704 + 0.01424 * c - 0.2156 * c ** 2 + 0.01426 * c ** 3


def hyg():
    raw = open(os.path.join(ROOT, "assets/starflight/data/stars.bin"), "rb").read()
    n = struct.unpack("<I", raw[4:8])[0]
    a = np.frombuffer(raw, np.dtype([("p", "<f4", 3), ("m", "<i2"), ("bv", "u1"), ("z", "u1")]), n, 8)
    pos = a["p"].astype(np.float64)
    d = np.linalg.norm(pos, axis=1)
    return pos / d[:, None], d, a["m"] / 100 + 5 * np.log10(d / LY_PER_PC / 10), a["bv"] / 100 - .5


def match(hu, hv, gu, gv):
    """One Gaia star at most for each HYG star: close in place (at the same epoch) and alike in brightness."""
    order = np.argsort(gu[:, 2])
    z = gu[order, 2]
    reach = np.radians(180 / 3600)
    pairs = []
    lo, hi = np.searchsorted(z, hu[:, 2] - reach), np.searchsorted(z, hu[:, 2] + reach)
    for i in range(len(hu)):
        near = order[lo[i]:hi[i]]
        chord = np.linalg.norm(gu[near] - hu[i], axis=1)
        for k in np.nonzero(chord < reach)[0]:
            j, sep, dv = near[k], np.degrees(chord[k]) * 3600, abs(gv[near[k]] - hv[i])
            if (sep < 10 and dv < 3) or (sep < 90 and dv < 1) or (sep < 180 and dv < .5):
                pairs.append((sep / 10 + dv, sep, i, j))
    pairs.sort()
    of_hyg, taken, seps = {}, set(), {}
    for _, sep, i, j in pairs:
        if i not in of_hyg and j not in taken:
            of_hyg[i], seps[i] = j, sep
            taken.add(j)
    return of_hyg, seps


def build(rows_dir, out):
    names = ["ra", "dec", "pmra", "pmdec", "parallax", "parallax_over_error", "phot_g_mean_mag", "bp_rp", "ruwe",
             "ag_gspphot", "ebpminrp_gspphot"]
    files = sorted(glob.glob(rows_dir + "/*.npz"))
    if len(files) != 2016:
        sys.exit(f"{len(files)} of 2016 files: run fetch first")
    parts = [np.load(f) for f in files]
    d = {k: np.concatenate([p[k] for p in parts]) for k in names}
    scanned = sum(int(p["rows"]) for p in parts)
    G = d["phot_g_mean_mag"].astype(np.float64)
    dist = 1000 * LY_PER_PC / d["parallax"].astype(np.float64)
    # a poor single-star solution (ruwe over 1.4) needs twice the signal in its parallax
    good = ~((d["ruwe"] > 1.4) & (d["parallax_over_error"] < 20))
    pick = good & ((G <= G_CUT) | ((G <= G_NEAR) & (dist < NEAR_LY)))
    d = {k: v[pick] for k, v in d.items()}
    G, dist = G[pick], dist[pick]
    n = len(G)

    # place at the epoch of HYG (J2000): Gaia DR3 gives 2016.0, pmra already holds cos(dec)
    pmra, pmdec = np.nan_to_num(d["pmra"].astype(np.float64)), np.nan_to_num(d["pmdec"].astype(np.float64))
    then = unit(d["ra"] - pmra / np.cos(np.radians(d["dec"])) * 16 / 3.6e6, d["dec"] - pmdec * 16 / 3.6e6)
    colour = d["bp_rp"].astype(np.float64)
    known = np.isfinite(colour)
    seen_v = G - np.where(known, g_minus_v(np.nan_to_num(colour)), 0)
    hu, hd, hv, hbv = hyg()
    of_hyg, seps = match(hu, hv, then, seen_v)
    hi = np.array(sorted(of_hyg))
    gj = np.array([of_hyg[i] for i in hi])

    # B - V from BP - RP: fitted here, on the stars both catalogues hold (no published relation for it in DR3)
    c, b = colour[gj], hbv[hi]
    use = np.isfinite(c) & (c > -.4) & (c < 3.5) & (np.abs(b - .65) > 1e-6)
    for _ in range(4):
        fit = np.polyfit(c[use], b[use], 5)
        res = b - np.polyval(fit, c)
        use = np.isfinite(c) & (c > -.4) & (c < 3.5) & (np.abs(res) < 3 * np.std(res[use]))
    v_res = hv[hi] - seen_v[gj]

    ag = np.clip(np.nan_to_num(d["ag_gspphot"].astype(np.float64)), 0, 3)
    red = np.clip(np.nan_to_num(d["ebpminrp_gspphot"].astype(np.float64)), 0, 2)
    own = np.where(known, np.nan_to_num(colour) - red, np.nan)
    bv = np.where(known, np.polyval(fit, np.clip(np.nan_to_num(own), -.4, 3.5)), .65)
    M = G - ag - 5 * np.log10(dist / LY_PER_PC / 10) - np.where(known, g_minus_v(np.nan_to_num(own)), 0)

    now = unit(d["ra"], d["dec"])
    pos = now * dist[:, None]
    left = np.ones(n, bool)
    left[gj] = False
    # what is bright and still not matched next to a bright HYG star would be seen twice: saturated photometry
    hz = np.argsort(hu[:, 2])
    for j in np.nonzero(left & (seen_v < 7))[0]:
        a, b2 = np.searchsorted(hu[hz, 2], [then[j, 2] - 3e-4, then[j, 2] + 3e-4])
        if np.any(np.linalg.norm(hu[hz[a:b2]] - then[j], axis=1) < np.radians(30 / 3600)):
            left[j] = False
    inside = np.all(np.abs(pos) < SIDE / 2 - 1, axis=1)
    keep = np.nonzero(left & inside)[0]
    keep = keep[np.argsort(M[keep], kind="stable")]        # brightest first: a node takes from the front

    os.makedirs(out, exist_ok=True)
    for f in glob.glob(out + "/*"):
        os.remove(f)
    record = np.dtype([("p", "<u2", 3), ("m", "u1"), ("bv", "u1")])
    nodes = []

    def node(path, centre, side, ids):
        if len(ids) <= CAPACITY + SMALL or len(path) >= 12:
            mine, rest = ids, ids[:0]
        else:
            mine, rest = ids[:CAPACITY], ids[CAPACITY:]
        octant = ((pos[rest] >= centre) * [1, 2, 4]).sum(1)
        kids = []
        for o in range(8):
            part = rest[octant == o]
            if len(part) >= SMALL:
                kids.append((o, part))
            elif len(part):
                mine = np.concatenate([mine, part])
        mine = mine[np.argsort(M[mine], kind="stable")]     # by brightness
        a = np.zeros(len(mine), record)
        a["p"] = np.clip(np.floor((pos[mine] - (centre - side / 2)) / side * 65536), 0, 65535)
        a["m"] = np.clip(np.round((M[mine] + 10) * 10), 0, 255)
        a["bv"] = np.clip(np.round((bv[mine] + .5) * 100), 0, 255)
        a.tofile(f"{out}/r{path}.bin")
        # brightest, and the 40th brightest: the page asks for a node by the second too, when many of its stars show
        nodes.append([path, len(mine), float(np.floor((M[mine].min() + 10) * 10) / 10 - 10),
                      round(int(a["m"][min(39, len(mine) - 1)]) / 10 - 10, 1)])
        for o, part in kids:
            step = np.array([1 if o & 1 else -1, 1 if o & 2 else -1, 1 if o & 4 else -1]) * side / 4
            node(path + str(o), centre + step, side / 2, part)

    node("", np.zeros(3), SIDE, keep)
    nodes.sort()
    index = {"version": 1, "side": SIDE, "stars": int(len(keep)), "nodes": nodes}
    with open(out + "/index.json", "w") as f:
        json.dump(index, f, separators=(",", ":"))

    # Better distances for the HYG stars that Gaia measured well: one u16 for each star of stars.bin, 0 = keep,
    # else 10000 log10(light-years). The direction and the brightness seen from the Sun stay.
    far = np.zeros(len(hu), "<u2")
    for i, j in zip(hi, gj):
        if seps[i] < 5 and d["ruwe"][j] < 1.4 and d["parallax_over_error"][j] > 20 and hd[i] > 50 and dist[j] > 30:
            far[i] = min(65535, round(10000 * np.log10(dist[j])))
    far.tofile(out + "/hyg.bin")

    size = sum(os.path.getsize(f) for f in glob.glob(out + "/*"))
    report = {
        "rows_in_gaia": scanned, "picked": int(n), "matched_to_hyg": int(len(hi)), "hyg": int(len(hu)),
        "outside_cube": int((left & ~inside).sum()), "stars": int(len(keep)), "nodes": len(nodes),
        "files": len(glob.glob(out + "/*")), "bytes": int(size), "hyg_distances": int((far > 0).sum()),
        "bv_fit": [round(float(x), 6) for x in fit], "bv_fit_sd": round(float(np.std(res[use])), 3), "bv_fit_n": int(use.sum()),
        "v_residual_median": round(float(np.nanmedian(v_res)), 3),
        "v_residual_68pc": round(float(np.nanpercentile(np.abs(v_res - np.nanmedian(v_res)), 68)), 3),
    }
    print(json.dumps(report))
    if size > MAX_BYTES or report["files"] > 1000:
        sys.exit("over the budget of the plan")


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        fetch(sys.argv[2])
    elif sys.argv[1] == "build":
        build(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, "assets/stars/gaia"))
    else:
        sys.exit(__doc__)
