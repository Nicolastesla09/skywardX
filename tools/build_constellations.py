#!/usr/bin/env python3
"""Build assets/constellations-88.js: all 88 IAU constellations (stick-figure
polylines, label centre, rank, bounding radius) from d3-celestial plus the
project's own Vietnamese (Sino-Vietnamese) names.

Usage: python3 -I tools/build_constellations.py <download_dir (fresh, empty)>
Needs network access to raw.githubusercontent.com only. Standard library only.

Data: d3-celestial (BSD-3-Clause, Copyright (c) 2015 Olaf Frohn)
  https://github.com/ofrohn/d3-celestial
Vietnamese names: the project's own table below.
"""
import json, math, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DL = sys.argv[1]
os.makedirs(DL, exist_ok=True)
BASE = "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/"

# Short Vietnamese names (without the "Chom sao" prefix). 88 entries.
VI = {
    # the 24 constellations that already existed in the app (names unchanged)
    "And": "Tiên Nữ", "Ori": "Lạp Hộ", "UMa": "Đại Hùng", "Cas": "Thiên Hậu",
    "Cyg": "Thiên Nga", "Lyr": "Thiên Cầm", "Aql": "Thiên Ưng", "Tau": "Kim Ngưu",
    "Gem": "Song Tử", "Leo": "Sư Tử", "Vir": "Xử Nữ", "Sco": "Bọ Cạp",
    "Sgr": "Nhân Mã", "CMa": "Đại Khuyển", "Cru": "Nam Thập Tự", "Peg": "Phi Mã",
    "Per": "Anh Tiên", "Ari": "Bạch Dương", "Lib": "Thiên Bình", "Aqr": "Bảo Bình",
    "Psc": "Song Ngư", "Cnc": "Cự Giải", "Cap": "Ma Kết", "Boo": "Mục Phu",
    # the other 64
    "Ant": "Tức Đồng", "Aps": "Thiên Yến", "Ara": "Thiên Đàn", "Aur": "Ngự Phu",
    "Cae": "Điêu Cụ", "Cam": "Lộc Báo", "CVn": "Lạp Khuyển", "CMi": "Tiểu Khuyển",
    "Car": "Thuyền Để", "Cen": "Bán Nhân Mã", "Cep": "Tiên Vương", "Cet": "Kình Ngư",
    "Cha": "Yển Diên", "Cir": "Viên Quy", "Col": "Thiên Cáp", "Com": "Hậu Phát",
    "CrA": "Nam Miện", "CrB": "Bắc Miện", "Crv": "Ô Nha", "Crt": "Cự Tước",
    "Del": "Hải Đồn", "Dor": "Kiếm Ngư", "Dra": "Thiên Long", "Equ": "Tiểu Mã",
    "Eri": "Ba Giang", "For": "Thiên Lô", "Gru": "Thiên Hạc", "Her": "Vũ Tiên",
    "Hor": "Thời Chung", "Hya": "Trường Xà", "Hyi": "Thủy Xà", "Ind": "Ấn Đệ An",
    "Lac": "Hiết Hổ", "LMi": "Tiểu Sư", "Lep": "Thiên Thố", "Lup": "Sài Lang",
    "Lyn": "Thiên Miêu", "Men": "Sơn Án", "Mic": "Hiển Vi Kính", "Mon": "Kỳ Lân",
    "Mus": "Thương Dăng", "Nor": "Củ Xích", "Oct": "Nam Cực", "Oph": "Xà Phu",
    "Pav": "Khổng Tước", "Phe": "Phượng Hoàng", "Pic": "Hội Giá", "PsA": "Nam Ngư",
    "Pup": "Thuyền Vĩ", "Pyx": "La Bàn", "Ret": "Võng Cổ", "Sge": "Thiên Tiễn",
    "Scl": "Ngọc Phu", "Sct": "Thuẫn Bài", "Ser": "Cự Xà", "Sex": "Lục Phân Nghi",
    "Tel": "Viễn Vọng Kính", "Tri": "Tam Giác", "TrA": "Nam Tam Giác", "Tuc": "Đỗ Quyên",
    "UMi": "Tiểu Hùng", "Vel": "Thuyền Phàm", "Vol": "Phi Ngư", "Vul": "Hồ Ly",
}
assert len(VI) == 88, len(VI)


