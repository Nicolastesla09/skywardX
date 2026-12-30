#!/usr/bin/env python3
"""Build the real-sky catalogue data files (stars, deep-sky objects, named
stars, nearby stars, galaxies for the universe map).

Usage: python3 -I tools/build_sky_catalog.py [--stars] [--dso] [--names] [--near] [--galaxies] [--motion] [--index] <download_dir (fresh, empty)>
  no flag = all five (--galaxies runs last and reads assets/catalog/dso.js); --motion (near-motion.js, stars within 50 ly with
  proper motion and radial velocity) and --index (stars-hyg.js, every HYG star with its catalogue numbers, for the
  star search) are built only when asked for.

Inputs (raw.githubusercontent.com only, sha256 printed and written into every
output header so the build is reproducible):
  d3-celestial stars.8.json / messier.json / dsos.14.json   (BSD-3-Clause)
  HYG v4.1 hygdata_v41.csv  (David Nash / astronexus, CC BY-SA 4.0)
  OpenNGC NGC.csv + addendum.csv (Mattia Verga, CC BY-SA 4.0)
  Stellarium chinese sky culture index.json (validation only, not shipped)
  Local Volume Database v1.1.3 dwarf_all.csv + data_input/<host>.yaml  (A. B. Pace 2025, OJAp 8, 142; CC0 1.0)
The derived data files are CC BY-SA 4.0; see assets/catalog/CREDITS.md.
"""
import csv, hashlib, json, math, os, re, struct, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FLAGS = [a for a in sys.argv[1:] if a.startswith("--")]
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
if not ARGS:
    sys.exit(__doc__)
DL = ARGS[0]
ALL = not FLAGS
WANT = lambda f: ALL or f in FLAGS
os.makedirs(DL, exist_ok=True)
RAW = "https://raw.githubusercontent.com/"
URLS = {
    "stars.8.json": RAW + "ofrohn/d3-celestial/master/data/stars.8.json",
    "messier.json": RAW + "ofrohn/d3-celestial/master/data/messier.json",
    "dsos.14.json": RAW + "ofrohn/d3-celestial/master/data/dsos.14.json",
    "hygdata_v41.csv": RAW + "astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv",
    "NGC.csv": RAW + "mattiaverga/OpenNGC/master/database_files/NGC.csv",
    "addendum.csv": RAW + "mattiaverga/OpenNGC/master/database_files/addendum.csv",
    "chinese.json": RAW + "Stellarium/stellarium/master/skycultures/chinese/index.json",
    "lvdb_dwarf_all.csv": RAW + "apace7/local_volume_database/v1.1.3/data/dwarf_all.csv",
}
LVDB_YAML = RAW + "apace7/local_volume_database/v1.1.3/data_input/%s.yaml"
SHA = {}

def get(name, url=None, quiet=False):
    dest = os.path.join(DL, name)
    if not os.path.exists(dest):
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        urllib.request.urlretrieve(url or URLS[name], dest)
    h = hashlib.sha256(open(dest, "rb").read()).hexdigest()
    SHA[name] = h
    if not quiet:
        print("input %-16s sha256 %s" % (name, h))
    return dest

def shaline(names):
    return " ".join("%s=%s" % (n, SHA[n][:16]) for n in names)

def num(s, d=None):
    try:
        v = float(s)
        return v if math.isfinite(v) else d
    except (TypeError, ValueError):
        return d

H0 = 70.0                 # km/s/Mpc
C_KMS = 299792.458
MLY_PER_MPC = 3.26156
# ICRS -> galactic rotation (same 9 numbers as assets/cosmic-map.js)
ICRS_TO_GAL = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.4448296300, 0.7469822445],
    [-0.8676661490, -0.1980763734, 0.4559837762],
]

def gal_vec(ra, dec):
    r, d = math.radians(ra), math.radians(dec)
    x, y, z = math.cos(d) * math.cos(r), math.cos(d) * math.sin(r), math.sin(d)
    M = ICRS_TO_GAL
    return [M[i][0] * x + M[i][1] * y + M[i][2] * z for i in range(3)]

def gal(ra, dec):
    v = gal_vec(ra, dec)
    l = math.degrees(math.atan2(v[1], v[0])) % 360.0
    return l, math.degrees(math.asin(max(-1.0, min(1.0, v[2]))))

def v_lg(vh, l, b):
    """Radial velocity relative to the Local Group centroid (Yahil, Tammann & Sandage 1977), km/s."""
    lr, br = math.radians(l), math.radians(b)
    return vh - 79.0 * math.cos(lr) * math.cos(br) + 296.0 * math.sin(lr) * math.cos(br) - 36.0 * math.sin(br)

