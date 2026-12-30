#!/usr/bin/env python3
# SKY-230. Face-on maps of named galaxies, made from the photographs already shipped in assets/dso/ (credits:
# assets/dso/CREDITS.md): foreground stars taken out, companions taken out, turned face-on with the published
# inclination and position angle, the central bulge separated (it is drawn as a round body, not flattened into the
# disc). RGB: colour. A: 1 - 0.75 * dust. Needs numpy and Pillow. Run: python3 tools/voyage/bake-galaxies.py
import json, math, pathlib, subprocess
import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/starflight/data"
N = 768
MANIFEST = json.loads(subprocess.check_output(["node", "-e",
    "process.stdout.write(JSON.stringify(require('%s').items))" % (ROOT / "assets/dso/manifest.js")]))
ITEMS = {i["id"]: i for i in MANIFEST}

# nucleus (J2000 deg), inclination and position angle of the major axis (deg), radius covered by the map (arcmin),
# companions to take out: [x, y, radius] in shares of the picture's width and height.
GALAXIES = {
    "M31":  dict(at=(10.6848, 41.2691), i=74, pa=37, r=72, sharp=60, calm=1.0, round=.3, out=[(.80, .27, .10), (.505, .70, .05)]),
    "M33":  dict(at=(23.462, 30.6602), i=54, pa=23, r=33, out=[]),
    "M51":  dict(at=(202.4696, 47.1952), i=22, pa=170, r=3.9, out=[(.33, .10, .20), (.55, .08, .16)]),
    "M81":  dict(at=(148.8882, 69.0653), i=59, pa=157, r=10.0, out=[]),
    "M101": dict(at=(210.8023, 54.3489), i=18, pa=39, r=12.5, out=[]),
    "LMC":  dict(at=(80.8938, -69.7561), i=30, pa=140, r=240, sharp=190, out=[]),
}

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def sample(img, x, y):
    h, w = img.shape[:2]
    x0 = np.clip(np.floor(x).astype(int), 0, w - 2); y0 = np.clip(np.floor(y).astype(int), 0, h - 2)
    fx = np.clip(x - x0, 0, 1)[..., None]; fy = np.clip(y - y0, 0, 1)[..., None]
    return ((img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx) * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx) * fy)

def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) / 255

def clean(rgb):
    # Foreground stars: small, much brighter than their surroundings, white or yellow. Pink and blue knots stay.
    im = Image.fromarray((rgb * 255).astype(np.uint8))
    med = np.asarray(im.filter(ImageFilter.MedianFilter(9)), float) / 255
    lum = rgb.mean(2); excess = lum - med.mean(2)
    hi = rgb.max(2); sat = (hi - rgb.min(2)) / np.maximum(hi, 1e-3)
    mask = ((excess > .13) & (sat < .45)) | (excess > .34)
    mask = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1)), float)[..., None] / 255
    return rgb * (1 - mask) + med * mask