def get(url, dest):
    if not os.path.exists(dest):
        urllib.request.urlretrieve(url, dest)
    return dest


def unit(ra, dec):
    r, d = math.radians(ra), math.radians(dec)
    return (math.cos(d) * math.cos(r), math.cos(d) * math.sin(r), math.sin(d))


def angdist(a, b):
    c = max(-1.0, min(1.0, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
    return math.degrees(math.acos(c))


def centre(points):
    v = [0.0, 0.0, 0.0]
    for ra, dec in points:
        u = unit(ra, dec)
        v = [v[0] + u[0], v[1] + u[1], v[2] + u[2]]
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    v = [x / n for x in v]
    return (math.degrees(math.atan2(v[1], v[0])) % 360.0, math.degrees(math.asin(max(-1, min(1, v[2])))))


lines = json.load(open(get(BASE + "constellations.lines.json", os.path.join(DL, "constellations.lines.json"))))
cons = json.load(open(get(BASE + "constellations.json", os.path.join(DL, "constellations.json"))))

rec = {}
for f in cons["features"]:
    cid = f["id"]
    p = f["properties"]
    lon, lat = f["geometry"]["coordinates"]
    r = rec.setdefault(cid, {"labels": [], "p": p})
    r["labels"].append(((lon + 360.0) % 360.0, lat))
for f in lines["features"]:
    cid = f["id"]
    r = rec[cid]
    r.setdefault("lines", [])
    for pl in f["geometry"]["coordinates"]:
        r["lines"].append([[round((x + 360.0) % 360.0, 2), round(y, 2)] for x, y in pl])

assert set(rec) == set(VI), (set(rec) ^ set(VI))
out = []
for cid in sorted(rec):
    r, p = rec[cid], rec[cid]["p"]
    ra, dec = centre(r["labels"])
    cu = unit(ra, dec)
    br = max(angdist(cu, unit(x, y)) for pl in r["lines"] for x, y in pl)
    out.append({
        "id": cid,
        "la": p["la"].replace(" ", " "),
        "gen": p["gen"],
        "mean": p["en"].replace(" ", " "),
        "vi": VI[cid],
        "rank": int(p["rank"]),
        "ra": round(ra, 2),
        "dec": round(dec, 2),
        "br": round(br, 1),
        "lines": r["lines"],
    })
assert len(out) == 88

hdr = ("/* All 88 IAU constellations: stick figures, label centre (J2000 degrees), rank, bounding radius.\n"
       " * data: d3-celestial (BSD-3-Clause, Copyright (c) 2015 Olaf Frohn) https://github.com/ofrohn/d3-celestial\n"
       " * Vietnamese names: project's own.\n"
       " * Record: {id, la (Latin), gen, mean (English meaning), vi (short), rank 1-3, ra, dec, br (deg), lines:[[[ra,dec],..],..]}\n"
       " * Generated by tools/build_constellations.py */\n")
body = json.dumps(out, separators=(",", ":"), ensure_ascii=False)
js = (hdr + "(function (root, factory) {\n  var D = factory();\n"
      "  if (typeof module === \"object\" && module.exports) module.exports = D;\n"
      "  else root.SkyConstellations88 = D;\n"
      "})(typeof self !== \"undefined\" ? self : this, function () { return " + body + "; });\n")
dst = os.path.join(ROOT, "assets", "constellations-88.js")
with open(dst, "w", encoding="utf-8") as fh:
    fh.write(js)
print("wrote", dst, len(js), "bytes;", len(out), "constellations")