def hyg_rows():
    with open(get("hygdata_v41.csv"), newline="", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            yield r

# ---------------------------------------------------------------- stars
def build_stars():
    st = json.load(open(get("stars.8.json")))
    hip_pm = {}
    hip_ci = {}
    for r in hyg_rows():
        if r["hip"]:
            h = int(r["hip"])
            hip_pm[h] = (num(r["pmra"], 0.0), num(r["pmdec"], 0.0))
            hip_ci[h] = num(r["ci"])
    rows = []
    miss = 0
    for f in st["features"]:
        p = f["properties"]
        mag = num(p.get("mag"))
        if mag is None:
            continue
        ra, dec = f["geometry"]["coordinates"]
        ra %= 360
        bv = num(p.get("bv"))
        hid = int(f["id"]) if str(f["id"]).isdigit() else None
        if bv is None and hid in hip_ci and hip_ci[hid] is not None:
            bv = hip_ci[hid]
        if bv is None:
            bv = 0.65
        pm = hip_pm.get(hid)
        if pm is None:
            miss += 1
            pm = (0.0, 0.0)
        rows.append((mag, ra, dec, bv, pm[0], pm[1], hid or 0))
    rows.sort(key=lambda r: (r[0], r[1], r[2], r[6]))
    clamp = lambda v: max(-32768, min(32767, int(round(v))))
    tiers = [("sky-a.bin", -99, 6.5), ("sky-b.bin", 6.5, 99)]
    for fn, lo, hi in tiers:
        sel = [r for r in rows if (r[0] > lo or lo == -99) and r[0] <= hi]
        n = len(sel)
        cols = [
            [clamp(r[1] * 100 - 18000) for r in sel],
            [clamp(r[2] * 100) for r in sel],
            [clamp(r[0] * 1000) for r in sel],
            [clamp(r[3] * 1000) for r in sel],
            [clamp(r[4]) for r in sel],
            [clamp(r[5]) for r in sel],
        ]
        with open(os.path.join(ROOT, "assets", "stars", fn), "wb") as fh:
            fh.write(b"SKS2" + struct.pack("<Iff", n, sel[0][0], sel[-1][0]))
            for c in cols:
                fh.write(struct.pack("<%dh" % n, *c))
        print(fn, n, "stars", os.path.getsize(os.path.join(ROOT, "assets", "stars", fn)), "bytes")
    print("stars without HYG proper motion:", miss)

if WANT("--stars"):
    build_stars()

# ---------------------------------------------------------------- deep-sky objects
CONST_FIX = {"Se1": "Ser", "Se2": "Ser"}
SUB_OF = {"G": "gx", "GPair": "gx", "GTrpl": "gx", "GGroup": "gx", "OCl": "oc", "GCl": "gc", "*Ass": "ast",
          "PN": "pn", "HII": "en", "EmN": "en", "Neb": "en", "Cl+N": "cn", "RfN": "rn", "SNR": "snr", "DrkN": "dn",
          "**": "ds", "Other": "ast"}
EXCLUDE = {"Dup", "NonEx", "*", "**", "Other", "Nova"}
# Existing hand-written catalogue entries (index.html MASTER_DSOS): OpenNGC rows folded into them.
EXISTING_ROWS = {
    "NGC0224": "M31", "NGC1976": "M42", "Mel022": "M45", "NGC0598": "M33", "NGC5194": "M51", "NGC4594": "M104",
    "NGC3031": "M81", "NGC3034": "M82", "NGC4486": "M87", "NGC5457": "M101", "ESO056-115": "LMC", "NGC1952": "M1",
    "NGC6523": "M8", "NGC6611": "M16", "NGC6514": "M20", "NGC6853": "M27", "NGC6720": "M57", "NGC3372": "NGC3372",
    "IC0434": "IC434", "B033": "IC434", "NGC7000": "NGC7000", "NGC6205": "M13", "NGC5139": "NGC5139",
    "NGC2632": "M44", "NGC6475": "M7", "NGC0869": "NGC869", "NGC0884": "NGC869", "C014": "NGC869",
}
MESSIER_OVERRIDE = {"NGC5866": 102}  # M102 is usually identified with NGC 5866 (disputed)
DROP = {"IC4703", "NGC6530"}         # parts of M16 / M8, which are folded into the existing entries
# Literature distances in light-years (shown with "~"), keyed by the generated id.
LIT = {}
def _lit(ids, ly):
    for i in ids.split():
        LIT[i] = ly
_lit("M2", 37500); _lit("M3", 33900); _lit("M4", 7200); _lit("M5", 24500); _lit("M15", 33600); _lit("M22", 10600)
_lit("M92", 26700); _lit("C106", 14700)
_lit("M32", 2.49e6); _lit("M110", 2.69e6); _lit("C17", 2.5e6); _lit("C18", 2.0e6); _lit("C57", 1.6e6)
_lit("NGC292", 200000); _lit("C103", 160000)
_lit("M83", 15e6); _lit("M64", 17e6); _lit("M63", 29e6); _lit("M94", 16e6); _lit("M106", 24e6); _lit("M74", 32e6)
_lit("M77", 47e6); _lit("M102", 50e6); _lit("M65 M66 M95 M96 M105", 35e6); _lit("C65", 11.4e6); _lit("C77", 12e6)
_lit("C70", 6.1e6); _lit("C72", 6.5e6); _lit("C7", 10e6)
VIRGO = "M49 M58 M59 M60 M61 M84 M85 M86 M88 M89 M90 M91 M98 M99 M100".split()
_lit(" ".join(VIRGO), 54e6)
_lit("M97", 2000); _lit("M76", 2500); _lit("C63", 650); _lit("C6", 3300)
_lit("C41", 153); _lit("C99", 600); _lit("C102", 480); _lit("C94", 6400); _lit("C49 C50", 5200); _lit("C33 C34", 2400)
_lit("C27", 5000); _lit("C9", 2400); _lit("M17", 5500); _lit("M11", 6200); _lit("M6", 1600); _lit("M41", 2300)
_lit("M35", 2800); _lit("M67", 2700)

def parse_ra(s):
    h, m, sec = s.split(":")
    return (float(h) + float(m) / 60 + float(sec) / 3600) * 15

def parse_dec(s):
    sign = -1 if s.strip().startswith("-") else 1
    d, m, sec = s.strip().lstrip("+-").split(":")
    return sign * (float(d) + float(m) / 60 + float(sec) / 3600)

def design(name):
    m = re.match(r"^(NGC|IC)(\d+)$", name)
    if m:
        return "%s %d" % (m.group(1), int(m.group(2)))
    return name

def build_dso():
    ngc = list(csv.DictReader(open(get("NGC.csv"), newline="", encoding="utf-8"), delimiter=";"))
    add = list(csv.DictReader(open(get("addendum.csv"), newline="", encoding="utf-8"), delimiter=";"))
    mess = {f["id"]: f for f in json.load(open(get("messier.json")))["features"]}
    d3 = {}
    for f in json.load(open(get("dsos.14.json")))["features"]:
        d3[f["id"].replace(" ", "")] = f["properties"]
    cald_re = re.compile(r"(^|,)C (\d{3})(,|$)")
    out = []
    seen_ids = set()
    for src, rows in (("ngc", ngc), ("add", add)):
        for r in rows:
            name = r["Name"]
            typ = r["Type"]
            mnum = int(r["M"]) if r["M"].strip() else MESSIER_OVERRIDE.get(name)
            if name in DROP:
                continue
            cm = cald_re.search(r["Identifiers"])
            cnum = int(cm.group(2)) if cm else (int(name[1:]) if re.match(r"^C\d{3}$", name) else None)
            if name == "M102" and typ == "Dup":
                continue
            if name in EXISTING_ROWS:
                continue
            # the Witch Head row is a Dup of NGC1909 in IC; NGC1909 itself carries the data
            if typ in EXCLUDE and not (mnum or cnum):
                continue
            if typ == "Dup" or typ == "NonEx":
                continue
            ra = parse_ra(r["RA"]); dec = parse_dec(r["Dec"])
            vm = num(r["V-Mag"]); bm = num(r["B-Mag"])
            if vm is not None and vm > 30: vm = None
            if bm is not None and bm > 30: bm = None
            mag, msrc = None, None
            if vm is not None:
                mag, msrc = vm, "V"
            elif bm is not None:
                mag, msrc = bm - 0.7, "B"
            maj = num(r["MajAx"]); mn = num(r["MinAx"]); pa = num(r["PosAng"])
            mf = mess.get("M%d" % mnum) if mnum else None
            if mag is None and mf and mf["properties"].get("mag") is not None:
                mag, msrc = float(mf["properties"]["mag"]), "M"
            ngcnum = r["NGC"].strip(); icnum = r["IC"].strip()
            key = None
            if name.startswith("NGC") or name.startswith("IC"):
                key = design(name).replace(" ", "")
            if mag is None and key in d3:
                v = num(d3[key].get("mag"))
                if v is not None and v < 30:
                    mag, msrc = v, "D"
            if maj is None and mf and mf["properties"].get("dim"):
                m2 = re.match(r"^([\d.]+)(?:x([\d.]+))?", str(mf["properties"]["dim"]))
                if m2:
                    maj = float(m2.group(1)); mn = float(m2.group(2)) if m2.group(2) else None
            cname = [x.strip() for x in r["Common names"].split(",") if x.strip()]
            sub = SUB_OF.get(typ)
            if name == "M040":
                sub = "ds"
            if name == "IC4715":
                sub = "sc"
            if sub is None:
                continue
            keep = bool(mnum or cnum)
            if not keep:
                lim = {"gx": 10.0, "gc": 9.0, "pn": 10.5, "oc": 7.0, "ast": 7.0, "en": 9.5, "cn": 9.5, "rn": 9.5, "snr": 9.5}.get(sub)
                if lim is not None and mag is not None and mag <= lim:
                    keep = True
                if cname and (mag is not None and mag <= 10.5):
                    keep = True
                if cname and sub in ("en", "cn", "rn", "snr", "dn") and maj is not None and maj >= 20:
                    keep = True
                if cname and mag is None and maj is not None and maj >= 10 and sub in ("en", "cn", "rn", "snr", "dn", "oc"):
                    keep = True
            if not keep:
                continue
            if mnum:
                oid = "M%d" % mnum
            elif cnum:
                oid = "C%d" % cnum
            elif name.startswith("NGC") or name.startswith("IC"):
                oid = design(name).replace(" ", "")
            else:
                oid = name
            if oid in seen_ids:
                print("WARNING duplicate id", oid, name)
                continue
            seen_ids.add(oid)
            con = CONST_FIX.get(r["Const"], r["Const"])
            z = num(r["Redshift"]); pax = num(r["Pax"])
            dist, dsrc = None, None
            if oid in LIT:
                dist, dsrc = LIT[oid], "lit"
            elif pax is not None and pax >= 0.15 and sub in ("oc", "gc", "pn", "cn"):
                dist, dsrc = 3261.56 / pax, "px"
            elif sub == "gx" and z is not None and z > 0.005:
                l_, b_ = gal(ra, dec)
                dist, dsrc = (v_lg(C_KMS * z, l_, b_) / H0) * MLY_PER_MPC * 1e6, "z"
            # the object's own number first: the NGC and IC columns hold duplicate (sometimes doubtful) identifications
            nn = int(name[3:]) if name.startswith("NGC") and name[3:].isdigit() else (int(ngcnum) if ngcnum.isdigit() else 0)
            ic = int(name[2:]) if name.startswith("IC") and name[2:].isdigit() else (int(icnum) if icnum.isdigit() else 0)
            row = [oid, mnum or 0, cnum or 0, nn, ic, sub,
                   round(ra, 4), round(dec, 4),
                   None if mag is None else round(mag, 2), msrc or "",
                   None if maj is None else round(maj, 2), None if mn is None else round(mn, 2),
                   None if pa is None else int(round(pa)), con,
                   cname[0] if cname else "", cname[1:], r["Hubble"],
                   None if dist is None else int(round(dist, -1 if dist < 1e5 else (-3 if dist < 1e7 else -5))), dsrc or ""]
            out.append(row)
    out.sort(key=lambda x: (x[8] is None, x[8] if x[8] is not None else 0, x[0]))
    fields = ["id", "m", "c", "ngc", "ic", "sub", "ra", "dec", "mag", "magSrc", "majAx", "minAx", "pa", "con", "en", "akaEn", "hubble", "distLy", "distSrc"]
    hdr = ("/* Deep-sky objects: every Messier and Caldwell object plus bright NGC/IC objects (%d rows).\n"
           " * Source: OpenNGC (c) Mattia Verga, CC BY-SA 4.0, https://github.com/mattiaverga/OpenNGC , compiled from NED, HyperLEDA,\n"
           " *   SIMBAD, HEASARC and H. Corwin's data; fallback magnitudes and sizes from d3-celestial messier.json / dsos.14.json (BSD-3-Clause).\n"
           " * This file is CC BY-SA 4.0. Inputs: %s\n"
           " * Generated by tools/build_sky_catalog.py --dso. Distances: lit = literature value, px = parallax, z = redshift (v_LG / H0, H0 = 70). */\n") % (
        len(out), shaline(["NGC.csv", "addendum.csv", "messier.json", "dsos.14.json"]))
    with open(os.path.join(ROOT, "assets", "catalog", "dso.js"), "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyDsoData={v:1,src:\"OpenNGC\",fields:" + json.dumps(fields) + ",rows:[\n")
        fh.write(",\n".join(json.dumps(x, separators=(",", ":"), ensure_ascii=False) for x in out))
        fh.write("\n]};\n")
    print("dso rows", len(out), os.path.getsize(os.path.join(ROOT, "assets", "catalog", "dso.js")), "bytes")
    return out

if WANT("--dso"):
    build_dso()

# ---------------------------------------------------------------- named stars / nearby stars
MASTER_HIP = {"Sirius": 32349, "Canopus": 30438, "RigilKent": 71683, "Proxima": 70890, "Arcturus": 69673, "Vega": 91262,
              "Capella": 24608, "Rigel": 24436, "Procyon": 37279, "Betelgeuse": 27989, "Achernar": 7588, "Altair": 97649,
              "Aldebaran": 21421, "Antares": 80763, "Spica": 65474, "Pollux": 37826, "Fomalhaut": 113368, "Deneb": 102098,
              "Regulus": 49669, "Alpheratz": 677, "Mirach": 5447, "Polaris": 11767, "Thuban": 68756, "Bellatrix": 25336,
              "Alnilam": 26311, "Alnitak": 26727, "Mintaka": 25930, "Saiph": 27366, "Dubhe": 54061, "Merak": 53910,
              "Phecda": 58001, "Megrez": 59774, "Alioth": 62956, "Mizar": 65378, "Alkaid": 67301, "Acrux": 60718,
              "Mimosa": 62434, "Gacrux": 61084, "Castor": 36850}
GREEK = {"Alp": "α", "Bet": "β", "Gam": "γ", "Del": "δ", "Eps": "ε", "Zet": "ζ", "Eta": "η", "The": "θ", "Iot": "ι", "Kap": "κ",
         "Lam": "λ", "Mu": "μ", "Nu": "ν", "Xi": "ξ", "Omi": "ο", "Pi": "π", "Rho": "ρ", "Sig": "σ", "Tau": "τ", "Ups": "υ",
         "Phi": "φ", "Chi": "χ", "Psi": "ψ", "Ome": "ω"}
LY = 3.26156

def bayer_split(b):
    m = re.match(r"^([A-Za-z]+)(?:-(\d+))?$", b or "")
    if not m or m.group(1) not in GREEK:
        return "", ""
    return GREEK[m.group(1)], m.group(2) or ""

def build_names():
    rows = []
    for r in hyg_rows():
        mag = num(r["mag"])
        proper = r["proper"].strip()
        if proper == "Sol" or mag is None:
            continue
        hip = int(r["hip"]) if r["hip"] else 0
        if hip in MASTER_HIP.values():
            continue
        greek, sup = bayer_split(r["bayer"])
        if not proper and not (greek and mag <= 4.0):
            continue
        dist = num(r["dist"])
        rows.append([("HIP%d" % hip) if hip else ("HYG" + r["id"]), hip, int(r["hd"]) if r["hd"] else 0, proper, greek, sup,
                     int(r["flam"]) if r["flam"] else 0, r["con"], round(num(r["ra"]) * 15, 4), round(num(r["dec"]), 4),
                     round(mag, 2), None if num(r["ci"]) is None else round(num(r["ci"]), 2), r["spect"],
                     None if (dist is None or dist >= 100000 or dist <= 0) else int(round(dist * LY, 0)),
                     None if num(r["absmag"]) is None else round(num(r["absmag"]), 2),
                     round(num(r["pmra"], 0.0), 1), round(num(r["pmdec"], 0.0), 1)])
    rows.sort(key=lambda x: (x[10], x[0]))
    ids = [x[0] for x in rows]
    assert len(ids) == len(set(ids)), "duplicate named-star ids"
    fields = ["id", "hip", "hd", "proper", "greek", "sup", "flam", "con", "ra", "dec", "mag", "bv", "spect", "distLy", "absmag", "pmra", "pmdec"]
    # --- validate the hand-written Vietnamese star names against Stellarium's chinese sky culture
    prefix = "window.SkyNamesVi="
    txt = open(os.path.join(ROOT, "assets", "catalog", "names-vi.js"), encoding="utf-8").read()
    body = txt[txt.index(prefix) + len(prefix):].strip().rstrip(";")
    names = json.loads(body)
    cn = json.load(open(get("chinese.json")))["common_names"]
    hip_of = {}
    for r in hyg_rows():
        if r["proper"] and r["hip"]:
            hip_of.setdefault(r["proper"], int(r["hip"]))
    ok, fails = [], []
    for key, v in sorted(names["star"].items()):
        hip = hip_of.get(key)
        natives = [e.get("native") for e in cn.get("HIP %d" % hip, [])] if hip else []
        if hip and v["hz"] in natives:
            ok.append(key)
        else:
            fails.append((key, hip, v["hz"], natives))
    print("Vietnamese star names validated:", len(ok), "failed:", len(fails))
    for f in fails:
        print("  FAIL", f)
    hdr = ("/* Named stars: all HYG proper names plus unnamed Bayer stars to magnitude 4.0 (%d rows), minus the 39 hand-made stars.\n"
           " * Source: HYG Database v4.1 (c) David Nash / astronexus, CC BY-SA 4.0, https://github.com/astronexus/HYG-Database\n"
           " * (distances from Hipparcos / Gaia parallax; unreliable beyond ~1500 ly). This file is CC BY-SA 4.0.\n"
           " * viOk: proper names whose Sino-Vietnamese name in names-vi.js matches Stellarium's chinese sky culture. Inputs: %s\n"
           " * Generated by tools/build_sky_catalog.py --names. */\n") % (len(rows), shaline(["hygdata_v41.csv", "chinese.json"]))
    with open(os.path.join(ROOT, "assets", "catalog", "stars-named.js"), "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyNamedStarData={v:1,fields:" + json.dumps(fields) + ",viOk:" + json.dumps(ok, ensure_ascii=False) + ",rows:[\n")
        fh.write(",\n".join(json.dumps(x, separators=(",", ":"), ensure_ascii=False) for x in rows))
        fh.write("\n]};\n")
    print("named stars", len(rows), os.path.getsize(os.path.join(ROOT, "assets", "catalog", "stars-named.js")), "bytes")

def near_name(r):
    name = r["proper"].strip()
    if not name:
        if r["bf"].strip():
            g, s = bayer_split(r["bayer"])
            name = ("%s%s %s" % (g, s, r["con"])) if g else r["bf"].strip()
        elif r["gl"].strip():
            name = r["gl"].strip().replace("GJ", "Gl")
        elif r["hd"]:
            name = "HD " + r["hd"]
        elif r["hip"]:
            name = "HIP " + r["hip"]
        else:
            name = "HYG " + r["id"]
    return name

def build_near():
    out = []
    for r in hyg_rows():
        dist = num(r["dist"])
        if r["proper"] == "Sol" or dist is None or not (0 < dist * LY <= 20):
            continue
        name = near_name(r)
        out.append([name, round(num(r["ra"]) * 15, 4), round(num(r["dec"]), 4), round(dist * LY, 2), r["spect"],
                    round(num(r["mag"], 99.0), 2), int(r["hip"]) if r["hip"] else 0])
    out.sort(key=lambda x: (x[3], x[0]))
    hdr = ("/* Stars within 20 light-years (%d rows) as [name, raDeg, decDeg, distLy, spectralType, apparentMag, hip].\n"
           " * Source: HYG Database v4.1 (c) David Nash / astronexus, CC BY-SA 4.0. This file is CC BY-SA 4.0. Inputs: %s\n"
           " * Generated by tools/build_sky_catalog.py --near. */\n") % (len(out), shaline(["hygdata_v41.csv"]))
    with open(os.path.join(ROOT, "assets", "catalog", "near-stars.js"), "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyNearStarsHYG=[\n" + ",\n".join(json.dumps(x, separators=(",", ":"), ensure_ascii=False) for x in out) + "\n];\n")
    print("near stars", len(out), os.path.getsize(os.path.join(ROOT, "assets", "catalog", "near-stars.js")), "bytes")

def build_near_motion():
    """Stars within 50 ly with space motion, for the +-100,000 yr slider of the neighbourhood map (assets/catalog/near-motion.js).
    HYG stores rv = 0 for 'unknown'. A companion without a radial velocity takes the primary's (same multiple system, flag 1);
    otherwise rv = 0 is used and the row is flagged 2 so the map draws it dim."""
    rows = list(hyg_rows())
    byid = {r["id"]: r for r in rows}
    out = []
    for r in rows:
        dist = num(r["dist"])
        if r["proper"] == "Sol" or dist is None or not (0 < dist * LY <= 50):
            continue
        pmra, pmdec = num(r["pmra"], 0.0), num(r["pmdec"], 0.0)
        rv = num(r["rv"], 0.0)
        flag = 0
        if rv == 0.0:
            rv, flag = 0.0, 2
            pid = r["comp_primary"].strip()
            if r["comp"].strip() not in ("", "1") and pid and pid != r["id"] and pid in byid:
                prv = num(byid[pid]["rv"], 0.0)
                if prv != 0.0 and byid[pid]["base"] == r["base"]:
                    rv, flag = prv, 1
        out.append([near_name(r), round(num(r["ra"]) * 15, 4), round(num(r["dec"]), 4), round(dist * LY, 2), r["spect"],
                    round(num(r["mag"], 99.0), 2), int(r["hip"]) if r["hip"] else 0, round(pmra, 1), round(pmdec, 1), round(rv, 1), flag])
    out.sort(key=lambda x: (x[3], x[0]))
    hdr = ("/* Stars within 50 light-years with space motion (%d rows) as [name, raDeg, decDeg, distLy, spectralType, apparentMag, hip, pmraMasYr, pmdecMasYr, rvKms, rvFlag].\n"
           " * rvFlag: 0 measured, 1 copied from the primary of the same multiple system (HYG comp_primary), 2 missing (HYG stores 0; the map draws these dim and assumes 0).\n"
           " * pmra already includes cos(dec). Source: HYG Database v4.1 (c) David Nash / astronexus, CC BY-SA 4.0. This file is CC BY-SA 4.0. Inputs: %s\n"
           " * Generated by tools/build_sky_catalog.py --motion. */\n") % (len(out), shaline(["hygdata_v41.csv"]))
    path = os.path.join(ROOT, "assets", "catalog", "near-motion.js")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyNearMotionHYG=[\n" + ",\n".join(json.dumps(x, separators=(",", ":"), ensure_ascii=False) for x in out) + "\n];\n")
    print("near motion", len(out), "stars, rv flags", [sum(1 for x in out if x[10] == k) for k in (0, 1, 2)], os.path.getsize(path), "bytes")

def _fx(x, p):
    s = ("%." + str(p) + "f") % x
    return s.rstrip("0").rstrip(".") if "." in s else s

def build_index():
    """Every HYG v4.1 star (Sun excluded) for the lazily loaded star search (assets/catalog/stars-hyg.js): one '|' separated
    line per star: hip|hd|hr|gl|raDeg|decDeg|mag|distPc|spect|ci|proper|bf|var (trailing empty fields dropped; distPc empty
    when HYG has no parallax, i.e. dist >= 100000)."""
    out = []
    for r in hyg_rows():
        if r["proper"] == "Sol":
            continue
        d = num(r["dist"], 0.0)
        ds = "" if d >= 100000 or d <= 0 else (_fx(d, 2) if d < 10 else _fx(d, 1) if d < 1000 else "%d" % round(d))
        ci = _fx(num(r["ci"]), 2) if num(r["ci"]) is not None else ""
        f = [r["hip"], r["hd"], r["hr"], " ".join(r["gl"].split()), _fx(num(r["ra"]) * 15, 3), _fx(num(r["dec"]), 3),
             _fx(num(r["mag"], 99.0), 2), ds, r["spect"].strip(), ci, r["proper"].strip(), " ".join(r["bf"].split()), r["var"].strip()]
        f = [x.replace("|", "/") for x in f]
        while f and f[-1] == "":
            f.pop()
        out.append("|".join(f))
    hdr = ("/* Every star of the HYG Database v4.1 except the Sun (%d rows), for the star search (catalogue numbers and property\n"
           " * queries). rows: one star per line, fields hip|hd|hr|gl|raDeg|decDeg|mag|distPc|spect|ci|proper|bf|var.\n"
           " * Source: HYG Database v4.1 (c) David Nash / astronexus, CC BY-SA 4.0. This file is CC BY-SA 4.0. Inputs: %s\n"
           " * Generated by tools/build_sky_catalog.py --index. */\n") % (len(out), shaline(["hygdata_v41.csv"]))
    path = os.path.join(ROOT, "assets", "catalog", "stars-hyg.js")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyHygIndex={v:\"hyg41\",fields:\"hip|hd|hr|gl|raDeg|decDeg|mag|distPc|spect|ci|proper|bf|var\",rows:"
                 + json.dumps("\n".join(out), ensure_ascii=False) + "};\n")
    print("star index", len(out), os.path.getsize(path), "bytes")

if WANT("--names"):
    build_names()
if WANT("--near"):
    build_near()
if "--motion" in FLAGS:   # not part of the default run: only on request
    build_near_motion()
if "--index" in FLAGS:    # not part of the default run: only on request
    build_index()

# ---------------------------------------------------------------- galaxies for the universe map
LV_HOST_EXTRA = ["m_031", "m_033", "m_081", "m_082", "ngc_0253", "ngc_5128", "ngc_4945", "ic_0342", "maffei_1", "maffei_2",
                 "m_083", "ngc_2403", "m_094", "m_101"]
LV_NGC = {"lmc": "ESO056-115", "smc": "NGC0292"}
LV_ID = {"lmc": "LMC", "smc": "SMC", "sagittarius_1": "SgrDSph", "m_031": "M31", "m_033": "M33", "m_032": "M32",
         "ngc_0205": "M110", "ngc_6822": "NGC6822", "ic_0010": "IC10", "leo_1": "LeoI"}
# flags f: bit0 distance uncertain (v_LG < 1100 km/s), bit1 magnitude is V+0.7, bits2-5 cluster index+1, bit6 literature distance;
# v = heliocentric cz in km/s. (name, l, b, rDeg, vMin, vMax, dMly): centres and distances identical to CL in assets/cosmic-map.js
COLLAPSE = [("Virgo", 283.8, 74.5, 6, -700, 2800, 54), ("Fornax", 236.7, -53.6, 4, 600, 2400, 62),
            ("Centaurus", 302.4, 21.6, 3, 2000, 5200, 170), ("Hydra", 269.6, 26.5, 2, 2500, 5000, 160),
            ("Norma", 325.3, -7.3, 2, 3500, 6500, 220), ("Perseus", 150.6, -13.3, 2.5, 3500, 7500, 240),
            ("Coma", 58.1, 87.96, 2.5, 4500, 9500, 321), ("Shapley", 312.0, 30.7, 3, 10000, 17000, 650)]

def yaml_scalar(txt, key):
    """First `key: value` line of the yaml (comments stripped); returns the string or None."""
    for ln in txt.split("\n"):
        ln = ln.split("#", 1)[0]
        m = re.match(r"^\s*" + re.escape(key) + r":\s*(\S.*?)\s*$", ln)
        if m:
            return m.group(1)
    return None

def yaml_list(txt, key):
    out, on = [], False
    for ln in txt.split("\n"):
        ln = ln.split("#", 1)[0].rstrip()
        if not ln.strip():
            continue
        if re.match(r"^\s*" + re.escape(key) + r":\s*$", ln):
            on = True
            continue
        if on:
            m = re.match(r"^\s*-\s*(.+)$", ln)
            if m:
                out.append(m.group(1).strip())
            else:
                on = False
    return out

def norm_ident(s):
    return re.sub(r"[^a-z0-9+\-.]", "", s.lower())

def build_galaxies():
    import zlib
    dso_path = os.path.join(ROOT, "assets", "catalog", "dso.js")
    dso_idx = {}   # OpenNGC name -> (id, distLy, distSrc)
    if os.path.exists(dso_path):
        txt = open(dso_path, encoding="utf-8").read()
        a = txt.index("rows:[") + 5
        rows_ = json.loads(txt[a:txt.rindex("]};")+1])
        for r in rows_:
            oid, ngcn, icn, distly, dsrc = r[0], r[3], r[4], r[17], r[18]
            nm = ("NGC%04d" % ngcn) if ngcn else (("IC%04d" % icn) if icn else None)
            if nm:
                dso_idx[nm] = (oid, distly, dsrc)
    else:
        print("WARNING: assets/catalog/dso.js missing; catId and literature distances are empty")
    for k, v in EXISTING_ROWS.items():
        if k.startswith(("NGC", "ESO")):
            dso_idx.setdefault(k, (v, None, ""))
    ngc_rows = list(csv.DictReader(open(get("NGC.csv"), newline="", encoding="utf-8"), delimiter=";")) + \
        list(csv.DictReader(open(get("addendum.csv"), newline="", encoding="utf-8"), delimiter=";"))
    by_name = {r["Name"]: r for r in ngc_rows}
    by_m = {}
    ident = {}
    for r in ngc_rows:
        if r["M"].strip():
            by_m[int(r["M"])] = r["Name"]
        for t in [r["Name"]] + r["Identifiers"].split(",") + r["Common names"].split(","):
            if t.strip():
                ident.setdefault(norm_ident(t), set()).add(r["Name"])
    ident = {k: next(iter(v)) for k, v in ident.items() if len(v) == 1}

    # ---- LVDB
    csv_rows = list(csv.DictReader(open(get("lvdb_dwarf_all.csv"), newline="", encoding="utf-8")))
    keys = {r["key"] for r in csv_rows}
    keep = [r for r in csv_rows if r["confirmed_galaxy"] == "1" and num(r["distance"]) is not None and num(r["distance"]) <= 10000]
    hosts = sorted(({r["host"] for r in keep} - keys - {"mw", ""}) | set(LV_HOST_EXTRA))
    lv_src = []   # (key, name, ra, dec, d_kpc, MV, rPc, host, lg, others, ll, bb, mass_HI, hi_ul, other_names)
    for r in keep:
        mv = num(r["M_V"])
        lv_src.append(dict(key=r["key"], name=r["name"], ra=float(r["ra"]), dec=float(r["dec"]), d=float(r["distance"]), mv=mv,
                           rpc=num(r["rhalf_physical"]), host=r["host"], dlg=num(r["distance_lg"]), ll=num(r["ll"]), bb=num(r["bb"]),
                           hi=num(r["mass_HI"]), hiul=num(r["mass_HI_ul"]), others=[]))
    skipped, missing = [], []
    for h in hosts:
        try:
            ytxt = open(get("lvdb/%s.yaml" % h, LVDB_YAML % h, quiet=True), encoding="utf-8").read()
        except Exception as e:
            missing.append(h)
            continue
        ra, dec = num(yaml_scalar(ytxt, "ra")), num(yaml_scalar(ytxt, "dec"))
        dm, mvapp = num(yaml_scalar(ytxt, "distance_modulus")), num(yaml_scalar(ytxt, "apparent_magnitude_v"))
        if None in (ra, dec, dm):
            missing.append(h)
            continue
        d = 10 ** (dm / 5 + 1) / 1000.0
        if d > 12000:
            skipped.append((h, round(d)))
            continue
        lv_src.append(dict(key=h, name=yaml_scalar(ytxt, "name") or h, ra=ra, dec=dec, d=d, mv=None if mvapp is None else mvapp - dm,
                           rpc=None, host="", dlg=None, ll=None, bb=None, hi=None, hiul=None, others=yaml_list(ytxt, "other_name"), yaml=True))
    yamls = sorted(k for k in SHA if k.startswith("lvdb/"))
    SHA["lvdb_yaml"] = hashlib.sha256("".join(SHA[k] for k in yamls).encode()).hexdigest()
    print("LVDB hosts fetched:", len(yamls), "skipped (>12 Mpc):", skipped, "missing:", missing)

    lv, matched, worst = [], set(), 0.0
    for o in lv_src:
        l, b = gal(o["ra"], o["dec"])
        if o["ll"] is not None:
            dl = abs((l - o["ll"] + 180) % 360 - 180) * math.cos(math.radians(b))
            worst = max(worst, dl, abs(b - o["bb"]))
        # OpenNGC match
        cands = []
        if o["key"] in LV_NGC:
            cands.append(LV_NGC[o["key"]])
        for t in [o["name"]] + o["others"]:
            t = t.strip()
            m = re.match(r"^(NGC|IC)\s*0*(\d+)$", t)
            if m:
                cands.append("%s%04d" % (m.group(1), int(m.group(2))))
                continue
            m = re.match(r"^M\s*(\d+)$", t)
            if m and int(m.group(1)) in by_m:
                cands.append(by_m[int(m.group(1))])
                continue
            if norm_ident(t) in ident:
                cands.append(ident[norm_ident(t)])
        m = re.match(r"^(ngc|ic)_0*(\d+)$", o["key"])
        if m:
            cands.append("%s%04d" % (m.group(1).upper(), int(m.group(2))))
        ngcname = next((c for c in cands if c in by_name), "")
        orow = by_name.get(ngcname)
        if ngcname:
            matched.add(ngcname)
        cat = dso_idx.get(ngcname, ("", None, ""))[0] if ngcname else ""
        h = orow["Hubble"].strip() if orow else ""
        mv, hi, hiul = o["mv"], o["hi"], o["hiul"]
        if o["key"] == "m_032":
            t = "cE"
        elif h.startswith("E") and mv is not None and mv > -18:
            t = "dE" if mv <= -14 else "dSph"   # faint E-types (Leo I, ...) are dwarf spheroidals
        elif re.match(r"^(I|IB|IAB|Sm|SBm|SABm)$", h) and mv is not None and mv > -17:
            t = "dIrr"
        elif h:
            t = h
        elif mv is not None and mv > -7.7:
            t = "UFD"
        elif hi is not None and hiul is None:
            t = "dIrr" if hi >= 6 else "dTr"
        elif mv is not None and mv <= -14:
            t = "dE"
        else:
            t = "dSph"
        rpc = o["rpc"]
        if rpc is None and orow and num(orow["MajAx"]):
            rpc = math.tan(math.radians(num(orow["MajAx"]) / 60.0 / 2.0)) * o["d"] * 1000.0
        host = o["host"]
        lg = 1 if (host in ("mw", "lmc", "smc", "m_031", "m_033") or o["key"] in ("m_031", "m_033")
                   or (o["dlg"] is not None and o["dlg"] <= 1400)) else 0
        name = re.sub(r"^M\s+(\d+)$", r"M\1", o["name"])
        if t == "dSph" and not re.search(r"\d|\b[IVX]+\b", name):
            name += " dSph"
        lv.append([LV_ID.get(o["key"], "LV_" + o["key"]), name, round(l, 2), round(b, 2), round(o["d"] * MLY_PER_MPC, 1), t, h,
                   None if mv is None else round(mv, 1), None if rpc is None else int(round(rpc)), host, lg, cat, ngcname])
    ids = [r[0] for r in lv]
    assert len(ids) == len(set(ids)), "duplicate LV ids: %s" % [i for i in ids if ids.count(i) > 1]
    assert worst < 0.05, "l,b mismatch vs LVDB: %.4f deg" % worst
    lv.sort(key=lambda r: (r[4], r[0]))
    print("LV rows %d (LG %d), worst |dl,db| vs LVDB ll/bb: %.4f deg, OpenNGC-matched %d" % (len(lv), sum(r[10] for r in lv), worst, len(matched)))

    # ---- NGC / IC galaxies with a redshift
    lvvec = [gal_vec(o["ra"], o["dec"]) for o in lv_src]
    def lb_vec(l, b):
        lr, br = math.radians(l), math.radians(b)
        return [math.cos(br) * math.cos(lr), math.cos(br) * math.sin(lr), math.sin(br)]
    cl_vec = [lb_vec(c[1], c[2]) for c in COLLAPSE]
    cos005 = math.cos(math.radians(0.05))
    rows, dropped_dup, dropped_lv = [], 0, 0
    nclust = [0] * len(COLLAPSE)
    n_lit = n_unc = 0
    for r in ngc_rows:
        if r["Type"] not in ("G", "GPair", "GTrpl", "GGroup") or not r["Redshift"].strip():
            continue
        name = r["Name"]
        if name in matched:
            dropped_lv += 1
            continue
        z = num(r["Redshift"])
        if z is None:
            continue
        ra, dec = parse_ra(r["RA"]), parse_dec(r["Dec"])
        l, b = gal(ra, dec)
        vh = z * C_KMS
        vlg = v_lg(vh, l, b)
        v = lb_vec(l, b)
        flags = 0
        d_mly = max(vlg, 350.0) / H0 * MLY_PER_MPC
        if vlg < 1100:
            flags |= 1
        if max(vlg, 350) / H0 < 15 and any(v[0] * w[0] + v[1] * w[1] + v[2] * w[2] > cos005 for w in lvvec):
            dropped_dup += 1   # a nearby (<15 Mpc) redshift galaxy within 3 arcmin of an LV galaxy is the same object
            continue
        ci = -1
        for i, c in enumerate(COLLAPSE):
            cs = v[0] * cl_vec[i][0] + v[1] * cl_vec[i][1] + v[2] * cl_vec[i][2]
            if cs > math.cos(math.radians(c[3])) and c[4] <= vh <= c[5]:
                ci = i
                break
        dso = dso_idx.get(name)
        if dso and dso[2] == "lit" and dso[1]:
            d_mly = dso[1] / 1e6
            flags &= ~1
            flags |= 64
            n_lit += 1
            if ci >= 0:
                flags |= (ci + 1) << 2
                nclust[ci] += 1
        elif ci >= 0:
            c = COLLAPSE[ci]
            h = zlib.crc32(name.encode("utf-8"))
            u1, u2 = ((h & 0xffff) + .5) / 65536, ((h >> 16) + .5) / 65536
            g = math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)
            d_mly = c[6] * (1 + max(-2, min(2, g)) * 0.5 * math.tan(math.radians(c[3])))
            flags &= ~1
            flags |= (ci + 1) << 2
            nclust[ci] += 1
        if flags & 1:
            n_unc += 1
        bm, vm = num(r["B-Mag"]), num(r["V-Mag"])
        if bm is not None and bm > 30: bm = None
        if vm is not None and vm > 30: vm = None
        if bm is not None:
            mag = bm
        elif vm is not None:
            mag, flags = vm + 0.7, flags | 2
        else:
            mag = None
        nm = name
        m = re.match(r"^NGC0*(\d+)(.*)$", nm)
        if m: nm = "N" + m.group(1) + m.group(2)
        m = re.match(r"^IC0*(\d+)(.*)$", nm)
        if m: nm = "I" + m.group(1) + m.group(2)
        nm = re.sub(r" NED0*(\d+)$", r"/\1", nm)
        rows.append((d_mly, name, nm, l, b, 0 if mag is None else int(round(mag * 10)), r["Hubble"].strip(), flags,
                     dso[0] if dso else None, int(round(vh))))
    rows.sort(key=lambda x: (x[0], x[1]))
    hub = [""] + sorted({x[6] for x in rows} - {""})
    cat = {str(i): x[8] for i, x in enumerate(rows) if x[8]}
    zoa = sum(1 for x in rows if abs(x[4]) < 10) / len(rows)
    ng = {"n": len(rows), "l": [int(round(x[3] * 100)) % 36000 for x in rows], "b": [int(round(x[4] * 100)) for x in rows],
          "d": [int(round(x[0] * 10)) for x in rows], "m": [x[5] for x in rows], "h": [hub.index(x[6]) for x in rows],
          "f": [x[7] for x in rows], "v": [x[9] for x in rows], "names": "|".join(x[2] for x in rows), "hubble": hub, "cat": cat}
    assert all("|" not in x[2] for x in rows)
    assert len(ng["names"].split("|")) == len(rows)
    hdr = ("/* Galaxies for the universe map. LV: Local Volume Database v1.1.3 (A. B. Pace 2025, OJAp 8, 142; CC0 1.0,\n"
           " * https://github.com/apace7/local_volume_database). NGC/IC: OpenNGC (c) Mattia Verga, CC BY-SA 4.0. This file is CC BY-SA 4.0.\n"
           " * NGC/IC distances: v_LG = v_h - 79 cos l cos b + 296 sin l cos b - 36 sin b (YTS77); d = max(v_LG,350)/H0, H0 = 70 km/s/Mpc;\n"
           " * cluster members collapsed to the cluster distance; literature distances from dso.js. Inputs: %s lvdb_yaml(%d files)=%s\n"
           " * Generated by tools/build_sky_catalog.py --galaxies. */\n") % (
        shaline(["NGC.csv", "addendum.csv", "lvdb_dwarf_all.csv"]), len(yamls), SHA["lvdb_yaml"][:16])
    lvf = ["id", "name", "l", "b", "dKly", "type", "hubble", "MV", "rPc", "host", "lg", "catId", "ngc"]
    j = lambda x: json.dumps(x, separators=(",", ":"), ensure_ascii=False)
    out = os.path.join(ROOT, "assets", "catalog", "galaxies.js")
    with open(out, "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyGalaxyData={v:1,H0:70,\n lvFields:" + j(lvf) + ",\n lv:[\n" + ",\n".join(j(x) for x in lv) + "\n],\n ngc:" + j(ng) +
                 ",\n clusters:" + j([[c[0], c[1], c[2], c[3], c[4], c[5], c[6]] for c in COLLAPSE]) + "};\n")
    print("galaxies.js: LV %d (LG %d), NGC %d, dropped as LV-matched %d, dropped as near-duplicates %d" % (len(lv), sum(r[10] for r in lv), len(rows), dropped_lv, dropped_dup))
    print("  collapsed per cluster:", dict((c[0], n) for c, n in zip(COLLAPSE, nclust)), "lit:", n_lit, "uncertain:", n_unc, "|b|<10 fraction: %.4f" % zoa)
    print("galaxies.js", os.path.getsize(out), "bytes; gzip", len(__import__("gzip").compress(open(out, "rb").read(), 9)), "bytes")
    # follow-up hint: dso ids without a distance that LVDB knows
    known = {r[12] for r in lv if r[12]}
    nod = [dso_idx[n][0] for n in sorted(known) if n in dso_idx and not dso_idx[n][1]]
    print("dso ids without a distance that LVDB knows (follow-up):", nod)

if WANT("--galaxies"):
    build_galaxies()
