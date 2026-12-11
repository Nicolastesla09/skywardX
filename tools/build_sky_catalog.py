#!/usr/bin/env python3
"""Build the real-sky catalogue data files (stars, deep-sky objects, named
stars, nearby stars).

Usage: python3 -I tools/build_sky_catalog.py [--stars] [--dso] [--names] [--near] <download_dir (fresh, empty)>
  no flag = all four.

Inputs (raw.githubusercontent.com only, sha256 printed and written into every
output header so the build is reproducible):
  d3-celestial stars.8.json / messier.json / dsos.14.json   (BSD-3-Clause)
  HYG v4.1 hygdata_v41.csv  (David Nash / astronexus, CC BY-SA 4.0)
  OpenNGC NGC.csv + addendum.csv (Mattia Verga, CC BY-SA 4.0)
  Stellarium chinese sky culture index.json (validation only, not shipped)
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
}
SHA = {}

def get(name):
    dest = os.path.join(DL, name)
    if not os.path.exists(dest):
        urllib.request.urlretrieve(URLS[name], dest)
    h = hashlib.sha256(open(dest, "rb").read()).hexdigest()
    SHA[name] = h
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
                dist, dsrc = (299792.458 * z / 70.0) * 3.26156e6, "z"
            nn = int(ngcnum) if ngcnum.isdigit() else (int(name[3:]) if name.startswith("NGC") and name[3:].isdigit() else 0)
            ic = int(icnum) if icnum.isdigit() else (int(name[2:]) if name.startswith("IC") and name[2:].isdigit() else 0)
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
           " * Generated by tools/build_sky_catalog.py --dso. Distances: lit = literature value, px = parallax, z = redshift. */\n") % (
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

def build_near():
    out = []
    for r in hyg_rows():
        dist = num(r["dist"])
        if r["proper"] == "Sol" or dist is None or not (0 < dist * LY <= 20):
            continue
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
        out.append([name, round(num(r["ra"]) * 15, 4), round(num(r["dec"]), 4), round(dist * LY, 2), r["spect"],
                    round(num(r["mag"], 99.0), 2), int(r["hip"]) if r["hip"] else 0])
    out.sort(key=lambda x: (x[3], x[0]))
    hdr = ("/* Stars within 20 light-years (%d rows) as [name, raDeg, decDeg, distLy, spectralType, apparentMag, hip].\n"
           " * Source: HYG Database v4.1 (c) David Nash / astronexus, CC BY-SA 4.0. This file is CC BY-SA 4.0. Inputs: %s\n"
           " * Generated by tools/build_sky_catalog.py --near. */\n") % (len(out), shaline(["hygdata_v41.csv"]))
    with open(os.path.join(ROOT, "assets", "catalog", "near-stars.js"), "w", encoding="utf-8") as fh:
        fh.write(hdr + "window.SkyNearStarsHYG=[\n" + ",\n".join(json.dumps(x, separators=(",", ":"), ensure_ascii=False) for x in out) + "\n];\n")
    print("near stars", len(out), os.path.getsize(os.path.join(ROOT, "assets", "catalog", "near-stars.js")), "bytes")

if WANT("--names"):
    build_names()
if WANT("--near"):
    build_near()