def bake(name, g):
    it = ITEMS[name]
    src = Image.open(ROOT / f"assets/dso/{name}-l.webp").convert("RGBA")
    a = np.asarray(src, float) / 255
    rgb = clean(a[..., :3] * a[..., 3:])
    h, w = rgb.shape[:2]
    ppx, ppy = w / it["fw"], h / it["fh"]
    east = (g["at"][0] - it["ra"]) * math.cos(math.radians(it["dec"])) * 60
    north = (g["at"][1] - it["dec"]) * 60
    cx, cy = w / 2 - east * ppx, h / 2 - north * ppy
    u, v = np.meshgrid((np.arange(N) + .5) / N * 2 - 1, 1 - (np.arange(N) + .5) / N * 2)
    ci, pa = math.cos(math.radians(g["i"])), math.radians(g["pa"])
    def project(u, v):
        e = (u * math.sin(pa) + v * ci * math.cos(pa)) * g["r"]; n = (u * math.cos(pa) - v * ci * math.sin(pa)) * g["r"]
        return cx - e * ppx, cy - n * ppy
    def bad(x, y):   # 1 where the picture cannot be used: off the frame, or on a companion
        m = 1 - smooth(0, .03, np.minimum(np.minimum(x / w, 1 - x / w), np.minimum(y / h, 1 - y / h)))
        for ox, oy, rr in g["out"]:
            m = np.maximum(m, smooth(1.35, .9, np.hypot(x - ox * w, y - oy * h) / (rr * w)))
        return m[..., None]
    x, y = project(u, v); x2, y2 = project(-u, -v)
    first, other = sample(rgb, x, y), sample(rgb, x2, y2)     # a gap is filled from the opposite side of the disc
    m = bad(x, y)
    face = first * (1 - m) + other * (1 - bad(x2, y2)) * m
    r = np.hypot(u, v)
    if "round" in g:    # a round bulge seen at a slant must not be stretched with the disc: its centre is averaged in circles
        step = np.minimum((r * 200).astype(int), 299)
        ring = np.stack([np.bincount(step.ravel(), face[..., j].ravel(), 300) / np.maximum(np.bincount(step.ravel(), None, 300), 1) for j in range(3)], 1)
        t = smooth(g["round"] * .25, g["round"], r)[..., None]
        face = ring[step] * (1 - t) + face * t
    lum = face.mean(2)
    # azimuthal median of the light, then an exponential disc through its middle part: what stands above it is bulge
    edges = np.linspace(0, 1.42, 72); mid = (edges[1:] + edges[:-1]) / 2
    prof = np.array([np.median(lum[(r >= lo) & (r < hi)]) if ((r >= lo) & (r < hi)).any() else 0 for lo, hi in zip(edges, edges[1:])])
    sel = (mid > .36) & (mid < .68) & (prof > .01)
    k, c = np.polyfit(mid[sel], np.log(prof[sel]), 1)
    disc = np.exp(c + min(k, 0) * mid)
    excess = np.where(mid < .36, np.maximum(prof - disc, 0), 0)
    basis = np.stack([np.exp(-mid ** 2 / .06 ** 2), np.exp(-mid ** 2 / .16 ** 2)], 1)
    amp = np.clip(np.linalg.lstsq(basis, excess, rcond=None)[0], 0, .9)
    model = amp[0] * np.exp(-r ** 2 / .06 ** 2) + amp[1] * np.exp(-r ** 2 / .16 ** 2)
    keep = np.clip((lum - model * .9) / np.maximum(lum, 1e-3), .12, 1)
    core = face[r < .08].mean(0); core = core / core.max()
    face = face * keep[..., None]
    face *= smooth(1.0, .74, r)[..., None]
    # dust: darker than the surroundings, and browner
    l2 = face.mean(2); around = blur(l2, N / 55)
    red = face[..., 0] - face[..., 2]; red_around = blur(np.clip(red + .5, 0, 1), N / 55) - .5
    dust = np.clip((around - l2) / np.maximum(around, .04) * 1.9 + np.maximum(red - red_around, 0) * 1.5, 0, 1)
    dust = blur(dust, .8) * smooth(.015, .08, around) * smooth(1.0, .7, r)
    # keep the bright centre from burning out, and bring back the detail that the enlargement softened
    top = face.max(2); soft = np.where(top > .55, .55 + .33 * np.tanh((top - .55) / .33), top)
    face = face * (soft / np.maximum(top, 1e-3))[..., None]
    sharp = Image.fromarray((np.clip(face, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=3.5, percent=g.get("sharp", 90), threshold=2))
    final = np.asarray(sharp, float) / 255
    if "calm" in g:    # a steeply inclined source turned face-on smears its grain into strokes: calm the outer disc
        calm = np.asarray(sharp.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.2)), float) / 255
        t = smooth(.3, .55, r)[..., None] * g["calm"]
        final = final * (1 - t) + calm * t; dust = dust * (1 - t[..., 0]) + blur(dust, 3) * t[..., 0]
    out = np.dstack([final, 1 - .75 * dust])
    Image.fromarray((out * 255 + .5).astype(np.uint8), "RGBA").save(OUT / f"gal-{name}.webp", quality=84, alpha_quality=80, method=6, exact=True)
    return dict(bulge=[round(float(amp[0]), 3), round(float(amp[1]), 3)], core=[round(float(x), 3) for x in core])

table = {name: bake(name, g) for name, g in GALAXIES.items()}
(OUT / "gal-table.mjs").write_text("// Made by tools/voyage/bake-galaxies.py.\nexport const MAPS = " + json.dumps(table) + ";\n")
for name in GALAXIES:
    print(name, (OUT / f"gal-{name}.webp").stat().st_size, table[name])
